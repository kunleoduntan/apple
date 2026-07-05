// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt



// ═══════════════════════════════════════════════════════════
// 🍎 APPLE SHIFT - BEAUTIFUL SHIFT MANAGEMENT
// Gorgeous shift tracking with real-time updates
// ═══════════════════════════════════════════════════════════

const SHIFT_STYLE = {
    morning: { gradient: 'linear-gradient(135deg, #FA8BFF 0%, #2BD2FF 90%)', icon: '🌅', color: '#FA8BFF' },
    afternoon: { gradient: 'linear-gradient(135deg, #FDBB2D 0%, #22C1C3 100%)', icon: '☀️', color: '#FDBB2D' },
    night: { gradient: 'linear-gradient(135deg, #4A00E0 0%, #8E2DE2 100%)', icon: '🌙', color: '#4A00E0' },
    
    status: {
        'Open': { bg: '#d4edda', border: '#28a745', icon: '🟢', text: '#155724' },
        'Closed': { bg: '#fff3cd', border: '#ffc107', icon: '🟡', text: '#856404' },
        'Reconciled': { bg: '#d1ecf1', border: '#17a2b8', icon: '✅', text: '#0c5460' }
    }
};

frappe.ui.form.on('Apple Shift', {
    onload: function(frm) {
        setup_shift_styling(frm);
        setup_realtime_updates(frm);
    },
    
    refresh: function(frm) {
        setup_shift_styling(frm);
        add_shift_header_card(frm);
        add_shift_actions(frm);
        add_shift_metrics_dashboard(frm);
        style_tables(frm);
        
        // Real-time sales counter
        if (frm.doc.status === 'Open') {
            start_sales_counter(frm);
        }
    },
    
    shift_type: function(frm) {
        style_shift_type_badge(frm);
    },
    
    opening_cash: function(frm) {
        highlight_cash_field(frm, 'opening_cash');
    },
    
    closing_cash: function(frm) {
        highlight_cash_field(frm, 'closing_cash');
        calculate_cash_variance_visual(frm);
    }
});

// Child table for pump readings
frappe.ui.form.on('Apple Shift Pump Reading', {
    closing_reading: function(frm, cdt, cdn) {
        calculate_reading_difference(frm, cdt, cdn);
        update_shift_totals(frm);
    },
    
    rate: function(frm, cdt, cdn) {
        calculate_reading_amount(frm, cdt, cdn);
    }
});

// Child table for expenses
frappe.ui.form.on('Apple Shift Expense', {
    amount: function(frm) {
        update_expense_total(frm);
    },
    
    expenses_remove: function(frm) {
        update_expense_total(frm);
    }
});

// ═══════════════════════════════════════════════════════════
// 🎨 MAIN STYLING
// ═══════════════════════════════════════════════════════════
function setup_shift_styling(frm) {
    setTimeout(() => {
        style_page_with_shift_theme(frm);
        style_cash_fields(frm);
        style_variance_fields(frm);
        style_shift_type_badge(frm);
        add_shift_animations();
    }, 200);
}

function style_page_with_shift_theme(frm) {
    const shiftConfig = SHIFT_STYLE[frm.doc.shift_type?.toLowerCase()] || SHIFT_STYLE.morning;
    
    $('.page-head').css({
        'background': shiftConfig.gradient,
        'color': 'white',
        'padding': '24px',
        'border-radius': '16px',
        'box-shadow': `0 10px 30px ${shiftConfig.color}40`,
        'margin-bottom': '20px'
    });
    
    $('.page-title').css({
        'color': 'white',
        'font-size': '28px',
        'font-weight': '800',
        'text-shadow': '0 3px 6px rgba(0,0,0,0.3)',
        'display': 'flex',
        'align-items': 'center',
        'gap': '12px'
    });
    
    $('.page-title').html(`
        <span style="font-size: 36px;">${shiftConfig.icon}</span>
        <span>${frm.doc.shift_type || 'Shift'} - ${frm.doc.name || 'New'}</span>
    `);
}

