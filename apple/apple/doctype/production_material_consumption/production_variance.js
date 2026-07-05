// Production Variance Handling for Production Material Consumption

frappe.ui.form.on('Production Material Consumption', {
    refresh: function(frm) {
        // Add Production Variance button only if submitted
        if(frm.doc.docstatus === 1) {
            frm.add_custom_button(__('Adjust Production Variance'), function() {
                show_production_variance_dialog(frm);
            }, __('Actions'));
            
            // Add auto-adjust button
            frm.add_custom_button(__('Auto Adjust Variance'), function() {
                auto_adjust_variance(frm);
            }, __('Actions'));
            
            // Show variance history if exists
            show_variance_history(frm);
        }
        
        // Listen to produced quantity changes
        if(frm.doc.produced_qty) {
            check_variance_eligibility(frm);
        }
    },
    
    produced_qty: function(frm) {
        // Check eligibility when produced quantity changes
        if(frm.doc.produced_qty && frm.doc.production) {
            setTimeout(() => {
                check_variance_eligibility(frm);
            }, 500);
        }
    }
});

function show_production_variance_dialog(frm) {
    // First check eligibility
    frappe.call({
        method: 'apple.apple.doctype.production_material_consumption.production_variance.check_variance_eligibility',
        args: {
            production_consumption_id: frm.doc.name
        },
        callback: function(r) {
            if(r.message.eligible) {
                open_variance_dialog(frm, r.message);
            } else {
                frappe.msgprint({
                    title: __('Not Eligible'),
                    message: __(r.message.reason),
                    indicator: 'orange'
                });
            }
        }
    });
}

function open_variance_dialog(frm, eligibility_data) {
    // Create dialog
    let dialog = new frappe.ui.Dialog({
        title: __('Adjust Production Variance'),
        fields: [
            {
                fieldname: 'production',
                label: __('Production Order'),
                fieldtype: 'Link',
                options: 'Production',
                default: frm.doc.production,
                read_only: 1
            },
            {
                fieldname: 'finished_item',
                label: __('Finished Item'),
                fieldtype: 'Link',
                options: 'Item',
                default: frm.doc.finished_item,
                read_only: 1
            },
            {
                fieldname: 'col_break1',
                fieldtype: 'Column Break'
            },
            {
                fieldname: 'planned_qty',
                label: __('Planned Quantity'),
                fieldtype: 'Float',
                default: eligibility_data.planned_qty || 0,
                read_only: 1
            },
            {
                fieldname: 'actual_qty',
                label: __('Actual Produced Quantity'),
                fieldtype: 'Float',
                default: frm.doc.produced_qty,
                reqd: 1,
                description: __('Enter the actual quantity produced')
            },
            {
                fieldname: 'section_break',
                fieldtype: 'Section Break',
                label: __('Variance Details')
            },
            {
                fieldname: 'variance_qty',
                label: __('Variance Quantity'),
                fieldtype: 'Float',
                read_only: 1
            },
            {
                fieldname: 'variance_percentage',
                label: __('Variance Percentage'),
                fieldtype: 'Percent',
                read_only: 1
            },
            {
                fieldname: 'variance_type',
                label: __('Variance Type'),
                fieldtype: 'Data',
                read_only: 1
            },
            {
                fieldname: 'col_break2',
                fieldtype: 'Column Break'
            },
            {
                fieldname: 'valuation_rate',
                label: __('Valuation Rate'),
                fieldtype: 'Currency',
                read_only: 1
            },
            {
                fieldname: 'variance_value',
                label: __('Variance Value'),
                fieldtype: 'Currency',
                read_only: 1
            },
            {
                fieldname: 'variance_color',
                fieldtype: 'HTML',
                label: __('Variance Indicator')
            }
        ],
        primary_action_label: __('Calculate Variance'),
        primary_action: function() {
            let values = dialog.get_values();
            if(values.actual_qty) {
                calculate_variance(frm, values);
            }
        },
        secondary_action_label: __('Create Adjustment'),
        secondary_action: function() {
            let values = dialog.get_values();
            if(values.variance_qty && Math.abs(values.variance_qty) > 0) {
                create_variance_adjustment(frm, values);
            } else {
                frappe.msgprint(__('Please calculate variance first'));
            }
        }
    });
    
    // Set up real-time calculation
    dialog.fields_dict.actual_qty.$input.on('change', function() {
        let actual_qty = dialog.get_value('actual_qty');
        if(actual_qty) {
            calculate_variance(frm, dialog.get_values());
        }
    });
    
    dialog.show();
    
    // Initial calculation
    calculate_variance(frm, dialog.get_values());
}

