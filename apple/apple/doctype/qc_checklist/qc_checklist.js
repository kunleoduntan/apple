// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt

// ═══════════════════════════════════════════════════════════
// ✅ QC CHECKLIST - PROFESSIONAL UI
// Clean, insightful quality control with test metrics
// ═══════════════════════════════════════════════════════════

const QC_STYLE = {
    // Professional color palette
    pass_bg: '#d1fae5',
    fail_bg: '#fee2e2',
    pending_bg: '#fef3c7',
    info_bg: '#e0e7ff',
    
     // Table styling
    row1: '#ffffff',
    row2: '#f9fbfd',
    table_border: '#c7ddff',
    table_header_bg: '#f0f6ff',
    table_header_text: '#1e3a8a',
    
    // Border colors
    border_color: '#d1d5db',
    section_border: '#e5e7eb',
    
    // Status colors
    status: {
        passed: '#10b981',
        failed: '#dc2626',
        pending: '#f59e0b',
        critical: '#991b1b'
    }
};

const QC_ICONS = {
    checklist: '✅',
    pass: '✓',
    fail: '✗',
    pending: '⏳',
    critical: '🔴',
    camera: '📸',
    report: '📊'
};

frappe.ui.form.on('QC Checklist', {
    onload: function(frm) {
        apply_qc_professional_styling(frm);
    },
    
    refresh: function(frm) {
        apply_qc_professional_styling(frm);
        add_qc_metrics_cards(frm);
        apply_qc_table_styling(frm);
        setup_qc_custom_buttons(frm);
        calculate_overall_status(frm);
        
        if (frm.doc.production) {
            show_production_info(frm);
        }
    },
    
    template: function(frm) {
        if (frm.doc.template) {
            load_template_items(frm);
        }
    },
    
    production: function(frm) {
        if (frm.doc.production) {
            frappe.db.get_value('Production', frm.doc.production, 'finished_item', (r) => {
                frappe.show_alert({
                    message: __('QC for: {0}', [r.finished_item]),
                    indicator: 'blue'
                });
            });
        }
    }
});

frappe.ui.form.on('QC Checklist Item', {
    status: function(frm, cdt, cdn) {
        let row = locals[cdt][cdn];
        
        // Auto-set result based on status
        if (row.status === 'Passed' && !row.result) {
            frappe.model.set_value(cdt, cdn, 'result', 'OK');
        }
        
        calculate_overall_status(frm);
        
        // Update metrics cards
        if ($('.qc-metrics-cards').length) {
            add_qc_metrics_cards(frm);
        }
    },
    
    items_add: function(frm) {
        calculate_overall_status(frm);
    },
    
    items_remove: function(frm) {
        calculate_overall_status(frm);
    }
});

// ═══════════════════════════════════════════════════════════
// 🎨 PROFESSIONAL STYLING
// ═══════════════════════════════════════════════════════════

function apply_qc_professional_styling(frm) {
    setTimeout(() => {
        style_qc_header_badge(frm);
        style_qc_key_fields(frm);
        apply_qc_section_styling(frm);
    }, 200);
}

function style_qc_header_badge(frm) {
    const status = frm.doc.overall_status || 'Pending';
    const statusConfig = {
        'Pending': { color: '#f59e0b', bg: '#fef3c7', icon: '⏳' },
        'Passed': { color: '#10b981', bg: '#d1fae5', icon: '✅' },
        'Failed': { color: '#dc2626', bg: '#fee2e2', icon: '❌' },
        'In Progress': { color: '#3b82f6', bg: '#dbeafe', icon: '🔄' }
    };
    
    const config = statusConfig[status] || statusConfig['Pending'];
    
    $('.custom-qc-badge').remove();
    const badge = $(`
        <div class="custom-qc-badge" style="
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 6px 14px;
            border-radius: 20px;
            font-weight: 700;
            font-size: 13px;
            color: ${config.color};
            background: ${config.bg};
            margin-left: 12px;
            box-shadow: 0 2px 8px ${config.color}30;
            border: 2px solid ${config.color}40;
            letter-spacing: 0.3px;">
            <span style="font-size: 16px;">${config.icon}</span>
            <span>${status.toUpperCase()}</span>
        </div>
    `);
    
    const title = $('.page-title');
    if (title.length && !title.find('.custom-qc-badge').length) {
        title.append(badge);
    }
    
    $('.page-head').css({
        'border-bottom': `3px solid ${config.color}`,
        'box-shadow': `0 2px 8px ${config.color}20`
    });
}