// ═══════════════════════════════════════════════════════════
// 💰 CASH FIELDS STYLING
// ═══════════════════════════════════════════════════════════
function style_cash_fields(frm) {
    // Opening Cash - Green gradient
    if (frm.fields_dict.opening_cash) {
        frm.fields_dict.opening_cash.$input.css({
            'background': 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
            'color': 'white',
            'border': 'none',
            'border-radius': '16px',
            'padding': '20px',
            'font-size': '32px',
            'font-weight': '800',
            'text-align': 'center',
            'box-shadow': '0 8px 24px rgba(17, 153, 142, 0.4)',
            'text-shadow': '0 2px 4px rgba(0,0,0,0.2)'
        });
    }
    
    // Closing Cash - Blue gradient
    if (frm.fields_dict.closing_cash) {
        frm.fields_dict.closing_cash.$input.css({
            'background': 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
            'color': 'white',
            'border': 'none',
            'border-radius': '16px',
            'padding': '20px',
            'font-size': '32px',
            'font-weight': '800',
            'text-align': 'center',
            'box-shadow': '0 8px 24px rgba(79, 172, 254, 0.4)',
            'text-shadow': '0 2px 4px rgba(0,0,0,0.2)'
        });
    }
    
    // Sales fields - gradient backgrounds
    const salesFields = {
        'cash_sales': 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
        'card_sales': 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        'credit_sales': 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
        'total_sales': 'linear-gradient(135deg, #fad0c4 0%, #ffd1ff 100%)'
    };
    
    Object.keys(salesFields).forEach(field => {
        if (frm.fields_dict[field]) {
            frm.fields_dict[field].$input.css({
                'background': salesFields[field],
                'color': 'white',
                'font-weight': '700',
                'font-size': '22px',
                'text-align': 'center',
                'border-radius': '12px',
                'padding': '16px',
                'box-shadow': '0 4px 12px rgba(0,0,0,0.15)',
                'text-shadow': '0 1px 2px rgba(0,0,0,0.2)'
            });
        }
    });
}

// ═══════════════════════════════════════════════════════════
// 📊 VARIANCE FIELDS STYLING
// ═══════════════════════════════════════════════════════════
function style_variance_fields(frm) {
    if (frm.doc.cash_variance !== undefined) {
        const isPositive = parseFloat(frm.doc.cash_variance) >= 0;
        const color = isPositive ? '#10b981' : '#ef4444';
        const gradient = isPositive 
            ? 'linear-gradient(135deg, #d4fc79 0%, #96e6a1 100%)'
            : 'linear-gradient(135deg, #ffeaa7 0%, #fdcb6e 100%)';
        
        if (frm.fields_dict.cash_variance) {
            frm.fields_dict.cash_variance.$input.css({
                'background': gradient,
                'color': color,
                'border': `3px solid ${color}`,
                'border-radius': '14px',
                'padding': '18px',
                'font-size': '28px',
                'font-weight': '800',
                'text-align': 'center',
                'box-shadow': `0 6px 20px ${color}40`,
                'animation': 'pulse 2s infinite'
            });
        }
    }
    
    if (frm.fields_dict.sales_variance) {
        frm.fields_dict.sales_variance.$input.css({
            'background': 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
            'border': '2px solid #764ba2',
            'border-radius': '12px',
            'padding': '16px',
            'font-size': '22px',
            'font-weight': '700',
            'text-align': 'center',
            'color': '#764ba2'
        });
    }
}

