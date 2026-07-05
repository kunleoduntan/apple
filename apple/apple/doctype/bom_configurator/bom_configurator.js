// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt

// ═══════════════════════════════════════════════════════════
// 📋 BOM CONFIGURATOR - PROFESSIONAL UI
// Clean, insightful BOM management with real-time calculations
// ═══════════════════════════════════════════════════════════

const BOM_STYLE = {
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
    section_border: '#e5e7eb'
};

const BOM_ICONS = {
    bom: '📋',
    cost: '💰',
    material: '📦',
    labour: '👷',
    overhead: '⚙️',
    subcontract: '🏢',
    margin: '📈',
    price: '💵',
    analysis: '📊'
};

frappe.ui.form.on('BOM Configurator', {
    onload: function(frm) {
        apply_bom_professional_styling(frm);
    },
    
    refresh: function(frm) {
        apply_bom_professional_styling(frm);
        add_bom_cost_cards(frm);
        apply_bom_table_styling(frm);
        setup_bom_custom_buttons(frm);
        add_cost_indicators(frm);
        
        if (!frm.is_new()) {
            setup_cost_preview_panel(frm);
        }
    },
    
    product: function(frm) {
        if (frm.doc.product) {
            frappe.db.get_doc('Item', frm.doc.product).then(item => {
                frm.set_value('unit_of_measure', item.stock_uom);
                if (item.image) {
                    show_product_preview(frm, item);
                }
            });
        }
    },
    
    yield_per_run: function(frm) {
        recalculate_costing(frm);
    },
    
    wastage_percentage: function(frm) {
        recalculate_costing(frm);
    },
    
    sales_margin_percent: function(frm) {
        calculate_selling_price(frm);
    },
    
    cost_basis: function(frm) {
        if (frm.doc.raw_materials && frm.doc.raw_materials.length > 0) {
            frappe.confirm(
                __('Do you want to refresh material rates based on new cost basis?'),
                function() {
                    refresh_material_rates(frm);
                }
            );
        }
    }
});

// ═══════════════════════════════════════════════════════════
// MATERIAL ROW EVENTS
// ═══════════════════════════════════════════════════════════

frappe.ui.form.on('BOM Material Row', {
    item: function(frm, cdt, cdn) {
        let row = locals[cdt][cdn];
        if (row.item) {
            frappe.call({
                method: 'apple.apple.doctype.bom_configurator.bom_configurator.get_material_rate',
                args: {
                    item_code: row.item,
                    warehouse: row.warehouse,
                    cost_basis: frm.doc.cost_basis
                },
                callback: function(r) {
                    if (r.message) {
                        frappe.model.set_value(cdt, cdn, 'rate', r.message);
                        show_rate_trend(frm, row.item, r.message);
                    }
                }
            });
            
            frappe.db.get_value('Item', row.item, 'stock_uom', (r) => {
                frappe.model.set_value(cdt, cdn, 'uom', r.stock_uom);
            });
        }
    },
    
    qty_per_unit: function(frm, cdt, cdn) {
        calculate_row_amount(frm, cdt, cdn, 'materials');
    },
    
    rate: function(frm, cdt, cdn) {
        calculate_row_amount(frm, cdt, cdn, 'materials');
    },
    
    wastage_pct: function(frm, cdt, cdn) {
        calculate_row_amount(frm, cdt, cdn, 'materials');
    },
    
    raw_materials_remove: function(frm) {
        recalculate_costing(frm);
    }
});

// ═══════════════════════════════════════════════════════════
// LABOUR ROW EVENTS
// ═══════════════════════════════════════════════════════════

frappe.ui.form.on('BOM Labour Row', {
    hours_per_unit: function(frm, cdt, cdn) {
        calculate_row_amount(frm, cdt, cdn, 'labour');
    },
    
    hourly_rate: function(frm, cdt, cdn) {
        calculate_row_amount(frm, cdt, cdn, 'labour');
    },
    
    labour_lines_remove: function(frm) {
        recalculate_costing(frm);
    }
});

// ═══════════════════════════════════════════════════════════
// OVERHEAD ROW EVENTS
// ═══════════════════════════════════════════════════════════

frappe.ui.form.on('BOM Overhead Row', {
    basis: function(frm, cdt, cdn) {
        calculate_overhead_amount(frm, cdt, cdn);
    },
    
    value: function(frm, cdt, cdn) {
        calculate_overhead_amount(frm, cdt, cdn);
    },
    
    overhead_lines_remove: function(frm) {
        recalculate_costing(frm);
    }
});

