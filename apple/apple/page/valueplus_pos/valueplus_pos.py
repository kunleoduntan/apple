# -*- coding: utf-8 -*-
# ═══════════════════════════════════════════════════════════
# ValuePlus Universal POS System - Backend API
# World-class POS with advanced features and security
# ═══════════════════════════════════════════════════════════

from __future__ import unicode_literals
import frappe
from frappe import _
from frappe.utils import nowdate, now, flt, cint, get_datetime, add_days, getdate
from frappe.utils.password import get_decrypted_password
import json
from datetime import datetime, timedelta
import hashlib


# ═══════════════════════════════════════════════════════════
# AUTHENTICATION & ACCESS CONTROL
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def authenticate_pos_user(pin_code):
    """
    Authenticate user with PIN for POS access
    Returns user profile and accessible terminals
    """
    try:
        user = frappe.session.user
        
        # Get POS User Profile
        pos_user = frappe.db.get_value(
            "POS User Profile",
            {"user": user, "is_active": 1},
            ["name", "user", "full_name", "pin_code", "role", "can_give_discount", 
             "max_discount_percentage", "can_delete_items", "can_modify_prices",
             "can_open_cash_drawer", "require_manager_approval"],
            as_dict=True
        )
        
        if not pos_user:
            return {
                'success': False,
                'error': 'You do not have POS access. Please contact administrator.'
            }
        
        # Verify PIN
        stored_pin = pos_user.get('pin_code')
        if stored_pin:
            # Hash the provided PIN
            hashed_pin = hashlib.sha256(pin_code.encode()).hexdigest()
            stored_pin_hash = hashlib.sha256(stored_pin.encode()).hexdigest()
            
            if hashed_pin != stored_pin_hash:
                # Log failed attempt
                log_pos_activity(user, "Failed Login", "Incorrect PIN")
                return {
                    'success': False,
                    'error': 'Invalid PIN code'
                }
        
        # Get accessible terminals
        terminals = get_user_terminals(user)
        
        # Log successful login
        log_pos_activity(user, "Login", "Successful authentication")
        
        return {
            'success': True,
            'user_profile': {
                'name': pos_user.name,
                'user': pos_user.user,
                'full_name': pos_user.full_name,
                'role': pos_user.role,
                'permissions': {
                    'can_give_discount': pos_user.can_give_discount,
                    'max_discount_percentage': pos_user.max_discount_percentage,
                    'can_delete_items': pos_user.can_delete_items,
                    'can_modify_prices': pos_user.can_modify_prices,
                    'can_open_cash_drawer': pos_user.can_open_cash_drawer,
                    'require_manager_approval': pos_user.require_manager_approval
                }
            },
            'terminals': terminals
        }
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "POS Authentication Error")
        return {
            'success': False,
            'error': str(e)
        }


def get_user_terminals(user):
    """Get all POS terminals accessible to user"""
    try:
        terminals = frappe.db.sql("""
            SELECT DISTINCT
                t.name,
                t.terminal_name,
                t.terminal_code,
                t.company,
                t.warehouse,
                t.cost_center,
                t.default_customer,
                t.pos_profile,
                t.cash_drawer_enabled,
                t.receipt_printer,
                t.kitchen_printer,
                t.status,
                c.company_name,
                c.company_logo,
                c.default_currency,
                c.default_vat_rate
            FROM `tabPOS Terminal` t
            INNER JOIN `tabCompany` c ON t.company = c.name
            LEFT JOIN `tabPOS Terminal User` tu ON tu.parent = t.name
            WHERE t.status = 'Active'
                AND t.is_active = 1
                AND (
                    tu.user = %(user)s
                    OR NOT EXISTS (
                        SELECT 1 FROM `tabPOS Terminal User` 
                        WHERE parent = t.name
                    )
                )
            ORDER BY t.terminal_name
        """, {'user': user}, as_dict=True)
        
        return terminals
        
    except Exception as e:
        frappe.log_error(f"Get User Terminals Error: {str(e)}")
        return []


# ═══════════════════════════════════════════════════════════
# SESSION MANAGEMENT - ENHANCED
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def open_pos_session(terminal, opening_cash=0, opening_notes=""):
    """
    Open new POS session with comprehensive validation
    """
    try:
        user = frappe.session.user
        
        # Check for existing open session
        existing = frappe.db.exists("POS Session", {
            "user": user,
            "status": "Open"
        })
        
        if existing:
            return {
                'success': False,
                'error': 'You already have an open session. Please close it first.',
                'existing_session': existing
            }
        
        # Get terminal details
        terminal_doc = frappe.get_doc("POS Terminal", terminal)
        
        if terminal_doc.status != 'Active':
            return {
                'success': False,
                'error': 'Terminal is not active'
            }
        
        # Create session
        session = frappe.get_doc({
            'doctype': 'POS Session',
            'terminal': terminal,
            'user': user,
            'company': terminal_doc.company,
            'warehouse': terminal_doc.warehouse,
            'cost_center': terminal_doc.cost_center,
            'pos_profile': terminal_doc.pos_profile,
            'status': 'Open',
            'opening_time': now(),
            'opening_cash': flt(opening_cash),
            'opening_notes': opening_notes,
            'expected_cash': flt(opening_cash)
        })
        
        # Initialize payment method counters
        payment_methods = frappe.db.sql("""
            SELECT name, mode_name 
            FROM `tabMode of Payment`
            WHERE enabled = 1
            ORDER BY name
        """, as_dict=True)
        
        for mode in payment_methods:
            opening_amount = flt(opening_cash) if mode.name == 'Cash' else 0
            session.append('payment_summary', {
                'mode_of_payment': mode.name,
                'opening_amount': opening_amount,
                'total_collected': 0,
                'expected_amount': opening_amount,
                'actual_amount': 0,
                'difference': 0
            })
        
        session.insert(ignore_permissions=True)
        frappe.db.commit()
        
        # Log activity
        log_pos_activity(user, "Session Opened", f"Terminal: {terminal}, Opening Cash: {opening_cash}")
        
        return {
            'success': True,
            'session': {
                'name': session.name,
                'terminal': session.terminal,
                'opening_time': session.opening_time,
                'opening_cash': session.opening_cash
            }
        }
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Open POS Session Error")
        return {
            'success': False,
            'error': str(e)
        }


