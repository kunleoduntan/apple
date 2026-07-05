// Copyright (c) 2026, Value Impacts Consulting and contributors
// For license information, please see license.txt

frappe.ui.form.on('Workspace Creator', {
    refresh: function(frm) {
        // Add button to scan dependencies
        if (frm.doc.workspace_json && !frm.is_new()) {
            frm.add_custom_button(__('Scan Dependencies'), function() {
                scan_dependencies(frm);
            }, __('Actions'));
            
            frm.add_custom_button(__('Preview Structure'), function() {
                preview_workspace(frm);
            }, __('Actions'));
        }
    },
    
    workspace_json: function(frm) {
        // Auto-validate JSON syntax on change
        if (frm.doc.workspace_json) {
            validate_json(frm);
        }
    }
});

function validate_json(frm) {
    frappe.call({
        method: 'apple.apple.doctype.workspace_creator.workspace_creator.validate_workspace_json_syntax',
        args: {
            json_str: frm.doc.workspace_json
        },
        callback: function(r) {
            if (r.message.valid) {
                frappe.show_alert({
                    message: __('JSON syntax is valid'),
                    indicator: 'green'
                }, 3);
            } else {
                frappe.show_alert({
                    message: __('Invalid JSON: {0}', [r.message.error]),
                    indicator: 'red'
                }, 5);
            }
        }
    });
}

function preview_workspace(frm) {
    frappe.call({
        method: 'apple.apple.doctype.workspace_creator.workspace_creator.preview_workspace_json',
        args: {
            json_str: frm.doc.workspace_json
        },
        callback: function(r) {
            if (r.message.error) {
                frappe.msgprint({
                    title: __('Error'),
                    message: r.message.error,
                    indicator: 'red'
                });
                return;
            }
            
            let preview = r.message;
            let html = `
                <div style="padding: 15px;">
                    <h4>Structure Type: <span class="text-primary">${preview.structure_type}</span></h4>
                    <hr>
            `;
            
            if (preview.structure_type === 'single_workspace') {
                html += `
                    <table class="table table-bordered">
                        <tr><th>Workspace Name</th><td>${preview.workspace_name}</td></tr>
                        <tr><th>Module</th><td>${preview.module}</td></tr>
                        <tr><th>Category</th><td>${preview.category}</td></tr>
                        <tr><th>Shortcuts</th><td>${preview.shortcut_count}</td></tr>
                        <tr><th>Charts</th><td>${preview.chart_count}</td></tr>
                        <tr><th>Cards</th><td>${preview.card_count}</td></tr>
                    </table>
                `;
            } else if (preview.structure_type === 'multiple_workspaces') {
                html += `
                    <p><strong>Total Workspaces:</strong> ${preview.workspace_count}</p>
                    <p><strong>Workspace Names:</strong></p>
                    <ul>
                        ${preview.workspace_names.map(name => `<li>${name}</li>`).join('')}
                    </ul>
                    <p><strong>Modules:</strong> ${preview.modules.join(', ')}</p>
                `;
            }
            
            html += '</div>';
            
            frappe.msgprint({
                title: __('Workspace Preview'),
                message: html,
                indicator: 'blue',
                wide: true
            });
        }
    });
}

function scan_dependencies(frm) {
    frappe.show_alert({
        message: __('Scanning dependencies...'),
        indicator: 'blue'
    }, 3);
    
    frappe.call({
        method: 'apple.apple.doctype.workspace_creator.workspace_creator.scan_workspace_dependencies',
        args: {
            json_str: frm.doc.workspace_json
        },
        callback: function(r) {
            if (r.message.error) {
                frappe.msgprint({
                    title: __('Error'),
                    message: r.message.error,
                    indicator: 'red'
                });
                return;
            }
            
            display_dependencies(r.message);
        }
    });
}