function calculate_variance(frm, values) {
    frappe.call({
        method: 'apple.apple.doctype.production_material_consumption.production_variance.calculate_production_variance',
        args: {
            production_consumption_id: frm.doc.name,
            actual_qty: values.actual_qty
        },
        callback: function(r) {
            if(r.message.success) {
                let variance = r.message.variance_details;
                
                // Update dialog fields
                let dialog = cur_dialog;
                dialog.set_value('variance_qty', Math.abs(variance.variance_qty));
                dialog.set_value('variance_percentage', variance.variance_percentage);
                dialog.set_value('variance_type', variance.variance_type);
                dialog.set_value('valuation_rate', variance.valuation_rate);
                dialog.set_value('variance_value', variance.variance_value);
                
                // Update variance indicator
                let indicator_html = `
                    <div style="text-align: center; padding: 15px; background: ${variance.variance_color === 'green' ? '#e6f4ea' : '#fce8e6'}; border-radius: 5px;">
                        <i class="fa ${variance.variance_icon} fa-3x" style="color: ${variance.variance_color}; margin-bottom: 10px;"></i>
                        <h4 style="color: ${variance.variance_color}; margin: 0;">${variance.variance_type}</h4>
                        <p style="margin: 5px 0; color: #666;">${Math.abs(variance.variance_qty).toFixed(2)} units (${variance.variance_percentage.toFixed(2)}%)</p>
                    </div>
                `;
                
                dialog.fields_dict.variance_color.$wrapper.html(indicator_html);
                
                // Store variance data for later use
                dialog.variance_data = variance;
                
            } else {
                frappe.msgprint({
                    title: __('Error'),
                    message: r.message.error,
                    indicator: 'red'
                });
            }
        }
    });
}

function create_variance_adjustment(frm, values) {
    let dialog = cur_dialog;
    
    if(!dialog.variance_data) {
        frappe.msgprint(__('Please calculate variance first'));
        return;
    }
    
    let variance_data = dialog.variance_data;
    
    frappe.call({
        method: 'apple.apple.doctype.production_material_consumption.production_variance.create_production_variance_stock_entry',
        args: {
            variance_data: variance_data
        },
        freeze: true,
        freeze_message: __('Creating production variance adjustment...'),
        callback: function(r) {
            if(r.message.success) {
                frappe.msgprint({
                    title: __('Success'),
                    message: __(r.message.message),
                    indicator: 'green'
                });
                
                // Refresh the form
                frm.reload_doc();
                
                // Close dialog
                cur_dialog.hide();
                
                // Show stock entry link
                if(r.message.stock_entry) {
                    frappe.show_alert({
                        message: __(`Stock Entry <a href="/app/stock-entry/${r.message.stock_entry}">${r.message.stock_entry}</a> created`),
                        indicator: 'blue'
                    });
                }
            } else {
                frappe.msgprint({
                    title: __('Error'),
                    message: r.message.error,
                    indicator: 'red'
                });
            }
        }
    });
}

function auto_adjust_variance(frm) {
    frappe.call({
        method: 'apple.apple.doctype.production_material_consumption.production_variance.auto_adjust_production_variance',
        args: {
            production_consumption_id: frm.doc.name
        },
        freeze: true,
        freeze_message: __('Auto-adjusting production variance...'),
        callback: function(r) {
            if(r.message.success) {
                frappe.msgprint({
                    title: __('Success'),
                    message: __(r.message.message),
                    indicator: 'green'
                });
                
                if(r.message.stock_entry) {
                    frappe.show_alert({
                        message: __(`Stock Entry <a href="/app/stock-entry/${r.message.stock_entry}">${r.message.stock_entry}</a> created`),
                        indicator: 'blue'
                    });
                }
                
                // Refresh the form
                frm.reload_doc();
            } else {
                frappe.msgprint({
                    title: __('Error'),
                    message: r.message.error || r.message.message,
                    indicator: 'orange'
                });
            }
        }
    });
}

