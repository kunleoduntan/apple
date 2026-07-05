// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt

// ═══════════════════════════════════════════════════════════
// ⛽ APPLE SALE - TANK CONNECTION ENHANCED
// Shows connection source · Real-time validation · Stock warnings
// ═══════════════════════════════════════════════════════════

const STYLE = {
    primary_bg: '#eafaf0',
    secondary_bg: '#eef7ff',
    tertiary_bg: '#f6f0ff',
    highlight_bg: '#fff0f2',
    info_bg: '#e3f2fd',
    warning_bg: '#fff7e0',
    success_bg: '#d1fae5',
    border_color: '#d1d5db',
    section_border: '#e5e7eb',
    status: {
        draft: '#fbbf24',
        completed: '#10b981',
        cancelled: '#ef4444'
    }
};

const ICONS = {
    fuel: '⛽', money: '💰', customer: '👤', pump: '🔧',
    card: '💳', cash: '💵', receipt: '🧾', loyalty: '⭐',
    vehicle: '🚗', station: '🏢', attendant: '👨‍💼', shift: '🕐',
    tank: '🪣', warehouse: '🏭', link: '🔗', check: '✅',
    warning: '⚠️', error: '❌', tankConn: '📊', directLink: '🔗'
};

frappe.ui.form.on('Apple Sale', {
    onload: function(frm) {
        apply_professional_styling(frm);
    },
    
    refresh: function(frm) {
        apply_professional_styling(frm);
        add_transaction_summary(frm);
        add_linkage_info(frm);
        add_sale_metrics(frm);
        setup_custom_buttons(frm);
        apply_universal_table_styling(frm);
    },
    
    station: function(frm) {
        // Clear pump selection when station changes
        if (frm.doc.pump && frm.doc.station) {
            frm.set_value('pump', '');
            frappe.show_alert({
                message: 'Station changed. Please select pump again.',
                indicator: 'orange'
            }, 3);
        }
    },
    
    pump: function(frm) {
        if (frm.doc.pump && frm.doc.station) {
            fetch_pump_connection_details(frm);
        } else if (frm.doc.pump && !frm.doc.station) {
            frappe.msgprint({
                title: __('Station Required'),
                message: __('Please select station first'),
                indicator: 'red'
            });
            frm.set_value('pump', '');
        }
    },
    
    fuel_product: function(frm) {
        if (frm.doc.fuel_product) {
            fetch_fuel_price(frm);
        }
    },
    
    quantity: function(frm) {
        calculate_amount(frm);
        calculate_loyalty_points(frm);
        if (frm.doc.pump && frm.doc.station && frm.doc.quantity) {
            validate_sale_real_time(frm);
        }
    },
    
    rate: function(frm) {
        calculate_amount(frm);
    },
    
    amount: function(frm) {
        if (frm.doc.payment_mode === 'Cash') {
            frm.set_value('paid_amount', frm.doc.amount);
        }
    },
    
    paid_amount: function(frm) {
        calculate_change(frm);
    },
    
    payment_mode: function(frm) {
        style_payment_fields(frm);
        if (frm.doc.payment_mode === 'Cash' && frm.doc.amount) {
            frm.set_value('paid_amount', frm.doc.amount);
        }
    },
    
    customer: function(frm) {
        if (frm.doc.customer) {
            fetch_customer_loyalty(frm);
        }
    },
    
    loyalty_card: function(frm) {
        if (frm.doc.loyalty_card) {
            lookup_customer_by_card(frm);
        }
    },
    
    before_submit: function(frm) {
        return validate_sale_before_final_submit(frm);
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
        style_payment_fields(frm);
    }, 200);
}

