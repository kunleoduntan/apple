# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt



import frappe
from frappe.model.document import Document

class AppleStation(Document):
    def validate(self):
        """Validate station details"""
        self.generate_google_maps_link()
        self.check_license_expiry()
    
    def generate_google_maps_link(self):
        """Generate Google Maps link from coordinates"""
        if self.latitude and self.longitude:
            self.google_maps_link = f"https://www.google.com/maps?q={self.latitude},{self.longitude}"
    
    def check_license_expiry(self):
        """Check and alert for license expiry"""
        if self.license_expiry_date:
            from frappe.utils import getdate, date_diff, today
            
            days_to_expiry = date_diff(self.license_expiry_date, today())
            
            # Alert if license expires in 30 days or less
            if days_to_expiry <= 30 and days_to_expiry > 0:
                frappe.msgprint(
                    f"⚠️ License expires in {days_to_expiry} days! Please renew.",
                    title="License Expiry Warning",
                    indicator="orange"
                )
            elif days_to_expiry <= 0:
                frappe.msgprint(
                    "🚨 License has expired! Immediate action required.",
                    title="License Expired",
                    indicator="red"
                )


@frappe.whitelist()
def get_station_summary(station):
    """Get quick summary of station operations"""
    try:
        summary = {
            "active_shifts": frappe.db.count("Apple Shift", {
                "station": station,
                "status": "Open"
            }),
            "total_tanks": frappe.db.count("Apple Tank", {
                "station": station
            }),
            "active_pumps": frappe.db.count("Apple Pump", {
                "station": station,
                "status": "Active"
            }),
            "active_attendants": frappe.db.count("Apple Attendant", {
                "station": station,
                "is_active": 1
            }),
            "today_sales": frappe.db.sql("""
                SELECT COALESCE(SUM(amount), 0)
                FROM `tabApple Sale`
                WHERE station = %s
                AND DATE(posting_date) = CURDATE()
                AND docstatus = 1
            """, station)[0][0] or 0
        }
        
        return summary
        
    except Exception as e:
        frappe.log_error(f"Error getting station summary: {str(e)}")
        return None


@frappe.whitelist()
def get_low_stock_tanks(station):
    """Get tanks with low stock"""
    try:
        settings = frappe.get_single("Apple Settings")
        low_stock_threshold = settings.low_stock_alert_litres or 5000
        
        tanks = frappe.get_all(
            "Apple Tank",
            filters={
                "station": station,
                "status": "Active",
                "current_volume": ["<", low_stock_threshold]
            },
            fields=["name", "tank_number", "fuel_product", "current_volume", "capacity"]
        )
        
        return tanks
        
    except Exception as e:
        frappe.log_error(f"Error getting low stock tanks: {str(e)}")
        return []