@frappe.whitelist()
def get_active_session():
    """Get current user's active POS session"""
    try:
        user = frappe.session.user
        
        session = frappe.db.sql("""
            SELECT 
                s.name,
                s.terminal,
                s.company,
                s.warehouse,
                s.opening_time,
                s.opening_cash,
                s.total_transactions,
                s.total_amount,
                s.total_tax,
                s.total_discount,
                t.terminal_name,
                t.terminal_code,
                t.cash_drawer_enabled,
                t.default_customer,
                c.company_name,
                c.default_vat_rate
            FROM `tabPOS Session` s
            INNER JOIN `tabPOS Terminal` t ON s.terminal = t.name
            INNER JOIN `tabCompany` c ON s.company = c.name
            WHERE s.user = %(user)s
                AND s.status = 'Open'
            ORDER BY s.opening_time DESC
            LIMIT 1
        """, {'user': user}, as_dict=True)
        
        if session:
            return {
                'success': True,
                'has_session': True,
                'session': session[0]
            }
        else:
            return {
                'success': True,
                'has_session': False
            }
            
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }


@frappe.whitelist()
def close_pos_session(session_name, closing_cash, payment_counts):
    """
    Close POS session with comprehensive reconciliation
    """
    try:
        session = frappe.get_doc("POS Session", session_name)
        
        if session.status != 'Open':
            return {
                'success': False,
                'error': 'Session is not open'
            }
        
        # Parse payment counts
        payment_counts = frappe.parse_json(payment_counts)
        
        # Update payment summary
        total_variance = 0
        for payment_row in session.payment_summary:
            mode = payment_row.mode_of_payment
            if mode in payment_counts:
                payment_row.actual_amount = flt(payment_counts[mode])
                payment_row.difference = payment_row.actual_amount - payment_row.expected_amount
                total_variance += payment_row.difference
        
        # Update session
        session.closing_time = now()
        session.closing_cash = flt(closing_cash)
        session.status = 'Closed'
        
        # Calculate cash variance
        cash_row = [p for p in session.payment_summary if p.mode_of_payment == 'Cash']
        if cash_row:
            session.expected_cash = cash_row[0].expected_amount
            session.actual_cash = flt(closing_cash)
            session.cash_variance = session.actual_cash - session.expected_cash
        
        session.total_variance = total_variance
        
        # Determine if variance requires review
        if abs(total_variance) > 100:  # Configurable threshold
            session.requires_review = 1
            session.review_status = 'Pending'
        
        session.save(ignore_permissions=True)
        session.submit()
        frappe.db.commit()
        
        # Log activity
        log_pos_activity(session.user, "Session Closed", 
                        f"Session: {session_name}, Variance: {total_variance}")
        
        return {
            'success': True,
            'session': session.name,
            'cash_variance': session.cash_variance,
            'total_variance': total_variance,
            'requires_review': session.requires_review
        }
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Close POS Session Error")
        return {
            'success': False,
            'error': str(e)
        }


