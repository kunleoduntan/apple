# -*- coding: utf-8 -*-
# Apple POS Backend - Tank Connection Enhanced with Selective VAT

from __future__ import unicode_literals
import frappe
from frappe import _
from frappe.utils import nowdate, now, flt
import json


@frappe.whitelist()
def get_all_stations():
    """Get all active stations"""
    try:
        stations = frappe.db.sql("""
            SELECT name, station_name, company
            FROM `tabApple Station`
            ORDER BY station_name
        """, as_dict=True)
        
        return stations if stations else []
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Get All Stations Error")
        return []


@frappe.whitelist()
def get_products(station, company=None):
    """Get products with selling_rate and pump connection info"""
    try:
        if not company:
            company = frappe.db.get_value("Apple Station", station, "company")
        
        # Get warehouse from station
        station_warehouse = frappe.db.get_value("Apple Station", station, "warehouse")
        
        # Get unique items
        products = frappe.db.sql("""
            SELECT DISTINCT
                i.item_code,
                i.item_name,
                i.item_group,
                i.stock_uom,
                COALESCE(i.selling_rate, 0) as selling_rate,
                COALESCE(i.sales_margin, 0) as sales_margin,
                COALESCE(i.last_purchase_rate, i.valuation_rate, 0) as cost_price,
                COALESCE(i.vat_exempt, 0) as vat_exempt,
                COALESCE(bin.actual_qty, 0) as actual_qty
            FROM `tabItem` i
            LEFT JOIN `tabBin` bin ON i.item_code = bin.item_code 
                AND bin.warehouse = %s
            WHERE i.disabled = 0
                AND i.is_sales_item = 1
            ORDER BY i.item_name
            LIMIT 500
        """, (station_warehouse,), as_dict=True)
        
        if not products:
            return []
        
        # Calculate final price
        for product in products:
            selling_rate = flt(product.get('selling_rate', 0))
            
            if selling_rate > 0:
                product['price'] = selling_rate
            else:
                cost = flt(product.get('cost_price', 0))
                margin = flt(product.get('sales_margin', 0))
                
                if cost > 0 and margin > 0:
                    markup = cost * (margin / 100)
                    product['price'] = cost + markup
                elif cost > 0:
                    product['price'] = cost * 1.2
                else:
                    product['price'] = 0
            
            product['price'] = round(product['price'], 2)
            product.pop('selling_rate', None)
            product.pop('sales_margin', None)
            product.pop('cost_price', None)
        
        # Get pump connection info (Priority: Tank Connection → Direct)
        pumps_by_product = {}
        try:
            # Get pumps with connection source
            pumps_data = frappe.db.sql("""
                SELECT 
                    p.name,
                    p.pump_number,
                    p.fuel_product,
                    p.tank,
                    'direct' as connection_source
                FROM `tabApple Pump` p
                WHERE p.station = %s
                    AND p.status = 'Active'
                ORDER BY p.pump_number
            """, (station,), as_dict=True)
            
            # Check if Tank Connection exists for each pump
            for pump in pumps_data:
                # Check Tank Connection table
                tc = frappe.db.sql("""
                    SELECT 
                        tc.name,
                        tc.tank,
                        tc.warehouse,
                        tc.fuel_product,
                        tc.attendant
                    FROM `tabApple Tank Connection` tc
                    WHERE tc.parent = %s
                        AND tc.parentfield = 'tank_connection'
                        AND tc.pump = %s
                        AND tc.enabled = 1
                    LIMIT 1
                """, (station, pump.name), as_dict=1)
                
                if tc and len(tc) > 0:
                    pump['connection_source'] = 'tank_connection'
                    pump['tank'] = tc[0].tank
                    pump['warehouse'] = tc[0].warehouse
                    pump['attendant'] = tc[0].attendant
                
                # Get tank and warehouse details
                if pump.tank:
                    tank_details = frappe.db.get_value(
                        "Apple Tank",
                        pump.tank,
                        ["tank_number", "current_volume", "capacity", "warehouse"],
                        as_dict=1
                    )
                    if tank_details:
                        pump['tank_number'] = tank_details.tank_number
                        pump['tank_volume'] = tank_details.current_volume
                        pump['tank_capacity'] = tank_details.capacity
                        if not pump.get('warehouse'):
                            pump['warehouse'] = tank_details.warehouse
                
                # Group by fuel product
                if pump.fuel_product not in pumps_by_product:
                    pumps_by_product[pump.fuel_product] = []
                pumps_by_product[pump.fuel_product].append(pump)
        except Exception as e:
            frappe.log_error(f"Error loading pump connections: {str(e)}", "Pump Connection Load Error")
        
        # Add pump info to products
        for product in products:
            product['pumps'] = pumps_by_product.get(product.item_code, [])
            product['is_fuel'] = len(product['pumps']) > 0
        
        return products
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Get Products Error")
        return []


