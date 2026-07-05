# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt



import frappe
from frappe.model.document import Document
from frappe.utils import now, flt

class AppleShift(Document):
    def validate(self):
        """Validate shift details"""
        self.calculate_pump_readings()
        self.calculate_expenses()
        self.calculate_sales()
        self.calculate_variance()
    
    def before_submit(self):
        """Before submitting shift"""
        if self.status != "Closed":
            frappe.throw("Shift must be closed before submission")
    
    def calculate_pump_readings(self):
        """Calculate dispensed volume and amount from pump readings"""
        total_litres = 0
        
        for reading in self.pump_readings:
            if reading.closing_reading and reading.opening_reading:
                reading.dispensed = reading.closing_reading - reading.opening_reading
                
                if reading.rate:
                    reading.amount = reading.dispensed * reading.rate
                
                total_litres += reading.dispensed
        
        self.total_litres_sold = total_litres
    
    def calculate_expenses(self):
        """Calculate total expenses"""
        total = 0
        for expense in self.expenses:
            total += flt(expense.amount)
        
        self.total_expenses = total
    
    def calculate_sales(self):
        """Calculate total sales from POS transactions"""
        try:
            # Get sales for this shift
            sales_data = frappe.db.sql("""
                SELECT
                    SUM(CASE WHEN payment_mode = 'Cash' THEN amount ELSE 0 END) as cash_sales,
                    SUM(CASE WHEN payment_mode = 'Card' THEN amount ELSE 0 END) as card_sales,
                    SUM(CASE WHEN payment_mode = 'Credit' THEN amount ELSE 0 END) as credit_sales,
                    SUM(amount) as total_sales
                FROM `tabApple Sale`
                WHERE shift = %s
                AND docstatus = 1
            """, self.name, as_dict=True)
            
            if sales_data:
                self.cash_sales = sales_data[0].cash_sales or 0
                self.card_sales = sales_data[0].card_sales or 0
                self.credit_sales = sales_data[0].credit_sales or 0
                self.total_sales = sales_data[0].total_sales or 0
        
        except Exception as e:
            frappe.log_error(f"Error calculating sales: {str(e)}")
    
    def calculate_variance(self):
        """Calculate cash and sales variance"""
        # Calculate expected sales from pump readings
        expected_sales = 0
        for reading in self.pump_readings:
            expected_sales += flt(reading.amount)
        
        self.expected_sales = expected_sales
        self.sales_variance = expected_sales - self.total_sales
        
        # Calculate cash variance
        if self.closing_cash:
            expected_closing_cash = self.opening_cash + self.cash_sales - self.total_expenses
            self.cash_variance = self.closing_cash - expected_closing_cash
            
            # Check variance threshold and alert
            self.check_variance_threshold()
    
    def check_variance_threshold(self):
        """Check if variance exceeds acceptable threshold"""
        settings = frappe.get_single("Apple Settings")
        
        if not settings.enable_variance_alerts:
            return
        
        if abs(self.cash_variance) > settings.acceptable_cash_variance_amount:
            frappe.msgprint(
                f"⚠️ Cash variance (₦{self.cash_variance:,.2f}) exceeds acceptable threshold!",
                title="High Variance Alert",
                indicator="red"
            )


@frappe.whitelist()
def start_shift(station, attendant, shift_type, opening_cash, opening_notes=None):
    """Start a new shift"""
    try:
        # Check if attendant already has an open shift
        existing_shift = frappe.db.exists("Apple Shift", {
            "attendant": attendant,
            "status": "Open"
        })
        
        if existing_shift:
            frappe.throw(f"Attendant already has an open shift: {existing_shift}")
        
        # Create new shift
        shift = frappe.get_doc({
            "doctype": "Apple Shift",
            "shift_date": frappe.utils.today(),
            "shift_type": shift_type,
            "station": station,
            "attendant": attendant,
            "start_time": now(),
            "opening_cash": opening_cash,
            "opening_notes": opening_notes,
            "status": "Open"
        })
        
        # Get pump readings for opening
        pumps = frappe.get_all(
            "Apple Pump",
            filters={"station": station, "status": "Active"},
            fields=["name", "current_reading", "fuel_product"]
        )
        
        for pump in pumps:
            # Get current fuel price
            rate = frappe.db.get_value("Item Price", {
                "item_code": pump.fuel_product,
                "selling": 1
            }, "price_list_rate") or 0
            
            shift.append("pump_readings", {
                "pump": pump.name,
                "fuel_product": pump.fuel_product,
                "opening_reading": pump.current_reading,
                "rate": rate
            })
        
        shift.insert()
        
        frappe.msgprint(f"Shift {shift.name} started successfully!", alert=True, indicator="green")
        
        return {
            "success": True,
            "shift_id": shift.name,
            "message": f"Shift started at {shift.start_time}"
        }
    
    except Exception as e:
        frappe.log_error(f"Error starting shift: {str(e)}")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def close_shift(shift_id, closing_cash, closing_notes=None):
    """Close an open shift"""
    try:
        shift = frappe.get_doc("Apple Shift", shift_id)
        
        if shift.status != "Open":
            frappe.throw(f"Shift {shift_id} is not open")
        
        # Update closing pump readings
        for reading in shift.pump_readings:
            pump = frappe.get_doc("Apple Pump", reading.pump)
            reading.closing_reading = pump.current_reading
        
        shift.closing_cash = closing_cash
        shift.closing_notes = closing_notes
        shift.end_time = now()
        shift.status = "Closed"
        
        shift.save()
        
        frappe.msgprint(f"Shift {shift.name} closed successfully!", alert=True, indicator="green")
        
        return {
            "success": True,
            "shift_id": shift.name,
            "cash_variance": shift.cash_variance,
            "sales_variance": shift.sales_variance
        }
    
    except Exception as e:
        frappe.log_error(f"Error closing shift: {str(e)}")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def get_active_shift(attendant=None, station=None):
    """Get currently active shift"""
    try:
        filters = {"status": "Open"}
        
        if attendant:
            filters["attendant"] = attendant
        elif station:
            filters["station"] = station
        else:
            # Get current user's attendant record
            user_attendant = frappe.db.get_value("Apple Attendant", {"user": frappe.session.user}, "name")
            if user_attendant:
                filters["attendant"] = user_attendant
        
        shift = frappe.get_all(
            "Apple Shift",
            filters=filters,
            fields=["name", "shift_date", "shift_type", "attendant", "start_time", "opening_cash"],
            limit=1
        )
        
        if shift:
            return {"success": True, "shift": shift[0]}
        else:
            return {"success": False, "message": "No active shift found"}
    
    except Exception as e:
        frappe.log_error(f"Error getting active shift: {str(e)}")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def get_shift_summary(shift_id):
    """Get comprehensive shift summary"""
    try:
        shift = frappe.get_doc("Apple Shift", shift_id)
        
        return {
            "shift_id": shift.name,
            "shift_date": shift.shift_date,
            "shift_type": shift.shift_type,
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
            "total_litres_sold": shift.total_litres_sold,
            "pump_readings": [
                {
                    "pump": r.pump,
                    "fuel_product": r.fuel_product,
                    "opening": r.opening_reading,
                    "closing": r.closing_reading,
                    "dispensed": r.dispensed,
                    "amount": r.amount
                } for r in shift.pump_readings
            ],
            "expenses": [
                {
                    "type": e.expense_type,
                    "description": e.description,
                    "amount": e.amount
                } for e in shift.expenses
            ]
        }
    
    except Exception as e:
        frappe.log_error(f"Error getting shift summary: {str(e)}")
        return {"error": str(e)}