function style_header_badge(frm) {
    const statusConfig = {
        0: { color: '#fbbf24', bg: '#fef3c7', icon: '📝', text: 'DRAFT' },
        1: { color: '#10b981', bg: '#d1fae5', icon: '✅', text: 'COMPLETED' },
        2: { color: '#ef4444', bg: '#fee2e2', icon: '❌', text: 'CANCELLED' }
    };
    
    const config = statusConfig[frm.doc.docstatus] || statusConfig[0];
    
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
            <span>${config.text}</span>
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
    if (frm.fields_dict.quantity && frm.fields_dict.quantity.$input) {
        frm.fields_dict.quantity.$input.css({
            'background-color': STYLE.success_bg,
            'border': '3px solid #10b981',
            'border-radius': '10px',
            'padding': '16px',
            'font-size': '24px',
            'font-weight': '800',
            'text-align': 'center',
            'color': '#065f46',
            'transition': 'all 0.3s ease'
        });
    }
    
    if (frm.fields_dict.rate && frm.fields_dict.rate.$input) {
        frm.fields_dict.rate.$input.css({
            'background-color': STYLE.warning_bg,
            'border': '2px solid #f59e0b',
            'border-radius': '8px',
            'padding': '14px',
            'font-size': '20px',
            'font-weight': '700',
            'text-align': 'center',
            'color': '#92400e',
            'transition': 'all 0.3s ease'
        });
    }
    
    if (frm.fields_dict.amount && frm.fields_dict.amount.$input) {
        frm.fields_dict.amount.$input.css({
            'background-color': STYLE.secondary_bg,
            'border': '4px solid #3b82f6',
            'border-radius': '12px',
            'padding': '18px',
            'font-size': '28px',
            'font-weight': '900',
            'text-align': 'center',
            'color': '#1e40af',
            'letter-spacing': '1px',
            'transition': 'all 0.3s ease'
        });
    }
}