// ═══════════════════════════════════════════════════════════
// 🎨 PROFESSIONAL STYLING
// ═══════════════════════════════════════════════════════════

function apply_bom_professional_styling(frm) {
    setTimeout(() => {
        style_bom_header_badge(frm);
        style_bom_key_fields(frm);
        apply_bom_section_styling(frm);
    }, 200);
}

function style_bom_header_badge(frm) {
    const status = frm.doc.docstatus === 1 ? 'Submitted' : frm.doc.docstatus === 2 ? 'Cancelled' : 'Draft';
    const statusConfig = {
        'Draft': { color: '#2563eb', bg: '#dbeafe', icon: '📝' },
        'Submitted': { color: '#10b981', bg: '#d1fae5', icon: '✅' },
        'Cancelled': { color: '#dc2626', bg: '#fee2e2', icon: '❌' }
    };
    
    const config = statusConfig[status];
    
    $('.custom-bom-badge').remove();
    const badge = $(`
        <div class="custom-bom-badge" style="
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
    if (title.length && !title.find('.custom-bom-badge').length) {
        title.append(badge);
    }
    
    $('.page-head').css({
        'border-bottom': `3px solid ${config.color}`,
        'box-shadow': `0 2px 8px ${config.color}20`
    });
}

function style_bom_key_fields(frm) {
    const fieldStyles = {
        'yield_per_run': { bg: BOM_STYLE.secondary_bg, border: '#3b82f6' },
        'total_cost_per_unit': { bg: BOM_STYLE.primary_bg, border: '#10b981' },
        'suggested_selling_price': { bg: BOM_STYLE.warning_bg, border: '#f59e0b' }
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

function apply_bom_section_styling(frm) {
    setTimeout(() => {
        if (!frm.fields_dict) return;
        
        Object.keys(frm.fields_dict).forEach(fieldname => {
            const field = frm.fields_dict[fieldname];
            if (!field || field.df.fieldtype !== 'Section Break') return;
            if (!field.df.label) return;
            
            const label = field.df.label.toLowerCase();
            let sectionColor = '#6b7280';
            
            if (label.includes('material') || label.includes('raw')) sectionColor = '#8b5cf6';
            if (label.includes('labour') || label.includes('hour')) sectionColor = '#3b82f6';
            if (label.includes('cost') || label.includes('price')) sectionColor = '#10b981';
            if (label.includes('overhead')) sectionColor = '#f59e0b';
            if (label.includes('stage')) sectionColor = '#06b6d4';
            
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
// 💎 COMPACT COST CARDS
// ═══════════════════════════════════════════════════════════

function add_bom_cost_cards(frm) {
    if (frm.is_new()) return;
    
    $('.bom-cost-cards').remove();
    
    const material_count = frm.doc.raw_materials ? frm.doc.raw_materials.length : 0;
    const labour_count = frm.doc.labour_lines ? frm.doc.labour_lines.length : 0;
    const overhead_count = frm.doc.overhead_lines ? frm.doc.overhead_lines.length : 0;
    const total_hours = frm.doc.labour_lines ? 
        frm.doc.labour_lines.reduce((sum, l) => sum + (l.hours_per_unit || 0), 0).toFixed(1) : 0;
    
    const margin = frm.doc.suggested_selling_price - frm.doc.total_cost_per_unit;
    const margin_pct = frm.doc.total_cost_per_unit ? 
        (margin / frm.doc.total_cost_per_unit * 100).toFixed(1) : 0;
    
    const costCards = $(`
        <div class="bom-cost-cards" style="
            background: white;
            border: 1px solid ${BOM_STYLE.border_color};
            border-radius: 12px;
            padding: 20px;
            margin: 20px 0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);">
            
            <!-- Header -->
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 2px solid ${BOM_STYLE.section_border};">
                <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #1e293b; display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 20px;">${BOM_ICONS.cost}</span>
                    Unit Cost Breakdown
                </h3>
                <span style="font-size: 12px; color: #64748b; font-weight: 600;">
                    Per ${frm.doc.unit_of_measure || 'Unit'}
                </span>
            </div>
            
            <!-- Cost Components Grid -->
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 16px;">
                
                <!-- Material Cost -->
                <div class="cost-metric" style="
                    background: ${BOM_STYLE.primary_bg};
                    border: 1.5px solid #d1fae5;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;
                    cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">${BOM_ICONS.material}</span>
                        <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Materials</span>
                    </div>
                    <div style="font-size: 20px; font-weight: 800; color: #065f46; margin-bottom: 4px;">
                        ${format_currency(frm.doc.material_cost_per_unit || 0)}
                    </div>
                    <div style="font-size: 10px; color: #64748b; font-weight: 500;">
                        ${material_count} items • ${((frm.doc.material_cost_per_unit / frm.doc.total_cost_per_unit * 100) || 0).toFixed(0)}%
                    </div>
                </div>
                
                <!-- Labour Cost -->
                <div class="cost-metric" style="
                    background: ${BOM_STYLE.secondary_bg};
                    border: 1.5px solid #bfdbfe;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;
                    cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">${BOM_ICONS.labour}</span>
                        <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Labour</span>
                    </div>
                    <div style="font-size: 20px; font-weight: 800; color: #1e40af; margin-bottom: 4px;">
                        ${format_currency(frm.doc.labour_cost_per_unit || 0)}
                    </div>
                    <div style="font-size: 10px; color: #64748b; font-weight: 500;">
                        ${total_hours} hrs • ${((frm.doc.labour_cost_per_unit / frm.doc.total_cost_per_unit * 100) || 0).toFixed(0)}%
                    </div>
                </div>
                
                <!-- Overhead Cost -->
                <div class="cost-metric" style="
                    background: ${BOM_STYLE.warning_bg};
                    border: 1.5px solid #fde68a;
                    border-radius: 10px;
                    padding: 14px;
                    transition: all 0.3s ease;
                    cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">${BOM_ICONS.overhead}</span>
                        <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Overhead</span>
                    </div>
                    <div style="font-size: 20px; font-weight: 800; color: #92400e; margin-bottom: 4px;">
                        ${format_currency(frm.doc.overhead_cost_per_unit || 0)}
                    </div>
                    <div style="font-size: 10px; color: #64748b; font-weight: 500;">
                        ${overhead_count} items • ${((frm.doc.overhead_cost_per_unit / frm.doc.total_cost_per_unit * 100) || 0).toFixed(0)}%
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
                        <span style="font-size: 11px; color: #667eea; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">TOTAL COST</span>
                    </div>
                    <div style="font-size: 22px; font-weight: 900; color: #667eea; margin-bottom: 4px;">
                        ${format_currency(frm.doc.total_cost_per_unit || 0)}
                    </div>
                    <div style="font-size: 10px; color: #667eea; font-weight: 600;">
                        per ${frm.doc.unit_of_measure || 'unit'}
                    </div>
                </div>
            </div>
            
            <!-- Pricing & Margin Section -->
            <div style="display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 12px; padding-top: 16px; border-top: 1px solid ${BOM_STYLE.section_border};">
                <div style="background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%); border: 1.5px solid #86efac; border-radius: 10px; padding: 14px;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">${BOM_ICONS.price}</span>
                        <span style="font-size: 11px; color: #064e3b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Suggested Price</span>
                    </div>
                    <div style="font-size: 24px; font-weight: 900; color: #065f46;">
                        ${format_currency(frm.doc.suggested_selling_price || 0)}
                    </div>
                    <div style="font-size: 10px; color: #064e3b; margin-top: 4px;">
                        ${frm.doc.sales_margin_percent || 0}% margin applied
                    </div>
                </div>
                
                <div style="text-align: center; background: ${margin_pct >= 20 ? '#d1fae5' : margin_pct >= 10 ? '#fef3c7' : '#fee2e2'}; border-radius: 10px; padding: 14px;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">MARGIN %</div>
                    <div style="font-size: 28px; font-weight: 900; color: ${margin_pct >= 20 ? '#065f46' : margin_pct >= 10 ? '#92400e' : '#991b1b'};">
                        ${margin_pct}%
                    </div>
                    <div style="font-size: 10px; color: #64748b; margin-top: 4px;">
                        ${margin_pct >= 20 ? '✅ Good' : margin_pct >= 10 ? '⚠️ Fair' : '❌ Low'}
                    </div>
                </div>
                
                <div style="text-align: center; background: ${BOM_STYLE.info_bg}; border-radius: 10px; padding: 14px;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">PROFIT/UNIT</div>
                    <div style="font-size: 20px; font-weight: 800; color: #1e40af;">
                        ${format_currency(margin)}
                    </div>
                    <div style="font-size: 10px; color: #64748b; margin-top: 4px;">
                        per ${frm.doc.unit_of_measure || 'unit'}
                    </div>
                </div>
            </div>
            
            <!-- Quick Metrics Row -->
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 16px; padding-top: 16px; border-top: 1px solid ${BOM_STYLE.section_border};">
                <div style="text-align: center;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">YIELD PER RUN</div>
                    <div style="font-size: 18px; font-weight: 800; color: #1e293b;">${frm.doc.yield_per_run || 0}</div>
                </div>
                <div style="text-align: center;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">WASTAGE</div>
                    <div style="font-size: 18px; font-weight: 800; color: ${frm.doc.wastage_percentage > 5 ? '#dc2626' : '#1e293b'};">
                        ${frm.doc.wastage_percentage || 0}%
                    </div>
                </div>
                <div style="text-align: center;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">STAGES</div>
                    <div style="font-size: 18px; font-weight: 800; color: #1e293b;">${frm.doc.stages ? frm.doc.stages.length : 0}</div>
                </div>
            </div>
        </div>
    `);
    
    // Add hover effects
    costCards.find('.cost-metric').on('mouseenter', function() {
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
    costCards.find('.cost-metric').eq(0).on('click', function() {
        frm.scroll_to_field('raw_materials');
    });
    costCards.find('.cost-metric').eq(1).on('click', function() {
        frm.scroll_to_field('labour_lines');
    });
    costCards.find('.cost-metric').eq(2).on('click', function() {
        frm.scroll_to_field('overhead_lines');
    });
    
    $('.form-layout:first').prepend(costCards);
}

// ═══════════════════════════════════════════════════════════
// 📋 TABLE STYLING
// ═══════════════════════════════════════════════════════════

function apply_bom_table_styling(frm) {
    setTimeout(() => {
        if (!frm.fields_dict) return;
        
        Object.keys(frm.fields_dict).forEach(fieldname => {
            const field = frm.fields_dict[fieldname];
            if (!field || field.df.fieldtype !== 'Table') return;
            
            const grid = field.grid;
            if (!grid) return;
            
            // Style table header
            grid.wrapper.find('.grid-heading-row').css({
                'background': BOM_STYLE.table_header_bg,
                'color': BOM_STYLE.table_header_text,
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
                'color': BOM_STYLE.table_header_text + ' !important',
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
                    'background-color': i % 2 === 0 ? BOM_STYLE.row1 : BOM_STYLE.row2,
                    'transition': 'all 0.2s ease',
                    'border-bottom': `1px solid ${BOM_STYLE.table_border}`,
                    'border-left': `1px solid ${BOM_STYLE.table_border}`,
                    'border-right': `1px solid ${BOM_STYLE.table_border}`
                });
                
                $(row).find('.col').css({
                    'border-right': `1px solid ${BOM_STYLE.table_border}`,
                    'padding': '10px 8px'
                });
                
                $(row).find('.col:last-child').css({
                    'border-right': 'none'
                });
                
                $(row).hover(
                    function() {
                        $(this).css({
                            'background-color': '#f0f9ff',
                            'box-shadow': '0 2px 4px rgba(0, 0, 0, 0.06)'
                        });
                    },
                    function() {
                        $(this).css({
                            'background-color': i % 2 === 0 ? BOM_STYLE.row1 : BOM_STYLE.row2,
                            'box-shadow': 'none'
                        });
                    }
                );
            });
            
            // Style grid container
            grid.wrapper.css({
                'border': `1px solid ${BOM_STYLE.table_border}`,
                'border-radius': '8px',
                'overflow': 'hidden',
                'box-shadow': '0 1px 3px rgba(0, 0, 0, 0.08)',
                'margin-bottom': '16px'
            });
            
            grid.wrapper.find('.grid-body').css({
                'border-top': `2px solid ${BOM_STYLE.table_border}`
            });
        });
    }, 200);
}

// ═══════════════════════════════════════════════════════════
// 🔢 CALCULATION FUNCTIONS
// ═══════════════════════════════════════════════════════════

function calculate_row_amount(frm, cdt, cdn, table_name) {
    let row = locals[cdt][cdn];
    
    if (table_name === 'materials') {
        if (row.qty_per_unit && row.rate) {
            let wastage = 1 + (row.wastage_pct || 0) / 100;
            row.amount = row.qty_per_unit * row.rate * wastage;
            frm.refresh_field('raw_materials');
        }
    } else if (table_name === 'labour') {
        if (row.hours_per_unit && row.hourly_rate) {
            row.amount = row.hours_per_unit * row.hourly_rate;
            frm.refresh_field('labour_lines');
        }
    }
    
    recalculate_costing(frm);
}

function calculate_overhead_amount(frm, cdt, cdn) {
    let row = locals[cdt][cdn];
    
    if (row.basis === 'per_unit') {
        row.amount = row.value || 0;
    } else if (row.basis === 'per_hour') {
        let total_hours = 0;
        if (frm.doc.labour_lines) {
            frm.doc.labour_lines.forEach(labour => {
                total_hours += labour.hours_per_unit || 0;
            });
        }
        row.amount = (row.value || 0) * total_hours;
    } else if (row.basis === 'percent_of_materials') {
        let material_total = 0;
        if (frm.doc.raw_materials) {
            frm.doc.raw_materials.forEach(mat => {
                material_total += mat.amount || 0;
            });
        }
        row.amount = (row.value || 0) / 100 * material_total;
    }
    
    frm.refresh_field('overhead_lines');
    recalculate_costing(frm);
}

function recalculate_costing(frm) {
    if (!frm.doc.yield_per_run || frm.doc.yield_per_run === 0) {
        frm.doc.yield_per_run = 1;
    }
    
    let yield_qty = frm.doc.yield_per_run;
    let wastage = 1 + (frm.doc.wastage_percentage || 0) / 100;
    
    // Material cost
    let material_total = 0;
    (frm.doc.raw_materials || []).forEach(mat => {
        material_total += (mat.amount || 0);
    });
    material_total *= wastage;
    frm.set_value('material_cost_per_unit', material_total / yield_qty);
    
    // Labour cost
    let labour_total = 0;
    (frm.doc.labour_lines || []).forEach(labour => {
        labour_total += (labour.amount || 0);
    });
    frm.set_value('labour_cost_per_unit', labour_total / yield_qty);
    
    // Overhead cost
    let overhead_total = 0;
    (frm.doc.overhead_lines || []).forEach(overhead => {
        overhead_total += (overhead.amount || 0);
    });
    frm.set_value('overhead_cost_per_unit', overhead_total / yield_qty);
    
    // Subcontract cost
    let subcontract_total = 0;
    (frm.doc.subcontract_lines || []).forEach(sub => {
        subcontract_total += (sub.amount || 0);
    });
    frm.set_value('subcontract_cost_per_unit', subcontract_total / yield_qty);
    
    // Total cost
    let total_cost = 
        (frm.doc.material_cost_per_unit || 0) +
        (frm.doc.labour_cost_per_unit || 0) +
        (frm.doc.overhead_cost_per_unit || 0) +
        (frm.doc.subcontract_cost_per_unit || 0);
    
    frm.set_value('total_cost_per_unit', total_cost);
    
    calculate_selling_price(frm);
    
    // Update cost cards if they exist
    if ($('.bom-cost-cards').length) {
        add_bom_cost_cards(frm);
    }
}

function calculate_selling_price(frm) {
    if (frm.doc.total_cost_per_unit && frm.doc.sales_margin_percent) {
        let selling_price = frm.doc.total_cost_per_unit * 
            (1 + frm.doc.sales_margin_percent / 100);
        frm.set_value('suggested_selling_price', selling_price);
    } else {
        frm.set_value('suggested_selling_price', frm.doc.total_cost_per_unit);
    }
}

// ═══════════════════════════════════════════════════════════
// 🛠️ CUSTOM BUTTONS & DIALOGS
// ═══════════════════════════════════════════════════════════

function setup_bom_custom_buttons(frm) {
    frm.page.clear_custom_buttons();
    
    if (frm.doc.docstatus === 1) {
        frm.add_custom_button(__('Create Production'), function() {
            create_production_dialog(frm);
        }, __('Actions'));
        
        frm.add_custom_button(__('Cost Breakdown'), function() {
            show_cost_breakdown(frm);
        }, __('View'));
        
        frm.add_custom_button(__('What-If Analysis'), function() {
            open_what_if_analyzer(frm);
        }, __('Tools'));
    }
}

function create_production_dialog(frm) {
    let dialog = new frappe.ui.Dialog({
        title: __('Create Production Order'),
        fields: [
            {
                fieldtype: 'Data',
                fieldname: 'bom_name',
                label: __('BOM'),
                default: frm.doc.name,
                read_only: 1
            },
            {
                fieldtype: 'Link',
                fieldname: 'finished_item',
                label: __('Finished Item'),
                options: 'Item',
                default: frm.doc.product,
                read_only: 1
            },
            {
                fieldtype: 'Column Break'
            },
            {
                fieldtype: 'Float',
                fieldname: 'planned_qty',
                label: __('Planned Quantity'),
                default: 1,
                reqd: 1,
                onchange: function() {
                    update_production_preview(dialog, frm);
                }
            },
            {
                fieldtype: 'Section Break'
            },
            {
                fieldtype: 'HTML',
                fieldname: 'cost_preview'
            }
        ],
        primary_action_label: __('Create'),
        primary_action: function(values) {
            frappe.call({
                method: 'apple.apple.doctype.bom_configurator.bom_configurator.create_production_from_bom',
                args: {
                    bom_name: frm.doc.name,
                    planned_qty: values.planned_qty
                },
                freeze: true,
                freeze_message: __('Creating Production Order...'),
                callback: function(r) {
                    if (r.message) {
                        dialog.hide();
                        frappe.set_route('Form', 'Production', r.message);
                        frappe.show_alert({
                            message: __('Production Order {0} created successfully', [r.message]),
                            indicator: 'green'
                        }, 5);
                    }
                }
            });
        }
    });
    
    update_production_preview(dialog, frm);
    dialog.show();
}

function update_production_preview(dialog, frm) {
    const qty = dialog.get_value('planned_qty') || 1;
    const total_material = (frm.doc.material_cost_per_unit || 0) * qty;
    const total_labour = (frm.doc.labour_cost_per_unit || 0) * qty;
    const total_overhead = (frm.doc.overhead_cost_per_unit || 0) * qty;
    const total_cost = (frm.doc.total_cost_per_unit || 0) * qty;
    
    let cost_html = `
        <div style="background: white; border: 1px solid ${BOM_STYLE.border_color}; border-radius: 12px; padding: 20px;">
            <h4 style="margin: 0 0 16px 0; font-size: 14px; font-weight: 700; color: #1e293b; display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 18px;">${BOM_ICONS.cost}</span>
                Production Cost Estimate
            </h4>
            <table class="table table-borderless" style="margin: 0;">
                <tr>
                    <td style="padding: 8px 0; color: #64748b; font-size: 13px;">Material Cost:</td>
                    <td class="text-right" style="padding: 8px 0; font-weight: 700; color: #1e293b;">${format_currency(total_material)}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 0; color: #64748b; font-size: 13px;">Labour Cost:</td>
                    <td class="text-right" style="padding: 8px 0; font-weight: 700; color: #1e293b;">${format_currency(total_labour)}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 0; color: #64748b; font-size: 13px;">Overhead Cost:</td>
                    <td class="text-right" style="padding: 8px 0; font-weight: 700; color: #1e293b;">${format_currency(total_overhead)}</td>
                </tr>
                <tr style="border-top: 2px solid ${BOM_STYLE.section_border};">
                    <td style="padding: 12px 0 0 0; font-size: 14px; font-weight: 700; color: #1e293b;">Total Cost:</td>
                    <td class="text-right" style="padding: 12px 0 0 0; font-size: 18px; font-weight: 900; color: #667eea;">${format_currency(total_cost)}</td>
                </tr>
                <tr>
                    <td style="padding: 4px 0; color: #64748b; font-size: 12px;">Cost per unit:</td>
                    <td class="text-right" style="padding: 4px 0; color: #64748b; font-size: 12px;">${format_currency(frm.doc.total_cost_per_unit || 0)}</td>
                </tr>
            </table>
        </div>
    `;
    dialog.fields_dict.cost_preview.$wrapper.html(cost_html);
}

function show_cost_breakdown(frm) {
    frappe.call({
        method: 'apple.apple.doctype.bom_configurator.bom_configurator.get_bom_cost_breakdown',
        args: {
            bom_name: frm.doc.name
        },
        callback: function(r) {
            if (r.message) {
                show_cost_breakdown_dialog(r.message, frm);
            }
        }
    });
}

function show_cost_breakdown_dialog(data, frm) {
    let dialog = new frappe.ui.Dialog({
        title: __('Cost Breakdown Analysis'),
        size: 'large',
        fields: [
            {
                fieldtype: 'HTML',
                fieldname: 'breakdown_content'
            }
        ]
    });
    
    let html = `
        <div style="background: white; padding: 20px;">
            <!-- Summary Cards -->
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px;">
                <div style="background: ${BOM_STYLE.primary_bg}; border-radius: 10px; padding: 16px; text-align: center;">
                    <div style="font-size: 12px; color: #64748b; margin-bottom: 8px;">Material</div>
                    <div style="font-size: 22px; font-weight: 800; color: #065f46;">${format_currency(frm.doc.material_cost_per_unit || 0)}</div>
                </div>
                <div style="background: ${BOM_STYLE.secondary_bg}; border-radius: 10px; padding: 16px; text-align: center;">
                    <div style="font-size: 12px; color: #64748b; margin-bottom: 8px;">Labour</div>
                    <div style="font-size: 22px; font-weight: 800; color: #1e40af;">${format_currency(frm.doc.labour_cost_per_unit || 0)}</div>
                </div>
                <div style="background: ${BOM_STYLE.warning_bg}; border-radius: 10px; padding: 16px; text-align: center;">
                    <div style="font-size: 12px; color: #64748b; margin-bottom: 8px;">Overhead</div>
                    <div style="font-size: 22px; font-weight: 800; color: #92400e;">${format_currency(frm.doc.overhead_cost_per_unit || 0)}</div>
                </div>
                <div style="background: linear-gradient(135deg, #f0f6ff 0%, #e0e7ff 100%); border-radius: 10px; padding: 16px; text-align: center;">
                    <div style="font-size: 12px; color: #667eea; margin-bottom: 8px;">Total</div>
                    <div style="font-size: 22px; font-weight: 900; color: #667eea;">${format_currency(frm.doc.total_cost_per_unit || 0)}</div>
                </div>
            </div>
            
            <!-- Detailed Tables -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
                <!-- Materials -->
                <div>
                    <h4 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 700; color: #1e293b;">Material Breakdown</h4>
                    <table class="table table-bordered table-sm" style="font-size: 12px;">
                        <thead style="background: ${BOM_STYLE.table_header_bg};">
                            <tr>
                                <th>Item</th>
                                <th class="text-right">Cost</th>
                                <th class="text-right">%</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${(frm.doc.raw_materials || []).map(m => {
                                const pct = frm.doc.material_cost_per_unit ? 
                                    ((m.amount || 0) / frm.doc.material_cost_per_unit * 100).toFixed(1) : 0;
                                return `
                                    <tr>
                                        <td>${m.item_name || m.item}</td>
                                        <td class="text-right">${format_currency(m.amount || 0)}</td>
                                        <td class="text-right">${pct}%</td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
                
                <!-- Labour -->
                <div>
                    <h4 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 700; color: #1e293b;">Labour Breakdown</h4>
                    <table class="table table-bordered table-sm" style="font-size: 12px;">
                        <thead style="background: ${BOM_STYLE.table_header_bg};">
                            <tr>
                                <th>Operation</th>
                                <th class="text-right">Cost</th>
                                <th class="text-right">Hours</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${(frm.doc.labour_lines || []).map(l => `
                                <tr>
                                    <td>${l.role_or_operation}</td>
                                    <td class="text-right">${format_currency(l.amount || 0)}</td>
                                    <td class="text-right">${(l.hours_per_unit || 0).toFixed(2)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    
    dialog.fields_dict.breakdown_content.$wrapper.html(html);
    dialog.show();
}

// ═══════════════════════════════════════════════════════════
// 💎 COST PREVIEW PANEL
// ═══════════════════════════════════════════════════════════

function setup_cost_preview_panel(frm) {
    $('.cost-preview-panel').remove();
    
    let panel_html = `
        <div class="cost-preview-panel" style="
            position: fixed;
            top: 120px;
            right: 20px;
            width: 260px;
            background: white;
            border: 1px solid ${BOM_STYLE.border_color};
            border-radius: 12px;
            padding: 16px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.12);
            z-index: 100;">
            
            <h5 style="margin: 0 0 16px 0; font-size: 14px; font-weight: 700; color: #1e293b; display: flex; align-items: center; gap: 8px; padding-bottom: 12px; border-bottom: 2px solid ${BOM_STYLE.section_border};">
                <span style="font-size: 18px;">${BOM_ICONS.cost}</span>
                Cost Summary
            </h5>
            
            <div style="margin-bottom: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0;">
                    <span style="font-size: 12px; color: #64748b;">Material:</span>
                    <strong style="font-size: 13px; color: #1e293b;" class="material-cost">${format_currency(frm.doc.material_cost_per_unit || 0)}</strong>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0;">
                    <span style="font-size: 12px; color: #64748b;">Labour:</span>
                    <strong style="font-size: 13px; color: #1e293b;" class="labour-cost">${format_currency(frm.doc.labour_cost_per_unit || 0)}</strong>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0;">
                    <span style="font-size: 12px; color: #64748b;">Overhead:</span>
                    <strong style="font-size: 13px; color: #1e293b;" class="overhead-cost">${format_currency(frm.doc.overhead_cost_per_unit || 0)}</strong>
                </div>
            </div>
            
            <div style="padding: 12px 0; border-top: 2px solid ${BOM_STYLE.section_border}; border-bottom: 2px solid ${BOM_STYLE.section_border}; margin-bottom: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-size: 13px; font-weight: 700; color: #1e293b;">Total:</span>
                    <strong style="font-size: 18px; font-weight: 900; color: #667eea;" class="total-cost">${format_currency(frm.doc.total_cost_per_unit || 0)}</strong>
                </div>
            </div>
            
            <div style="background: ${BOM_STYLE.warning_bg}; border-radius: 8px; padding: 10px; margin-bottom: 12px;">
                <div style="font-size: 11px; color: #92400e; margin-bottom: 4px;">Suggested Price</div>
                <div style="font-size: 16px; font-weight: 800; color: #92400e;" class="selling-price">${format_currency(frm.doc.suggested_selling_price || 0)}</div>
            </div>
            
            <button class="btn btn-primary btn-sm btn-block" onclick="cur_frm.scroll_to_field('total_cost_per_unit')" style="border-radius: 6px; font-weight: 600;">
                View Full Details
            </button>
        </div>
    `;
    
    $('body').append(panel_html);
}

// ═══════════════════════════════════════════════════════════
// 🛠️ HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════

function add_cost_indicators(frm) {
    if (frm.doc.total_cost_per_unit) {
        let margin = frm.doc.suggested_selling_price - frm.doc.total_cost_per_unit;
        let margin_pct = (margin / frm.doc.total_cost_per_unit * 100).toFixed(1);
        
        frm.dashboard.add_indicator(
            __('Cost/Unit: {0}', [format_currency(frm.doc.total_cost_per_unit)]),
            'blue'
        );
        
        frm.dashboard.add_indicator(
            __('Margin: {0}%', [margin_pct]),
            margin_pct > 20 ? 'green' : margin_pct > 10 ? 'orange' : 'red'
        );
    }
}

function open_what_if_analyzer(frm) {
    frappe.msgprint({
        title: __('What-If Analysis'),
        message: __('What-If Analysis tool would open here for scenario planning.'),
        indicator: 'blue'
    });
}

function refresh_material_rates(frm) {
    frappe.call({
        method: 'apple.apple.doctype.bom_configurator.bom_configurator.refresh_all_material_rates',
        args: {
            bom_name: frm.doc.name
        },
        callback: function(r) {
            frm.reload_doc();
            frappe.show_alert({
                message: __('Material rates refreshed'),
                indicator: 'green'
            });
        }
    });
}

function show_rate_trend(frm, item, current_rate) {
    // Placeholder for rate trend visualization
    console.log('Rate trend for', item, ':', current_rate);
}

function show_product_preview(frm, item) {
    if (item.image) {
        let image_html = `
            <div style="padding: 16px; background: white; border-radius: 12px; border: 1px solid ${BOM_STYLE.border_color}; margin-bottom: 16px;">
                <h5 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 700; color: #1e293b;">Product Preview</h5>
                <img src="${item.image}" style="max-width: 100%; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
            </div>
        `;
        $('.form-layout:first').prepend(image_html);
    }
}

function format_currency(amount) {
    if (typeof amount !== 'number') amount = parseFloat(amount) || 0;
    return frappe.format(amount, { fieldtype: 'Currency' });
}

console.log('✅ BOM Configurator - Professional UI Loaded!');