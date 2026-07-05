# -*- coding: utf-8 -*-
# Copyright (c) 2024, Your Company and contributors
# For license information, please see license.txt

from __future__ import unicode_literals
import frappe
from frappe import _
from frappe.utils import today, add_days, getdate, flt, fmt_money
from frappe.utils.pdf import get_pdf


def generate_weekly_reports():
    """
    Generate weekly reports for all active stations
    """
    try:
        # Get report period (last 7 days)
        end_date = getdate(today())
        start_date = add_days(end_date, -7)
        
        # Get all active stations
        stations = frappe.get_all(
            "Apple Station",
            filters={"status": "Active"},
            fields=["name", "station_name", "station_manager", "email"]
        )
        
        if not stations:
            frappe.logger().info("No active stations found for weekly report")
            return
        
        reports_generated = 0
        
        for station in stations:
            try:
                # Generate report data
                report_data = compile_weekly_report_data(station.name, start_date, end_date)
                
                # Create report document
                report_doc = create_weekly_report_document(station, report_data, start_date, end_date)
                
                # Send email to station manager
                if station.email or station.station_manager:
                    send_weekly_report_email(station, report_doc, start_date, end_date)
                
                reports_generated += 1
                
            except Exception as e:
                frappe.log_error(
                    frappe.get_traceback(),
                    _("Weekly Report Failed for Station {0}").format(station.name)
                )
        
        frappe.logger().info(f"Generated {reports_generated} weekly reports")
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), _("Weekly Report Generation Failed"))


# Helper Functions

def compile_weekly_report_data(station, start_date, end_date):
    """
    Compile weekly report data for a station
    """
    report_data = {
        "station": station,
        "start_date": start_date,
        "end_date": end_date,
        "sales": {},
        "inventory": {},
        "shifts": {},
        "expenses": {},
        "summary": {}
    }
    
    # Get sales data
    report_data["sales"] = get_weekly_sales_data(station, start_date, end_date)
    
    # Get inventory data
    report_data["inventory"] = get_weekly_inventory_data(station, start_date, end_date)
    
    # Get shift data
    report_data["shifts"] = get_weekly_shift_data(station, start_date, end_date)
    
    # Get expenses
    report_data["expenses"] = get_weekly_expenses_data(station, start_date, end_date)
    
    # Calculate summary
    report_data["summary"] = calculate_weekly_summary(report_data)
    
    return report_data


def get_weekly_sales_data(station, start_date, end_date):
    """Get sales data for the week"""
    
    # Get all sales invoices for the station
    sales = frappe.db.sql("""
        SELECT 
            fuel_product,
            SUM(quantity) as total_quantity,
            SUM(amount) as total_amount,
            COUNT(*) as transaction_count
        FROM `tabApple Fuel Sale`
        WHERE station = %s
            AND sale_date BETWEEN %s AND %s
            AND docstatus = 1
        GROUP BY fuel_product
        ORDER BY total_amount DESC
    """, (station, start_date, end_date), as_dict=True)
    
    total_sales = sum([s.total_amount for s in sales])
    total_quantity = sum([s.total_quantity for s in sales])
    
    return {
        "by_product": sales,
        "total_amount": total_sales,
        "total_quantity": total_quantity,
        "total_transactions": sum([s.transaction_count for s in sales])
    }


def get_weekly_inventory_data(station, start_date, end_date):
    """Get inventory movements for the week"""
    
    tanks = frappe.get_all(
        "Apple Tank",
        filters={"station": station},
        fields=["name", "tank_number", "fuel_product", "current_volume", "capacity"]
    )
    
    # Get deliveries received
    deliveries = frappe.db.sql("""
        SELECT 
            fuel_product,
            SUM(quantity_received) as total_received
        FROM `tabApple Fuel Delivery`
        WHERE station = %s
            AND delivery_date BETWEEN %s AND %s
            AND docstatus = 1
        GROUP BY fuel_product
    """, (station, start_date, end_date), as_dict=True)
    
    return {
        "tanks": tanks,
        "deliveries": deliveries,
        "tank_count": len(tanks)
    }


def get_weekly_shift_data(station, start_date, end_date):
    """Get shift statistics for the week"""
    
    shifts = frappe.db.sql("""
        SELECT 
            COUNT(*) as total_shifts,
            SUM(CASE WHEN status = 'Open' THEN 1 ELSE 0 END) as open_shifts,
            SUM(CASE WHEN status = 'Closed' THEN 1 ELSE 0 END) as closed_shifts,
            COUNT(DISTINCT attendant) as unique_attendants
        FROM `tabApple Shift`
        WHERE station = %s
            AND shift_date BETWEEN %s AND %s
    """, (station, start_date, end_date), as_dict=True)
    
    return shifts[0] if shifts else {}


