# ════════════════════════════════════════════════════════════
# 📊 VARIANCE DASHBOARD - DUAL MODE (Production + Historical)
# File: apple/apple/page/variance_dashboard/variance_dashboard.py
# ════════════════════════════════════════════════════════════

import frappe
from frappe import _
from frappe.utils import flt, getdate, add_days

# ──────────────────────────────────────────────────────────────
# 🎯 HELPER: BUILD QUERY CONDITIONS
# ──────────────────────────────────────────────────────────────

def build_conditions(production=None, from_date=None, to_date=None):
    """
    Build SQL conditions based on mode:
    - Single Production Mode: Filter by production
    - Historical Mode: Filter by date range
    """
    conditions = []
    params = {}
    
    if production:
        # SINGLE PRODUCTION MODE
        conditions.append("pmc.production = %(production)s")
        params['production'] = production
    else:
        # HISTORICAL MODE
        if not from_date:
            from_date = add_days(getdate(), -30)
        if not to_date:
            to_date = getdate()
        
        conditions.append("pmc.posting_date BETWEEN %(from_date)s AND %(to_date)s")
        params['from_date'] = from_date
        params['to_date'] = to_date
    
    where_clause = " AND ".join(conditions) if conditions else "1=1"
    
    return where_clause, params


# ──────────────────────────────────────────────────────────────
# 📊 API METHODS FOR DASHBOARD
# ──────────────────────────────────────────────────────────────

@frappe.whitelist()
def get_variance_kpis(production=None, from_date=None, to_date=None):
    """Get key performance indicators for variance"""
    
    where_clause, params = build_conditions(production, from_date, to_date)
    
    # Main KPI query
    kpi_query = """
        SELECT 
            COUNT(*) as total_productions,
            SUM(pmc.produced_qty) as total_units_produced,
            SUM(pmc.total_planned_cost) as total_planned_cost,
            SUM(pmc.total_actual_cost) as total_actual_cost,
            SUM(pmc.total_variance_cost) as total_variance_cost,
            AVG(pmc.variance_percentage) as avg_variance_pct,
            
            SUM(CASE WHEN pmc.variance_status = 'Within Tolerance' THEN 1 ELSE 0 END) as within_tolerance,
            SUM(CASE WHEN pmc.variance_status = 'Minor Variance' THEN 1 ELSE 0 END) as minor_variance,
            SUM(CASE WHEN pmc.variance_status = 'Major Variance' THEN 1 ELSE 0 END) as major_variance,
            SUM(CASE WHEN pmc.variance_status = 'Critical Variance' THEN 1 ELSE 0 END) as critical_variance,
            
            SUM(CASE WHEN pmc.total_variance_cost > 0 THEN pmc.total_variance_cost ELSE 0 END) as unfavorable_variance,
            SUM(CASE WHEN pmc.total_variance_cost < 0 THEN ABS(pmc.total_variance_cost) ELSE 0 END) as favorable_variance
            
        FROM `tabProduction Material Consumption` pmc
        WHERE pmc.docstatus = 1
            AND {where_clause}
    """.format(where_clause=where_clause)
    
    kpis = frappe.db.sql(kpi_query, params, as_dict=True)[0]
    
    # Calculate quality rate
    total = kpis.get('total_productions', 0)
    if total > 0:
        kpis['quality_rate'] = (kpis.get('within_tolerance', 0) / total) * 100
    else:
        kpis['quality_rate'] = 0
    
    # Calculate cost impact
    if kpis.get('total_actual_cost', 0) > 0:
        kpis['variance_pct_of_cost'] = (kpis.get('total_variance_cost', 0) / kpis['total_actual_cost']) * 100
    else:
        kpis['variance_pct_of_cost'] = 0
    
    # Add mode indicator
    kpis['mode'] = 'production' if production else 'historical'
    kpis['production'] = production
    
    return kpis