function check_variance_eligibility(frm) {
    frappe.call({
        method: 'apple.apple.doctype.production_material_consumption.production_variance.check_variance_eligibility',
        args: {
            production_consumption_id: frm.doc.name
        },
        callback: function(r) {
            if(r.message.eligible) {
                // Show variance indicator in form
                show_variance_indicator(frm, r.message);
            }
        }
    });
}

function show_variance_indicator(frm, eligibility_data) {
    let variance_qty = eligibility_data.variance_qty;
    let variance_percentage = eligibility_data.variance_percentage;
    let is_gain = variance_qty > 0;
    
    let indicator_html = `
        <div class="variance-indicator" style="margin: 10px 0; padding: 10px; background: ${is_gain ? '#e6f4ea' : '#fce8e6'}; border-radius: 3px; border-left: 4px solid ${is_gain ? '#28a745' : '#dc3545'};">
            <div style="display: flex; align-items: center; justify-content: space-between;">
                <div>
                    <i class="fa ${is_gain ? 'fa-arrow-up text-success' : 'fa-arrow-down text-danger'} mr-2"></i>
                    <strong>${is_gain ? 'Production Gain' : 'Production Loss'} Detected</strong>
                </div>
                <div>
                    <button class="btn btn-xs ${is_gain ? 'btn-success' : 'btn-danger'}" onclick="cur_frm.script_manager.trigger('show_production_variance_dialog', cur_frm)">
                        Adjust Variance
                    </button>
                </div>
            </div>
            <div style="margin-top: 5px; font-size: 12px; color: #666;">
                Planned: ${eligibility_data.planned_qty} | Actual: ${eligibility_data.actual_qty} | 
                Variance: ${Math.abs(variance_qty).toFixed(2)} units (${variance_percentage.toFixed(2)}%)
            </div>
        </div>
    `;
    
    // Add to form
    let $wrapper = $(frm.fields_dict.variance_html?.wrapper);
    if($wrapper.length) {
        $wrapper.html(indicator_html);
    }
}

function show_variance_history(frm) {
    frappe.call({
        method: 'apple.apple.doctype.production_material_consumption.production_variance.get_production_variance_history',
        args: {
            production_consumption_id: frm.doc.name,
            days: 90
        },
        callback: function(r) {
            if(r.message.variance_entries && r.message.variance_entries.length > 0) {
                display_variance_history(frm, r.message);
            }
        }
    });
}

function display_variance_history(frm, data) {
    let html = `
        <div class="variance-history" style="margin: 15px 0; padding: 15px; border: 1px solid #d1d8dd; border-radius: 3px;">
            <h5 style="margin-top: 0; color: #6c7680;">
                <i class="fa fa-history"></i> Variance Adjustment History
            </h5>
    `;
    
    if(data.statistics.total_entries > 0) {
        html += `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 15px;">
                <div class="text-center" style="padding: 10px; background: #e6f4ea; border-radius: 3px;">
                    <div style="font-size: 18px; font-weight: bold; color: #28a745;">+${data.statistics.gains_count}</div>
                    <div style="font-size: 12px; color: #6c7680;">Gain Adjustments</div>
                </div>
                <div class="text-center" style="padding: 10px; background: #fce8e6; border-radius: 3px;">
                    <div style="font-size: 18px; font-weight: bold; color: #dc3545;">${data.statistics.losses_count}</div>
                    <div style="font-size: 12px; color: #6c7680;">Loss Adjustments</div>
                </div>
            </div>
        `;
        
        // Add recent entries
        html += `<h6 style="margin-bottom: 10px;">Recent Adjustments:</h6>`;
        html += `<div style="max-height: 200px; overflow-y: auto;">`;
        
        data.variance_entries.slice(0, 5).forEach(entry => {
            let icon = entry.variance_type === 'Gain' ? 'fa-arrow-up text-success' : 'fa-arrow-down text-danger';
            let badge = entry.variance_type === 'Gain' ? 'badge-success' : 'badge-danger';
            
            html += `
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid #f0f4f7;">
                    <div>
                        <i class="fa ${icon} mr-2"></i>
                        <span class="badge ${badge} mr-2">${entry.variance_type}</span>
                        <span>${entry.variance_qty} units</span>
                        <small class="text-muted ml-2">${frappe.datetime.str_to_user(entry.posting_date)}</small>
                    </div>
                    <div>
                        <a href="/app/stock-entry/${entry.name}" class="text-muted" title="View Stock Entry">
                            ${entry.name}
                        </a>
                    </div>
                </div>
            `;
        });
        
        html += `</div>`;
        
        // Add view all button if more than 5
        if(data.variance_entries.length > 5) {
            html += `
                <div style="margin-top: 10px; text-align: center;">
                    <button class="btn btn-xs btn-default" onclick="show_all_variance_entries('${frm.doc.name}')">
                        View All ${data.variance_entries.length} Adjustments
                    </button>
                </div>
            `;
        }
    } else {
        html += `
            <div style="text-align: center; padding: 20px; color: #6c7680;">
                <i class="fa fa-history fa-2x mb-3"></i>
                <p>No variance adjustments recorded</p>
            </div>
        `;
    }
    
    html += `</div>`;
    
    // Add to form
    let $wrapper = $(frm.fields_dict.variance_html?.wrapper);
    if($wrapper.length) {
        // Append if already has content
        let existing = $wrapper.html();
        if(existing && existing.trim() !== '') {
            $wrapper.append(html);
        } else {
            $wrapper.html(html);
        }
    }
}

