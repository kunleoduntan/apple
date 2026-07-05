# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.utils import flt, getdate, add_days, fmt_money, cint
import json
from datetime import datetime

def execute(filters=None):
    """
    Main execution function for Production Material Variance Analysis Report
    """
    columns = get_columns(filters)
    data = get_data(filters)
    chart = get_chart_data(data, filters)
    report_summary = get_report_summary(data, filters)
    
    return columns, data, None, chart, report_summary


# ═══════════════════════════════════════════════════════════
# 📊 COLUMN DEFINITIONS
# ═══════════════════════════════════════════════════════════

def get_columns(filters):
    """Define report columns with professional styling"""
    
    view_type = filters.get("view_type", "Detailed")
    
    if view_type == "Summary":
        return get_summary_columns()
    elif view_type == "Item Group Analysis":
        return get_item_group_columns()
    elif view_type == "Operator Performance":
        return get_operator_columns()
    else:
        return get_detailed_columns()


def get_detailed_columns():
    """Detailed view columns"""
    return [
        {
            "label": _("Consumption ID"),
            "fieldname": "consumption_id",
            "fieldtype": "Link",
            "options": "Production Material Consumption",
            "width": 160
        },
        {
            "label": _("Date"),
            "fieldname": "posting_date",
            "fieldtype": "Date",
            "width": 100
        },
        {
            "label": _("Production"),
            "fieldname": "production",
            "fieldtype": "Link",
            "options": "Production",
            "width": 140
        },
        {
            "label": _("Finished Item"),
            "fieldname": "finished_item",
            "fieldtype": "Link",
            "options": "Item",
            "width": 130
        },
        {
            "label": _("Finished Item Name"),
            "fieldname": "finished_item_name",
            "fieldtype": "Data",
            "width": 180
        },
        {
            "label": _("Material"),
            "fieldname": "material_code",
            "fieldtype": "Link",
            "options": "Item",
            "width": 130
        },
        {
            "label": _("Material Name"),
            "fieldname": "material_name",
            "fieldtype": "Data",
            "width": 180
        },
        {
            "label": _("Item Group"),
            "fieldname": "item_group",
            "fieldtype": "Link",
            "options": "Item Group",
            "width": 120
        },
        {
            "label": _("Planned Qty"),
            "fieldname": "planned_qty",
            "fieldtype": "Float",
            "width": 110,
            "precision": 3
        },
        {
            "label": _("Actual Qty"),
            "fieldname": "actual_qty",
            "fieldtype": "Float",
            "width": 110,
            "precision": 3
        },
        {
            "label": _("Variance Qty"),
            "fieldname": "variance_qty",
            "fieldtype": "Float",
            "width": 120,
            "precision": 3
        },
        {
            "label": _("Variance %"),
            "fieldname": "variance_percentage",
            "fieldtype": "Percent",
            "width": 110,
            "precision": 2
        },
        {
            "label": _("Planned Cost"),
            "fieldname": "planned_amount",
            "fieldtype": "Currency",
            "width": 130,
            "precision": 2
        },
        {
            "label": _("Actual Cost"),
            "fieldname": "actual_amount",
            "fieldtype": "Currency",
            "width": 130,
            "precision": 2
        },
        {
            "label": _("Cost Variance"),
            "fieldname": "variance_amount",
            "fieldtype": "Currency",
            "width": 140,
            "precision": 2
        },
        {
            "label": _("Rate Variance"),
            "fieldname": "rate_variance",
            "fieldtype": "Currency",
            "width": 130,
            "precision": 2
        },
        {
            "label": _("Category"),
            "fieldname": "variance_category",
            "fieldtype": "Data",
            "width": 120
        },
        {
            "label": _("Variance Type"),
            "fieldname": "variance_type",
            "fieldtype": "Data",
            "width": 120
        },
        {
            "label": _("Status"),
            "fieldname": "variance_status",
            "fieldtype": "Data",
            "width": 130
        },
        {
            "label": _("Operator"),
            "fieldname": "operator",
            "fieldtype": "Link",
            "options": "User",
            "width": 120
        },
        {
            "label": _("Shift"),
            "fieldname": "shift",
            "fieldtype": "Data",
            "width": 100
        },
        {
            "label": _("Warehouse"),
            "fieldname": "warehouse",
            "fieldtype": "Link",
            "options": "Warehouse",
            "width": 130
        },
        {
            "label": _("Company"),
            "fieldname": "company",
            "fieldtype": "Link",
            "options": "Company",
            "width": 120
        }
    ]


