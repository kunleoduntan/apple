// ════════════════════════════════════════════════════════════
// 📊 PRODUCTION VARIANCE SUMMARY REPORT - COMPLETE SETUP
// File: apple/apple/report/production_variance_summary/production_variance_summary.js
// ════════════════════════════════════════════════════════════

frappe.query_reports["Production Variance Summary"] = {
    "filters": [
        {
            "fieldname": "from_date",
            "label": __("From Date"),
            "fieldtype": "Date",
            "default": frappe.datetime.add_months(frappe.datetime.get_today(), -1),
            "reqd": 1
        },
        {
            "fieldname": "to_date",
            "label": __("To Date"),
            "fieldtype": "Date",
            "default": frappe.datetime.get_today(),
            "reqd": 1
        },
        {
            "fieldname": "finished_item",
            "label": __("Finished Item"),
            "fieldtype": "Link",
            "options": "Item",
            "get_query": function() {
                return {
                    filters: {
                        "is_stock_item": 1
                    }
                };
            }
        },
        {
            "fieldname": "production",
            "label": __("Production Order"),
            "fieldtype": "Link",
            "options": "Production"
        },
        {
            "fieldname": "operator",
            "label": __("Operator"),
            "fieldtype": "Link",
            "options": "User"
        },
        {
            "fieldname": "variance_status",
            "label": __("Variance Status"),
            "fieldtype": "Select",
            "options": [
                "",
                "Within Tolerance",
                "Minor Variance",
                "Major Variance",
                "Critical Variance"
            ]
        },
        {
            "fieldname": "show_items",
            "label": __("Show Item Details"),
            "fieldtype": "Check",
            "default": 0
        },
        {
            "fieldname": "min_variance_pct",
            "label": __("Min Variance %"),
            "fieldtype": "Float",
            "description": "Show only records with variance above this percentage"
        }
    ],

    "formatter": function(value, row, column, data, default_formatter) {
        value = default_formatter(value, row, column, data);

        // Color code variance status
        if (column.fieldname === "variance_status") {
            if (value === "Within Tolerance") {
                value = `<span style="color: #10b981; font-weight: 700;">✅ ${value}</span>`;
            } else if (value === "Minor Variance") {
                value = `<span style="color: #f59e0b; font-weight: 700;">⚠️ ${value}</span>`;
            } else if (value === "Major Variance") {
                value = `<span style="color: #f97316; font-weight: 700;">🔶 ${value}</span>`;
            } else if (value === "Critical Variance") {
                value = `<span style="color: #ef4444; font-weight: 700;">🔴 ${value}</span>`;
            }
        }

        // Color code variance amounts
        if (column.fieldname === "total_variance_cost" || 
            column.fieldname === "variance_amount") {
            const num_value = parseFloat(data[column.fieldname]);
            if (num_value > 0) {
                value = `<span style="color: #ef4444; font-weight: 700;">${value}</span>`;
            } else if (num_value < 0) {
                value = `<span style="color: #10b981; font-weight: 700;">${value}</span>`;
            }
        }

        // Color code variance percentage
        if (column.fieldname === "variance_percentage" || 
            column.fieldname === "variance_pct") {
            const num_value = parseFloat(data[column.fieldname]);
            if (Math.abs(num_value) > 10) {
                value = `<span style="color: #ef4444; font-weight: 700;">${value}%</span>`;
            } else if (Math.abs(num_value) > 5) {
                value = `<span style="color: #f97316; font-weight: 700;">${value}%</span>`;
            } else if (Math.abs(num_value) > 2) {
                value = `<span style="color: #f59e0b; font-weight: 700;">${value}%</span>`;
            } else {
                value = `<span style="color: #10b981;">${value}%</span>`;
            }
        }

        // Highlight adjustment status
        if (column.fieldname === "adjustment_posted") {
            if (data.adjustment_posted === 1) {
                value = '<span style="color: #10b981; font-size: 16px;">✓</span>';
            } else if (data.variance_status === "Critical Variance" || 
                       data.variance_status === "Major Variance") {
                value = '<span style="color: #ef4444; font-size: 16px;">✗</span>';
            } else {
                value = '<span style="color: #94a3b8;">-</span>';
            }
        }

        return value;
    },

    "onload": function(report) {
        // Add custom buttons
        report.page.add_inner_button(__('📊 Show Dashboard'), function() {
            frappe.set_route('variance-dashboard');
        });

        report.page.add_inner_button(__('📥 Export Summary'), function() {
            export_summary(report);
        });

        report.page.add_inner_button(__('📈 Analyze Trends'), function() {
            analyze_trends(report);
        });

        // Add refresh with summary
        report.page.add_action_icon('refresh', function() {
            report.refresh();
            show_summary_stats(report);
        }, __('Refresh'));

        // Show summary on load
        setTimeout(() => {
            show_summary_stats(report);
        }, 1000);
    },

    "after_datatable_render": function(datatable_obj) {
        // Add custom styling to data table
        $(datatable_obj.wrapper).find('.dt-cell').css({
            'padding': '10px 12px',
            'font-size': '13px'
        });

        $(datatable_obj.wrapper).find('.dt-row').hover(
            function() {
                $(this).css('background-color', '#f8fafc');
            },
            function() {
                $(this).css('background-color', '');
            }
        );
    },

    "get_chart_data": function(columns, result) {
        // Create chart for variance trend
        return {
            data: {
                labels: result.map(r => r.posting_date || r.finished_item).slice(0, 10),
                datasets: [
                    {
                        name: "Variance Cost",
                        values: result.map(r => Math.abs(r.total_variance_cost || 0)).slice(0, 10)
                    }
                ]
            },
            type: 'bar',
            colors: ['#ef4444'],
            axisOptions: {
                xIsSeries: 1
            },
            barOptions: {
                stacked: 0,
                spaceRatio: 0.5
            }
        };
    }
};