@frappe.whitelist()
def get_pump_details(pump_name, station):
    """
    Get detailed pump connection info for POS display
    Uses Tank Connection priority system
    """
    try:
        # First check Tank Connection table
        tc = frappe.db.sql("""
            SELECT 
                tc.tank,
                tc.warehouse,
                tc.pump,
                tc.fuel_product,
                tc.attendant,
                tc.enabled,
                t.tank_number,
                t.current_volume,
                t.capacity,
                'tank_connection' as source
            FROM `tabApple Tank Connection` tc
            LEFT JOIN `tabApple Tank` t ON tc.tank = t.name
            WHERE tc.parent = %(station)s
                AND tc.parentfield = 'tank_connection'
                AND tc.pump = %(pump)s
                AND tc.enabled = 1
            LIMIT 1
        """, {'station': station, 'pump': pump_name}, as_dict=1)
        
        if tc and len(tc) > 0:
            conn = tc[0]
            
            # Get warehouse stock
            warehouse_stock = frappe.db.get_value("Bin", {
                "item_code": conn.fuel_product,
                "warehouse": conn.warehouse
            }, "actual_qty") or 0
            
            return {
                "success": True,
                "source": "tank_connection",
                "pump": pump_name,
                "tank": conn.tank,
                "tank_number": conn.tank_number,
                "tank_volume": conn.current_volume,
                "tank_capacity": conn.capacity,
                "warehouse": conn.warehouse,
                "warehouse_stock": warehouse_stock,
                "fuel_product": conn.fuel_product,
                "attendant": conn.attendant
            }
        
        # Fallback to direct pump linkage
        pump = frappe.get_doc("Apple Pump", pump_name)
        
        if not pump.tank:
            return {
                "success": False,
                "error": "Pump not linked to tank"
            }
        
        tank = frappe.get_doc("Apple Tank", pump.tank)
        
        warehouse_stock = frappe.db.get_value("Bin", {
            "item_code": pump.fuel_product,
            "warehouse": tank.warehouse
        }, "actual_qty") or 0
        
        return {
            "success": True,
            "source": "pump_direct",
            "pump": pump_name,
            "pump_number": pump.pump_number,
            "tank": pump.tank,
            "tank_number": tank.tank_number,
            "tank_volume": tank.current_volume,
            "tank_capacity": tank.capacity,
            "warehouse": tank.warehouse,
            "warehouse_stock": warehouse_stock,
            "fuel_product": pump.fuel_product,
            "attendant": pump.assigned_attendant
        }
        
    except Exception as e:
        frappe.log_error(f"Error getting pump details: {str(e)}", "Pump Details Error")
        return {
            "success": False,
            "error": str(e)
        }


