// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt

// ═══════════════════════════════════════════════════════════
// 📊 PRODUCTION MATERIAL CONSUMPTION - CLIENT SCRIPTS
// Beautiful variance analysis interface with professional styling
// Updated to match backend methods and fields
// ═══════════════════════════════════════════════════════════

const PMC_STYLE = {
    variance_positive: '#ef4444',      // Over-consumption (red)
    variance_negative: '#10b981',      // Under-consumption (green)
    variance_neutral: '#64748b',       // No variance (gray)
    
    tolerance: '#10b981',
    minor: '#f59e0b',
    major: '#f97316',
    critical: '#ef4444',
    
    primary_bg: '#eef7ff',
    success_bg: '#eafaf0',
    warning_bg: '#fff7e0',
    danger_bg: '#fee2e2'
};

frappe.ui.form.on('Production Material Consumption', {
    onload: function(frm) {
        setup_queries(frm);
    },
    
    refresh: function(frm) {
        apply_styling(frm);
        add_variance_summary(frm);
        setup_custom_buttons(frm);
        apply_child_table_styling(frm);
        highlight_variances(frm);
        
        // Add AI insights section if available
        if (frm.doc.ai_insights) {
            add_ai_insights_section(frm);
        }
        
        // AUTO-LOAD MATERIALS WHEN PRODUCTION IS SELECTED AND DOCUMENT IS NEW
        if (frm.doc.production && frm.is_new() && (!frm.doc.materials || frm.doc.materials.length === 0)) {
            setTimeout(() => {
                auto_load_materials(frm);
            }, 500);
        }
    },
    
    production: function(frm) {
        if (frm.doc.production) {
            load_production_info(frm);
            
            // AUTO-LOAD MATERIALS WHEN PRODUCTION IS SELECTED
            if (frm.doc.production && (!frm.doc.materials || frm.doc.materials.length === 0)) {
                setTimeout(() => {
                    auto_load_materials(frm);
                }, 1000);
            }
        }
    },
    
    produced_qty: function(frm) {
        if (frm.doc.materials && frm.doc.materials.length > 0) {
            frappe.confirm(
                __('Recalculate planned quantities based on new produced quantity?'),
                function() {
                    frm.call('load_production_materials').then(() => {
                        frm.refresh();
                    });
                }
            );
        }
    }
});

// Child table events
frappe.ui.form.on('Production Material Consumption Item', {
    actual_qty: function(frm, cdt, cdn) {
        calculate_item_variance(frm, cdt, cdn);
        update_totals(frm);
    },
    
    actual_rate: function(frm, cdt, cdn) {
        calculate_item_variance(frm, cdt, cdn);
        update_totals(frm);
    },
    
    variance_reason: function(frm, cdt, cdn) {
        // Optional: Add any specific logic when variance reason is updated
    }
});

// ═══════════════════════════════════════════════════════════
// 🆕 AUTO-LOAD MATERIALS FUNCTION
// ═══════════════════════════════════════════════════════════

function auto_load_materials(frm) {
    if (!frm.doc.production) return;
    
    if (!frm.doc.produced_qty || frm.doc.produced_qty <= 0) {
        // Try to get produced quantity from production order
        frappe.db.get_doc('Production', frm.doc.production).then(production => {
            const produced_qty = production.produced_qty || production.planned_qty;
            if (produced_qty > 0) {
                frm.set_value('produced_qty', produced_qty);
                
                // Wait for produced_qty to be set, then load materials
                setTimeout(() => {
                    load_materials_with_confirmation(frm);
                }, 300);
            } else {
                frappe.msgprint({
                    title: __('Warning'),
                    message: __('Please enter Produced Quantity before loading materials.'),
                    indicator: 'orange'
                });
            }
        });
    } else {
        load_materials_with_confirmation(frm);
    }
}

function load_materials_with_confirmation(frm) {
    frappe.confirm(
        __('Load materials from Production Order <b>{0}</b>?<br>Produced Quantity: {1}', [frm.doc.production, frm.doc.produced_qty]),
        function() {  // Yes
            frm.call('load_production_materials').then(r => {
                if (r.message) {
                    frappe.show_alert({
                        message: __('✅ Materials loaded successfully!'),
                        indicator: 'green'
                    }, 5);
                    frm.refresh();
                }
            });
        },
        function() {  // No
            // Do nothing
        }
    );
}

// ═══════════════════════════════════════════════════════════
// 🎨 PROFESSIONAL STYLING
// ═══════════════════════════════════════════════════════════

function apply_styling(frm) {
    setTimeout(() => {
        style_header(frm);
        style_key_fields(frm);
        style_sections(frm);
    }, 200);
}

