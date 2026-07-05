// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt

// ═══════════════════════════════════════════════════════════
// 🍎 APPLE ATTENDANT - POWERFUL PROFESSIONAL UI
// Enhanced with premium styling and performance metrics
// ═══════════════════════════════════════════════════════════

const ATTENDANT_STYLE = {
    // Premium gradient palette
    primary_gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    secondary_gradient: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
    success_gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
    warning_gradient: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
    premium_gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
    dark_gradient: 'linear-gradient(135deg, #2c3e50 0%, #3498db 100%)',
    
    // Card backgrounds
    card_bg: 'rgba(255, 255, 255, 0.95)',
    glass_bg: 'rgba(255, 255, 255, 0.1)',
    dark_glass: 'rgba(0, 0, 0, 0.2)',
    
    // Colors
    text_light: '#ffffff',
    text_dark: '#1e293b',
    accent: '#f59e0b'
};

const ATTENDANT_ICONS = {
    performance: '📊',
    shift: '🕐',
    sales: '💰',
    rating: '⭐',
    badge: '🎯',
    trophy: '🏆',
    chart: '📈',
    calendar: '📅',
    clock: '⏰',
    user: '👨‍💼',
    station: '🏢',
    target: '🎯',
    growth: '📈',
    efficiency: '⚡'
};

frappe.ui.form.on('Apple Attendant', {
    onload: function(frm) {
        apply_attendant_styling(frm);
    },
    
    refresh: function(frm) {
        apply_attendant_styling(frm);
        add_performance_dashboard(frm);
        add_attendance_metrics(frm);
        setup_attendant_buttons(frm);
        style_attendant_fields(frm);
    },
    
    attendant_name: function(frm) {
        update_header_display(frm);
    },
    
    rating: function(frm) {
        style_rating_field(frm);
    }
});

// ═══════════════════════════════════════════════════════════
// 🎨 PREMIUM ATTENDANT STYLING
// ═══════════════════════════════════════════════════════════

function apply_attendant_styling(frm) {
    setTimeout(() => {
        style_attendant_header(frm);
        style_attendant_fields(frm);
        apply_attendant_section_styling(frm);
    }, 200);
}

function style_attendant_header(frm) {
    $('.page-head').css({
        'background': ATTENDANT_STYLE.premium_gradient,
        'color': ATTENDANT_STYLE.text_light,
        'padding': '28px 32px',
        'border-radius': '20px',
        'margin-bottom': '24px',
        'box-shadow': '0 12px 32px rgba(250, 112, 154, 0.3)',
        'position': 'relative',
        'overflow': 'hidden'
    });
    
    // Add decorative elements
    $('.page-head').append(`
        <div style="position: absolute; top: -50px; right: -50px; width: 200px; height: 200px; background: rgba(255,255,255,0.1); border-radius: 50%;"></div>
        <div style="position: absolute; bottom: -30px; left: -30px; width: 150px; height: 150px; background: rgba(255,255,255,0.05); border-radius: 50%;"></div>
    `);
    
    // Style page title
    $('.page-title').css({
        'font-size': '32px',
        'font-weight': '800',
        'text-shadow': '2px 2px 4px rgba(0,0,0,0.2)',
        'position': 'relative',
        'z-index': '2'
    });
    
    // Add attendant badge
    if (frm.doc.attendant_name) {
        $('.custom-attendant-badge').remove();
        const badge = $(`
            <div class="custom-attendant-badge" style="
                position: relative;
                z-index: 2;
                display: inline-flex;
                align-items: center;
                gap: 8px;
                background: rgba(255,255,255,0.2);
                backdrop-filter: blur(10px);
                padding: 8px 16px;
                border-radius: 20px;
                margin-left: 16px;
                border: 1px solid rgba(255,255,255,0.3);
                font-weight: 600;
                font-size: 14px;">
                <span>${ATTENDANT_ICONS.user}</span>
                <span>${frm.doc.attendant_name}</span>
            </div>
        `);
        $('.page-title').append(badge);
    }
}