@frappe.whitelist()
def validate_fuel_sale(pump, station, quantity):
    """Validate fuel sale before adding to cart"""
    try:
        quantity = flt(quantity)
        
        # Get pump connection details
        details = get_pump_details(pump, station)
        
        if not details.get("success"):
            return {
                "success": False,
                "error": details.get("error", "Invalid pump connection")
            }
        
        errors = []
        warnings = []
        
        # Check tank volume
        tank_volume = flt(details.get("tank_volume", 0))
        if tank_volume < quantity:
            errors.append(f"Insufficient tank volume. Available: {tank_volume:.2f}L")
        elif tank_volume < 500:
            warnings.append(f"Low tank volume: {tank_volume:.2f}L")
        
        # Check warehouse stock
        warehouse_stock = flt(details.get("warehouse_stock", 0))
        if warehouse_stock < quantity:
            errors.append(f"Insufficient warehouse stock. Available: {warehouse_stock:.2f}L")
        elif warehouse_stock < 500:
            warnings.append(f"Low warehouse stock: {warehouse_stock:.2f}L")
        
        if errors:
            return {
                "success": False,
                "errors": errors,
                "warnings": warnings
            }
        
        return {
            "success": True,
            "warnings": warnings,
            "connection_source": details.get("source"),
            "tank_volume": tank_volume,
            "warehouse_stock": warehouse_stock
        }
        
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


@frappe.whitelist()
def lookup_customer(search_term, company=None):
    """Lookup customers"""
    try:
        search_term = f"%{search_term}%"
        
        query = """
            SELECT 
                c.name,
                c.customer_name,
                c.mobile_no,
                c.email_id
            FROM `tabCustomer` c
            WHERE (c.mobile_no LIKE %s 
                OR c.customer_name LIKE %s 
                OR c.email_id LIKE %s)
                AND c.disabled = 0
        """
        
        params = [search_term, search_term, search_term]
        
        if company:
            query += " AND c.company = %s"
            params.append(company)
        
        query += " ORDER BY c.customer_name LIMIT 20"
        
        customers = frappe.db.sql(query, tuple(params), as_dict=True)
        
        if customers:
            for customer in customers:
                customer['loyalty_points'] = 0
            
            return customers[0] if len(customers) == 1 else customers
        
        return None
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Customer Lookup Error")
        return None