# ═══════════════════════════════════════════════════════════
# PRODUCT CATALOG - ADVANCED
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def get_product_catalog(warehouse, search="", category="", limit=100):
    """
    Get comprehensive product catalog with real-time stock
    Supports barcode scanning, search, and category filtering
    """
    try:
        conditions = ["i.disabled = 0", "i.is_sales_item = 1"]
        params = {'warehouse': warehouse}
        
        # Search filter
        if search:
            conditions.append("""(
                i.item_code LIKE %(search)s 
                OR i.item_name LIKE %(search)s
                OR i.barcode LIKE %(search)s
                OR EXISTS (
                    SELECT 1 FROM `tabItem Barcode` ib
                    WHERE ib.parent = i.name AND ib.barcode LIKE %(search)s
                )
            )""")
            params['search'] = f"%{search}%"
        
        # Category filter
        if category:
            conditions.append("i.item_group = %(category)s")
            params['category'] = category
        
        where_clause = " AND ".join(conditions)
        
        # Get products
        products = frappe.db.sql(f"""
            SELECT 
                i.item_code,
                i.item_name,
                i.item_group,
                i.stock_uom,
                i.barcode,
                COALESCE(i.image, '') as image,
                i.has_variants,
                i.variant_of,
                COALESCE(ip.price_list_rate, 0) as selling_rate,
                COALESCE(i.last_purchase_rate, i.valuation_rate, 0) as cost_rate,
                i.sales_uom,
                COALESCE(i.is_vat_exempt, 0) as is_vat_exempt,
                COALESCE(bin.actual_qty, 0) as stock_qty,
                COALESCE(bin.reserved_qty, 0) as reserved_qty,
                (COALESCE(bin.actual_qty, 0) - COALESCE(bin.reserved_qty, 0)) as available_qty,
                i.description,
                i.brand,
                COALESCE(i.min_order_qty, 1) as min_order_qty,
                COALESCE(i.enable_quick_sale, 0) as enable_quick_sale,
                i.default_material_request_type,
                i.item_tax_template
            FROM `tabItem` i
            LEFT JOIN `tabBin` bin ON i.item_code = bin.item_code 
                AND bin.warehouse = %(warehouse)s
            LEFT JOIN `tabItem Price` ip ON i.item_code = ip.item_code
                AND ip.selling = 1
                AND (ip.valid_from IS NULL OR ip.valid_from <= CURDATE())
                AND (ip.valid_upto IS NULL OR ip.valid_upto >= CURDATE())
            WHERE {where_clause}
            ORDER BY 
                CASE WHEN i.enable_quick_sale = 1 THEN 0 ELSE 1 END,
                i.item_name
            LIMIT %(limit)s
        """, {**params, 'limit': cint(limit)}, as_dict=True)
        
        # Get variants if any parent items
        parent_items = [p.item_code for p in products if p.has_variants]
        variants = {}
        
        if parent_items:
            variant_data = frappe.db.sql("""
                SELECT 
                    i.variant_of,
                    i.item_code,
                    i.item_name,
                    GROUP_CONCAT(CONCAT(ia.attribute, ':', ia.attribute_value) SEPARATOR '|') as attributes
                FROM `tabItem` i
                LEFT JOIN `tabItem Variant Attribute` ia ON ia.parent = i.name
                WHERE i.variant_of IN %(parents)s
                    AND i.disabled = 0
                GROUP BY i.item_code
            """, {'parents': parent_items}, as_dict=True)
            
            for v in variant_data:
                if v.variant_of not in variants:
                    variants[v.variant_of] = []
                
                attrs = {}
                if v.attributes:
                    for attr in v.attributes.split('|'):
                        key, value = attr.split(':')
                        attrs[key] = value
                
                variants[v.variant_of].append({
                    'item_code': v.item_code,
                    'item_name': v.item_name,
                    'attributes': attrs
                })
        
        # Enhance product data
        for product in products:
            # Add variants
            if product.has_variants and product.item_code in variants:
                product['variants'] = variants[product.item_code]
            
            # Calculate final selling price
            if product.selling_rate > 0:
                product['price'] = product.selling_rate
            else:
                # Fallback pricing logic
                product['price'] = product.cost_rate * 1.3  # 30% markup
            
            product['price'] = round(product['price'], 2)
            
            # Stock status
            if product.available_qty > 0:
                product['stock_status'] = 'In Stock'
            elif product.stock_qty > 0:
                product['stock_status'] = 'Reserved'
            else:
                product['stock_status'] = 'Out of Stock'
            
            # Get alternate barcodes
            barcodes = frappe.db.sql("""
                SELECT barcode FROM `tabItem Barcode`
                WHERE parent = %(item)s
            """, {'item': product.item_code}, as_dict=True)
            product['barcodes'] = [b.barcode for b in barcodes]
        
        # Get categories
        categories = frappe.db.sql("""
            SELECT DISTINCT i.item_group as name, ig.image
            FROM `tabItem` i
            LEFT JOIN `tabItem Group` ig ON i.item_group = ig.name
            WHERE i.disabled = 0 AND i.is_sales_item = 1
            ORDER BY i.item_group
        """, as_dict=True)
        
        return {
            'success': True,
            'products': products,
            'categories': categories,
            'total': len(products)
        }
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Get Product Catalog Error")
        return {
            'success': False,
            'error': str(e)
        }


@frappe.whitelist()
def get_item_by_barcode(barcode, warehouse):
    """Quick item lookup by barcode"""
    try:
        # Try direct barcode field
        item = frappe.db.get_value("Item", {"barcode": barcode, "disabled": 0}, 
                                   ["item_code", "item_name"], as_dict=True)
        
        if not item:
            # Try item barcode child table
            item_code = frappe.db.get_value("Item Barcode", {"barcode": barcode}, "parent")
            if item_code:
                item = frappe.db.get_value("Item", item_code, 
                                          ["item_code", "item_name"], as_dict=True)
        
        if not item:
            return {
                'success': False,
                'error': 'Item not found'
            }
        
        # Get full product details
        result = get_product_catalog(warehouse, search=item.item_code, limit=1)
        if result['success'] and result['products']:
            return {
                'success': True,
                'item': result['products'][0]
            }
        
        return {
            'success': False,
            'error': 'Item details not available'
        }
        
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }


