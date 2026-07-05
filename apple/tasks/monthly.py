# -*- coding: utf-8 -*-
# Copyright (c) 2024, Your Company and contributors
# For license information, please see license.txt

from __future__ import unicode_literals
import frappe
from frappe import _
from frappe.utils import today, add_months, get_first_day, get_last_day, getdate, flt, fmt_money


def generate_monthly_reports():
    """
    Generate comprehensive monthly reports for all active stations
    """
    try:
        # Get report period (last complete month)
        today_date = getdate(today())
        last_month_date = add_months(today_date, -1)
        start_date = get_first_day(last_month_date)
        end_date = get_last_day(last_month_date)
        
        # Get all active stations
        stations = frappe.get_all(
            "Apple Station",
            filters={"status": "Active"},
            fields=["name", "station_name", "station_manager", "email", "region"]
        )
        
        if not stations:
            frappe.logger().info("No active stations found for monthly report")
            return
        
        reports_generated = 0
        
        for station in stations:
            try:
                # Generate comprehensive monthly report data
                report_data = compile_monthly_report_data(station.name, start_date, end_date)
                
                # Create monthly report document
                report_doc = create_monthly_report_document(station, report_data, start_date, end_date)
                
                # Send email to station manager and management
                send_monthly_report_email(station, report_doc, start_date, end_date)
                
                reports_generated += 1
                
            except Exception as e:
                frappe.log_error(
                    frappe.get_traceback(),
                    _("Monthly Report Failed for Station {0}").format(station.name)
                )
        
        # Generate consolidated management report
        generate_management_monthly_report(stations, start_date, end_date)
        
        frappe.logger().info(f"Generated {reports_generated} monthly reports")
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), _("Monthly Report Generation Failed"))


# Helper Functions

def compile_monthly_report_data(station, start_date, end_date):
    """
    Compile comprehensive monthly report data for a station
    """
    report_data = {
        "station": station,
        "start_date": start_date,
        "end_date": end_date,
        "sales": {},
        "inventory": {},
        "performance": {},
        "compliance": {},
        "financial": {},
        "summary": {}
    }
    
    # Get sales data
    report_data["sales"] = get_monthly_sales_data(station, start_date, end_date)
    
    # Get inventory data
    report_data["inventory"] = get_monthly_inventory_data(station, start_date, end_date)
    
    # Get performance metrics
    report_data["performance"] = get_monthly_performance_data(station, start_date, end_date)
    
    # Get compliance data
    report_data["compliance"] = get_monthly_compliance_data(station, start_date, end_date)
    
    # Get financial summary
    report_data["financial"] = get_monthly_financial_data(station, start_date, end_date)
    
    # Calculate overall summary
    report_data["summary"] = calculate_monthly_summary(report_data)
    
    return report_data


def get_monthly_sales_data(station, start_date, end_date):
    """Get detailed sales data for the month"""
    
    # Sales by product
    sales_by_product = frappe.db.sql("""
        SELECT 
            fuel_product,
            SUM(quantity) as total_quantity,
            SUM(amount) as total_amount,
            COUNT(*) as transaction_count,
            AVG(unit_price) as avg_price
        FROM `tabApple Fuel Sale`
        WHERE station = %s
            AND sale_date BETWEEN %s AND %s
            AND docstatus = 1
        GROUP BY fuel_product
        ORDER BY total_amount DESC
    """, (station, start_date, end_date), as_dict=True)
    
    # Daily sales trend
    daily_sales = frappe.db.sql("""
        SELECT 
            sale_date,
            SUM(quantity) as daily_quantity,
            SUM(amount) as daily_amount,
            COUNT(*) as daily_transactions
        FROM `tabApple Fuel Sale`
        WHERE station = %s
            AND sale_date BETWEEN %s AND %s
            AND docstatus = 1
        GROUP BY sale_date
        ORDER BY sale_date
    """, (station, start_date, end_date), as_dict=True)
    
    # Payment method breakdown
    payment_methods = frappe.db.sql("""
        SELECT 
            mode_of_payment,
            COUNT(*) as transaction_count,
            SUM(amount) as total_amount
        FROM `tabApple Fuel Sale`
        WHERE station = %s
            AND sale_date BETWEEN %s AND %s
            AND docstatus = 1
        GROUP BY mode_of_payment
    """, (station, start_date, end_date), as_dict=True)
    
    total_sales = sum([s.total_amount for s in sales_by_product])
    total_quantity = sum([s.total_quantity for s in sales_by_product])
    total_transactions = sum([s.transaction_count for s in sales_by_product])
    
    # Calculate average transaction value
    avg_transaction_value = total_sales / total_transactions if total_transactions > 0 else 0
    
    return {
        "by_product": sales_by_product,
        "daily_trend": daily_sales,
        "by_payment_method": payment_methods,
        "total_amount": total_sales,
        "total_quantity": total_quantity,
        "total_transactions": total_transactions,
        "avg_transaction_value": avg_transaction_value
    }


