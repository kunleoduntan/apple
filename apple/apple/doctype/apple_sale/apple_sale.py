# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import flt, today, nowtime
from frappe import _
import json

class AppleSale(Document):
    def validate(self):
        """Validate sale details with Tank Connection priority"""
        self.validate_pump_tank_linkage()
        self.set_tank_and_warehouse()
        self.validate_tank_availability()
        self.validate_warehouse_stock()
        self.calculate_amount()
        self.calculate_change()
        self.calculate_loyalty_points()
    
    def before_submit(self):
        """Before submitting sale"""
        self.validate_shift_status()
        self.create_sale_linkage_record()
    
    def on_submit(self):
        """After submitting sale - Execute in correct order"""
        try:
            frappe.logger().info(f"🔄 Starting sale submission for {self.name}")
            
            # 1. Update pump reading first
            self.update_pump_reading()
            
            # 2. Update tank volume (CRITICAL - reduces tank balance)
            self.update_tank_volume()
            
            # 3. Create sales invoice with update_stock=1 (automatically reduces warehouse stock)
            self.create_sales_invoice()
            
            # 4. Create payment entry
            self.create_payment_entry()
            
            # 5. Update customer loyalty
            self.update_customer_loyalty()
            
            # 6. Update shift totals
            self.update_shift_totals()
            
            # 7. Mark as completed
            self.status = "Completed"
            self.db_set('status', 'Completed', update_modified=False)
            
            frappe.db.commit()
            
            frappe.logger().info(f"✅ Sale {self.name} completed successfully")
            
        except Exception as e:
            frappe.db.rollback()
            frappe.log_error(f"Error in sale submission: {str(e)}", "Apple Sale Submission Error")
            frappe.throw(_("Sale submission failed: {0}").format(str(e)))
    
    def on_cancel(self):
        """On cancelling sale - Reverse all operations"""
        try:
            frappe.logger().info(f"🔄 Cancelling sale {self.name}")
            
            # 1. Cancel linked documents first
            self.cancel_linked_documents()
            
            # 2. Reverse tank volume
            self.reverse_tank_volume()
            
            # 3. Reverse pump reading
            self.reverse_pump_reading()
            
            # 4. Reverse customer loyalty
            self.reverse_customer_loyalty()
            
            # 5. Reverse shift totals
            self.reverse_shift_totals()
            
            # 6. Mark as cancelled
            self.status = "Cancelled"
            self.db_set('status', 'Cancelled', update_modified=False)
            
            frappe.db.commit()
            
            frappe.logger().info(f"✅ Sale {self.name} cancelled successfully")
            
        except Exception as e:
            frappe.db.rollback()
            frappe.log_error(f"Error cancelling sale: {str(e)}", "Apple Sale Cancellation Error")
            frappe.throw(_("Sale cancellation failed: {0}").format(str(e)))
    
    # ═══════════════════════════════════════════════════════════
    # 🔗 TANK CONNECTION PRIORITY SYSTEM
    # ═══════════════════════════════════════════════════════════
    
    def get_tank_connection(self):
        """
        Get tank connection from Station's Tank Connection table (Priority 1)
        Falls back to direct Pump linkage (Priority 2)
        
        Returns dict with: {
            'source': 'tank_connection' or 'pump_direct',
            'tank': tank_name,
            'warehouse': warehouse_name,
            'pump': pump_name,
            'attendant': attendant_name (optional)
        }
        """
        if not self.pump or not self.station:
            return None
        
        try:
            # PRIORITY 1: Check Tank Connection table in Station
            connection = self.get_from_tank_connection_table()
            if connection:
                frappe.logger().info(
                    f"✅ Using Tank Connection from Station: "
                    f"Pump {self.pump} → Tank {connection['tank']} → Warehouse {connection['warehouse']}"
                )
                return connection
            
            # PRIORITY 2: Fall back to direct Pump → Tank → Warehouse linkage
            connection = self.get_from_pump_direct_linkage()
            if connection:
                frappe.logger().info(
                    f"⚠️ Using direct Pump linkage (Tank Connection not found): "
                    f"Pump {self.pump} → Tank {connection['tank']} → Warehouse {connection['warehouse']}"
                )
                return connection
            
            frappe.throw(_("No valid connection found for Pump {0}").format(self.pump))
            
        except Exception as e:
            frappe.log_error(f"Error getting tank connection: {str(e)}", "Tank Connection Error")
            frappe.throw(_("Failed to get tank connection: {0}").format(str(e)))
    
    def get_from_tank_connection_table(self):
        """
        Get connection details from Apple Station's Tank Connection table
        PRIORITY 1 - Most organized and centralized approach
        """
        try:
            # Query Tank Connection table for this pump
            connection = frappe.db.sql("""
                SELECT 
                    tc.tank,
                    tc.warehouse,
                    tc.pump,
                    tc.attendant,
                    tc.fuel_product,
                    tc.name as connection_name
                FROM `tabApple Tank Connection` tc
                WHERE tc.parent = %(station)s
                    AND tc.parentfield = 'tank_connection'
                    AND tc.parenttype = 'Apple Station'
                    AND tc.pump = %(pump)s
                    AND tc.enabled = 1
                LIMIT 1
            """, {
                'station': self.station,
                'pump': self.pump
            }, as_dict=1)
            
            if connection and len(connection) > 0:
                conn = connection[0]
                
                # Validate connection data
                if not conn.tank:
                    frappe.throw(_("Tank Connection found but tank is not set for Pump {0}").format(self.pump))
                
                if not conn.warehouse:
                    frappe.throw(_("Tank Connection found but warehouse is not set for Pump {0}").format(self.pump))
                
                # Verify fuel product matches (if set in connection)
                if conn.fuel_product and conn.fuel_product != self.fuel_product:
                    frappe.throw(_(
                        "Fuel product mismatch in Tank Connection. "
                        "Connection: {0}, Sale: {1}"
                    ).format(conn.fuel_product, self.fuel_product))
                
                return {
                    'source': 'tank_connection',
                    'connection_name': conn.connection_name,
                    'tank': conn.tank,
                    'warehouse': conn.warehouse,
                    'pump': conn.pump,
                    'attendant': conn.attendant  # Optional
                }
            
            return None
            
        except Exception as e:
            frappe.log_error(f"Error in get_from_tank_connection_table: {str(e)}", "Tank Connection Query Error")
            return None
    
    def get_from_pump_direct_linkage(self):
        """
        Get connection from direct Pump → Tank → Warehouse linkage
        PRIORITY 2 - Fallback for backward compatibility
        """
        try:
            # Get pump details
            pump = frappe.get_doc("Apple Pump", self.pump)
            
            if not pump.tank:
                frappe.throw(_("Pump {0} is not linked to any tank").format(pump.pump_number))
            
            # Get tank details
            tank = frappe.get_doc("Apple Tank", pump.tank)
            
            if not tank.warehouse:
                frappe.throw(_("Tank {0} is not linked to any warehouse").format(tank.tank_number))
            
            # Verify fuel product matches
            if pump.fuel_product and pump.fuel_product != self.fuel_product:
                frappe.throw(_(
                    "Pump fuel product ({0}) does not match sale fuel product ({1})"
                ).format(pump.fuel_product, self.fuel_product))
            
            return {
                'source': 'pump_direct',
                'tank': pump.tank,
                'warehouse': tank.warehouse,
                'pump': self.pump,
                'attendant': pump.assigned_attendant  # Optional
            }
            
        except Exception as e:
            frappe.log_error(f"Error in get_from_pump_direct_linkage: {str(e)}", "Pump Direct Linkage Error")
            return None
    
    # ═══════════════════════════════════════════════════════════
    # ✅ VALIDATION & SETUP
    # ═══════════════════════════════════════════════════════════
    
    def validate_pump_tank_linkage(self):
        """Validate that pump has proper linkage (either via Tank Connection or direct)"""
        if not self.pump:
            frappe.throw(_("Pump is required for fuel sale"))
        
        if not self.station:
            frappe.throw(_("Station is required for fuel sale"))
        
        # This will check both Tank Connection and direct linkage
        connection = self.get_tank_connection()
        
        if not connection:
            frappe.throw(_("No valid connection found for Pump {0} at Station {1}").format(
                self.pump, self.station
            ))
        
        frappe.logger().info(f"✅ Pump-Tank linkage validated via {connection['source']}")
    
    def set_tank_and_warehouse(self):
        """Set tank and warehouse using priority system"""
        if not self.pump or not self.station:
            return
        
        # Get connection using priority system
        connection = self.get_tank_connection()
        
        if not connection:
            frappe.throw(_("Cannot determine tank and warehouse for Pump {0}").format(self.pump))
        
        # Set tank
        self.tank = connection['tank']
        self.tank_number = frappe.db.get_value("Apple Tank", connection['tank'], "tank_number")
        
        # Set warehouse
        self.warehouse = connection['warehouse']
        
        # Set attendant if available and not already set
        if connection.get('attendant') and not self.attendant:
            self.attendant = connection['attendant']
        
        # Log connection source
        self.connection_source = connection['source']
        if connection['source'] == 'tank_connection':
            self.db_set('connection_source', 'Tank Connection Table', update_modified=False)
        else:
            self.db_set('connection_source', 'Direct Pump Linkage', update_modified=False)
        
        # Verify warehouse belongs to correct company
        warehouse_company = frappe.db.get_value("Warehouse", connection['warehouse'], "company")
        settings = frappe.get_single("Apple Settings")
        
        if warehouse_company != settings.default_company:
            frappe.throw(_(
                "Warehouse {0} belongs to company {1}, but sale is for company {2}"
            ).format(connection['warehouse'], warehouse_company, settings.default_company))
        
        frappe.logger().info(
            f"✅ Complete linkage set via {connection['source']}: "
            f"Station {self.station} → Pump {self.pump} → "
            f"Tank {self.tank_number} → Warehouse {self.warehouse}"
        )
    
    def validate_tank_availability(self):
        """Validate tank has sufficient fuel"""
        if not self.tank or not self.quantity:
            return
        
        tank = frappe.get_doc("Apple Tank", self.tank)
        
        if tank.current_volume < self.quantity:
            frappe.throw(_(
                "Insufficient fuel in tank {0}. Available: {1}L, Required: {2}L"
            ).format(tank.tank_number, tank.current_volume, self.quantity))
        
        frappe.logger().info(
            f"✅ Tank availability validated: {tank.current_volume}L available, "
            f"{self.quantity}L required"
        )
    
    def validate_warehouse_stock(self):
        """Validate warehouse has sufficient stock"""
        if not self.warehouse or not self.fuel_product or not self.quantity:
            return
        
        # Get actual stock in warehouse
        actual_qty = frappe.db.get_value("Bin", {
            "item_code": self.fuel_product,
            "warehouse": self.warehouse
        }, "actual_qty") or 0
        
        if actual_qty < self.quantity:
            frappe.throw(_(
                "Insufficient stock in warehouse {0}. Available: {1}L, Required: {2}L"
            ).format(self.warehouse, actual_qty, self.quantity))
        
        frappe.logger().info(
            f"✅ Warehouse stock validated: {actual_qty}L available in {self.warehouse}, "
            f"{self.quantity}L required"
        )
    
    def validate_shift_status(self):
        """Validate that shift is open"""
        if not self.shift:
            frappe.throw(_("Shift is required for fuel sale"))
        
        shift_status = frappe.db.get_value("Apple Shift", self.shift, "status")
        
        if shift_status != "Open":
            frappe.throw(_("Cannot record sale. Shift {0} is {1}").format(self.shift, shift_status))
        
        frappe.logger().info(f"✅ Shift validation passed: {self.shift} is Open")
    
    # ═══════════════════════════════════════════════════════════
    # 💰 CALCULATIONS
    # ═══════════════════════════════════════════════════════════
    
    def calculate_amount(self):
        """Calculate total amount"""
        if self.quantity and self.rate:
            self.amount = flt(self.quantity) * flt(self.rate)
    
    def calculate_change(self):
        """Calculate change amount for cash payments"""
        if self.payment_mode == "Cash" and self.paid_amount:
            self.change_amount = flt(self.paid_amount) - flt(self.amount)
        else:
            self.change_amount = 0
    
    def calculate_loyalty_points(self):
        """Calculate loyalty points earned"""
        settings = frappe.get_single("Apple Settings")
        
        if settings.enable_loyalty_program and self.quantity:
            points_per_litre = flt(settings.loyalty_points_per_litre) if hasattr(settings, 'loyalty_points_per_litre') else 0
            self.loyalty_points_earned = flt(self.quantity) * points_per_litre
        else:
            self.loyalty_points_earned = 0
    
    # ═══════════════════════════════════════════════════════════
    # 📊 PUMP & TANK UPDATES
    # ═══════════════════════════════════════════════════════════
    
    def update_pump_reading(self):
        """Update pump current reading"""
        try:
            pump = frappe.get_doc("Apple Pump", self.pump)
            old_reading = pump.current_reading or 0
            new_reading = flt(old_reading) + flt(self.quantity)
            
            # Use the update_reading method if available
            if hasattr(pump, 'update_reading'):
                pump.update_reading(new_reading, self.attendant)
            else:
                pump.current_reading = new_reading
                pump.last_reading_date = frappe.utils.now()
                pump.save(ignore_permissions=True)
            
            frappe.logger().info(
                f"✅ Pump {pump.pump_number} reading updated: {old_reading}L → {new_reading}L"
            )
            
        except Exception as e:
            frappe.log_error(f"Error updating pump reading: {str(e)}", "Pump Reading Update Error")
            frappe.throw(_("Failed to update pump reading: {0}").format(str(e)))
    
    def reverse_pump_reading(self):
        """Reverse pump reading on cancellation"""
        try:
            pump = frappe.get_doc("Apple Pump", self.pump)
            old_reading = pump.current_reading or 0
            new_reading = flt(old_reading) - flt(self.quantity)
            
            pump.current_reading = new_reading if new_reading >= 0 else 0
            pump.save(ignore_permissions=True)
            
            frappe.logger().info(
                f"✅ Pump {pump.pump_number} reading reversed: {old_reading}L → {new_reading}L"
            )
            
        except Exception as e:
            frappe.log_error(f"Error reversing pump reading: {str(e)}", "Pump Reading Reverse Error")
    
    def update_tank_volume(self):
        """Update tank volume after sale (CRITICAL - reduces tank balance)"""
        try:
            tank = frappe.get_doc("Apple Tank", self.tank)
            old_volume = tank.current_volume or 0
            new_volume = flt(old_volume) - flt(self.quantity)
            
            if new_volume < 0:
                frappe.throw(_(
                    "Tank volume cannot be negative. Current: {0}L, Sale: {1}L"
                ).format(old_volume, self.quantity))
            
            tank.current_volume = new_volume
            tank.last_updated = frappe.utils.now()
            tank.save(ignore_permissions=True)
            
            # Create tank transaction log
            self.create_tank_transaction_log(tank, old_volume, new_volume, "Sale")
            
            frappe.logger().info(
                f"✅ Tank {tank.tank_number} volume updated: {old_volume}L → {new_volume}L "
                f"(reduced by {self.quantity}L)"
            )
            
        except Exception as e:
            frappe.log_error(f"Error updating tank volume: {str(e)}", "Tank Volume Update Error")
            frappe.throw(_("Failed to update tank volume: {0}").format(str(e)))
    
    def reverse_tank_volume(self):
        """Reverse tank volume on cancellation (adds back to tank)"""
        try:
            tank = frappe.get_doc("Apple Tank", self.tank)
            old_volume = tank.current_volume or 0
            new_volume = flt(old_volume) + flt(self.quantity)
            
            tank.current_volume = new_volume
            tank.last_updated = frappe.utils.now()
            tank.save(ignore_permissions=True)
            
            # Create tank transaction log
            self.create_tank_transaction_log(tank, old_volume, new_volume, "Sale Reversal")
            
            frappe.logger().info(
                f"✅ Tank {tank.tank_number} volume reversed: {old_volume}L → {new_volume}L "
                f"(added back {self.quantity}L)"
            )
            
        except Exception as e:
            frappe.log_error(f"Error reversing tank volume: {str(e)}", "Tank Volume Reverse Error")
    
    def create_tank_transaction_log(self, tank, old_volume, new_volume, transaction_type):
        """Create tank transaction log for audit trail"""
        try:
            frappe.get_doc({
                "doctype": "Apple Tank Transaction",
                "tank": tank.name,
                "tank_number": tank.tank_number,
                "transaction_type": transaction_type,
                "transaction_date": frappe.utils.now(),
                "reference_doctype": "Apple Sale",
                "reference_name": self.name,
                "quantity": self.quantity,
                "opening_volume": old_volume,
                "closing_volume": new_volume,
                "fuel_product": self.fuel_product,
                "pump": self.pump,
                "attendant": self.attendant,
                "shift": self.shift
            }).insert(ignore_permissions=True)
            
        except Exception as e:
            # Don't fail the transaction if logging fails
            frappe.log_error(f"Error creating tank transaction log: {str(e)}", "Tank Transaction Log Error")
    
    # ═══════════════════════════════════════════════════════════
    # 📄 SALES INVOICE CREATION (with update_stock=1)
    # ═══════════════════════════════════════════════════════════
    
    def create_sales_invoice(self):
        """
        Create sales invoice with update_stock=1
        This automatically reduces warehouse stock without needing Stock Entry
        """
        settings = frappe.get_single("Apple Settings")
        
        # Check if auto creation is enabled
        if hasattr(settings, 'auto_create_sales_invoice') and not settings.auto_create_sales_invoice:
            frappe.logger().info("Auto-create sales invoice is disabled")
            return
        
        # Check if invoice already exists
        if self.sales_invoice:
            frappe.logger().info(f"Sales invoice {self.sales_invoice} already exists")
            return
        
        try:
            # Get customer
            customer = self.customer or settings.default_customer or "Walk-in Customer"
            
            # Ensure customer exists
            if not frappe.db.exists("Customer", customer):
                customer = "Walk-in Customer"
            
            # Create Sales Invoice
            invoice = frappe.get_doc({
                "doctype": "Sales Invoice",
                "customer": customer,
                "customer_name": self.customer_name or customer,
                "posting_date": self.posting_date or today(),
                "posting_time": self.posting_time or nowtime(),
                "due_date": self.posting_date or today(),
                "company": settings.default_company,
                
                # CRITICAL: update_stock=1 automatically reduces warehouse stock
                "update_stock": 1,
                
                # Link to sale
                "custom_apple_sale": self.name,
                "custom_pump": self.pump,
                "custom_tank": self.tank,
                "custom_attendant": self.attendant,
                "custom_shift": self.shift,
                
                # Items
                "items": [{
                    "item_code": self.fuel_product,
                    "item_name": frappe.db.get_value("Item", self.fuel_product, "item_name"),
                    "qty": self.quantity,
                    "rate": self.rate,
                    "amount": self.amount,
                    "warehouse": self.warehouse,  # From tank connection or pump linkage
                    "uom": "Litre",
                    "stock_uom": "Litre",
                    "conversion_factor": 1
                }]
            })
            
            # Add payment entry if not credit
            if self.payment_mode != "Credit":
                # Get mode of payment
                mode_of_payment = self.payment_mode
                if not frappe.db.exists("Mode of Payment", mode_of_payment):
                    mode_of_payment = "Cash"
                
                invoice.append("payments", {
                    "mode_of_payment": mode_of_payment,
                    "amount": self.amount
                })
                
                # Set as paid
                invoice.is_pos = 1
                invoice.pos_profile = settings.pos_profile if hasattr(settings, 'pos_profile') else None
            
            # Insert and submit
            invoice.insert(ignore_permissions=True)
            invoice.submit()
            
            # Link back to sale
            self.sales_invoice = invoice.name
            self.db_set('sales_invoice', invoice.name, update_modified=False)
            
            frappe.logger().info(
                f"✅ Sales Invoice {invoice.name} created and submitted. "
                f"Warehouse {self.warehouse} stock reduced by {self.quantity}L automatically."
            )
            
        except Exception as e:
            frappe.log_error(f"Error creating sales invoice: {str(e)}", "Sales Invoice Creation Error")
            frappe.throw(_("Failed to create sales invoice: {0}").format(str(e)))
    
    # ═══════════════════════════════════════════════════════════
    # 💵 PAYMENT ENTRY CREATION
    # ═══════════════════════════════════════════════════════════
    
    def create_payment_entry(self):
        """Create payment entry for non-credit sales"""
        # Skip if credit sale or already has payment
        if self.payment_mode == "Credit" or self.payment_entry:
            return
        
        # Skip if payment already recorded in invoice
        if self.sales_invoice:
            invoice = frappe.get_doc("Sales Invoice", self.sales_invoice)
            if invoice.is_pos and invoice.payments:
                frappe.logger().info("Payment already recorded in POS invoice")
                return
        
        try:
            settings = frappe.get_single("Apple Settings")
            
            # Get mode of payment
            mode_of_payment = self.payment_mode
            if not frappe.db.exists("Mode of Payment", mode_of_payment):
                mode_of_payment = "Cash"
            
            # Get payment account
            payment_account = frappe.db.get_value(
                "Mode of Payment Account",
                {"parent": mode_of_payment, "company": settings.default_company},
                "default_account"
            )
            
            if not payment_account:
                frappe.logger().info(f"No payment account found for {mode_of_payment}")
                return
            
            # Create Payment Entry
            payment = frappe.get_doc({
                "doctype": "Payment Entry",
                "payment_type": "Receive",
                "mode_of_payment": mode_of_payment,
                "posting_date": self.posting_date or today(),
                "company": settings.default_company,
                "paid_from": frappe.db.get_value("Customer", self.customer, "default_receivable_account") if self.customer else None,
                "paid_to": payment_account,
                "paid_amount": self.amount,
                "received_amount": self.amount,
                "reference_no": self.reference_number,
                "reference_date": self.posting_date or today(),
                "party_type": "Customer",
                "party": self.customer or settings.default_customer,
                "custom_apple_sale": self.name
            })
            
            # Add reference to sales invoice
            if self.sales_invoice:
                payment.append("references", {
                    "reference_doctype": "Sales Invoice",
                    "reference_name": self.sales_invoice,
                    "allocated_amount": self.amount
                })
            
            payment.insert(ignore_permissions=True)
            payment.submit()
            
            # Link back to sale
            self.payment_entry = payment.name
            self.db_set('payment_entry', payment.name, update_modified=False)
            
            frappe.logger().info(f"✅ Payment Entry {payment.name} created")
            
        except Exception as e:
            # Don't fail the transaction if payment entry fails
            frappe.log_error(f"Error creating payment entry: {str(e)}", "Payment Entry Creation Error")
    
    # ═══════════════════════════════════════════════════════════
    # 👤 CUSTOMER LOYALTY
    # ═══════════════════════════════════════════════════════════
    
    def update_customer_loyalty(self):
        """Update customer loyalty points"""
        if not self.customer or not self.loyalty_points_earned:
            return
        
        try:
            # Check if Apple Customer exists
            if not frappe.db.exists("Apple Customer", self.customer):
                frappe.logger().info(f"Apple Customer {self.customer} not found, skipping loyalty update")
                return
            
            customer = frappe.get_doc("Apple Customer", self.customer)
            
            # Add earned points
            customer.loyalty_points = flt(customer.loyalty_points) + flt(self.loyalty_points_earned)
            
            # Deduct redeemed points
            if self.loyalty_points_redeemed:
                customer.loyalty_points -= flt(self.loyalty_points_redeemed)
            
            customer.last_purchase_date = self.posting_date
            customer.save(ignore_permissions=True)
            
            frappe.logger().info(
                f"✅ Loyalty points updated for customer {self.customer}: "
                f"+{self.loyalty_points_earned} points"
            )
            
        except Exception as e:
            frappe.log_error(f"Error updating customer loyalty: {str(e)}", "Customer Loyalty Update Error")
    
    def reverse_customer_loyalty(self):
        """Reverse customer loyalty points on cancellation"""
        if not self.customer or not self.loyalty_points_earned:
            return
        
        try:
            if not frappe.db.exists("Apple Customer", self.customer):
                return
            
            customer = frappe.get_doc("Apple Customer", self.customer)
            
            # Reverse earned points
            customer.loyalty_points = flt(customer.loyalty_points) - flt(self.loyalty_points_earned)
            
            # Add back redeemed points
            if self.loyalty_points_redeemed:
                customer.loyalty_points += flt(self.loyalty_points_redeemed)
            
            customer.save(ignore_permissions=True)
            
            frappe.logger().info(f"✅ Loyalty points reversed for customer {self.customer}")
            
        except Exception as e:
            frappe.log_error(f"Error reversing customer loyalty: {str(e)}", "Customer Loyalty Reverse Error")
    
    # ═══════════════════════════════════════════════════════════
    # ⏰ SHIFT UPDATES
    # ═══════════════════════════════════════════════════════════
    
    def update_shift_totals(self):
        """Update shift sales totals"""
        if not self.shift:
            return
        
        try:
            shift = frappe.get_doc("Apple Shift", self.shift)
            
            # Initialize if not set
            if not shift.total_sales:
                shift.total_sales = 0
            if not shift.total_volume:
                shift.total_volume = 0
            if not shift.transaction_count:
                shift.transaction_count = 0
            
            # Update totals
            shift.total_sales = flt(shift.total_sales) + flt(self.amount)
            shift.total_volume = flt(shift.total_volume) + flt(self.quantity)
            shift.transaction_count = int(shift.transaction_count) + 1
            
            shift.save(ignore_permissions=True)
            
            frappe.logger().info(
                f"✅ Shift {self.shift} totals updated: "
                f"Sales: ₦{shift.total_sales}, Volume: {shift.total_volume}L, "
                f"Transactions: {shift.transaction_count}"
            )
            
        except Exception as e:
            frappe.log_error(f"Error updating shift totals: {str(e)}", "Shift Update Error")
    
    def reverse_shift_totals(self):
        """Reverse shift totals on cancellation"""
        if not self.shift:
            return
        
        try:
            shift = frappe.get_doc("Apple Shift", self.shift)
            
            # Reverse totals
            shift.total_sales = flt(shift.total_sales) - flt(self.amount)
            shift.total_volume = flt(shift.total_volume) - flt(self.quantity)
            shift.transaction_count = int(shift.transaction_count) - 1
            
            # Ensure non-negative values
            shift.total_sales = max(0, shift.total_sales)
            shift.total_volume = max(0, shift.total_volume)
            shift.transaction_count = max(0, shift.transaction_count)
            
            shift.save(ignore_permissions=True)
            
            frappe.logger().info(f"✅ Shift {self.shift} totals reversed")
            
        except Exception as e:
            frappe.log_error(f"Error reversing shift totals: {str(e)}", "Shift Reverse Error")
    
    # ═══════════════════════════════════════════════════════════
    # 🔗 LINKAGE TRACKING
    # ═══════════════════════════════════════════════════════════
    
    def create_sale_linkage_record(self):
        """Create explicit linkage record for audit trail"""
        try:
            frappe.get_doc({
                "doctype": "Apple Sale Linkage",
                "sale": self.name,
                "pump": self.pump,
                "tank": self.tank,
                "warehouse": self.warehouse,
                "attendant": self.attendant,
                "shift": self.shift,
                "station": self.station,
                "fuel_product": self.fuel_product,
                "quantity": self.quantity,
                "amount": self.amount,
                "connection_source": getattr(self, 'connection_source', 'Unknown'),
                "link_date": frappe.utils.now(),
                "link_status": "Active"
            }).insert(ignore_permissions=True)
            
            frappe.logger().info(f"✅ Sale linkage record created for {self.name}")
            
        except Exception as e:
            # Don't fail transaction if linkage record fails
            frappe.log_error(f"Error creating sale linkage: {str(e)}", "Sale Linkage Error")
    
    # ═══════════════════════════════════════════════════════════
    # ❌ CANCELLATION
    # ═══════════════════════════════════════════════════════════
    
    def cancel_linked_documents(self):
        """Cancel all linked documents"""
        try:
            # Cancel Payment Entry first
            if self.payment_entry:
                payment = frappe.get_doc("Payment Entry", self.payment_entry)
                if payment.docstatus == 1:
                    payment.cancel()
                    frappe.logger().info(f"✅ Payment Entry {self.payment_entry} cancelled")
            
            # Cancel Sales Invoice (this will automatically reverse warehouse stock)
            if self.sales_invoice:
                invoice = frappe.get_doc("Sales Invoice", self.sales_invoice)
                if invoice.docstatus == 1:
                    invoice.cancel()
                    frappe.logger().info(
                        f"✅ Sales Invoice {self.sales_invoice} cancelled. "
                        f"Warehouse stock automatically added back."
                    )
            
        except Exception as e:
            frappe.log_error(f"Error cancelling linked documents: {str(e)}", "Cancel Documents Error")
            frappe.throw(_("Failed to cancel linked documents: {0}").format(str(e)))