# ═══════════════════════════════════════════════════════════
# TRANSACTION PROCESSING - WORLD-CLASS
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def create_pos_transaction(transaction_data):
    """
    Create POS transaction with comprehensive validation and processing
    Supports: Multiple payments, discounts, loyalty, holds, returns
    """
    try:
        data = frappe.parse_json(transaction_data)
        
        # Validate required fields
        if not data.get('session'):
            return {'success': False, 'error': 'Session is required'}
        
        if not data.get('items') or len(data['items']) == 0:
            return {'success': False, 'error': 'No items in transaction'}
        
        # Get session details
        session = frappe.get_doc("POS Session", data['session'])
        
        if session.status != 'Open':
            return {'success': False, 'error': 'Session is not open'}
        
        # Get terminal and company details
        terminal = frappe.get_doc("POS Terminal", session.terminal)
        company_doc = frappe.get_doc("Company", session.company)
        
        # Get or create customer
        customer = data.get('customer') or terminal.default_customer
        if not customer:
            customer = get_or_create_walk_in_customer(session.company)
        
        # Create POS Invoice
        invoice = frappe.get_doc({
            'doctype': 'POS Invoice',
            'naming_series': 'POS-INV-.YYYY.-',
            'company': session.company,
            'posting_date': nowdate(),
            'posting_time': now(),
            'customer': customer,
            'pos_profile': session.pos_profile,
            'is_pos': 1,
            'is_return': data.get('is_return', 0),
            'update_stock': 1,
            'set_warehouse': session.warehouse,
            'cost_center': session.cost_center,
            'selling_price_list': data.get('price_list', 'Standard Selling'),
            'currency': company_doc.default_currency,
            'conversion_rate': 1,
            'ignore_pricing_rule': 0
        })
        
        # Add reference if return
        if data.get('is_return') and data.get('return_against'):
            invoice.return_against = data['return_against']
            invoice.is_return = 1
        
        # Add items
        subtotal = 0
        taxable_amount = 0
        tax_exempt_amount = 0
        
        for item in data['items']:
            item_amount = flt(item['qty']) * flt(item['rate'])
            subtotal += item_amount
            
            # Track tax exemption
            is_exempt = item.get('is_vat_exempt', 0)
            if is_exempt:
                tax_exempt_amount += item_amount
            else:
                taxable_amount += item_amount
            
            # Get item details for accounting
            item_doc = frappe.get_doc("Item", item['item_code'])
            income_account = get_item_income_account(item['item_code'], session.company)
            
            invoice.append('items', {
                'item_code': item['item_code'],
                'qty': flt(item['qty']) * (-1 if data.get('is_return') else 1),
                'rate': flt(item['rate']),
                'amount': item_amount * (-1 if data.get('is_return') else 1),
                'warehouse': session.warehouse,
                'income_account': income_account,
                'cost_center': session.cost_center,
                'serial_no': item.get('serial_no'),
                'batch_no': item.get('batch_no')
            })
        
        # Apply discount
        discount_amount = 0
        if data.get('discount_type'):
            if data['discount_type'] == 'Percentage':
                discount_amount = subtotal * (flt(data.get('discount_value', 0)) / 100)
                invoice.additional_discount_percentage = flt(data['discount_value'])
            else:
                discount_amount = flt(data.get('discount_value', 0))
                invoice.discount_amount = discount_amount
        
        # Adjust taxable/exempt amounts for discount
        if discount_amount > 0:
            discount_ratio = (subtotal - discount_amount) / subtotal if subtotal > 0 else 1
            taxable_amount = taxable_amount * discount_ratio
            tax_exempt_amount = tax_exempt_amount * discount_ratio
        
        # Calculate tax
        vat_rate = flt(company_doc.default_vat_rate or 7.5)
        tax_amount = (taxable_amount * vat_rate / 100) if not data.get('is_return') else 0
        
        # Add tax row if applicable
        if tax_amount > 0:
            vat_account = get_or_create_vat_account(session.company)
            if vat_account:
                invoice.append('taxes', {
                    'charge_type': 'Actual',
                    'account_head': vat_account,
                    'description': f'VAT @ {vat_rate}%',
                    'tax_amount': tax_amount,
                    'cost_center': session.cost_center
                })
        
        # Calculate totals
        invoice.run_method('calculate_taxes_and_totals')
        
        # Process payments
        if data.get('payments'):
            for payment in data['payments']:
                payment_account = get_payment_account(payment['mode_of_payment'], session.company)
                if payment_account:
                    invoice.append('payments', {
                        'mode_of_payment': payment['mode_of_payment'],
                        'amount': flt(payment['amount']) * (-1 if data.get('is_return') else 1),
                        'account': payment_account,
                        'type': 'Cash' if payment['mode_of_payment'] == 'Cash' else 'Bank'
                    })
        
        # Handle change
        paid_amount = sum([flt(p['amount']) for p in data.get('payments', [])])
        if paid_amount > invoice.grand_total and not data.get('is_return'):
            change_amount = paid_amount - invoice.grand_total
            invoice.change_amount = change_amount
            
            # Write off change
            write_off_account = get_write_off_account(session.company)
            if write_off_account:
                invoice.write_off_account = write_off_account
                invoice.write_off_amount = change_amount
        
        # Loyalty points
        if data.get('redeem_loyalty_points'):
            invoice.redeem_loyalty_points = 1
            invoice.loyalty_points = cint(data.get('loyalty_points', 0))
            invoice.loyalty_amount = flt(data.get('loyalty_amount', 0))
        
        # Additional info
        invoice.remarks = data.get('notes', '')
        invoice.pos_session = session.name
        invoice.pos_terminal = session.terminal
        
        # Save and submit
        invoice.insert(ignore_permissions=True)
        invoice.submit()
        
        # Update session statistics
        update_session_statistics(session.name, invoice)
        
        # Process loyalty points earning (if not return)
        if not data.get('is_return') and has_loyalty_program(customer):
            process_loyalty_points(customer, invoice.grand_total, invoice.name)
        
        frappe.db.commit()
        
        # Log activity
        log_pos_activity(session.user, "Transaction Created", 
                        f"Invoice: {invoice.name}, Amount: {invoice.grand_total}")
        
        return {
            'success': True,
            'invoice': invoice.name,
            'grand_total': invoice.grand_total,
            'paid_amount': paid_amount,
            'change_amount': invoice.change_amount or 0,
            'taxable_amount': taxable_amount,
            'tax_exempt_amount': tax_exempt_amount,
            'tax_amount': tax_amount,
            'loyalty_points_earned': calculate_loyalty_points(invoice.grand_total) if not data.get('is_return') else 0
        }
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Create POS Transaction Error")
        frappe.db.rollback()
        return {
            'success': False,
            'error': str(e)
        }


