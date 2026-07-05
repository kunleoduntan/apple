// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt

// ═══════════════════════════════════════════════════════════
// 🏭 PRODUCTION - PROFESSIONAL UI
// Clean, insightful production management interface
// ═══════════════════════════════════════════════════════════

const STYLE = {
    // Professional color palette
    primary_bg: '#eafaf0',      // soft mint
    secondary_bg: '#eef7ff',    // light sky
    tertiary_bg: '#f6f0ff',     // light lavender
    highlight_bg: '#fff0f2',    // pale pink
    info_bg: '#e3f2fd',         // light blue
    warning_bg: '#fff7e0',      // warm amber
    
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
        draft: '#2563eb',
        planned: '#667eea',
        in_progress: '#f59e0b',
        completed: '#10b981',
        cancelled: '#dc2626'
    }
};

const PRODUCTION_ICONS = {
    production: '🏭',
    cost: '💰',
    material: '📦',
    labour: '👷',
    overhead: '⚙️',
    stage: '🔄',
    completed: '✅',
    alert: '⚠️'
};

frappe.ui.form.on('Production', {
    onload: function(frm) {
        apply_professional_styling(frm);
    },
    
    refresh: function(frm) {
        apply_professional_styling(frm);
        add_compact_cost_summary(frm);
        add_professional_progress_bar(frm);
        apply_universal_table_styling(frm);
        setup_custom_buttons(frm);
        add_shortage_indicator(frm);
    },
    
    bom_configurator: function(frm) {
        if (frm.doc.bom_configurator) {
            populate_production_from_bom(frm);
        }
    },
    
    planned_qty: function(frm) {
        recalculate_all_quantities(frm);
    }
});

// ═══════════════════════════════════════════════════════════
// 🎨 PROFESSIONAL STYLING
// ═══════════════════════════════════════════════════════════

function apply_professional_styling(frm) {
    setTimeout(() => {
        style_header_badge(frm);
        style_key_fields(frm);
        apply_section_styling(frm);
    }, 200);
}

function style_header_badge(frm) {
    const status = frm.doc.status || 'Draft';
    const statusConfig = {
        'Draft': { color: '#2563eb', bg: '#dbeafe', icon: '📝' },
        'Planned': { color: '#667eea', bg: '#e0e7ff', icon: '📋' },
        'In Progress': { color: '#f59e0b', bg: '#fef3c7', icon: '⚙️' },
        'Completed': { color: '#10b981', bg: '#d1fae5', icon: '✅' },
        'Cancelled': { color: '#dc2626', bg: '#fee2e2', icon: '❌' }
    };
    
    const config = statusConfig[status] || statusConfig['Draft'];
    
    $('.custom-status-badge').remove();
    const badge = $(`
        <div class="custom-status-badge" style="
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
            <span>${config.icon}</span>
            <span>${status.toUpperCase()}</span>
        </div>
    `);
    
    const title = $('.page-title');
    if (title.length && !title.find('.custom-status-badge').length) {
        title.append(badge);
    }
    
    $('.page-head').css({
        'border-bottom': `3px solid ${config.color}`,
        'box-shadow': `0 2px 8px ${config.color}20`
    });
}

