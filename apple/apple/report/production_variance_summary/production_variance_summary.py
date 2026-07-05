# ════════════════════════════════════════════════════════════
# 📊 PRODUCTION VARIANCE SUMMARY REPORT - PYTHON BACKEND
# File: apple/apple/report/production_variance_summary/production_variance_summary.py
# ════════════════════════════════════════════════════════════

import frappe
from frappe import _
from frappe.utils import flt, getdate

def execute(filters=None):
    """
    Main report execution function
    Returns columns and data
    """
    columns = get_columns(filters)
    data = get_data(filters)
    
    return columns, data


def get_columns(filters):
    """Define report columns"""
    
    show_items = filters.get('show_items', 0)
    
    columns = [
        {
            "fieldname": "posting_date",
            "label": _("Date"),
            "fieldtype": "Date",
            "width": 100
        },
        {
            "fieldname": "name",
            "label": _("Consumption ID"),
            "fieldtype": "Link",
            "options": "Production Material Consumption",
            "width": 160
        },
        {
            "fieldname": "production",
            "label": _("Production Order"),
            "fieldtype": "Link",
            "options": "Production",
            "width": 140
        },
        {
            "fieldname": "finished_item",
            "label": _("Finished Item"),
            "fieldtype": "Link",
            "options": "Item",
            "width": 150
        },
        {
            "fieldname": "produced_qty",
            "label": _("Produced Qty"),
            "fieldtype": "Float",
            "width": 100,
            "precision": 2
        },
        {
            "fieldname": "total_planned_cost",
            "label": _("Planned Cost"),
            "fieldtype": "Currency",
            "width": 120
        },
        {
            "fieldname": "total_actual_cost",
            "label": _("Actual Cost"),
            "fieldtype": "Currency",
            "width": 120
        },
        {
            "fieldname": "total_variance_cost",
            "label": _("Variance Cost"),
            "fieldtype": "Currency",
            "width": 120
        },
        {
            "fieldname": "variance_percentage",
            "label": _("Variance %"),
            "fieldtype": "Percent",
            "width": 100,
            "precision": 2
        },
        {
            "fieldname": "variance_status",
            "label": _("Status"),
            "fieldtype": "Data",
            "width": 150
        },
        {
            "fieldname": "operator",
            "label": _("Operator"),
            "fieldtype": "Link",
            "options": "User",
            "width": 120
        },
        {
            "fieldname": "adjustment_posted",
            "label": _("Adjusted"),
            "fieldtype": "Check",
            "width": 80
        },
        {
            "fieldname": "variance_reason",
            "label": _("Reason"),
            "fieldtype": "Small Text",
            "width": 200
        }
    ]
    
    # Add item-level columns if requested
    if show_items:
        columns.extend([
            {
                "fieldname": "item_code",
                "label": _("Material"),
                "fieldtype": "Link",
                "options": "Item",
                "width": 120
            },
            {
                "fieldname": "item_name",
                "label": _("Material Name"),
                "fieldtype": "Data",
                "width": 150
            },
            {
                "fieldname": "planned_qty",
                "label": _("Planned Qty"),
                "fieldtype": "Float",
                "width": 100,
                "precision": 3
            },
            {
                "fieldname": "actual_qty",
                "label": _("Actual Qty"),
                "fieldtype": "Float",
                "width": 100,
                "precision": 3
            },
            {
                "fieldname": "variance_qty",
                "label": _("Variance Qty"),
                "fieldtype": "Float",
                "width": 100,
                "precision": 3
            },
            {
                "fieldname": "variance_amount",
                "label": _("Item Variance"),
                "fieldtype": "Currency",
                "width": 120
            },
            {
                "fieldname": "variance_pct",
                "label": _("Item Variance %"),
                "fieldtype": "Percent",
                "width": 100,
                "precision": 2
            }
        ])
    
    return columns


def get_data(filters):
    """Fetch report data based on filters"""
    
    # Build conditions
    conditions = get_conditions(filters)
    
    show_items = filters.get('show_items', 0)
    
    if show_items:
        # Return item-level data
        return get_item_level_data(conditions, filters)
    else:
        # Return summary-level data
        return get_summary_level_data(conditions, filters)