function display_dependencies(deps) {
    let html = `
        <div style="padding: 15px;">
            <h3>Dependency Scan Results</h3>
            <div class="row" style="margin-bottom: 20px;">
                <div class="col-sm-6">
                    <div class="alert ${deps.summary.ready_to_create ? 'alert-success' : 'alert-warning'}">
                        <strong>Status:</strong> ${deps.summary.ready_to_create ? 
                            '✓ Ready to create workspace!' : 
                            '⚠ Missing dependencies found'}
                        <br>
                        <strong>Existing:</strong> ${deps.summary.total_existing} items
                        <br>
                        <strong>Missing:</strong> ${deps.summary.total_missing} items
                    </div>
                </div>
            </div>
    `;
    
    // Missing DocTypes
    if (deps.doctypes.missing.length > 0) {
        html += `
            <div class="alert alert-danger">
                <h4>❌ Missing DocTypes (${deps.doctypes.missing.length})</h4>
                <table class="table table-sm">
                    <thead>
                        <tr><th>Label</th><th>DocType Name</th><th>Action</th></tr>
                    </thead>
                    <tbody>
        `;
        deps.doctypes.missing.forEach(dt => {
            html += `
                <tr>
                    <td>${dt.label}</td>
                    <td><code>${dt.name}</code></td>
                    <td><button class="btn btn-xs btn-primary" onclick="window.open('/app/doctype-creator', '_blank')">Create</button></td>
                </tr>
            `;
        });
        html += `
                    </tbody>
                </table>
            </div>
        `;
    }
    
    // Missing Reports
    if (deps.reports.missing.length > 0) {
        html += `
            <div class="alert alert-danger">
                <h4>❌ Missing Reports (${deps.reports.missing.length})</h4>
                <table class="table table-sm">
                    <thead>
                        <tr><th>Label</th><th>Report Name</th><th>Action</th></tr>
                    </thead>
                    <tbody>
        `;
        deps.reports.missing.forEach(rpt => {
            html += `
                <tr>
                    <td>${rpt.label}</td>
                    <td><code>${rpt.name}</code></td>
                    <td><button class="btn btn-xs btn-primary" onclick="frappe.set_route('Form', 'Report', 'new-report-1')">Create</button></td>
                </tr>
            `;
        });
        html += `
                    </tbody>
                </table>
            </div>
        `;
    }
    
    // Missing Charts
    if (deps.charts.missing.length > 0) {
        html += `
            <div class="alert alert-danger">
                <h4>❌ Missing Charts (${deps.charts.missing.length})</h4>
                <table class="table table-sm">
                    <thead>
                        <tr><th>Label</th><th>Chart Name</th><th>Action</th></tr>
                    </thead>
                    <tbody>
        `;
        deps.charts.missing.forEach(chart => {
            html += `
                <tr>
                    <td>${chart.label}</td>
                    <td><code>${chart.name}</code></td>
                    <td><button class="btn btn-xs btn-primary" onclick="frappe.set_route('Form', 'Dashboard Chart', 'new-dashboard-chart-1')">Create</button></td>
                </tr>
            `;
        });
        html += `
                    </tbody>
                </table>
            </div>
        `;
    }
    
    // Existing DocTypes
    if (deps.doctypes.existing.length > 0) {
        html += `
            <div class="alert alert-success">
                <h4>✓ Existing DocTypes (${deps.doctypes.existing.length})</h4>
                <ul>
                    ${deps.doctypes.existing.map(dt => `<li>${dt.label}: <code>${dt.name}</code></li>`).join('')}
                </ul>
            </div>
        `;
    }
    
    // Existing Reports
    if (deps.reports.existing.length > 0) {
        html += `
            <div class="alert alert-success">
                <h4>✓ Existing Reports (${deps.reports.existing.length})</h4>
                <ul>
                    ${deps.reports.existing.map(rpt => `<li>${rpt.label}: <code>${rpt.name}</code></li>`).join('')}
                </ul>
            </div>
        `;
    }
    
    // Existing Charts
    if (deps.charts.existing.length > 0) {
        html += `
            <div class="alert alert-success">
                <h4>✓ Existing Charts (${deps.charts.existing.length})</h4>
                <ul>
                    ${deps.charts.existing.map(chart => `<li>${chart.label}: <code>${chart.name}</code></li>`).join('')}
                </ul>
            </div>
        `;
    }
    
    html += '</div>';
    
    let dialog = new frappe.ui.Dialog({
        title: __('Dependency Scan Results'),
        fields: [
            {
                fieldtype: 'HTML',
                fieldname: 'dependency_html',
                options: html
            }
        ],
        size: 'extra-large',
        primary_action_label: __('Close'),
        primary_action: function() {
            dialog.hide();
        }
    });
    
    dialog.show();
}