// Global function to show all variance entries
window.show_all_variance_entries = function(consumption_id) {
    frappe.call({
        method: 'apple.apple.doctype.production_material_consumption.production_variance.get_production_variance_history',
        args: {
            production_consumption_id: consumption_id
        },
        callback: function(r) {
            if(r.message.variance_entries.length > 0) {
                let dialog = new frappe.ui.Dialog({
                    title: __('All Variance Adjustments'),
                    fields: [
                        {
                            fieldname: 'entries',
                            fieldtype: 'HTML',
                            label: __('Adjustments')
                        }
                    ],
                    size: 'large'
                });
                
                let entries_html = `
                    <div style="max-height: 400px; overflow-y: auto;">
                        <table class="table table-bordered table-hover">
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Type</th>
                                    <th>Item</th>
                                    <th class="text-right">Qty</th>
                                    <th class="text-right">Value</th>
                                    <th>Stock Entry</th>
                                </tr>
                            </thead>
                            <tbody>
                `;
                
                r.message.variance_entries.forEach(entry => {
                    entries_html += `
                        <tr>
                            <td>${frappe.datetime.str_to_user(entry.posting_date)}</td>
                            <td>
                                <span class="badge ${entry.variance_type === 'Gain' ? 'badge-success' : 'badge-danger'}">
                                    ${entry.variance_type}
                                </span>
                            </td>
                            <td>${entry.item_name || entry.item_code}</td>
                            <td class="text-right ${entry.variance_type === 'Gain' ? 'text-success' : 'text-danger'}">
                                ${entry.variance_qty}
                            </td>
                            <td class="text-right">${format_currency(entry.value)}</td>
                            <td>
                                <a href="/app/stock-entry/${entry.name}">${entry.name}</a>
                            </td>
                        </tr>
                    `;
                });
                
                entries_html += `
                            </tbody>
                        </table>
                    </div>
                `;
                
                dialog.fields_dict.entries.$wrapper.html(entries_html);
                dialog.show();
            }
        }
    });
};

// Dashboard page for production variance
if(frappe.pages['production-variance-dashboard']) {
    frappe.pages['production-variance-dashboard'].on_page_load = function(wrapper) {
        let page = $(wrapper).find('.layout-main-section');
        page.empty().html('<div class="container-fluid"><div id="variance-dashboard"></div></div>');
        
        load_variance_dashboard();
    };
}

function load_variance_dashboard() {
    frappe.call({
        method: 'apple.apple.doctype.production_material_consumption.production_variance.get_production_variance_summary',
        args: {
            from_date: frappe.datetime.add_days(frappe.datetime.get_today(), -30),
            to_date: frappe.datetime.get_today()
        },
        callback: function(r) {
            if(r.message) {
                render_variance_dashboard(r.message);
            }
        }
    });
}