function style_payment_fields(frm) {
    if (!frm.doc.payment_mode) return;
    
    const paymentStyles = {
        'Cash': { bg: STYLE.success_bg, border: '#10b981' },
        'Card': { bg: STYLE.secondary_bg, border: '#3b82f6' },
        'Credit': { bg: STYLE.warning_bg, border: '#f59e0b' },
        'Wallet': { bg: STYLE.tertiary_bg, border: '#8b5cf6' }
    };
    
    const style = paymentStyles[frm.doc.payment_mode] || paymentStyles['Cash'];
    
    if (frm.fields_dict.paid_amount && frm.fields_dict.paid_amount.$input) {
        frm.fields_dict.paid_amount.$input.css({
            'background-color': style.bg,
            'border': `2px solid ${style.border}`,
            'border-radius': '8px',
            'padding': '14px',
            'font-size': '20px',
            'font-weight': '700',
            'text-align': 'center',
            'color': style.border
        });
    }
    
    if (frm.fields_dict.change_amount && frm.fields_dict.change_amount.$input) {
        frm.fields_dict.change_amount.$input.css({
            'background-color': STYLE.highlight_bg,
            'border': '2px solid #ec4899',
            'border-radius': '8px',
            'padding': '14px',
            'font-size': '20px',
            'font-weight': '700',
            'text-align': 'center',
            'color': '#be185d'
        });
    }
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
            
            if (label.includes('transaction') || label.includes('sale')) sectionColor = '#10b981';
            if (label.includes('customer')) sectionColor = '#ec4899';
            if (label.includes('payment')) sectionColor = '#3b82f6';
            if (label.includes('reference') || label.includes('link')) sectionColor = '#8b5cf6';
            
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
// 🔗 TANK CONNECTION ENHANCED LINKAGE INFO
// ═══════════════════════════════════════════════════════════

function add_linkage_info(frm) {
    if (frm.is_new() || !frm.doc.pump) return;
    
    $('.linkage-info-card').remove();
    
    const hasLinkage = frm.doc.tank && frm.doc.warehouse;
    const linkageStatus = hasLinkage ? 
        `${ICONS.check} Fully Linked` : 
        `${ICONS.warning} Incomplete Linkage`;
    const linkageColor = hasLinkage ? '#10b981' : '#f59e0b';
    
    const linkageCard = $(`
        <div class="linkage-info-card" style="
            background: linear-gradient(135deg, #e0f2fe 0%, #dbeafe 100%);
            border: 2px solid #3b82f6;
            border-radius: 12px;
            padding: 20px;
            margin: 20px 0;
            box-shadow: 0 4px 16px rgba(59, 130, 246, 0.2);">
            
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                <h3 style="margin: 0; font-size: 16px; font-weight: 800; color: #1e40af; display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 20px;">${ICONS.link}</span>
                    Pump → Tank → Warehouse Linkage
                </h3>
                <div style="display: flex; gap: 8px; align-items: center;">
                    <span id="connection-source-badge" style="background: #94a3b8; color: white; padding: 4px 12px; border-radius: 12px; font-size: 11px; font-weight: 700;">
                        Loading...
                    </span>
                    <span style="background: ${linkageColor}20; color: ${linkageColor}; padding: 4px 12px; border-radius: 12px; font-size: 11px; font-weight: 700; border: 2px solid ${linkageColor};">
                        ${linkageStatus}
                    </span>
                </div>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px;">
                
                <!-- Pump Info -->
                <div style="background: white; padding: 12px; border-radius: 8px; border: 1px solid #bfdbfe;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
                        <span style="font-size: 16px;">${ICONS.pump}</span>
                        <span style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">PUMP</span>
                    </div>
                    <div style="font-size: 14px; font-weight: 700; color: #1e40af;" id="pump-info">
                        ${frm.doc.pump || 'Not Set'}
                    </div>
                    <div style="font-size: 10px; color: #64748b; margin-top: 2px;" id="pump-details">
                        Loading...
                    </div>
                </div>
                
                <!-- Tank Info -->
                <div style="background: white; padding: 12px; border-radius: 8px; border: 1px solid ${frm.doc.tank ? '#86efac' : '#fca5a5'};">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
                        <span style="font-size: 16px;">${ICONS.tank}</span>
                        <span style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">TANK</span>
                    </div>
                    <div style="font-size: 14px; font-weight: 700; color: ${frm.doc.tank ? '#065f46' : '#991b1b'};" id="tank-info">
                        ${frm.doc.tank || 'Not Linked'}
                    </div>
                    <div style="font-size: 10px; color: #64748b; margin-top: 2px;" id="tank-details">
                        ${frm.doc.tank ? 'Loading...' : 'Pump not linked to tank'}
                    </div>
                </div>
                
                <!-- Warehouse Info -->
                <div style="background: white; padding: 12px; border-radius: 8px; border: 1px solid ${frm.doc.warehouse ? '#86efac' : '#fca5a5'};">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
                        <span style="font-size: 16px;">${ICONS.warehouse}</span>
                        <span style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">WAREHOUSE</span>
                    </div>
                    <div style="font-size: 14px; font-weight: 700; color: ${frm.doc.warehouse ? '#065f46' : '#991b1b'};" id="warehouse-info">
                        ${frm.doc.warehouse || 'Not Linked'}
                    </div>
                    <div style="font-size: 10px; color: #64748b; margin-top: 2px;" id="warehouse-details">
                        ${frm.doc.warehouse ? 'Loading...' : 'Tank not linked to warehouse'}
                    </div>
                </div>
            </div>
            
            <!-- Stock Warnings -->
            <div id="stock-warnings" style="margin-top: 12px;"></div>
        </div>
    `);
    
    $('.form-layout:first').prepend(linkageCard);
    
    // Load linkage details if pump and station are set
    if (frm.doc.pump && frm.doc.station) {
        load_linkage_details(frm);
    }
}

async function load_linkage_details(frm) {
    try {
        const result = await frappe.call({
            method: 'apple.apple.doctype.apple_sale.apple_sale.get_pump_connection_details',
            args: { 
                pump: frm.doc.pump,
                station: frm.doc.station
            }
        });
        
        if (result.message && result.message.success) {
            const data = result.message;
            
            // Update connection source badge
            const sourceBadge = data.source === 'tank_connection' 
                ? `<span style="background: #10b981; color: white; padding: 4px 12px; border-radius: 12px; font-size: 11px; font-weight: 700;">${ICONS.tankConn} TANK CONNECTION</span>`
                : `<span style="background: #f59e0b; color: white; padding: 4px 12px; border-radius: 12px; font-size: 11px; font-weight: 700;">${ICONS.directLink} DIRECT LINKAGE</span>`;
            
            $('#connection-source-badge').replaceWith(sourceBadge);
            
            // Update pump details
            $('#pump-details').html(`
                <div>Pump ${data.pump_number || data.pump}</div>
                ${data.current_reading ? `<div>Reading: ${data.current_reading}L</div>` : ''}
            `);
            
            // Update tank details with warnings
            if (data.tank) {
                const tankLow = data.tank_volume < 500;
                $('#tank-info').html(`
                    ${data.tank} ${tankLow ? ICONS.warning : ''}
                `).css('color', tankLow ? '#f59e0b' : '#065f46');
                
                $('#tank-details').html(`
                    <div>Tank ${data.tank_number || 'N/A'}</div>
                    <div style="color: ${tankLow ? '#f59e0b' : '#64748b'}; font-weight: ${tankLow ? '700' : '400'};">
                        Volume: ${data.tank_volume.toFixed(2)}L / ${data.tank_capacity.toFixed(2)}L
                    </div>
                `);
            }
            
            // Update warehouse details with warnings
            if (data.warehouse) {
                const stockLow = data.warehouse_stock < 500;
                $('#warehouse-info').html(`
                    ${data.warehouse} ${stockLow ? ICONS.warning : ''}
                `).css('color', stockLow ? '#f59e0b' : '#065f46');
                
                $('#warehouse-details').html(`
                    <div>${data.fuel_product || 'N/A'}</div>
                    <div style="color: ${stockLow ? '#f59e0b' : '#64748b'}; font-weight: ${stockLow ? '700' : '400'};">
                        Stock: ${data.warehouse_stock.toFixed(2)}L
                    </div>
                `);
            }
            
            // Show stock warnings if any
            const warnings = [];
            if (data.tank_volume < 500) {
                warnings.push(`${ICONS.warning} <strong>Low Tank Volume:</strong> ${data.tank_volume.toFixed(2)}L remaining`);
            }
            if (data.warehouse_stock < 500) {
                warnings.push(`${ICONS.warning} <strong>Low Warehouse Stock:</strong> ${data.warehouse_stock.toFixed(2)}L available`);
            }
            
            if (warnings.length > 0) {
                $('#stock-warnings').html(`
                    <div style="background: #fff7e0; border: 2px solid #f59e0b; border-radius: 8px; padding: 12px;">
                        ${warnings.map(w => `<div style="font-size: 11px; color: #92400e; margin: 4px 0;">${w}</div>`).join('')}
                    </div>
                `);
            }
            
        } else {
            $('#connection-source-badge').html(`
                <span style="background: #ef4444; color: white; padding: 4px 12px; border-radius: 12px; font-size: 11px; font-weight: 700;">
                    ${ICONS.error} ERROR
                </span>
            `);
        }
    } catch (error) {
        console.error('Error loading linkage details:', error);
    }
}

// ═══════════════════════════════════════════════════════════
// 💎 TRANSACTION SUMMARY CARD
// ═══════════════════════════════════════════════════════════

function add_transaction_summary(frm) {
    if (frm.is_new()) return;
    
    $('.transaction-summary').remove();
    
    const summary = $(`
        <div class="transaction-summary" style="
            background: white;
            border: 1px solid ${STYLE.border_color};
            border-radius: 12px;
            padding: 20px;
            margin: 20px 0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);">
            
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 2px solid ${STYLE.section_border};">
                <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #1e293b; display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 20px;">${ICONS.receipt}</span>
                    Transaction Summary
                </h3>
                <span style="background: ${STYLE.secondary_bg}; color: #1e40af; padding: 4px 12px; border-radius: 12px; font-size: 11px; font-weight: 700;">
                    ${frm.doc.name}
                </span>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 16px;">
                
                <div class="metric-card" style="background: ${STYLE.success_bg}; border: 1.5px solid #10b981; border-radius: 10px; padding: 14px; transition: all 0.3s ease; cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">${ICONS.fuel}</span>
                        <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Quantity</span>
                    </div>
                    <div style="font-size: 24px; font-weight: 800; color: #065f46; margin-bottom: 4px;">
                        ${frm.doc.quantity || 0} L
                    </div>
                    <div style="font-size: 10px; color: #64748b; font-weight: 500;">
                        ${frm.doc.fuel_product || 'N/A'}
                    </div>
                </div>
                
                <div class="metric-card" style="background: ${STYLE.warning_bg}; border: 1.5px solid #f59e0b; border-radius: 10px; padding: 14px; transition: all 0.3s ease; cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">${ICONS.money}</span>
                        <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Rate</span>
                    </div>
                    <div style="font-size: 24px; font-weight: 800; color: #92400e; margin-bottom: 4px;">
                        ${format_currency(frm.doc.rate || 0)}
                    </div>
                    <div style="font-size: 10px; color: #64748b; font-weight: 500;">
                        Per Litre
                    </div>
                </div>
                
                <div class="metric-card" style="background: ${STYLE.secondary_bg}; border: 1.5px solid #3b82f6; border-radius: 10px; padding: 14px; transition: all 0.3s ease; cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">💵</span>
                        <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Amount</span>
                    </div>
                    <div style="font-size: 24px; font-weight: 800; color: #1e40af; margin-bottom: 4px;">
                        ${format_currency(frm.doc.amount || 0)}
                    </div>
                    <div style="font-size: 10px; color: #64748b; font-weight: 500;">
                        Total Sale
                    </div>
                </div>
                
                <div class="metric-card" style="background: linear-gradient(135deg, #f0f6ff 0%, #e0e7ff 100%); border: 2px solid #667eea; border-radius: 10px; padding: 14px; transition: all 0.3s ease; cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <span style="font-size: 16px;">${ICONS.card}</span>
                        <span style="font-size: 11px; color: #667eea; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">PAYMENT</span>
                    </div>
                    <div style="font-size: 20px; font-weight: 900; color: #667eea; margin-bottom: 4px;">
                        ${frm.doc.payment_mode || 'N/A'}
                    </div>
                    <div style="font-size: 10px; color: #667eea; font-weight: 600;">
                        ${frm.doc.reference_number || 'No reference'}
                    </div>
                </div>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; padding-top: 16px; border-top: 1px solid ${STYLE.section_border};">
                <div style="text-align: center;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">${ICONS.pump} PUMP</div>
                    <div style="font-size: 16px; font-weight: 800; color: #1e293b;">${frm.doc.pump || 'N/A'}</div>
                </div>
                <div style="text-align: center;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">${ICONS.attendant} ATTENDANT</div>
                    <div style="font-size: 16px; font-weight: 800; color: #1e293b;">${frm.doc.attendant || 'N/A'}</div>
                </div>
                <div style="text-align: center;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 4px;">${ICONS.shift} SHIFT</div>
                    <div style="font-size: 16px; font-weight: 800; color: #1e293b;">${frm.doc.shift || 'N/A'}</div>
                </div>
            </div>
        </div>
    `);
    
    summary.find('.metric-card').on('mouseenter', function() {
        $(this).css({ 'transform': 'translateY(-2px)', 'box-shadow': '0 4px 12px rgba(0, 0, 0, 0.12)' });
    }).on('mouseleave', function() {
        $(this).css({ 'transform': 'translateY(0)', 'box-shadow': 'none' });
    });
    
    $('.form-layout:first').prepend(summary);
}

// ═══════════════════════════════════════════════════════════
// 📊 SALE METRICS
// ═══════════════════════════════════════════════════════════

function add_sale_metrics(frm) {
    if (frm.is_new() || (!frm.doc.customer && !frm.doc.change_amount && !frm.doc.loyalty_points_earned)) return;
    
    $('.sale-metrics').remove();
    
    const metrics = $(`
        <div class="sale-metrics" style="
            background: white;
            border: 1px solid ${STYLE.border_color};
            border-radius: 12px;
            padding: 20px;
            margin: 20px 0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);">
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 16px;">
                
                ${frm.doc.customer ? `
                <div style="background: ${STYLE.highlight_bg}; border: 1.5px solid #ec4899; border-radius: 10px; padding: 16px;">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                        <span style="font-size: 18px;">${ICONS.customer}</span>
                        <span style="font-size: 12px; color: #64748b; font-weight: 600; text-transform: uppercase;">Customer</span>
                    </div>
                    <div style="font-size: 18px; font-weight: 700; color: #be185d; margin-bottom: 4px;">
                        ${frm.doc.customer_name || frm.doc.customer}
                    </div>
                    <div style="font-size: 11px; color: #64748b;">
                        ${frm.doc.vehicle_number ? ICONS.vehicle + ' ' + frm.doc.vehicle_number : 'No vehicle info'}
                    </div>
                </div>
                ` : ''}
                
                ${frm.doc.change_amount && frm.doc.payment_mode === 'Cash' ? `
                <div style="background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); border: 2px solid #f59e0b; border-radius: 10px; padding: 16px;">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                        <span style="font-size: 18px;">${ICONS.cash}</span>
                        <span style="font-size: 12px; color: #64748b; font-weight: 600; text-transform: uppercase;">Change</span>
                    </div>
                    <div style="font-size: 22px; font-weight: 800; color: #92400e; margin-bottom: 4px;">
                        ${format_currency(frm.doc.change_amount)}
                    </div>
                    <div style="font-size: 11px; color: #78350f;">
                        Paid: ${format_currency(frm.doc.paid_amount || 0)}
                    </div>
                </div>
                ` : ''}
                
                ${frm.doc.loyalty_points_earned ? `
                <div style="background: ${STYLE.tertiary_bg}; border: 1.5px solid #8b5cf6; border-radius: 10px; padding: 16px;">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                        <span style="font-size: 18px;">${ICONS.loyalty}</span>
                        <span style="font-size: 12px; color: #64748b; font-weight: 600; text-transform: uppercase;">Loyalty Points</span>
                    </div>
                    <div style="font-size: 22px; font-weight: 800; color: #6b21a8; margin-bottom: 4px;">
                        +${frm.doc.loyalty_points_earned}
                    </div>
                    <div style="font-size: 11px; color: #64748b;">
                        Points earned
                    </div>
                </div>
                ` : ''}
            </div>
        </div>
    `);
    
    $('.form-layout:first').prepend(metrics);
}

// ═══════════════════════════════════════════════════════════
// ✅ ENHANCED VALIDATION WITH TANK CONNECTION
// ═══════════════════════════════════════════════════════════

async function validate_sale_real_time(frm) {
    if (!frm.doc.pump || !frm.doc.station || !frm.doc.quantity) return;
    
    try {
        const result = await frappe.call({
            method: 'apple.apple.doctype.apple_sale.apple_sale.validate_sale_before_submit',
            args: {
                pump: frm.doc.pump,
                station: frm.doc.station,
                quantity: frm.doc.quantity
            }
        });
        
        if (result.message && !result.message.success) {
            const errors = result.message.errors || [result.message.error];
            
            frappe.msgprint({
                title: __('Validation Warning'),
                message: errors.join('<br>'),
                indicator: 'orange'
            });
        } else if (result.message && result.message.warnings && result.message.warnings.length > 0) {
            // Show warnings but don't block
            result.message.warnings.forEach(warning => {
                frappe.show_alert({
                    message: `${ICONS.warning} ${warning}`,
                    indicator: 'orange'
                }, 5);
            });
        }
    } catch (error) {
        console.error('Validation error:', error);
    }
}

async function validate_sale_before_final_submit(frm) {
    if (!frm.doc.pump || !frm.doc.station || !frm.doc.quantity) {
        frappe.msgprint({
            title: __('Missing Information'),
            message: __('Please select station, pump and enter quantity'),
            indicator: 'red'
        });
        return false;
    }
    
    try {
        const result = await frappe.call({
            method: 'apple.apple.doctype.apple_sale.apple_sale.validate_sale_before_submit',
            args: {
                pump: frm.doc.pump,
                station: frm.doc.station,
                quantity: frm.doc.quantity
            }
        });
        
        if (result.message && !result.message.success) {
            const errors = result.message.errors || [result.message.error];
            
            frappe.msgprint({
                title: __('Cannot Submit Sale'),
                message: errors.join('<br>'),
                indicator: 'red'
            });
            
            return false;
        }
        
        return true;
    } catch (error) {
        console.error('Validation error:', error);
        return false;
    }
}

// ═══════════════════════════════════════════════════════════
// 🔍 DATA FETCHING WITH TANK CONNECTION PRIORITY
// ═══════════════════════════════════════════════════════════

async function fetch_pump_connection_details(frm) {
    if (!frm.doc.pump || !frm.doc.station) return;
    
    try {
        const result = await frappe.call({
            method: 'apple.apple.doctype.apple_sale.apple_sale.get_pump_connection_details',
            args: { 
                pump: frm.doc.pump,
                station: frm.doc.station
            }
        });
        
        if (result.message && result.message.success) {
            const data = result.message;
            
            // Set fields
            frm.set_value('fuel_product', data.fuel_product);
            frm.set_value('tank', data.tank);
            frm.set_value('tank_number', data.tank_number);
            frm.set_value('warehouse', data.warehouse);
            
            if (data.attendant && !frm.doc.attendant) {
                frm.set_value('attendant', data.attendant);
            }
            
            // Show success message with connection source
            const sourceMsg = data.source === 'tank_connection' 
                ? `${ICONS.tankConn} Tank Connection` 
                : `${ICONS.directLink} Direct Linkage`;
            
            frappe.show_alert({
                message: `${ICONS.check} Pump linked via ${sourceMsg}<br>Tank ${data.tank_number} → Warehouse ${data.warehouse}`,
                indicator: 'green'
            }, 5);
            
            // Refresh linkage info
            add_linkage_info(frm);
            
            // Fetch price
            if (data.fuel_product) {
                fetch_fuel_price(frm);
            }
        } else {
            frappe.msgprint({
                title: __('Connection Error'),
                message: result.message.error || __('Failed to load pump connection'),
                indicator: 'red'
            });
        }
    } catch (error) {
        console.error('Error fetching pump connection:', error);
        frappe.msgprint({
            title: __('Error'),
            message: __('Failed to load pump connection: {0}', [error.message]),
            indicator: 'red'
        });
    }
}

async function fetch_fuel_price(frm) {
    if (!frm.doc.fuel_product) return;
    
    try {
        const result = await frappe.call({
            method: 'apple.apple.doctype.apple_sale.apple_sale.get_fuel_price',
            args: { fuel_product: frm.doc.fuel_product }
        });
        
        if (result.message && result.message.success) {
            frm.set_value('rate', result.message.price);
            
            frappe.show_alert({
                message: `${ICONS.money} Price: ${format_currency(result.message.price)}/L`,
                indicator: 'blue'
            }, 3);
        }
    } catch (error) {
        console.error('Error fetching fuel price:', error);
    }
}

async function fetch_customer_loyalty(frm) {
    if (!frm.doc.customer) return;
    
    try {
        const result = await frappe.db.get_value('Apple Customer', frm.doc.customer, 
            ['customer_name', 'loyalty_card_number', 'loyalty_points']
        );
        
        if (result.message) {
            frm.set_value('customer_name', result.message.customer_name);
            frm.set_value('loyalty_card', result.message.loyalty_card_number);
            
            frappe.show_alert({
                message: `${ICONS.customer} ${result.message.customer_name} | ${ICONS.loyalty} ${result.message.loyalty_points || 0} points`,
                indicator: 'green'
            }, 3);
        }
    } catch (error) {
        console.error('Error fetching customer:', error);
    }
}

async function lookup_customer_by_card(frm) {
    if (!frm.doc.loyalty_card) return;
    
    try {
        const result = await frappe.db.get_value('Apple Customer', 
            { loyalty_card_number: frm.doc.loyalty_card },
            ['name', 'customer_name', 'loyalty_points']
        );
        
        if (result.message) {
            frm.set_value('customer', result.message.name);
            frm.set_value('customer_name', result.message.customer_name);
            
            frappe.show_alert({
                message: `${ICONS.check} Customer found: ${result.message.customer_name}`,
                indicator: 'green'
            }, 3);
        } else {
            frappe.show_alert({
                message: `${ICONS.error} No customer found with this loyalty card`,
                indicator: 'red'
            }, 3);
        }
    } catch (error) {
        console.error('Error looking up customer:', error);
    }
}

// ═══════════════════════════════════════════════════════════
// 🧮 CALCULATIONS
// ═══════════════════════════════════════════════════════════

function calculate_amount(frm) {
    if (frm.doc.quantity && frm.doc.rate) {
        const amount = flt(frm.doc.quantity) * flt(frm.doc.rate);
        frm.set_value('amount', amount);
    }
}

function calculate_change(frm) {
    if (frm.doc.payment_mode === 'Cash' && frm.doc.paid_amount && frm.doc.amount) {
        const change = flt(frm.doc.paid_amount) - flt(frm.doc.amount);
        frm.set_value('change_amount', change);
    }
}

function calculate_loyalty_points(frm) {
    if (frm.doc.quantity) {
        frappe.call({
            method: 'frappe.client.get_single',
            args: { doctype: 'Apple Settings' },
            callback: function(r) {
                if (r.message && r.message.enable_loyalty_program) {
                    const points = flt(frm.doc.quantity) * flt(r.message.loyalty_points_per_litre || 0);
                    frm.set_value('loyalty_points_earned', points);
                }
            }
        });
    }
}

// ═══════════════════════════════════════════════════════════
// 🔘 CUSTOM BUTTONS
// ═══════════════════════════════════════════════════════════

function setup_custom_buttons(frm) {
    frm.page.clear_custom_buttons();
    
    if (frm.doc.docstatus === 1) {
        frm.add_custom_button(__('🧾 Print Receipt'), function() {
            print_receipt(frm);
        }).css({
            'background': 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            'color': 'white',
            'font-weight': '700',
            'border': 'none',
            'border-radius': '8px',
            'padding': '8px 16px'
        });
        
        if (frm.doc.sales_invoice) {
            frm.add_custom_button(__('View Invoice'), function() {
                frappe.set_route('Form', 'Sales Invoice', frm.doc.sales_invoice);
            });
        }
        
        if (frm.doc.payment_entry) {
            frm.add_custom_button(__('View Payment'), function() {
                frappe.set_route('Form', 'Payment Entry', frm.doc.payment_entry);
            });
        }
    }
    
    if (frm.is_new() && !frm.doc.quantity) {
        frm.add_custom_button(__('Quick Sale'), function() {
            quick_sale_dialog(frm);
        }).css({
            'background': 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
            'color': 'white',
            'font-weight': '700',
            'border': 'none',
            'border-radius': '8px',
            'padding': '8px 16px'
        });
    }
}

// ═══════════════════════════════════════════════════════════
// 📋 TABLE STYLING
// ═══════════════════════════════════════════════════════════

function apply_universal_table_styling(frm) {
    setTimeout(() => {
        if (!frm.fields_dict) return;
        
        Object.keys(frm.fields_dict).forEach(fieldname => {
            const field = frm.fields_dict[fieldname];
            if (!field || field.df.fieldtype !== 'Table') return;
            
            const grid = field.grid;
            if (!grid) return;
            
            grid.wrapper.find('.grid-heading-row').css({
                'background': '#f0f6ff',
                'color': '#1e3a8a',
                'font-weight': '700',
                'text-transform': 'uppercase',
                'font-size': '11px',
                'letter-spacing': '0.5px',
                'padding': '14px 8px',
                'border-radius': '8px 8px 0 0'
            });
            
            grid.wrapper.find('.grid-row').each((i, row) => {
                $(row).css({
                    'background-color': i % 2 === 0 ? '#ffffff' : '#f9fbfd',
                    'border-bottom': '1px solid #c7ddff'
                });
            });
            
            grid.wrapper.css({
                'border': '1px solid #c7ddff',
                'border-radius': '8px',
                'overflow': 'hidden'
            });
        });
    }, 200);
}

// ═══════════════════════════════════════════════════════════
// 🛠️ UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════

function format_currency(amount) {
    return new Intl.NumberFormat('en-NG', {
        style: 'currency',
        currency: 'NGN',
        minimumFractionDigits: 2
    }).format(amount);
}

function print_receipt(frm) {
    frappe.msgprint({
        title: __('Print Receipt'),
        message: __('Receipt printing functionality would be implemented here.'),
        indicator: 'blue'
    });
}

function quick_sale_dialog(frm) {
    const dialog = new frappe.ui.Dialog({
        title: __('Quick Sale'),
        fields: [
            {
                fieldname: 'station',
                label: __('Station'),
                fieldtype: 'Link',
                options: 'Apple Station',
                reqd: 1,
                onchange: function() {
                    dialog.set_value('pump', '');
                }
            },
            {
                fieldname: 'pump',
                label: __('Pump'),
                fieldtype: 'Link',
                options: 'Apple Pump',
                reqd: 1,
                get_query: function() {
                    return {
                        filters: {
                            station: dialog.get_value('station')
                        }
                    };
                }
            },
            {
                fieldname: 'quantity',
                label: __('Quantity (L)'),
                fieldtype: 'Float',
                reqd: 1
            },
            {
                fieldname: 'payment_mode',
                label: __('Payment Mode'),
                fieldtype: 'Select',
                options: ['Cash', 'Card', 'Credit', 'Wallet'],
                default: 'Cash'
            }
        ],
        primary_action_label: __('Create Sale'),
        primary_action: function(values) {
            frm.set_value('station', values.station);
            frm.set_value('pump', values.pump);
            frm.set_value('quantity', values.quantity);
            frm.set_value('payment_mode', values.payment_mode);
            
            dialog.hide();
            frappe.show_alert({
                message: __('Quick sale values populated. Complete other fields and save.'),
                indicator: 'green'
            });
        }
    });
    
    dialog.show();
}

console.log('✅ Apple Sale - Tank Connection Enhanced Loaded!');