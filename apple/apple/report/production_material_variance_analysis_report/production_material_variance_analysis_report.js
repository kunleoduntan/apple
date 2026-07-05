// Copyright (c) 2025, Value Impacts Consulting
// For license information, please see license.txt

// =============================================================
//  PRODUCTION MATERIAL VARIANCE ANALYSIS - REPORT JS
// =============================================================

frappe.query_reports["Production Material Variance Analysis"] = {

    // ---------------------------------------------------------
    // FILTERS
    // ---------------------------------------------------------
    "filters": [
        {
            fieldname: "consumption_id",
            label: __("🔍 Production Material Consumption"),
            fieldtype: "Link",
            options: "Production Material Consumption",
            reqd: 0,
            get_query: () => ({
                filters: { docstatus: 1 }
            }),
            on_change: function (query_report) {
                const id = query_report.get_filter_value("consumption_id");
                if (!id) return;

                frappe.db.get_doc("Production Material Consumption", id).then(doc => {
                    query_report.set_filter_value("production", doc.production);
                    query_report.set_filter_value("finished_item", doc.finished_item);
                    query_report.set_filter_value("company", doc.company);
                    query_report.set_filter_value("from_date", doc.posting_date);
                    query_report.set_filter_value("to_date", doc.posting_date);

                    frappe.show_alert({
                        message: __("Filters auto-populated from {0}", [id]),
                        indicator: "blue"
                    }, 3);
                });
            }
        },
        {
            fieldname: "view_type",
            label: __("📊 View Type"),
            fieldtype: "Select",
            options: ["Detailed", "Summary", "Item Group Analysis", "Operator Performance"],
            default: "Detailed",
            reqd: 1,
            on_change: (report) => report.refresh()
        },
        {
            fieldname: "from_date",
            label: __("📅 From Date"),
            fieldtype: "Date",
            default: frappe.datetime.add_days(frappe.datetime.get_today(), -30)
        },
        {
            fieldname: "to_date",
            label: __("📅 To Date"),
            fieldtype: "Date",
            default: frappe.datetime.get_today()
        },
        {
            fieldname: "company",
            label: __("🏢 Company"),
            fieldtype: "Link",
            options: "Company",
            default: frappe.defaults.get_user_default("Company")
        },
        {
            fieldname: "production",
            label: __("🏭 Production Order"),
            fieldtype: "Link",
            options: "Production",
            get_query: () => ({ filters: { docstatus: 1 } })
        },
        {
            fieldname: "finished_item",
            label: __("📦 Finished Item"),
            fieldtype: "Link",
            options: "Item"
        },
        {
            fieldname: "item_group",
            label: __("📁 Item Group"),
            fieldtype: "Link",
            options: "Item Group"
        },
        {
            fieldname: "variance_status",
            label: __("⚡ Variance Status"),
            fieldtype: "Select",
            options: ["", "Within Tolerance", "Minor Variance", "Major Variance", "Critical Variance"]
        },
        {
            fieldname: "variance_category",
            label: __("🏷️ Variance Category"),
            fieldtype: "Select",
            options: ["", "Within Tolerance", "Minor", "Major", "Critical"]
        },
        {
            fieldname: "variance_type",
            label: __("📈 Variance Type"),
            fieldtype: "Select",
            options: ["", "Overuse", "Underuse"]
        },
        {
            fieldname: "operator",
            label: __("👤 Operator"),
            fieldtype: "Link",
            options: "User"
        },
        {
            fieldname: "shift",
            label: __("🕐 Shift"),
            fieldtype: "Data"
        },
        {
            fieldname: "warehouse",
            label: __("🏬 Warehouse"),
            fieldtype: "Link",
            options: "Warehouse"
        },
        {
            fieldname: "min_variance_percentage",
            label: __("📊 Min Variance % (Absolute)"),
            fieldtype: "Float",
            precision: 2
        }
    ],

    // ---------------------------------------------------------
    // FORMATTER
    // ---------------------------------------------------------
    formatter: function (value, row, column, data, default_formatter) {
        value = default_formatter(value, row, column, data);

        if (!data) return value;

        // Variance Amounts
        if (["variance_amount", "variance_qty", "total_variance", "total_variance_cost"].includes(column.fieldname)) {
            const val = data[column.fieldname];
            if (val > 0) value = `<span style="color:#dc2626;font-weight:700">${value}</span>`;
            else if (val < 0) value = `<span style="color:#059669;font-weight:700">${value}</span>`;
        }

        // Variance %
        if (["variance_percentage", "avg_variance_pct"].includes(column.fieldname)) {
            const pct = Math.abs(data[column.fieldname] || 0);
            let color = pct <= 2 ? "#059669" : pct <= 5 ? "#f59e0b" : pct <= 10 ? "#f97316" : "#dc2626";
            value = `<span style="color:${color};font-weight:700">${value}</span>`;
        }

        // Category Badges
        if (column.fieldname === "variance_category") {
            const map = {
                "Critical": ["#fee2e2", "#991b1b"],
                "Major": ["#fed7aa", "#9a3412"],
                "Minor": ["#fef3c7", "#92400e"],
                "Within Tolerance": ["#d1fae5", "#065f46"]
            };
            const [bg, txt] = map[data.variance_category] || ["#f1f5f9", "#64748b"];
            value = `<span style="background:${bg};color:${txt};padding:3px 10px;border-radius:10px;font-size:11px">${value}</span>`;
        }

        return value;
    },

    // ---------------------------------------------------------
    // ONLOAD BUTTONS
    // ---------------------------------------------------------
    onload: function (report) {

        // Hide chart
        $(".report-chart-section").hide();

        // Export
        report.page.add_inner_button("Export to Excel", () => export_report_to_excel(report), "Actions");

        // Quick Filters
        report.page.add_inner_button("Today's Data", () => {
            let t = frappe.datetime.get_today();
            report.set_filter_value("from_date", t);
            report.set_filter_value("to_date", t);
            report.set_filter_value("consumption_id", "");
            report.refresh();
        }, "Quick Filters");

        report.page.add_inner_button("Last 7 Days", () => {
            report.set_filter_value("from_date", frappe.datetime.add_days(frappe.datetime.get_today(), -7));
            report.set_filter_value("to_date", frappe.datetime.get_today());
            report.set_filter_value("consumption_id", "");
            report.refresh();
        }, "Quick Filters");

        report.page.add_inner_button("Last 30 Days", () => {
            report.set_filter_value("from_date", frappe.datetime.add_days(frappe.datetime.get_today(), -30));
            report.set_filter_value("to_date", frappe.datetime.get_today());
            report.set_filter_value("consumption_id", "");
            report.refresh();
        }, "Quick Filters");

        // All Data
        report.page.add_inner_button("All Historical Data", () => {
            report.set_filter_value("from_date", "");
            report.set_filter_value("to_date", "");
            report.set_filter_value("consumption_id", "");
            frappe.show_alert("Loading all historical data...");
            report.refresh();
        }, "Quick Filters");

        // Critical
        report.page.add_inner_button("Critical Only", () => {
            report.set_filter_value("variance_status", "Critical Variance");
            report.refresh();
        }, "Quick Filters");

        // Clear
        report.page.add_inner_button("Clear Filters", () => {
            report.clear_filters();
            report.refresh();
        }, "Actions");

        // Lookup
        report.page.add_inner_button("Find Consumption", () => {
            show_consumption_lookup_dialog(report);
        }, "Actions");

        // Print
        report.page.add_inner_button("Print Report", () => print_report(report), "Actions");
    },

    get_datatable_options: (o) => Object.assign(o, { checkboxColumn: true }),

    tree: false,
    name_field: "consumption_id"
};