def get_monthly_inventory_data(station, start_date, end_date):
    """Get inventory movements and stock levels"""
    
    # Current tank levels
    tanks = frappe.get_all(
        "Apple Tank",
        filters={"station": station},
        fields=["name", "tank_number", "fuel_product", "current_volume", 
                "capacity", "status", "last_calibration_date"]
    )
    
    # Deliveries received
    deliveries = frappe.db.sql("""
        SELECT 
            fuel_product,
            COUNT(*) as delivery_count,
            SUM(quantity_received) as total_received,
            AVG(unit_price) as avg_purchase_price
        FROM `tabApple Fuel Delivery`
        WHERE station = %s
            AND delivery_date BETWEEN %s AND %s
            AND docstatus = 1
        GROUP BY fuel_product
    """, (station, start_date, end_date), as_dict=True)
    
    # Calculate stock turnover ratio
    for product_delivery in deliveries:
        product = product_delivery.fuel_product
        total_sold = frappe.db.get_value(
            "Apple Fuel Sale",
            {
                "station": station,
                "fuel_product": product,
                "sale_date": ["between", [start_date, end_date]],
                "docstatus": 1
            },
            "SUM(quantity)"
        ) or 0
        
        avg_inventory = sum([t.current_volume for t in tanks if t.fuel_product == product]) or 1
        product_delivery["turnover_ratio"] = total_sold / avg_inventory if avg_inventory > 0 else 0
    
    return {
        "tanks": tanks,
        "deliveries": deliveries,
        "tank_count": len(tanks),
        "total_capacity": sum([t.capacity for t in tanks]),
        "current_stock": sum([t.current_volume for t in tanks])
    }


def get_monthly_performance_data(station, start_date, end_date):
    """Get performance metrics"""
    
    # Shift performance
    shift_stats = frappe.db.sql("""
        SELECT 
            COUNT(*) as total_shifts,
            COUNT(DISTINCT attendant) as unique_attendants,
            AVG(TIMESTAMPDIFF(HOUR, opening_time, closing_time)) as avg_shift_hours,
            SUM(CASE WHEN status = 'Open' THEN 1 ELSE 0 END) as unclosed_shifts
        FROM `tabApple Shift`
        WHERE station = %s
            AND shift_date BETWEEN %s AND %s
    """, (station, start_date, end_date), as_dict=True)
    
    # Top performing attendants
    top_attendants = frappe.db.sql("""
        SELECT 
            s.attendant,
            s.attendant_name,
            COUNT(DISTINCT s.name) as shifts_worked,
            SUM(fs.amount) as total_sales
        FROM `tabApple Shift` s
        LEFT JOIN `tabApple Fuel Sale` fs ON fs.shift = s.name AND fs.docstatus = 1
        WHERE s.station = %s
            AND s.shift_date BETWEEN %s AND %s
        GROUP BY s.attendant, s.attendant_name
        ORDER BY total_sales DESC
        LIMIT 10
    """, (station, start_date, end_date), as_dict=True)
    
    return {
        "shift_statistics": shift_stats[0] if shift_stats else {},
        "top_attendants": top_attendants
    }


def get_monthly_compliance_data(station, start_date, end_date):
    """Get compliance and regulatory data"""
    
    # License status
    licenses = frappe.get_all(
        "Apple License",
        filters={"station": station},
        fields=["name", "license_type", "issue_date", "expiry_date", "status"]
    )
    
    # Check for expiring licenses (within next 90 days)
    expiring_soon = []
    for lic in licenses:
        if lic.expiry_date:
            days_to_expiry = (getdate(lic.expiry_date) - getdate(today())).days
            if 0 < days_to_expiry <= 90:
                expiring_soon.append({
                    "license": lic.name,
                    "type": lic.license_type,
                    "days_remaining": days_to_expiry
                })
    
    # Tank calibration status
    tanks_needing_calibration = frappe.db.sql("""
        SELECT 
            name, tank_number, last_calibration_date
        FROM `tabApple Tank`
        WHERE station = %s
            AND (last_calibration_date IS NULL 
                 OR DATEDIFF(CURDATE(), last_calibration_date) > 365)
    """, (station,), as_dict=True)
    
    return {
        "licenses": licenses,
        "expiring_licenses": expiring_soon,
        "tanks_needing_calibration": tanks_needing_calibration,
        "compliance_score": calculate_compliance_score(licenses, tanks_needing_calibration)
    }