function style_qc_key_fields(frm) {
    const fieldStyles = {
        'overall_status': { 
            bg: frm.doc.overall_status === 'Passed' ? QC_STYLE.pass_bg : 
                frm.doc.overall_status === 'Failed' ? QC_STYLE.fail_bg : QC_STYLE.pending_bg,
            border: frm.doc.overall_status === 'Passed' ? QC_STYLE.status.passed : 
                    frm.doc.overall_status === 'Failed' ? QC_STYLE.status.failed : QC_STYLE.status.pending
        }
    };
    
    Object.keys(fieldStyles).forEach(fieldname => {
        if (frm.fields_dict[fieldname] && frm.fields_dict[fieldname].$input) {
            frm.fields_dict[fieldname].$input.css({
                'background-color': fieldStyles[fieldname].bg,
                'border': `2px solid ${fieldStyles[fieldname].border}`,
                'border-radius': '8px',
                'padding': '12px',
                'font-size': '16px',
                'font-weight': '700',
                'text-align': 'center',
                'transition': 'all 0.3s ease'
            });
        }
    });
}

function apply_qc_section_styling(frm) {
    setTimeout(() => {
        if (!frm.fields_dict) return;
        
        Object.keys(frm.fields_dict).forEach(fieldname => {
            const field = frm.fields_dict[fieldname];
            if (!field || field.df.fieldtype !== 'Section Break') return;
            if (!field.df.label) return;
            
            const label = field.df.label.toLowerCase();
            let sectionColor = '#6b7280';
            
            if (label.includes('test') || label.includes('check')) sectionColor = '#10b981';
            if (label.includes('result') || label.includes('status')) sectionColor = '#3b82f6';
            if (label.includes('photo') || label.includes('image')) sectionColor = '#8b5cf6';
            
            const $wrapper = $(field.wrapper);
            const $label = $wrapper.find('.form-section-heading, .section-head');
            
            if ($label.length) {
                $label.css({
                    'background': `linear-gradient(135deg, ${sectionColor}15 0%, ${sectionColor}08 100%)`,
                    'border-left': `4px solid ${sectionColor}`,
                    'border-radius': '8px',
                    'padding': '12px 16px',
                    'font-weight': '700',
                    'font-size': '13px',
                    'color': sectionColor,
                    'letter-spacing': '0.3px',
                    'text-transform': 'uppercase',
                    'box-shadow': '0 2px 4px rgba(0, 0, 0, 0.05)',
                    'margin-bottom': '16px'
                });
            }
        });
    }, 250);
}

// ═══════════════════════════════════════════════════════════
// 📊 QC METRICS CARDS
// ═══════════════════════════════════════════════════════════

