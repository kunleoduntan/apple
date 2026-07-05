# Copyright (c) 2024, Your Company and contributors
# For license information, please see license.txt

"""
Apple Shift Management API
Shift operations, reconciliation, handover
"""

import frappe
from frappe import _
from frappe.utils import now, today, flt
import json


@frappe.whitelist()
def start_shift(shift_data):
    """
    Start a new shift
    """
    try:
        if isinstance(shift_data, str):
            shift_data = json.loads(shift_data)
        
        # Check if attendant already has an open shift
        existing_shift = frappe.db.get_value("Apple Shift", {
            "attendant": shift_data["attendant"],
            "status": "Open"
        }, "name")
        
        if existing_shift:
            return {
                "success": False,
                "error": f"Attendant already has an open shift: {existing_shift}"
            }
        
        # Create shift
        shift = frappe.get_doc({
            "doctype": "Apple Shift",
            "shift_date": shift_data.get("shift_date") or today(),
            "shift_type": shift_data["shift_type"],
            "station": shift_data["station"],
            "attendant": shift_data["attendant"],
            "start_time": now(),
            "opening_cash": flt(shift_data["opening_cash"]),
            "opening_notes": shift_data.get("opening_notes"),
            "status": "Open"
        })
        
        # Get pump readings for opening
        pumps = frappe.get_all(
            "Apple Pump",
            filters={"station": shift_data["station"], "status": "Active"},
            fields=["name", "current_reading", "fuel_product"]
        )
        
        settings = frappe.get_single("Apple Settings")
        
        for pump in pumps:
            # Get current fuel price
            rate = frappe.db.get_value("Item Price", {
                "item_code": pump.fuel_product,
                "price_list": settings.default_price_list,
                "selling": 1
            }, "price_list_rate") or 0
            
            shift.append("pump_readings", {
                "pump": pump.name,
                "fuel_product": pump.fuel_product,
                "opening_reading": pump.current_reading,
                "rate": rate
            })
        
        shift.insert()
        
        return {
            "success": True,
            "shift_id": shift.name,
            "start_time": shift.start_time,
            "message": f"Shift {shift.name} started successfully!"
        }
    
    except Exception as e:
        frappe.log_error(f"Error starting shift: {str(e)}", "Shift API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def close_shift(shift_id, closing_data):
    """
    Close an open shift
    """
    try:
        if isinstance(closing_data, str):
            closing_data = json.loads(closing_data)
        
        shift = frappe.get_doc("Apple Shift", shift_id)
        
        if shift.status != "Open":
            return {"success": False, "error": f"Shift {shift_id} is not open"}
        
        # Update closing pump readings
        for reading in shift.pump_readings:
            pump = frappe.get_doc("Apple Pump", reading.pump)
            reading.closing_reading = pump.current_reading
        
        # Add expenses if provided
        if closing_data.get("expenses"):
            for expense in closing_data["expenses"]:
                shift.append("expenses", {
                    "expense_type": expense["expense_type"],
                    "description": expense["description"],
                    "amount": flt(expense["amount"]),
                    "paid_to": expense.get("paid_to")
                })
        
        shift.closing_cash = flt(closing_data["closing_cash"])
        shift.closing_notes = closing_data.get("closing_notes")
        shift.end_time = now()
        shift.status = "Closed"
        
        shift.save()
        
        return {
            "success": True,
            "shift_id": shift.name,
            "cash_variance": shift.cash_variance,
            "sales_variance": shift.sales_variance,
            "total_sales": shift.total_sales,
            "message": f"Shift {shift.name} closed successfully!"
        }
    
    except Exception as e:
        frappe.log_error(f"Error closing shift: {str(e)}", "Shift API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def get_active_shift(attendant=None, station=None):
    """
    Get currently active shift
    """
    try:
        filters = {"status": "Open"}
        
        if attendant:
            filters["attendant"] = attendant
        elif station:
            filters["station"] = station
        else:
            # Get current user's attendant record
            user_attendant = frappe.db.get_value("Apple Attendant", 
                {"user": frappe.session.user}, "name")
            if user_attendant:
                filters["attendant"] = user_attendant
            else:
                return {"success": False, "message": "No attendant found for current user"}
        
        shift = frappe.get_all(
            "Apple Shift",
            filters=filters,
            fields=[
                "name", "shift_date", "shift_type", "station", "attendant",
                "start_time", "opening_cash", "total_sales", "cash_sales",
                "card_sales", "credit_sales"
            ],
            limit=1
        )
        
        if shift:
            return {"success": True, "shift": shift[0]}
        else:
            return {"success": False, "message": "No active shift found"}
    
    except Exception as e:
        frappe.log_error(f"Error getting active shift: {str(e)}", "Shift API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def get_shift_summary(shift_id):
    """
    Get comprehensive shift summary
    """
    try:
        shift = frappe.get_doc("Apple Shift", shift_id)
        
        # Get sales breakdown by payment mode
        sales_breakdown = frappe.db.sql("""
            SELECT
                payment_mode,
                COUNT(*) as count,
                SUM(quantity) as total_quantity,
                SUM(amount) as total_amount
            FROM `tabApple Sale`
            WHERE shift = %s
            AND docstatus = 1
            GROUP BY payment_mode
        """, shift_id, as_dict=True)
        
        # Get sales by fuel product
        product_sales = frappe.db.sql("""
            SELECT
                fuel_product,
                SUM(quantity) as total_quantity,
                SUM(amount) as total_amount
            FROM `tabApple Sale`
            WHERE shift = %s
            AND docstatus = 1
            GROUP BY fuel_product
        """, shift_id, as_dict=True)
        
        return {
            "success": True,
            "shift": {
                "name": shift.name,
                "shift_date": shift.shift_date,
                "shift_type": shift.shift_type,
                "station": shift.station,
                "attendant": shift.attendant,
                "status": shift.status,
                "start_time": shift.start_time,
                "end_time": shift.end_time,
                "opening_cash": shift.opening_cash,
                "closing_cash": shift.closing_cash,
                "cash_sales": shift.cash_sales,
                "card_sales": shift.card_sales,
                "credit_sales": shift.credit_sales,
                "total_sales": shift.total_sales,
                "total_expenses": shift.total_expenses,
                "cash_variance": shift.cash_variance,
                "sales_variance": shift.sales_variance,
                "total_litres_sold": shift.total_litres_sold
            },
            "pump_readings": [
                {
                    "pump": r.pump,
                    "fuel_product": r.fuel_product,
                    "opening_reading": r.opening_reading,
                    "closing_reading": r.closing_reading,
                    "dispensed": r.dispensed,
                    "rate": r.rate,
                    "amount": r.amount
                } for r in shift.pump_readings
            ],
            "expenses": [
                {
                    "expense_type": e.expense_type,
                    "description": e.description,
                    "amount": e.amount,
                    "paid_to": e.paid_to
                } for e in shift.expenses
            ],
            "sales_breakdown": sales_breakdown,
            "product_sales": product_sales
        }
    
    except Exception as e:
        frappe.log_error(f"Error getting shift summary: {str(e)}", "Shift API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def add_shift_expense(shift_id, expense_data):
    """
    Add expense to an open shift
    """
    try:
        if isinstance(expense_data, str):
            expense_data = json.loads(expense_data)
        
        shift = frappe.get_doc("Apple Shift", shift_id)
        
        if shift.status != "Open":
            return {"success": False, "error": "Can only add expenses to open shifts"}
        
        shift.append("expenses", {
            "expense_type": expense_data["expense_type"],
            "description": expense_data["description"],
            "amount": flt(expense_data["amount"]),
            "paid_to": expense_data.get("paid_to")
        })
        
        shift.save()
        
        return {
            "success": True,
            "shift_id": shift.name,
            "total_expenses": shift.total_expenses,
            "message": "Expense added successfully"
        }
    
    except Exception as e:
        frappe.log_error(f"Error adding shift expense: {str(e)}", "Shift API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def get_shift_sales(shift_id):
    """
    Get all sales for a shift
    """
    try:
        sales = frappe.get_all(
            "Apple Sale",
            filters={"shift": shift_id, "docstatus": 1},
            fields=[
                "name", "posting_date", "posting_time", "pump", "fuel_product",
                "quantity", "rate", "amount", "payment_mode", "customer_name",
                "vehicle_number"
            ],
            order_by="posting_time desc"
        )
        
        return {"success": True, "sales": sales}
    
    except Exception as e:
        frappe.log_error(f"Error getting shift sales: {str(e)}", "Shift API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def reconcile_shift(shift_id, reconciliation_data):
    """
    Reconcile shift after closing (for managers)
    """
    try:
        if isinstance(reconciliation_data, str):
            reconciliation_data = json.loads(reconciliation_data)
        
        shift = frappe.get_doc("Apple Shift", shift_id)
        
        if shift.status != "Closed":
            return {"success": False, "error": "Shift must be closed before reconciliation"}
        
        # Add reconciliation notes
        shift.add_comment("Comment", f"Shift reconciled: {reconciliation_data.get('notes')}")
        
        shift.status = "Reconciled"
        shift.save()
        
        return {
            "success": True,
            "shift_id": shift.name,
            "message": "Shift reconciled successfully"
        }
    
    except Exception as e:
        frappe.log_error(f"Error reconciling shift: {str(e)}", "Shift API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def get_unclosed_shifts(station):
    """
    Get all unclosed shifts for a station
    """
    try:
        shifts = frappe.get_all(
            "Apple Shift",
            filters={"station": station, "status": "Open"},
            fields=[
                "name", "shift_date", "shift_type", "attendant", 
                "start_time", "opening_cash"
            ],
            order_by="start_time desc"
        )
        
        return {"success": True, "shifts": shifts}
    
    except Exception as e:
        frappe.log_error(f"Error getting unclosed shifts: {str(e)}", "Shift API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def force_close_shift(shift_id, reason):
    """
    Force close a shift (manager override)
    """
    try:
        shift = frappe.get_doc("Apple Shift", shift_id)
        
        if shift.status != "Open":
            return {"success": False, "error": "Shift is not open"}
        
        # Update pump readings with current readings
        for reading in shift.pump_readings:
            pump = frappe.get_doc("Apple Pump", reading.pump)
            reading.closing_reading = pump.current_reading
        
        shift.closing_cash = shift.opening_cash + shift.cash_sales - shift.total_expenses
        shift.closing_notes = f"Force closed by manager. Reason: {reason}"
        shift.end_time = now()
        shift.status = "Closed"
        
        shift.save()
        
        return {
            "success": True,
            "shift_id": shift.name,
            "message": "Shift force closed successfully"
        }
    
    except Exception as e:
        frappe.log_error(f"Error force closing shift: {str(e)}", "Shift API Error")
        return {"success": False, "error": str(e)}