def get_monthly_financial_data(station, start_date, end_date):
    """Get financial summary"""
    
    # Revenue
    total_revenue = frappe.db.get_value(
        "Apple Fuel Sale",
        {
            "station": station,
            "sale_date": ["between", [start_date, end_date]],
            "docstatus": 1
        },
        "SUM(amount)"
    ) or 0
    
    # Cost of goods sold (fuel purchases)
    cogs = frappe.db.get_value(
        "Apple Fuel Delivery",
        {
            "station": station,
            "delivery_date": ["between", [start_date, end_date]],
            "docstatus": 1
        },
        "SUM(total_amount)"
    ) or 0
    
    # Operating expenses
    expenses = 0
    if frappe.db.exists("DocType", "Apple Expense"):
        expenses = frappe.db.get_value(
            "Apple Expense",
            {
                "station": station,
                "expense_date": ["between", [start_date, end_date]],
                "docstatus": 1
            },
            "SUM(amount)"
        ) or 0
    
    # Calculate margins
    gross_profit = total_revenue - cogs
    gross_margin = (gross_profit / total_revenue * 100) if total_revenue > 0 else 0
    
    net_profit = gross_profit - expenses
    net_margin = (net_profit / total_revenue * 100) if total_revenue > 0 else 0
    
    return {
        "revenue": total_revenue,
        "cogs": cogs,
        "gross_profit": gross_profit,
        "gross_margin": gross_margin,
        "operating_expenses": expenses,
        "net_profit": net_profit,
        "net_margin": net_margin
    }


def calculate_monthly_summary(report_data):
    """Calculate overall monthly summary"""
    
    financial = report_data["financial"]
    sales = report_data["sales"]
    performance = report_data["performance"]
    
    return {
        "total_revenue": financial["revenue"],
        "net_profit": financial["net_profit"],
        "net_margin": financial["net_margin"],
        "total_transactions": sales["total_transactions"],
        "total_quantity_sold": sales["total_quantity"],
        "avg_transaction_value": sales["avg_transaction_value"],
        "total_shifts": performance["shift_statistics"].get("total_shifts", 0),
        "unique_attendants": performance["shift_statistics"].get("unique_attendants", 0)
    }


def calculate_compliance_score(licenses, tanks_needing_calibration):
    """Calculate compliance score (0-100)"""
    
    score = 100
    
    # Deduct for expired/expiring licenses
    for lic in licenses:
        if lic.status == "Expired":
            score -= 20
        elif lic.expiry_date:
            days_to_expiry = (getdate(lic.expiry_date) - getdate(today())).days
            if days_to_expiry <= 30:
                score -= 10
    
    # Deduct for tanks needing calibration
    score -= len(tanks_needing_calibration) * 5
    
    return max(0, score)


def create_monthly_report_document(station, report_data, start_date, end_date):
    """Create monthly report document"""
    
    try:
        if not frappe.db.exists("DocType", "Apple Monthly Report"):
            return None
        
        report = frappe.get_doc({
            "doctype": "Apple Monthly Report",
            "station": station.name,
            "month": start_date.strftime("%B %Y"),
            "start_date": start_date,
            "end_date": end_date,
            "total_revenue": report_data["financial"]["revenue"],
            "gross_profit": report_data["financial"]["gross_profit"],
            "net_profit": report_data["financial"]["net_profit"],
            "net_margin": report_data["financial"]["net_margin"],
            "total_transactions": report_data["sales"]["total_transactions"],
            "total_quantity_sold": report_data["sales"]["total_quantity"],
            "compliance_score": report_data["compliance"]["compliance_score"],
            "report_data": frappe.as_json(report_data)
        })
        
        report.insert(ignore_permissions=True)
        report.submit()
        
        return report
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), _("Create Monthly Report Document Failed"))
        return None


def send_monthly_report_email(station, report_doc, start_date, end_date):
    """Send monthly report via email"""
    
    recipients = get_monthly_report_recipients(station)
    
    if not recipients:
        return
    
    subject = _("Monthly Report: {0} ({1})").format(
        station.station_name,
        start_date.strftime("%B %Y")
    )
    
    message = get_monthly_report_email_content(station, report_doc)
    
    frappe.sendmail(
        recipients=recipients,
        subject=subject,
        message=message,
        header=_("Monthly Station Report"),
        delayed=False
    )


