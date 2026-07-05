# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt


import frappe
from frappe.model.document import Document

class AppleAttendant(Document):
    def validate(self):
        """Validate attendant details"""
        self.update_performance_metrics()
    
    def update_performance_metrics(self):
        """Update attendant performance metrics"""
        try:
            # Get total shifts worked
            self.total_shifts_worked = frappe.db.count(
                "Apple Shift",
                filters={
                    "attendant": self.name,
                    "status": "Closed"
                }
            )
            
            # Get total sales
            total_sales = frappe.db.sql("""
                SELECT COALESCE(SUM(amount), 0)
                FROM `tabApple Sale`
                WHERE attendant = %s
                AND docstatus = 1
            """, self.name)[0][0] or 0
            
            self.total_sales_made = total_sales
            
            # Calculate average sales per shift
            if self.total_shifts_worked > 0:
                self.average_sales_per_shift = total_sales / self.total_shifts_worked
        
        except Exception as e:
            frappe.log_error(f"Error updating performance metrics: {str(e)}")


@frappe.whitelist()
def get_attendant_performance(attendant, from_date=None, to_date=None):
    """Get detailed performance metrics for attendant"""
    try:
        filters = {"attendant": attendant, "docstatus": 1}
        
        if from_date:
            filters["posting_date"] = [">=", from_date]
        if to_date:
            if "posting_date" in filters:
                filters["posting_date"].append(["<=", to_date])
            else:
                filters["posting_date"] = ["<=", to_date]
        
        # Get sales data
        sales_data = frappe.db.sql("""
            SELECT
                COUNT(*) as total_transactions,
                SUM(quantity) as total_litres_sold,
                SUM(amount) as total_sales,
                AVG(amount) as average_transaction_value
            FROM `tabApple Sale`
            WHERE attendant = %s
            AND docstatus = 1
            {date_filter}
        """.format(
            date_filter="AND DATE(posting_date) >= %(from_date)s" if from_date else ""
        ), {"attendant": attendant, "from_date": from_date}, as_dict=True)[0]
        
        # Get shift data
        shift_data = frappe.db.sql("""
            SELECT
                COUNT(*) as total_shifts,
                AVG(cash_variance) as avg_cash_variance
            FROM `tabApple Shift`
            WHERE attendant = %s
            AND status = 'Closed'
        """, attendant, as_dict=True)[0]
        
        return {
            "attendant": attendant,
            "sales_data": sales_data,
            "shift_data": shift_data
        }
    
    except Exception as e:
        frappe.log_error(f"Error getting attendant performance: {str(e)}")
        return {"error": str(e)}


@frappe.whitelist()
def get_active_attendants(station):
    """Get all active attendants for a station"""
    try:
        attendants = frappe.get_all(
            "Apple Attendant",
            filters={
                "station": station,
                "is_active": 1
            },
            fields=[
                "name", "attendant_id", "employee_name", 
                "phone", "user", "shift_preference"
            ]
        )
        
        return attendants
    
    except Exception as e:
        frappe.log_error(f"Error getting active attendants: {str(e)}")
        return []