def get_summary_level_data(conditions, filters):
    """Get consumption-level summary data"""
    
    query = """
        SELECT 
            pmc.posting_date,
            pmc.name,
            pmc.production,
            pmc.finished_item,
            pmc.produced_qty,
            pmc.total_planned_cost,
            pmc.total_actual_cost,
            pmc.total_variance_cost,
            pmc.variance_percentage,
            pmc.variance_status,
            pmc.operator,
            pmc.adjustment_posted,
            pmc.variance_reason
            
        FROM `tabProduction Material Consumption` pmc
        WHERE pmc.docstatus = 1
            {conditions}
        ORDER BY pmc.posting_date DESC, ABS(pmc.variance_percentage) DESC
    """.format(conditions=conditions)
    
    data = frappe.db.sql(query, filters, as_dict=1)
    
    return data


def get_item_level_data(conditions, filters):
    """Get item-level detailed data"""
    
    query = """
        SELECT 
            pmc.posting_date,
            pmc.name,
            pmc.production,
            pmc.finished_item,
            pmc.produced_qty,
            pmc.total_planned_cost,
            pmc.total_actual_cost,
            pmc.total_variance_cost,
            pmc.variance_percentage,
            pmc.variance_status,
            pmc.operator,
            pmc.adjustment_posted,
            pmc.variance_reason,
            
            -- Item details
            pmci.item_code,
            pmci.item_name,
            pmci.planned_qty,
            pmci.actual_qty,
            pmci.variance_qty,
            pmci.variance_amount,
            pmci.variance_percentage as variance_pct
            
        FROM `tabProduction Material Consumption` pmc
        INNER JOIN `tabProduction Material Consumption Item` pmci 
            ON pmci.parent = pmc.name
        WHERE pmc.docstatus = 1
            {conditions}
        ORDER BY pmc.posting_date DESC, ABS(pmci.variance_percentage) DESC
    """.format(conditions=conditions)
    
    data = frappe.db.sql(query, filters, as_dict=1)
    
    return data


def get_conditions(filters):
    """Build SQL conditions from filters"""
    
    conditions = []
    
    # Date range - required
    if filters.get('from_date'):
        conditions.append("pmc.posting_date >= %(from_date)s")
    
    if filters.get('to_date'):
        conditions.append("pmc.posting_date <= %(to_date)s")
    
    # Finished item filter
    if filters.get('finished_item'):
        conditions.append("pmc.finished_item = %(finished_item)s")
    
    # Production order filter
    if filters.get('production'):
        conditions.append("pmc.production = %(production)s")
    
    # Operator filter
    if filters.get('operator'):
        conditions.append("pmc.operator = %(operator)s")
    
    # Variance status filter
    if filters.get('variance_status'):
        conditions.append("pmc.variance_status = %(variance_status)s")
    
    # Minimum variance percentage filter
    if filters.get('min_variance_pct'):
        conditions.append("ABS(pmc.variance_percentage) >= %(min_variance_pct)s")
    
    # Combine conditions
    if conditions:
        return "AND " + " AND ".join(conditions)
    
    return ""


# ════════════════════════════════════════════════════════════
# 📊 ADDITIONAL REPORT FUNCTIONS
# ════════════════════════════════════════════════════════════

@frappe.whitelist()
def get_variance_summary_stats(filters):
    """
    Get summary statistics for the report
    Used by frontend to display summary card
    """
    import json
    if isinstance(filters, str):
        filters = json.loads(filters)
    
    conditions = get_conditions(filters)
    
    query = """
        SELECT 
            COUNT(*) as total_records,
            SUM(total_planned_cost) as total_planned,
            SUM(total_actual_cost) as total_actual,
            SUM(total_variance_cost) as total_variance,
            AVG(variance_percentage) as avg_variance_pct,
            
            SUM(CASE WHEN variance_status = 'Within Tolerance' THEN 1 ELSE 0 END) as within_tolerance,
            SUM(CASE WHEN variance_status = 'Minor Variance' THEN 1 ELSE 0 END) as minor_variance,
            SUM(CASE WHEN variance_status = 'Major Variance' THEN 1 ELSE 0 END) as major_variance,
            SUM(CASE WHEN variance_status = 'Critical Variance' THEN 1 ELSE 0 END) as critical_variance,
            
            SUM(CASE WHEN total_variance_cost > 0 THEN 1 ELSE 0 END) as unfavorable_count,
            SUM(CASE WHEN total_variance_cost < 0 THEN 1 ELSE 0 END) as favorable_count
            
        FROM `tabProduction Material Consumption` pmc
        WHERE pmc.docstatus = 1
            {conditions}
    """.format(conditions=conditions)
    
    result = frappe.db.sql(query, filters, as_dict=1)
    
    if result:
        stats = result[0]
        
        # Calculate quality rate
        if stats['total_records'] > 0:
            stats['quality_rate'] = (stats['within_tolerance'] / stats['total_records']) * 100
        else:
            stats['quality_rate'] = 0
        
        return stats
    
    return {}