def get_summary_columns():
    """Summary view columns"""
    return [
        {
            "label": _("Consumption ID"),
            "fieldname": "consumption_id",
            "fieldtype": "Link",
            "options": "Production Material Consumption",
            "width": 160
        },
        {
            "label": _("Date"),
            "fieldname": "posting_date",
            "fieldtype": "Date",
            "width": 100
        },
        {
            "label": _("Production"),
            "fieldname": "production",
            "fieldtype": "Link",
            "options": "Production",
            "width": 140
        },
        {
            "label": _("Finished Item"),
            "fieldname": "finished_item_name",
            "fieldtype": "Data",
            "width": 200
        },
        {
            "label": _("Produced Qty"),
            "fieldname": "produced_qty",
            "fieldtype": "Float",
            "width": 110,
            "precision": 2
        },
        {
            "label": _("Total Materials"),
            "fieldname": "total_materials",
            "fieldtype": "Int",
            "width": 110
        },
        {
            "label": _("Total Planned Cost"),
            "fieldname": "total_planned_cost",
            "fieldtype": "Currency",
            "width": 150,
            "precision": 2
        },
        {
            "label": _("Total Actual Cost"),
            "fieldname": "total_actual_cost",
            "fieldtype": "Currency",
            "width": 150,
            "precision": 2
        },
        {
            "label": _("Total Variance"),
            "fieldname": "total_variance_cost",
            "fieldtype": "Currency",
            "width": 150,
            "precision": 2
        },
        {
            "label": _("Variance %"),
            "fieldname": "variance_percentage",
            "fieldtype": "Percent",
            "width": 110,
            "precision": 2
        },
        {
            "label": _("Efficiency %"),
            "fieldname": "efficiency_percentage",
            "fieldtype": "Percent",
            "width": 110,
            "precision": 2
        },
        {
            "label": _("Status"),
            "fieldname": "variance_status",
            "fieldtype": "Data",
            "width": 130
        },
        {
            "label": _("Critical Items"),
            "fieldname": "critical_items",
            "fieldtype": "Int",
            "width": 110
        },
        {
            "label": _("Operator"),
            "fieldname": "operator",
            "fieldtype": "Link",
            "options": "User",
            "width": 120
        },
        {
            "label": _("Company"),
            "fieldname": "company",
            "fieldtype": "Link",
            "options": "Company",
            "width": 120
        }
    ]


def get_item_group_columns():
    """Item group analysis columns"""
    return [
        {
            "label": _("Item Group"),
            "fieldname": "item_group",
            "fieldtype": "Link",
            "options": "Item Group",
            "width": 180
        },
        {
            "label": _("Total Items"),
            "fieldname": "total_items",
            "fieldtype": "Int",
            "width": 100
        },
        {
            "label": _("Total Consumptions"),
            "fieldname": "total_consumptions",
            "fieldtype": "Int",
            "width": 140
        },
        {
            "label": _("Total Planned Cost"),
            "fieldname": "total_planned_cost",
            "fieldtype": "Currency",
            "width": 150
        },
        {
            "label": _("Total Actual Cost"),
            "fieldname": "total_actual_cost",
            "fieldtype": "Currency",
            "width": 150
        },
        {
            "label": _("Total Variance"),
            "fieldname": "total_variance",
            "fieldtype": "Currency",
            "width": 150
        },
        {
            "label": _("Avg Variance %"),
            "fieldname": "avg_variance_pct",
            "fieldtype": "Percent",
            "width": 120
        },
        {
            "label": _("Critical Count"),
            "fieldname": "critical_count",
            "fieldtype": "Int",
            "width": 110
        },
        {
            "label": _("Major Count"),
            "fieldname": "major_count",
            "fieldtype": "Int",
            "width": 110
        },
        {
            "label": _("Favorable Count"),
            "fieldname": "favorable_count",
            "fieldtype": "Int",
            "width": 130
        },
        {
            "label": _("Unfavorable Count"),
            "fieldname": "unfavorable_count",
            "fieldtype": "Int",
            "width": 140
        }
    ]