@frappe.whitelist()
def create_sales_invoice(sale_data):
    """Create Sales Invoice with proper VAT handling and Tank Connection awareness"""
    try:
        sale_data = frappe.parse_json(sale_data)
        
        # Validate
        if not sale_data.get('station'):
            return {"success": False, "error": "Station is required"}
        
        if not sale_data.get('items') or len(sale_data['items']) == 0:
            return {"success": False, "error": "No items in cart"}
        
        # Get station details
        station_data = frappe.db.get_value("Apple Station", sale_data['station'], 
            ["company", "warehouse", "default_customer"], as_dict=True)
        
        if not station_data:
            return {"success": False, "error": "Invalid station"}
        
        # Get Company settings
        company_doc = frappe.get_doc("Company", station_data.company)
        vat_rate = flt(company_doc.get('default_vat_rate', 7.5))
        
        # Get warehouse
        warehouse = station_data.get('warehouse') or company_doc.get("default_warehouse")
        if not warehouse:
            warehouse = frappe.db.get_value("Warehouse", 
                {"company": station_data.company, "disabled": 0}, "name")
        
        if not warehouse:
            return {"success": False, "error": "No warehouse configured"}
        
        # Get accounts
        default_income_account = get_income_account(station_data.company)
        default_expense_account = get_expense_account(station_data.company)
        
        # Get customer
        customer = sale_data.get('customer') or station_data.get('default_customer') or \
                   get_or_create_default_customer(station_data.company)
        
        # Setup payment mode
        payment_mode = sale_data.get('payment_mode', 'Cash')
        account_setup = setup_mode_of_payment_with_account(payment_mode, station_data.company)
        
        if not account_setup['success']:
            return {"success": False, "error": account_setup['error']}
        
        # ═══════════════════════════════════════════════════
        # VALIDATE FUEL ITEMS WITH TANK CONNECTION
        # ═══════════════════════════════════════════════════
        for item in sale_data['items']:
            if item.get('is_fuel') and item.get('pump'):
                validation = validate_fuel_sale(
                    item['pump'],
                    sale_data['station'],
                    item['qty']
                )
                
                if not validation.get('success'):
                    return {
                        "success": False,
                        "error": "Fuel validation failed",
                        "details": validation.get('errors', [])
                    }
        
        # ═══════════════════════════════════════════════════
        # CREATE SALES INVOICE
        # ═══════════════════════════════════════════════════
        si = frappe.get_doc({
            "doctype": "Sales Invoice",
            "customer": customer,
            "company": station_data.company,
            "posting_date": nowdate(),
            "posting_time": now(),
            "set_warehouse": warehouse,
            "is_pos": 1,
            "update_stock": 1,
            "items": [],
            "taxes": [],
            "payments": []
        })
        
        # Track amounts
        subtotal_before_discount = 0
        taxable_items_total = 0
        exempt_items_total = 0
        
        # ═══════════════════════════════════════════════════
        # ADD ITEMS
        # ═══════════════════════════════════════════════════
        for item in sale_data['items']:
            item_amount = flt(item['qty']) * flt(item['rate'])
            subtotal_before_discount += item_amount
            
            # Track taxable vs exempt BEFORE discount
            if item.get('vat_exempt'):
                exempt_items_total += item_amount
            else:
                taxable_items_total += item_amount
            
            # Get item-specific accounts
            income_account = get_item_income_account(item['item_code'], station_data.company) or default_income_account
            expense_account = get_item_expense_account(item['item_code'], station_data.company) or default_expense_account
            
            item_row = {
                "item_code": item['item_code'],
                "qty": flt(item['qty']),
                "rate": flt(item['rate']),
                "warehouse": warehouse
            }
            
            if income_account:
                item_row["income_account"] = income_account
            if expense_account:
                item_row["expense_account"] = expense_account
            
            si.append("items", item_row)
        
        # ═══════════════════════════════════════════════════
        # APPLY DISCOUNT
        # ═══════════════════════════════════════════════════
        discount_percent = flt(sale_data.get('discount_percent', 0))
        if discount_percent > 0:
            si.additional_discount_percentage = discount_percent
            
            discount_multiplier = (100 - discount_percent) / 100
            taxable_items_total = taxable_items_total * discount_multiplier
            exempt_items_total = exempt_items_total * discount_multiplier
        
        subtotal_after_discount = taxable_items_total + exempt_items_total
        
        # ═══════════════════════════════════════════════════
        # ADD VAT (Only on taxable items)
        # ═══════════════════════════════════════════════════
        vat_amount = 0
        vat_account = company_doc.get('default_vat_payable_account') or get_or_create_tax_account(station_data.company)
        
        if taxable_items_total > 0 and vat_account:
            vat_amount = taxable_items_total * (vat_rate / 100)
            
            si.append("taxes", {
                "charge_type": "Actual",
                "account_head": vat_account,
                "description": f"VAT @ {vat_rate}% (on taxable items only)",
                "tax_amount": vat_amount,
                "cost_center": company_doc.get("cost_center")
            })
        
        # ═══════════════════════════════════════════════════
        # CALCULATE TOTALS
        # ═══════════════════════════════════════════════════
        si.run_method("calculate_taxes_and_totals")
        
        correct_grand_total = subtotal_after_discount + vat_amount
        
        if abs(si.grand_total - correct_grand_total) > 0.01:
            frappe.log_error(
                f"Grand Total Mismatch: ERPNext={si.grand_total}, Expected={correct_grand_total}",
                "Sales Invoice Calculation"
            )
            si.grand_total = correct_grand_total
            si.rounded_total = round(correct_grand_total)
        
        # ═══════════════════════════════════════════════════
        # PAYMENT
        # ═══════════════════════════════════════════════════
        paid_amount = flt(sale_data.get('paid_amount', si.grand_total))
        
        si.append("payments", {
            "mode_of_payment": payment_mode,
            "amount": paid_amount,
            "account": account_setup['account']
        })
        
        # ═══════════════════════════════════════════════════
        # HANDLE CHANGE
        # ═══════════════════════════════════════════════════
        change_amount = 0
        if paid_amount > si.grand_total:
            change_amount = paid_amount - si.grand_total
            write_off_account = get_or_create_write_off_account(station_data.company)
            if write_off_account:
                si.write_off_account = write_off_account
                si.write_off_amount = change_amount
        
        if company_doc.get("cost_center"):
            si.cost_center = company_doc.get("cost_center")
        
        # ═══════════════════════════════════════════════════
        # SAVE & SUBMIT
        # ═══════════════════════════════════════════════════
        si.insert(ignore_permissions=True)
        si.submit()
        
        # ═══════════════════════════════════════════════════
        # RETURN RESULT
        # ═══════════════════════════════════════════════════
        return {
            "success": True,
            "invoice": si.name,
            "total_amount": si.grand_total,
            "paid_amount": paid_amount,
            "change": change_amount,
            "taxable_amount": taxable_items_total,
            "tax_exempt_amount": exempt_items_total,
            "vat_amount": vat_amount,
            "vat_rate": vat_rate
        }
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Create Sales Invoice Error")
        return {"success": False, "error": str(e)}