// ═══════════════════════════════════════════════════════════
// 🎯 SHIFT HEADER CARD
// ═══════════════════════════════════════════════════════════
function add_shift_header_card(frm) {
    $('.shift-header-card').remove();
    
    const shiftConfig = SHIFT_STYLE[frm.doc.shift_type?.toLowerCase()] || SHIFT_STYLE.morning;
    const statusConfig = SHIFT_STYLE.status[frm.doc.status] || SHIFT_STYLE.status['Open'];
    
    const duration = calculate_shift_duration(frm);
    
    const card = $(`
        <div class="shift-header-card" style="
            background: ${shiftConfig.gradient};
            color: white;
            padding: 28px;
            border-radius: 20px;
            margin: 24px 0;
            box-shadow: 0 12px 40px ${shiftConfig.color}50;
            animation: slideInDown 0.6s ease;">
            
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px;">
                <div>
                    <div style="font-size: 48px; margin-bottom: 8px;">${shiftConfig.icon}</div>
                    <h2 style="margin: 0; font-size: 32px; font-weight: 800; text-shadow: 0 3px 6px rgba(0,0,0,0.3);">
                        ${frm.doc.shift_type} Shift
                    </h2>
                    <p style="margin: 8px 0 0; font-size: 18px; opacity: 0.9;">
                        ${frappe.datetime.str_to_user(frm.doc.shift_date)}
                    </p>
                </div>
                
                <div style="background: rgba(255,255,255,0.25); padding: 16px 24px; border-radius: 16px; backdrop-filter: blur(10px);">
                    <div style="font-size: 14px; opacity: 0.9; margin-bottom: 4px; text-align: center;">Status</div>
                    <div style="font-size: 24px; font-weight: 800; text-align: center;">
                        ${statusConfig.icon} ${frm.doc.status}
                    </div>
                </div>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px;">
                <div style="background: rgba(255,255,255,0.2); padding: 20px; border-radius: 16px; backdrop-filter: blur(5px);">
                    <div style="font-size: 13px; opacity: 0.9; margin-bottom: 6px;">👤 Attendant</div>
                    <div style="font-size: 18px; font-weight: 700;">${frm.doc.attendant || 'Not Set'}</div>
                </div>
                
                <div style="background: rgba(255,255,255,0.2); padding: 20px; border-radius: 16px; backdrop-filter: blur(5px);">
                    <div style="font-size: 13px; opacity: 0.9; margin-bottom: 6px;">🕐 Start Time</div>
                    <div style="font-size: 18px; font-weight: 700;">${frm.doc.start_time ? frappe.datetime.str_to_user(frm.doc.start_time).split(' ')[1] : 'Not Started'}</div>
                </div>
                
                ${frm.doc.end_time ? `
                <div style="background: rgba(255,255,255,0.2); padding: 20px; border-radius: 16px; backdrop-filter: blur(5px);">
                    <div style="font-size: 13px; opacity: 0.9; margin-bottom: 6px;">🕙 End Time</div>
                    <div style="font-size: 18px; font-weight: 700;">${frappe.datetime.str_to_user(frm.doc.end_time).split(' ')[1]}</div>
                </div>
                ` : ''}
                
                ${duration ? `
                <div style="background: rgba(255,255,255,0.2); padding: 20px; border-radius: 16px; backdrop-filter: blur(5px);">
                    <div style="font-size: 13px; opacity: 0.9; margin-bottom: 6px;">⏱️ Duration</div>
                    <div style="font-size: 18px; font-weight: 700;">${duration}</div>
                </div>
                ` : ''}
            </div>
        </div>
    `);
    
    $('.form-layout').prepend(card);
}