@frappe.whitelist()
def get_variance_trend(production=None, months=6, from_date=None, to_date=None):
    """
    Get variance trend
    - Production Mode: Shows consumption records for this production over time
    - Historical Mode: Shows monthly aggregated trend
    """
    
    if production:
        # PRODUCTION MODE: Show individual consumption records
        query = """
            SELECT 
                pmc.posting_date as date,
                DATE_FORMAT(pmc.posting_date, '%%b %%d, %%Y') as date_label,
                pmc.name as consumption_id,
                1 as production_count,
                pmc.total_variance_cost as total_variance,
                pmc.variance_percentage as avg_variance_pct,
                pmc.total_actual_cost as total_cost,
                
                CASE WHEN pmc.variance_status = 'Within Tolerance' THEN 1 ELSE 0 END as within_tolerance,
                CASE WHEN pmc.variance_status IN ('Major Variance', 'Critical Variance') THEN 1 ELSE 0 END as problematic
                
            FROM `tabProduction Material Consumption` pmc
            WHERE pmc.docstatus = 1
                AND pmc.production = %(production)s
            ORDER BY pmc.posting_date
        """
        
        results = frappe.db.sql(query, {'production': production}, as_dict=True)
        
    else:
        # HISTORICAL MODE: Show monthly trend
        if not from_date:
            from_date = add_days(getdate(), -30 * int(months))
        
        query = """
            SELECT 
                DATE_FORMAT(pmc.posting_date, '%%Y-%%m') as month,
                DATE_FORMAT(pmc.posting_date, '%%b %%Y') as month_label,
                COUNT(*) as production_count,
                SUM(pmc.total_variance_cost) as total_variance,
                AVG(pmc.variance_percentage) as avg_variance_pct,
                SUM(pmc.total_actual_cost) as total_cost,
                
                SUM(CASE WHEN pmc.variance_status = 'Within Tolerance' THEN 1 ELSE 0 END) as within_tolerance,
                SUM(CASE WHEN pmc.variance_status IN ('Major Variance', 'Critical Variance') THEN 1 ELSE 0 END) as problematic
                
            FROM `tabProduction Material Consumption` pmc
            WHERE pmc.docstatus = 1
                AND pmc.posting_date >= %(from_date)s
            GROUP BY DATE_FORMAT(pmc.posting_date, '%%Y-%%m')
            ORDER BY month
        """
        
        results = frappe.db.sql(query, {'from_date': from_date}, as_dict=True)
    
    return results


@frappe.whitelist()
def get_top_variance_items(production=None, limit=10, from_date=None, to_date=None):
    """Get items with highest variance"""
    
    where_clause, params = build_conditions(production, from_date, to_date)
    params['limit'] = int(limit)
    
    query = """
        SELECT 
            pmci.item_code,
            pmci.item_name,
            i.item_group,
            COUNT(*) as times_used,
            SUM(pmci.variance_amount) as total_variance_cost,
            AVG(pmci.variance_percentage) as avg_variance_pct,
            
            SUM(CASE WHEN pmci.variance_qty > 0 THEN pmci.variance_amount ELSE 0 END) as unfavorable_cost,
            SUM(CASE WHEN pmci.variance_qty < 0 THEN ABS(pmci.variance_amount) ELSE 0 END) as favorable_cost
            
        FROM `tabProduction Material Consumption Item` pmci
        INNER JOIN `tabProduction Material Consumption` pmc ON pmci.parent = pmc.name
        LEFT JOIN `tabItem` i ON pmci.item_code = i.name
        WHERE pmc.docstatus = 1
            AND {where_clause}
            AND ABS(pmci.variance_qty) > 0.001
        GROUP BY pmci.item_code, pmci.item_name, i.item_group
        ORDER BY ABS(SUM(pmci.variance_amount)) DESC
        LIMIT %(limit)s
    """.format(where_clause=where_clause)
    
    results = frappe.db.sql(query, params, as_dict=True)
    
    return results


@frappe.whitelist()
def get_operator_performance(production=None, from_date=None, to_date=None):
    """
    Get operator performance metrics
    - Production Mode: Shows operators who worked on this production
    - Historical Mode: Shows top operators in date range
    """
    
    where_clause, params = build_conditions(production, from_date, to_date)
    
    query = """
        SELECT 
            pmc.operator,
            u.full_name as operator_name,
            COUNT(*) as production_count,
            SUM(pmc.produced_qty) as total_produced,
            AVG(pmc.variance_percentage) as avg_variance_pct,
            SUM(pmc.total_variance_cost) as total_variance_cost,
            
            SUM(CASE WHEN pmc.variance_status = 'Within Tolerance' THEN 1 ELSE 0 END) as perfect_count,
            SUM(CASE WHEN pmc.variance_status IN ('Major Variance', 'Critical Variance') THEN 1 ELSE 0 END) as problem_count,
            
            ROUND(
                (SUM(CASE WHEN pmc.variance_status = 'Within Tolerance' THEN 1 ELSE 0 END) / COUNT(*) * 100), 
                2
            ) as efficiency_score
            
        FROM `tabProduction Material Consumption` pmc
        LEFT JOIN `tabUser` u ON pmc.operator = u.name
        WHERE pmc.docstatus = 1
            AND {where_clause}
            AND pmc.operator IS NOT NULL
        GROUP BY pmc.operator, u.full_name
        ORDER BY efficiency_score DESC
    """.format(where_clause=where_clause)
    
    results = frappe.db.sql(query, params, as_dict=True)
    
    return results