function style_attendant_fields(frm) {
    // Total Sales - Most prominent
    if (frm.fields_dict.total_sales_made && frm.fields_dict.total_sales_made.$input) {
        frm.fields_dict.total_sales_made.$input.css({
            'background': ATTENDANT_STYLE.success_gradient,
            'color': ATTENDANT_STYLE.text_light,
            'border': 'none',
            'border-radius': '16px',
            'padding': '20px',
            'font-size': '32px',
            'font-weight': '900',
            'text-align': 'center',
            'box-shadow': '0 8px 24px rgba(79, 172, 254, 0.4)',
            'text-shadow': '1px 1px 2px rgba(0,0,0,0.2)',
            'transition': 'all 0.3s ease'
        });
    }
    
    // Rating - Star display
    if (frm.fields_dict.rating && frm.fields_dict.rating.$input) {
        style_rating_field(frm);
    }
    
    // Average Sales
    if (frm.fields_dict.average_sales_per_shift && frm.fields_dict.average_sales_per_shift.$input) {
        frm.fields_dict.average_sales_per_shift.$input.css({
            'background': ATTENDANT_STYLE.warning_gradient,
            'color': ATTENDANT_STYLE.text_dark,
            'border': 'none',
            'border-radius': '14px',
            'padding': '18px',
            'font-size': '24px',
            'font-weight': '800',
            'text-align': 'center',
            'box-shadow': '0 6px 20px rgba(67, 233, 123, 0.3)'
        });
    }
    
    // Total Shifts
    if (frm.fields_dict.total_shifts_worked && frm.fields_dict.total_shifts_worked.$input) {
        frm.fields_dict.total_shifts_worked.$input.css({
            'background': ATTENDANT_STYLE.primary_gradient,
            'color': ATTENDANT_STYLE.text_light,
            'border': 'none',
            'border-radius': '14px',
            'padding': '18px',
            'font-size': '24px',
            'font-weight': '800',
            'text-align': 'center',
            'box-shadow': '0 6px 20px rgba(102, 126, 234, 0.4)'
        });
    }
}

function style_rating_field(frm) {
    if (!frm.fields_dict.rating || !frm.fields_dict.rating.$input) return;
    
    const rating = frm.doc.rating || 0;
    let ratingColor = '#94a3b8'; // Default gray
    
    if (rating >= 4.5) ratingColor = '#f59e0b'; // Gold
    else if (rating >= 4.0) ratingColor = '#10b981'; // Emerald
    else if (rating >= 3.0) ratingColor = '#3b82f6'; // Blue
    else if (rating >= 2.0) ratingColor = '#f97316'; // Orange
    else ratingColor = '#ef4444'; // Red
    
    frm.fields_dict.rating.$input.css({
        'background': `linear-gradient(135deg, ${ratingColor}30 0%, ${ratingColor}10 100%)`,
        'color': ratingColor,
        'border': `3px solid ${ratingColor}`,
        'border-radius': '16px',
        'padding': '20px',
        'font-size': '28px',
        'font-weight': '900',
        'text-align': 'center',
        'box-shadow': `0 6px 20px ${ratingColor}30`,
        'transition': 'all 0.3s ease'
    });
}

function apply_attendant_section_styling(frm) {
    setTimeout(() => {
        if (!frm.fields_dict) return;
        
        Object.keys(frm.fields_dict).forEach(fieldname => {
            const field = frm.fields_dict[fieldname];
            if (!field || field.df.fieldtype !== 'Section Break') return;
            if (!field.df.label) return;
            
            const label = field.df.label.toLowerCase();
            let sectionGradient = ATTENDANT_STYLE.primary_gradient;
            
            if (label.includes('performance') || label.includes('rating')) sectionGradient = ATTENDANT_STYLE.premium_gradient;
            if (label.includes('shift') || label.includes('attendance')) sectionGradient = ATTENDANT_STYLE.success_gradient;
            if (label.includes('personal') || label.includes('contact')) sectionGradient = ATTENDANT_STYLE.secondary_gradient;
            if (label.includes('employment') || label.includes('status')) sectionGradient = ATTENDANT_STYLE.dark_gradient;
            
            const $wrapper = $(field.wrapper);
            const $label = $wrapper.find('.form-section-heading, .section-head');
            
            if ($label.length) {
                $label.css({
                    'background': sectionGradient,
                    'color': ATTENDANT_STYLE.text_light,
                    'border': 'none',
                    'border-radius': '12px',
                    'padding': '16px 20px',
                    'font-weight': '800',
                    'font-size': '14px',
                    'letter-spacing': '0.5px',
                    'text-transform': 'uppercase',
                    'box-shadow': '0 4px 12px rgba(0, 0, 0, 0.15)',
                    'margin-bottom': '20px',
                    'text-shadow': '1px 1px 2px rgba(0,0,0,0.2)'
                });
            }
        });
    }, 250);
}

// ═══════════════════════════════════════════════════════════
// 📊 PERFORMANCE DASHBOARD
// ═══════════════════════════════════════════════════════════

function add_performance_dashboard(frm) {
    if (frm.is_new()) return;
    
    $('.performance-dashboard').remove();
    
    const rating = frm.doc.rating || 0;
    const performanceLevel = get_performance_level(rating);
    
    const dashboard = $(`
        <div class="performance-dashboard" style="
            background: ${ATTENDANT_STYLE.card_bg};
            border-radius: 20px;
            padding: 28px;
            margin: 24px 0;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
            border: 1px solid rgba(255, 255, 255, 0.8);
            backdrop-filter: blur(10px);">
            
            <!-- Header with Performance Badge -->
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; padding-bottom: 20px; border-bottom: 2px solid rgba(0,0,0,0.1);">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <span style="font-size: 28px;">${ATTENDANT_ICONS.performance}</span>
                    <h3 style="margin: 0; font-size: 24px; font-weight: 800; color: #1e293b;">Performance Dashboard</h3>
                </div>
                <div style="background: ${performanceLevel.color}; color: white; padding: 8px 20px; border-radius: 20px; font-weight: 700; font-size: 14px; display: flex; align-items: center; gap: 6px;">
                    <span>${performanceLevel.icon}</span>
                    <span>${performanceLevel.text}</span>
                </div>
            </div>
            
            <!-- Main Performance Grid -->
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 24px;">
                
                <!-- Total Sales -->
                <div class="metric-card" style="
                    background: ${ATTENDANT_STYLE.success_gradient};
                    color: white;
                    border-radius: 16px;
                    padding: 20px;
                    transition: all 0.3s ease;
                    cursor: pointer;
                    position: relative;
                    overflow: hidden;">
                    <div style="position: absolute; top: -20px; right: -20px; width: 80px; height: 80px; background: rgba(255,255,255,0.1); border-radius: 50%;"></div>
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px;">
                        <span style="font-size: 20px;">${ATTENDANT_ICONS.sales}</span>
                        <span style="font-size: 12px; opacity: 0.9; font-weight: 600; text-transform: uppercase;">Total Sales</span>
                    </div>
                    <div style="font-size: 28px; font-weight: 900; margin-bottom: 4px; text-shadow: 1px 1px 2px rgba(0,0,0,0.2);">
                        ₦${format_number(frm.doc.total_sales_made || 0)}
                    </div>
                    <div style="font-size: 11px; opacity: 0.8;">
                        Lifetime Revenue
                    </div>
                </div>
                
                <!-- Average Sales -->
                <div class="metric-card" style="
                    background: ${ATTENDANT_STYLE.warning_gradient};
                    color: #1e293b;
                    border-radius: 16px;
                    padding: 20px;
                    transition: all 0.3s ease;
                    cursor: pointer;
                    position: relative;
                    overflow: hidden;">
                    <div style="position: absolute; bottom: -30px; left: -30px; width: 100px; height: 100px; background: rgba(255,255,255,0.2); border-radius: 50%;"></div>
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px;">
                        <span style="font-size: 20px;">${ATTENDANT_ICONS.efficiency}</span>
                        <span style="font-size: 12px; font-weight: 600; text-transform: uppercase;">Avg/Shift</span>
                    </div>
                    <div style="font-size: 24px; font-weight: 800; margin-bottom: 4px;">
                        ₦${format_number(frm.doc.average_sales_per_shift || 0)}
                    </div>
                    <div style="font-size: 11px; font-weight: 500;">
                        Performance Benchmark
                    </div>
                </div>
                
                <!-- Total Shifts -->
                <div class="metric-card" style="
                    background: ${ATTENDANT_STYLE.primary_gradient};
                    color: white;
                    border-radius: 16px;
                    padding: 20px;
                    transition: all 0.3s ease;
                    cursor: pointer;
                    position: relative;
                    overflow: hidden;">
                    <div style="position: absolute; top: 10px; right: 10px; font-size: 24px;">${ATTENDANT_ICONS.shift}</div>
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px;">
                        <span style="font-size: 20px;">${ATTENDANT_ICONS.calendar}</span>
                        <span style="font-size: 12px; opacity: 0.9; font-weight: 600; text-transform: uppercase;">Total Shifts</span>
                    </div>
                    <div style="font-size: 32px; font-weight: 900; margin-bottom: 4px; text-shadow: 1px 1px 2px rgba(0,0,0,0.2);">
                        ${frm.doc.total_shifts_worked || 0}
                    </div>
                    <div style="font-size: 11px; opacity: 0.8;">
                        Shifts Completed
                    </div>
                </div>
                
                <!-- Rating -->
                <div class="metric-card" style="
                    background: linear-gradient(135deg, ${get_rating_color(rating)}30 0%, ${get_rating_color(rating)}10 100%);
                    border: 3px solid ${get_rating_color(rating)};
                    border-radius: 16px;
                    padding: 20px;
                    transition: all 0.3s ease;
                    cursor: pointer;
                    position: relative;
                    overflow: hidden;">
                    <div style="position: absolute; bottom: -40px; right: -40px; width: 120px; height: 120px; background: ${get_rating_color(rating)}10; border-radius: 50%;"></div>
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px;">
                        <span style="font-size: 20px;">${ATTENDANT_ICONS.rating}</span>
                        <span style="font-size: 12px; color: ${get_rating_color(rating)}; font-weight: 600; text-transform: uppercase;">Customer Rating</span>
                    </div>
                    <div style="font-size: 36px; font-weight: 900; color: ${get_rating_color(rating)}; margin-bottom: 4px; display: flex; align-items: center; gap: 8px;">
                        ${generate_star_rating(rating)}
                    </div>
                    <div style="font-size: 11px; color: ${get_rating_color(rating)}; font-weight: 500;">
                        ${rating}/5.0 • ${performanceLevel.text}
                    </div>
                </div>
            </div>
            
            <!-- Performance Insights -->
            <div style="background: rgba(79, 172, 254, 0.05); padding: 20px; border-radius: 12px; border-left: 4px solid #4facfe;">
                <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 8px;">
                    <span style="font-size: 20px;">${ATTENDANT_ICONS.chart}</span>
                    <h4 style="margin: 0; font-size: 16px; font-weight: 700; color: #1e293b;">Performance Insights</h4>
                </div>
                <div style="font-size: 13px; color: #64748b; line-height: 1.5;">
                    ${generate_performance_insight(frm)}
                </div>
            </div>
        </div>
    `);
    
    // Add hover effects
    dashboard.find('.metric-card').on('mouseenter', function() {
        $(this).css({
            'transform': 'translateY(-4px)',
            'box-shadow': '0 12px 28px rgba(0, 0, 0, 0.15)'
        });
    }).on('mouseleave', function() {
        $(this).css({
            'transform': 'translateY(0)',
            'box-shadow': 'none'
        });
    });
    
    $('.form-layout:first').prepend(dashboard);
}