// ═══════════════════════════════════════════════════════════
// 📊 METRICS DASHBOARD
// ═══════════════════════════════════════════════════════════
function add_shift_metrics_dashboard(frm) {
    if (frm.doc.status === 'Open') return;
    
    $('.shift-metrics-dashboard').remove();
    
    const metrics = [
        { 
            label: 'Total Sales', 
            value: `₦${format_number(frm.doc.total_sales || 0)}`,
            icon: '💰',
            gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
        },
        {
            label: 'Cash Variance',
            value: `₦${format_number(frm.doc.cash_variance || 0)}`,
            icon: frm.doc.cash_variance >= 0 ? '✅' : '⚠️',
            gradient: frm.doc.cash_variance >= 0 
                ? 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)'
                : 'linear-gradient(135deg, #f2994a 0%, #f2c94c 100%)'
        },
        {
            label: 'Total Litres',
            value: `${format_number(frm.doc.total_litres_sold || 0)} L`,
            icon: '⛽',
            gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)'
        },
        {
            label: 'Total Expenses',
            value: `₦${format_number(frm.doc.total_expenses || 0)}`,
            icon: '📉',
            gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)'
        }
    ];
    
    const metricsHTML = metrics.map(m => `
        <div style="background: ${m.gradient}; padding: 24px; border-radius: 16px; color: white; box-shadow: 0 8px 24px rgba(0,0,0,0.2); animation: scaleIn 0.5s ease;">
            <div style="font-size: 36px; margin-bottom: 12px;">${m.icon}</div>
            <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px;">${m.label}</div>
            <div style="font-size: 28px; font-weight: 800; text-shadow: 0 2px 4px rgba(0,0,0,0.2);">${m.value}</div>
        </div>
    `).join('');
    
    const dashboard = $(`
        <div class="shift-metrics-dashboard" style="
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
            gap: 20px;
            margin: 24px 0;
            animation: fadeIn 0.6s ease;">
            ${metricsHTML}
        </div>
    `);
    
    $('.form-layout').prepend(dashboard);
}

// ═══════════════════════════════════════════════════════════
// 🎬 SHIFT ACTIONS
// ═══════════════════════════════════════════════════════════
function add_shift_actions(frm) {
    if (frm.doc.status === 'Open') {
        frm.add_custom_button(__('💵 Add Expense'), () => {
            add_expense_dialog(frm);
        }).css({
            'background': 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
            'color': 'white',
            'font-weight': '700',
            'border': 'none',
            'border-radius': '10px',
            'padding': '10px 20px'
        });
        
        frm.add_custom_button(__('🔒 Close Shift'), () => {
            close_shift_dialog(frm);
        }).css({
            'background': 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
            'color': 'white',
            'font-weight': '700',
            'border': 'none'
        });
    }
    
    if (frm.doc.status === 'Closed' && frappe.user.has_role('Station Manager')) {
        frm.add_custom_button(__('✅ Reconcile Shift'), () => {
            reconcile_shift_dialog(frm);
        }).css({
            'background': 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
            'color': 'white',
            'font-weight': '700'
        });
    }
    
    // View Sales button
    if (!frm.is_new()) {
        frm.add_custom_button(__('📊 View Sales'), () => {
            frappe.set_route('List', 'Apple Sale', { shift: frm.doc.name });
        });
    }
}

// ═══════════════════════════════════════════════════════════
// 🎨 TABLE STYLING
// ═══════════════════════════════════════════════════════════
function style_tables(frm) {
    setTimeout(() => {
        // Pump Readings table
        if (frm.fields_dict.pump_readings && frm.fields_dict.pump_readings.grid) {
            style_pump_readings_table(frm.fields_dict.pump_readings.grid);
        }
        
        // Expenses table
        if (frm.fields_dict.expenses && frm.fields_dict.expenses.grid) {
            style_expenses_table(frm.fields_dict.expenses.grid);
        }
    }, 300);
}

function style_pump_readings_table(grid) {
    grid.wrapper.find('.grid-heading-row').css({
        'background': 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        'color': 'white',
        'font-weight': '700',
        'border-radius': '12px 12px 0 0',
        'padding': '16px 8px'
    });
    
    grid.wrapper.find('.grid-row').each((i, row) => {
        $(row).css({
            'background': i % 2 === 0 ? '#f8f9ff' : 'white',
            'transition': 'all 0.3s ease',
            'border-bottom': '1px solid #e0e7ff'
        });
        
        $(row).hover(
            () => $(row).css({ 'background': '#e0e7ff', 'transform': 'scale(1.01)' }),
            () => $(row).css({ 'background': i % 2 === 0 ? '#f8f9ff' : 'white', 'transform': 'scale(1)' })
        );
    });
}