# ═══════════════════════════════════════════════════════════
# HELPER FUNCTIONS
# ═══════════════════════════════════════════════════════════

def get_income_account(company):
    """Get default income account"""
    account = frappe.db.get_value("Company", company, "default_income_account")
    if not account:
        account = frappe.db.get_value(
            "Account",
            {"company": company, "account_type": "Income Account", "is_group": 0, "disabled": 0},
            "name"
        )
    return account


def get_expense_account(company):
    """Get default expense account"""
    account = frappe.db.get_value("Company", company, "default_expense_account")
    if not account:
        account = frappe.db.get_value(
            "Account",
            {"company": company, "root_type": "Expense", "is_group": 0, "disabled": 0},
            "name"
        )
    return account


def get_item_income_account(item_code, company):
    """Get item-specific income account"""
    try:
        item_doc = frappe.get_doc("Item", item_code)
        if hasattr(item_doc, 'item_defaults'):
            for default in item_doc.item_defaults:
                if default.company == company and default.income_account:
                    return default.income_account
        return item_doc.income_account if hasattr(item_doc, 'income_account') else None
    except:
        return None


def get_item_expense_account(item_code, company):
    """Get item-specific expense account"""
    try:
        item_doc = frappe.get_doc("Item", item_code)
        if hasattr(item_doc, 'item_defaults'):
            for default in item_doc.item_defaults:
                if default.company == company and default.expense_account:
                    return default.expense_account
        return item_doc.expense_account if hasattr(item_doc, 'expense_account') else None
    except:
        return None


def get_or_create_default_customer(company):
    """Get or create walk-in customer"""
    customer_name = "Walk-In Customer"
    if not frappe.db.exists("Customer", customer_name):
        customer = frappe.get_doc({
            "doctype": "Customer",
            "customer_name": customer_name,
            "customer_type": "Individual",
            "customer_group": "Individual",
            "territory": "All Territories"
        })
        customer.insert(ignore_permissions=True)
        frappe.db.commit()
    return customer_name