function add_qc_metrics_cards(frm) {
    if (!frm.doc.items || frm.doc.items.length === 0) return;
    
    $('.qc-metrics-cards').remove();
    
    // Calculate metrics
    const total_checks = frm.doc.items.length;
    const passed_checks = frm.doc.items.filter(i => i.status === 'Passed').length;
    const failed_checks = frm.doc.items.filter(i => i.status === 'Failed').length;
    const pending_checks = frm.doc.items.filter(i => i.status === 'Pending').length;
    const critical_failures = frm.doc.items.filter(i => i.status === 'Failed' && i.severity === 'Critical').length;
    
    const pass_rate = total_checks > 0 ? ((passed_checks / total_checks) * 100).toFixed(1) : 0;
    const completion_rate = total_checks > 0 ? (((passed_checks + failed_checks) / total_checks) * 100).toFixed(1) : 0;
    
    const metricsCards = $(`
        <div class="qc-metrics-cards" style="
            background: white;
            border: 1px solid ${QC_STYLE.border_color};
            border-radius: 12px;
            padding: 20px;
            margin: 20px 0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);">
            
            <!-- Header -->
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 2px solid ${QC_STYLE.section_border};">
                <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #1e293b; display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 20px;">${QC_ICONS.report}</span>
                    Quality Control Metrics
                </h3>
                <span style="font-size: 12px; color: #64748b; font-weight: 600;">
                    ${total_checks} Total Checks
                </span>
            </div>
            
            <!-- Metrics Grid -->
            <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; margin-bottom: 16px;">
                
                <!-- Total Checks -->
                <div class="metric-card" style="
                    background: ${QC_STYLE.info_bg};
                    border: 1.5px solid #bfdbfe;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;
                    cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">${QC_ICONS.checklist}</span>
                        <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Total</span>
                    </div>
                    <div style="font-size: 28px; font-weight: 800; color: #1e40af; margin-bottom: 4px;">
                        ${total_checks}
                    </div>
                    <div style="font-size: 10px; color: #64748b; font-weight: 500;">
                        Checks
                    </div>
                </div>
                
                <!-- Passed Checks -->
                <div class="metric-card" style="
                    background: ${QC_STYLE.pass_bg};
                    border: 1.5px solid #86efac;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;
                    cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px; color: #10b981;">✓</span>
                        <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Passed</span>
                    </div>
                    <div style="font-size: 28px; font-weight: 800; color: #065f46; margin-bottom: 4px;">
                        ${passed_checks}
                    </div>
                    <div style="font-size: 10px; color: #064e3b; font-weight: 500;">
                        ${total_checks > 0 ? ((passed_checks/total_checks)*100).toFixed(0) : 0}% of total
                    </div>
                </div>
                
                <!-- Failed Checks -->
                <div class="metric-card" style="
                    background: ${QC_STYLE.fail_bg};
                    border: 1.5px solid #fca5a5;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;
                    cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px; color: #dc2626;">✗</span>
                        <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Failed</span>
                    </div>
                    <div style="font-size: 28px; font-weight: 800; color: #991b1b; margin-bottom: 4px;">
                        ${failed_checks}
                    </div>
                    <div style="font-size: 10px; color: #7f1d1d; font-weight: 500;">
                        ${critical_failures} critical
                    </div>
                </div>
                
                <!-- Pending Checks -->
                <div class="metric-card" style="
                    background: ${QC_STYLE.pending_bg};
                    border: 1.5px solid #fde68a;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;
                    cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">${QC_ICONS.pending}</span>
                        <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Pending</span>
                    </div>
                    <div style="font-size: 28px; font-weight: 800; color: #92400e; margin-bottom: 4px;">
                        ${pending_checks}
                    </div>
                    <div style="font-size: 10px; color: #78350f; font-weight: 500;">
                        Remaining
                    </div>
                </div>
                
                <!-- Pass Rate -->
                <div class="metric-card" style="
                    background: linear-gradient(135deg, #f0f6ff 0%, #e0e7ff 100%);
                    border: 2px solid ${pass_rate >= 95 ? '#10b981' : pass_rate >= 80 ? '#f59e0b' : '#dc2626'};
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;
                    cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">📈</span>
                        <span style="font-size: 11px; color: ${pass_rate >= 95 ? '#065f46' : pass_rate >= 80 ? '#92400e' : '#991b1b'}; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Pass Rate</span>
                    </div>
                    <div style="font-size: 28px; font-weight: 900; color: ${pass_rate >= 95 ? '#10b981' : pass_rate >= 80 ? '#f59e0b' : '#dc2626'}; margin-bottom: 4px;">
                        ${pass_rate}%
                    </div>
                    <div style="font-size: 10px; color: #64748b; font-weight: 600;">
                        ${pass_rate >= 95 ? '✅ Excellent' : pass_rate >= 80 ? '⚠️ Good' : '❌ Poor'}
                    </div>
                </div>
            </div>
            
            <!-- Progress Bar -->
            <div style="margin-bottom: 16px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <span style="font-size: 12px; color: #64748b; font-weight: 600;">Inspection Progress</span>
                    <span style="font-size: 12px; color: #1e293b; font-weight: 700;">${completion_rate}% Complete</span>
                </div>
                <div style="
                    background: #f1f5f9;
                    border-radius: 20px;
                    height: 24px;
                    overflow: hidden;
                    position: relative;
                    border: 1px solid ${QC_STYLE.border_color};">
                    
                    <!-- Passed Section -->
                    <div style="
                        background: linear-gradient(90deg, #10b981 0%, #34d399 100%);
                        height: 100%;
                        width: ${(passed_checks/total_checks)*100}%;
                        float: left;
                        transition: width 0.5s ease;"></div>
                    
                    <!-- Failed Section -->
                    <div style="
                        background: linear-gradient(90deg, #dc2626 0%, #ef4444 100%);
                        height: 100%;
                        width: ${(failed_checks/total_checks)*100}%;
                        float: left;
                        transition: width 0.5s ease;"></div>
                    
                    <!-- Progress Text -->
                    <div style="
                        position: absolute;
                        top: 50%;
                        left: 50%;
                        transform: translate(-50%, -50%);
                        font-size: 11px;
                        font-weight: 700;
                        color: ${completion_rate > 50 ? 'white' : '#1e293b'};
                        text-shadow: 0 1px 2px rgba(0,0,0,0.3);">
                        ${passed_checks} Passed • ${failed_checks} Failed • ${pending_checks} Pending
                    </div>
                </div>
            </div>
            
            <!-- Severity Breakdown -->
            ${get_severity_breakdown(frm)}
            
            <!-- Quick Actions -->
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 16px; padding-top: 16px; border-top: 1px solid ${QC_STYLE.section_border};">
                <button class="btn btn-sm btn-success btn-block" onclick="pass_all_items(cur_frm)" style="border-radius: 6px; font-weight: 600;">
                    ✓ Pass All Pending
                </button>
                <button class="btn btn-sm btn-primary btn-block" onclick="open_camera_interface(cur_frm)" style="border-radius: 6px; font-weight: 600;">
                    ${QC_ICONS.camera} Capture Photos
                </button>
                <button class="btn btn-sm btn-default btn-block" onclick="generate_qc_report(cur_frm)" style="border-radius: 6px; font-weight: 600;">
                    📄 Generate Report
                </button>
            </div>
        </div>
    `);
    
    // Add hover effects
    metricsCards.find('.metric-card').on('mouseenter', function() {
        $(this).css({
            'transform': 'translateY(-2px)',
            'box-shadow': '0 4px 12px rgba(0, 0, 0, 0.12)'
        });
    }).on('mouseleave', function() {
        $(this).css({
            'transform': 'translateY(0)',
            'box-shadow': 'none'
        });
    });
    
    $('.form-layout:first').prepend(metricsCards);
}