def get_operator_columns():
    """Operator performance columns"""
    return [
        {
            "label": _("Operator"),
            "fieldname": "operator",
            "fieldtype": "Link",
            "options": "User",
            "width": 150
        },
        {
            "label": _("Total Productions"),
            "fieldname": "total_productions",
            "fieldtype": "Int",
            "width": 130
        },
        {
            "label": _("Avg Variance %"),
            "fieldname": "avg_variance_pct",
            "fieldtype": "Percent",
            "width": 120
        },
        {
            "label": _("Avg Efficiency %"),
            "fieldname": "avg_efficiency",
            "fieldtype": "Percent",
            "width": 130
        },
        {
            "label": _("Total Variance Cost"),
            "fieldname": "total_variance_cost",
            "fieldtype": "Currency",
            "width": 160
        },
        {
            "label": _("Within Tolerance"),
            "fieldname": "within_tolerance",
            "fieldtype": "Int",
            "width": 140
        },
        {
            "label": _("Minor Variance"),
            "fieldname": "minor_variance",
            "fieldtype": "Int",
            "width": 130
        },
        {
            "label": _("Major Variance"),
            "fieldname": "major_variance",
            "fieldtype": "Int",
            "width": 130
        },
        {
            "label": _("Critical Variance"),
            "fieldname": "critical_variance",
            "fieldtype": "Int",
            "width": 140
        },
        {
            "label": _("Performance Score"),
            "fieldname": "performance_score",
            "fieldtype": "Float",
            "width": 140,
            "precision": 2
        }
    ]


# ═══════════════════════════════════════════════════════════
# 📊 DATA RETRIEVAL
# ═══════════════════════════════════════════════════════════

def get_data(filters):
    """Get report data based on filters"""
    
    view_type = filters.get("view_type", "Detailed")
    
    if view_type == "Summary":
        return get_summary_data(filters)
    elif view_type == "Item Group Analysis":
        return get_item_group_data(filters)
    elif view_type == "Operator Performance":
        return get_operator_data(filters)
    else:
        return get_detailed_data(filters)


def get_detailed_data(filters):
    """Get detailed variance data"""
    
    conditions = get_conditions(filters)
    
    query = """
        SELECT 
            pmc.name as consumption_id,
            pmc.posting_date,
            pmc.production,
            pmc.finished_item,
            pmc.finished_item as finished_item_name,
            pmci.item_code as material_code,
            pmci.item_name as material_name,
            pmci.item_group,
            pmci.planned_qty,
            pmci.actual_qty,
            pmci.variance_qty,
            pmci.variance_percentage,
            pmci.planned_amount,
            pmci.actual_amount,
            pmci.variance_amount,
            pmci.rate_variance,
            pmci.variance_category,
            CASE 
                WHEN pmci.variance_qty > 0 THEN 'Overuse'
                WHEN pmci.variance_qty < 0 THEN 'Underuse'
                ELSE 'No Variance'
            END as variance_type,
            pmc.variance_status,
            pmc.operator,
            pmc.shift,
            pmci.warehouse,
            pmc.company,
            pmc.produced_qty
        FROM `tabProduction Material Consumption` pmc
        INNER JOIN `tabProduction Material Consumption Item` pmci 
            ON pmci.parent = pmc.name
        WHERE pmc.docstatus = 1 
            {conditions}
        ORDER BY pmc.posting_date DESC, ABS(pmci.variance_amount) DESC
    """.format(conditions=conditions)
    
    data = frappe.db.sql(query, filters, as_dict=1)
    
    # Get finished item names
    for row in data:
        if row.finished_item:
            row.finished_item_name = frappe.db.get_value("Item", row.finished_item, "item_name") or row.finished_item
    
    return data


