# -*- coding: utf-8 -*-
# Copyright (c) 2024, Your Company and contributors
# For license information, please see license.txt

from __future__ import unicode_literals
import frappe
from frappe import _
from frappe.utils import today, add_days, getdate, nowdate


def send_license_expiry_alerts():
    """
    Check for licenses expiring in the next 30 days and send email alerts
    """
    try:
        # Get all active licenses
        licenses = frappe.get_all(
            "Apple License",
            filters={
                "status": "Active",
                "expiry_date": ["!=", ""]
            },
            fields=["name", "license_type", "expiry_date", "station", "station_name"]
        )
        
        today_date = getdate(today())
        alert_threshold = add_days(today_date, 30)
        
        expiring_licenses = []
        
        for license in licenses:
            if license.expiry_date:
                expiry_date = getdate(license.expiry_date)
                if today_date <= expiry_date <= alert_threshold:
                    days_remaining = (expiry_date - today_date).days
                    expiring_licenses.append({
                        "license": license.name,
                        "type": license.license_type,
                        "station": license.station_name or license.station,
                        "expiry_date": license.expiry_date,
                        "days_remaining": days_remaining
                    })
        
        if expiring_licenses:
            # Send email to station managers and system users
            recipients = get_license_alert_recipients()
            
            if recipients:
                frappe.sendmail(
                    recipients=recipients,
                    subject=_("License Expiry Alert - {0} License(s) Expiring Soon").format(len(expiring_licenses)),
                    message=get_license_expiry_message(expiring_licenses),
                    header=_("License Expiry Alert")
                )
                
            frappe.logger().info(f"License expiry alerts sent for {len(expiring_licenses)} licenses")
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), _("License Expiry Alert Failed"))


def check_low_stock_alerts():
    """
    Check for fuel tanks below reorder level and create alerts
    """
    try:
        # Get all active tanks with reorder levels set
        tanks = frappe.get_all(
            "Apple Tank",
            filters={
                "status": "Active",
                "reorder_level": [">", 0]
            },
            fields=["name", "tank_number", "station", "fuel_product", "current_volume", 
                    "reorder_level", "minimum_level", "capacity"]
        )
        
        low_stock_tanks = []
        critical_tanks = []
        
        for tank in tanks:
            if tank.current_volume <= tank.minimum_level:
                critical_tanks.append(tank)
            elif tank.current_volume <= tank.reorder_level:
                low_stock_tanks.append(tank)
        
        # Create notifications for low stock
        if low_stock_tanks or critical_tanks:
            create_stock_alerts(low_stock_tanks, critical_tanks)
            
        frappe.logger().info(f"Stock alerts checked: {len(low_stock_tanks)} low, {len(critical_tanks)} critical")
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), _("Low Stock Alert Check Failed"))


def close_unclosed_shifts():
    """
    Automatically close shifts that are still open after 24 hours
    """
    try:
        yesterday = add_days(today(), -1)
        
        # Get all open shifts from yesterday or earlier
        open_shifts = frappe.get_all(
            "Apple Shift",
            filters={
                "status": "Open",
                "shift_date": ["<=", yesterday]
            },
            fields=["name", "shift_date", "station", "attendant", "opening_time"]
        )
        
        closed_count = 0
        
        for shift in open_shifts:
            try:
                shift_doc = frappe.get_doc("Apple Shift", shift.name)
                
                # Auto-close the shift
                shift_doc.status = "Closed"
                shift_doc.closing_time = frappe.utils.now()
                shift_doc.add_comment(
                    "Comment",
                    _("Shift automatically closed by system - unclosed for more than 24 hours")
                )
                shift_doc.save(ignore_permissions=True)
                
                closed_count += 1
                
            except Exception as e:
                frappe.log_error(
                    frappe.get_traceback(),
                    _("Failed to auto-close shift {0}").format(shift.name)
                )
        
        if closed_count > 0:
            frappe.logger().info(f"Auto-closed {closed_count} unclosed shifts")
            
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), _("Close Unclosed Shifts Failed"))


# Helper Functions

def get_license_alert_recipients():
    """Get email addresses for license expiry alerts"""
    recipients = []
    
    # Get users with Station Manager or System Manager role
    users = frappe.get_all(
        "User",
        filters={
            "enabled": 1,
            "name": ["!=", "Administrator"]
        },
        fields=["email"]
    )
    
    for user in users:
        user_roles = frappe.get_roles(user.email)
        if "Station Manager" in user_roles or "System Manager" in user_roles:
            recipients.append(user.email)
    
    return recipients


def get_license_expiry_message(expiring_licenses):
    """Format email message for license expiry alerts"""
    message = """
    <p>The following licenses are expiring within the next 30 days:</p>
    <table style="border-collapse: collapse; width: 100%;">
        <thead>
            <tr style="background-color: #f0f0f0;">
                <th style="border: 1px solid #ddd; padding: 8px;">License</th>
                <th style="border: 1px solid #ddd; padding: 8px;">Type</th>
                <th style="border: 1px solid #ddd; padding: 8px;">Station</th>
                <th style="border: 1px solid #ddd; padding: 8px;">Expiry Date</th>
                <th style="border: 1px solid #ddd; padding: 8px;">Days Remaining</th>
            </tr>
        </thead>
        <tbody>
    """
    
    for lic in expiring_licenses:
        row_color = "#ffe6e6" if lic["days_remaining"] <= 7 else ""
        message += f"""
            <tr style="background-color: {row_color};">
                <td style="border: 1px solid #ddd; padding: 8px;">{lic['license']}</td>
                <td style="border: 1px solid #ddd; padding: 8px;">{lic['type']}</td>
                <td style="border: 1px solid #ddd; padding: 8px;">{lic['station']}</td>
                <td style="border: 1px solid #ddd; padding: 8px;">{lic['expiry_date']}</td>
                <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">{lic['days_remaining']}</td>
            </tr>
        """
    
    message += """
        </tbody>
    </table>
    <p><strong>Please take necessary action to renew these licenses before they expire.</strong></p>
    """
    
    return message


def create_stock_alerts(low_stock_tanks, critical_tanks):
    """Create stock alert notifications"""
    
    # Create critical alerts
    for tank in critical_tanks:
        frappe.get_doc({
            "doctype": "Notification Log",
            "subject": _("CRITICAL: Tank {0} below minimum level").format(tank.tank_number),
            "type": "Alert",
            "document_type": "Apple Tank",
            "document_name": tank.name,
            "email_content": _(
                "Tank {0} at {1} is at CRITICAL level. Current volume: {2}L, Minimum level: {3}L"
            ).format(tank.tank_number, tank.station, tank.current_volume, tank.minimum_level)
        }).insert(ignore_permissions=True)
    
    # Create low stock alerts
    for tank in low_stock_tanks:
        frappe.get_doc({
            "doctype": "Notification Log",
            "subject": _("Low Stock: Tank {0} needs reorder").format(tank.tank_number),
            "type": "Alert",
            "document_type": "Apple Tank",
            "document_name": tank.name,
            "email_content": _(
                "Tank {0} at {1} is below reorder level. Current volume: {2}L, Reorder level: {3}L"
            ).format(tank.tank_number, tank.station, tank.current_volume, tank.reorder_level)
        }).insert(ignore_permissions=True)