@frappe.whitelist()
def hold_transaction(transaction_data, hold_name=""):
    """Hold transaction for later retrieval"""
    try:
        data = frappe.parse_json(transaction_data)
        
        if not hold_name:
            hold_name = f"HOLD-{frappe.generate_hash(length=8)}"
        
        session = frappe.get_doc("POS Session", data['session'])
        
        hold = frappe.get_doc({
            'doctype': 'POS Transaction Hold',
            'hold_name': hold_name,
            'session': session.name,
            'terminal': session.terminal,
            'user': frappe.session.user,
            'customer': data.get('customer'),
            'transaction_data': json.dumps(data),
            'items_count': len(data.get('items', [])),
            'total_amount': sum([flt(item['qty']) * flt(item['rate']) for item in data.get('items', [])]),
            'hold_time': now()
        })
        
        hold.insert(ignore_permissions=True)
        frappe.db.commit()
        
        return {
            'success': True,
            'hold_name': hold_name,
            'message': f'Transaction held as {hold_name}'
        }
        
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }


@frappe.whitelist()
def retrieve_hold(hold_name):
    """Retrieve held transaction"""
    try:
        hold = frappe.get_doc("POS Transaction Hold", hold_name)
        
        data = json.loads(hold.transaction_data)
        
        # Delete hold
        hold.delete(ignore_permissions=True)
        frappe.db.commit()
        
        return {
            'success': True,
            'transaction_data': data
        }
        
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }


@frappe.whitelist()
def get_held_transactions(session):
    """Get all held transactions for session"""
    try:
        holds = frappe.db.sql("""
            SELECT 
                name as hold_name,
                customer,
                items_count,
                total_amount,
                hold_time
            FROM `tabPOS Transaction Hold`
            WHERE session = %(session)s
            ORDER BY hold_time DESC
        """, {'session': session}, as_dict=True)
        
        return {
            'success': True,
            'holds': holds
        }
        
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }


# ═══════════════════════════════════════════════════════════
# CUSTOMER MANAGEMENT - ENHANCED (CONTINUATION)
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def search_customers(search_term, company=None, limit=20):
    """Advanced customer search with fuzzy matching"""
    try:
        search = f"%{search_term}%"
        
        customers = frappe.db.sql("""
            SELECT 
                c.name,
                c.customer_name,
                c.mobile_no,
                c.email_id,
                c.customer_type,
                c.customer_group,
                c.territory,
                COALESCE(SUM(lpe.loyalty_points), 0) as loyalty_points
            FROM `tabCustomer` c
            LEFT JOIN `tabLoyalty Point Entry` lpe ON c.name = lpe.customer
                AND lpe.expiry_date >= CURDATE()
                AND lpe.docstatus = 1
            WHERE (
                c.customer_name LIKE %(search)s 
                OR c.mobile_no LIKE %(search)s
                OR c.email_id LIKE %(search)s
                OR c.customer_primary_contact LIKE %(search)s
            )
            AND c.disabled = 0
            {company_filter}
            GROUP BY c.name
            ORDER BY c.customer_name
            LIMIT %(limit)s
        """.format(
            company_filter="AND (c.company = %(company)s OR c.company IS NULL)" if company else ""
        ), {
            'search': search,
            'company': company,
            'limit': cint(limit)
        }, as_dict=True)
        
        return {
            'success': True,
            'customers': customers
        }
        
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }


