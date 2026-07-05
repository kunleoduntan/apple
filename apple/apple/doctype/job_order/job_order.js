// ═══════════════════════════════════════════════════════════
// 🏭 JOB ORDER - COMPLETE CLIENT SCRIPTS
// File: job_order.js
// Professional shop floor execution interface
// ═══════════════════════════════════════════════════════════

const JO_STYLE = {
    // Professional color palette
    primary_bg: '#eafaf0',
    secondary_bg: '#eef7ff',
    tertiary_bg: '#f6f0ff',
    warning_bg: '#fff7e0',
    danger_bg: '#fee2e2',
    
    // Table styling
    row1: '#ffffff',
    row2: '#f9fbfd',
    table_border: '#c7ddff',
    table_header_bg: '#f0f6ff',
    table_header_text: '#1e3a8a',
    
    // Status colors
    status: {
        not_started: '#94a3b8',
        in_progress: '#f59e0b',
        paused: '#ef4444',
        completed: '#10b981',
        cancelled: '#64748b'
    }
};

const JO_ICONS = {
    job_order: '🏭',
    start: '▶️',
    pause: '⏸️',
    resume: '▶️',
    complete: '✅',
    material: '📦',
    time: '⏱️',
    operator: '👷',
    report: '📊'
};

frappe.ui.form.on('Job Order', {
    onload: function(frm) {
        apply_job_order_styling(frm);
        setup_timer_display(frm);
    },
    
    refresh: function(frm) {
        apply_job_order_styling(frm);
        add_job_order_metrics(frm);
        apply_job_order_tables(frm);
        setup_custom_buttons(frm);
        update_timer_display(frm);
        
        if (frm.doc.production_order) {
            show_production_info(frm);
        }
    },
    
    production_order: function(frm) {
        if (frm.doc.production_order) {
            load_production_details(frm);
        }
    },
    
    planned_qty: function(frm) {
        calculate_progress(frm);
    },
    
    completed_qty: function(frm) {
        calculate_progress(frm);
    },
    
    rejected_qty: function(frm) {
        calculate_progress(frm);
    }
});

// ═══════════════════════════════════════════════════════════
// 🎨 PROFESSIONAL STYLING
// ═══════════════════════════════════════════════════════════

function apply_job_order_styling(frm) {
    setTimeout(() => {
        style_job_order_header(frm);
        style_key_fields(frm);
        apply_section_styling(frm);
    }, 200);
}