def get_weekly_expenses_data(station, start_date, end_date):
    """Get expenses for the week"""
    
    # Check if expense tracking exists
    if not frappe.db.exists("DocType", "Apple Expense"):
        return {"total": 0, "by_category": []}
    
    expenses = frappe.db.sql("""
        SELECT 
            expense_category,
            SUM(amount) as total
        FROM `tabApple Expense`
        WHERE station = %s
            AND expense_date BETWEEN %s AND %s
            AND docstatus = 1
        GROUP BY expense_category
    """, (station, start_date, end_date), as_dict=True)
    
    total_expenses = sum([e.total for e in expenses])
    
    return {
        "by_category": expenses,
        "total": total_expenses
    }


def calculate_weekly_summary(report_data):
    """Calculate summary metrics"""
    
    total_revenue = report_data["sales"]["total_amount"]
    total_expenses = report_data["expenses"]["total"]
    gross_profit = total_revenue - total_expenses
    
    profit_margin = (gross_profit / total_revenue * 100) if total_revenue > 0 else 0
    
    return {
        "total_revenue": total_revenue,
        "total_expenses": total_expenses,
        "gross_profit": gross_profit,
        "profit_margin": profit_margin,
        "total_transactions": report_data["sales"]["total_transactions"],
        "total_quantity_sold": report_data["sales"]["total_quantity"],
        "total_shifts": report_data["shifts"].get("total_shifts", 0)
    }


def create_weekly_report_document(station, report_data, start_date, end_date):
    """
    Create a weekly report document
    
    Note: Requires Apple Weekly Report doctype to exist
    """
    try:
        if not frappe.db.exists("DocType", "Apple Weekly Report"):
            return None
        
        report = frappe.get_doc({
            "doctype": "Apple Weekly Report",
            "station": station.name,
            "start_date": start_date,
            "end_date": end_date,
            "total_revenue": report_data["summary"]["total_revenue"],
            "total_expenses": report_data["summary"]["total_expenses"],
            "gross_profit": report_data["summary"]["gross_profit"],
            "profit_margin": report_data["summary"]["profit_margin"],
            "total_transactions": report_data["summary"]["total_transactions"],
            "total_quantity_sold": report_data["summary"]["total_quantity_sold"],
            "report_data": frappe.as_json(report_data)
        })
        
        report.insert(ignore_permissions=True)
        report.submit()
        
        return report
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), _("Create Weekly Report Document Failed"))
        return None


def send_weekly_report_email(station, report_doc, start_date, end_date):
    """Send weekly report via email"""
    
    recipients = []
    
    # Add station manager
    if station.email:
        recipients.append(station.email)
    elif station.station_manager:
        manager_email = frappe.db.get_value("User", station.station_manager, "email")
        if manager_email:
            recipients.append(manager_email)
    
    if not recipients:
        return
    
    # Prepare email content
    subject = _("Weekly Report: {0} ({1} to {2})").format(
        station.station_name,
        start_date,
        end_date
    )
    
    message = get_weekly_report_email_content(station, report_doc)
    
    # Send email
    frappe.sendmail(
        recipients=recipients,
        subject=subject,
        message=message,
        header=_("Weekly Station Report"),
        delayed=False
    )


def get_weekly_report_email_content(station, report_doc):
    """Format weekly report email content"""
    
    if not report_doc:
        return _("Weekly report data compiled. Please check the system for details.")
    
    report_data = frappe.parse_json(report_doc.report_data)
    summary = report_data.get("summary", {})
    
    message = f"""
    <h3>Weekly Report for {station.station_name}</h3>
    <p><strong>Period:</strong> {report_doc.start_date} to {report_doc.end_date}</p>
    
    <h4>Summary</h4>
    <table style="border-collapse: collapse; width: 100%;">
        <tr>
            <td style="padding: 8px;"><strong>Total Revenue:</strong></td>
            <td style="padding: 8px;">{fmt_money(summary.get('total_revenue', 0))}</td>
        </tr>
        <tr>
            <td style="padding: 8px;"><strong>Total Expenses:</strong></td>
            <td style="padding: 8px;">{fmt_money(summary.get('total_expenses', 0))}</td>
        </tr>
        <tr style="background-color: #f0f0f0;">
            <td style="padding: 8px;"><strong>Gross Profit:</strong></td>
            <td style="padding: 8px;"><strong>{fmt_money(summary.get('gross_profit', 0))}</strong></td>
        </tr>
        <tr>
            <td style="padding: 8px;"><strong>Profit Margin:</strong></td>
            <td style="padding: 8px;">{flt(summary.get('profit_margin', 0), 2)}%</td>
        </tr>
        <tr>
            <td style="padding: 8px;"><strong>Total Transactions:</strong></td>
            <td style="padding: 8px;">{summary.get('total_transactions', 0)}</td>
        </tr>
        <tr>
            <td style="padding: 8px;"><strong>Total Quantity Sold:</strong></td>
            <td style="padding: 8px;">{flt(summary.get('total_quantity_sold', 0), 2)} L</td>
        </tr>
    </table>
    
    <p>For detailed report, please login to the system.</p>
    """
    
    return message