@frappe.whitelist()
def create_quick_customer(customer_name, mobile_no, email=None, company=None):
    """Quick customer creation from POS"""
    try:
        # Check for duplicate
        if frappe.db.exists("Customer", {"mobile_no": mobile_no}):
            return {
                'success': False,
                'error': 'Customer with this mobile number already exists'
            }
        
        customer = frappe.get_doc({
            'doctype': 'Customer',
            'customer_name': customer_name,
            'customer_type': 'Individual',
            'customer_group': 'Individual',
            'territory': 'All Territories',
            'mobile_no': mobile_no,
            'email_id': email,
            'company': company
        })
        
        customer.insert(ignore_permissions=True)
        frappe.db.commit()
        
        return {
            'success': True,
            'customer': {
                'name': customer.name,
                'customer_name': customer.customer_name,
                'mobile_no': customer.mobile_no,
                'email_id': customer.email_id
            }
        }
        
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }


@frappe.whitelist()
def get_customer_details(customer):
    """Get comprehensive customer details including loyalty"""
    try:
        customer_doc = frappe.get_doc("Customer", customer)
        
        # Get loyalty points
        loyalty_points = frappe.db.sql("""
            SELECT 
                SUM(loyalty_points) as total_points,
                SUM(loyalty_amount) as total_amount
            FROM `tabLoyalty Point Entry`
            WHERE customer = %(customer)s
                AND expiry_date >= CURDATE()
                AND docstatus = 1
        """, {'customer': customer}, as_dict=True)
        
        # Get recent transactions
        recent_transactions = frappe.db.sql("""
            SELECT 
                name,
                posting_date,
                grand_total,
                status
            FROM `tabPOS Invoice`
            WHERE customer = %(customer)s
                AND docstatus = 1
            ORDER BY posting_date DESC
            LIMIT 10
        """, {'customer': customer}, as_dict=True)
        
        # Calculate stats
        stats = frappe.db.sql("""
            SELECT 
                COUNT(*) as total_transactions,
                SUM(grand_total) as total_spent,
                AVG(grand_total) as average_transaction,
                MAX(posting_date) as last_visit
            FROM `tabPOS Invoice`
            WHERE customer = %(customer)s
                AND docstatus = 1
        """, {'customer': customer}, as_dict=True)
        
        return {
            'success': True,
            'customer': {
                'name': customer_doc.name,
                'customer_name': customer_doc.customer_name,
                'mobile_no': customer_doc.mobile_no,
                'email_id': customer_doc.email_id,
                'customer_type': customer_doc.customer_type,
                'customer_group': customer_doc.customer_group
            },
            'loyalty': {
                'points': loyalty_points[0].total_points if loyalty_points else 0,
                'amount': loyalty_points[0].total_amount if loyalty_points else 0
            },
            'stats': stats[0] if stats else {},
            'recent_transactions': recent_transactions
        }
        
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }


# ═══════════════════════════════════════════════════════════
# REPORTING & ANALYTICS
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def get_session_report(session_name):
    """Comprehensive session report"""
    try:
        session = frappe.get_doc("POS Session", session_name)
        
        # Get all transactions
        transactions = frappe.db.sql("""
            SELECT 
                name,
                posting_time,
                customer,
                grand_total,
                is_return,
                status
            FROM `tabPOS Invoice`
            WHERE pos_session = %(session)s
                AND docstatus = 1
            ORDER BY posting_time
        """, {'session': session_name}, as_dict=True)
        
        # Get hourly breakdown
        hourly = frappe.db.sql("""
            SELECT 
                HOUR(posting_time) as hour,
                COUNT(*) as transactions,
                SUM(grand_total) as total
            FROM `tabPOS Invoice`
            WHERE pos_session = %(session)s
                AND docstatus = 1
            GROUP BY HOUR(posting_time)
            ORDER BY hour
        """, {'session': session_name}, as_dict=True)
        
        # Get payment method breakdown
        payments = frappe.db.sql("""
            SELECT 
                p.mode_of_payment,
                COUNT(DISTINCT pi.name) as transactions,
                SUM(p.amount) as total
            FROM `tabPOS Invoice` pi
            INNER JOIN `tabSales Invoice Payment` p ON p.parent = pi.name
            WHERE pi.pos_session = %(session)s
                AND pi.docstatus = 1
            GROUP BY p.mode_of_payment
        """, {'session': session_name}, as_dict=True)
        
        # Top selling items
        top_items = frappe.db.sql("""
            SELECT 
                sii.item_code,
                sii.item_name,
                SUM(sii.qty) as total_qty,
                SUM(sii.amount) as total_amount
            FROM `tabPOS Invoice` si
            INNER JOIN `tabSales Invoice Item` sii ON sii.parent = si.name
            WHERE si.pos_session = %(session)s
                AND si.docstatus = 1
            GROUP BY sii.item_code
            ORDER BY total_amount DESC
            LIMIT 10
        """, {'session': session_name}, as_dict=True)
        
        return {
            'success': True,
            'session': {
                'name': session.name,
                'terminal': session.terminal,
                'user': session.user,
                'opening_time': session.opening_time,
                'closing_time': session.closing_time,
                'status': session.status,
                'total_transactions': session.total_transactions,
                'total_amount': session.total_amount,
                'total_tax': session.total_tax,
                'total_discount': session.total_discount,
                'opening_cash': session.opening_cash,
                'closing_cash': session.closing_cash,
                'cash_variance': session.cash_variance,
                'payment_summary': [
                    {
                        'mode': p.mode_of_payment,
                        'opening': p.opening_amount,
                        'collected': p.total_collected,
                        'expected': p.expected_amount,
                        'actual': p.actual_amount,
                        'difference': p.difference
                    }
                    for p in session.payment_summary
                ]
            },
            'transactions': transactions,
            'hourly_breakdown': hourly,
            'payment_breakdown': payments,
            'top_items': top_items
        }
        
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }


@frappe.whitelist()
def get_daily_summary(terminal=None, date=None):
    """Get daily sales summary"""
    try:
        if not date:
            date = nowdate()
        
        filters = {'date': date}
        terminal_filter = ""
        
        if terminal:
            terminal_filter = "AND pi.pos_terminal = %(terminal)s"
            filters['terminal'] = terminal
        
        summary = frappe.db.sql(f"""
            SELECT 
                COUNT(DISTINCT pi.name) as total_transactions,
                COUNT(DISTINCT pi.customer) as unique_customers,
                SUM(pi.grand_total) as total_sales,
                SUM(pi.total_taxes_and_charges) as total_tax,
                SUM(pi.discount_amount) as total_discount,
                AVG(pi.grand_total) as average_transaction,
                SUM(CASE WHEN pi.is_return = 1 THEN 1 ELSE 0 END) as returns_count,
                SUM(CASE WHEN pi.is_return = 1 THEN pi.grand_total ELSE 0 END) as returns_amount
            FROM `tabPOS Invoice` pi
            WHERE pi.posting_date = %(date)s
                AND pi.docstatus = 1
                {terminal_filter}
        """, filters, as_dict=True)
        
        return {
            'success': True,
            'date': date,
            'summary': summary[0] if summary else {}
        }
        
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }


# ═══════════════════════════════════════════════════════════
# HELPER FUNCTIONS
# ═══════════════════════════════════════════════════════════

def update_session_statistics(session_name, invoice):
    """Update session statistics after transaction"""
    try:
        session = frappe.get_doc("POS Session", session_name)
        
        multiplier = -1 if invoice.is_return else 1
        
        session.total_transactions = (session.total_transactions or 0) + 1
        session.total_amount = (session.total_amount or 0) + (invoice.grand_total * multiplier)
        session.total_tax = (session.total_tax or 0) + ((invoice.total_taxes_and_charges or 0) * multiplier)
        session.total_discount = (session.total_discount or 0) + ((invoice.discount_amount or 0) * multiplier)
        
        # Update payment mode totals
        for payment in invoice.payments:
            for payment_row in session.payment_summary:
                if payment_row.mode_of_payment == payment.mode_of_payment:
                    payment_row.total_collected = (payment_row.total_collected or 0) + (payment.amount * multiplier)
                    payment_row.expected_amount = payment_row.opening_amount + payment_row.total_collected
                    break
        
        session.save(ignore_permissions=True)
        frappe.db.commit()
        
    except Exception as e:
        frappe.log_error(f"Session Statistics Update Error: {str(e)}")


def log_pos_activity(user, activity_type, description):
    """Log POS activity for audit trail"""
    try:
        frappe.get_doc({
            'doctype': 'POS Activity Log',
            'user': user,
            'activity_type': activity_type,
            'description': description,
            'timestamp': now(),
            'ip_address': frappe.local.request_ip if hasattr(frappe.local, 'request_ip') else None
        }).insert(ignore_permissions=True, ignore_mandatory=True)
        frappe.db.commit()
    except Exception as e:
        frappe.log_error(f"Activity Log Error: {str(e)}")


def get_or_create_walk_in_customer(company):
    """Get or create default walk-in customer"""
    customer_name = "Walk-In Customer"
    if not frappe.db.exists("Customer", customer_name):
        customer = frappe.get_doc({
            'doctype': 'Customer',
            'customer_name': customer_name,
            'customer_type': 'Individual',
            'customer_group': 'Individual',
            'territory': 'All Territories',
            'company': company
        })
        customer.insert(ignore_permissions=True)
        frappe.db.commit()
    return customer_name


def get_item_income_account(item_code, company):
    """Get item-specific income account"""
    try:
        item_doc = frappe.get_doc("Item", item_code)
        if hasattr(item_doc, 'item_defaults'):
            for default in item_doc.item_defaults:
                if default.company == company and default.income_account:
                    return default.income_account
    except:
        pass
    
    # Fallback to company default
    return frappe.db.get_value("Company", company, "default_income_account")


def get_or_create_vat_account(company):
    """Get or create VAT account"""
    # First try to get from company
    account = frappe.db.get_value("Company", company, "default_vat_payable_account")
    if account:
        return account
    
    # Try to find Output VAT account
    account = frappe.db.get_value(
        "Account",
        {"company": company, "account_name": "Output VAT", "is_group": 0},
        "name"
    )
    if account:
        return account
    
    # Try generic VAT account
    account = frappe.db.get_value(
        "Account",
        {"company": company, "account_type": "Tax", "is_group": 0},
        "name"
    )
    return account


def get_write_off_account(company):
    """Get write-off account"""
    account = frappe.db.get_value("Company", company, "write_off_account")
    if not account:
        # Try to find Round Off account
        account = frappe.db.get_value(
            "Account",
            {"company": company, "account_name": "Round Off", "is_group": 0},
            "name"
        )
    return account