function style_job_order_header(frm) {
    const status = frm.doc.status || 'Not Started';
    const statusConfig = {
        'Not Started': { color: '#64748b', bg: '#f1f5f9', icon: '⚪' },
        'In Progress': { color: '#f59e0b', bg: '#fef3c7', icon: '🔵' },
        'Paused': { color: '#ef4444', bg: '#fee2e2', icon: '⏸️' },
        'Completed': { color: '#10b981', bg: '#d1fae5', icon: '✅' },
        'Cancelled': { color: '#64748b', bg: '#f1f5f9', icon: '❌' }
    };
    
    const config = statusConfig[status];
    
    $('.custom-jo-badge').remove();
    const badge = $(`
        <div class="custom-jo-badge" style="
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
    if (title.length && !title.find('.custom-jo-badge').length) {
        title.append(badge);
    }
    
    $('.page-head').css({
        'border-bottom': `3px solid ${config.color}`,
        'box-shadow': `0 2px 8px ${config.color}20`
    });
}

function style_key_fields(frm) {
    const fieldStyles = {
        'status': { 
            bg: frm.doc.status === 'Completed' ? JO_STYLE.primary_bg : 
                frm.doc.status === 'In Progress' ? JO_STYLE.warning_bg : 
                frm.doc.status === 'Paused' ? JO_STYLE.danger_bg : JO_STYLE.secondary_bg,
            border: frm.doc.status === 'Completed' ? '#10b981' : 
                    frm.doc.status === 'In Progress' ? '#f59e0b' : 
                    frm.doc.status === 'Paused' ? '#ef4444' : '#94a3b8'
        },
        'progress_percent': { bg: JO_STYLE.secondary_bg, border: '#3b82f6' },
        'total_hours': { bg: JO_STYLE.tertiary_bg, border: '#8b5cf6' }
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

function apply_section_styling(frm) {
    setTimeout(() => {
        if (!frm.fields_dict) return;
        
        Object.keys(frm.fields_dict).forEach(fieldname => {
            const field = frm.fields_dict[fieldname];
            if (!field || field.df.fieldtype !== 'Section Break') return;
            if (!field.df.label) return;
            
            const label = field.df.label.toLowerCase();
            let sectionColor = '#6b7280';
            
            if (label.includes('time') || label.includes('timing')) sectionColor = '#8b5cf6';
            if (label.includes('material')) sectionColor = '#f59e0b';
            if (label.includes('operator') || label.includes('worker')) sectionColor = '#3b82f6';
            if (label.includes('status') || label.includes('progress')) sectionColor = '#10b981';
            if (label.includes('quality') || label.includes('qc')) sectionColor = '#ef4444';
            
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
// 📊 JOB ORDER METRICS
// ═══════════════════════════════════════════════════════════

function add_job_order_metrics(frm) {
    if (frm.is_new()) return;
    
    $('.job-order-metrics').remove();
    
    const planned_qty = frm.doc.planned_qty || 0;
    const completed_qty = frm.doc.completed_qty || 0;
    const rejected_qty = frm.doc.rejected_qty || 0;
    const total_hours = frm.doc.total_hours || 0;
    const progress = frm.doc.progress_percent || 0;
    const efficiency = frm.doc.efficiency_percent || 0;
    
    const remaining_qty = planned_qty - completed_qty;
    
    const metricsCard = $(`
        <div class="job-order-metrics" style="
            background: white;
            border: 1px solid ${JO_STYLE.table_border};
            border-radius: 12px;
            padding: 20px;
            margin: 20px 0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);">
            
            <!-- Header -->
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 2px solid #e5e7eb;">
                <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #1e293b; display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 20px;">${JO_ICONS.job_order}</span>
                    Job Order Progress
                </h3>
                <span style="font-size: 12px; color: #64748b; font-weight: 600;">
                    ${frm.doc.operation_name}
                </span>
            </div>
            
            <!-- Progress Bar -->
            <div style="margin-bottom: 20px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                    <span style="font-size: 12px; color: #64748b; font-weight: 600;">Completion Progress</span>
                    <span style="font-size: 14px; color: #1e293b; font-weight: 700;">${progress.toFixed(1)}%</span>
                </div>
                <div style="
                    background: #f1f5f9;
                    border-radius: 20px;
                    height: 32px;
                    overflow: hidden;
                    position: relative;
                    border: 1px solid #cbd5e1;">
                    <div style="
                        background: linear-gradient(90deg, #10b981 0%, #34d399 100%);
                        height: 100%;
                        width: ${progress}%;
                        transition: width 1s ease;
                        display: flex;
                        align-items: center;
                        justify-content: flex-end;
                        padding-right: 12px;">
                        <span style="color: white; font-size: 12px; font-weight: 700; text-shadow: 0 1px 2px rgba(0,0,0,0.3);">
                            ${completed_qty}/${planned_qty}
                        </span>
                    </div>
                </div>
            </div>
            
            <!-- Metrics Grid -->
            <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; margin-bottom: 16px;">
                
                <!-- Planned Qty -->
                <div class="metric-card" style="
                    background: ${JO_STYLE.secondary_bg};
                    border: 1.5px solid #bfdbfe;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; margin-bottom: 8px;">Planned</div>
                    <div style="font-size: 28px; font-weight: 800; color: #1e40af;">${planned_qty}</div>
                    <div style="font-size: 10px; color: #64748b; margin-top: 4px;">Units</div>
                </div>
                
                <!-- Completed Qty -->
                <div class="metric-card" style="
                    background: ${JO_STYLE.primary_bg};
                    border: 1.5px solid #86efac;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; margin-bottom: 8px;">Completed</div>
                    <div style="font-size: 28px; font-weight: 800; color: #065f46;">${completed_qty}</div>
                    <div style="font-size: 10px; color: #064e3b; margin-top: 4px;">${progress.toFixed(0)}% done</div>
                </div>
                
                <!-- Remaining Qty -->
                <div class="metric-card" style="
                    background: ${JO_STYLE.warning_bg};
                    border: 1.5px solid #fde68a;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; margin-bottom: 8px;">Remaining</div>
                    <div style="font-size: 28px; font-weight: 800; color: #92400e;">${remaining_qty}</div>
                    <div style="font-size: 10px; color: #78350f; margin-top: 4px;">To complete</div>
                </div>
                
                <!-- Rejected Qty -->
                <div class="metric-card" style="
                    background: ${rejected_qty > 0 ? JO_STYLE.danger_bg : '#f8fafc'};
                    border: 1.5px solid ${rejected_qty > 0 ? '#fca5a5' : '#cbd5e1'};
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; margin-bottom: 8px;">Rejected</div>
                    <div style="font-size: 28px; font-weight: 800; color: ${rejected_qty > 0 ? '#991b1b' : '#64748b'};">${rejected_qty}</div>
                    <div style="font-size: 10px; color: #64748b; margin-top: 4px;">Scrap/Defect</div>
                </div>
                
                <!-- Time Spent -->
                <div class="metric-card" style="
                    background: linear-gradient(135deg, #f0f6ff 0%, #e0e7ff 100%);
                    border: 2px solid #8b5cf6;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;">
                    <div style="font-size: 11px; color: #8b5cf6; font-weight: 700; text-transform: uppercase; margin-bottom: 8px;">${JO_ICONS.time} Hours</div>
                    <div style="font-size: 28px; font-weight: 900; color: #8b5cf6;">${total_hours.toFixed(1)}</div>
                    <div style="font-size: 10px; color: #8b5cf6; margin-top: 4px; font-weight: 600;">${efficiency.toFixed(0)}% efficient</div>
                </div>
            </div>
            
            <!-- Operator Info -->
            <div style="background: #f8fafc; border-radius: 10px; padding: 14px; display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px;">
                <div>
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">${JO_ICONS.operator} OPERATOR</div>
                    <div style="font-size: 13px; color: #1e293b; font-weight: 700;">${frm.doc.operator_name || 'Not Assigned'}</div>
                </div>
                <div>
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">WORKSTATION</div>
                    <div style="font-size: 13px; color: #1e293b; font-weight: 700;">${frm.doc.workstation || 'N/A'}</div>
                </div>
                <div>
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">SHIFT</div>
                    <div style="font-size: 13px; color: #1e293b; font-weight: 700;">${frm.doc.shift || 'N/A'}</div>
                </div>
            </div>
        </div>
    `);
    
    // Add hover effects
    metricsCard.find('.metric-card').on('mouseenter', function() {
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
    
    $('.form-layout:first').prepend(metricsCard);
}

// ═══════════════════════════════════════════════════════════
// ⏱️ TIMER FUNCTIONALITY
// ═══════════════════════════════════════════════════════════

let timerInterval = null;

function setup_timer_display(frm) {
    if (frm.doc.status === 'In Progress') {
        start_timer_display(frm);
    }
}

function start_timer_display(frm) {
    if (timerInterval) {
        clearInterval(timerInterval);
    }
    
    timerInterval = setInterval(() => {
        update_timer_display(frm);
    }, 1000);
}

function stop_timer_display() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

function update_timer_display(frm) {
    if (frm.doc.status !== 'In Progress' || !frm.doc.actual_start_time) {
        $('.timer-display').remove();
        stop_timer_display();
        return;
    }
    
    const startTime = new Date(frm.doc.actual_start_time);
    const now = new Date();
    const elapsed = Math.floor((now - startTime) / 1000); // seconds
    
    const hours = Math.floor(elapsed / 3600);
    const minutes = Math.floor((elapsed % 3600) / 60);
    const seconds = elapsed % 60;
    
    const timeString = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    
    $('.timer-display').remove();
    const timer = $(`
        <div class="timer-display" style="
            position: fixed;
            top: 100px;
            right: 20px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 16px 24px;
            border-radius: 12px;
            box-shadow: 0 4px 16px rgba(102, 126, 234, 0.4);
            z-index: 1000;
            font-family: 'Courier New', monospace;">
            <div style="font-size: 11px; opacity: 0.9; margin-bottom: 4px; font-weight: 600; letter-spacing: 1px;">ELAPSED TIME</div>
            <div style="font-size: 32px; font-weight: 900; text-shadow: 0 2px 4px rgba(0,0,0,0.3);">${timeString}</div>
        </div>
    `);
    
    $('body').append(timer);
}

// ═══════════════════════════════════════════════════════════
// 🔘 CUSTOM BUTTONS & ACTIONS
// ═══════════════════════════════════════════════════════════

function setup_custom_buttons(frm) {
    frm.page.clear_custom_buttons();
    
    if (frm.doc.docstatus === 1) {
        if (frm.doc.status === 'Not Started') {
            frm.add_custom_button(__('▶️ Start Work'), function() {
                start_work(frm);
            }).css({
                'background': 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
                'color': 'white',
                'font-weight': '700',
                'border': 'none',
                'border-radius': '8px',
                'padding': '8px 20px',
                'box-shadow': '0 4px 12px rgba(16, 185, 129, 0.4)'
            });
        }
        
        if (frm.doc.status === 'In Progress') {
            frm.add_custom_button(__('⏸️ Pause Work'), function() {
                pause_work(frm);
            }).css({
                'background': 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)',
                'color': 'white',
                'font-weight': '700',
                'border': 'none',
                'border-radius': '8px',
                'padding': '8px 20px'
            });
            
            frm.add_custom_button(__('✅ Complete Work'), function() {
                complete_work_dialog(frm);
            }).css({
                'background': 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                'color': 'white',
                'font-weight': '700',
                'border': 'none',
                'border-radius': '8px',
                'padding': '8px 20px'
            });
        }
        
        if (frm.doc.status === 'Paused') {
            frm.add_custom_button(__('▶️ Resume Work'), function() {
                resume_work(frm);
            }).css({
                'background': 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
                'color': 'white',
                'font-weight': '700',
                'border': 'none',
                'border-radius': '8px',
                'padding': '8px 20px'
            });
        }
        
        // Always show these buttons
        frm.add_custom_button(__('📦 Log Material'), function() {
            log_material_dialog(frm);
        });
        
        frm.add_custom_button(__('📊 Generate Report'), function() {
            generate_job_order_report(frm);
        });
    }
}

// ═══════════════════════════════════════════════════════════
// ⚙️ JOB ORDER ACTIONS
// ═══════════════════════════════════════════════════════════

function start_work(frm) {
    frappe.confirm(
        __('Start work for {0}?<br><br>Operator: <strong>{1}</strong>', [frm.doc.operation_name, frm.doc.operator_name]),
        function() {
            frappe.call({
                method: 'apple.apple.doctype.job_order.job_order.start_job_order',
                args: {
                    job_order_name: frm.doc.name
                },
                freeze: true,
                freeze_message: __('Starting work...'),
                callback: function(r) {
                    if (r.message && r.message.success) {
                        frappe.show_alert({
                            message: __('✅ Work started successfully!'),
                            indicator: 'green'
                        }, 3);
                        frm.reload_doc();
                        start_timer_display(frm);
                    } else {
                        frappe.msgprint({
                            title: __('Error'),
                            message: r.message.error || __('Failed to start work'),
                            indicator: 'red'
                        });
                    }
                }
            });
        }
    );
}

function pause_work(frm) {
    let dialog = new frappe.ui.Dialog({
        title: __('⏸️ Pause Work'),
        fields: [
            {
                fieldtype: 'Small Text',
                fieldname: 'reason',
                label: __('Pause Reason'),
                reqd: 1,
                options: 'Break\nMaterial Shortage\nEquipment Issue\nOther'
            }
        ],
        primary_action_label: __('Pause'),
        primary_action: function(values) {
            frappe.call({
                method: 'apple.apple.doctype.job_order.job_order.pause_job_order',
                args: {
                    job_order_name: frm.doc.name,
                    reason: values.reason
                },
                freeze: true,
                callback: function(r) {
                    if (r.message && r.message.success) {
                        dialog.hide();
                        frappe.show_alert({
                            message: __('⏸️ Work paused'),
                            indicator: 'orange'
                        }, 3);
                        frm.reload_doc();
                        stop_timer_display();
                    }
                }
            });
        }
    });
    
    dialog.show();
}

function resume_work(frm) {
    frappe.call({
        method: 'apple.apple.doctype.job_order.job_order.resume_job_order',
        args: {
            job_order_name: frm.doc.name
        },
        freeze: true,
        callback: function(r) {
            if (r.message && r.message.success) {
                frappe.show_alert({
                    message: __('▶️ Work resumed'),
                    indicator: 'green'
                }, 3);
                frm.reload_doc();
                start_timer_display(frm);
            }
        }
    });
}

function complete_work_dialog(frm) {
    let dialog = new frappe.ui.Dialog({
        title: __('✅ Complete Job Order'),
        size: 'large',
        fields: [
            {
                fieldtype: 'Section Break',
                label: __('Completion Details')
            },
            {
                fieldtype: 'Float',
                fieldname: 'completed_qty',
                label: __('Completed Quantity'),
                default: frm.doc.planned_qty,
                reqd: 1
            },
            {
                fieldtype: 'Column Break'
            },
            {
                fieldtype: 'Float',
                fieldname: 'rejected_qty',
                label: __('Rejected Quantity'),
                default: 0
            },
            {
                fieldtype: 'Section Break',
                label: __('Quality & Remarks')
            },
            {
                fieldtype: 'Select',
                fieldname: 'qc_status',
                label: __('QC Status'),
                options: 'Passed\nFailed\nPending',
                default: 'Passed'
            },
            {
                fieldtype: 'Column Break'
            },
            {
                fieldtype: 'Small Text',
                fieldname: 'remarks',
                label: __('Remarks')
            }
        ],
        primary_action_label: __('Complete'),
        primary_action: function(values) {
            frappe.call({
                method: 'apple.apple.doctype.job_order.job_order.complete_job_order',
                args: {
                    job_order_name: frm.doc.name,
                    completed_qty: values.completed_qty,
                    rejected_qty: values.rejected_qty,
                    qc_status: values.qc_status,
                    remarks: values.remarks
                },
                freeze: true,
                freeze_message: __('Completing job order...'),
                callback: function(r) {
                    if (r.message && r.message.success) {
                        dialog.hide();
                        
                        // Show success with confetti effect
                        frappe.show_alert({
                            message: __('🎉 Job order completed successfully!'),
                            indicator: 'green'
                        }, 5);
                        
                        frm.reload_doc();
                        stop_timer_display();
                    } else {
                        frappe.msgprint({
                            title: __('Error'),
                            message: r.message.error || __('Failed to complete job order'),
                            indicator: 'red'
                        });
                    }
                }
            });
        }
    });
    
    dialog.show();
}

function log_material_dialog(frm) {
    let dialog = new frappe.ui.Dialog({
        title: __('📦 Log Material Consumption'),
        size: 'large',
        fields: [
            {
                fieldtype: 'Link',
                fieldname: 'item',
                label: __('Item'),
                options: 'Item',
                reqd: 1
            },
            {
                fieldtype: 'Float',
                fieldname: 'qty',
                label: __('Quantity'),
                reqd: 1
            },
            {
                fieldtype: 'Column Break'
            },
            {
                fieldtype: 'Link',
                fieldname: 'warehouse',
                label: __('Warehouse'),
                options: 'Warehouse'
            },
            {
                fieldtype: 'Link',
                fieldname: 'batch_no',
                label: __('Batch No'),
                options: 'Batch'
            }
        ],
        primary_action_label: __('Log Material'),
        primary_action: function(values) {
            frappe.call({
                method: 'apple.apple.doctype.job_order.job_order.log_material_consumption',
                args: {
                    job_order_name: frm.doc.name,
                    item: values.item,
                    qty: values.qty,
                    warehouse: values.warehouse,
                    batch_no: values.batch_no
                },
                freeze: true,
                callback: function(r) {
                    if (r.message && r.message.success) {
                        dialog.hide();
                        frappe.show_alert({
                            message: __('✅ Material logged successfully'),
                            indicator: 'green'
                        }, 3);
                        frm.reload_doc();
                    } else {
                        frappe.msgprint({
                            title: __('Error'),
                            message: r.message.error || __('Failed to log material'),
                            indicator: 'red'
                        });
                    }
                }
            });
        }
    });
    
    dialog.show();
}

// ═══════════════════════════════════════════════════════════
// 📊 REPORTS
// ═══════════════════════════════════════════════════════════

function generate_job_order_report(frm) {
    frappe.show_alert({
        message: __('📊 Generating job order report...'),
        indicator: 'blue'
    });
    
    frappe.call({
        method: 'apple.apple.doctype.job_order.job_order.generate_job_order_report',
        args: {
            job_order_name: frm.doc.name,
            format: 'excel'
        },
        freeze: true,
        freeze_message: __('Generating Excel report...'),
        callback: function(r) {
            if (r.message && r.message.success) {
                // Download Excel file
                window.open(r.message.file_url, '_blank');
                
                frappe.show_alert({
                    message: __('✅ Report generated successfully!'),
                    indicator: 'green'
                }, 3);
            } else {
                frappe.msgprint({
                    title: __('Error'),
                    message: __('Failed to generate report'),
                    indicator: 'red'
                });
            }
        }
    });
}

// ═══════════════════════════════════════════════════════════
// 🔧 HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════

function load_production_details(frm) {
    frappe.db.get_doc('Production', frm.doc.production_order).then(production => {
        if (!frm.doc.planned_qty) {
            frm.set_value('planned_qty', production.planned_qty);
        }
        show_production_info(frm);
    });
}

function show_production_info(frm) {
    frappe.db.get_value('Production', frm.doc.production_order, 
        ['finished_item', 'planned_qty', 'status']
    ).then(r => {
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
                            <div style="font-size: 16px; font-weight: 800; color: #4f46e5; margin-bottom: 2px;">${frm.doc.production_order}</div>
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
    });
}

function calculate_progress(frm) {
    const planned = frm.doc.planned_qty || 0;
    const completed = frm.doc.completed_qty || 0;
    
    if (planned > 0) {
        const progress = (completed / planned) * 100;
        frm.set_value('progress_percent', Math.min(progress, 100));
    } else {
        frm.set_value('progress_percent', 0);
    }
}

function apply_job_order_tables(frm) {
    setTimeout(() => {
        if (!frm.fields_dict) return;
        
        ['time_logs', 'materials_consumed', 'operations'].forEach(fieldname => {
            const field = frm.fields_dict[fieldname];
            if (!field || field.df.fieldtype !== 'Table') return;
            
            const grid = field.grid;
            if (!grid) return;
            
            // Style table header
            grid.wrapper.find('.grid-heading-row').css({
                'background': JO_STYLE.table_header_bg,
                'color': JO_STYLE.table_header_text,
                'font-weight': '700',
                'text-transform': 'uppercase',
                'font-size': '11px',
                'letter-spacing': '0.5px',
                'padding': '14px 8px',
                'border-radius': '8px 8px 0 0'
            });
            
            // Style rows
            grid.wrapper.find('.grid-row').each((i, row) => {
                $(row).css({
                    'background-color': i % 2 === 0 ? JO_STYLE.row1 : JO_STYLE.row2,
                    'transition': 'all 0.2s ease'
                });
            });
            
            grid.wrapper.css({
                'border': `1px solid ${JO_STYLE.table_border}`,
                'border-radius': '8px',
                'overflow': 'hidden'
            });
        });
    }, 200);
}

console.log('✅ Job Order - Complete Client Scripts Loaded!');