// ════════════════════════════════════════════════════════════
// 🔧 HELPER FUNCTIONS
// ════════════════════════════════════════════════════════════

function show_summary_stats(report) {
    const data = report.data || [];
    
    if (data.length === 0) return;

    // Calculate summary statistics
    let total_variance = 0;
    let total_planned = 0;
    let total_actual = 0;
    let within_tolerance = 0;
    let minor = 0;
    let major = 0;
    let critical = 0;
    let favorable = 0;
    let unfavorable = 0;

    data.forEach(row => {
        total_variance += flt(row.total_variance_cost);
        total_planned += flt(row.total_planned_cost);
        total_actual += flt(row.total_actual_cost);

        if (row.variance_status === "Within Tolerance") within_tolerance++;
        else if (row.variance_status === "Minor Variance") minor++;
        else if (row.variance_status === "Major Variance") major++;
        else if (row.variance_status === "Critical Variance") critical++;

        if (row.total_variance_cost > 0) unfavorable++;
        else if (row.total_variance_cost < 0) favorable++;
    });

    const avg_variance_pct = total_planned > 0 ? (total_variance / total_planned * 100) : 0;
    const quality_rate = data.length > 0 ? (within_tolerance / data.length * 100) : 0;

    // Remove existing summary
    $('.report-summary-card').remove();

    // Create beautiful summary card
    const summary_html = `
        <div class="report-summary-card" style="
            background: white;
            border: 2px solid #e5e7eb;
            border-radius: 16px;
            padding: 24px;
            margin: 20px 0;
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);">
            
            <h3 style="
                margin: 0 0 20px 0;
                font-size: 18px;
                font-weight: 800;
                color: #1e293b;
                display: flex;
                align-items: center;
                gap: 10px;
                border-bottom: 2px solid #f1f5f9;
                padding-bottom: 12px;">
                <span style="font-size: 24px;">📊</span>
                Summary Statistics
                <span style="
                    margin-left: auto;
                    font-size: 13px;
                    color: #64748b;
                    font-weight: 600;">
                    ${data.length} Records
                </span>
            </h3>
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px;">
                
                <!-- Total Variance -->
                <div class="summary-metric" style="
                    background: linear-gradient(135deg, ${total_variance > 0 ? '#fee2e2' : '#d1fae5'} 0%, white 100%);
                    border: 2px solid ${total_variance > 0 ? '#fca5a5' : '#86efac'};
                    border-radius: 12px;
                    padding: 16px;
                    text-align: center;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 8px;">
                        TOTAL VARIANCE
                    </div>
                    <div style="font-size: 28px; font-weight: 900; color: ${total_variance > 0 ? '#ef4444' : '#10b981'};">
                        ${format_currency(total_variance)}
                    </div>
                    <div style="font-size: 12px; color: #64748b; margin-top: 4px;">
                        ${avg_variance_pct.toFixed(2)}% of planned
                    </div>
                </div>
                
                <!-- Quality Rate -->
                <div class="summary-metric" style="
                    background: linear-gradient(135deg, #d1fae5 0%, white 100%);
                    border: 2px solid #86efac;
                    border-radius: 12px;
                    padding: 16px;
                    text-align: center;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 8px;">
                        QUALITY RATE
                    </div>
                    <div style="font-size: 28px; font-weight: 900; color: #10b981;">
                        ${quality_rate.toFixed(1)}%
                    </div>
                    <div style="font-size: 12px; color: #64748b; margin-top: 4px;">
                        ${within_tolerance} within tolerance
                    </div>
                </div>
                
                <!-- Severity Breakdown -->
                <div class="summary-metric" style="
                    background: linear-gradient(135deg, #fef3c7 0%, white 100%);
                    border: 2px solid #fde68a;
                    border-radius: 12px;
                    padding: 16px;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 8px; text-align: center;">
                        SEVERITY BREAKDOWN
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 12px;">
                        <div style="text-align: center; padding: 6px; background: white; border-radius: 6px;">
                            <div style="color: #f59e0b; font-weight: 700;">${minor}</div>
                            <div style="color: #78350f; font-size: 10px;">Minor</div>
                        </div>
                        <div style="text-align: center; padding: 6px; background: white; border-radius: 6px;">
                            <div style="color: #f97316; font-weight: 700;">${major}</div>
                            <div style="color: #9a3412; font-size: 10px;">Major</div>
                        </div>
                        <div style="text-align: center; padding: 6px; background: white; border-radius: 6px;">
                            <div style="color: #ef4444; font-weight: 700;">${critical}</div>
                            <div style="color: #991b1b; font-size: 10px;">Critical</div>
                        </div>
                        <div style="text-align: center; padding: 6px; background: white; border-radius: 6px;">
                            <div style="color: #10b981; font-weight: 700;">${within_tolerance}</div>
                            <div style="color: #065f46; font-size: 10px;">OK</div>
                        </div>
                    </div>
                </div>
                
                <!-- Cost Analysis -->
                <div class="summary-metric" style="
                    background: linear-gradient(135deg, #dbeafe 0%, white 100%);
                    border: 2px solid #bfdbfe;
                    border-radius: 12px;
                    padding: 16px;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 8px; text-align: center;">
                        COST ANALYSIS
                    </div>
                    <div style="font-size: 11px; margin-bottom: 4px;">
                        <strong>Planned:</strong> ${format_currency(total_planned)}
                    </div>
                    <div style="font-size: 11px; margin-bottom: 4px;">
                        <strong>Actual:</strong> ${format_currency(total_actual)}
                    </div>
                    <div style="font-size: 11px; padding-top: 8px; border-top: 1px solid #e5e7eb;">
                        <span style="color: #ef4444;">Unfavorable: ${unfavorable}</span> |
                        <span style="color: #10b981;">Favorable: ${favorable}</span>
                    </div>
                </div>
            </div>
        </div>
    `;

    $(report.page.wrapper).find('.page-content').prepend(summary_html);

    // Add hover effects
    $('.summary-metric').hover(
        function() {
            $(this).css({
                'transform': 'translateY(-4px)',
                'box-shadow': '0 8px 24px rgba(0, 0, 0, 0.15)'
            });
        },
        function() {
            $(this).css({
                'transform': 'translateY(0)',
                'box-shadow': 'none'
            });
        }
    );
}