@frappe.whitelist()
def get_finished_product_analysis(production=None, from_date=None, to_date=None):
    """
    Analyze variance by finished product
    - Production Mode: Shows details of this specific product
    - Historical Mode: Shows all products in date range
    """
    
    where_clause, params = build_conditions(production, from_date, to_date)
    
    query = """
        SELECT 
            pmc.finished_item,
            fi.item_name,
            COUNT(DISTINCT pmc.production) as production_count,
            SUM(pmc.produced_qty) as total_produced,
            SUM(pmc.total_variance_cost) as total_variance,
            AVG(pmc.variance_percentage) as avg_variance_pct,
            
            SUM(CASE WHEN pmc.variance_status = 'Within Tolerance' THEN 1 ELSE 0 END) as within_tolerance,
            SUM(CASE WHEN pmc.variance_status = 'Critical Variance' THEN 1 ELSE 0 END) as critical_count,
            
            ROUND(
                (SUM(CASE WHEN pmc.variance_status = 'Within Tolerance' THEN 1 ELSE 0 END) / COUNT(*) * 100),
                2
            ) as quality_rate
            
        FROM `tabProduction Material Consumption` pmc
        LEFT JOIN `tabItem` fi ON pmc.finished_item = fi.name
        WHERE pmc.docstatus = 1
            AND {where_clause}
        GROUP BY pmc.finished_item, fi.item_name
        ORDER BY ABS(SUM(pmc.total_variance_cost)) DESC
        LIMIT 20
    """.format(where_clause=where_clause)
    
    results = frappe.db.sql(query, params, as_dict=True)
    
    return results


@frappe.whitelist()
def get_critical_alerts(production=None, days=7, from_date=None, to_date=None):
    """
    Get critical variances requiring attention
    - Production Mode: Shows critical issues for this production
    - Historical Mode: Shows recent critical issues
    """
    
    if production:
        where_clause = "pmc.production = %(production)s"
        params = {'production': production}
    else:
        if not from_date:
            from_date = add_days(getdate(), -int(days))
        where_clause = "pmc.posting_date >= %(from_date)s"
        params = {'from_date': from_date}
    
    query = """
        SELECT 
            pmc.name,
            pmc.posting_date,
            pmc.production,
            pmc.finished_item,
            pmc.total_variance_cost,
            pmc.variance_percentage,
            pmc.variance_status,
            pmc.operator,
            pmc.variance_reason,
            pmc.adjustment_posted
            
        FROM `tabProduction Material Consumption` pmc
        WHERE pmc.docstatus = 1
            AND pmc.variance_status IN ('Major Variance', 'Critical Variance')
            AND {where_clause}
        ORDER BY ABS(pmc.variance_percentage) DESC
        LIMIT 20
    """.format(where_clause=where_clause)
    
    results = frappe.db.sql(query, params, as_dict=True)
    
    return results


@frappe.whitelist()
def get_production_info(production):
    """Get detailed production information for header display"""
    
    if not production:
        return None
    
    prod = frappe.get_doc("Production", production)
    
    return {
        'production': prod.name,
        'finished_item': prod.finished_item,
        'finished_item_name': frappe.db.get_value("Item", prod.finished_item, "item_name"),
        'planned_qty': prod.planned_qty,
        'produced_qty': prod.produced_qty,
        'status': prod.status,
        'posting_date': prod.posting_date,
        'bom': prod.bom,
        'work_order_count': frappe.db.count("Work Order", {"production": production}),
        'consumption_count': frappe.db.count("Production Material Consumption", {"production": production, "docstatus": 1})
    }


# ──────────────────────────────────────────────────────────────
# 📊 MAIN DASHBOARD HANDLER
# ──────────────────────────────────────────────────────────────

@frappe.whitelist()
def get_dashboard_data(production=None, filters=None):
    """
    Main method to get all dashboard data in one call
    
    Mode Logic:
    - If production provided: Single Production Analysis
    - If no production: Historical Analysis (uses date filters)
    """
    
    import json
    if isinstance(filters, str):
        filters = json.loads(filters)
    
    filters = filters or {}
    from_date = filters.get('from_date') or add_days(getdate(), -30)
    to_date = filters.get('to_date') or getdate()
    
    # Determine mode
    mode = 'production' if production else 'historical'
    
    # Get all data
    kpis = get_variance_kpis(production, from_date, to_date)
    trend = get_variance_trend(production, 6, from_date, to_date)
    top_items = get_top_variance_items(production, 10, from_date, to_date)
    operator_performance = get_operator_performance(production, from_date, to_date)
    product_analysis = get_finished_product_analysis(production, from_date, to_date)
    critical_alerts = get_critical_alerts(production, 7, from_date, to_date)
    
    # Get production info if in production mode
    production_info = get_production_info(production) if production else None
    
    return {
        'mode': mode,
        'production': production,
        'production_info': production_info,
        'kpis': kpis,
        'trend': trend,
        'top_items': top_items,
        'operator_performance': operator_performance,
        'product_analysis': product_analysis,
        'critical_alerts': critical_alerts,
        'filters': {
            'from_date': from_date,
            'to_date': to_date
        }
    }


print("✅ Variance Dashboard - Dual Mode (Production + Historical) Loaded!")