function get_severity_breakdown(frm) {
    if (!frm.doc.items || frm.doc.items.length === 0) return '';
    
    const critical = frm.doc.items.filter(i => i.severity === 'Critical').length;
    const major = frm.doc.items.filter(i => i.severity === 'Major').length;
    const minor = frm.doc.items.filter(i => i.severity === 'Minor').length;
    
    if (critical === 0 && major === 0 && minor === 0) return '';
    
    return `
        <div style="background: #f8fafc; border-radius: 10px; padding: 14px; margin-bottom: 16px;">
            <div style="font-size: 12px; color: #64748b; font-weight: 600; margin-bottom: 10px;">Severity Distribution</div>
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
                ${critical > 0 ? `
                    <div style="text-align: center;">
                        <div style="font-size: 20px; font-weight: 800; color: #991b1b;">${critical}</div>
                        <div style="font-size: 10px; color: #64748b;">🔴 Critical</div>
                    </div>
                ` : ''}
                ${major > 0 ? `
                    <div style="text-align: center;">
                        <div style="font-size: 20px; font-weight: 800; color: #dc2626;">${major}</div>
                        <div style="font-size: 10px; color: #64748b;">🟠 Major</div>
                    </div>
                ` : ''}
                ${minor > 0 ? `
                    <div style="text-align: center;">
                        <div style="font-size: 20px; font-weight: 800; color: #f59e0b;">${minor}</div>
                        <div style="font-size: 10px; color: #64748b;">🟡 Minor</div>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
}

// ═══════════════════════════════════════════════════════════
// 📋 TABLE STYLING
// ═══════════════════════════════════════════════════════════