def get_monthly_report_recipients(station):
    """Get recipients for monthly report"""
    
    recipients = []
    
    # Station manager
    if station.email:
        recipients.append(station.email)
    elif station.station_manager:
        manager_email = frappe.db.get_value("User", station.station_manager, "email")
        if manager_email:
            recipients.append(manager_email)
    
    # Add management team
    management_users = frappe.get_all(
        "User",
        filters={"enabled": 1},
        fields=["email"]
    )
    
    for user in management_users:
        user_roles = frappe.get_roles(user.email)
        if "General Manager" in user_roles or "Finance Manager" in user_roles:
            if user.email not in recipients:
                recipients.append(user.email)
    
    return recipients


def get_monthly_report_email_content(station, report_doc):
    """Format monthly report email content"""
    
    if not report_doc:
        return _("Monthly report has been compiled. Please check the system for details.")
    
    report_data = frappe.parse_json(report_doc.report_data)
    financial = report_data.get("financial", {})
    sales = report_data.get("sales", {})
    
    message = f"""
    <h2>Monthly Report: {station.station_name}</h2>
    <h3>{report_doc.month}</h3>
    
    <h4>Financial Summary</h4>
    <table style="border-collapse: collapse; width: 100%; margin-bottom: 20px;">
        <tr style="background-color: #f8f9fa;">
            <td style="padding: 10px; border: 1px solid #dee2e6;"><strong>Total Revenue</strong></td>
            <td style="padding: 10px; border: 1px solid #dee2e6; text-align: right;">{fmt_money(financial.get('revenue', 0))}</td>
        </tr>
        <tr>
            <td style="padding: 10px; border: 1px solid #dee2e6;"><strong>Cost of Goods Sold</strong></td>
            <td style="padding: 10px; border: 1px solid #dee2e6; text-align: right;">{fmt_money(financial.get('cogs', 0))}</td>
        </tr>
        <tr style="background-color: #f8f9fa;">
            <td style="padding: 10px; border: 1px solid #dee2e6;"><strong>Gross Profit</strong></td>
            <td style="padding: 10px; border: 1px solid #dee2e6; text-align: right;">{fmt_money(financial.get('gross_profit', 0))}</td>
        </tr>
        <tr>
            <td style="padding: 10px; border: 1px solid #dee2e6;"><strong>Operating Expenses</strong></td>
            <td style="padding: 10px; border: 1px solid #dee2e6; text-align: right;">{fmt_money(financial.get('operating_expenses', 0))}</td>
        </tr>
        <tr style="background-color: #e7f3ff; font-weight: bold;">
            <td style="padding: 10px; border: 1px solid #dee2e6;"><strong>Net Profit</strong></td>
            <td style="padding: 10px; border: 1px solid #dee2e6; text-align: right;">{fmt_money(financial.get('net_profit', 0))}</td>
        </tr>
        <tr>
            <td style="padding: 10px; border: 1px solid #dee2e6;"><strong>Net Profit Margin</strong></td>
            <td style="padding: 10px; border: 1px solid #dee2e6; text-align: right;">{flt(financial.get('net_margin', 0), 2)}%</td>
        </tr>
    </table>
    
    <h4>Sales Performance</h4>
    <ul>
        <li><strong>Total Transactions:</strong> {sales.get('total_transactions', 0):,}</li>
        <li><strong>Total Quantity Sold:</strong> {flt(sales.get('total_quantity', 0), 2):,} Litres</li>
        <li><strong>Average Transaction Value:</strong> {fmt_money(sales.get('avg_transaction_value', 0))}</li>
    </ul>
    
    <p><em>For the complete detailed report, please login to the system.</em></p>
    """
    
    return message


def generate_management_monthly_report(stations, start_date, end_date):
    """Generate consolidated report for management"""
    
    try:
        # Compile data across all stations
        consolidated_data = {
            "period": f"{start_date.strftime('%B %Y')}",
            "start_date": start_date,
            "end_date": end_date,
            "stations": [],
            "totals": {}
        }
        
        total_revenue = 0
        total_profit = 0
        total_transactions = 0
        total_quantity = 0
        
        for station in stations:
            station_report = frappe.db.get_value(
                "Apple Monthly Report",
                {
                    "station": station.name,
                    "start_date": start_date
                },
                ["total_revenue", "net_profit", "total_transactions", "total_quantity_sold"],
                as_dict=True
            )
            
            if station_report:
                consolidated_data["stations"].append({
                    "station": station.station_name,
                    "revenue": station_report.total_revenue,
                    "profit": station_report.net_profit,
                    "transactions": station_report.total_transactions
                })
                
                total_revenue += station_report.total_revenue or 0
                total_profit += station_report.net_profit or 0
                total_transactions += station_report.total_transactions or 0
                total_quantity += station_report.total_quantity_sold or 0
        
        consolidated_data["totals"] = {
            "revenue": total_revenue,
            "profit": total_profit,
            "transactions": total_transactions,
            "quantity": total_quantity,
            "profit_margin": (total_profit / total_revenue * 100) if total_revenue > 0 else 0
        }
        
        # Send to management
        send_management_consolidated_report(consolidated_data)
        
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), _("Management Consolidated Report Failed"))