function style_key_fields(frm) {
    const fieldStyles = {
        'planned_qty': { bg: STYLE.secondary_bg, border: STYLE.status.planned },
        'total_cost': { bg: STYLE.primary_bg, border: STYLE.status.completed },
        'cost_per_unit': { bg: STYLE.info_bg, border: STYLE.status.planned }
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
            
            if (label.includes('material') || label.includes('cost')) sectionColor = '#8b5cf6';
            if (label.includes('labour') || label.includes('hour')) sectionColor = '#3b82f6';
            if (label.includes('stage') || label.includes('progress')) sectionColor = '#10b981';
            if (label.includes('overhead')) sectionColor = '#f59e0b';
            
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
// 💎 COMPACT COST SUMMARY
// ═══════════════════════════════════════════════════════════

function add_compact_cost_summary(frm) {
    if (frm.is_new()) return;
    
    $('.production-cost-summary').remove();
    
    const material_count = frm.doc.materials ? frm.doc.materials.length : 0;
    const labour_hours = frm.doc.labour ? 
        frm.doc.labour.reduce((sum, l) => sum + (l.hours_total || 0), 0).toFixed(1) : 0;
    const overhead_count = frm.doc.overhead ? frm.doc.overhead.length : 0;
    const has_shortage = frm.doc.has_shortage;
    
    const costSummary = $(`
        <div class="production-cost-summary" style="
            background: white;
            border: 1px solid ${STYLE.border_color};
            border-radius: 12px;
            padding: 20px;
            margin: 20px 0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);">
            
            <!-- Header -->
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 2px solid ${STYLE.section_border};">
                <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #1e293b; display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 20px;">${PRODUCTION_ICONS.cost}</span>
                    Production Cost Summary
                </h3>
                ${has_shortage ? `
                    <span style="background: #fee2e2; color: #dc2626; padding: 4px 12px; border-radius: 12px; font-size: 11px; font-weight: 700;">
                        ${PRODUCTION_ICONS.alert} SHORTAGE
                    </span>
                ` : ''}
            </div>
            
            <!-- Cost Grid -->
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 16px;">
                
                <!-- Material Cost -->
                <div class="cost-metric" style="
                    background: ${STYLE.primary_bg};
                    border: 1.5px solid #d1fae5;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;
                    cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">${PRODUCTION_ICONS.material}</span>
                        <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Materials</span>
                    </div>
                    <div style="font-size: 20px; font-weight: 800; color: #065f46; margin-bottom: 4px;">
                        ${format_currency(frm.doc.total_material_cost || 0)}
                    </div>
                    <div style="font-size: 10px; color: #64748b; font-weight: 500;">
                        ${material_count} items • ${frm.doc.planned_qty || 0} units
                    </div>
                </div>
                
                <!-- Labour Cost -->
                <div class="cost-metric" style="
                    background: ${STYLE.secondary_bg};
                    border: 1.5px solid #bfdbfe;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;
                    cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">${PRODUCTION_ICONS.labour}</span>
                        <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Labour</span>
                    </div>
                    <div style="font-size: 20px; font-weight: 800; color: #1e40af; margin-bottom: 4px;">
                        ${format_currency(frm.doc.total_labour_cost || 0)}
                    </div>
                    <div style="font-size: 10px; color: #64748b; font-weight: 500;">
                        ${labour_hours} hours total
                    </div>
                </div>
                
                <!-- Overhead Cost -->
                <div class="cost-metric" style="
                    background: ${STYLE.warning_bg};
                    border: 1.5px solid #fde68a;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;
                    cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">${PRODUCTION_ICONS.overhead}</span>
                        <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Overhead</span>
                    </div>
                    <div style="font-size: 20px; font-weight: 800; color: #92400e; margin-bottom: 4px;">
                        ${format_currency(frm.doc.total_overhead_cost || 0)}
                    </div>
                    <div style="font-size: 10px; color: #64748b; font-weight: 500;">
                        ${overhead_count} items
                    </div>
                </div>
                
                <!-- Total Cost -->
                <div class="cost-metric" style="
                    background: linear-gradient(135deg, #f0f6ff 0%, #e0e7ff 100%);
                    border: 2px solid #667eea;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;
                    cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">💵</span>
                        <span style="font-size: 11px; color: #667eea; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">TOTAL</span>
                    </div>
                    <div style="font-size: 22px; font-weight: 900; color: #667eea; margin-bottom: 4px;">
                        ${format_currency(frm.doc.total_cost || 0)}
                    </div>
                    <div style="font-size: 10px; color: #667eea; font-weight: 600;">
                        ${format_currency(frm.doc.cost_per_unit || 0)} per unit
                    </div>
                </div>
            </div>
            
            <!-- Key Metrics Row -->
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; padding-top: 16px; border-top: 1px solid ${STYLE.section_border};">
                <div style="text-align: center;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">PLANNED QTY</div>
                    <div style="font-size: 18px; font-weight: 800; color: #1e293b;">${frm.doc.planned_qty || 0}</div>
                </div>
                <div style="text-align: center;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">STAGES</div>
                    <div style="font-size: 18px; font-weight: 800; color: #1e293b;">${frm.doc.stages ? frm.doc.stages.length : 0}</div>
                </div>
                <div style="text-align: center;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">EFFICIENCY</div>
                    <div style="font-size: 18px; font-weight: 800; color: ${has_shortage ? '#dc2626' : '#10b981'};">
                        ${has_shortage ? '⚠️' : '✅'}
                    </div>
                </div>
            </div>
        </div>
    `);
    
    // Add hover effects
    costSummary.find('.cost-metric').on('mouseenter', function() {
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
    
    // Add click handlers
    costSummary.find('.cost-metric').eq(0).on('click', function() {
        frm.scroll_to_field('materials');
    });
    costSummary.find('.cost-metric').eq(1).on('click', function() {
        frm.scroll_to_field('labour');
    });
    costSummary.find('.cost-metric').eq(2).on('click', function() {
        frm.scroll_to_field('overhead');
    });
    
    $('.form-layout:first').prepend(costSummary);
}

// ═══════════════════════════════════════════════════════════
// 📊 PROFESSIONAL PROGRESS BAR
// ═══════════════════════════════════════════════════════════

function add_professional_progress_bar(frm) {
    if (!frm.doc.stages || frm.doc.stages.length === 0) return;
    
    $('.production-progress-bar').remove();
    
    const totalStages = frm.doc.stages.length;
    const completedStages = frm.doc.stages.filter(s => s.status === 'Completed').length;
    const progressPercent = totalStages > 0 ? (completedStages / totalStages) * 100 : 0;
    
    const progressBar = $(`
        <div class="production-progress-bar" style="
            background: white;
            border: 1px solid ${STYLE.border_color};
            border-radius: 12px;
            padding: 20px;
            margin: 20px 0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);">
            
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #1e293b; display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 20px;">${PRODUCTION_ICONS.stage}</span>
                    Production Progress
                </h3>
                <span style="font-size: 14px; font-weight: 700; color: #667eea;">
                    ${completedStages}/${totalStages} Completed
                </span>
            </div>
            
            <!-- Progress Bar -->
            <div style="
                background: #f1f5f9;
                border-radius: 20px;
                height: 32px;
                margin-bottom: 16px;
                overflow: hidden;
                position: relative;
                border: 1px solid ${STYLE.border_color};">
                <div style="
                    background: linear-gradient(90deg, #10b981 0%, #34d399 100%);
                    height: 100%;
                    width: ${progressPercent}%;
                    transition: width 1s ease;
                    display: flex;
                    align-items: center;
                    justify-content: flex-end;
                    padding-right: 12px;">
                    <span style="color: white; font-size: 13px; font-weight: 700; text-shadow: 0 1px 2px rgba(0,0,0,0.3);">
                        ${progressPercent.toFixed(0)}%
                    </span>
                </div>
            </div>
            
            <!-- Stage Pills -->
            <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                ${frm.doc.stages.map((stage, idx) => {
                    const isCompleted = stage.status === 'Completed';
                    const isActive = stage.status === 'In Progress';
                    const bgColor = isCompleted ? STYLE.primary_bg : isActive ? STYLE.warning_bg : '#f8fafc';
                    const borderColor = isCompleted ? '#10b981' : isActive ? '#f59e0b' : STYLE.border_color;
                    const icon = isCompleted ? '✅' : isActive ? '🔄' : '⏸️';
                    
                    return `
                        <div class="stage-pill" data-stage-idx="${idx}" style="
                            background: ${bgColor};
                            border: 1.5px solid ${borderColor};
                            border-radius: 8px;
                            padding: 8px 14px;
                            font-size: 12px;
                            font-weight: 600;
                            color: #1e293b;
                            cursor: pointer;
                            transition: all 0.2s ease;
                            display: flex;
                            align-items: center;
                            gap: 6px;">
                            <span>${icon}</span>
                            <span>${stage.stage_name || `Stage ${idx + 1}`}</span>
                            <span style="font-size: 10px; opacity: 0.7;">(${stage.completed_qty || 0}/${stage.planned_qty})</span>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `);
    
    // Add click handlers
    progressBar.find('.stage-pill').on('click', function() {
        const stageIdx = $(this).data('stage-idx');
        show_stage_details_inline(frm, stageIdx);
    });
    
    // Add hover effects
    progressBar.find('.stage-pill').on('mouseenter', function() {
        $(this).css({
            'transform': 'translateY(-2px)',
            'box-shadow': '0 2px 8px rgba(0, 0, 0, 0.1)'
        });
    }).on('mouseleave', function() {
        $(this).css({
            'transform': 'translateY(0)',
            'box-shadow': 'none'
        });
    });
    
    $('.form-layout:first').prepend(progressBar);
}

// ═══════════════════════════════════════════════════════════
// 📋 UNIVERSAL TABLE STYLING
// ═══════════════════════════════════════════════════════════

function apply_universal_table_styling(frm) {
    setTimeout(() => {
        if (!frm.fields_dict) return;
        
        Object.keys(frm.fields_dict).forEach(fieldname => {
            const field = frm.fields_dict[fieldname];
            if (!field || field.df.fieldtype !== 'Table') return;
            
            const grid = field.grid;
            if (!grid) return;
            
            // Style table header
            grid.wrapper.find('.grid-heading-row').css({
                'background': STYLE.table_header_bg,
                'color': STYLE.table_header_text,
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
                'color': STYLE.table_header_text + ' !important',
                'font-weight': '700'
            });
            
            // Add borders to header cells
            grid.wrapper.find('.grid-heading-row .col').css({
                'border-right': `1px solid rgba(30, 58, 138, 0.1)`,
                'padding': '12px 8px'
            });
            
            // Style table rows
            grid.wrapper.find('.grid-row').each((i, row) => {
                $(row).css({
                    'background-color': i % 2 === 0 ? STYLE.row1 : STYLE.row2,
                    'transition': 'all 0.2s ease',
                    'border-bottom': `1px solid ${STYLE.table_border}`,
                    'border-left': `1px solid ${STYLE.table_border}`,
                    'border-right': `1px solid ${STYLE.table_border}`
                });
                
                // Add borders to cells
                $(row).find('.col').css({
                    'border-right': `1px solid ${STYLE.table_border}`,
                    'padding': '10px 8px'
                });
                
                $(row).find('.col:last-child').css({
                    'border-right': 'none'
                });
                
                // Hover effect
                $(row).hover(
                    function() {
                        $(this).css({
                            'background-color': '#f0f9ff',
                            'box-shadow': '0 2px 4px rgba(0, 0, 0, 0.06)'
                        });
                    },
                    function() {
                        $(this).css({
                            'background-color': i % 2 === 0 ? STYLE.row1 : STYLE.row2,
                            'box-shadow': 'none'
                        });
                    }
                );
            });
            
            // Style grid container
            grid.wrapper.css({
                'border': `1px solid ${STYLE.table_border}`,
                'border-radius': '8px',
                'overflow': 'hidden',
                'box-shadow': '0 1px 3px rgba(0, 0, 0, 0.08)',
                'margin-bottom': '16px'
            });
            
            grid.wrapper.find('.grid-body').css({
                'border-top': `2px solid ${STYLE.table_border}`
            });
        });
    }, 200);
}

// ═══════════════════════════════════════════════════════════
// 🔄 BOM POPULATION & CALCULATIONS
// ═══════════════════════════════════════════════════════════

function populate_production_from_bom(frm) {
    frappe.show_alert({
        message: __('🔄 Loading BOM data...'),
        indicator: 'blue'
    });
    
    frappe.db.get_doc('BOM Configurator', frm.doc.bom_configurator)
        .then(bom => {
            if (!bom || bom.docstatus !== 1) {
                frappe.msgprint({
                    title: __('BOM Not Ready'),
                    message: __('The selected BOM must be submitted before use'),
                    indicator: 'orange'
                });
                return;
            }
            
            frm.set_value('finished_item', bom.product);
            frm.set_value('company', bom.company);
            frm.set_value('uom', bom.unit_of_measure);
            
            if (!frm.doc.planned_qty || frm.doc.planned_qty === 0) {
                frm.set_value('planned_qty', 1);
            }
            
            frm.clear_table('materials');
            frm.clear_table('labour');
            frm.clear_table('overhead');
            frm.clear_table('subcontract');
            frm.clear_table('stages');
            
            if (bom.raw_materials) populate_materials_table(frm, bom);
            if (bom.labour_lines) populate_labour_table(frm, bom);
            if (bom.overhead_lines) populate_overhead_table(frm, bom);
            if (bom.subcontract_lines) populate_subcontract_table(frm, bom);
            if (bom.stages) populate_stages_table(frm, bom);
            
            frm.refresh_field('materials');
            frm.refresh_field('labour');
            frm.refresh_field('overhead');
            frm.refresh_field('subcontract');
            frm.refresh_field('stages');
            
            calculate_production_totals(frm);
            check_all_material_availability(frm);
            
            frappe.show_alert({
                message: __('✅ BOM data loaded successfully'),
                indicator: 'green'
            }, 3);
        })
        .catch(err => {
            console.error('Error fetching BOM:', err);
            frappe.msgprint({
                title: __('Error'),
                message: __('Failed to load BOM: {0}', [err.message]),
                indicator: 'red'
            });
        });
}

function populate_materials_table(frm, bom) {
    const planned_qty = frm.doc.planned_qty || 1;
    const rm_source_warehouse = frm.doc.source_warehouse;
    bom.raw_materials.forEach(material => {
        let row = frm.add_child('materials');
        row.item = material.item;
        row.item_name = material.item_name;
        row.uom = material.uom;
        row.qty_per_unit = material.qty_per_unit;
        row.rate = material.rate;
        row.warehouse = rm_source_warehouse;
        row.allow_substitution = material.allow_substitution;
        row.wastage_pct = material.wastage_pct || 0;
        
        let wastage_multiplier = 1 + (material.wastage_pct || 0) / 100;
        row.qty_required = material.qty_per_unit * planned_qty * wastage_multiplier;
        row.amount = row.qty_required * material.rate;
        
        row.stock_balance = 0;
        row.shortfall_qty = 0;
        row.reserved_qty = 0;
    });
}

function populate_labour_table(frm, bom) {
    const planned_qty = frm.doc.planned_qty || 1;
    bom.labour_lines.forEach(labour => {
        let row = frm.add_child('labour');
        row.role_or_operation = labour.role_or_operation;
        row.hours_per_unit = labour.hours_per_unit;
        row.hourly_rate = labour.hourly_rate;
        row.description = labour.description;
        row.hours_total = labour.hours_per_unit * planned_qty;
        row.amount = row.hours_total * labour.hourly_rate;
        row.actual_hours = 0;
    });
}

function populate_overhead_table(frm, bom) {
    const planned_qty = frm.doc.planned_qty || 1;
    let total_labour_hours = 0;
    let total_material_cost = 0;
    
    if (frm.doc.labour) {
        total_labour_hours = frm.doc.labour.reduce((sum, l) => sum + (l.hours_total || 0), 0);
    }
    if (frm.doc.materials) {
        total_material_cost = frm.doc.materials.reduce((sum, m) => sum + (m.amount || 0), 0);
    }
    
    bom.overhead_lines.forEach(overhead => {
        let row = frm.add_child('overhead');
        row.description = overhead.description;
        row.basis = overhead.basis;
        row.value = overhead.value;
        
        if (overhead.basis === 'per_unit') {
            row.amount = overhead.value * planned_qty;
        } else if (overhead.basis === 'per_hour') {
            row.amount = overhead.value * total_labour_hours;
        } else if (overhead.basis === 'percent_of_materials') {
            row.amount = (overhead.value / 100) * total_material_cost;
        } else {
            row.amount = 0;
        }
        
        row.actual_amount = 0;
    });
}

function populate_subcontract_table(frm, bom) {
    bom.subcontract_lines.forEach(subcontract => {
        let row = frm.add_child('subcontract');
        row.subcontractor = subcontract.subcontractor;
        row.operation = subcontract.operation;
        row.rate = subcontract.rate;
        row.amount = subcontract.amount;
        row.description = subcontract.description;
        row.status = 'Pending';
    });
}

function populate_stages_table(frm, bom) {
    const planned_qty = frm.doc.planned_qty || 1;
    bom.stages.forEach(stage => {
        let row = frm.add_child('stages');
        row.stage_name = stage.stage_name;
        row.sequence = stage.sequence;
        row.expected_yield_pct = stage.expected_yield_pct || 100;
        row.expected_lead_time = stage.expected_lead_time;
        row.qc_checklist_template = stage.qc_checklist_template;
        row.description = stage.description;
        row.planned_qty = planned_qty;
        row.completed_qty = 0;
        row.status = 'Not Started';
        row.qc_status = '';
        row.actual_labour_hours = 0;
        row.actual_overhead_amount = 0;
    });
}

function recalculate_all_quantities(frm) {
    const planned_qty = frm.doc.planned_qty || 1;
    
    if (frm.doc.materials) {
        frm.doc.materials.forEach(material => {
            if (material.qty_per_unit) {
                let wastage_multiplier = 1 + (material.wastage_pct || 0) / 100;
                material.qty_required = material.qty_per_unit * planned_qty * wastage_multiplier;
                material.amount = material.qty_required * (material.rate || 0);
                if (material.stock_balance) {
                    material.shortfall_qty = Math.max(0, material.qty_required - material.stock_balance);
                }
            }
        });
        frm.refresh_field('materials');
    }
    
    if (frm.doc.labour) {
        frm.doc.labour.forEach(labour => {
            if (labour.hours_per_unit) {
                labour.hours_total = labour.hours_per_unit * planned_qty;
                labour.amount = labour.hours_total * (labour.hourly_rate || 0);
            }
        });
        frm.refresh_field('labour');
    }
    
    if (frm.doc.overhead) {
        let total_labour_hours = frm.doc.labour ? 
            frm.doc.labour.reduce((sum, l) => sum + (l.hours_total || 0), 0) : 0;
        let total_material_cost = frm.doc.materials ? 
            frm.doc.materials.reduce((sum, m) => sum + (m.amount || 0), 0) : 0;
        
        frm.doc.overhead.forEach(overhead => {
            if (overhead.basis === 'per_unit') {
                overhead.amount = (overhead.value || 0) * planned_qty;
            } else if (overhead.basis === 'per_hour') {
                overhead.amount = (overhead.value || 0) * total_labour_hours;
            } else if (overhead.basis === 'percent_of_materials') {
                overhead.amount = ((overhead.value || 0) / 100) * total_material_cost;
            }
        });
        frm.refresh_field('overhead');
    }
    
    if (frm.doc.stages) {
        frm.doc.stages.forEach(stage => {
            stage.planned_qty = planned_qty;
        });
        frm.refresh_field('stages');
    }
    
    calculate_production_totals(frm);
    check_all_material_availability(frm);
}

function calculate_production_totals(frm) {
    let total_material_cost = frm.doc.materials ? 
        frm.doc.materials.reduce((sum, m) => sum + (m.amount || 0), 0) : 0;
    frm.set_value('total_material_cost', total_material_cost);
    
    let total_labour_cost = frm.doc.labour ? 
        frm.doc.labour.reduce((sum, l) => sum + (l.amount || 0), 0) : 0;
    frm.set_value('total_labour_cost', total_labour_cost);
    
    let total_overhead_cost = frm.doc.overhead ? 
        frm.doc.overhead.reduce((sum, o) => sum + (o.amount || 0), 0) : 0;
    frm.set_value('total_overhead_cost', total_overhead_cost);
    
    let total_subcontract_cost = frm.doc.subcontract ? 
        frm.doc.subcontract.reduce((sum, s) => sum + (s.amount || 0), 0) : 0;
    frm.set_value('total_subcontract_cost', total_subcontract_cost);
    
    let total_cost = total_material_cost + total_labour_cost + total_overhead_cost + total_subcontract_cost;
    frm.set_value('total_cost', total_cost);
    
    if (frm.doc.planned_qty && frm.doc.planned_qty > 0) {
        frm.set_value('cost_per_unit', total_cost / frm.doc.planned_qty);
    } else {
        frm.set_value('cost_per_unit', 0);
    }
}

function check_all_material_availability(frm) {
    if (!frm.doc.materials || frm.doc.materials.length === 0) return;
    
    let has_shortage = false;
    let promises = [];
    
    frm.doc.materials.forEach((material, idx) => {
        if (material.item && (material.warehouse || frm.doc.source_warehouse)) {
            let warehouse = material.warehouse || frm.doc.source_warehouse;
            
            let promise = frappe.db.get_value('Bin', {
                'item_code': material.item,
                'warehouse': warehouse
            }, 'actual_qty')
                .then(r => {
                    let stock_balance = r.message ? r.message.actual_qty : 0;
                    frappe.model.set_value(material.doctype, material.name, 'stock_balance', stock_balance);
                    
                    let shortfall = Math.max(0, material.qty_required - stock_balance);
                    frappe.model.set_value(material.doctype, material.name, 'shortfall_qty', shortfall);
                    
                    if (shortfall > 0) has_shortage = true;
                })
                .catch(err => console.error('Error getting stock balance:', err));
            
            promises.push(promise);
        }
    });
    
    Promise.all(promises).then(() => {
        frm.set_value('has_shortage', has_shortage ? 1 : 0);
        frm.refresh_field('materials');
        
        if (has_shortage) {
            frappe.show_alert({
                message: __('⚠️ Material shortages detected'),
                indicator: 'orange'
            }, 5);
        }
    });
}

// ═══════════════════════════════════════════════════════════
// 🛠️ HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════

function setup_custom_buttons(frm) {
    frm.page.clear_custom_buttons();
    
    if (frm.doc.docstatus === 1) {
        if (frm.doc.has_shortage) {
            frm.add_custom_button(__('Resolve Shortages'), function() {
                show_shortage_dialog(frm);
            }, __('Actions'));
        }
        
        if (frm.doc.status === 'Planned' && !frm.doc.has_shortage) {
            frm.add_custom_button(__('Start Production'), function() {
                start_production(frm);
            }, __('Actions'));
        }
        
        if (frm.doc.status === 'In Progress') {
            frm.add_custom_button(__('Complete Production'), function() {
                complete_production(frm);
            }, __('Actions'));
        }
    }
}

function show_shortage_dialog(frm) {
    const shortage_items = frm.doc.materials ? frm.doc.materials.filter(m => m.shortfall_qty > 0) : [];
    
    let msg = '<table class="table table-bordered"><thead><tr><th>Item</th><th>Required</th><th>Available</th><th>Shortage</th></tr></thead><tbody>';
    shortage_items.forEach(item => {
        msg += `<tr><td>${item.item_name || item.item}</td><td>${item.qty_required} ${item.uom}</td><td>${item.stock_balance} ${item.uom}</td><td style="color: red;">${item.shortfall_qty} ${item.uom}</td></tr>`;
    });
    msg += '</tbody></table>';
    
    frappe.msgprint({
        title: __('Material Shortages'),
        message: msg,
        indicator: 'red'
    });
}

function start_production(frm) {
    frappe.confirm(__('Start production?'), () => {
        frappe.call({
            method: 'frappe.client.set_value',
            args: {
                doctype: 'Production',
                name: frm.doc.name,
                fieldname: 'status',
                value: 'In Progress'
            },
            callback: function(r) {
                if (!r.exc) {
                    frappe.show_alert({
                        message: __('Production started!'),
                        indicator: 'green'
                    });
                    frm.reload_doc();
                }
            }
        });
    });
}

function complete_production(frm) {
    frappe.confirm(__('Complete production?'), () => {
        frappe.call({
            method: 'frappe.client.set_value',
            args: {
                doctype: 'Production',
                name: frm.doc.name,
                fieldname: 'status',
                value: 'Completed'
            },
            callback: function(r) {
                if (!r.exc) {
                    frappe.show_alert({
                        message: __('Production completed! 🎉'),
                        indicator: 'green'
                    });
                    frm.reload_doc();
                }
            }
        });
    });
}

function show_stage_details_inline(frm, idx) {
    if (!frm.doc.stages || !frm.doc.stages[idx]) return;
    
    const stage = frm.doc.stages[idx];
    frappe.msgprint({
        title: __('Stage: {0}', [stage.stage_name]),
        message: `
            <div style="font-size: 14px;">
                <p><strong>Status:</strong> ${stage.status}</p>
                <p><strong>Planned Qty:</strong> ${stage.planned_qty}</p>
                <p><strong>Completed:</strong> ${stage.completed_qty || 0}</p>
                <p><strong>Lead Time:</strong> ${stage.expected_lead_time || 'N/A'} days</p>
            </div>
        `,
        indicator: 'blue'
    });
}

function add_shortage_indicator(frm) {
    if (frm.doc.has_shortage && !frm.doc.__islocal) {
        frm.dashboard.add_indicator(__('Material Shortage Detected'), 'red');
    }
}

function format_currency(amount) {
    if (typeof amount !== 'number') amount = parseFloat(amount) || 0;
    return frappe.format(amount, { fieldtype: 'Currency' });
}


frappe.ui.form.on("Production", {
    source_warehouse: function(frm) {
        const rm_source_warehouse = frm.doc.source_warehouse;

        if (!rm_source_warehouse) return;

        // Loop through materials table
        (frm.doc.materials || []).forEach(row => {
            frappe.model.set_value(row.doctype, row.name, "warehouse", rm_source_warehouse);
        });

        frm.refresh_field("materials");
    }
});





// Add this to your existing production.js

// ═══════════════════════════════════════════════════════════
// 🎯 STAGE PROGRESSION MANAGEMENT
// ═══════════════════════════════════════════════════════════

frappe.ui.form.on('Production', {
    refresh: function(frm) {
        // ... your existing refresh code ...
        
        add_stage_progression_ui(frm);
        add_ai_efficiency_dashboard(frm);
        setup_stage_action_buttons(frm);
    }
});


function add_stage_progression_ui(frm) {
    if (!frm.doc.stages || frm.doc.stages.length === 0) return;
    
    $('.production-stage-timeline').remove();
    
    const timeline = $(`
        <div class="production-stage-timeline" style="
            background: white;
            border: 1px solid #e5e7eb;
            border-radius: 12px;
            padding: 24px;
            margin: 20px 0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);">
            
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #1e293b; display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 20px;">🔄</span>
                    Production Stage Timeline
                </h3>
                <div style="display: flex; gap: 12px; align-items: center;">
                    ${get_batch_badge(frm)}
                    ${get_status_badge(frm.doc.status)}
                </div>
            </div>
            
            <!-- Timeline Container -->
            <div class="stage-timeline-container" style="position: relative; padding: 20px 0;">
                ${generate_stage_timeline(frm)}
            </div>
        </div>
    `);
    
    $('.form-layout:first').prepend(timeline);
}


function generate_stage_timeline(frm) {
    const stages = frm.doc.stages;
    const totalStages = stages.length;
    
    let html = `<div style="display: flex; justify-content: space-between; position: relative;">`;
    
    // Connection line
    html += `<div style="
        position: absolute;
        top: 30px;
        left: 5%;
        right: 5%;
        height: 4px;
        background: linear-gradient(to right, #e5e7eb 0%, #e5e7eb 100%);
        z-index: 0;
    "></div>`;
    
    stages.forEach((stage, idx) => {
        const statusConfig = get_stage_status_config(stage.status);
        const isActive = stage.status === 'In Progress';
        const isCompleted = stage.status === 'Completed';
        const isPending = stage.status === 'Not Started';
        
        // Calculate time info
        let timeInfo = '';
        if (stage.started_at && stage.completed_at) {
            const hours = stage.actual_hours || 0;
            timeInfo = `${hours.toFixed(1)}h`;
        } else if (stage.started_at) {
            timeInfo = 'In progress...';
        }
        
        // Efficiency badge
        let efficiencyBadge = '';
        if (stage.time_efficiency_pct) {
            const effColor = get_efficiency_color(stage.time_efficiency_pct);
            efficiencyBadge = `
                <div style="
                    background: ${effColor}20;
                    color: ${effColor};
                    padding: 2px 8px;
                    border-radius: 8px;
                    font-size: 10px;
                    font-weight: 700;
                    margin-top: 4px;">
                    ${stage.time_efficiency_pct.toFixed(0)}% Efficient
                </div>
            `;
        }
        
        html += `
            <div class="stage-node" data-stage-idx="${idx}" style="
                position: relative;
                z-index: 1;
                flex: 1;
                display: flex;
                flex-direction: column;
                align-items: center;
                cursor: pointer;
                transition: all 0.3s ease;">
                
                <!-- Stage Circle -->
                <div style="
                    width: 60px;
                    height: 60px;
                    border-radius: 50%;
                    background: ${statusConfig.bg};
                    border: 4px solid ${statusConfig.color};
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 24px;
                    box-shadow: 0 4px 12px ${statusConfig.color}40;
                    margin-bottom: 12px;
                    transition: all 0.3s ease;">
                    ${statusConfig.icon}
                </div>
                
                <!-- Stage Info -->
                <div style="text-align: center; max-width: 120px;">
                    <div style="
                        font-size: 12px;
                        font-weight: 700;
                        color: #1e293b;
                        margin-bottom: 4px;
                        line-height: 1.3;">
                        ${stage.stage_name}
                    </div>
                    <div style="font-size: 10px; color: #64748b; margin-bottom: 4px;">
                        ${stage.completed_qty || 0}/${stage.planned_qty} units
                    </div>
                    ${timeInfo ? `<div style="font-size: 10px; color: #64748b;">${timeInfo}</div>` : ''}
                    ${efficiencyBadge}
                    
                    <!-- Action Button -->
                    ${generate_stage_action_button(frm, stage, idx)}
                </div>
            </div>
        `;
    });
    
    html += `</div>`;
    
    return html;
}


function generate_stage_action_button(frm, stage, idx) {
    if (frm.doc.docstatus !== 1) return '';
    
    const canStart = stage.status === 'Not Started' && (idx === 0 || frm.doc.stages[idx - 1].status === 'Completed');
    const canComplete = stage.status === 'In Progress';
    const canApproveQC = stage.qc_status === 'Pending';
    
    if (canStart) {
        return `
            <button class="btn btn-xs btn-success stage-start-btn" 
                data-stage-idx="${idx}"
                style="margin-top: 8px; font-size: 10px; padding: 4px 12px;">
                ▶️ Start
            </button>
        `;
    } else if (canComplete) {
        return `
            <button class="btn btn-xs btn-primary stage-complete-btn" 
                data-stage-idx="${idx}"
                style="margin-top: 8px; font-size: 10px; padding: 4px 12px;">
                ✅ Complete
            </button>
        `;
    } else if (canApproveQC) {
        return `
            <button class="btn btn-xs btn-warning stage-qc-btn" 
                data-stage-idx="${idx}"
                style="margin-top: 8px; font-size: 10px; padding: 4px 12px;">
                🔍 QC Review
            </button>
        `;
    }
    
    return '';
}


function setup_stage_action_buttons(frm) {
    setTimeout(() => {
        // Start Stage
        $('.stage-start-btn').off('click').on('click', function(e) {
            e.stopPropagation();
            const idx = $(this).data('stage-idx');
            start_stage_action(frm, idx);
        });
        
        // Complete Stage
        $('.stage-complete-btn').off('click').on('click', function(e) {
            e.stopPropagation();
            const idx = $(this).data('stage-idx');
            complete_stage_action(frm, idx);
        });
        
        // QC Review
        $('.stage-qc-btn').off('click').on('click', function(e) {
            e.stopPropagation();
            const idx = $(this).data('stage-idx');
            qc_review_action(frm, idx);
        });
        
        // Click on stage node to view details
        $('.stage-node').off('click').on('click', function() {
            const idx = $(this).data('stage-idx');
            show_stage_details_dialog(frm, idx);
        });
        
        // Hover effects
        $('.stage-node').hover(
            function() {
                $(this).find('div:first').css({
                    'transform': 'scale(1.1)',
                    'box-shadow': '0 6px 16px rgba(0, 0, 0, 0.15)'
                });
            },
            function() {
                $(this).find('div:first').css({
                    'transform': 'scale(1)',
                    'box-shadow': ''
                });
            }
        );
    }, 300);
}


function start_stage_action(frm, idx) {
    const stage = frm.doc.stages[idx];
    
    frappe.confirm(
        `Start stage: <strong>${stage.stage_name}</strong>?`,
        () => {
            frappe.call({
                method: 'apple.apple.doctype.production.production.start_stage',
                args: {
                    production_name: frm.doc.name,
                    stage_idx: idx
                },
                freeze: true,
                freeze_message: __('Starting stage...'),
                callback: function(r) {
                    if (!r.exc) {
                        frappe.show_alert({
                            message: __('✅ Stage started successfully'),
                            indicator: 'green'
                        }, 5);
                        frm.reload_doc();
                    }
                }
            });
        }
    );
}


function complete_stage_action(frm, idx) {
    const stage = frm.doc.stages[idx];
    
    let d = new frappe.ui.Dialog({
        title: `Complete Stage: ${stage.stage_name}`,
        fields: [
            {
                fieldtype: 'Float',
                fieldname: 'completed_qty',
                label: 'Completed Quantity',
                reqd: 1,
                default: stage.planned_qty
            },
            {
                fieldtype: 'Small Text',
                fieldname: 'remarks',
                label: 'Remarks'
            }
        ],
        primary_action_label: 'Complete Stage',
        primary_action(values) {
            frappe.call({
                method: 'apple.apple.doctype.production.production.complete_stage',
                args: {
                    production_name: frm.doc.name,
                    stage_idx: idx,
                    completed_qty: values.completed_qty,
                    remarks: values.remarks
                },
                freeze: true,
                freeze_message: __('Completing stage...'),
                callback: function(r) {
                    if (!r.exc) {
                        d.hide();
                        frappe.show_alert({
                            message: __('✅ Stage completed successfully'),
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


function qc_review_action(frm, idx) {
    const stage = frm.doc.stages[idx];
    
    let d = new frappe.ui.Dialog({
        title: `QC Review: ${stage.stage_name}`,
        fields: [
            {
                fieldtype: 'Select',
                fieldname: 'qc_passed',
                label: 'QC Result',
                options: 'Pass\nFail',
                reqd: 1,
                default: 'Pass'
            },
            {
                fieldtype: 'Small Text',
                fieldname: 'qc_remarks',
                label: 'QC Remarks',
                reqd: 1
            }
        ],
        primary_action_label: 'Submit QC Result',
        primary_action(values) {
            frappe.call({
                method: 'apple.apple.doctype.production.production.approve_stage_qc',
                args: {
                    production_name: frm.doc.name,
                    stage_idx: idx,
                    qc_passed: values.qc_passed === 'Pass',
                    qc_remarks: values.qc_remarks
                },
                freeze: true,
                callback: function(r) {
                    if (!r.exc) {
                        d.hide();
                        frappe.show_alert({
                            message: values.qc_passed === 'Pass' ? 
                                __('✅ QC Approved') : __('❌ QC Failed - Stage reset'),
                            indicator: values.qc_passed === 'Pass' ? 'green' : 'red'
                        }, 5);
                        frm.reload_doc();
                    }
                }
            });
        }
    });
    
    d.show();
}


// ═══════════════════════════════════════════════════════════
// 🤖 AI EFFICIENCY DASHBOARD
// ═══════════════════════════════════════════════════════════

function add_ai_efficiency_dashboard(frm) {
    if (frm.is_new() || !frm.doc.overall_efficiency_score) return;
    
    $('.ai-efficiency-dashboard').remove();
    
    const score = frm.doc.overall_efficiency_score || 0;
    const rating = frm.doc.efficiency_rating || 'N/A';
    const color = frm.doc.efficiency_color || '#6b7280';
    
    const dashboard = $(`
        <div class="ai-efficiency-dashboard" style="
            background: linear-gradient(135deg, ${color}10 0%, ${color}05 100%);
            border: 2px solid ${color}40;
            border-radius: 12px;
            padding: 24px;
            margin: 20px 0;
            box-shadow: 0 4px 12px ${color}30;">
            
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                
                <!-- Left: Score Display -->
                <div style="flex: 1;">
                    <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
                        <div style="font-size: 32px;">🤖</div>
                        <div>
                            <div style="font-size: 13px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">
                                AI Efficiency Analysis
                            </div>
                            <div style="font-size: 24px; font-weight: 900; color: ${color};">
                                ${rating}
                            </div>
                        </div>
                    </div>
                    
                    <!-- Score Gauge -->
                    <div style="margin-bottom: 20px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                            <span style="font-size: 12px; color: #64748b; font-weight: 600;">Overall Score</span>
                            <span style="font-size: 16px; font-weight: 800; color: ${color};">${score.toFixed(1)}%</span>
                        </div>
                        <div style="
                            background: #f1f5f9;
                            border-radius: 20px;
                            height: 24px;
                            overflow: hidden;
                            border: 1px solid #e5e7eb;">
                            <div style="
                                background: linear-gradient(90deg, ${color} 0%, ${color}cc 100%);
                                height: 100%;
                                width: ${score}%;
                                transition: width 1s ease;
                                box-shadow: inset 0 2px 4px rgba(0,0,0,0.1);">
                            </div>
                        </div>
                    </div>
                    
                    ${generate_efficiency_metrics(frm)}
                </div>
                
                <!-- Right: AI Insights -->
                <div style="flex: 1; margin-left: 24px;">
                    ${generate_ai_insights_panel(frm)}
                </div>
            </div>
        </div>
    `);
    
    $('.form-layout:first').prepend(dashboard);
}


function generate_efficiency_metrics(frm) {
    if (!frm.doc.stages) return '';
    
    const completed = frm.doc.stages.filter(s => s.status === 'Completed');
    
    let avgTimeEff = 0;
    let avgYieldEff = 0;
    
    if (completed.length > 0) {
        avgTimeEff = completed.reduce((sum, s) => sum + (s.time_efficiency_pct || 0), 0) / completed.length;
        avgYieldEff = completed.reduce((sum, s) => sum + (s.yield_efficiency_pct || 0), 0) / completed.length;
    }
    
    return `
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
            ${create_metric_card('⏱️', 'Time Efficiency', avgTimeEff, '%')}
            ${create_metric_card('🎯', 'Yield Efficiency', avgYieldEff, '%')}
            ${create_metric_card('✅', 'Completed Stages', completed.length, `/${frm.doc.stages.length}`)}
        </div>
    `;
}


function create_metric_card(icon, label, value, suffix) {
    return `
        <div style="
            background: white;
            border: 1px solid #e5e7eb;
            border-radius: 8px;
            padding: 12px;
            text-align: center;">
            <div style="font-size: 20px; margin-bottom: 4px;">${icon}</div>
            <div style="font-size: 10px; color: #64748b; margin-bottom: 4px;">${label}</div>
            <div style="font-size: 18px; font-weight: 800; color: #1e293b;">
                ${typeof value === 'number' ? value.toFixed(1) : value}${suffix}
            </div>
        </div>
    `;
}


function generate_ai_insights_panel(frm) {
    let insights = [];
    
    try {
        if (frm.doc.ai_efficiency_insights) {
            insights = JSON.parse(frm.doc.ai_efficiency_insights);
        }
    } catch (e) {
        console.error('Error parsing insights:', e);
    }
    
    if (insights.length === 0) {
        return `
            <div style="
                background: white;
                border: 1px solid #e5e7eb;
                border-radius: 8px;
                padding: 16px;
                text-align: center;
                color: #64748b;">
                <div style="font-size: 32px; margin-bottom: 8px;">✨</div>
                <div style="font-size: 12px;">No insights available yet</div>
            </div>
        `;
    }
    
    let html = '<div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px;">';
    html += '<div style="font-size: 12px; font-weight: 700; color: #1e293b; margin-bottom: 12px; display: flex; align-items: center; gap: 6px;">';
    html += '<span>💡</span> AI Insights & Recommendations';
    html += '</div>';
    
    insights.forEach(insight => {
        const severityConfig = {
            'high': { color: '#dc2626', icon: '🔴' },
            'medium': { color: '#f59e0b', icon: '🟡' },
            'low': { color: '#3b82f6', icon: '🔵' },
            'info': { color: '#10b981', icon: '✅' }
        };
        
        const config = severityConfig[insight.severity] || severityConfig['info'];
        
        html += `
            <div style="
                background: ${config.color}10;
                border-left: 3px solid ${config.color};
                border-radius: 6px;
                padding: 10px;
                margin-bottom: 8px;">
                <div style="display: flex; align-items: start; gap: 8px;">
                    <span style="font-size: 14px;">${config.icon}</span>
                    <div style="flex: 1;">
                        <div style="font-size: 11px; font-weight: 600; color: ${config.color}; margin-bottom: 4px;">
                            ${insight.message}
                        </div>
                        <div style="font-size: 10px; color: #64748b;">
                            💡 ${insight.recommendation}
                        </div>
                    </div>
                </div>
            </div>
        `;
    });
    
    html += '</div>';
    return html;
}


// ═══════════════════════════════════════════════════════════
// 🎨 HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════

function get_stage_status_config(status) {
    const configs = {
        'Not Started': { color: '#9ca3af', bg: '#f3f4f6', icon: '⏸️' },
        'In Progress': { color: '#f59e0b', bg: '#fef3c7', icon: '🔄' },
        'QC Pending': { color: '#3b82f6', bg: '#dbeafe', icon: '🔍' },
        'Completed': { color: '#10b981', bg: '#d1fae5', icon: '✅' },
        'On Hold': { color: '#dc2626', bg: '#fee2e2', icon: '⏸️' }
    };
    return configs[status] || configs['Not Started'];
}


function get_efficiency_color(efficiency) {
    if (efficiency >= 100) return '#10b981';
    if (efficiency >= 80) return '#3b82f6';
    if (efficiency >= 60) return '#f59e0b';
    return '#dc2626';
}


function get_batch_badge(frm) {
    if (!frm.doc.batch_no) return '';
    return `
        <div style="
            background: #f0f9ff;
            border: 1.5px solid #3b82f6;
            border-radius: 8px;
            padding: 4px 12px;
            font-size: 11px;
            font-weight: 700;
            color: #1e40af;
            display: flex;
            align-items: center;
            gap: 4px;">
            <span>📦</span>
            ${frm.doc.batch_no}
        </div>
    `;
}


function get_status_badge(status) {
    const configs = {
        'Draft': { color: '#2563eb', bg: '#dbeafe' },
        'Planned': { color: '#667eea', bg: '#e0e7ff' },
        'In Progress': { color: '#f59e0b', bg: '#fef3c7' },
        'Completed': { color: '#10b981', bg: '#d1fae5' },
        'Cancelled': { color: '#dc2626', bg: '#fee2e2' }
    };
    const config = configs[status] || configs['Draft'];
    
    return `
        <div style="
            background: ${config.bg};
            border: 1.5px solid ${config.color};
            border-radius: 8px;
            padding: 4px 12px;
            font-size: 11px;
            font-weight: 700;
            color: ${config.color};">
            ${status}
        </div>
    `;
}


function show_stage_details_dialog(frm, idx) {
    const stage = frm.doc.stages[idx];
    
    let html = `
        <div style="padding: 12px;">
            <table class="table table-bordered" style="margin: 0;">
                <tr>
                    <td style="font-weight: 600; width: 40%;">Status</td>
                    <td>${stage.status}</td>
                </tr>
                <tr>
                    <td style="font-weight: 600;">Planned Qty</td>
                    <td>${stage.planned_qty}</td>
                </tr>
                <tr>
                    <td style="font-weight: 600;">Completed Qty</td>
                    <td>${stage.completed_qty || 0}</td>
                </tr>
                ${stage.started_at ? `
                <tr>
                    <td style="font-weight: 600;">Started At</td>
                    <td>${frappe.datetime.str_to_user(stage.started_at)}</td>
                </tr>
                ` : ''}
                ${stage.completed_at ? `
                <tr>
                    <td style="font-weight: 600;">Completed At</td>
                    <td>${frappe.datetime.str_to_user(stage.completed_at)}</td>
                </tr>
                ` : ''}
                ${stage.actual_hours ? `
                <tr>
                    <td style="font-weight: 600;">Actual Hours</td>
                    <td>${stage.actual_hours.toFixed(2)} hours</td>
                </tr>
                ` : ''}
                ${stage.time_efficiency_pct ? `
                <tr>
                    <td style="font-weight: 600;">Time Efficiency</td>
                    <td style="color: ${get_efficiency_color(stage.time_efficiency_pct)}; font-weight: 700;">
                        ${stage.time_efficiency_pct.toFixed(1)}%
                    </td>
                </tr>
                ` : ''}
            </table>
        </div>
    `;
    
    frappe.msgprint({
        title: `Stage: ${stage.stage_name}`,
        message: html,
        indicator: 'blue'
    });
}

console.log('✅ Production Stage Progression & AI Efficiency UI Loaded!');




console.log('✅ Production - Professional UI Loaded!');