def get_summary_data(filters):
    """Get summary data by consumption record"""
    
    conditions = get_conditions(filters)
    
    query = """
        SELECT 
            pmc.name as consumption_id,
            pmc.posting_date,
            pmc.production,
            pmc.finished_item,
            pmc.finished_item as finished_item_name,
            pmc.produced_qty,
            COUNT(pmci.name) as total_materials,
            pmc.total_planned_cost,
            pmc.total_actual_cost,
            pmc.total_variance_cost,
            pmc.variance_percentage,
            pmc.efficiency_percentage,
            pmc.variance_status,
            SUM(CASE WHEN pmci.variance_category = 'Critical' THEN 1 ELSE 0 END) as critical_items,
            pmc.operator,
            pmc.company
        FROM `tabProduction Material Consumption` pmc
        LEFT JOIN `tabProduction Material Consumption Item` pmci 
            ON pmci.parent = pmc.name
        WHERE pmc.docstatus = 1 
            {conditions}
        GROUP BY pmc.name
        ORDER BY pmc.posting_date DESC
    """.format(conditions=conditions)
    
    data = frappe.db.sql(query, filters, as_dict=1)
    
    # Get finished item names
    for row in data:
        if row.finished_item:
            row.finished_item_name = frappe.db.get_value("Item", row.finished_item, "item_name") or row.finished_item
    
    return data


def get_item_group_data(filters):
    """Get item group analysis data"""
    
    conditions = get_conditions(filters)
    
    query = """
        SELECT 
            pmci.item_group,
            COUNT(DISTINCT pmci.item_code) as total_items,
            COUNT(pmci.name) as total_consumptions,
            SUM(pmci.planned_amount) as total_planned_cost,
            SUM(pmci.actual_amount) as total_actual_cost,
            SUM(pmci.variance_amount) as total_variance,
            AVG(pmci.variance_percentage) as avg_variance_pct,
            SUM(CASE WHEN pmci.variance_category = 'Critical' THEN 1 ELSE 0 END) as critical_count,
            SUM(CASE WHEN pmci.variance_category = 'Major' THEN 1 ELSE 0 END) as major_count,
            SUM(CASE WHEN pmci.variance_qty < 0 THEN 1 ELSE 0 END) as favorable_count,
            SUM(CASE WHEN pmci.variance_qty > 0 THEN 1 ELSE 0 END) as unfavorable_count
        FROM `tabProduction Material Consumption` pmc
        INNER JOIN `tabProduction Material Consumption Item` pmci 
            ON pmci.parent = pmc.name
        WHERE pmc.docstatus = 1 
            {conditions}
        GROUP BY pmci.item_group
        ORDER BY ABS(SUM(pmci.variance_amount)) DESC
    """.format(conditions=conditions)
    
    return frappe.db.sql(query, filters, as_dict=1)