# ═══════════════════════════════════════════════════════════
# 🌐 WHITELISTED API FUNCTIONS
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def get_pump_connection_details(pump, station):
    """
    Get complete connection details for a pump using priority system
    Priority 1: Tank Connection table
    Priority 2: Direct Pump linkage
    """
    try:
        # First check Tank Connection table
        connection = frappe.db.sql("""
            SELECT 
                tc.tank,
                tc.warehouse,
                tc.pump,
                tc.attendant,
                tc.fuel_product,
                tc.enabled,
                t.tank_number,
                t.capacity,
                t.current_volume,
                w.warehouse_name,
                'tank_connection' as source
            FROM `tabApple Tank Connection` tc
            LEFT JOIN `tabApple Tank` t ON tc.tank = t.name
            LEFT JOIN `tabWarehouse` w ON tc.warehouse = w.name
            WHERE tc.parent = %(station)s
                AND tc.parentfield = 'tank_connection'
                AND tc.parenttype = 'Apple Station'
                AND tc.pump = %(pump)s
                AND tc.enabled = 1
            LIMIT 1
        """, {
            'station': station,
            'pump': pump
        }, as_dict=1)
        
        if connection and len(connection) > 0:
            conn = connection[0]
            
            # Get warehouse stock
            warehouse_stock = frappe.db.get_value("Bin", {
                "item_code": conn.fuel_product,
                "warehouse": conn.warehouse
            }, "actual_qty") or 0
            
            return {
                "success": True,
                "source": "tank_connection",
                "pump": pump,
                "tank": conn.tank,
                "tank_number": conn.tank_number,
                "tank_capacity": conn.capacity,
                "tank_current_volume": conn.current_volume,
                "warehouse": conn.warehouse,
                "warehouse_name": conn.warehouse_name,
                "warehouse_stock": warehouse_stock,
                "fuel_product": conn.fuel_product,
                "attendant": conn.attendant,
                "enabled": conn.enabled
            }
        
        # Fall back to direct pump linkage
        pump_doc = frappe.get_doc("Apple Pump", pump)
        
        if not pump_doc.tank:
            return {
                "success": False,
                "error": "Pump is not linked to any tank (neither in Tank Connection nor direct linkage)"
            }
        
        tank_doc = frappe.get_doc("Apple Tank", pump_doc.tank)
        
        if not tank_doc.warehouse:
            return {
                "success": False,
                "error": "Tank is not linked to any warehouse"
            }
        
        # Get warehouse stock
        warehouse_stock = frappe.db.get_value("Bin", {
            "item_code": pump_doc.fuel_product,
            "warehouse": tank_doc.warehouse
        }, "actual_qty") or 0
        
        return {
            "success": True,
            "source": "pump_direct",
            "pump": pump,
            "pump_number": pump_doc.pump_number,
            "tank": pump_doc.tank,
            "tank_number": tank_doc.tank_number,
            "tank_capacity": tank_doc.capacity,
            "tank_current_volume": tank_doc.current_volume,
            "warehouse": tank_doc.warehouse,
            "warehouse_stock": warehouse_stock,
            "fuel_product": pump_doc.fuel_product,
            "attendant": pump_doc.assigned_attendant,
            "current_reading": pump_doc.current_reading
        }
        
    except Exception as e:
        frappe.log_error(f"Error getting pump connection: {str(e)}", "Get Pump Connection Error")
        return {
            "success": False,
            "error": str(e)
        }