function style_expenses_table(grid) {
    grid.wrapper.find('.grid-heading-row').css({
        'background': 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
        'color': 'white',
        'font-weight': '700',
        'border-radius': '12px 12px 0 0',
        'padding': '16px 8px'
    });
}

// ═══════════════════════════════════════════════════════════
// 🔔 REAL-TIME UPDATES
// ═══════════════════════════════════════════════════════════
function setup_realtime_updates(frm) {
    if (frm.doc.status === 'Open') {
        frappe.realtime.on('shift_sale_recorded', (data) => {
            if (data.shift === frm.doc.name) {
                frm.reload_doc();
                frappe.show_alert({
                    message: `💰 New sale recorded: ₦${format_number(data.amount)}`,
                    indicator: 'green'
                }, 5);
            }
        });
    }
}

function start_sales_counter(frm) {
    setInterval(() => {
        if (frm.doc.status === 'Open') {
            frappe.call({
                method: 'apple.api.shift.get_shift_summary',
                args: { shift_id: frm.doc.name },
                callback: function(r) {
                    if (r.message.success) {
                        update_realtime_metrics(frm, r.message);
                    }
                }
            });
        }
    }, 30000); // Update every 30 seconds
}

// ═══════════════════════════════════════════════════════════
// 🛠️ HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════
function calculate_shift_duration(frm) {
    if (frm.doc.start_time && frm.doc.end_time) {
        const start = new Date(frm.doc.start_time);
        const end = new Date(frm.doc.end_time);
        const diff = end - start;
        const hours = Math.floor(diff / 3600000);
        const minutes = Math.floor((diff % 3600000) / 60000);
        return `${hours}h ${minutes}m`;
    }
    return null;
}

function format_number(num) {
    return parseFloat(num).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function highlight_cash_field(frm, fieldname) {
    if (frm.fields_dict[fieldname]) {
        frm.fields_dict[fieldname].$input.addClass('cash-highlight');
        setTimeout(() => {
            frm.fields_dict[fieldname].$input.removeClass('cash-highlight');
        }, 1000);
    }
}

function add_shift_animations() {
    if (!$('#shift-animations').length) {
        $('head').append(`
            <style id="shift-animations">
                @keyframes slideInDown {
                    from { opacity: 0; transform: translateY(-30px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes scaleIn {
                    from { opacity: 0; transform: scale(0.8); }
                    to { opacity: 1; transform: scale(1); }
                }
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.7; }
                }
                .cash-highlight {
                    animation: pulse 0.5s ease;
                    transform: scale(1.05) !important;
                }
            </style>
        `);
    }
}

function style_shift_type_badge(frm) {
    if (!frm.doc.shift_type) return;
    
    const config = SHIFT_STYLE[frm.doc.shift_type.toLowerCase()] || SHIFT_STYLE.morning;
    
    $('.shift-type-badge').remove();
    const badge = $(`
        <div class="shift-type-badge" style="
            position: fixed;
            top: 80px;
            right: 20px;
            background: ${config.gradient};
            color: white;
            padding: 12px 24px;
            border-radius: 30px;
            font-weight: 700;
            font-size: 16px;
            box-shadow: 0 8px 24px ${config.color}60;
            z-index: 1000;
            display: flex;
            align-items: center;
            gap: 10px;
            animation: bounceIn 0.8s ease;">
            <span style="font-size: 24px;">${config.icon}</span>
            <span>${frm.doc.shift_type.toUpperCase()}</span>
        </div>
    `);
    
    $('body').append(badge);
}

console.log('✨ Apple Shift - Beautiful Shift Management UI Loaded!');