def get_operator_data(filters):
    """Get operator performance data"""
    
    conditions = get_conditions(filters)
    
    query = """
        SELECT 
            pmc.operator,
            COUNT(DISTINCT pmc.name) as total_productions,
            AVG(pmc.variance_percentage) as avg_variance_pct,
            AVG(pmc.efficiency_percentage) as avg_efficiency,
            SUM(pmc.total_variance_cost) as total_variance_cost,
            SUM(CASE WHEN pmc.variance_status = 'Within Tolerance' THEN 1 ELSE 0 END) as within_tolerance,
            SUM(CASE WHEN pmc.variance_status = 'Minor Variance' THEN 1 ELSE 0 END) as minor_variance,
            SUM(CASE WHEN pmc.variance_status = 'Major Variance' THEN 1 ELSE 0 END) as major_variance,
            SUM(CASE WHEN pmc.variance_status = 'Critical Variance' THEN 1 ELSE 0 END) as critical_variance
        FROM `tabProduction Material Consumption` pmc
        WHERE pmc.docstatus = 1 
            AND pmc.operator IS NOT NULL
            {conditions}
        GROUP BY pmc.operator
        ORDER BY avg_variance_pct ASC, avg_efficiency DESC
    """.format(conditions=conditions)
    
    data = frappe.db.sql(query, filters, as_dict=1)
    
    # Calculate performance score
    for row in data:
        # Performance score: 100 - (abs(avg_variance) * 5) + (avg_efficiency - 100)
        # Higher is better
        variance_penalty = abs(flt(row.avg_variance_pct)) * 5
        efficiency_bonus = flt(row.avg_efficiency) - 100
        row.performance_score = max(0, 100 - variance_penalty + efficiency_bonus)
    
    return data


def get_conditions(filters):
    """Build WHERE conditions from filters"""
    
    conditions = []
    
    # Specific consumption filter (highest priority)
    if filters.get("consumption_id"):
        conditions.append("pmc.name = %(consumption_id)s")
        # When specific consumption is selected, ignore date filters
        # to show complete data for that consumption
        return " AND " + " AND ".join(conditions) if conditions else ""
    
    # Date filters (only apply if no specific consumption selected)
    if filters.get("from_date"):
        conditions.append("pmc.posting_date >= %(from_date)s")
    
    if filters.get("to_date"):
        conditions.append("pmc.posting_date <= %(to_date)s")
    
    if filters.get("company"):
        conditions.append("pmc.company = %(company)s")
    
    if filters.get("production"):
        conditions.append("pmc.production = %(production)s")
    
    if filters.get("finished_item"):
        conditions.append("pmc.finished_item = %(finished_item)s")
    
    if filters.get("item_group"):
        conditions.append("pmci.item_group = %(item_group)s")
    
    if filters.get("variance_status"):
        conditions.append("pmc.variance_status = %(variance_status)s")
    
    if filters.get("operator"):
        conditions.append("pmc.operator = %(operator)s")
    
    if filters.get("shift"):
        conditions.append("pmc.shift = %(shift)s")
    
    if filters.get("warehouse"):
        conditions.append("pmci.warehouse = %(warehouse)s")
    
    # Variance threshold filter
    if filters.get("min_variance_percentage"):
        conditions.append("ABS(pmci.variance_percentage) >= %(min_variance_percentage)s")
    
    # Variance category filter
    if filters.get("variance_category"):
        conditions.append("pmci.variance_category = %(variance_category)s")
    
    # Variance type filter
    if filters.get("variance_type"):
        if filters.get("variance_type") == "Overuse":
            conditions.append("pmci.variance_qty > 0")
        elif filters.get("variance_type") == "Underuse":
            conditions.append("pmci.variance_qty < 0")
    
    return " AND " + " AND ".join(conditions) if conditions else ""


# ═══════════════════════════════════════════════════════════
# 📈 CHART GENERATION
# ═══════════════════════════════════════════════════════════

def get_chart_data(data, filters):
    """Generate chart data for visualization"""
    
    if not data:
        return None
    
    view_type = filters.get("view_type", "Detailed")
    
    if view_type == "Summary":
        return get_summary_chart(data)
    elif view_type == "Item Group Analysis":
        return get_item_group_chart(data)
    elif view_type == "Operator Performance":
        return get_operator_chart(data)
    else:
        return get_variance_trend_chart(data)