def setup_mode_of_payment_with_account(payment_mode, company):
    """Setup payment mode with account"""
    try:
        if not frappe.db.exists("Mode of Payment", payment_mode):
            mop = frappe.get_doc({
                "doctype": "Mode of Payment",
                "mode_of_payment": payment_mode,
                "enabled": 1,
                "type": "Cash" if payment_mode == "Cash" else "Bank"
            })
            mop.insert(ignore_permissions=True)
            frappe.db.commit()
        
        mop_doc = frappe.get_doc("Mode of Payment", payment_mode)
        
        if payment_mode == "Cash":
            account = frappe.db.get_value("Company", company, "default_cash_account")
            if not account:
                account = frappe.db.get_value(
                    "Account",
                    {"company": company, "account_type": "Cash", "is_group": 0, "disabled": 0},
                    "name"
                )
        else:
            account = frappe.db.get_value("Company", company, "default_bank_account")
            if not account:
                account = frappe.db.get_value(
                    "Account",
                    {"company": company, "account_type": "Bank", "is_group": 0, "disabled": 0},
                    "name"
                )
        
        if not account:
            return {"success": False, "error": f"No account found for {payment_mode}"}
        
        existing = False
        for row in mop_doc.accounts:
            if row.company == company:
                row.default_account = account
                existing = True
                break
        
        if not existing:
            mop_doc.append("accounts", {"company": company, "default_account": account})
        
        mop_doc.save(ignore_permissions=True)
        frappe.db.commit()
        
        return {"success": True, "account": account}
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), f"Setup Mode of Payment Error")
        return {"success": False, "error": str(e)}


def get_or_create_write_off_account(company):
    """Get or create write-off account"""
    account = frappe.db.get_value(
        "Account",
        {"company": company, "account_name": "Round Off", "is_group": 0},
        "name"
    )
    if account:
        return account
    
    account = frappe.db.get_value("Company", company, "write_off_account")
    if account:
        return account
    
    try:
        parent = frappe.db.get_value(
            "Account",
            {"company": company, "account_name": "Indirect Expenses", "is_group": 1},
            "name"
        )
        if not parent:
            parent = frappe.db.get_value(
                "Account",
                {"company": company, "root_type": "Expense", "is_group": 1},
                "name"
            )
        
        if parent:
            round_off = frappe.get_doc({
                "doctype": "Account",
                "account_name": "Round Off",
                "parent_account": parent,
                "company": company,
                "is_group": 0,
                "account_type": "Expense Account"
            })
            round_off.insert(ignore_permissions=True)
            frappe.db.commit()
            return round_off.name
    except:
        pass
    
    return None


def get_or_create_tax_account(company):
    """Get or create VAT account"""
    account = frappe.db.get_value(
        "Account",
        {"company": company, "account_name": "VAT Output", "is_group": 0},
        "name"
    )
    if account:
        return account
    
    account = frappe.db.get_value(
        "Account",
        {"company": company, "account_type": "Tax", "is_group": 0, "disabled": 0},
        "name"
    )
    if account:
        return account
    
    try:
        parent = frappe.db.get_value(
            "Account",
            {"company": company, "account_name": "Duties and Taxes", "is_group": 1},
            "name"
        )
        if not parent:
            parent = frappe.db.get_value(
                "Account",
                {"company": company, "root_type": "Liability", "is_group": 1},
                "name"
            )
        
        if parent:
            vat = frappe.get_doc({
                "doctype": "Account",
                "account_name": "VAT Output",
                "parent_account": parent,
                "company": company,
                "is_group": 0,
                "account_type": "Tax"
            })
            vat.insert(ignore_permissions=True)
            frappe.db.commit()
            return vat.name
    except:
        pass
    
    return None


# ═══════════════════════════════════════════════════════════
# DIAGNOSTIC FUNCTIONS
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def test_connection():
    return {"success": True, "message": "API working", "user": frappe.session.user}


@frappe.whitelist()
def get_diagnostic_info():
    try:
        return {
            "stations_exist": frappe.db.table_exists("Apple Station"),
            "station_count": frappe.db.count("Apple Station") if frappe.db.table_exists("Apple Station") else 0,
            "items_with_prices": frappe.db.sql("""
                SELECT COUNT(*) FROM `tabItem` 
                WHERE disabled = 0 AND is_sales_item = 1 
                AND (selling_rate > 0 OR last_purchase_rate > 0 OR valuation_rate > 0)
            """)[0][0],
            "customers_count": frappe.db.count("Customer", {"disabled": 0}),
            "tank_connections": frappe.db.count("Apple Tank Connection") if frappe.db.table_exists("Apple Tank Connection") else 0
        }
    except Exception as e:
        return {"error": str(e)}