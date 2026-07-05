# Copyright (c) 2026, Value Impacts Consulting and contributors
# For license information, please see license.txt

# apple/report/production_efficiency_analysis/production_efficiency_analysis.py

import frappe
from frappe import _
from frappe.utils import flt


def execute(filters=None):
    columns = get_columns()
    data    = get_data(filters)
    chart   = get_chart(data)
    summary = get_summary(data)
    return columns, data, None, chart, summary


def get_columns():
    return [
        {
            "fieldname":  "name",
            "label":      _("Production Order"),
            "fieldtype":  "Link",
            "options":    "Production Order",
            "width":      160,
        },
        {
            "fieldname": "posting_date",
            "label":     _("Date"),
            "fieldtype": "Date",
            "width":     100,
        },
        {
            "fieldname": "finished_item",
            "label":     _("Finished Item"),
            "fieldtype": "Link",
            "options":   "Item",
            "width":     160,
        },
        {
            "fieldname": "status",
            "label":     _("Status"),
            "fieldtype": "Data",
            "width":     110,
        },
        {
            "fieldname": "required_qty",
            "label":     _("Planned Qty"),
            "fieldtype": "Float",
            "width":     110,
        },
        {
            "fieldname": "actual_output_qty",
            "label":     _("Actual Output"),
            "fieldtype": "Float",
            "width":     110,
        },
        {
            "fieldname": "yield_percent",
            "label":     _("Yield %"),
            "fieldtype": "Percent",
            "width":     90,
        },
        {
            "fieldname": "expected_rm_cost",
            "label":     _("Expected RM Cost"),
            "fieldtype": "Currency",
            "width":     150,
        },
        {
            "fieldname": "actual_rm_cost",
            "label":     _("Actual RM Cost"),
            "fieldtype": "Currency",
            "width":     150,
        },
        {
            "fieldname": "rm_cost_variance",
            "label":     _("RM Variance"),
            "fieldtype": "Currency",
            "width":     130,
        },
        {
            "fieldname": "total_attributable_cost",
            "label":     _("Attributable Cost"),
            "fieldtype": "Currency",
            "width":     150,
        },
        {
            "fieldname": "total_production_cost",
            "label":     _("Total Production Cost"),
            "fieldtype": "Currency",
            "width":     170,
        },
        {
            "fieldname": "cost_per_unit",
            "label":     _("Cost Per Unit"),
            "fieldtype": "Currency",
            "width":     130,
        },
        {
            "fieldname": "yield_variance",
            "label":     _("Yield Variance (Qty)"),
            "fieldtype": "Float",
            "width":     150,
        },
    ]


def get_data(filters):
    conditions, values = build_conditions(filters)

    records = frappe.db.sql(
        f"""
        SELECT
            name,
            posting_date,
            finished_item,
            status,
            required_qty,
            actual_output_qty,
            yield_percent,
            yield_variance,
            expected_rm_cost,
            actual_rm_cost,
            rm_cost_variance,
            total_attributable_cost,
            total_production_cost,
            cost_per_unit
        FROM `tabProduction Order`
        WHERE docstatus != 2
        {conditions}
        ORDER BY posting_date DESC, name DESC
        """,
        values,
        as_dict=True,
    )

    data = []
    for r in records:
        row = r.copy()

        # Colour-code the RM variance for the report viewer
        rm_var = flt(row.get("rm_cost_variance"))
        if rm_var > 0:
            row["rm_cost_variance_indicator"] = "red"   # over-spend
        elif rm_var < 0:
            row["rm_cost_variance_indicator"] = "green" # under-spend
        else:
            row["rm_cost_variance_indicator"] = "grey"

        data.append(row)

    return data


def build_conditions(filters):
    conditions = ""
    values     = {}

    if not filters:
        return conditions, values

    if filters.get("company"):
        conditions      = conditions + " AND company = %(company)s"
        values["company"] = filters["company"]

    if filters.get("finished_item"):
        conditions            = conditions + " AND finished_item = %(finished_item)s"
        values["finished_item"] = filters["finished_item"]

    if filters.get("status"):
        conditions        = conditions + " AND status = %(status)s"
        values["status"]  = filters["status"]

    if filters.get("from_date"):
        conditions           = conditions + " AND posting_date >= %(from_date)s"
        values["from_date"]  = filters["from_date"]

    if filters.get("to_date"):
        conditions         = conditions + " AND posting_date <= %(to_date)s"
        values["to_date"]  = filters["to_date"]

    return conditions, values


def get_chart(data):
    if not data:
        return None

    labels  = [r["name"] for r in data[:20]]
    exp_rm  = [flt(r["expected_rm_cost"]) for r in data[:20]]
    act_rm  = [flt(r["actual_rm_cost"])   for r in data[:20]]
    attr    = [flt(r["total_attributable_cost"]) for r in data[:20]]

    return {
        "data": {
            "labels":   labels,
            "datasets": [
                {"name": _("Expected RM Cost"),   "values": exp_rm},
                {"name": _("Actual RM Cost"),      "values": act_rm},
                {"name": _("Attributable Cost"),   "values": attr},
            ],
        },
        "type":  "bar",
        "title": _("Production Cost Comparison"),
    }


def get_summary(data):
    if not data:
        return []

    total_planned  = sum(flt(r["required_qty"])         for r in data)
    total_actual   = sum(flt(r["actual_output_qty"])     for r in data)
    total_rm_var   = sum(flt(r["rm_cost_variance"])      for r in data)
    total_cost     = sum(flt(r["total_production_cost"]) for r in data)
    avg_yield      = (total_actual / total_planned * 100) if total_planned else 0.0

    return [
        {"label": _("Total Orders"),          "value": len(data),          "indicator": "blue"},
        {"label": _("Total Planned Output"),  "value": total_planned,      "indicator": "grey"},
        {"label": _("Total Actual Output"),   "value": total_actual,       "indicator": "blue"},
        {"label": _("Average Yield %"),       "value": f"{avg_yield:.1f}%","indicator": "green" if avg_yield >= 95 else "orange"},
        {"label": _("Total RM Variance"),     "value": total_rm_var,       "indicator": "red" if total_rm_var > 0 else "green"},
        {"label": _("Total Production Cost"), "value": total_cost,         "indicator": "blue"},
    ]
