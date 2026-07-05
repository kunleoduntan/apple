# =============================================================================
# FILE 1: standard_trial_balance.py
# Location: your_app/your_app/apple/report/standard_trial_balance/
# =============================================================================

# Copyright (c) 2025, Kunle and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.utils import flt, getdate


def execute(filters=None):
    """
    Standard Trial Balance Report
    Returns columns and data for trial balance as at a specific date
    """
    if not filters:
        filters = {}
    
    # Validate required filters
    if not filters.get("company"):
        frappe.throw(_("Company is required"))
    if not filters.get("as_at_date"):
        frappe.throw(_("As at Date is required"))
    
    columns = get_columns()
    data = get_data(filters)
    
    return columns, data


def get_columns():
    """Define report columns"""
    return [
        {
            "label": _("Code"),
            "fieldname": "account_number",
            "fieldtype": "Link",
            "options": "Account",
            "width": 100
        },
        {
            "label": _("Account Name"),
            "fieldname": "account_name",
            "fieldtype": "Data",
            "width": 300
        },
        {
            "label": _("Parent Account"),
            "fieldname": "parent_account",
            "fieldtype": "Link",
            "options": "Account",
            "width": 200
        },
        {
            "label": _("Balance"),
            "fieldname": "balance",
            "fieldtype": "Currency",
            "width": 150
        },
        {
            "label": _("Net Debit"),
            "fieldname": "net_debit",
            "fieldtype": "Currency",
            "width": 150
        },
        {
            "label": _("Net Credit"),
            "fieldname": "net_credit",
            "fieldtype": "Currency",
            "width": 150
        }
    ]


def get_data(filters):
    """Fetch trial balance data"""
    as_at_date = getdate(filters.get("as_at_date"))
    company = filters.get("company")
    
    # Main query to get account balances
    data = frappe.db.sql("""
        SELECT
            acc.account_number,
            acc.account_name,
            acc.parent_account,
            COALESCE(SUM(gle.debit), 0) AS debit,
            COALESCE(SUM(gle.credit), 0) AS credit,
            COALESCE(SUM(gle.debit) - SUM(gle.credit), 0) AS balance,
            CASE 
                WHEN COALESCE(SUM(gle.debit) - SUM(gle.credit), 0) > 0 
                THEN COALESCE(SUM(gle.debit) - SUM(gle.credit), 0)
                ELSE 0 
            END AS net_debit,
            CASE 
                WHEN COALESCE(SUM(gle.debit) - SUM(gle.credit), 0) < 0 
                THEN ABS(COALESCE(SUM(gle.debit) - SUM(gle.credit), 0))
                ELSE 0 
            END AS net_credit
        FROM `tabAccount` acc
        LEFT JOIN `tabGL Entry` gle 
            ON gle.account = acc.name 
            AND gle.posting_date <= %(as_at_date)s
            AND gle.company = %(company)s
            AND gle.docstatus = 1
        WHERE acc.company = %(company)s
            AND acc.is_group = 0
        GROUP BY acc.name
        HAVING ABS(balance) > 0.01
        ORDER BY acc.account_number, acc.name
    """, {
        "as_at_date": as_at_date,
        "company": company
    }, as_dict=1)
    
    # Calculate totals
    total_balance = 0
    total_net_debit = 0
    total_net_credit = 0
    
    for row in data:
        total_balance += flt(row.get("balance", 0))
        total_net_debit += flt(row.get("net_debit", 0))
        total_net_credit += flt(row.get("net_credit", 0))
    
    # Append total row
    if data:
        data.append({
            "account_number": "",
            "account_name": "<b>Total</b>",
            "parent_account": "",
            "balance": total_balance,
            "net_debit": total_net_debit,
            "net_credit": total_net_credit,
            "is_total_row": 1
        })
    
    return data


def get_report_summary(data, filters):
    """Generate report summary cards"""
    if not data:
        return []
    
    total_net_debit = 0
    total_net_credit = 0
    account_count = 0
    
    for row in data:
        if row.get("is_total_row"):
            continue
        account_count += 1
        total_net_debit += flt(row.get("net_debit", 0))
        total_net_credit += flt(row.get("net_credit", 0))
    
    balance_difference = abs(total_net_debit - total_net_credit)
    is_balanced = balance_difference < 0.01
    
    return [
        {
            "value": total_net_debit,
            "label": _("Total Debit"),
            "datatype": "Currency",
            "indicator": "blue"
        },
        {
            "value": total_net_credit,
            "label": _("Total Credit"),
            "datatype": "Currency",
            "indicator": "orange"
        },
        {
            "value": balance_difference,
            "label": _("Difference"),
            "datatype": "Currency",
            "indicator": "green" if is_balanced else "red"
        },
        {
            "value": account_count,
            "label": _("Active Accounts"),
            "datatype": "Int",
            "indicator": "blue"
        }
    ]