function apply_qc_table_styling(frm) {
    setTimeout(() => {
        if (!frm.fields_dict.items) return;
        
        const grid = frm.fields_dict.items.grid;
        if (!grid) return;
        
        // Style table header
        grid.wrapper.find('.grid-heading-row').css({
            'background': QC_STYLE.table_header_bg,
            'color': QC_STYLE.table_header_text,
            'font-weight': '700',
            'text-transform': 'uppercase',
            'font-size': '11px',
            'letter-spacing': '0.5px',
            'padding': '14px 8px',
            'border-radius': '8px 8px 0 0',
            'box-shadow': '0 2px 4px rgba(0, 0, 0, 0.08)'
        });
        
        // Ensure header text is visible
        grid.wrapper.find('.grid-heading-row .col, .grid-heading-row div, .grid-heading-row span').css({
            'color': QC_STYLE.table_header_text + ' !important',
            'font-weight': '700'
        });
        
        // Add borders to header cells
        grid.wrapper.find('.grid-heading-row .col').css({
            'border-right': `1px solid rgba(30, 58, 138, 0.1)`,
            'padding': '12px 8px'
        });
        
        // Style table rows with status-based colors
        grid.wrapper.find('.grid-row').each((i, row) => {
            const $row = $(row);
            const rowData = grid.grid_rows[i];
            const status = rowData ? rowData.doc.status : null;
            
            let bgColor = i % 2 === 0 ? QC_STYLE.row1 : QC_STYLE.row2;
            let borderColor = QC_STYLE.table_border;
            
            if (status === 'Passed') {
                bgColor = i % 2 === 0 ? '#f0fdf4' : '#dcfce7';
                borderColor = '#86efac';
            } else if (status === 'Failed') {
                bgColor = i % 2 === 0 ? '#fef2f2' : '#fee2e2';
                borderColor = '#fca5a5';
            } else if (status === 'Pending') {
                bgColor = i % 2 === 0 ? '#fffbeb' : '#fef3c7';
                borderColor = '#fde68a';
            }
            
            $row.css({
                'background-color': bgColor,
                'transition': 'all 0.2s ease',
                'border-bottom': `1px solid ${borderColor}`,
                'border-left': `1px solid ${borderColor}`,
                'border-right': `1px solid ${borderColor}`
            });
            
            $row.find('.col').css({
                'border-right': `1px solid ${borderColor}`,
                'padding': '10px 8px'
            });
            
            $row.find('.col:last-child').css({
                'border-right': 'none'
            });
            
            $row.hover(
                function() {
                    $(this).css({
                        'transform': 'scale(1.01)',
                        'box-shadow': '0 2px 8px rgba(0, 0, 0, 0.1)',
                        'z-index': '10'
                    });
                },
                function() {
                    $(this).css({
                        'transform': 'scale(1)',
                        'box-shadow': 'none',
                        'z-index': '1'
                    });
                }
            );
        });
        
        // Style grid container
        grid.wrapper.css({
            'border': `1px solid ${QC_STYLE.table_border}`,
            'border-radius': '8px',
            'overflow': 'hidden',
            'box-shadow': '0 1px 3px rgba(0, 0, 0, 0.08)',
            'margin-bottom': '16px'
        });
        
        grid.wrapper.find('.grid-body').css({
            'border-top': `2px solid ${QC_STYLE.table_border}`
        });
    }, 200);
}

// ═══════════════════════════════════════════════════════════
// 🔧 CORE FUNCTIONS
// ═══════════════════════════════════════════════════════════

function load_template_items(frm) {
    frappe.call({
        method: 'frappe.client.get',
        args: {
            doctype: 'QC Checklist Template',
            name: frm.doc.template
        },
        callback: function(r) {
            if (r.message && r.message.items) {
                frm.clear_table('items');
                
                r.message.items.forEach(item => {
                    let row = frm.add_child('items');
                    row.parameter = item.parameter;
                    row.acceptance_criteria = item.acceptance_criteria;
                    row.severity = item.severity;
                    row.status = 'Pending';
                });
                
                frm.refresh_field('items');
                calculate_overall_status(frm);
                add_qc_metrics_cards(frm);
            }
        }
    });
}

function calculate_overall_status(frm) {
    if (!frm.doc.items || frm.doc.items.length === 0) {
        frm.set_value('overall_status', 'Pending');
        return;
    }
    
    let all_checked = frm.doc.items.every(item => item.status !== 'Pending');
    let any_failed = frm.doc.items.some(item => item.status === 'Failed');
    let any_critical_failed = frm.doc.items.some(
        item => item.status === 'Failed' && item.severity === 'Critical'
    );
    
    if (!all_checked) {
        frm.set_value('overall_status', 'Pending');
    } else if (any_critical_failed || any_failed) {
        frm.set_value('overall_status', 'Failed');
    } else {
        frm.set_value('overall_status', 'Passed');
    }
    
    // Update badge
    setTimeout(() => {
        style_qc_header_badge(frm);
    }, 100);
}

