# Copyright (c) 2024, Your Company and contributors
# For license information, please see license.txt

"""
Apple POS API
All POS-related operations including sales, payments, customer lookup
"""

import frappe
from frappe import _
from frappe.utils import flt, now, today
import json


@frappe.whitelist()
def get_pos_data(station):
    """
    Get all data needed to initialize POS
    Returns: station info, active shift, pumps, fuel products, prices
    """
    try:
        # Get station info
        station_doc = frappe.get_doc("Apple Station", station)
        
        # Get active shift for current user
        user_attendant = frappe.db.get_value("Apple Attendant", {"user": frappe.session.user}, "name")
        active_shift = None
        
        if user_attendant:
            shift = frappe.db.get_value("Apple Shift", {
                "attendant": user_attendant,
                "status": "Open"
            }, ["name", "shift_type", "start_time", "opening_cash"], as_dict=True)
            active_shift = shift
        
        # Get active pumps
        pumps = frappe.get_all(
            "Apple Pump",
            filters={"station": station, "status": "Active"},
            fields=["name", "pump_number", "fuel_product", "tank", "current_reading"]
        )
        
        # Get fuel products with prices
        settings = frappe.get_single("Apple Settings")
        fuel_products = []
        
        for pump in pumps:
            if pump.fuel_product not in [p["item_code"] for p in fuel_products]:
                price = frappe.db.get_value("Item Price", {
                    "item_code": pump.fuel_product,
                    "price_list": settings.default_price_list,
                    "selling": 1
                }, "price_list_rate") or 0
                
                item_name = frappe.db.get_value("Item", pump.fuel_product, "item_name")
                
                fuel_products.append({
                    "item_code": pump.fuel_product,
                    "item_name": item_name,
                    "price": price
                })
        
        return {
            "success": True,
            "station": {
                "name": station_doc.name,
                "station_name": station_doc.station_name,
                "station_code": station_doc.station_code
            },
            "active_shift": active_shift,
            "attendant": user_attendant,
            "pumps": pumps,
            "fuel_products": fuel_products,
            "settings": {
                "enable_loyalty": settings.enable_loyalty_program,
                "enable_offline": settings.enable_offline_pos,
                "loyalty_points_per_litre": settings.loyalty_points_per_litre
            }
        }
    
    except Exception as e:
        frappe.log_error(f"Error getting POS data: {str(e)}", "POS API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def process_sale(sale_data):
    """
    Process a fuel sale transaction
    Main POS function for recording sales
    """
    try:
        # Parse sale data
        if isinstance(sale_data, str):
            sale_data = json.loads(sale_data)
        
        # Validate required fields
        required_fields = ["station", "pump", "attendant", "fuel_product", "quantity", "rate", "payment_mode"]
        for field in required_fields:
            if not sale_data.get(field):
                return {"success": False, "error": f"Missing required field: {field}"}
        
        # Check if shift is open
        if sale_data.get("shift"):
            shift_status = frappe.db.get_value("Apple Shift", sale_data["shift"], "status")
            if shift_status != "Open":
                return {"success": False, "error": "Shift is not open. Please start a shift first."}
        
        # Create sale document
        sale = frappe.get_doc({
            "doctype": "Apple Sale",
            "posting_date": sale_data.get("posting_date") or today(),
            "posting_time": sale_data.get("posting_time") or now(),
            "station": sale_data["station"],
            "shift": sale_data.get("shift"),
            "pump": sale_data["pump"],
            "attendant": sale_data["attendant"],
            "fuel_product": sale_data["fuel_product"],
            "quantity": flt(sale_data["quantity"]),
            "rate": flt(sale_data["rate"]),
            "customer": sale_data.get("customer"),
            "vehicle_number": sale_data.get("vehicle_number"),
            "loyalty_card": sale_data.get("loyalty_card"),
            "loyalty_points_redeemed": flt(sale_data.get("loyalty_points_redeemed", 0)),
            "payment_mode": sale_data["payment_mode"],
            "paid_amount": flt(sale_data["paid_amount"]),
            "reference_number": sale_data.get("reference_number")
        })
        
        sale.insert()
        sale.submit()
        
        return {
            "success": True,
            "sale_id": sale.name,
            "amount": sale.amount,
            "change_amount": sale.change_amount,
            "loyalty_points_earned": sale.loyalty_points_earned,
            "message": f"Sale {sale.name} completed successfully!"
        }
    
    except Exception as e:
        frappe.log_error(f"Error processing sale: {str(e)}", "POS API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def quick_sale(pump, quantity, payment_mode="Cash", paid_amount=None, customer=None):
    """
    Quick sale function for fast transactions
    Auto-fetches attendant, shift, station, and current fuel price
    """
    try:
        # Get pump details
        pump_doc = frappe.get_doc("Apple Pump", pump)
        
        # Get current attendant
        user_attendant = frappe.db.get_value("Apple Attendant", {"user": frappe.session.user}, "name")
        if not user_attendant:
            return {"success": False, "error": "No attendant associated with current user"}
        
        # Get active shift
        active_shift = frappe.db.get_value("Apple Shift", {
            "attendant": user_attendant,
            "status": "Open"
        }, "name")
        
        if not active_shift:
            return {"success": False, "error": "No active shift found. Please start a shift first."}
        
        # Get current fuel price
        settings = frappe.get_single("Apple Settings")
        price = frappe.db.get_value("Item Price", {
            "item_code": pump_doc.fuel_product,
            "price_list": settings.default_price_list,
            "selling": 1
        }, "price_list_rate")
        
        if not price:
            price = frappe.db.get_value("Item", pump_doc.fuel_product, "standard_rate")
        
        if not price:
            return {"success": False, "error": "No price found for fuel product"}
        
        # Calculate amount
        amount = flt(quantity) * flt(price)
        
        # Use amount as paid_amount if not provided (for cash)
        if not paid_amount and payment_mode == "Cash":
            paid_amount = amount
        
        # Create sale
        sale_data = {
            "station": pump_doc.station,
            "shift": active_shift,
            "pump": pump,
            "attendant": user_attendant,
            "fuel_product": pump_doc.fuel_product,
            "quantity": quantity,
            "rate": price,
            "payment_mode": payment_mode,
            "paid_amount": paid_amount or amount,
            "customer": customer
        }
        
        return process_sale(json.dumps(sale_data))
    
    except Exception as e:
        frappe.log_error(f"Error in quick sale: {str(e)}", "POS API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def calculate_sale_amount(fuel_product, quantity):
    """
    Calculate sale amount based on quantity
    """
    try:
        settings = frappe.get_single("Apple Settings")
        
        price = frappe.db.get_value("Item Price", {
            "item_code": fuel_product,
            "price_list": settings.default_price_list,
            "selling": 1
        }, "price_list_rate")
        
        if not price:
            price = frappe.db.get_value("Item", fuel_product, "standard_rate")
        
        if not price:
            return {"success": False, "error": "No price found for fuel product"}
        
        amount = flt(quantity) * flt(price)
        
        return {
            "success": True,
            "quantity": flt(quantity),
            "rate": flt(price),
            "amount": amount
        }
    
    except Exception as e:
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def calculate_quantity_from_amount(fuel_product, amount):
    """
    Calculate quantity from amount (reverse calculation)
    """
    try:
        settings = frappe.get_single("Apple Settings")
        
        price = frappe.db.get_value("Item Price", {
            "item_code": fuel_product,
            "price_list": settings.default_price_list,
            "selling": 1
        }, "price_list_rate")
        
        if not price:
            price = frappe.db.get_value("Item", fuel_product, "standard_rate")
        
        if not price or price == 0:
            return {"success": False, "error": "No price found for fuel product"}
        
        quantity = flt(amount) / flt(price)
        
        return {
            "success": True,
            "amount": flt(amount),
            "rate": flt(price),
            "quantity": quantity
        }
    
    except Exception as e:
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def get_recent_sales(station=None, attendant=None, limit=10):
    """
    Get recent sales for display
    """
    try:
        filters = {"docstatus": 1}
        
        if station:
            filters["station"] = station
        
        if attendant:
            filters["attendant"] = attendant
        
        sales = frappe.get_all(
            "Apple Sale",
            filters=filters,
            fields=[
                "name", "posting_date", "posting_time", "pump", "fuel_product",
                "quantity", "amount", "payment_mode", "customer_name"
            ],
            order_by="posting_date desc, posting_time desc",
            limit=limit
        )
        
        return {"success": True, "sales": sales}
    
    except Exception as e:
        frappe.log_error(f"Error getting recent sales: {str(e)}", "POS API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def void_sale(sale_id, reason):
    """
    Void/Cancel a sale
    """
    try:
        sale = frappe.get_doc("Apple Sale", sale_id)
        
        if sale.docstatus != 1:
            return {"success": False, "error": "Only submitted sales can be cancelled"}
        
        # Check permissions
        if not frappe.has_permission("Apple Sale", "cancel"):
            return {"success": False, "error": "You don't have permission to cancel sales"}
        
        sale.add_comment("Comment", f"Sale voided. Reason: {reason}")
        sale.cancel()
        
        return {
            "success": True,
            "message": f"Sale {sale_id} has been voided"
        }
    
    except Exception as e:
        frappe.log_error(f"Error voiding sale: {str(e)}", "POS API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def print_receipt(sale_id):
    """
    Generate receipt data for printing
    """
    try:
        sale = frappe.get_doc("Apple Sale", sale_id)
        station = frappe.get_doc("Apple Station", sale.station)
        
        receipt_data = {
            "sale_id": sale.name,
            "station_name": station.station_name,
            "station_address": station.address,
            "station_phone": station.phone,
            "date": sale.posting_date,
            "time": sale.posting_time,
            "attendant": sale.attendant,
            "pump": sale.pump,
            "fuel_product": sale.fuel_product,
            "quantity": sale.quantity,
            "rate": sale.rate,
            "amount": sale.amount,
            "payment_mode": sale.payment_mode,
            "paid_amount": sale.paid_amount,
            "change_amount": sale.change_amount,
            "loyalty_points_earned": sale.loyalty_points_earned,
            "customer_name": sale.customer_name or "Walk-in Customer",
            "vehicle_number": sale.vehicle_number
        }
        
        return {"success": True, "receipt": receipt_data}
    
    except Exception as e:
        return {"success": False, "error": str(e)}