@frappe.whitelist()
def record_sale(sale_data):
    """Record a new fuel sale with Tank Connection priority"""
    try:
        # Parse sale data
        if isinstance(sale_data, str):
            sale_data = json.loads(sale_data)
        
        frappe.logger().info(f"🔄 Recording new sale: {json.dumps(sale_data, indent=2)}")
        
        # Create sale document
        sale = frappe.get_doc({
            "doctype": "Apple Sale",
            "posting_date": sale_data.get("posting_date") or today(),
            "posting_time": sale_data.get("posting_time") or nowtime(),
            "station": sale_data.get("station"),
            "shift": sale_data.get("shift"),
            "pump": sale_data.get("pump"),
            "attendant": sale_data.get("attendant"),
            "fuel_product": sale_data.get("fuel_product"),
            "quantity": flt(sale_data.get("quantity")),
            "rate": flt(sale_data.get("rate")),
            "customer": sale_data.get("customer"),
            "customer_name": sale_data.get("customer_name"),
            "vehicle_number": sale_data.get("vehicle_number"),
            "loyalty_card": sale_data.get("loyalty_card"),
            "payment_mode": sale_data.get("payment_mode", "Cash"),
            "paid_amount": flt(sale_data.get("paid_amount")),
            "reference_number": sale_data.get("reference_number")
        })
        
        sale.insert()
        sale.submit()
        
        frappe.logger().info(f"✅ Sale {sale.name} recorded successfully")
        
        return {
            "success": True,
            "sale_id": sale.name,
            "amount": sale.amount,
            "change_amount": sale.change_amount,
            "loyalty_points_earned": sale.loyalty_points_earned,
            "sales_invoice": sale.sales_invoice,
            "tank": sale.tank,
            "warehouse": sale.warehouse,
            "connection_source": getattr(sale, 'connection_source', 'Unknown')
        }
    
    except Exception as e:
        frappe.db.rollback()
        frappe.log_error(f"Error recording sale: {str(e)}", "Record Sale API Error")
        return {
            "success": False,
            "error": str(e)
        }