// =============================================================
// UTILITIES
// =============================================================

function export_report_to_excel(report) {
    frappe.show_alert("Generating Excel...");

    frappe.call({
        method: "apple.apple.doctype.production_material_consumption.excel_export.export_variance_analysis_excel",
        args: { filters: report.get_values() }
    });
}

function show_consumption_lookup_dialog(report) {
    let dialog = new frappe.ui.Dialog({
        title: "Find Production Material Consumption",
        size: "large",
        fields: [
            { fieldtype: "Link", fieldname: "production_order", label: "Production Order", options: "Production" },
            { fieldtype: "Link", fieldname: "finished_item", label: "Finished Item", options: "Item" },
            { fieldtype: "Column Break" },
            { fieldtype: "Date", fieldname: "search_from_date", label: "From Date", default: frappe.datetime.add_days(frappe.datetime.get_today(), -7) },
            { fieldtype: "Date", fieldname: "search_to_date", label: "To Date", default: frappe.datetime.get_today() },
            { fieldtype: "Section Break" },
            { fieldtype: "Button", fieldname: "search_btn", label: "Search", click: () => search_consumptions(dialog, report) },
            { fieldtype: "Section Break" },
            { fieldtype: "HTML", fieldname: "results_html" }
        ]
    });

    dialog.show();
}

function search_consumptions(dialog, report) {
    let v = dialog.get_values();
    let filters = { docstatus: 1 };

    if (v.production_order) filters.production = v.production_order;
    if (v.finished_item) filters.finished_item = v.finished_item;

    if (v.search_from_date && v.search_to_date)
        filters.posting_date = ["between", [v.search_from_date, v.search_to_date]];
    else if (v.search_from_date)
        filters.posting_date = [">=", v.search_from_date];
    else if (v.search_to_date)
        filters.posting_date = ["<=", v.search_to_date];

    frappe.call({
        method: "frappe.client.get_list",
        args: {
            doctype: "Production Material Consumption",
            filters,
            fields: ["name", "production", "finished_item", "posting_date", "variance_status",
                "total_variance_cost", "variance_percentage"],
            order_by: "posting_date desc",
            limit: 30
        },
        callback: r => display_consumption_results(dialog, r.message || [], report)
    });
}

function display_consumption_results(dialog, rows, report) {
    let html = `
        <div style="max-height:350px;overflow-y:auto">
        <table class="table table-bordered">
        <thead>
            <tr>
                <th>ID</th><th>Date</th><th>Production</th><th>Finished Item</th>
                <th>Variance</th><th>Status</th><th>Action</th>
            </tr>
        </thead>
        <tbody>
    `;

    rows.forEach(r => {
        let cost = flt(r.total_variance_cost);
        let pct = flt(r.variance_percentage);
        let color = cost > 0 ? "red" : "green";

        html += `
            <tr>
                <td>${r.name}</td>
                <td>${frappe.datetime.str_to_user(r.posting_date)}</td>
                <td>${r.production}</td>
                <td>${r.finished_item}</td>
                <td style="color:${color}">${format_currency(cost)} (${pct.toFixed(2)}%)</td>
                <td>${r.variance_status}</td>
                <td><button class="btn btn-xs btn-primary select-consumption" data-id="${r.name}">Select</button></td>
            </tr>
        `;
    });

    html += "</tbody></table></div>";

    dialog.fields_dict.results_html.$wrapper.html(html);

    // FIXED CLICK HANDLER
    dialog.fields_dict.results_html.$wrapper.find(".select-consumption").on("click", function () {
        let name = $(this).attr("data-id");
        dialog.hide();
        report.set_filter_value("consumption_id", name);
        report.refresh();
    });
}

function print_report(report) {
    frappe.ui.get_print_settings(false).then(() => {
        frappe.query_report.print();
    });
}