def send_management_consolidated_report(data):
    """Send consolidated report to management"""
    
    # Get management recipients
    recipients = frappe.get_all(
        "User",
        filters={"enabled": 1},
        fields=["email"]
    )
    
    management_emails = []
    for user in recipients:
        user_roles = frappe.get_roles(user.email)
        if "General Manager" in user_roles or "CEO" in user_roles:
            management_emails.append(user.email)
    
    if not management_emails:
        return
    
    subject = _("Consolidated Monthly Report - {0}").format(data["period"])
    message = format_management_report(data)
    
    frappe.sendmail(
        recipients=management_emails,
        subject=subject,
        message=message,
        header=_("Management Report"),
        delayed=False
    )


def format_management_report(data):
    """Format management consolidated report"""
    
    totals = data["totals"]
    
    message = f"""
    <h2>Consolidated Monthly Report</h2>
    <h3>{data["period"]}</h3>
    
    <h4>Overall Performance</h4>
    <table style="border-collapse: collapse; width: 100%; margin-bottom: 20px;">
        <tr style="background-color: #f8f9fa;">
            <td style="padding: 10px; border: 1px solid #dee2e6;"><strong>Total Revenue</strong></td>
            <td style="padding: 10px; border: 1px solid #dee2e6; text-align: right; font-size: 18px;">{fmt_money(totals['revenue'])}</td>
        </tr>
        <tr>
            <td style="padding: 10px; border: 1px solid #dee2e6;"><strong>Total Net Profit</strong></td>
            <td style="padding: 10px; border: 1px solid #dee2e6; text-align: right; font-size: 18px;">{fmt_money(totals['profit'])}</td>
        </tr>
        <tr style="background-color: #f8f9fa;">
            <td style="padding: 10px; border: 1px solid #dee2e6;"><strong>Net Profit Margin</strong></td>
            <td style="padding: 10px; border: 1px solid #dee2e6; text-align: right; font-size: 18px;">{flt(totals['profit_margin'], 2)}%</td>
        </tr>
        <tr>
            <td style="padding: 10px; border: 1px solid #dee2e6;"><strong>Total Transactions</strong></td>
            <td style="padding: 10px; border: 1px solid #dee2e6; text-align: right;">{totals['transactions']:,}</td>
        </tr>
        <tr style="background-color: #f8f9fa;">
            <td style="padding: 10px; border: 1px solid #dee2e6;"><strong>Total Volume Sold</strong></td>
            <td style="padding: 10px; border: 1px solid #dee2e6; text-align: right;">{flt(totals['quantity'], 2):,} Litres</td>
        </tr>
    </table>
    
    <h4>Station Performance</h4>
    <table style="border-collapse: collapse; width: 100%;">
        <thead>
            <tr style="background-color: #343a40; color: white;">
                <th style="padding: 10px; border: 1px solid #dee2e6; text-align: left;">Station</th>
                <th style="padding: 10px; border: 1px solid #dee2e6; text-align: right;">Revenue</th>
                <th style="padding: 10px; border: 1px solid #dee2e6; text-align: right;">Profit</th>
                <th style="padding: 10px; border: 1px solid #dee2e6; text-align: right;">Transactions</th>
            </tr>
        </thead>
        <tbody>
    """
    
    for station in data["stations"]:
        message += f"""
            <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6;">{station['station']}</td>
                <td style="padding: 8px; border: 1px solid #dee2e6; text-align: right;">{fmt_money(station['revenue'])}</td>
                <td style="padding: 8px; border: 1px solid #dee2e6; text-align: right;">{fmt_money(station['profit'])}</td>
                <td style="padding: 8px; border: 1px solid #dee2e6; text-align: right;">{station['transactions']:,}</td>
            </tr>
        """
    
    message += """
        </tbody>
    </table>
    
    <p style="margin-top: 20px;"><em>For detailed station reports, please login to the system.</em></p>
    """
    
    return message