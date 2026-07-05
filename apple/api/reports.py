# Copyright (c) 2024, Your Company and contributors
# For license information, please see license.txt

"""
Apple Reports & Analytics API
All reporting functions for business intelligence
"""

import frappe
from frappe import _
from frappe.utils import flt, today, add_days, get_first_day, get_last_day
import json


@frappe.whitelist()
def daily_sales_report(station, date=None):
    """
    Comprehensive daily sales report
    """
    try:
        if not date:
            date = today()
        
        # Total sales summary
        summary = frappe.db.sql("""
            SELECT
                COUNT(*) as total_transactions,
                SUM(quantity) as total_litres,
                SUM(amount) as total_sales,
                SUM(CASE WHEN payment_mode = 'Cash' THEN amount ELSE 0 END) as cash_sales,
                SUM(CASE WHEN payment_mode = 'Card' THEN amount ELSE 0 END) as card_sales,
                SUM(CASE WHEN payment_mode = 'Credit' THEN amount ELSE 0 END) as credit_sales
            FROM `tabApple Sale`
            WHERE station = %s
            AND DATE(posting_date) = %s
            AND docstatus = 1
        """, (station, date), as_dict=True)[0]
        
        # Sales by fuel product
        by_product = frappe.db.sql("""
            SELECT
                fuel_product,
                SUM(quantity) as quantity,
                SUM(amount) as amount
            FROM `tabApple Sale`
            WHERE station = %s
            AND DATE(posting_date) = %s
            AND docstatus = 1
            GROUP BY fuel_product
        """, (station, date), as_dict=True)
        
        # Sales by pump
        by_pump = frappe.db.sql("""
            SELECT
                pump,
                COUNT(*) as transactions,
                SUM(quantity) as quantity,
                SUM(amount) as amount
            FROM `tabApple Sale`
            WHERE station = %s
            AND DATE(posting_date) = %s
            AND docstatus = 1
            GROUP BY pump
        """, (station, date), as_dict=True)
        
        # Sales by attendant
        by_attendant = frappe.db.sql("""
            SELECT
                attendant,
                COUNT(*) as transactions,
                SUM(quantity) as quantity,
                SUM(amount) as amount
            FROM `tabApple Sale`
            WHERE station = %s
            AND DATE(posting_date) = %s
            AND docstatus = 1
            GROUP BY attendant
        """, (station, date), as_dict=True)
        
        # Hourly sales trend
        hourly = frappe.db.sql("""
            SELECT
                HOUR(posting_time) as hour,
                COUNT(*) as transactions,
                SUM(amount) as amount
            FROM `tabApple Sale`
            WHERE station = %s
            AND DATE(posting_date) = %s
            AND docstatus = 1
            GROUP BY HOUR(posting_time)
            ORDER BY hour
        """, (station, date), as_dict=True)
        
        return {
            "success": True,
            "date": date,
            "station": station,
            "summary": summary,
            "by_product": by_product,
            "by_pump": by_pump,
            "by_attendant": by_attendant,
            "hourly_trend": hourly
        }
    
    except Exception as e:
        frappe.log_error(f"Error generating daily sales report: {str(e)}", "Reports API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def fuel_movement_report(tank, from_date, to_date):
    """
    Fuel movement report showing opening, deliveries, sales, closing
    """
    try:
        # Opening stock
        opening = frappe.db.sql("""
            SELECT calculated_volume
            FROM `tabApple Tank Reading`
            WHERE tank = %s
            AND reading_date <= %s
            ORDER BY reading_date DESC, reading_time DESC
            LIMIT 1
        """, (tank, from_date))
        
        opening_stock = opening[0][0] if opening else 0
        
        # Deliveries
        deliveries = frappe.db.sql("""
            SELECT
                COUNT(*) as delivery_count,
                SUM(actual_received) as total_received
            FROM `tabApple Delivery`
            WHERE tank = %s
            AND delivery_date BETWEEN %s AND %s
            AND docstatus = 1
        """, (tank, from_date, to_date), as_dict=True)[0]
        
        # Sales
        pump = frappe.db.get_value("Apple Pump", {"tank": tank}, "name")
        sales = frappe.db.sql("""
            SELECT
                COUNT(*) as sale_count,
                SUM(quantity) as total_sold
            FROM `tabApple Sale`
            WHERE pump = %s
            AND posting_date BETWEEN %s AND %s
            AND docstatus = 1
        """, (pump, from_date, to_date), as_dict=True)[0]
        
        # Closing stock
        closing = frappe.db.sql("""
            SELECT calculated_volume
            FROM `tabApple Tank Reading`
            WHERE tank = %s
            AND reading_date <= %s
            ORDER BY reading_date DESC, reading_time DESC
            LIMIT 1
        """, (tank, to_date))
        
        closing_stock = closing[0][0] if closing else 0
        
        # Calculate variance
        expected_closing = opening_stock + deliveries["total_received"] - sales["total_sold"]
        variance = expected_closing - closing_stock
        variance_percentage = (variance / expected_closing * 100) if expected_closing else 0
        
        return {
            "success": True,
            "tank": tank,
            "period": {"from": from_date, "to": to_date},
            "opening_stock": opening_stock,
            "deliveries": {
                "count": deliveries["delivery_count"],
                "total": deliveries["total_received"]
            },
            "sales": {
                "count": sales["sale_count"],
                "total": sales["total_sold"]
            },
            "expected_closing": expected_closing,
            "actual_closing": closing_stock,
            "variance": variance,
            "variance_percentage": variance_percentage
        }
    
    except Exception as e:
        frappe.log_error(f"Error generating fuel movement report: {str(e)}", "Reports API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def attendant_performance_report(attendant, from_date, to_date):
    """
    Attendant performance metrics
    """
    try:
        # Sales performance
        sales_data = frappe.db.sql("""
            SELECT
                COUNT(*) as total_transactions,
                SUM(quantity) as total_litres,
                SUM(amount) as total_sales,
                AVG(amount) as avg_transaction_value
            FROM `tabApple Sale`
            WHERE attendant = %s
            AND posting_date BETWEEN %s AND %s
            AND docstatus = 1
        """, (attendant, from_date, to_date), as_dict=True)[0]
        
        # Shift performance
        shift_data = frappe.db.sql("""
            SELECT
                COUNT(*) as total_shifts,
                AVG(cash_variance) as avg_cash_variance,
                AVG(sales_variance) as avg_sales_variance
            FROM `tabApple Shift`
            WHERE attendant = %s
            AND shift_date BETWEEN %s AND %s
            AND status != 'Open'
        """, (attendant, from_date, to_date), as_dict=True)[0]
        
        # Payment mode breakdown
        payment_breakdown = frappe.db.sql("""
            SELECT
                payment_mode,
                COUNT(*) as count,
                SUM(amount) as amount
            FROM `tabApple Sale`
            WHERE attendant = %s
            AND posting_date BETWEEN %s AND %s
            AND docstatus = 1
            GROUP BY payment_mode
        """, (attendant, from_date, to_date), as_dict=True)
        
        # Daily performance
        daily_performance = frappe.db.sql("""
            SELECT
                posting_date,
                COUNT(*) as transactions,
                SUM(quantity) as litres,
                SUM(amount) as sales
            FROM `tabApple Sale`
            WHERE attendant = %s
            AND posting_date BETWEEN %s AND %s
            AND docstatus = 1
            GROUP BY posting_date
            ORDER BY posting_date
        """, (attendant, from_date, to_date), as_dict=True)
        
        return {
            "success": True,
            "attendant": attendant,
            "period": {"from": from_date, "to": to_date},
            "sales_data": sales_data,
            "shift_data": shift_data,
            "payment_breakdown": payment_breakdown,
            "daily_performance": daily_performance
        }
    
    except Exception as e:
        frappe.log_error(f"Error generating attendant performance report: {str(e)}", "Reports API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def variance_report(station, from_date, to_date):
    """
    Comprehensive variance report for all tanks
    """
    try:
        tanks = frappe.get_all("Apple Tank", {"station": station}, ["name", "tank_number", "fuel_product"])
        
        variance_data = []
        
        for tank in tanks:
            # Get tank variance
            result = frappe.call(
                "apple.api.tank.calculate_variance",
                tank=tank.name,
                from_date=from_date,
                to_date=to_date
            )
            
            if result.get("success"):
                variance_data.append({
                    "tank": tank.name,
                    "tank_number": tank.tank_number,
                    "fuel_product": tank.fuel_product,
                    "variance": result.get("variance"),
                    "variance_percentage": result.get("variance_percentage"),
                    "opening": result.get("opening_volume"),
                    "deliveries": result.get("deliveries"),
                    "sales": result.get("sales"),
                    "expected_closing": result.get("expected_closing"),
                    "actual_closing": result.get("actual_closing")
                })
        
        return {
            "success": True,
            "station": station,
            "period": {"from": from_date, "to": to_date},
            "variance_data": variance_data
        }
    
    except Exception as e:
        frappe.log_error(f"Error generating variance report: {str(e)}", "Reports API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def revenue_analytics(station, from_date, to_date):
    """
    Revenue analytics and trends
    """
    try:
        # Total revenue
        total_revenue = frappe.db.sql("""
            SELECT COALESCE(SUM(amount), 0)
            FROM `tabApple Sale`
            WHERE station = %s
            AND posting_date BETWEEN %s AND %s
            AND docstatus = 1
        """, (station, from_date, to_date))[0][0]
        
        # Revenue by fuel product
        by_product = frappe.db.sql("""
            SELECT
                fuel_product,
                SUM(quantity) as quantity,
                SUM(amount) as revenue,
                AVG(rate) as avg_rate
            FROM `tabApple Sale`
            WHERE station = %s
            AND posting_date BETWEEN %s AND %s
            AND docstatus = 1
            GROUP BY fuel_product
        """, (station, from_date, to_date), as_dict=True)
        
        # Daily revenue trend
        daily_trend = frappe.db.sql("""
            SELECT
                posting_date,
                COUNT(*) as transactions,
                SUM(quantity) as litres,
                SUM(amount) as revenue
            FROM `tabApple Sale`
            WHERE station = %s
            AND posting_date BETWEEN %s AND %s
            AND docstatus = 1
            GROUP BY posting_date
            ORDER BY posting_date
        """, (station, from_date, to_date), as_dict=True)
        
        # Payment mode distribution
        payment_dist = frappe.db.sql("""
            SELECT
                payment_mode,
                COUNT(*) as transactions,
                SUM(amount) as revenue,
                (SUM(amount) / %s * 100) as percentage
            FROM `tabApple Sale`
            WHERE station = %s
            AND posting_date BETWEEN %s AND %s
            AND docstatus = 1
            GROUP BY payment_mode
        """, (total_revenue or 1, station, from_date, to_date), as_dict=True)
        
        return {
            "success": True,
            "station": station,
            "period": {"from": from_date, "to": to_date},
            "total_revenue": total_revenue,
            "by_product": by_product,
            "daily_trend": daily_trend,
            "payment_distribution": payment_dist
        }
    
    except Exception as e:
        frappe.log_error(f"Error generating revenue analytics: {str(e)}", "Reports API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def stock_summary(station):
    """
    Current stock summary for all tanks
    """
    try:
        tanks = frappe.db.sql("""
            SELECT
                name,
                tank_number,
                fuel_product,
                capacity,
                current_volume,
                available_volume,
                (current_volume / capacity * 100) as fill_percentage,
                status
            FROM `tabApple Tank`
            WHERE station = %s
            ORDER BY tank_number
        """, station, as_dict=True)
        
        settings = frappe.get_single("Apple Settings")
        
        for tank in tanks:
            # Add stock level indicator
            if tank.current_volume <= settings.critical_stock_alert_litres:
                tank["stock_level"] = "critical"
            elif tank.current_volume <= settings.low_stock_alert_litres:
                tank["stock_level"] = "low"
            else:
                tank["stock_level"] = "normal"
        
        # Total capacity and volume
        totals = frappe.db.sql("""
            SELECT
                SUM(capacity) as total_capacity,
                SUM(current_volume) as total_volume,
                SUM(available_volume) as total_available
            FROM `tabApple Tank`
            WHERE station = %s
        """, station, as_dict=True)[0]
        
        return {
            "success": True,
            "station": station,
            "tanks": tanks,
            "totals": totals
        }
    
    except Exception as e:
        frappe.log_error(f"Error generating stock summary: {str(e)}", "Reports API Error")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def monthly_summary(station, year, month):
    """
    Comprehensive monthly summary
    """
    try:
        from_date = f"{year}-{month:02d}-01"
        to_date = get_last_day(from_date)
        
        # Sales summary
        sales = frappe.db.sql("""
            SELECT
                COUNT(*) as transactions,
                SUM(quantity) as litres,
                SUM(amount) as revenue
            FROM `tabApple Sale`
            WHERE station = %s
            AND posting_date BETWEEN %s AND %s
            AND docstatus = 1
        """, (station, from_date, to_date), as_dict=True)[0]
        
        # Deliveries summary
        deliveries = frappe.db.sql("""
            SELECT
                COUNT(*) as delivery_count,
                SUM(actual_received) as total_received,
                SUM(total_amount) as total_cost
            FROM `tabApple Delivery`
            WHERE station = %s
            AND delivery_date BETWEEN %s AND %s
            AND docstatus = 1
        """, (station, from_date, to_date), as_dict=True)[0]
        
        # Shift summary
        shifts = frappe.db.sql("""
            SELECT
                COUNT(*) as total_shifts,
                AVG(cash_variance) as avg_cash_variance
            FROM `tabApple Shift`
            WHERE station = %s
            AND shift_date BETWEEN %s AND %s
            AND status != 'Open'
        """, (station, from_date, to_date), as_dict=True)[0]
        
        return {
            "success": True,
            "station": station,
            "period": {"year": year, "month": month, "from": from_date, "to": to_date},
            "sales": sales,
            "deliveries": deliveries,
            "shifts": shifts
        }
    
    except Exception as e:
        frappe.log_error(f"Error generating monthly summary: {str(e)}", "Reports API Error")
        return {"success": False, "error": str(e)}