@frappe.whitelist()
def get_fuel_price(fuel_product, price_list=None):
    """Get current fuel price from price list"""
    try:
        if not price_list:
            settings = frappe.get_single("Apple Settings")
            price_list = settings.default_price_list if hasattr(settings, 'default_price_list') else "Standard Selling"
        
        # Try to get from Item Price
        price = frappe.db.get_value("Item Price", {
            "item_code": fuel_product,
            "price_list": price_list,
            "selling": 1
        }, "price_list_rate")
        
        # Fallback to item's standard rate
        if not price:
            price = frappe.db.get_value("Item", fuel_product, "standard_rate")
        
        if not price:
            return {
                "success": False,
                "error": f"No price found for {fuel_product}"
            }
        
        return {
            "success": True,
            "price": price,
            "fuel_product": fuel_product,
            "price_list": price_list
        }
    
    except Exception as e:
        frappe.log_error(f"Error getting fuel price: {str(e)}", "Get Fuel Price Error")
        return {
            "success": False,
            "error": str(e)
        }


@frappe.whitelist()
def validate_sale_before_submit(pump, station, quantity):
    """Validate sale can be processed before submission"""
    try:
        quantity = flt(quantity)
        
        # Get connection details using priority system
        conn_result = get_pump_connection_details(pump, station)
        
        if not conn_result.get("success"):
            return {
                "success": False,
                "errors": [conn_result.get("error")]
            }
        
        errors = []
        
        # Check tank volume
        if conn_result["tank_current_volume"] < quantity:
            errors.append(
                f"Insufficient tank volume. Available: {conn_result['tank_current_volume']}L"
            )
        
        # Check warehouse stock
        if conn_result["warehouse_stock"] < quantity:
            errors.append(
                f"Insufficient warehouse stock. Available: {conn_result['warehouse_stock']}L"
            )
        
        if errors:
            return {
                "success": False,
                "errors": errors
            }
        
        return {
            "success": True,
            "message": "Validation passed",
            "connection_source": conn_result["source"]
        }
    
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }