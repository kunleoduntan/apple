# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt


import frappe
from frappe.model.document import Document


class AppleTank(Document):
    def validate(self):
        """Validate tank details"""
        self.calculate_available_volume()
        self.check_volume_limits()
        self.check_low_stock()
    
    def calculate_available_volume(self):
        """Calculate available volume"""
        if self.capacity and self.current_volume:
            self.available_volume = self.capacity - self.current_volume
    
    def check_volume_limits(self):
        """Ensure volume doesn't exceed capacity"""
        if self.current_volume and self.capacity:
            if self.current_volume > self.capacity:
                frappe.throw(f"Current volume ({self.current_volume}L) exceeds tank capacity ({self.capacity}L)")
    
    def check_low_stock(self):
        """Check for low stock and send alerts"""
        settings = frappe.get_single("Apple Settings")
        
        if not settings.enable_low_stock_alerts:
            return
        
        if self.current_volume:
            # Critical stock alert
            if self.current_volume <= settings.critical_stock_alert_litres:
                self.send_stock_alert("critical")
            
            # Low stock alert
            elif self.current_volume <= settings.low_stock_alert_litres:
                self.send_stock_alert("low")
            
            # Reorder level alert
            elif self.reorder_level and self.current_volume <= self.reorder_level:
                self.send_stock_alert("reorder")
    
    def send_stock_alert(self, alert_type):
        """Send stock alert to configured users"""
        try:
            settings = frappe.get_single("Apple Settings")
            alert_users = frappe.get_all(
                "Apple Alert User",
                filters={"parent": "Apple Settings", "parenttype": "Apple Settings"},
                fields=["user", "alert_via_email"]
            )
            
            if not alert_users:
                return
            
            # Prepare alert message
            alert_messages = {
                "critical": f"🚨 CRITICAL: Tank {self.tank_number} is critically low at {self.current_volume}L",
                "low": f"⚠️ LOW STOCK: Tank {self.tank_number} is running low at {self.current_volume}L",
                "reorder": f"📊 REORDER: Tank {self.tank_number} has reached reorder level at {self.current_volume}L"
            }
            
            subject = f"{alert_messages.get(alert_type)} - {self.station}"
            
            message = f"""
            <h3>{alert_messages.get(alert_type)}</h3>
            <p><strong>Station:</strong> {self.station}</p>
            <p><strong>Tank:</strong> {self.tank_number}</p>
            <p><strong>Fuel Product:</strong> {self.fuel_product}</p>
            <p><strong>Current Volume:</strong> {self.current_volume} Litres</p>
            <p><strong>Capacity:</strong> {self.capacity} Litres</p>
            <p><strong>Available Space:</strong> {self.available_volume} Litres</p>
            
            <p><em>Please take immediate action to replenish this tank.</em></p>
            """
            
            # Send email to alert users
            recipients = [user.user for user in alert_users if user.alert_via_email]
            
            if recipients:
                frappe.sendmail(
                    recipients=recipients,
                    subject=subject,
                    message=message,
                    reference_doctype=self.doctype,
                    reference_name=self.name
                )
            
            # Log alert
            frappe.log_error(
                message=f"Stock alert sent for {self.name}",
                title=f"Tank Stock Alert - {alert_type.upper()}"
            )
        
        except Exception as e:
            frappe.log_error(f"Error sending stock alert: {str(e)}")
    
    def update_volume(self, volume_change, transaction_type="Sale"):
        """Update tank volume after transaction"""
        try:
            old_volume = self.current_volume or 0
            
            if transaction_type == "Sale":
                self.current_volume = old_volume - volume_change
            elif transaction_type == "Delivery":
                self.current_volume = old_volume + volume_change
            
            self.calculate_available_volume()
            self.save(ignore_permissions=True)
            
            frappe.logger().info(
                f"Tank {self.name} volume updated: {old_volume}L -> {self.current_volume}L ({transaction_type})"
            )
            
        except Exception as e:
            frappe.log_error(f"Error updating tank volume: {str(e)}")
            frappe.throw(f"Failed to update tank volume: {str(e)}")


@frappe.whitelist()
def get_tank_volume_from_dip(tank, dip_reading):
    """
    Calculate volume from dip reading using tank chart
    For now, returns a simple calculation - can be enhanced with actual calibration charts
    """
    try:
        tank_doc = frappe.get_doc("Apple Tank", tank)
        
        # Simple calculation (can be replaced with actual calibration chart lookup)
        if tank_doc.tank_shape == "Vertical Cylinder" and tank_doc.tank_height:
            volume = (dip_reading / tank_doc.tank_height) * tank_doc.capacity
        else:
            # For horizontal cylinders and other shapes, use proportional calculation
            # This should be replaced with actual tank chart calculations
            volume = (dip_reading / 100) * tank_doc.capacity
        
        return {
            "volume": round(volume, 2),
            "tank": tank,
            "dip_reading": dip_reading
        }
    
    except Exception as e:
        frappe.log_error(f"Error calculating volume from dip: {str(e)}")
        return {"error": str(e)}


@frappe.whitelist()
def get_tank_status(tank):
    """Get current tank status with stock level indicator"""
    try:
        tank_doc = frappe.get_doc("Apple Tank", tank)
        settings = frappe.get_single("Apple Settings")
        
        # Determine stock level
        stock_level = "normal"
        if tank_doc.current_volume <= settings.critical_stock_alert_litres:
            stock_level = "critical"
        elif tank_doc.current_volume <= settings.low_stock_alert_litres:
            stock_level = "low"
        elif tank_doc.reorder_level and tank_doc.current_volume <= tank_doc.reorder_level:
            stock_level = "reorder"
        
        # Calculate percentage
        fill_percentage = (tank_doc.current_volume / tank_doc.capacity * 100) if tank_doc.capacity else 0
        
        return {
            "tank": tank,
            "tank_number": tank_doc.tank_number,
            "fuel_product": tank_doc.fuel_product,
            "current_volume": tank_doc.current_volume,
            "capacity": tank_doc.capacity,
            "available_volume": tank_doc.available_volume,
            "fill_percentage": round(fill_percentage, 2),
            "stock_level": stock_level,
            "status": tank_doc.status
        }
    
    except Exception as e:
        frappe.log_error(f"Error getting tank status: {str(e)}")
        return {"error": str(e)}