function export_summary(report) {
    const data = report.data || [];
    
    if (data.length === 0) {
        frappe.msgprint(__('No data to export'));
        return;
    }

    frappe.msgprint({
        title: __('Export Options'),
        message: __('Choose export format:'),
        primary_action_label: __('Excel'),
        primary_action: function() {
            report.export_report('xlsx');
        },
        secondary_action_label: __('PDF'),
        secondary_action: function() {
            report.print_report();
        }
    });
}

function analyze_trends(report) {
    const data = report.data || [];
    
    if (data.length === 0) {
        frappe.msgprint(__('No data to analyze'));
        return;
    }

    // Group by finished item
    const by_item = {};
    data.forEach(row => {
        const item = row.finished_item || 'Unknown';
        if (!by_item[item]) {
            by_item[item] = {
                count: 0,
                total_variance: 0,
                avg_variance_pct: 0
            };
        }
        by_item[item].count++;
        by_item[item].total_variance += flt(row.total_variance_cost);
    });

    // Calculate averages
    Object.keys(by_item).forEach(item => {
        by_item[item].avg_variance_pct = 
            by_item[item].total_variance / by_item[item].count;
    });

    // Sort by total variance
    const sorted = Object.entries(by_item)
        .sort((a, b) => Math.abs(b[1].total_variance) - Math.abs(a[1].total_variance))
        .slice(0, 10);

    // Create dialog with trend analysis
    let html = `
        <div style="padding: 16px;">
            <h4 style="margin-bottom: 16px;">Top 10 Items by Total Variance</h4>
            <table class="table table-bordered" style="width: 100%;">
                <thead>
                    <tr>
                        <th>Item</th>
                        <th style="text-align: right;">Count</th>
                        <th style="text-align: right;">Total Variance</th>
                        <th style="text-align: right;">Avg Variance</th>
                    </tr>
                </thead>
                <tbody>
    `;

    sorted.forEach(([item, stats]) => {
        html += `
            <tr>
                <td><strong>${item}</strong></td>
                <td style="text-align: right;">${stats.count}</td>
                <td style="text-align: right; color: ${stats.total_variance > 0 ? '#ef4444' : '#10b981'}; font-weight: 700;">
                    ${format_currency(stats.total_variance)}
                </td>
                <td style="text-align: right;">
                    ${format_currency(stats.avg_variance_pct)}
                </td>
            </tr>
        `;
    });

    html += `
                </tbody>
            </table>
            <div style="margin-top: 16px; padding: 12px; background: #fef3c7; border-radius: 8px;">
                <strong>💡 Recommendation:</strong> Focus on items with consistently high variance.
                Consider reviewing BOMs and training operators on these products.
            </div>
        </div>
    `;

    frappe.msgprint({
        title: __('📈 Trend Analysis'),
        message: html,
        wide: true
    });
}

console.log('✅ Production Variance Summary Report - Loaded!');