def get_variance_trend_chart(data):
    """Variance trend over time"""
    
    # Group by date
    date_variance = {}
    for row in data:
        date = str(row.get("posting_date", ""))
        if date not in date_variance:
            date_variance[date] = {"favorable": 0, "unfavorable": 0, "count": 0}
        
        variance = flt(row.get("variance_amount", 0))
        if variance < 0:
            date_variance[date]["favorable"] += abs(variance)
        else:
            date_variance[date]["unfavorable"] += variance
        date_variance[date]["count"] += 1
    
    # Sort by date
    sorted_dates = sorted(date_variance.keys())
    
    chart = {
        "data": {
            "labels": sorted_dates,
            "datasets": [
                {
                    "name": "Favorable Variance",
                    "values": [date_variance[d]["favorable"] for d in sorted_dates]
                },
                {
                    "name": "Unfavorable Variance",
                    "values": [date_variance[d]["unfavorable"] for d in sorted_dates]
                }
            ]
        },
        "type": "line",
        "colors": ["#10b981", "#ef4444"],
        "axisOptions": {
            "xIsSeries": 1
        }
    }
    
    return chart


def get_summary_chart(data):
    """Summary chart by variance status"""
    
    status_data = {}
    for row in data:
        status = row.get("variance_status", "Unknown")
        if status not in status_data:
            status_data[status] = {"count": 0, "variance": 0}
        
        status_data[status]["count"] += 1
        status_data[status]["variance"] += abs(flt(row.get("total_variance_cost", 0)))
    
    chart = {
        "data": {
            "labels": list(status_data.keys()),
            "datasets": [
                {
                    "name": "Count",
                    "values": [status_data[s]["count"] for s in status_data.keys()]
                },
                {
                    "name": "Total Variance",
                    "values": [status_data[s]["variance"] for s in status_data.keys()]
                }
            ]
        },
        "type": "bar",
        "colors": ["#3b82f6", "#f59e0b"]
    }
    
    return chart


def get_item_group_chart(data):
    """Item group variance chart"""
    
    # Top 10 item groups by variance
    top_groups = sorted(data, key=lambda x: abs(flt(x.get("total_variance", 0))), reverse=True)[:10]
    
    chart = {
        "data": {
            "labels": [row.get("item_group", "Unknown") for row in top_groups],
            "datasets": [
                {
                    "name": "Total Variance",
                    "values": [flt(row.get("total_variance", 0)) for row in top_groups]
                }
            ]
        },
        "type": "bar",
        "colors": ["#f59e0b"]
    }
    
    return chart


def get_operator_chart(data):
    """Operator performance chart"""
    
    chart = {
        "data": {
            "labels": [row.get("operator", "Unknown") for row in data],
            "datasets": [
                {
                    "name": "Performance Score",
                    "values": [flt(row.get("performance_score", 0)) for row in data]
                },
                {
                    "name": "Efficiency %",
                    "values": [flt(row.get("avg_efficiency", 0)) for row in data]
                }
            ]
        },
        "type": "bar",
        "colors": ["#10b981", "#3b82f6"]
    }
    
    return chart


# ═══════════════════════════════════════════════════════════
# 📊 REPORT SUMMARY
# ═══════════════════════════════════════════════════════════

def get_report_summary(data, filters):
    """Generate report summary statistics"""
    
    if not data:
        return []
    
    view_type = filters.get("view_type", "Detailed")
    
    if view_type == "Summary":
        return get_summary_statistics(data)
    elif view_type == "Item Group Analysis":
        return get_item_group_statistics(data)
    elif view_type == "Operator Performance":
        return get_operator_statistics(data)
    else:
        return get_detailed_statistics(data)


