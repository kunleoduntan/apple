// Copyright (c) 2026, Value Impacts Consulting and contributors
// For license information, please see license.txt
/* eslint-disable */

// apple/report/production_efficiency_analysis/production_efficiency_analysis.js

frappe.query_reports["Production Efficiency Analysis"] = {
    filters: [
        {
            fieldname:  "company",
            label:      __("Company"),
            fieldtype:  "Link",
            options:    "Company",
            default:    frappe.defaults.get_user_default("Company"),
            reqd:       1,
        },
        {
            fieldname: "from_date",
            label:     __("From Date"),
            fieldtype: "Date",
            default:   frappe.datetime.add_months(frappe.datetime.get_today(), -1),
        },
        {
            fieldname: "to_date",
            label:     __("To Date"),
            fieldtype: "Date",
            default:   frappe.datetime.get_today(),
        },
        {
            fieldname: "finished_item",
            label:     __("Finished Item"),
            fieldtype: "Link",
            options:   "Item",
        },
        {
            fieldname: "status",
            label:     __("Status"),
            fieldtype: "Select",
            options:   "\nDraft\nIn Progress\nQuality Check\nCompleted\nCancelled",
        },
    ],

    formatter(value, row, column, data, default_formatter) {
        value = default_formatter(value, row, column, data);

        // Colour RM variance red/green
        if (column.fieldname === "rm_cost_variance" && data) {
            const v = flt(data.rm_cost_variance);
            if (v > 0) {
                value = `<span style="color: var(--red-500); font-weight: 500;">${value}</span>`;
            } else if (v < 0) {
                value = `<span style="color: var(--green-500); font-weight: 500;">${value}</span>`;
            }
        }

        // Colour yield %
        if (column.fieldname === "yield_percent" && data) {
            const y = flt(data.yield_percent);
            if (y < 80) {
                value = `<span style="color: var(--red-500);">${value}</span>`;
            } else if (y < 95) {
                value = `<span style="color: var(--orange-500);">${value}</span>`;
            } else {
                value = `<span style="color: var(--green-500);">${value}</span>`;
            }
        }

        return value;
    },
};
