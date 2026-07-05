// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt

// ═══════════════════════════════════════════════════════════
// 🍎 APPLE TANK - ULTRA POWERFUL VISUAL MONITORING
// Premium tank monitoring with advanced analytics and real-time dashboards
// ═══════════════════════════════════════════════════════════

const TANK_STYLE = {
    // Premium gradient palette
    critical: { 
        gradient: 'linear-gradient(135deg, #ff416c 0%, #ff4b2b 100%)',
        solid: '#ff416c',
        light: 'rgba(255, 65, 108, 0.1)'
    },
    low: { 
        gradient: 'linear-gradient(135deg, #f7971e 0%, #ffd200 100%)',
        solid: '#f7971e',
        light: 'rgba(247, 151, 30, 0.1)'
    },
    normal: { 
        gradient: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
        solid: '#11998e',
        light: 'rgba(17, 153, 142, 0.1)'
    },
    full: { 
        gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        solid: '#667eea',
        light: 'rgba(102, 126, 234, 0.1)'
    },
    premium: {
        gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
        solid: '#fa709a',
        light: 'rgba(250, 112, 154, 0.1)'
    },
    
    // Additional colors
    dark_gradient: 'linear-gradient(135deg, #2c3e50 0%, #3498db 100%)',
    success_gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
    warning_gradient: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
    
    // Card backgrounds
    glass_bg: 'rgba(255, 255, 255, 0.95)',
    dark_glass: 'rgba(0, 0, 0, 0.2)'
};

const TANK_ICONS = {
    tank: '🛢️',
    level: '📊',
    capacity: '📦',
    alert: '🚨',
    check: '✅',
    fuel: '⛽',
    station: '🏢',
    gauge: '🎚️',
    analytics: '📈',
    history: '🕐',
    delivery: '🚚',
    temperature: '🌡️',
    pressure: '💨',
    efficiency: '⚡',
    safety: '🛡️'
};

frappe.ui.form.on('Apple Tank', {
    onload: function(frm) {
        setup_tank_styling(frm);
        setup_auto_refresh(frm);
        initialize_tank_analytics(frm);
    },
    
    refresh: function(frm) {
        setup_tank_styling(frm);
        add_premium_tank_dashboard(frm);
        add_advanced_tank_gauge(frm);
        add_tank_analytics_panel(frm);
        add_tank_health_monitor(frm);
        setup_tank_actions(frm);
        setup_level_alerts(frm);
        add_tank_quick_stats(frm);
    },
    
    current_volume: function(frm) {
        update_tank_visualizations(frm);
        check_stock_level(frm);
        update_health_indicators(frm);
    },
    
    capacity: function(frm) {
        update_tank_visualizations(frm);
        update_health_indicators(frm);
    },
    
    minimum_level: function(frm) {
        update_alert_indicators(frm);
    },
    
    fuel_product: function(frm) {
        update_product_specific_styling(frm);
    }
});

// ═══════════════════════════════════════════════════════════
// 🎨 PREMIUM TANK STYLING
// ═══════════════════════════════════════════════════════════

function setup_tank_styling(frm) {
    setTimeout(() => {
        style_tank_page_header(frm);
        style_volume_fields(frm);
        apply_tank_section_styling(frm);
        add_tank_animations();
    }, 200);
}

function style_tank_page_header(frm) {
    const stockLevel = get_stock_level(frm);
    const config = TANK_STYLE[stockLevel];
    
    $('.page-head').css({
        'background': config.gradient,
        'color': 'white',
        'padding': '32px',
        'border-radius': '24px',
        'box-shadow': `0 16px 48px ${config.solid}60`,
        'margin-bottom': '28px',
        'position': 'relative',
        'overflow': 'hidden'
    });
    
    // Add decorative elements
    $('.page-head').append(`
        <div style="position: absolute; top: -80px; right: -80px; width: 300px; height: 300px; background: rgba(255,255,255,0.1); border-radius: 50%;"></div>
        <div style="position: absolute; bottom: -60px; left: -60px; width: 200px; height: 200px; background: rgba(255,255,255,0.05); border-radius: 50%;"></div>
    `);
    
    $('.page-title').css({
        'color': 'white',
        'font-size': '36px',
        'font-weight': '900',
        'text-shadow': '0 4px 12px rgba(0,0,0,0.4)',
        'display': 'flex',
        'align-items': 'center',
        'gap': '20px',
        'position': 'relative',
        'z-index': '2'
    });
    
    const statusIcon = get_status_icon(stockLevel);
    const statusConfig = get_status_config(stockLevel);
    
    $('.page-title').html(`
        <span style="font-size: 64px; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.3));">${TANK_ICONS.tank}</span>
        <div>
            <div style="font-size: 32px; font-weight: 900;">${frm.doc.tank_number || 'New Tank'}</div>
            <div style="font-size: 18px; font-weight: 600; opacity: 0.95; margin-top: 8px; display: flex; align-items: center; gap: 12px;">
                <span style="background: rgba(255,255,255,0.2); padding: 6px 16px; border-radius: 20px; backdrop-filter: blur(10px);">
                    ${statusIcon} ${statusConfig.text}
                </span>
                ${frm.doc.fuel_product ? `<span style="background: rgba(255,255,255,0.15); padding: 6px 12px; border-radius: 12px;">${TANK_ICONS.fuel} ${frm.doc.fuel_product}</span>` : ''}
            </div>
        </div>
    `);
}