def get_detailed_statistics(data):
    """Statistics for detailed view"""
    
    total_records = len(data)
    
    # Calculate totals
    total_planned = sum(flt(row.get("planned_amount", 0)) for row in data)
    total_actual = sum(flt(row.get("actual_amount", 0)) for row in data)
    total_variance = total_actual - total_planned
    
    # Favorable vs Unfavorable
    favorable = sum(flt(row.get("variance_amount", 0)) for row in data if flt(row.get("variance_amount", 0)) < 0)
    unfavorable = sum(flt(row.get("variance_amount", 0)) for row in data if flt(row.get("variance_amount", 0)) > 0)
    
    # Count by category
    critical = len([r for r in data if r.get("variance_category") == "Critical"])
    major = len([r for r in data if r.get("variance_category") == "Major"])
    minor = len([r for r in data if r.get("variance_category") == "Minor"])
    within_tolerance = len([r for r in data if r.get("variance_category") == "Within Tolerance"])
    
    # Average variance percentage
    avg_variance_pct = sum(abs(flt(row.get("variance_percentage", 0))) for row in data) / total_records if total_records > 0 else 0
    
    summary = [
        {
            "value": total_records,
            "label": _("Total Records"),
            "datatype": "Int",
            "indicator": "blue"
        },
        {
            "value": total_planned,
            "label": _("Total Planned Cost"),
            "datatype": "Currency",
            "indicator": "grey"
        },
        {
            "value": total_actual,
            "label": _("Total Actual Cost"),
            "datatype": "Currency",
            "indicator": "grey"
        },
        {
            "value": total_variance,
            "label": _("Net Variance"),
            "datatype": "Currency",
            "indicator": "red" if total_variance > 0 else "green"
        },
        {
            "value": avg_variance_pct,
            "label": _("Avg Variance %"),
            "datatype": "Percent",
            "indicator": "orange" if avg_variance_pct > 5 else "green"
        },
        {
            "value": abs(favorable),
            "label": _("Favorable Variance"),
            "datatype": "Currency",
            "indicator": "green"
        },
        {
            "value": unfavorable,
            "label": _("Unfavorable Variance"),
            "datatype": "Currency",
            "indicator": "red"
        },
        {
            "value": critical,
            "label": _("Critical Items"),
            "datatype": "Int",
            "indicator": "red"
        },
        {
            "value": major,
            "label": _("Major Variance"),
            "datatype": "Int",
            "indicator": "orange"
        },
        {
            "value": within_tolerance,
            "label": _("Within Tolerance"),
            "datatype": "Int",
            "indicator": "green"
        }
    ]
    
    return summary


def get_summary_statistics(data):
    """Statistics for summary view"""
    
    total_records = len(data)
    
    # Calculate totals
    total_planned = sum(flt(row.get("total_planned_cost", 0)) for row in data)
    total_actual = sum(flt(row.get("total_actual_cost", 0)) for row in data)
    total_variance = sum(flt(row.get("total_variance_cost", 0)) for row in data)
    
    # Average metrics
    avg_variance_pct = sum(abs(flt(row.get("variance_percentage", 0))) for row in data) / total_records if total_records > 0 else 0
    avg_efficiency = sum(flt(row.get("efficiency_percentage", 0)) for row in data) / total_records if total_records > 0 else 100
    
    # Count by status
    within_tolerance = len([r for r in data if r.get("variance_status") == "Within Tolerance"])
    minor_variance = len([r for r in data if r.get("variance_status") == "Minor Variance"])
    major_variance = len([r for r in data if r.get("variance_status") == "Major Variance"])
    critical_variance = len([r for r in data if r.get("variance_status") == "Critical Variance"])
    
    # Total critical items
    total_critical_items = sum(flt(row.get("critical_items", 0)) for row in data)
    
    summary = [
        {
            "value": total_records,
            "label": _("Total Productions"),
            "datatype": "Int",
            "indicator": "blue"
        },
        {
            "value": total_planned,
            "label": _("Total Planned Cost"),
            "datatype": "Currency",
            "indicator": "grey"
        },
        {
            "value": total_actual,
            "label": _("Total Actual Cost"),
            "datatype": "Currency",
            "indicator": "grey"
        },
        {
            "value": total_variance,
            "label": _("Total Variance"),
            "datatype": "Currency",
            "indicator": "red" if total_variance > 0 else "green"
        },
        {
            "value": avg_variance_pct,
            "label": _("Avg Variance %"),
            "datatype": "Percent",
            "indicator": "orange" if avg_variance_pct > 5 else "green"
        },
        {
            "value": avg_efficiency,
            "label": _("Avg Efficiency %"),
            "datatype": "Percent",
            "indicator": "green" if avg_efficiency >= 95 else "orange"
        },
        {
            "value": within_tolerance,
            "label": _("Within Tolerance"),
            "datatype": "Int",
            "indicator": "green"
        },
        {
            "value": critical_variance,
            "label": _("Critical Variance"),
            "datatype": "Int",
            "indicator": "red"
        },
        {
            "value": total_critical_items,
            "label": _("Critical Items"),
            "datatype": "Int",
            "indicator": "red"
        }
    ]
    
    return summary