function render_variance_dashboard(data) {
    let container = $('#variance-dashboard');
    let html = `
        <div class="row">
            <div class="col-md-12">
                <div class="page-header">
                    <h3>Production Variance Dashboard</h3>
                    <p class="text-muted">${data.period.from_date ? frappe.datetime.str_to_user(data.period.from_date) : 'All time'} 
                    to ${data.period.to_date ? frappe.datetime.str_to_user(data.period.to_date) : 'Today'}</p>
                </div>
            </div>
        </div>
        
        <div class="row mb-4">
            <div class="col-md-3">
                <div class="card">
                    <div class="card-body text-center">
                        <h1 class="text-success">${format_currency(data.totals.total_gain_value)}</h1>
                        <p class="text-muted">Total Gains Value</p>
                        <small>${data.totals.total_gain_qty.toFixed(2)} units</small>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card">
                    <div class="card-body text-center">
                        <h1 class="text-danger">${format_currency(data.totals.total_loss_value)}</h1>
                        <p class="text-muted">Total Losses Value</p>
                        <small>${data.totals.total_loss_qty.toFixed(2)} units</small>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card">
                    <div class="card-body text-center">
                        <h1 class="${data.totals.net_value >= 0 ? 'text-success' : 'text-danger'}">
                            ${format_currency(data.totals.net_value)}
                        </h1>
                        <p class="text-muted">Net Variance</p>
                        <small>${data.totals.net_qty.toFixed(2)} units</small>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card">
                    <div class="card-body text-center">
                        <h1>${data.totals.total_entries}</h1>
                        <p class="text-muted">Total Adjustments</p>
                        <small>${data.totals.unique_items} items</small>
                    </div>
                </div>
            </div>
        </div>
        
        <div class="row">
            <div class="col-md-6">
                <div class="card">
                    <div class="card-body">
                        <h5>Top Items by Variance</h5>
                        <div class="table-responsive" style="max-height: 300px; overflow-y: auto;">
                            <table class="table table-hover">
                                <thead>
                                    <tr>
                                        <th>Item</th>
                                        <th class="text-right">Gain Qty</th>
                                        <th class="text-right">Loss Qty</th>
                                        <th class="text-right">Net Value</th>
                                    </tr>
                                </thead>
                                <tbody>
    `;
    
    data.item_summary.forEach(item => {
        let net_value = item.total_gain_value - item.total_loss_value;
        let net_class = net_value >= 0 ? 'text-success' : 'text-danger';
        
        html += `
            <tr>
                <td>
                    <strong>${item.item_code}</strong><br>
                    <small class="text-muted">${item.item_name}</small>
                </td>
                <td class="text-right text-success">${item.total_gain_qty.toFixed(2)}</td>
                <td class="text-right text-danger">${item.total_loss_qty.toFixed(2)}</td>
                <td class="text-right ${net_class}">${format_currency(net_value)}</td>
            </tr>
        `;
    });
    
    html += `
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="col-md-6">
                <div class="card">
                    <div class="card-body">
                        <h5>Top Productions by Variance</h5>
                        <div class="table-responsive" style="max-height: 300px; overflow-y: auto;">
                            <table class="table table-hover">
                                <thead>
                                    <tr>
                                        <th>Production</th>
                                        <th class="text-right">Gain Qty</th>
                                        <th class="text-right">Loss Qty</th>
                                        <th class="text-right">Net Value</th>
                                    </tr>
                                </thead>
                                <tbody>
    `;
    
    data.production_summary.forEach(prod => {
        let net_value = prod.total_gain_value - prod.total_loss_value;
        let net_class = net_value >= 0 ? 'text-success' : 'text-danger';
        
        html += `
            <tr>
                <td>
                    <strong>${prod.production}</strong>
                </td>
                <td class="text-right text-success">${prod.total_gain_qty.toFixed(2)}</td>
                <td class="text-right text-danger">${prod.total_loss_qty.toFixed(2)}</td>
                <td class="text-right ${net_class}">${format_currency(net_value)}</td>
            </tr>
        `;
    });
    
    html += `
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    container.html(html);
    
    // Add refresh button
    container.prepend(`
        <button class="btn btn-default btn-sm float-right" onclick="load_variance_dashboard()">
            <i class="fa fa-refresh"></i> Refresh
        </button>
    `);
}

function format_currency(value) {
    return frappe.format(value, {fieldtype: 'Currency'});
}

// Add to global scope
window.load_variance_dashboard = load_variance_dashboard;
