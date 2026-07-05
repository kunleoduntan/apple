# -*- coding: utf-8 -*-
# Copyright (c) 2024, Your Company and contributors
# For license information, please see license.txt

from __future__ import unicode_literals
import frappe
from frappe.model.document import Document
from frappe.utils import flt, nowdate

class AppleDelivery(Document):
    
    def validate(self):
        """Validate the delivery document"""
        self.calculate_totals()
        self.validate_tank_capacity()
    
    def calculate_totals(self):
        """Calculate total amount"""
        self.total_amount = flt(self.delivery_quantity) * flt(self.unit_price)
    
    def validate_tank_capacity(self):
        """Check if tank has enough space for delivery"""
        if self.tank:
            tank = frappe.get_doc("Apple Tank", self.tank)
            
            # Calculate available space
            available_space = tank.capacity - tank.current_volume
            
            if self.delivery_quantity > available_space:
                frappe.throw(
                    f"Tank {tank.tank_number} only has {available_space}L available space. "
                    f"Cannot receive {self.delivery_quantity}L"
                )
    
    def before_submit(self):
        """Actions before submission"""
        # Create purchase invoice BEFORE submission
        if self.create_purchase_invoice and not self.purchase_invoice:
            pi = self.create_purchase_invoice_doc()
            if pi:
                # Link the purchase invoice to this delivery
                self.purchase_invoice = pi.name
                frappe.msgprint(f"Purchase Invoice {pi.name} created successfully")
    
    def on_submit(self):
        """Actions on submission"""
        # Update tank volume
        self.update_tank_volume()
        
        # Update stock ledger
        self.update_stock_ledger()
        
        frappe.msgprint(f"Delivery submitted successfully. Tank updated with {self.delivery_quantity}L")
    
    def on_cancel(self):
        """Actions on cancellation"""
        # Reverse tank volume update
        self.reverse_tank_volume()
        
        # Cancel purchase invoice if it exists
        if self.purchase_invoice:
            self.cancel_purchase_invoice()
    
    def update_tank_volume(self):
        """Update the tank volume after delivery"""
        if not self.tank:
            return
        
        tank = frappe.get_doc("Apple Tank", self.tank)
        
        # Add delivered quantity to current volume
        tank.current_volume = flt(tank.current_volume) + flt(self.delivery_quantity)
        
        # Recalculate available volume
        tank.available_volume = tank.capacity - tank.current_volume
        
        # Update tank
        tank.save(ignore_permissions=True)
        
        # Add comment to tank
        tank.add_comment(
            "Comment",
            f"Delivery {self.name}: Added {self.delivery_quantity}L"
        )
    
    def reverse_tank_volume(self):
        """Reverse tank volume update on cancellation"""
        if not self.tank:
            return
        
        tank = frappe.get_doc("Apple Tank", self.tank)
        
        # Subtract delivered quantity from current volume
        tank.current_volume = flt(tank.current_volume) - flt(self.delivery_quantity)
        
        # Ensure it doesn't go below 0
        if tank.current_volume < 0:
            tank.current_volume = 0
        
        # Recalculate available volume
        tank.available_volume = tank.capacity - tank.current_volume
        
        # Update tank
        tank.save(ignore_permissions=True)
        
        # Add comment to tank
        tank.add_comment(
            "Comment",
            f"Delivery {self.name} cancelled: Removed {self.delivery_quantity}L"
        )


    
    def create_purchase_invoice_doc(self):
        """Create Purchase Invoice from Delivery"""
        try:
            # Get supplier
            if not self.supplier:
                frappe.throw("Supplier is required to create Purchase Invoice")
            
            # Create Purchase Invoice
            pi = frappe.get_doc({
                "doctype": "Purchase Invoice",
                "supplier": self.supplier,
                "posting_date": self.delivery_date,
                "bill_no": self.delivery_note_no,
                "bill_date": self.delivery_date,
                "set_warehouse": self.warehouse,
                "update_stock": 1,
                "items": [{
                    "item_code": self.fuel_product,
                    "qty": self.delivery_quantity,
                    "rate": self.unit_price,
                    "warehouse": self.warehouse
                }],
                "remarks": f"Purchase Invoice for Delivery {self.name}"
            })
            
            pi.insert(ignore_permissions=True)
            
            # Auto-submit if configured
            if self.auto_submit_purchase_invoice:
                pi.submit()
            
            return pi
            
        except Exception as e:
            frappe.log_error(
                frappe.get_traceback(), 
                f"Error creating purchase invoice for {self.name}"
            )
            frappe.throw(f"Error creating purchase invoice: {str(e)}")
    
    def cancel_purchase_invoice(self):
        """Cancel linked purchase invoice"""
        try:
            if self.purchase_invoice:
                pi = frappe.get_doc("Purchase Invoice", self.purchase_invoice)
                if pi.docstatus == 1:  # If submitted
                    pi.cancel()
                    frappe.msgprint(f"Purchase Invoice {self.purchase_invoice} cancelled")
        except Exception as e:
            frappe.log_error(
                frappe.get_traceback(),
                f"Error cancelling purchase invoice {self.purchase_invoice}"
            )


# Additional helper functions

@frappe.whitelist()
def get_tank_details(tank):
    """Get tank details for delivery form"""
    if not tank:
        return {}
    
    tank_doc = frappe.get_doc("Apple Tank", tank)
    
    return {
        "fuel_product": tank_doc.fuel_product,
        "warehouse": tank_doc.warehouse,
        "current_volume": tank_doc.current_volume,
        "available_volume": tank_doc.available_volume,
        "capacity": tank_doc.capacity
    }


@frappe.whitelist()
def create_delivery_from_purchase_order(purchase_order):
    """Create delivery document from Purchase Order"""
    po = frappe.get_doc("Purchase Order", purchase_order)
    
    # Create delivery document
    delivery = frappe.new_doc("Apple Delivery")
    delivery.supplier = po.supplier
    delivery.delivery_date = nowdate()
    
    # Get first item (assuming fuel delivery)
    if po.items:
        item = po.items[0]
        delivery.fuel_product = item.item_code
        delivery.quantity_ordered = item.qty
        delivery.unit_price = item.rate
        delivery.warehouse = item.warehouse
    
    return delivery