// ═══════════════════════════════════════════════════════════
// 📈 ATTENDANCE METRICS
// ═══════════════════════════════════════════════════════════

function add_attendance_metrics(frm) {
    if (frm.is_new() || (!frm.doc.last_shift_date && !frm.doc.attendance_rate)) return;
    
    $('.attendance-metrics').remove();
    
    const metrics = $(`
        <div class="attendance-metrics" style="
            background: ${ATTENDANT_STYLE.card_bg};
            border-radius: 16px;
            padding: 24px;
            margin: 20px 0;
            box-shadow: 0 6px 24px rgba(0, 0, 0, 0.08);
            border: 1px solid rgba(255, 255, 255, 0.8);">
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;">
                
                ${frm.doc.last_shift_date ? `
                <div style="
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    border-radius: 12px;
                    padding: 18px;
                    position: relative;
                    overflow: hidden;">
                    <div style="position: absolute; top: -20px; right: -20px; width: 80px; height: 80px; background: rgba(255,255,255,0.1); border-radius: 50%;"></div>
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                        <span style="font-size: 18px;">${ATTENDANT_ICONS.clock}</span>
                        <span style="font-size: 12px; opacity: 0.9; font-weight: 600; text-transform: uppercase;">Last Shift</span>
                    </div>
                    <div style="font-size: 18px; font-weight: 700; margin-bottom: 4px;">
                        ${frm.doc.last_shift_date}
                    </div>
                    <div style="font-size: 11px; opacity: 0.8;">
                        Most Recent Activity
                    </div>
                </div>
                ` : ''}
                
                ${frm.doc.attendance_rate ? `
                <div style="
                    background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
                    color: #1e293b;
                    border-radius: 12px;
                    padding: 18px;
                    position: relative;
                    overflow: hidden;">
                    <div style="position: absolute; bottom: -30px; left: -30px; width: 100px; height: 100px; background: rgba(255,255,255,0.2); border-radius: 50%;"></div>
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                        <span style="font-size: 18px;">${ATTENDANT_ICONS.target}</span>
                        <span style="font-size: 12px; font-weight: 600; text-transform: uppercase;">Attendance Rate</span>
                    </div>
                    <div style="font-size: 22px; font-weight: 800; margin-bottom: 4px;">
                        ${frm.doc.attendance_rate}%
                    </div>
                    <div style="font-size: 11px; font-weight: 500;">
                        Reliability Score
                    </div>
                </div>
                ` : ''}
            </div>
        </div>
    `);
    
    $('.performance-dashboard').after(metrics);
}

