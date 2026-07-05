# -*- coding: utf-8 -*-
import frappe
from frappe.utils import flt, now

def update_selling_rates():
    """Update selling rates based on cost + margin"""
    items = frappe.db.sql("""
        SELECT 
            name,
            item_code,
            sales_margin,
            last_purchase_rate,
            valuation_rate
        FROM `tabItem`
        WHERE is_sales_item = 1 
            AND disabled = 0
            AND (selling_rate IS NULL OR selling_rate = 0)
            AND sales_margin > 0
    """, as_dict=True)
    
    updated = 0
    for item in items:
        cost = flt(item.last_purchase_rate or item.valuation_rate)
        if cost > 0:
            margin = flt(item.sales_margin)
            selling_rate = round(cost * (1 + margin/100), 2)
            
            frappe.db.set_value('Item', item.name, {
                'selling_rate': selling_rate,
                'last_selling_rate_update': now()
            }, update_modified=False)
            
            updated += 1
    
    frappe.db.commit()
    print(f"✅ Updated {updated} items with selling rates")