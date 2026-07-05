# Copyright (c) 2024, Your Company and contributors
# For license information, please see license.txt

"""
Apple Tank Management API
Tank readings, deliveries, gauging, and monitoring
"""

import frappe
from frappe import _
from frappe.utils import flt, today, now
import json
import math


@frappe.whitelist()
def get_tank_volume_from_dip(tank, dip_reading):
    """
    Calculate volume from dip reading using tank calibration
    Supports different tank shapes
    """
    try:
        tank_doc = frappe.get_doc("Apple Tank", tank)
        dip = flt(dip_reading)
        
        # If tank has calibration chart, use it
        # For now, implementing calculation for common tank shapes
        
        if tank_doc.tank_shape == "Vertical Cylinder":
            # V = π * r² * h
            if tank_doc.tank_diameter and tank_doc.tank_height:
                radius = tank_doc.tank_diameter / 2
                # dip_reading is height of fuel in meters
                height = dip / 100  # Convert cm to meters
                volume = math.pi * (radius ** 2) * height * 1000  # Convert to litres
        
        elif tank_doc.tank_shape == "Horizontal Cylinder":
            # Complex calculation for horizontal cylinder
            if tank_doc.tank_length and tank_doc.tank_diameter:
                radius = tank_doc.tank_diameter / 2
                height = dip / 100  # Convert cm to meters
                
                # Use horizontal cylinder segment formula
                if height <= tank_doc.tank_diameter:
                    # Area of circular segment
                    theta = 2 * math.acos((radius - height) / radius)
                    area = (radius ** 2) * (theta - math.sin(theta)) / 2
                    volume = area * tank_doc.tank_length * 1000  # Convert to litres
                else:
                    volume = 0
        
        elif tank_doc.tank_shape == "Rectangular":
            # V = l * w * h
            if tank_doc.tank_length and tank_doc.tank_diameter and tank_doc.tank_height:
                width = tank_doc.tank_diameter  # Using diameter field as width
                height = dip / 100  # Convert cm to meters
                volume = tank_doc.tank_length * width * height * 1000  # Convert to litres
        
        else:
            # Proportional calculation if shape not specified
            if tank_doc.tank_height and tank_doc.capacity:
                volume = (dip / (tank_doc.tank_height * 100)) * tank_doc.capacity
            else:
                # Simple percentage calculation
                volume = (dip / 100) * tank_doc.capacity
        
        return {
            "success": True,
            "tank": tank,
            "dip_reading": dip,
            "volume": round(volume, 2)
        }
    
    except Exception as e:
        frappe.log_error(f"Error calculating volume from dip: {str(e)}", "Tank API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def record_tank_reading(reading_data):
    """
    Record a tank dip reading
    """
    try:
        if isinstance(reading_data, str):
            reading_data = json.loads(reading_data)
        
        reading = frappe.get_doc({
            "doctype": "Apple Tank Reading",
            "reading_date": reading_data.get("reading_date") or today(),
            "reading_time": reading_data.get("reading_time") or now(),
            "station": reading_data["station"],
            "tank": reading_data["tank"],
            "reading_type": reading_data.get("reading_type", "Routine"),
            "dip_reading": flt(reading_data["dip_reading"]),
            "temperature": flt(reading_data.get("temperature", 0)),
            "water_level": flt(reading_data.get("water_level", 0)),
            "notes": reading_data.get("notes"),
            "recorded_by": frappe.session.user
        })
        
        reading.insert()
        
        return {
            "success": True,
            "reading_id": reading.name,
            "calculated_volume": reading.calculated_volume,
            "ullage": reading.ullage
        }
    
    except Exception as e:
        frappe.log_error(f"Error recording tank reading: {str(e)}", "Tank API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def record_delivery(delivery_data):
    """
    Record a fuel delivery
    """
    try:
        if isinstance(delivery_data, str):
            delivery_data = json.loads(delivery_data)
        
        delivery = frappe.get_doc({
            "doctype": "Apple Delivery",
            "delivery_date": delivery_data.get("delivery_date") or today(),
            "station": delivery_data["station"],
            "tank": delivery_data["tank"],
            "supplier": delivery_data["supplier"],
            "waybill_number": delivery_data["waybill_number"],
            "truck_number": delivery_data.get("truck_number"),
            "driver_name": delivery_data.get("driver_name"),
            "driver_phone": delivery_data.get("driver_phone"),
            "before_dip_reading": flt(delivery_data["before_dip_reading"]),
            "delivery_quantity": flt(delivery_data["delivery_quantity"]),
            "after_dip_reading": flt(delivery_data.get("after_dip_reading")),
            "temperature_at_delivery": flt(delivery_data.get("temperature")),
            "unit_price": flt(delivery_data.get("unit_price")),
            "quality_check_passed": delivery_data.get("quality_check_passed", 0),
            "quality_notes": delivery_data.get("quality_notes"),
            "remarks": delivery_data.get("remarks"),
            "received_by": frappe.session.user
        })
        
        delivery.insert()
        
        # Auto-submit if after reading is provided
        if delivery.after_dip_reading:
            delivery.submit()
        
        return {
            "success": True,
            "delivery_id": delivery.name,
            "actual_received": delivery.actual_received,
            "variance": delivery.variance,
            "status": delivery.status
        }
    
    except Exception as e:
        frappe.log_error(f"Error recording delivery: {str(e)}", "Tank API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def get_tank_status(station=None, tank=None):
    """
    Get real-time tank status
    """
    try:
        filters = {}
        if station:
            filters["station"] = station
        if tank:
            filters["name"] = tank
        
        tanks = frappe.get_all(
            "Apple Tank",
            filters=filters,
            fields=[
                "name", "tank_number", "station", "fuel_product", 
                "capacity", "current_volume", "available_volume",
                "minimum_level", "status"
            ]
        )
        
        settings = frappe.get_single("Apple Settings")
        
        # Add status indicators
        for t in tanks:
            t["fill_percentage"] = (t["current_volume"] / t["capacity"] * 100) if t["capacity"] else 0
            
            # Determine stock level
            if t["current_volume"] <= settings.critical_stock_alert_litres:
                t["stock_level"] = "critical"
                t["alert_color"] = "red"
            elif t["current_volume"] <= settings.low_stock_alert_litres:
                t["stock_level"] = "low"
                t["alert_color"] = "orange"
            else:
                t["stock_level"] = "normal"
                t["alert_color"] = "green"
        
        return {"success": True, "tanks": tanks}
    
    except Exception as e:
        frappe.log_error(f"Error getting tank status: {str(e)}", "Tank API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def get_tank_history(tank, from_date=None, to_date=None, reading_type=None):
    """
    Get tank reading history
    """
    try:
        filters = {"tank": tank}
        
        if from_date:
            filters["reading_date"] = [">=", from_date]
        if to_date:
            if "reading_date" in filters:
                filters["reading_date"].append(["<=", to_date])
            else:
                filters["reading_date"] = ["<=", to_date]
        if reading_type:
            filters["reading_type"] = reading_type
        
        readings = frappe.get_all(
            "Apple Tank Reading",
            filters=filters,
            fields=[
                "name", "reading_date", "reading_time", "reading_type",
                "dip_reading", "calculated_volume", "water_level", 
                "temperature", "recorded_by"
            ],
            order_by="reading_date desc, reading_time desc"
        )
        
        return {"success": True, "readings": readings}
    
    except Exception as e:
        frappe.log_error(f"Error getting tank history: {str(e)}", "Tank API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def get_delivery_history(tank=None, station=None, from_date=None, to_date=None):
    """
    Get delivery history
    """
    try:
        filters = {"docstatus": 1}
        
        if tank:
            filters["tank"] = tank
        if station:
            filters["station"] = station
        if from_date:
            filters["delivery_date"] = [">=", from_date]
        if to_date:
            if "delivery_date" in filters:
                filters["delivery_date"].append(["<=", to_date])
            else:
                filters["delivery_date"] = ["<=", to_date]
        
        deliveries = frappe.get_all(
            "Apple Delivery",
            filters=filters,
            fields=[
                "name", "delivery_date", "tank", "supplier", "waybill_number",
                "delivery_quantity", "actual_received", "variance", 
                "unit_price", "total_amount", "status"
            ],
            order_by="delivery_date desc"
        )
        
        return {"success": True, "deliveries": deliveries}
    
    except Exception as e:
        frappe.log_error(f"Error getting delivery history: {str(e)}", "Tank API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def calculate_variance(tank, from_date, to_date):
    """
    Calculate tank variance for a period
    Opening + Deliveries - Sales = Expected Closing
    Expected Closing - Actual Closing = Variance
    """
    try:
        # Get opening reading
        opening = frappe.db.sql("""
            SELECT calculated_volume
            FROM `tabApple Tank Reading`
            WHERE tank = %s
            AND reading_date <= %s
            ORDER BY reading_date DESC, reading_time DESC
            LIMIT 1
        """, (tank, from_date))
        
        opening_volume = opening[0][0] if opening else 0
        
        # Get closing reading
        closing = frappe.db.sql("""
            SELECT calculated_volume
            FROM `tabApple Tank Reading`
            WHERE tank = %s
            AND reading_date <= %s
            ORDER BY reading_date DESC, reading_time DESC
            LIMIT 1
        """, (tank, to_date))
        
        closing_volume = closing[0][0] if closing else 0
        
        # Get deliveries
        deliveries = frappe.db.sql("""
            SELECT COALESCE(SUM(actual_received), 0)
            FROM `tabApple Delivery`
            WHERE tank = %s
            AND delivery_date BETWEEN %s AND %s
            AND docstatus = 1
        """, (tank, from_date, to_date))
        
        total_deliveries = deliveries[0][0] if deliveries else 0
        
        # Get sales
        pump = frappe.db.get_value("Apple Pump", {"tank": tank}, "name")
        sales = frappe.db.sql("""
            SELECT COALESCE(SUM(quantity), 0)
            FROM `tabApple Sale`
            WHERE pump = %s
            AND posting_date BETWEEN %s AND %s
            AND docstatus = 1
        """, (pump, from_date, to_date))
        
        total_sales = sales[0][0] if sales else 0
        
        # Calculate variance
        expected_closing = opening_volume + total_deliveries - total_sales
        variance = expected_closing - closing_volume
        variance_percentage = (variance / expected_closing * 100) if expected_closing else 0
        
        return {
            "success": True,
            "tank": tank,
            "period": {"from": from_date, "to": to_date},
            "opening_volume": opening_volume,
            "deliveries": total_deliveries,
            "sales": total_sales,
            "expected_closing": expected_closing,
            "actual_closing": closing_volume,
            "variance": variance,
            "variance_percentage": variance_percentage
        }
    
    except Exception as e:
        frappe.log_error(f"Error calculating variance: {str(e)}", "Tank API Error")
        return {"success": False, "error": str(e)}