function style_header(frm) {
    const status = frm.doc.variance_status || 'Unknown';
    const statusConfig = {
        'Within Tolerance': { color: '#10b981', bg: '#d1fae5', icon: '✅' },
        'Minor Variance': { color: '#f59e0b', bg: '#fef3c7', icon: '⚠️' },
        'Major Variance': { color: '#f97316', bg: '#fed7aa', icon: '🔶' },
        'Critical Variance': { color: '#ef4444', bg: '#fee2e2', icon: '🔴' },
        'Unknown': { color: '#64748b', bg: '#f1f5f9', icon: '❓' }
    };
    
    const config = statusConfig[status] || statusConfig['Unknown'];
    
    $('.pmc-status-badge').remove();
    const badge = $(`
        <div class="pmc-status-badge" style="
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
    
    $('.page-title').append(badge);
    
    $('.page-head').css({
        'border-bottom': `3px solid ${config.color}`,
        'box-shadow': `0 2px 8px ${config.color}20`
    });
}

function style_key_fields(frm) {
    const fields = [
        { name: 'variance_percentage', bg: get_variance_color(frm.doc.variance_percentage) },
        { name: 'total_variance_cost', bg: get_variance_color(frm.doc.variance_percentage) },
        { name: 'variance_status', bg: PMC_STYLE.warning_bg }
    ];
    
    fields.forEach(field => {
        if (frm.fields_dict[field.name] && frm.fields_dict[field.name].$input) {
            frm.fields_dict[field.name].$input.css({
                'background-color': field.bg,
                'border': '2px solid #3b82f6',
                'border-radius': '8px',
                'padding': '12px',
                'font-size': '16px',
                'font-weight': '700',
                'text-align': 'center'
            });
        }
    });
}

function style_sections(frm) {
    setTimeout(() => {
        $('.form-section').each(function() {
            const $label = $(this).find('.section-head');
            const labelText = $label.text().toLowerCase();
            
            let color = '#6b7280';
            if (labelText.includes('variance')) color = '#f59e0b';
            if (labelText.includes('consumption')) color = '#10b981';
            if (labelText.includes('production')) color = '#3b82f6';
            if (labelText.includes('insights')) color = '#8b5cf6';
            
            $label.css({
                'background': `linear-gradient(135deg, ${color}15 0%, ${color}08 100%)`,
                'border-left': `4px solid ${color}`,
                'border-radius': '8px',
                'padding': '12px 16px',
                'font-weight': '700',
                'color': color
            });
        });
    }, 250);
}

// ═══════════════════════════════════════════════════════════
// 📊 VARIANCE SUMMARY CARD
// ═══════════════════════════════════════════════════════════

function add_variance_summary(frm) {
    if (frm.is_new() || !frm.doc.materials || frm.doc.materials.length === 0) return;
    
    $('.variance-summary-card').remove();
    
    const variance_pct = flt(frm.doc.variance_percentage);
    const variance_color = get_variance_color(variance_pct);
    const is_favorable = variance_pct < 0;
    
    // Count items by variance type and category
    const favorable = frm.doc.materials.filter(d => d.variance_qty < 0).length;
    const unfavorable = frm.doc.materials.filter(d => d.variance_qty > 0).length;
    const neutral = frm.doc.materials.filter(d => Math.abs(d.variance_qty) < 0.001).length;
    
    const critical = frm.doc.materials.filter(d => d.variance_category === 'Critical').length;
    const major = frm.doc.materials.filter(d => d.variance_category === 'Major').length;
    const minor = frm.doc.materials.filter(d => d.variance_category === 'Minor').length;
    const within_tolerance = frm.doc.materials.filter(d => d.variance_category === 'Within Tolerance').length;

    const summaryCard = $(`
        <div class="variance-summary-card" style="
            background: white;
            border: 2px solid #e5e7eb;
            border-radius: 16px;
            padding: 24px;
            margin: 20px 0;
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);">
            
            <!-- Header -->
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; padding-bottom: 16px; border-bottom: 2px solid #f1f5f9;">
                <h3 style="margin: 0; font-size: 18px; font-weight: 800; color: #1e293b; display: flex; align-items: center; gap: 10px;">
                    <span style="font-size: 24px;">📊</span>
                    Variance Analysis Summary
                </h3>
                <span style="
                    padding: 8px 16px;
                    border-radius: 20px;
                    font-size: 13px;
                    font-weight: 700;
                    color: ${variance_color};
                    background: ${variance_color}20;
                    border: 2px solid ${variance_color};">
                    ${is_favorable ? '✓ FAVORABLE' : '⚠ UNFAVORABLE'}
                </span>
            </div>
            
            <!-- Main Metrics -->
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 20px;">
                
                <!-- Total Variance Cost -->
                <div class="metric-box" style="
                    background: linear-gradient(135deg, ${variance_color}15 0%, ${variance_color}08 100%);
                    border: 2px solid ${variance_color}40;
                    border-radius: 12px;
                    padding: 16px;
                    text-align: center;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 8px;">VARIANCE COST</div>
                    <div style="font-size: 28px; font-weight: 900; color: ${variance_color};">
                        ${format_currency(frm.doc.total_variance_cost)}
                    </div>
                    <div style="font-size: 13px; font-weight: 700; color: ${variance_color}; margin-top: 4px;">
                        ${variance_pct.toFixed(2)}%
                    </div>
                </div>
                
                <!-- Planned vs Actual -->
                <div class="metric-box" style="
                    background: ${PMC_STYLE.primary_bg};
                    border: 2px solid #bfdbfe;
                    border-radius: 12px;
                    padding: 16px;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 8px;">PLANNED COST</div>
                    <div style="font-size: 24px; font-weight: 800; color: #1e40af;">
                        ${format_currency(frm.doc.total_planned_cost)}
                    </div>
                    <div style="font-size: 11px; color: #64748b; margin-top: 6px;">ACTUAL COST</div>
                    <div style="font-size: 20px; font-weight: 700; color: #3b82f6;">
                        ${format_currency(frm.doc.total_actual_cost)}
                    </div>
                </div>
                
                <!-- Quantity Analysis -->
                <div class="metric-box" style="
                    background: ${PMC_STYLE.success_bg};
                    border: 2px solid #86efac;
                    border-radius: 12px;
                    padding: 16px;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 8px;">TOTAL QTY</div>
                    <div style="font-size: 20px; font-weight: 800; color: #065f46;">
                        Planned: ${flt(frm.doc.total_planned_qty).toFixed(2)}
                    </div>
                    <div style="font-size: 20px; font-weight: 700; color: #10b981; margin-top: 4px;">
                        Actual: ${flt(frm.doc.total_actual_qty).toFixed(2)}
                    </div>
                </div>
                
                <!-- Item Breakdown -->
                <div class="metric-box" style="
                    background: linear-gradient(135deg, #f0f6ff 0%, #e0e7ff 100%);
                    border: 2px solid #c7d2fe;
                    border-radius: 12px;
                    padding: 16px;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 10px;">ITEMS ANALYSIS</div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 12px;">
                        <div style="text-align: center; padding: 6px; background: white; border-radius: 6px;">
                            <div style="color: #10b981; font-weight: 700; font-size: 18px;">${favorable}</div>
                            <div style="color: #64748b; font-size: 10px;">Favorable</div>
                        </div>
                        <div style="text-align: center; padding: 6px; background: white; border-radius: 6px;">
                            <div style="color: #ef4444; font-weight: 700; font-size: 18px;">${unfavorable}</div>
                            <div style="color: #64748b; font-size: 10px;">Unfavorable</div>
                        </div>
                        <div style="text-align: center; padding: 6px; background: white; border-radius: 6px;">
                            <div style="color: #ef4444; font-weight: 700; font-size: 16px;">${critical}</div>
                            <div style="color: #64748b; font-size: 9px;">Critical</div>
                        </div>
                        <div style="text-align: center; padding: 6px; background: white; border-radius: 6px;">
                            <div style="color: #f97316; font-weight: 700; font-size: 16px;">${major}</div>
                            <div style="color: #64748b; font-size: 9px;">Major</div>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Variance Status Bar -->
            <div style="background: #f8fafc; border-radius: 12px; padding: 16px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                    <span style="font-size: 12px; color: #64748b; font-weight: 600;">VARIANCE STATUS</span>
                    <span style="font-size: 14px; font-weight: 700; color: #1e293b;">${frm.doc.variance_status || 'Unknown'}</span>
                </div>
                
                <!-- Progress bar showing variance severity -->
                <div style="
                    background: #e2e8f0;
                    border-radius: 20px;
                    height: 12px;
                    overflow: hidden;
                    position: relative;">
                    <div style="
                        background: ${get_status_color(frm.doc.variance_status)};
                        height: 100%;
                        width: ${Math.min(Math.abs(variance_pct) * 5, 100)}%;
                        transition: width 1s ease;">
                    </div>
                </div>
                
                <div style="display: flex; justify-content: space-between; margin-top: 8px; font-size: 10px; color: #94a3b8;">
                    <span>0%</span>
                    <span>5%</span>
                    <span>10%</span>
                    <span>15%</span>
                    <span>20%+</span>
                </div>
            </div>
        </div>
    `);
    
    // Add hover effect to metric boxes
    summaryCard.find('.metric-box').on('mouseenter', function() {
        $(this).css({
            'transform': 'translateY(-4px)',
            'box-shadow': '0 8px 24px rgba(0, 0, 0, 0.15)'
        });
    }).on('mouseleave', function() {
        $(this).css({
            'transform': 'translateY(0)',
            'box-shadow': 'none'
        });
    });
    
    $('.form-layout:first').prepend(summaryCard);
}

// ═══════════════════════════════════════════════════════════
// 🎨 CHILD TABLE STYLING
// ═══════════════════════════════════════════════════════════

function apply_child_table_styling(frm) {
    setTimeout(() => {
        const grid = frm.fields_dict['materials'].grid;
        if (!grid) return;
        
        // Style header
        grid.wrapper.find('.grid-heading-row').css({
            'background': 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            'color': 'white',
            'font-weight': '700',
            'text-transform': 'uppercase',
            'font-size': '11px',
            'letter-spacing': '0.5px'
        });
        
        // Style rows with variance highlighting
        grid.wrapper.find('.grid-row').each(function(i) {
            const row = $(this);
            const rowData = grid.data[i];
            
            if (rowData && rowData.variance_qty) {
                const variance = flt(rowData.variance_qty);
                const varianceCategory = rowData.variance_category;
                
                let bgColor = '';
                if (Math.abs(variance) > 0.001) {
                    if (varianceCategory === 'Critical') {
                        bgColor = '#fee2e240';
                    } else if (varianceCategory === 'Major') {
                        bgColor = '#fed7aa30';
                    } else if (varianceCategory === 'Minor') {
                        bgColor = '#fef3c720';
                    } else if (variance > 0) {
                        bgColor = '#fee2e220';
                    } else {
                        bgColor = '#d1fae520';
                    }
                }
                
                if (bgColor) {
                    row.css('background-color', bgColor);
                }
            }
        });
        
    }, 300);
}

function highlight_variances(frm) {
    if (!frm.doc.materials) return;
    
    setTimeout(() => {
        const grid = frm.fields_dict['materials'].grid;
        if (!grid) return;
        
        frm.doc.materials.forEach((item, idx) => {
            const variance = flt(item.variance_qty);
            const variance_pct = flt(item.variance_percentage);
            const varianceCategory = item.variance_category;
            
            if (Math.abs(variance) > 0.001) {
                const row = grid.grid_rows[idx];
                if (!row) return;
                
                // Determine badge color based on category
                let badge_color = PMC_STYLE.variance_neutral;
                let badge_text = 'VAR';
                
                if (varianceCategory === 'Critical') {
                    badge_color = PMC_STYLE.critical;
                    badge_text = 'CRITICAL';
                } else if (varianceCategory === 'Major') {
                    badge_color = PMC_STYLE.major;
                    badge_text = 'MAJOR';
                } else if (varianceCategory === 'Minor') {
                    badge_color = PMC_STYLE.minor;
                    badge_text = 'MINOR';
                } else if (variance > 0) {
                    badge_color = PMC_STYLE.variance_positive;
                    badge_text = '▲ OVER';
                } else {
                    badge_color = PMC_STYLE.variance_negative;
                    badge_text = '▼ UNDER';
                }
                
                // Remove existing badge
                $(row.wrapper).find('.variance-badge').remove();
                
                // Add variance badge
                $(row.wrapper).find('.data-row').prepend(`
                    <div class="variance-badge" style="
                        position: absolute;
                        left: -8px;
                        top: 50%;
                        transform: translateY(-50%);
                        padding: 4px 8px;
                        border-radius: 8px;
                        background: ${badge_color};
                        color: white;
                        font-size: 9px;
                        font-weight: 700;
                        letter-spacing: 0.3px;
                        box-shadow: 0 2px 4px rgba(0,0,0,0.2);
                        z-index: 10;">
                        ${badge_text}
                    </div>
                `);
            }
        });
    }, 400);
}

// ═══════════════════════════════════════════════════════════
// 🔘 CUSTOM BUTTONS - FIXED (using frm.clear_custom_buttons())
// ═══════════════════════════════════════════════════════════

function setup_custom_buttons(frm) {
    // Clear existing buttons
    frm.clear_custom_buttons();
    
    // ALWAYS SHOW THESE BUTTONS WHEN DOCUMENT IS DRAFT (NOT SUBMITTED)
    if (frm.doc.docstatus === 0) {
        
        // Load Production Materials button - show only when production is selected
        if (frm.doc.production) {
            frm.add_custom_button(__('📦 Load Production Materials'), function() {
                frm.call('load_production_materials').then(() => {
                    frappe.show_alert({
                        message: __('✅ Materials loaded from Production Order'),
                        indicator: 'green'
                    }, 3);
                    frm.refresh();
                });
            }).css({
                'background': 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
                'color': 'white',
                'font-weight': '700',
                'border-radius': '8px',
                'margin-right': '5px'
            });
        }
        
        // Calculate Variances button - show when materials exist
        if (frm.doc.materials && frm.doc.materials.length > 0) {
            frm.add_custom_button(__('🧮 Calculate Variances'), function() {
                frm.save_or_update().then(() => {
                    frappe.show_alert({
                        message: __('✅ Variances calculated successfully'),
                        indicator: 'green'
                    }, 3);
                    frm.refresh();
                });
            }).css({
                'background': 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                'color': 'white',
                'font-weight': '700',
                'border-radius': '8px',
                'margin-right': '5px'
            });
            
            // Check Stock button
            frm.add_custom_button(__('📦 Check Stock'), function() {
                const result = check_stock_availability(frm);
                if (!result.has_shortage) {
                    frappe.show_alert({
                        message: __('✅ All items have sufficient stock'),
                        indicator: 'green'
                    }, 3);
                }
            }).css({
                'background': 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                'color': 'white',
                'font-weight': '700',
                'border-radius': '8px',
                'margin-right': '5px'
            });
        }
        
        // From Work Order button - show only when new and no production
        if (frm.is_new() && !frm.doc.production) {
            frm.add_custom_button(__('🔄 From Work Order'), function() {
                create_from_work_order(frm);
            }).css({
                'background': 'linear-gradient(135deg, #06b6d4 0%, #22d3ee 100%)',
                'color': 'white',
                'font-weight': '700',
                'border-radius': '8px',
                'margin-right': '5px'
            });
        }
    }
    
    // BUTTONS FOR SUBMITTED DOCUMENTS
    if (frm.doc.docstatus === 1) {
        // Post Adjustment button
        if (!frm.doc.adjustment_posted && frm.doc.variance_status && 
            ['Major Variance', 'Critical Variance'].includes(frm.doc.variance_status)) {
            frm.add_custom_button(__('📝 Post Adjustment'), function() {
                post_adjustment_dialog(frm);
            }).css({
                'background': 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                'color': 'white',
                'font-weight': '700',
                'border-radius': '8px',
                'margin-right': '5px'
            });
        }
        
        // Generate AI Insights button
        if (!frm.doc.ai_insights && frm.doc.variance_status && 
            ['Major Variance', 'Critical Variance'].includes(frm.doc.variance_status)) {
            frm.add_custom_button(__('🤖 Generate AI Insights'), function() {
                generate_ai_insights(frm);
            }).css({
                'background': 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
                'color': 'white',
                'font-weight': '700',
                'border-radius': '8px',
                'margin-right': '5px'
            });
        }
        
        // Variance Report button
        frm.add_custom_button(__('📊 Variance Report'), function() {
            generate_variance_report(frm);
        }).css({
            'background': 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            'color': 'white',
            'font-weight': '700',
            'border-radius': '8px',
            'margin-right': '5px'
        });
    }
}

// ═══════════════════════════════════════════════════════════
// ⚙️ ACTIONS & DIALOGS
// ═══════════════════════════════════════════════════════════

function post_adjustment_dialog(frm) {
    const d = new frappe.ui.Dialog({
        title: __('📝 Post Variance Adjustment'),
        size: 'large',
        fields: [
            {
                fieldtype: 'HTML',
                fieldname: 'info',
                options: `
                    <div style="padding: 16px; background: #fef3c7; border-radius: 8px; margin-bottom: 16px;">
                        <h4 style="margin: 0 0 8px 0; color: #92400e;">⚠️ Adjustment Details</h4>
                        <p style="margin: 0; font-size: 13px; color: #78350f;">
                            <strong>Variance Cost:</strong> ${format_currency(frm.doc.total_variance_cost)}<br>
                            <strong>Variance %:</strong> ${flt(frm.doc.variance_percentage).toFixed(2)}%<br>
                            <strong>Status:</strong> ${frm.doc.variance_status}
                        </p>
                    </div>
                `
            },
            {
                fieldtype: 'Small Text',
                fieldname: 'remarks',
                label: __('Adjustment Remarks'),
                reqd: 1,
                placeholder: __('Enter reason for adjustment...')
            }
        ],
        primary_action_label: __('Post Adjustment'),
        primary_action: function(values) {
            frappe.call({
                doc: frm.doc,
                method: 'create_adjustment_entry',
                //method: 'apple.apple.doctype.production_material_consumption.production_material_consumption.create_adjustment_entry',
                args: {
                    remarks: values.remarks
                },
                freeze: true,
                freeze_message: __('Posting adjustment entry...'),
                callback: function(r) {
                    if (r.message && r.message.success) {
                        d.hide();
                        frappe.show_alert({
                            message: __('✅ Adjustment posted successfully!'),
                            indicator: 'green'
                        }, 5);
                        frm.reload_doc();
                    }
                }
            });
        }
    });
    
    d.show();
}

function generate_variance_report(frm) {
    frappe.call({
        doc: frm.doc,
        method: 'generate_variance_report',
        freeze: true,
        freeze_message: __('Generating variance report...'),
        callback: function(r) {
            if (r.message) {
                show_variance_report_dialog(frm, r.message);
            }
        }
    });
}

function generate_ai_insights(frm) {
    frappe.call({
        doc: frm.doc,
        method: 'generate_ai_insights',
        freeze: true,
        freeze_message: __('Generating AI-powered insights...'),
        callback: function(r) {
            if (r.message) {
                frappe.show_alert({
                    message: __('✅ AI insights generated successfully!'),
                    indicator: 'green'
                }, 5);
                frm.reload_doc();
            }
        }
    });
}

function create_from_work_order(frm) {
    const d = new frappe.ui.Dialog({
        title: __('🔄 Create from Work Order'),
        fields: [
            {
                fieldtype: 'Link',
                fieldname: 'work_order',
                label: __('Work Order'),
                options: 'Work Order',
                reqd: 1,
                get_query: function() {
                    return {
                        filters: {
                            'status': ['in', ['Completed', 'Stopped']],
                            'docstatus': 1
                        }
                    };
                }
            }
        ],
        primary_action_label: __('Create'),
        primary_action: function(values) {
            frappe.call({
                method: 'apple.apple.doctype.production_material_consumption.production_material_consumption.create_consumption_from_work_order',
                args: {
                    work_order_name: values.work_order
                },
                freeze: true,
                freeze_message: __('Creating material consumption from work order...'),
                callback: function(r) {
                    if (r.message && r.message.success) {
                        d.hide();
                        frappe.show_alert({
                            message: __('✅ Material consumption created successfully!'),
                            indicator: 'green'
                        }, 5);
                        frappe.set_route('Form', 'Production Material Consumption', r.message.consumption);
                    } else if (r.message && r.message.existing) {
                        d.hide();
                        frappe.show_alert({
                            message: __('ℹ️ Material consumption already exists for this work order'),
                            indicator: 'blue'
                        }, 5);
                        frappe.set_route('Form', 'Production Material Consumption', r.message.existing);
                    }
                }
            });
        }
    });
    
    d.show();
}

function show_variance_report_dialog(frm, report_data) {
    const d = new frappe.ui.Dialog({
        title: __('📊 Variance Analysis Report'),
        size: 'extra-large',
        fields: [
            {
                fieldtype: 'HTML',
                fieldname: 'report_html'
            }
        ]
    });
    
    // Generate beautiful HTML report
    const html = generate_report_html(report_data);
    d.fields_dict.report_html.$wrapper.html(html);
    
    d.show();
    
    // Add print button
    d.set_secondary_action_label(__('🖨️ Print'));
    d.set_secondary_action(function() {
        const printWindow = window.open('', '', 'width=800,height=600');
        printWindow.document.write(html);
        printWindow.document.close();
        printWindow.print();
    });
}

// ═══════════════════════════════════════════════════════════
// 🤖 AI INSIGHTS SECTION
// ═══════════════════════════════════════════════════════════

function add_ai_insights_section(frm) {
    if (!frm.doc.ai_insights) return;
    
    $('.ai-insights-section').remove();
    
    try {
        const insights = JSON.parse(frm.doc.ai_insights);
        
        const insightsHTML = `
            <div class="ai-insights-section" style="
                background: white;
                border: 2px solid #8b5cf6;
                border-radius: 16px;
                padding: 24px;
                margin: 20px 0;
                box-shadow: 0 4px 16px rgba(139, 92, 246, 0.1);">
                
                <!-- Header -->
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; padding-bottom: 16px; border-bottom: 2px solid #f1f5f9;">
                    <h3 style="margin: 0; font-size: 18px; font-weight: 800; color: #1e293b; display: flex; align-items: center; gap: 10px;">
                        <span style="font-size: 24px;">🤖</span>
                        AI-Powered Insights
                    </h3>
                    <span style="
                        padding: 6px 12px;
                        border-radius: 16px;
                        font-size: 11px;
                        font-weight: 700;
                        color: #8b5cf6;
                        background: #f0f6ff;
                        border: 1px solid #8b5cf6;">
                        ${insights.analysis_date ? new Date(insights.analysis_date).toLocaleDateString() : 'Generated'}
                    </span>
                </div>
                
                <!-- Patterns -->
                ${insights.patterns && insights.patterns.length > 0 ? `
                <div style="margin-bottom: 20px;">
                    <h4 style="color: #7c3aed; margin-bottom: 12px; font-size: 14px;">🔍 Patterns Detected</h4>
                    <div style="display: grid; gap: 12px;">
                        ${insights.patterns.map(pattern => `
                            <div style="padding: 12px; background: #f8fafc; border-radius: 8px; border-left: 4px solid #8b5cf6;">
                                <div style="font-weight: 700; color: #1e293b; margin-bottom: 4px;">${pattern.type}</div>
                                <div style="font-size: 12px; color: #64748b;">
                                    ${pattern.detail || `${pattern.count || pattern.item_count} items, Avg: ${pattern.avg_variance ? pattern.avg_variance.toFixed(2) + '%' : ''}`}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                ` : ''}
                
                <!-- Recommendations -->
                ${insights.recommendations && insights.recommendations.length > 0 ? `
                <div style="margin-bottom: 20px;">
                    <h4 style="color: #dc2626; margin-bottom: 12px; font-size: 14px;">💡 Recommendations</h4>
                    <div style="display: grid; gap: 12px;">
                        ${insights.recommendations.map(rec => `
                            <div style="padding: 12px; background: ${rec.priority === 'High' ? '#fef2f2' : '#fffbeb'}; border-radius: 8px; border-left: 4px solid ${rec.priority === 'High' ? '#dc2626' : '#d97706'};">
                                <div style="display: flex; justify-content: between; align-items: start; gap: 8px;">
                                    <span style="font-weight: 700; color: ${rec.priority === 'High' ? '#dc2626' : '#d97706'}; font-size: 11px; padding: 2px 8px; background: white; border-radius: 12px;">${rec.priority}</span>
                                    <div style="flex: 1;">
                                        <div style="font-weight: 700; color: #1e293b; margin-bottom: 4px;">${rec.action}</div>
                                        <div style="font-size: 12px; color: #64748b;">${rec.detail}</div>
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                ` : ''}
                
                <!-- Risk Factors -->
                ${insights.risk_factors && insights.risk_factors.length > 0 ? `
                <div>
                    <h4 style="color: #ea580c; margin-bottom: 12px; font-size: 14px;">⚠️ Risk Factors</h4>
                    <div style="display: grid; gap: 12px;">
                        ${insights.risk_factors.map(risk => `
                            <div style="padding: 12px; background: #fff7ed; border-radius: 8px; border-left: 4px solid #ea580c;">
                                <div style="font-weight: 700; color: #1e293b; margin-bottom: 4px;">${risk.factor}</div>
                                <div style="font-size: 12px; color: #64748b;">${risk.detail}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                ` : ''}
                
                ${!insights.patterns && !insights.recommendations && !insights.risk_factors ? `
                <div style="text-align: center; padding: 20px; color: #64748b;">
                    No significant patterns detected in this variance analysis.
                </div>
                ` : ''}
            </div>
        `;
        
        // Insert after variance summary or at the top
        if ($('.variance-summary-card').length) {
            $('.variance-summary-card').after(insightsHTML);
        } else {
            $('.form-layout:first').prepend(insightsHTML);
        }
        
    } catch (e) {
        console.error('Error parsing AI insights:', e);
    }
}

// ═══════════════════════════════════════════════════════════
// 🔧 HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════

function setup_queries(frm) {
    // Production order filter
    frm.set_query('production', function() {
        return {
            filters: {
                'docstatus': 1,
                'status': ['not in', ['Cancelled']]
            }
        };
    });
    
    // Work order filter
    frm.set_query('work_order', function() {
        return {
            filters: {
                'docstatus': 1,
                'status': ['in', ['Completed', 'Stopped']]
            }
        };
    });
}

function load_production_info(frm) {
    frappe.db.get_doc('Production', frm.doc.production).then(production => {
        // Set finished item if not already set
        if (!frm.doc.finished_item) {
            frm.set_value('finished_item', production.finished_item);
        }
        
        // Set produced qty if not already set
        if (!frm.doc.produced_qty) {
            frm.set_value('produced_qty', production.produced_qty || production.planned_qty);
        }
        
        // Set operator if available and not already set
        if (production.operator && !frm.doc.operator) {
            frm.set_value('operator', production.operator);
        }
        
        // Set shift if available and not already set  
        if (production.shift && !frm.doc.shift) {
            frm.set_value('shift', production.shift);
        }
    }).catch(err => {
        console.error('Error loading production info:', err);
        frappe.msgprint({
            title: __('Error'),
            message: __('Could not load production information'),
            indicator: 'red'
        });
    });
}

function calculate_item_variance(frm, cdt, cdn) {
    const item = locals[cdt][cdn];
    
    // Calculate variance
    item.variance_qty = flt(item.actual_qty) - flt(item.planned_qty);
    item.planned_amount = flt(item.planned_qty) * flt(item.planned_rate);
    item.actual_amount = flt(item.actual_qty) * flt(item.actual_rate);
    item.variance_amount = item.actual_amount - item.planned_amount;
    
    if (item.planned_qty > 0) {
        item.variance_percentage = (item.variance_qty / item.planned_qty) * 100;
    } else {
        item.variance_percentage = 0;
    }
    
    // Classify variance category
    const abs_var_pct = Math.abs(item.variance_percentage);
    if (abs_var_pct <= 2) {
        item.variance_category = "Within Tolerance";
    } else if (abs_var_pct <= 5) {
        item.variance_category = "Minor";
    } else if (abs_var_pct <= 10) {
        item.variance_category = "Major";
    } else {
        item.variance_category = "Critical";
    }
    
    frm.refresh_field('materials');
}

function update_totals(frm) {
    // This function would be called to update main totals
    // In a real implementation, you might want to call a server method
    // or calculate client-side totals
}

function get_variance_color(variance_pct) {
    const abs_pct = Math.abs(flt(variance_pct));
    
    if (abs_pct <= 2) return PMC_STYLE.tolerance;
    if (abs_pct <= 5) return PMC_STYLE.minor;
    if (abs_pct <= 10) return PMC_STYLE.major;
    return PMC_STYLE.critical;
}

function get_status_color(status) {
    const colors = {
        'Within Tolerance': PMC_STYLE.tolerance,
        'Minor Variance': PMC_STYLE.minor,
        'Major Variance': PMC_STYLE.major,
        'Critical Variance': PMC_STYLE.critical
    };
    return colors[status] || PMC_STYLE.variance_neutral;
}

function generate_report_html(data) {
    return `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
            <h2 style="color: #1e293b; border-bottom: 3px solid #667eea; padding-bottom: 10px;">
                📊 Variance Analysis Report
            </h2>
            
            <div style="background: #f8fafc; padding: 16px; border-radius: 8px; margin: 20px 0;">
                <h3>Summary</h3>
                <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                        <td><strong>Production:</strong></td>
                        <td>${data.summary.production}</td>
                        <td><strong>Finished Item:</strong></td>
                        <td>${data.summary.finished_item}</td>
                    </tr>
                    <tr>
                        <td><strong>Produced Qty:</strong></td>
                        <td>${data.summary.produced_qty}</td>
                        <td><strong>Variance %:</strong></td>
                        <td style="font-weight: bold; color: ${get_variance_color(data.summary.variance_percentage)};">
                            ${flt(data.summary.variance_percentage).toFixed(2)}%
                        </td>
                    </tr>
                    <tr>
                        <td><strong>Status:</strong></td>
                        <td>${data.summary.variance_status}</td>
                        <td><strong>Operator:</strong></td>
                        <td>${data.summary.operator || 'N/A'}</td>
                    </tr>
                </table>
            </div>
            
            ${generate_variance_table('Critical Variances', data.critical_variances, '#dc2626')}
            ${generate_variance_table('Unfavorable Variances', data.unfavorable_variances, '#ef4444')}
            ${generate_variance_table('Favorable Variances', data.favorable_variances, '#10b981')}
            
            <!-- AI Insights Section -->
            ${data.ai_insights ? `
            <div style="background: #faf5ff; border: 2px solid #8b5cf6; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <h3 style="color: #7c3aed; margin-bottom: 12px;">🤖 AI Insights</h3>
                ${data.ai_insights.patterns && data.ai_insights.patterns.length > 0 ? `
                <h4 style="color: #6d28d9; margin: 12px 0 8px 0;">Patterns Detected</h4>
                <ul style="margin: 0; padding-left: 20px;">
                    ${data.ai_insights.patterns.map(pattern => `<li>${pattern.type}: ${pattern.count || pattern.item_count} items</li>`).join('')}
                </ul>
                ` : ''}
                
                ${data.ai_insights.recommendations && data.ai_insights.recommendations.length > 0 ? `
                <h4 style="color: #dc2626; margin: 12px 0 8px 0;">Recommendations</h4>
                <ul style="margin: 0; padding-left: 20px;">
                    ${data.ai_insights.recommendations.map(rec => `<li><strong>${rec.priority}:</strong> ${rec.action}</li>`).join('')}
                </ul>
                ` : ''}
            </div>
            ` : ''}
        </div>
    `;
}

function generate_variance_table(title, items, color) {
    if (!items || items.length === 0) return '';
    
    let rows = '';
    items.forEach(item => {
        rows += `
            <tr>
                <td>${item.item_code}</td>
                <td>${item.item_name}</td>
                <td>${flt(item.planned_qty).toFixed(2)}</td>
                <td>${flt(item.actual_qty).toFixed(2)}</td>
                <td style="font-weight: bold; color: ${color};">${flt(item.variance_qty).toFixed(2)}</td>
                <td>${flt(item.variance_pct).toFixed(1)}%</td>
                <td>${format_currency(item.variance_amount)}</td>
                <td>${item.variance_category}</td>
            </tr>
        `;
    });
    
    return `
        <div style="margin: 20px 0;">
            <h3 style="color: ${color};">${title} (${items.length} items)</h3>
            <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb; font-size: 12px;">
                <thead style="background: ${color}20;">
                    <tr>
                        <th style="padding: 8px; text-align: left;">Item Code</th>
                        <th style="padding: 8px; text-align: left;">Item Name</th>
                        <th style="padding: 8px; text-align: right;">Planned</th>
                        <th style="padding: 8px; text-align: right;">Actual</th>
                        <th style="padding: 8px; text-align: right;">Variance</th>
                        <th style="padding: 8px; text-align: right;">%</th>
                        <th style="padding: 8px; text-align: right;">Amount</th>
                        <th style="padding: 8px; text-align: center;">Category</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows}
                </tbody>
            </table>
        </div>
    `;
}

// ═══════════════════════════════════════════════════════════
// 🆕 NEW HELPER FUNCTION: CHECK STOCK AVAILABILITY
// ═══════════════════════════════════════════════════════════

function check_stock_availability(frm) {
    if (!frm.doc.materials || frm.doc.materials.length === 0) return {
        has_shortage: false,
        count: 0,
        items: []
    };
    
    let shortageCount = 0;
    let shortageItems = [];
    
    frm.doc.materials.forEach(item => {
        const stock_balance = flt(item.stock_balance);
        const required_qty = flt(item.actual_qty);
        
        if (stock_balance < required_qty) {
            shortageCount++;
            shortageItems.push({
                item: item.item_code,
                name: item.item_name,
                required: required_qty,
                available: stock_balance,
                shortfall: required_qty - stock_balance
            });
        }
    });
    
    if (shortageCount > 0) {
        const d = new frappe.ui.Dialog({
            title: __('⚠️ Stock Shortage Detected'),
            size: 'large',
            fields: [
                {
                    fieldtype: 'HTML',
                    fieldname: 'shortage_info',
                    options: `
                        <div style="padding: 16px; background: #fef2f2; border-radius: 8px; margin-bottom: 16px;">
                            <h4 style="margin: 0 0 8px 0; color: #dc2626;">Stock Shortage Alert</h4>
                            <p style="margin: 0; font-size: 13px; color: #991b1b;">
                                <strong>${shortageCount} items</strong> have insufficient stock.
                            </p>
                        </div>
                        <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
                            <thead>
                                <tr style="background: #fee2e2;">
                                    <th style="padding: 8px; text-align: left;">Item</th>
                                    <th style="padding: 8px; text-align: right;">Required</th>
                                    <th style="padding: 8px; text-align: right;">Available</th>
                                    <th style="padding: 8px; text-align: right;">Shortfall</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${shortageItems.map(item => `
                                    <tr style="border-bottom: 1px solid #fecaca;">
                                        <td style="padding: 8px;">${item.item} - ${item.name}</td>
                                        <td style="padding: 8px; text-align: right;">${item.required.toFixed(2)}</td>
                                        <td style="padding: 8px; text-align: right; color: #dc2626;">${item.available.toFixed(2)}</td>
                                        <td style="padding: 8px; text-align: right; color: #dc2626; font-weight: bold;">${item.shortfall.toFixed(2)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    `
                }
            ],
            primary_action_label: __('OK'),
            primary_action: function() {
                d.hide();
            }
        });
        
        d.show();
        
        return {
            has_shortage: true,
            count: shortageCount,
            items: shortageItems
        };
    }
    
    return {
        has_shortage: false,
        count: 0,
        items: []
    };
}

console.log('✅ Production Material Consumption - Complete Client Scripts Loaded!');