def get_item_group_statistics(data):
    """Statistics for item group view"""
    
    total_groups = len(data)
    total_items = sum(flt(row.get("total_items", 0)) for row in data)
    total_consumptions = sum(flt(row.get("total_consumptions", 0)) for row in data)
    total_variance = sum(flt(row.get("total_variance", 0)) for row in data)
    
    # Count critical/major groups
    critical_groups = len([r for r in data if flt(r.get("critical_count", 0)) > 0])
    major_groups = len([r for r in data if flt(r.get("major_count", 0)) > 0])
    
    summary = [
        {
            "value": total_groups,
            "label": _("Total Item Groups"),
            "datatype": "Int",
            "indicator": "blue"
        },
        {
            "value": total_items,
            "label": _("Unique Items"),
            "datatype": "Int",
            "indicator": "blue"
        },
        {
            "value": total_consumptions,
            "label": _("Total Consumptions"),
            "datatype": "Int",
            "indicator": "grey"
        },
        {
            "value": total_variance,
            "label": _("Total Variance"),
            "datatype": "Currency",
            "indicator": "red" if total_variance > 0 else "green"
        },
        {
            "value": critical_groups,
            "label": _("Groups with Critical Items"),
            "datatype": "Int",
            "indicator": "red"
        },
        {
            "value": major_groups,
            "label": _("Groups with Major Variance"),
            "datatype": "Int",
            "indicator": "orange"
        }
    ]
    
    return summary


def get_operator_statistics(data):
    """Statistics for operator view"""
    
    total_operators = len(data)
    total_productions = sum(flt(row.get("total_productions", 0)) for row in data)
    
    # Best/worst performers
    if data:
        best_operator = max(data, key=lambda x: flt(x.get("performance_score", 0)))
        worst_operator = min(data, key=lambda x: flt(x.get("performance_score", 0)))
        
        avg_performance = sum(flt(row.get("performance_score", 0)) for row in data) / total_operators
        avg_efficiency = sum(flt(row.get("avg_efficiency", 0)) for row in data) / total_operators
    else:
        avg_performance = 0
        avg_efficiency = 100
    
    # Count operators by performance
    high_performers = len([r for r in data if flt(r.get("performance_score", 0)) >= 90])
    low_performers = len([r for r in data if flt(r.get("performance_score", 0)) < 70])
    
    summary = [
        {
            "value": total_operators,
            "label": _("Total Operators"),
            "datatype": "Int",
            "indicator": "blue"
        },
        {
            "value": total_productions,
            "label": _("Total Productions"),
            "datatype": "Int",
            "indicator": "grey"
        },
        {
            "value": avg_performance,
            "label": _("Avg Performance Score"),
            "datatype": "Float",
            "indicator": "green" if avg_performance >= 80 else "orange"
        },
        {
            "value": avg_efficiency,
            "label": _("Avg Efficiency %"),
            "datatype": "Percent",
            "indicator": "green" if avg_efficiency >= 95 else "orange"
        },
        {
            "value": high_performers,
            "label": _("High Performers (90+)"),
            "datatype": "Int",
            "indicator": "green"
        },
        {
            "value": low_performers,
            "label": _("Low Performers (<70)"),
            "datatype": "Int",
            "indicator": "red"
        }
    ]
    
    return summary