function show_production_info(frm) {
    frappe.call({
        method: 'frappe.client.get_value',
        args: {
            doctype: 'Production',
            filters: { name: frm.doc.production },
            fieldname: ['finished_item', 'planned_qty', 'status']
        },
        callback: function(r) {
            if (r.message) {
                $('.production-info-card').remove();
                
                const infoCard = $(`
                    <div class="production-info-card" style="
                        background: linear-gradient(135deg, #f0f6ff 0%, #e0e7ff 100%);
                        border: 1.5px solid #a5b4fc;
                        border-radius: 12px;
                        padding: 16px;
                        margin: 20px 0;
                        box-shadow: 0 2px 8px rgba(99, 102, 241, 0.15);">
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <div>
                                <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">PRODUCTION ORDER</div>
                                <div style="font-size: 16px; font-weight: 800; color: #4f46e5; margin-bottom: 2px;">${frm.doc.production}</div>
                                <div style="font-size: 13px; color: #64748b;">${r.message.finished_item} • ${r.message.planned_qty} units</div>
                            </div>
                            <div style="text-align: right;">
                                <div style="background: white; border-radius: 8px; padding: 8px 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                                    <div style="font-size: 10px; color: #64748b; margin-bottom: 2px;">Status</div>
                                    <div style="font-size: 13px; font-weight: 700; color: #4f46e5;">${r.message.status}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                `);
                
                $('.form-layout:first').prepend(infoCard);
            }
        }
    });
}

// ═══════════════════════════════════════════════════════════
// 🛠️ CUSTOM BUTTONS & ACTIONS
// ═══════════════════════════════════════════════════════════

function setup_qc_custom_buttons(frm) {
    frm.page.clear_custom_buttons();
    
    if (frm.doc.docstatus === 0) {
        frm.add_custom_button(__('Pass All Pending'), function() {
            pass_all_items(frm);
        }).css({
            'background': 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
            'color': 'white',
            'font-weight': '700',
            'border': 'none',
            'border-radius': '8px',
            'padding': '6px 14px'
        });
        
        frm.add_custom_button(__('Capture Photos'), function() {
            open_camera_interface(frm);
        });
        
        frm.add_custom_button(__('Generate Report'), function() {
            generate_qc_report(frm);
        });
    }
}

window.pass_all_items = function(frm) {
    const pending = frm.doc.items.filter(i => i.status === 'Pending').length;
    
    if (pending === 0) {
        frappe.msgprint({
            title: __('No Pending Items'),
            message: __('All items have already been checked.'),
            indicator: 'blue'
        });
        return;
    }
    
    frappe.confirm(
        __('Mark all {0} pending items as Passed?', [pending]),
        function() {
            frm.doc.items.forEach(item => {
                if (item.status === 'Pending') {
                    frappe.model.set_value(item.doctype, item.name, 'status', 'Passed');
                    frappe.model.set_value(item.doctype, item.name, 'result', 'OK');
                }
            });
            
            frm.refresh_field('items');
            calculate_overall_status(frm);
            
            frappe.show_alert({
                message: __('✅ All {0} items marked as Passed', [pending]),
                indicator: 'green'
            }, 5);
        }
    );
};

window.open_camera_interface = function(frm) {
    let dialog = new frappe.ui.Dialog({
        title: __('📸 Capture QC Photos'),
        size: 'large',
        fields: [
            {
                fieldtype: 'Select',
                fieldname: 'parameter',
                label: __('Select Parameter'),
                options: frm.doc.items.map(i => i.parameter),
                reqd: 1
            },
            {
                fieldtype: 'HTML',
                fieldname: 'camera_html'
            }
        ]
    });
    
    let camera_html = `
        <div class="camera-interface" style="
            background: #1e293b;
            border-radius: 12px;
            padding: 20px;
            margin-top: 16px;">
            <video id="qc-camera" width="100%" style="border-radius: 8px; max-height: 400px;" autoplay></video>
            <div class="camera-controls" style="margin-top: 16px; text-align: center;">
                <button class="btn btn-primary btn-lg" onclick="capturePhoto()" style="
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    border: none;
                    padding: 12px 32px;
                    border-radius: 10px;
                    font-weight: 700;
                    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);">
                    <i class="fa fa-camera"></i> Capture Photo
                </button>
            </div>
            <canvas id="qc-canvas" style="display:none;"></canvas>
        </div>
    `;
    
    dialog.fields_dict.camera_html.$wrapper.html(camera_html);
    dialog.show();
    
    setTimeout(() => {
        initializeCamera();
    }, 500);
};