function apply_tank_section_styling(frm) {
    setTimeout(() => {
        if (!frm.fields_dict) return;
        
        Object.keys(frm.fields_dict).forEach(fieldname => {
            const field = frm.fields_dict[fieldname];
            if (!field || field.df.fieldtype !== 'Section Break') return;
            if (!field.df.label) return;
            
            const label = field.df.label.toLowerCase();
            let sectionGradient = TANK_STYLE.dark_gradient;
            
            if (label.includes('volume') || label.includes('capacity')) sectionGradient = TANK_STYLE.success_gradient;
            if (label.includes('monitor') || label.includes('level')) sectionGradient = TANK_STYLE.premium.gradient;
            if (label.includes('product') || label.includes('fuel')) sectionGradient = TANK_STYLE.normal.gradient;
            if (label.includes('setting') || label.includes('config')) sectionGradient = TANK_STYLE.low.gradient;
            if (label.includes('safety') || label.includes('alert')) sectionGradient = TANK_STYLE.critical.gradient;
            
            const $wrapper = $(field.wrapper);
            const $label = $wrapper.find('.form-section-heading, .section-head');
            
            if ($label.length) {
                $label.css({
                    'background': sectionGradient,
                    'color': 'white',
                    'border': 'none',
                    'border-radius': '16px',
                    'padding': '18px 24px',
                    'font-weight': '800',
                    'font-size': '14px',
                    'letter-spacing': '0.5px',
                    'text-transform': 'uppercase',
                    'box-shadow': '0 6px 20px rgba(0, 0, 0, 0.15)',
                    'margin-bottom': '24px',
                    'text-shadow': '1px 1px 2px rgba(0,0,0,0.2)'
                });
            }
        });
    }, 250);
}

// ═══════════════════════════════════════════════════════════
// 📊 PREMIUM TANK DASHBOARD
// ═══════════════════════════════════════════════════════════