@frappe.whitelist()
def export_variance_summary_excel(filters):
    """
    Export report to Excel with enhanced formatting
    """
    import json
    from frappe.utils.xlsxwriter import make_xlsx
    
    if isinstance(filters, str):
        filters = json.loads(filters)
    
    # Get data
    columns, data = execute(filters)
    
    # Prepare data for Excel
    xlsx_data = []
    
    # Add header row
    header = [col.get('label') for col in columns]
    xlsx_data.append(header)
    
    # Add data rows
    for row in data:
        excel_row = []
        for col in columns:
            fieldname = col.get('fieldname')
            value = row.get(fieldname)
            
            # Format based on fieldtype
            if col.get('fieldtype') == 'Currency':
                value = flt(value)
            elif col.get('fieldtype') == 'Percent':
                value = flt(value)
            elif col.get('fieldtype') == 'Float':
                value = flt(value)
            
            excel_row.append(value)
        
        xlsx_data.append(excel_row)
    
    # Create Excel file
    xlsx_file = make_xlsx(xlsx_data, "Production Variance Summary")
    
    return xlsx_file


# ════════════════════════════════════════════════════════════
# 📈 ANALYTICS FUNCTIONS
# ════════════════════════════════════════════════════════════

@frappe.whitelist()
def get_variance_by_product(filters):
    """Get variance grouped by finished product"""
    import json
    if isinstance(filters, str):
        filters = json.loads(filters)
    
    conditions = get_conditions(filters)
    
    query = """
        SELECT 
            pmc.finished_item,
            i.item_name,
            COUNT(*) as production_count,
            SUM(pmc.produced_qty) as total_produced,
            SUM(pmc.total_variance_cost) as total_variance,
            AVG(pmc.variance_percentage) as avg_variance_pct,
            
            SUM(CASE WHEN pmc.variance_status = 'Within Tolerance' THEN 1 ELSE 0 END) as within_tolerance,
            SUM(CASE WHEN pmc.variance_status IN ('Major Variance', 'Critical Variance') THEN 1 ELSE 0 END) as problem_count
            
        FROM `tabProduction Material Consumption` pmc
        LEFT JOIN `tabItem` i ON pmc.finished_item = i.name
        WHERE pmc.docstatus = 1
            {conditions}
        GROUP BY pmc.finished_item, i.item_name
        ORDER BY ABS(SUM(pmc.total_variance_cost)) DESC
        LIMIT 20
    """.format(conditions=conditions)
    
    return frappe.db.sql(query, filters, as_dict=1)


@frappe.whitelist()
def get_variance_by_operator(filters):
    """Get variance grouped by operator"""
    import json
    if isinstance(filters, str):
        filters = json.loads(filters)
    
    conditions = get_conditions(filters)
    
    query = """
        SELECT 
            pmc.operator,
            u.full_name as operator_name,
            COUNT(*) as production_count,
            AVG(pmc.variance_percentage) as avg_variance_pct,
            SUM(pmc.total_variance_cost) as total_variance,
            
            SUM(CASE WHEN pmc.variance_status = 'Within Tolerance' THEN 1 ELSE 0 END) as perfect_count,
            
            ROUND(
                (SUM(CASE WHEN pmc.variance_status = 'Within Tolerance' THEN 1 ELSE 0 END) / COUNT(*) * 100),
                2
            ) as efficiency_score
            
        FROM `tabProduction Material Consumption` pmc
        LEFT JOIN `tabUser` u ON pmc.operator = u.name
        WHERE pmc.docstatus = 1
            {conditions}
            AND pmc.operator IS NOT NULL
        GROUP BY pmc.operator, u.full_name
        HAVING COUNT(*) >= 3
        ORDER BY efficiency_score DESC
    """.format(conditions=conditions)
    
    return frappe.db.sql(query, filters, as_dict=1)


print("✅ Production Variance Summary Report - Python Backend Loaded!")