// ═══════════════════════════════════════════════════════════
// 🔘 CUSTOM BUTTONS
// ═══════════════════════════════════════════════════════════

function setup_attendant_buttons(frm) {
    frm.page.clear_custom_buttons();
    
    if (!frm.is_new()) {
        frm.add_custom_button(__('📊 View Performance Report'), function() {
            view_performance_report(frm);
        });
        
        frm.add_custom_button(__('📅 Shift History'), function() {
            view_shift_history(frm);
        });
        
        if (frm.doc.rating >= 4.5) {
            frm.add_custom_button(__('🏆 Top Performer'), function() {
                mark_top_performer(frm);
            });
        }
    }
}

// ═══════════════════════════════════════════════════════════
// 🛠️ UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════

function get_performance_level(rating) {
    if (rating >= 4.5) return { text: 'ELITE', color: '#f59e0b', icon: '🏆' };
    if (rating >= 4.0) return { text: 'EXCELLENT', color: '#10b981', icon: '⭐' };
    if (rating >= 3.5) return { text: 'GOOD', color: '#3b82f6', icon: '👍' };
    if (rating >= 3.0) return { text: 'SATISFACTORY', color: '#8b5cf6', icon: '💫' };
    return { text: 'NEEDS IMPROVEMENT', color: '#ef4444', icon: '📈' };
}

function get_rating_color(rating) {
    if (rating >= 4.5) return '#f59e0b'; // Gold
    if (rating >= 4.0) return '#10b981'; // Emerald
    if (rating >= 3.0) return '#3b82f6'; // Blue
    if (rating >= 2.0) return '#f97316'; // Orange
    return '#ef4444'; // Red
}

function generate_star_rating(rating) {
    const fullStars = Math.floor(rating);
    const halfStar = rating % 1 >= 0.5;
    const emptyStars = 5 - fullStars - (halfStar ? 1 : 0);
    
    let stars = '';
    for (let i = 0; i < fullStars; i++) stars += '⭐';
    if (halfStar) stars += '✨';
    for (let i = 0; i < emptyStars; i++) stars += '☆';
    
    return stars;
}

function format_number(num) {
    return parseFloat(num || 0).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function generate_performance_insight(frm) {
    const rating = frm.doc.rating || 0;
    const avgSales = frm.doc.average_sales_per_shift || 0;
    
    let insights = [];
    
    if (rating >= 4.5) insights.push("Elite performer with exceptional customer satisfaction");
    else if (rating >= 4.0) insights.push("Excellent customer service ratings");
    else if (rating >= 3.0) insights.push("Good performance with room for growth");
    else insights.push("Focus on improving customer experience");
    
    if (avgSales > 50000) insights.push("High sales efficiency per shift");
    else if (avgSales > 25000) insights.push("Solid sales performance");
    else insights.push("Opportunity to increase sales productivity");
    
    if (frm.doc.total_shifts_worked > 50) insights.push("Experienced and reliable team member");
    else if (frm.doc.total_shifts_worked > 20) insights.push("Building good track record");
    
    return insights.join(' • ');
}

function update_header_display(frm) {
    style_attendant_header(frm);
}

// ═══════════════════════════════════════════════════════════
// 🎯 ACTION HANDLERS
// ═══════════════════════════════════════════════════════════

function view_performance_report(frm) {
    frappe.msgprint({
        title: __('Performance Report'),
        message: __('Detailed performance analytics and insights would be generated here.'),
        indicator: 'blue'
    });
}

function view_shift_history(frm) {
    frappe.set_route('List', 'Apple Shift', { attendant: frm.doc.name });
}

function mark_top_performer(frm) {
    frappe.call({
        method: 'frappe.client.set_value',
        args: {
            doctype: 'Apple Attendant',
            name: frm.doc.name,
            fieldname: 'is_top_performer',
            value: 1
        },
        callback: function(r) {
            frappe.show_alert({
                message: __('🎉 Marked as Top Performer!'),
                indicator: 'green'
            });
            frm.refresh();
        }
    });
}

console.log('✨ Apple Attendant UI Enhanced - Premium Performance Dashboard Loaded!');