def get_payment_account(mode_of_payment, company):
    """Get payment account for mode of payment"""
    account = frappe.db.get_value(
        "Mode of Payment Account",
        {"parent": mode_of_payment, "company": company},
        "default_account"
    )
    return account


def has_loyalty_program(customer):
    """Check if customer has loyalty program"""
    return frappe.db.get_value("Customer", customer, "loyalty_program")


def calculate_loyalty_points(amount):
    """Calculate loyalty points based on amount"""
    # Simple calculation - 1 point per 100 currency units
    # Can be enhanced based on loyalty program rules
    return int(flt(amount) / 100)


def process_loyalty_points(customer, amount, invoice):
    """Process loyalty points earning"""
    try:
        customer_doc = frappe.get_doc("Customer", customer)
        if customer_doc.loyalty_program:
            points = calculate_loyalty_points(amount)
            if points > 0:
                lp_entry = frappe.get_doc({
                    'doctype': 'Loyalty Point Entry',
                    'loyalty_program': customer_doc.loyalty_program,
                    'customer': customer,
                    'invoice_type': 'POS Invoice',
                    'invoice': invoice,
                    'loyalty_points': points,
                    'posting_date': nowdate(),
                    'expiry_date': add_days(nowdate(), 365),
                    'company': customer_doc.company
                })
                lp_entry.insert(ignore_permissions=True)
                lp_entry.submit()
                frappe.db.commit()
    except Exception as e:
        frappe.log_error(f"Loyalty Points Processing Error: {str(e)}")


# ═══════════════════════════════════════════════════════════
# ADDITIONAL UTILITY FUNCTIONS
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def get_payment_modes(company):
    """Get all enabled payment modes for company"""
    try:
        modes = frappe.db.sql("""
            SELECT DISTINCT
                mp.name,
                mp.mode_name,
                mp.type,
                mpa.default_account
            FROM `tabMode of Payment` mp
            LEFT JOIN `tabMode of Payment Account` mpa 
                ON mpa.parent = mp.name AND mpa.company = %(company)s
            WHERE mp.enabled = 1
            ORDER BY mp.name
        """, {'company': company}, as_dict=True)
        
        return {
            'success': True,
            'payment_modes': modes
        }
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }


@frappe.whitelist()
def validate_stock_availability(items, warehouse):
    """Validate stock availability for multiple items"""
    try:
        items_list = frappe.parse_json(items)
        unavailable_items = []
        
        for item in items_list:
            available_qty = frappe.db.get_value(
                "Bin",
                {"item_code": item['item_code'], "warehouse": warehouse},
                "actual_qty - reserved_qty"
            ) or 0
            
            if flt(available_qty) < flt(item['qty']):
                unavailable_items.append({
                    'item_code': item['item_code'],
                    'item_name': item.get('item_name'),
                    'required_qty': item['qty'],
                    'available_qty': available_qty
                })
        
        return {
            'success': True,
            'all_available': len(unavailable_items) == 0,
            'unavailable_items': unavailable_items
        }
        
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }


@frappe.whitelist()
def print_receipt(invoice_name):
    """Generate receipt data for printing"""
    try:
        invoice = frappe.get_doc("POS Invoice", invoice_name)
        company = frappe.get_doc("Company", invoice.company)
        
        receipt_data = {
            'invoice_no': invoice.name,
            'date': invoice.posting_date,
            'time': invoice.posting_time,
            'company_name': company.company_name,
            'company_address': company.company_address if hasattr(company, 'company_address') else '',
            'customer': invoice.customer_name,
            'items': [
                {
                    'item_name': item.item_name,
                    'qty': item.qty,
                    'rate': item.rate,
                    'amount': item.amount
                }
                for item in invoice.items
            ],
            'subtotal': invoice.total,
            'discount': invoice.discount_amount,
            'tax': invoice.total_taxes_and_charges,
            'grand_total': invoice.grand_total,
            'paid_amount': invoice.paid_amount,
            'change_amount': invoice.change_amount,
            'payment_mode': invoice.payments[0].mode_of_payment if invoice.payments else 'Cash'
        }
        
        return {
            'success': True,
            'receipt': receipt_data
        }
        
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }


@frappe.whitelist()
def cancel_pos_invoice(invoice_name, reason=""):
    """Cancel POS invoice with reason"""
    try:
        invoice = frappe.get_doc("POS Invoice", invoice_name)
        
        if invoice.docstatus != 1:
            return {
                'success': False,
                'error': 'Invoice is not submitted'
            }
        
        # Update session statistics (reverse)
        if invoice.pos_session:
            update_session_statistics(invoice.pos_session, invoice)
        
        # Add cancellation reason
        invoice.add_comment('Comment', f'Cancelled: {reason}')
        
        # Cancel invoice
        invoice.cancel()
        frappe.db.commit()
        
        # Log activity
        log_pos_activity(frappe.session.user, "Invoice Cancelled", 
                        f"Invoice: {invoice_name}, Reason: {reason}")
        
        return {
            'success': True,
            'message': 'Invoice cancelled successfully'
        }
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Cancel Invoice Error")
        return {
            'success': False,
            'error': str(e)
        }