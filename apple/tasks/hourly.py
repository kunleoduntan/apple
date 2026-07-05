# -*- coding: utf-8 -*-
# Copyright (c) 2024, Your Company and contributors
# For license information, please see license.txt

from __future__ import unicode_literals
import frappe
from frappe import _
from frappe.utils import now, flt


def sync_atg_readings():
    """
    Sync Automatic Tank Gauge (ATG) readings for all tanks with ATG enabled
    """
    try:
        # Get all tanks with ATG enabled
        tanks = frappe.get_all(
            "Apple Tank",
            filters={
                "has_atg": 1,
                "status": ["in", ["Active", "Maintenance"]],
                "atg_device_id": ["!=", ""]
            },
            fields=["name", "tank_number", "station", "atg_device_id", "fuel_product", "capacity"]
        )
        
        if not tanks:
            frappe.logger().info("No ATG-enabled tanks found")
            return
        
        synced_count = 0
        error_count = 0
        
        for tank in tanks:
            try:
                # Fetch ATG reading from the device
                # Note: This is a placeholder - implement actual ATG device integration
                atg_reading = fetch_atg_reading(tank.atg_device_id)
                
                if atg_reading:
                    # Update tank with new reading
                    tank_doc = frappe.get_doc("Apple Tank", tank.name)
                    
                    # Update current volume
                    tank_doc.current_volume = flt(atg_reading.get("volume"), 2)
                    
                    # Calculate available volume
                    tank_doc.available_volume = flt(tank_doc.capacity - tank_doc.current_volume, 2)
                    
                    # Update ATG sync timestamp
                    tank_doc.atg_last_sync = now()
                    
                    tank_doc.save(ignore_permissions=True)
                    
                    # Create ATG Reading log
                    create_atg_reading_log(tank_doc, atg_reading)
                    
                    synced_count += 1
                    
            except Exception as e:
                error_count += 1
                frappe.log_error(
                    frappe.get_traceback(),
                    _("ATG Sync Failed for Tank {0}").format(tank.name)
                )
        
        frappe.logger().info(
            f"ATG sync completed: {synced_count} successful, {error_count} errors"
        )
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), _("ATG Sync Process Failed"))


# Helper Functions

def fetch_atg_reading(device_id):
    """
    Fetch reading from ATG device
    
    NOTE: This is a placeholder function. Implement actual ATG device integration
    based on your ATG system's API or protocol (e.g., Veeder-Root, OPW, etc.)
    
    Args:
        device_id: The ATG device identifier
        
    Returns:
        dict: ATG reading data with volume, temperature, water level, etc.
    """
    
    # TODO: Implement actual ATG device communication
    # This could be:
    # - REST API call to ATG system
    # - Socket communication
    # - Database query if ATG writes to a shared DB
    # - MQTT message
    # - Modbus/TCP protocol
    
    # Example return structure:
    atg_data = {
        "device_id": device_id,
        "volume": 0,  # Current volume in litres
        "temperature": 0,  # Temperature in Celsius
        "water_level": 0,  # Water level in mm
        "product_height": 0,  # Product height in mm
        "ullage": 0,  # Space remaining
        "timestamp": now(),
        "alarm_status": None,  # Any alarm conditions
        "delivery_in_progress": False
    }
    
    # Placeholder: Return None to indicate no data available
    # In production, implement actual device communication
    return None


def create_atg_reading_log(tank_doc, atg_reading):
    """
    Create a log entry for ATG reading
    """
    try:
        # Check if Apple ATG Reading doctype exists
        if not frappe.db.exists("DocType", "Apple ATG Reading"):
            return
        
        reading_log = frappe.get_doc({
            "doctype": "Apple ATG Reading",
            "tank": tank_doc.name,
            "station": tank_doc.station,
            "reading_time": now(),
            "volume": atg_reading.get("volume"),
            "temperature": atg_reading.get("temperature"),
            "water_level": atg_reading.get("water_level"),
            "product_height": atg_reading.get("product_height"),
            "ullage": atg_reading.get("ullage"),
            "alarm_status": atg_reading.get("alarm_status"),
            "delivery_in_progress": atg_reading.get("delivery_in_progress", 0)
        })
        
        reading_log.insert(ignore_permissions=True)
        
    except Exception as e:
        # Log error but don't fail the main sync process
        frappe.log_error(
            frappe.get_traceback(),
            _("Failed to create ATG reading log for {0}").format(tank_doc.name)
        )


# Additional ATG-related helper functions

def check_atg_alarms(tank_doc, atg_reading):
    """
    Check for alarm conditions from ATG reading and create alerts
    """
    if not atg_reading.get("alarm_status"):
        return
    
    alarm_status = atg_reading.get("alarm_status")
    
    # Create notification for alarm
    frappe.get_doc({
        "doctype": "Notification Log",
        "subject": _("ATG Alarm: Tank {0}").format(tank_doc.tank_number),
        "type": "Alert",
        "document_type": "Apple Tank",
        "document_name": tank_doc.name,
        "email_content": _(
            "ATG Alarm detected for Tank {0} at {1}: {2}"
        ).format(tank_doc.tank_number, tank_doc.station, alarm_status)
    }).insert(ignore_permissions=True)


def detect_tank_delivery(tank_doc, new_volume, old_volume):
    """
    Detect if a delivery is in progress based on volume changes
    """
    volume_increase = new_volume - old_volume
    
    # If volume increased by more than 500L, likely a delivery
    if volume_increase > 500:
        return True
    
    return False