function initializeCamera() {
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        .then(function(stream) {
            let video = document.getElementById('qc-camera');
            if (video) {
                video.srcObject = stream;
            }
        })
        .catch(function(err) {
            frappe.msgprint({
                title: __('Camera Error'),
                message: __('Camera not available: {0}', [err.message]),
                indicator: 'red'
            });
        });
}

window.capturePhoto = function() {
    let video = document.getElementById('qc-camera');
    let canvas = document.getElementById('qc-canvas');
    
    if (!video || !canvas) return;
    
    let context = canvas.getContext('2d');
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0);
    
    canvas.toBlob(function(blob) {
        let file = new File([blob], 'qc-photo-' + Date.now() + '.jpg', {type: 'image/jpeg'});
        
        frappe.show_alert({
            message: __('📸 Photo captured successfully!'),
            indicator: 'green'
        }, 3);
        
        // TODO: Upload file logic
        console.log('Photo captured:', file);
    }, 'image/jpeg', 0.95);
};

window.generate_qc_report = function(frm) {
    if (!frm.doc.items || frm.doc.items.length === 0) {
        frappe.msgprint({
            title: __('No Data'),
            message: __('Please add checklist items before generating report.'),
            indicator: 'orange'
        });
        return;
    }
    
    frappe.show_alert({
        message: __('🔄 Generating AI-powered QC report...'),
        indicator: 'blue'
    });
    
    frappe.call({
        method: 'apple.apple.doctype.qc_checklist.qc_checklist.generate_qc_report',
        args: {
            qc_checklist_name: frm.doc.name
        },
        freeze: true,
        freeze_message: __('Analyzing quality data and generating comprehensive report...'),
        callback: function(r) {
            if (r.message && r.message.success) {
                show_qc_report_dialog(r.message);
            } else {
                frappe.msgprint({
                    title: __('Error'),
                    message: __('Failed to generate report. Please try again.'),
                    indicator: 'red'
                });
            }
        }
    });
};

function show_qc_report_dialog(report_data) {
    let dialog = new frappe.ui.Dialog({
        title: __('📊 AI-Powered Quality Control Report'),
        size: 'extra-large',
        fields: [
            {
                fieldtype: 'HTML',
                fieldname: 'report_html'
            }
        ],
        primary_action_label: __('📥 Download PDF'),
        primary_action: function() {
            download_qc_report_pdf(report_data.data.qc_checklist.name);
        },
        secondary_action_label: __('🖨️ Print'),
        secondary_action: function() {
            print_qc_report(report_data.html);
        }
    });
    
    // Add custom CSS for the dialog
    dialog.fields_dict.report_html.$wrapper.html(`
        <div style="max-height: 600px; overflow-y: auto; padding: 20px; background: #f5f7fa;">
            ${report_data.html}
        </div>
    `);
    
    dialog.show();
    dialog.$wrapper.find('.modal-dialog').css('max-width', '95vw');
}

function download_qc_report_pdf(qc_checklist_name) {
    frappe.show_alert({
        message: __('📥 Preparing PDF download...'),
        indicator: 'blue'
    });
    
    frappe.call({
        method: 'apple.apple.doctype.qc_checklist.qc_checklist.export_qc_report_pdf',
        args: {
            qc_checklist_name: qc_checklist_name
        },
        freeze: true,
        freeze_message: __('Generating PDF...'),
        callback: function(r) {
            if (r.message && r.message.success) {
                // Create download link
                const blob = new Blob([r.message.pdf], { type: 'application/pdf' });
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = r.message.filename;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);
                
                frappe.show_alert({
                    message: __('✅ PDF downloaded successfully'),
                    indicator: 'green'
                }, 3);
            } else {
                frappe.msgprint({
                    title: __('Error'),
                    message: __('Failed to generate PDF: {0}', [r.message.error || 'Unknown error']),
                    indicator: 'red'
                });
            }
        }
    });
}

function print_qc_report(html) {
    // Open print dialog with the HTML report
    const printWindow = window.open('', '_blank');
    printWindow.document.write(html);
    printWindow.document.close();
    
    // Wait for content to load then print
    printWindow.onload = function() {
        printWindow.print();
    };
}

console.log('✅ QC Checklist - Professional UI Loaded!');