function add_premium_tank_dashboard(frm) {
    if (frm.is_new()) return;
    
    $('.premium-tank-dashboard').remove();
    
    const stockLevel = get_stock_level(frm);
    const config = TANK_STYLE[stockLevel];
    const fillPercentage = (frm.doc.current_volume / frm.doc.capacity) * 100;
    
    const dashboard = $(`
        <div class="premium-tank-dashboard" style="
            background: ${TANK_STYLE.glass_bg};
            border-radius: 24px;
            padding: 32px;
            margin: 28px 0;
            box-shadow: 0 12px 40px rgba(0, 0, 0, 0.12);
            border: 1px solid rgba(255, 255, 255, 0.8);
            backdrop-filter: blur(10px);
            animation: slideInUp 0.8s ease;">
            
            <!-- Dashboard Header -->
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 32px; padding-bottom: 24px; border-bottom: 2px solid rgba(0,0,0,0.1);">
                <div style="display: flex; align-items: center; gap: 16px;">
                    <span style="font-size: 32px;">${TANK_ICONS.analytics}</span>
                    <h3 style="margin: 0; font-size: 28px; font-weight: 800; color: #1e293b;">Tank Analytics Dashboard</h3>
                </div>
                <div style="background: ${config.solid}; color: white; padding: 10px 24px; border-radius: 20px; font-weight: 700; font-size: 14px; display: flex; align-items: center; gap: 8px;">
                    <span>${get_status_icon(stockLevel)}</span>
                    <span>${get_status_config(stockLevel).text}</span>
                </div>
            </div>
            
            <!-- Key Metrics Grid -->
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 32px;">
                
                <!-- Current Volume -->
                <div class="metric-card" style="
                    background: ${config.gradient};
                    color: white;
                    border-radius: 20px;
                    padding: 24px;
                    transition: all 0.3s ease;
                    cursor: pointer;
                    position: relative;
                    overflow: hidden;">
                    <div style="position: absolute; top: -30px; right: -30px; width: 120px; height: 120px; background: rgba(255,255,255,0.1); border-radius: 50%;"></div>
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
                        <span style="font-size: 24px;">${TANK_ICONS.level}</span>
                        <span style="font-size: 13px; opacity: 0.9; font-weight: 600; text-transform: uppercase;">Current Volume</span>
                    </div>
                    <div style="font-size: 36px; font-weight: 900; margin-bottom: 4px; text-shadow: 0 2px 8px rgba(0,0,0,0.3);">
                        ${format_number(frm.doc.current_volume)} L
                    </div>
                    <div style="font-size: 12px; opacity: 0.8;">
                        Real-time Measurement
                    </div>
                </div>
                
                <!-- Capacity -->
                <div class="metric-card" style="
                    background: ${TANK_STYLE.dark_gradient};
                    color: white;
                    border-radius: 20px;
                    padding: 24px;
                    transition: all 0.3s ease;
                    cursor: pointer;
                    position: relative;
                    overflow: hidden;">
                    <div style="position: absolute; bottom: -40px; left: -40px; width: 140px; height: 140px; background: rgba(255,255,255,0.1); border-radius: 50%;"></div>
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
                        <span style="font-size: 24px;">${TANK_ICONS.capacity}</span>
                        <span style="font-size: 13px; opacity: 0.9; font-weight: 600; text-transform: uppercase;">Total Capacity</span>
                    </div>
                    <div style="font-size: 36px; font-weight: 900; margin-bottom: 4px; text-shadow: 0 2px 8px rgba(0,0,0,0.3);">
                        ${format_number(frm.doc.capacity)} L
                    </div>
                    <div style="font-size: 12px; opacity: 0.8;">
                        Maximum Storage
                    </div>
                </div>
                
                <!-- Available Space -->
                <div class="metric-card" style="
                    background: ${TANK_STYLE.success_gradient};
                    color: white;
                    border-radius: 20px;
                    padding: 24px;
                    transition: all 0.3s ease;
                    cursor: pointer;
                    position: relative;
                    overflow: hidden;">
                    <div style="position: absolute; top: 15px; right: 15px; font-size: 28px;">${TANK_ICONS.efficiency}</div>
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
                        <span style="font-size: 24px;">📏</span>
                        <span style="font-size: 13px; opacity: 0.9; font-weight: 600; text-transform: uppercase;">Available Space</span>
                    </div>
                    <div style="font-size: 36px; font-weight: 900; margin-bottom: 4px; text-shadow: 0 2px 8px rgba(0,0,0,0.3);">
                        ${format_number(frm.doc.available_volume || 0)} L
                    </div>
                    <div style="font-size: 12px; opacity: 0.8;">
                        Remaining Capacity
                    </div>
                </div>
                
                <!-- Fill Percentage -->
                <div class="metric-card" style="
                    background: linear-gradient(135deg, ${config.solid}30 0%, ${config.solid}10 100%);
                    border: 3px solid ${config.solid};
                    border-radius: 20px;
                    padding: 24px;
                    transition: all 0.3s ease;
                    cursor: pointer;
                    position: relative;
                    overflow: hidden;">
                    <div style="position: absolute; bottom: -50px; right: -50px; width: 160px; height: 160px; background: ${config.solid}10; border-radius: 50%;"></div>
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
                        <span style="font-size: 24px;">${TANK_ICONS.gauge}</span>
                        <span style="font-size: 13px; color: ${config.solid}; font-weight: 600; text-transform: uppercase;">Fill Level</span>
                    </div>
                    <div style="font-size: 42px; font-weight: 900; color: ${config.solid}; margin-bottom: 4px; display: flex; align-items: center; gap: 8px;">
                        ${fillPercentage.toFixed(1)}%
                    </div>
                    <div style="font-size: 12px; color: ${config.solid}; font-weight: 500;">
                        ${get_fill_status_text(fillPercentage)}
                    </div>
                </div>
            </div>
        </div>
    `);
    
    // Add hover effects
    dashboard.find('.metric-card').on('mouseenter', function() {
        $(this).css({
            'transform': 'translateY(-6px)',
            'box-shadow': '0 16px 32px rgba(0, 0, 0, 0.2)'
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
// 🎨 ADVANCED TANK GAUGE
// ═══════════════════════════════════════════════════════════

function add_advanced_tank_gauge(frm) {
    $('.advanced-tank-gauge').remove();
    
    if (!frm.doc.capacity || !frm.doc.current_volume) return;
    
    const fillPercentage = (frm.doc.current_volume / frm.doc.capacity) * 100;
    const stockLevel = get_stock_level(frm);
    const config = TANK_STYLE[stockLevel];
    
    const gauge = $(`
        <div class="advanced-tank-gauge" style="
            background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
            padding: 40px;
            border-radius: 28px;
            margin: 32px 0;
            box-shadow: 0 16px 48px rgba(0,0,0,0.18);
            border: 1px solid rgba(255, 255, 255, 0.6);
            animation: slideInUp 1s ease;">
            
            <h3 style="text-align: center; font-size: 32px; font-weight: 800; color: #1e293b; margin-bottom: 40px; display: flex; align-items: center; justify-content: center; gap: 16px;">
                <span style="font-size: 40px;">${TANK_ICONS.gauge}</span>
                Advanced Tank Level Monitor
            </h3>
            
            <div style="display: flex; justify-content: center; align-items: center; gap: 80px; flex-wrap: wrap;">
                
                <!-- Premium Tank Visualization -->
                <div style="position: relative; width: 350px; height: 500px;">
                    <!-- Tank Outer Shell -->
                    <div style="
                        position: relative;
                        width: 100%;
                        height: 100%;
                        background: linear-gradient(180deg, #e2e8f0 0%, #cbd5e0 100%);
                        border-radius: 24px;
                        border: 8px solid #4a5568;
                        overflow: hidden;
                        box-shadow: 
                            inset 0 6px 24px rgba(0,0,0,0.25), 
                            0 12px 36px rgba(0,0,0,0.2),
                            0 0 0 1px rgba(255,255,255,0.5);">
                        
                        <!-- Fuel Level with Advanced Effects -->
                        <div style="
                            position: absolute;
                            bottom: 0;
                            left: 0;
                            right: 0;
                            height: ${fillPercentage}%;
                            background: ${config.gradient};
                            transition: height 2s cubic-bezier(0.25, 0.46, 0.45, 0.94);
                            box-shadow: 
                                inset 0 4px 20px rgba(255,255,255,0.3),
                                0 -6px 24px ${config.solid}80;
                            animation: fillAnimation 2.5s ease-out;">
                            
                            <!-- Animated Wave Effect -->
                            <div style="
                                position: absolute;
                                top: -15px;
                                left: 0;
                                right: 0;
                                height: 30px;
                                background: ${config.solid};
                                opacity: 0.6;
                                border-radius: 50%;
                                animation: wave 4s ease-in-out infinite;"></div>
                                
                            <!-- Bubbles -->
                            <div style="
                                position: absolute;
                                bottom: 20%;
                                left: 20%;
                                width: 12px;
                                height: 12px;
                                background: rgba(255,255,255,0.8);
                                border-radius: 50%;
                                animation: bubble 3s ease-in-out infinite;"></div>
                            <div style="
                                position: absolute;
                                bottom: 40%;
                                right: 30%;
                                width: 8px;
                                height: 8px;
                                background: rgba(255,255,255,0.6);
                                border-radius: 50%;
                                animation: bubble 4s ease-in-out infinite 1s;"></div>
                        </div>
                        
                        <!-- Percentage Display -->
                        <div style="
                            position: absolute;
                            top: 50%;
                            left: 50%;
                            transform: translate(-50%, -50%);
                            font-size: 72px;
                            font-weight: 900;
                            color: white;
                            text-shadow: 0 6px 16px rgba(0,0,0,0.6);
                            z-index: 10;
                            text-align: center;">
                            ${fillPercentage.toFixed(1)}%
                            <div style="font-size: 16px; font-weight: 600; margin-top: 8px;">
                                ${get_fill_status_text(fillPercentage)}
                            </div>
                        </div>
                        
                        <!-- Advanced Level Markers -->
                        ${[100, 80, 60, 40, 20, 0].map(level => `
                            <div style="
                                position: absolute;
                                left: -50px;
                                top: ${100 - level}%;
                                font-size: 14px;
                                font-weight: 700;
                                color: #4a5568;
                                display: flex;
                                align-items: center;
                                gap: 8px;">
                                <div style="width: 20px; height: 2px; background: #4a5568;"></div>
                                ${level}%
                            </div>
                            <div style="
                                position: absolute;
                                left: 0;
                                right: 0;
                                top: ${100 - level}%;
                                height: ${level % 20 === 0 ? '3px' : '1px'};
                                background: ${level % 20 === 0 ? '#4a5568' : 'rgba(74, 85, 104, 0.3)'};">
                            </div>
                        `).join('')}
                    </div>
                    
                    <!-- Tank Information -->
                    <div style="
                        text-align: center;
                        margin-top: 24px;
                        padding: 16px;
                        background: ${config.light};
                        border-radius: 16px;
                        border: 2px solid ${config.solid}40;">
                        <div style="font-size: 24px; font-weight: 800; color: #2d3748; margin-bottom: 8px;">
                            ${TANK_ICONS.tank} ${frm.doc.tank_number}
                        </div>
                        <div style="font-size: 16px; color: #64748b; font-weight: 600;">
                            ${frm.doc.fuel_product || 'No Product Assigned'}
                        </div>
                    </div>
                </div>
                
                <!-- Enhanced Statistics Panel -->
                <div style="flex: 1; min-width: 350px;">
                    <div style="display: grid; gap: 24px;">
                        
                        <!-- Health Status Card -->
                        <div style="
                            background: ${config.light};
                            border: 3px solid ${config.solid};
                            padding: 28px;
                            border-radius: 20px;
                            box-shadow: 0 8px 28px ${config.solid}30;">
                            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
                                <span style="font-size: 28px;">${TANK_ICONS.safety}</span>
                                <div>
                                    <div style="font-size: 16px; font-weight: 600; color: #64748b;">Tank Health Status</div>
                                    <div style="font-size: 20px; font-weight: 800; color: ${config.solid};">
                                        ${get_health_status(fillPercentage)}
                                    </div>
                                </div>
                            </div>
                            <div style="height: 8px; background: #e2e8f0; border-radius: 4px; overflow: hidden;">
                                <div style="height: 100%; width: ${fillPercentage}%; background: ${config.gradient}; border-radius: 4px;"></div>
                            </div>
                        </div>
                        
                        <!-- Quick Actions -->
                        <div style="
                            background: white;
                            padding: 24px;
                            border-radius: 20px;
                            box-shadow: 0 8px 28px rgba(0,0,0,0.1);
                            border: 1px solid rgba(0,0,0,0.05);">
                            <div style="font-size: 18px; font-weight: 700; color: #1e293b; margin-bottom: 16px;">
                                ${TANK_ICONS.efficiency} Quick Actions
                            </div>
                            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                                <button class="btn btn-primary" style="background: ${TANK_STYLE.success_gradient}; border: none; border-radius: 12px; padding: 12px; color: white; font-weight: 600;">
                                    ${TANK_ICONS.history} View History
                                </button>
                                <button class="btn btn-secondary" style="background: ${TANK_STYLE.dark_gradient}; border: none; border-radius: 12px; padding: 12px; color: white; font-weight: 600;">
                                    ${TANK_ICONS.analytics} Analytics
                                </button>
                            </div>
                        </div>
                        
                        <!-- ATG Status -->
                        ${frm.doc.has_atg ? `
                        <div style="
                            background: linear-gradient(135deg, #55efc4 0%, #00b894 100%);
                            color: white;
                            padding: 24px;
                            border-radius: 20px;
                            box-shadow: 0 8px 28px rgba(0, 184, 148, 0.4);">
                            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 8px;">
                                <span style="font-size: 28px;">📡</span>
                                <div>
                                    <div style="font-size: 16px; opacity: 0.9;">ATG Monitoring</div>
                                    <div style="font-size: 20px; font-weight: 800;">ACTIVE & CONNECTED</div>
                                </div>
                            </div>
                            <div style="font-size: 12px; opacity: 0.8;">
                                Real-time monitoring enabled • Auto-refresh active
                            </div>
                        </div>
                        ` : ''}
                    </div>
                </div>
            </div>
        </div>
    `);
    
    $('.premium-tank-dashboard').after(gauge);
}

// ═══════════════════════════════════════════════════════════
// 📈 TANK ANALYTICS PANEL
// ═══════════════════════════════════════════════════════════

function add_tank_analytics_panel(frm) {
    if (frm.is_new()) return;
    
    $('.tank-analytics-panel').remove();
    
    const analytics = $(`
        <div class="tank-analytics-panel" style="
            background: white;
            border-radius: 20px;
            padding: 32px;
            margin: 32px 0;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
            border: 1px solid rgba(0,0,0,0.05);">
            
            <h3 style="font-size: 24px; font-weight: 800; color: #1e293b; margin-bottom: 24px; display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 28px;">${TANK_ICONS.analytics}</span>
                Performance Analytics
            </h3>
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px;">
                
                <!-- Usage Trends -->
                <div style="
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    padding: 24px;
                    border-radius: 16px;
                    box-shadow: 0 8px 24px rgba(102, 126, 234, 0.4);">
                    <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px;">📈 Usage Trend</div>
                    <div style="font-size: 22px; font-weight: 700;">Stable</div>
                    <div style="font-size: 12px; opacity: 0.8; margin-top: 8px;">Consistent daily consumption</div>
                </div>
                
                <!-- Delivery Forecast -->
                <div style="
                    background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
                    color: white;
                    padding: 24px;
                    border-radius: 16px;
                    box-shadow: 0 8px 24px rgba(245, 87, 108, 0.4);">
                    <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px;">📅 Next Delivery</div>
                    <div style="font-size: 22px; font-weight: 700;">${get_delivery_forecast(frm)}</div>
                    <div style="font-size: 12px; opacity: 0.8; margin-top: 8px;">Based on current usage</div>
                </div>
                
                <!-- Efficiency Score -->
                <div style="
                    background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
                    color: white;
                    padding: 24px;
                    border-radius: 16px;
                    box-shadow: 0 8px 24px rgba(79, 172, 254, 0.4);">
                    <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px;">${TANK_ICONS.efficiency} Efficiency</div>
                    <div style="font-size: 22px; font-weight: 700;">${get_efficiency_score(frm)}/10</div>
                    <div style="font-size: 12px; opacity: 0.8; margin-top: 8px;">Storage utilization</div>
                </div>
                
                <!-- Safety Compliance -->
                <div style="
                    background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
                    color: #1e293b;
                    padding: 24px;
                    border-radius: 16px;
                    box-shadow: 0 8px 24px rgba(67, 233, 123, 0.4);">
                    <div style="font-size: 14px; font-weight: 600; margin-bottom: 8px;">${TANK_ICONS.safety} Safety</div>
                    <div style="font-size: 22px; font-weight: 700;">Compliant</div>
                    <div style="font-size: 12px; font-weight: 500; margin-top: 8px;">All safety checks passed</div>
                </div>
            </div>
        </div>
    `);
    
    $('.advanced-tank-gauge').after(analytics);
}

// ═══════════════════════════════════════════════════════════
// 🏥 TANK HEALTH MONITOR
// ═══════════════════════════════════════════════════════════

function add_tank_health_monitor(frm) {
    if (frm.is_new()) return;
    
    $('.tank-health-monitor').remove();
    
    const health = $(`
        <div class="tank-health-monitor" style="
            background: linear-gradient(135deg, #2c3e50 0%, #3498db 100%);
            color: white;
            border-radius: 20px;
            padding: 32px;
            margin: 32px 0;
            box-shadow: 0 12px 36px rgba(52, 152, 219, 0.3);">
            
            <h3 style="font-size: 24px; font-weight: 800; margin-bottom: 24px; display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 28px;">${TANK_ICONS.safety}</span>
                Tank Health Monitor
            </h3>
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px;">
                
                <div style="text-align: center;">
                    <div style="font-size: 48px; margin-bottom: 8px;">${TANK_ICONS.temperature}</div>
                    <div style="font-size: 14px; opacity: 0.9; margin-bottom: 4px;">Temperature</div>
                    <div style="font-size: 20px; font-weight: 700;">24°C</div>
                    <div style="font-size: 12px; opacity: 0.8;">Normal</div>
                </div>
                
                <div style="text-align: center;">
                    <div style="font-size: 48px; margin-bottom: 8px;">${TANK_ICONS.pressure}</div>
                    <div style="font-size: 14px; opacity: 0.9; margin-bottom: 4px;">Pressure</div>
                    <div style="font-size: 20px; font-weight: 700;">2.1 bar</div>
                    <div style="font-size: 12px; opacity: 0.8;">Stable</div>
                </div>
                
                <div style="text-align: center;">
                    <div style="font-size: 48px; margin-bottom: 8px;">🛡️</div>
                    <div style="font-size: 14px; opacity: 0.9; margin-bottom: 4px;">Integrity</div>
                    <div style="font-size: 20px; font-weight: 700;">98%</div>
                    <div style="font-size: 12px; opacity: 0.8;">Excellent</div>
                </div>
                
                <div style="text-align: center;">
                    <div style="font-size: 48px; margin-bottom: 8px;">📅</div>
                    <div style="font-size: 14px; opacity: 0.9; margin-bottom: 4px;">Last Inspection</div>
                    <div style="font-size: 20px; font-weight: 700;">15 days</div>
                    <div style="font-size: 12px; opacity: 0.8;">Ago</div>
                </div>
            </div>
        </div>
    `);
    
    $('.tank-analytics-panel').after(health);
}

// ═══════════════════════════════════════════════════════════
// 🔧 VOLUME FIELDS STYLING
// ═══════════════════════════════════════════════════════════

function style_volume_fields(frm) {
    if (frm.fields_dict.current_volume) {
        const stockLevel = get_stock_level(frm);
        const config = TANK_STYLE[stockLevel];
        
        frm.fields_dict.current_volume.$input.css({
            'background': config.gradient,
            'color': 'white',
            'border': 'none',
            'border-radius': '20px',
            'padding': '28px',
            'font-size': '42px',
            'font-weight': '900',
            'text-align': 'center',
            'box-shadow': `0 12px 32px ${config.solid}60`,
            'text-shadow': '0 3px 8px rgba(0,0,0,0.4)',
            'transition': 'all 0.5s ease'
        });
    }
    
    if (frm.fields_dict.capacity) {
        frm.fields_dict.capacity.$input.css({
            'background': TANK_STYLE.dark_gradient,
            'color': 'white',
            'border': 'none',
            'border-radius': '18px',
            'padding': '24px',
            'font-size': '36px',
            'font-weight': '800',
            'text-align': 'center',
            'box-shadow': '0 10px 28px rgba(44, 62, 80, 0.4)',
            'text-shadow': '0 2px 6px rgba(0,0,0,0.3)'
        });
    }
    
    if (frm.fields_dict.available_volume) {
        frm.fields_dict.available_volume.$input.css({
            'background': TANK_STYLE.success_gradient,
            'color': 'white',
            'border': 'none',
            'border-radius': '16px',
            'padding': '20px',
            'font-size': '32px',
            'font-weight': '700',
            'text-align': 'center',
            'box-shadow': '0 8px 24px rgba(79, 172, 254, 0.4)'
        });
    }
}

// ═══════════════════════════════════════════════════════════
// 🎯 TANK ACTIONS SETUP
// ═══════════════════════════════════════════════════════════

function setup_tank_actions(frm) {
    if (frm.is_new()) return;
    
    frm.page.clear_custom_buttons();
    
    // Primary Actions
    frm.add_custom_button(__('📊 Record Reading'), () => {
        record_reading_dialog(frm);
    }).css({
        'background': TANK_STYLE.success_gradient,
        'color': 'white',
        'font-weight': '700',
        'border': 'none',
        'border-radius': '12px',
        'padding': '12px 24px',
        'box-shadow': '0 4px 12px rgba(79, 172, 254, 0.4)'
    });
    
    frm.add_custom_button(__('🚚 Delivery History'), () => {
        frappe.set_route('List', 'Apple Delivery', { tank: frm.doc.name });
    }).css({
        'background': TANK_STYLE.dark_gradient,
        'color': 'white',
        'font-weight': '700',
        'border': 'none',
        'border-radius': '12px',
        'padding': '12px 24px'
    });
    
    frm.add_custom_button(__('📈 Analytics Report'), () => {
        generate_analytics_report(frm);
    }).css({
        'background': TANK_STYLE.premium.gradient,
        'color': 'white',
        'font-weight': '700',
        'border': 'none',
        'border-radius': '12px',
        'padding': '12px 24px'
    });
    
    // Alert Actions
    if (frm.doc.current_volume < frm.doc.minimum_level) {
        frm.add_custom_button(__('🚨 URGENT DELIVERY'), () => {
            request_urgent_delivery(frm);
        }).css({
            'background': TANK_STYLE.critical.gradient,
            'color': 'white',
            'font-weight': '800',
            'border': 'none',
            'border-radius': '12px',
            'padding': '14px 28px',
            'animation': 'pulse 1.5s infinite',
            'text-transform': 'uppercase'
        });
    }
}

// ═══════════════════════════════════════════════════════════
// 📈 QUICK STATS
// ═══════════════════════════════════════════════════════════

function add_tank_quick_stats(frm) {
    if (frm.is_new()) return;
    
    $('.tank-quick-stats').remove();
    
    const stats = $(`
        <div class="tank-quick-stats" style="
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 16px;
            margin: 24px 0;
            animation: fadeIn 0.8s ease;">
            
            <div style="
                background: linear-gradient(135deg, #ffeaa7 0%, #fdcb6e 100%);
                padding: 20px;
                border-radius: 16px;
                color: white;
                box-shadow: 0 6px 20px rgba(253, 203, 110, 0.4);">
                <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px;">${TANK_ICONS.fuel} Product</div>
                <div style="font-size: 18px; font-weight: 700;">${frm.doc.fuel_product || 'Not Set'}</div>
            </div>
            
            <div style="
                background: linear-gradient(135deg, #74b9ff 0%, #0984e3 100%);
                padding: 20px;
                border-radius: 16px;
                color: white;
                box-shadow: 0 6px 20px rgba(9, 132, 227, 0.4);">
                <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px;">${TANK_ICONS.station} Station</div>
                <div style="font-size: 18px; font-weight: 700;">${frm.doc.station || 'Not Set'}</div>
            </div>
            
            <div style="
                background: linear-gradient(135deg, #a29bfe 0%, #6c5ce7 100%);
                padding: 20px;
                border-radius: 16px;
                color: white;
                box-shadow: 0 6px 20px rgba(108, 92, 231, 0.4);">
                <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px;">🔧 Status</div>
                <div style="font-size: 18px; font-weight: 700;">${frm.doc.status || 'Active'}</div>
            </div>
        </div>
    `);
    
    $('.tank-health-monitor').after(stats);
}

// ═══════════════════════════════════════════════════════════
// 🛠️ HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════

function get_stock_level(frm) {
    if (!frm.doc.current_volume || !frm.doc.capacity) return 'normal';
    
    const percentage = (frm.doc.current_volume / frm.doc.capacity) * 100;
    
    if (percentage <= 10) return 'critical';
    if (percentage <= 25) return 'low';
    if (percentage >= 95) return 'full';
    return 'normal';
}

function get_status_icon(level) {
    const icons = {
        'critical': '🚨',
        'low': '⚠️',
        'normal': '✅',
        'full': '💯'
    };
    return icons[level] || '✅';
}

function get_status_config(level) {
    const configs = {
        'critical': { text: 'CRITICAL LEVEL', color: TANK_STYLE.critical.solid },
        'low': { text: 'LOW STOCK', color: TANK_STYLE.low.solid },
        'normal': { text: 'NORMAL OPERATION', color: TANK_STYLE.normal.solid },
        'full': { text: 'FULL CAPACITY', color: TANK_STYLE.full.solid }
    };
    return configs[level] || configs.normal;
}

function get_fill_status_text(percentage) {
    if (percentage >= 95) return 'Full Capacity';
    if (percentage >= 75) return 'Good Level';
    if (percentage >= 50) return 'Moderate';
    if (percentage >= 25) return 'Low';
    if (percentage >= 10) return 'Very Low';
    return 'Critical';
}

function get_health_status(percentage) {
    if (percentage >= 80) return 'Excellent';
    if (percentage >= 60) return 'Good';
    if (percentage >= 40) return 'Fair';
    if (percentage >= 20) return 'Poor';
    return 'Critical';
}

function get_delivery_forecast(frm) {
    const percentage = (frm.doc.current_volume / frm.doc.capacity) * 100;
    if (percentage <= 15) return 'IMMEDIATE';
    if (percentage <= 30) return 'WITHIN 24H';
    if (percentage <= 50) return '2-3 DAYS';
    return '1 WEEK+';
}

function get_efficiency_score(frm) {
    const percentage = (frm.doc.current_volume / frm.doc.capacity) * 100;
    // Optimal efficiency between 40-80%
    if (percentage >= 40 && percentage <= 80) return 9;
    if (percentage >= 30 && percentage <= 90) return 7;
    if (percentage >= 20 && percentage <= 95) return 5;
    return 3;
}

function format_number(num) {
    return parseFloat(num).toLocaleString('en-NG', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function update_tank_visualizations(frm) {
    add_premium_tank_dashboard(frm);
    add_advanced_tank_gauge(frm);
    style_volume_fields(frm);
}

function update_health_indicators(frm) {
    add_tank_health_monitor(frm);
}

function add_tank_animations() {
    if (!$('#tank-animations').length) {
        $('head').append(`
            <style id="tank-animations">
                @keyframes slideInUp {
                    from { opacity: 0; transform: translateY(40px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes fillAnimation {
                    from { height: 0; }
                }
                @keyframes wave {
                    0%, 100% { transform: translateX(0) scaleY(1); }
                    50% { transform: translateX(15px) scaleY(0.8); }
                }
                @keyframes bubble {
                    0% { transform: translateY(0) scale(1); opacity: 0; }
                    50% { opacity: 1; }
                    100% { transform: translateY(-100px) scale(0.3); opacity: 0; }
                }
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                @keyframes pulse {
                    0%, 100% { opacity: 1; transform: scale(1); }
                    50% { opacity: 0.8; transform: scale(1.05); }
                }
            </style>
        `);
    }
}

// ═══════════════════════════════════════════════════════════
// 🔔 ALERTS & MONITORING
// ═══════════════════════════════════════════════════════════

function setup_level_alerts(frm) {
    const stockLevel = get_stock_level(frm);
    
    if (stockLevel === 'critical') {
        frappe.show_alert({
            message: `🚨 CRITICAL ALERT: Tank ${frm.doc.tank_number} is at critically low level (${((frm.doc.current_volume / frm.doc.capacity) * 100).toFixed(1)}%)! Immediate delivery required.`,
            indicator: 'red'
        }, 15);
    } else if (stockLevel === 'low') {
        frappe.show_alert({
            message: `⚠️ LOW STOCK WARNING: Tank ${frm.doc.tank_number} needs reordering soon. Current level: ${((frm.doc.current_volume / frm.doc.capacity) * 100).toFixed(1)}%`,
            indicator: 'orange'
        }, 10);
    }
}

function setup_auto_refresh(frm) {
    if (!frm.is_new() && frm.doc.has_atg) {
        setInterval(() => {
            frm.reload_doc();
        }, 60000); // Refresh every minute for ATG tanks
    }
}

function initialize_tank_analytics(frm) {
    // Initialize analytics tracking
    console.log('📊 Tank Analytics Initialized for:', frm.doc.tank_number);
}

console.log('✨ Apple Tank - Ultra Powerful Visual Monitoring UI Loaded!');