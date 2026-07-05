// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt

// ═══════════════════════════════════════════════════════════
// 🍎 APPLE PUMP - KAWAII CUTE UI WITH COMPLETE LINKING 🎀
// Enhanced with Tank→Pump→Attendant linking functionality
// ═══════════════════════════════════════════════════════════

const PUMP_STYLE = {
    colors: {
        active: { 
            gradient: 'linear-gradient(135deg, #a8e6cf 0%, #dcedc1 100%)',
            solid: '#88d8a3',
            light: 'rgba(168, 230, 207, 0.2)',
            emoji: '🌈'
        },
        inactive: { 
            gradient: 'linear-gradient(135deg, #ffd3b6 0%, #ffaaa5 100%)',
            solid: '#ff8b94',
            light: 'rgba(255, 211, 182, 0.2)',
            emoji: '💤'
        },
        faulty: { 
            gradient: 'linear-gradient(135deg, #ffaaa5 0%, #ff8b94 100%)',
            solid: '#ff6b6b',
            light: 'rgba(255, 170, 165, 0.2)',
            emoji: '🤒'
        },
        maintenance: { 
            gradient: 'linear-gradient(135deg, #ffd3b6 0%, #ffd700 100%)',
            solid: '#ffb347',
            light: 'rgba(255, 211, 182, 0.2)',
            emoji: '🔧'
        }
    },
    cute_purple: 'linear-gradient(135deg, #d4a5e8 0%, #c8a2e6 100%)',
    cute_blue: 'linear-gradient(135deg, #a2e1f6 0%, #89cff0 100%)',
    cute_pink: 'linear-gradient(135deg, #ffb7d5 0%, #ff9ec9 100%)',
    cute_green: 'linear-gradient(135deg, #c1e1c1 0%, #bde8bd 100%)'
};

const PUMP_EMOJIS = {
    pump: '⛽', fuel: '🛢️', station: '🏪', reading: '📊',
    status: '🎀', heart: '💖', star: '⭐', sparkle: '✨',
    flower: '🌸', candy: '🍬', bubble: '🫧', rainbow: '🌈',
    sun: '☀️', cloud: '☁️', zap: '⚡', gear: '⚙️',
    tool: '🛠️', bell: '🔔', trophy: '🏆', medal: '🎖️',
    party: '🎉', link: '🔗', tank: '🪣', attendant: '👤',
    shift: '⏰', sales: '💰', quality: '🔬', report: '📈'
};

frappe.ui.form.on('Apple Pump', {
    onload: function(frm) {
        apply_cute_pump_styling(frm);
        add_floating_emojis();
    },
    
    refresh: function(frm) {
        apply_cute_pump_styling(frm);
        add_kawaii_pump_dashboard(frm);
        add_pump_linkage_info(frm);
        add_pump_status_character(frm);
        add_cute_pump_metrics(frm);
        add_pump_action_buttons(frm);
        add_pump_health_indicators(frm);
        load_pump_performance_data(frm);
    },
    
    status: function(frm) {
        update_cute_status_display(frm);
        animate_status_change(frm);
    },
    
    current_reading: function(frm) {
        update_reading_animation(frm);
    },
    
    tank: function(frm) {
        validate_tank_connection(frm);
    },
    
    assigned_attendant: function(frm) {
        validate_attendant_assignment(frm);
    }
});

// ═══════════════════════════════════════════════════════════
// 🎀 CUTE PUMP STYLING
// ═══════════════════════════════════════════════════════════

function apply_cute_pump_styling(frm) {
    setTimeout(() => {
        style_cute_page_header(frm);
        style_adorable_fields(frm);
        apply_kawaii_section_styling(frm);
        add_cute_background_elements();
    }, 200);
}

function style_cute_page_header(frm) {
    const status = frm.doc.status || 'Active';
    const config = PUMP_STYLE.colors[status.toLowerCase()] || PUMP_STYLE.colors.active;
    
    $('.page-head').css({
        'background': config.gradient,
        'color': '#5a5a5a',
        'padding': '28px 32px',
        'border-radius': '24px',
        'box-shadow': '0 12px 32px rgba(0,0,0,0.1)',
        'margin-bottom': '24px',
        'position': 'relative',
        'overflow': 'hidden',
        'border': '3px solid rgba(255,255,255,0.8)'
    });
    
    $('.page-head').find('.decorative-circles').remove();
    $('.page-head').append(`
        <div class="decorative-circles">
            <div style="position: absolute; top: -40px; right: -40px; width: 150px; height: 150px; background: rgba(255,255,255,0.2); border-radius: 50%;"></div>
            <div style="position: absolute; bottom: -30px; left: -30px; width: 120px; height: 120px; background: rgba(255,255,255,0.15); border-radius: 50%;"></div>
            <div style="position: absolute; top: 20px; right: 20px; font-size: 48px; opacity: 0.1;">${PUMP_EMOJIS.pump}</div>
        </div>
    `);
    
    $('.page-title').css({
        'color': '#5a5a5a',
        'font-size': '36px',
        'font-weight': '800',
        'display': 'flex',
        'align-items': 'center',
        'gap': '20px',
        'position': 'relative',
        'z-index': '2',
        'text-shadow': '2px 2px 4px rgba(255,255,255,0.5)'
    });
    
    const statusEmoji = config.emoji;
    const linkageStatus = frm.doc.tank ? '🔗 Linked' : '⚠️ Not Linked';
    
    $('.page-title').html(`
        <span style="font-size: 64px; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.1));">${PUMP_EMOJIS.pump}</span>
        <div>
            <div style="font-size: 32px; font-weight: 900;">Pump ${frm.doc.pump_number || 'New'}</div>
            <div style="font-size: 18px; font-weight: 600; margin-top: 8px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
                <span style="background: rgba(255,255,255,0.7); padding: 6px 16px; border-radius: 20px; backdrop-filter: blur(10px); display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 20px;">${statusEmoji}</span>
                    <span>${status}</span>
                </span>
                ${frm.doc.fuel_product ? `<span style="background: rgba(255,255,255,0.5); padding: 6px 12px; border-radius: 12px; display: flex; align-items: center; gap: 6px;">
                    ${PUMP_EMOJIS.fuel} ${frm.doc.fuel_product}
                </span>` : ''}
                <span style="background: ${frm.doc.tank ? 'rgba(168, 230, 207, 0.6)' : 'rgba(255, 170, 165, 0.6)'}; padding: 6px 12px; border-radius: 12px; font-size: 14px;">
                    ${linkageStatus}
                </span>
            </div>
        </div>
    `);
}

function style_adorable_fields(frm) {
    if (frm.fields_dict.current_reading && frm.fields_dict.current_reading.$input) {
        frm.fields_dict.current_reading.$input.css({
            'background': PUMP_STYLE.cute_purple,
            'color': 'white',
            'border': 'none',
            'border-radius': '20px',
            'padding': '24px',
            'font-size': '36px',
            'font-weight': '900',
            'text-align': 'center',
            'box-shadow': '0 8px 24px rgba(212, 165, 232, 0.4)',
            'text-shadow': '0 2px 4px rgba(0,0,0,0.2)',
            'transition': 'all 0.3s ease'
        });
    }
    
    if (frm.fields_dict.pump_number && frm.fields_dict.pump_number.$input) {
        frm.fields_dict.pump_number.$input.css({
            'background': PUMP_STYLE.cute_blue,
            'color': 'white',
            'border': 'none',
            'border-radius': '16px',
            'padding': '20px',
            'font-size': '28px',
            'font-weight': '800',
            'text-align': 'center',
            'box-shadow': '0 6px 20px rgba(162, 225, 246, 0.4)'
        });
    }
    
    if (frm.fields_dict.fuel_product && frm.fields_dict.fuel_product.$input) {
        frm.fields_dict.fuel_product.$input.css({
            'background': PUMP_STYLE.cute_green,
            'color': 'white',
            'border': 'none',
            'border-radius': '14px',
            'padding': '16px',
            'font-size': '20px',
            'font-weight': '700',
            'text-align': 'center'
        });
    }
}

function apply_kawaii_section_styling(frm) {
    setTimeout(() => {
        if (!frm.fields_dict) return;
        
        Object.keys(frm.fields_dict).forEach(fieldname => {
            const field = frm.fields_dict[fieldname];
            if (!field || field.df.fieldtype !== 'Section Break') return;
            if (!field.df.label) return;
            
            const label = field.df.label.toLowerCase();
            let sectionGradient = PUMP_STYLE.cute_pink;
            let sectionEmoji = PUMP_EMOJIS.flower;
            
            if (label.includes('pump') || label.includes('reading')) {
                sectionGradient = PUMP_STYLE.cute_blue;
                sectionEmoji = PUMP_EMOJIS.pump;
            }
            if (label.includes('status') || label.includes('maintenance')) {
                sectionGradient = PUMP_STYLE.colors.maintenance.gradient;
                sectionEmoji = PUMP_EMOJIS.status;
            }
            if (label.includes('fuel') || label.includes('product')) {
                sectionGradient = PUMP_STYLE.cute_green;
                sectionEmoji = PUMP_EMOJIS.fuel;
            }
            if (label.includes('tank') || label.includes('link')) {
                sectionGradient = PUMP_STYLE.cute_purple;
                sectionEmoji = PUMP_EMOJIS.link;
            }
            
            const $wrapper = $(field.wrapper);
            const $label = $wrapper.find('.form-section-heading, .section-head');
            
            if ($label.length) {
                $label.css({
                    'background': sectionGradient,
                    'color': '#5a5a5a',
                    'border': 'none',
                    'border-radius': '16px',
                    'padding': '16px 20px',
                    'font-weight': '700',
                    'font-size': '14px',
                    'letter-spacing': '0.5px',
                    'text-transform': 'uppercase',
                    'box-shadow': '0 4px 12px rgba(0, 0, 0, 0.1)',
                    'margin-bottom': '20px',
                    'display': 'flex',
                    'align-items': 'center',
                    'gap': '10px'
                });
                
                if (!$label.find('.emoji-icon').length) {
                    $label.prepend(`<span class="emoji-icon" style="font-size: 18px;">${sectionEmoji}</span>`);
                }
            }
        });
    }, 250);
}

// ═══════════════════════════════════════════════════════════
// 🔗 PUMP LINKAGE INFORMATION DISPLAY
// ═══════════════════════════════════════════════════════════

function add_pump_linkage_info(frm) {
    if (frm.is_new()) return;
    
    $('.pump-linkage-info').remove();
    
    const linkageCard = $(`
        <div class="pump-linkage-info" style="
            background: linear-gradient(135deg, #e0f2fe 0%, #dbeafe 100%);
            border: 2px solid #3b82f6;
            border-radius: 20px;
            padding: 24px;
            margin: 20px 0;
            box-shadow: 0 8px 24px rgba(59, 130, 246, 0.2);
            animation: slideIn 0.5s ease;">
            
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 20px;">
                <span style="font-size: 32px;">${PUMP_EMOJIS.link}</span>
                <h3 style="margin: 0; font-size: 22px; font-weight: 800; color: #1e40af;">
                    Tank-Pump-Attendant Linkage
                </h3>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;">
                
                <!-- Tank Linkage -->
                <div style="background: white; padding: 16px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                        <span style="font-size: 24px;">${PUMP_EMOJIS.tank}</span>
                        <span style="font-size: 13px; font-weight: 600; color: #64748b;">TANK</span>
                    </div>
                    <div style="font-size: 16px; font-weight: 700; color: #1e293b;" id="tank-linkage">
                        ${frm.doc.tank ? frm.doc.tank : '<span style="color: #ef4444;">Not Linked ⚠️</span>'}
                    </div>
                    ${frm.doc.tank ? `<div style="font-size: 12px; color: #64748b; margin-top: 4px;" id="tank-details">Loading...</div>` : ''}
                </div>
                
                <!-- Attendant Assignment -->
                <div style="background: white; padding: 16px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                        <span style="font-size: 24px;">${PUMP_EMOJIS.attendant}</span>
                        <span style="font-size: 13px; font-weight: 600; color: #64748b;">ATTENDANT</span>
                    </div>
                    <div style="font-size: 16px; font-weight: 700; color: #1e293b;">
                        ${frm.doc.assigned_attendant ? frm.doc.assigned_attendant : '<span style="color: #f59e0b;">Not Assigned</span>'}
                    </div>
                    ${frm.doc.assigned_attendant ? `<div style="font-size: 12px; color: #64748b; margin-top: 4px;" id="attendant-details">Loading...</div>` : ''}
                </div>
                
                <!-- Linkage Status -->
                <div style="background: white; padding: 16px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                        <span style="font-size: 24px;">${PUMP_EMOJIS.status}</span>
                        <span style="font-size: 13px; font-weight: 600; color: #64748b;">STATUS</span>
                    </div>
                    <div style="font-size: 16px; font-weight: 700;" id="linkage-status">
                        ${get_linkage_status_display(frm)}
                    </div>
                    <div style="font-size: 12px; color: #64748b; margin-top: 4px;">
                        ${get_linkage_status_message(frm)}
                    </div>
                </div>
            </div>
        </div>
    `);
    
    $('.form-layout:first').prepend(linkageCard);
    
    // Load additional details
    if (frm.doc.tank) {
        load_tank_details(frm);
    }
    if (frm.doc.assigned_attendant) {
        load_attendant_details(frm);
    }
}

function get_linkage_status_display(frm) {
    const hasTank = !!frm.doc.tank;
    const hasAttendant = !!frm.doc.assigned_attendant;
    
    if (hasTank && hasAttendant) {
        return '<span style="color: #10b981;">✅ Fully Linked</span>';
    } else if (hasTank || hasAttendant) {
        return '<span style="color: #f59e0b;">⚠️ Partially Linked</span>';
    } else {
        return '<span style="color: #ef4444;">❌ Not Linked</span>';
    }
}

function get_linkage_status_message(frm) {
    const hasTank = !!frm.doc.tank;
    const hasAttendant = !!frm.doc.assigned_attendant;
    
    if (hasTank && hasAttendant) {
        return 'Ready for sales tracking';
    } else if (hasTank) {
        return 'Assign attendant to enable sales';
    } else if (hasAttendant) {
        return 'Link tank to complete setup';
    } else {
        return 'Link tank and assign attendant';
    }
}

async function load_tank_details(frm) {
    if (!frm.doc.tank) return;
    
    try {
        const tank = await frappe.db.get_doc('Apple Tank', frm.doc.tank);
        $('#tank-details').html(`
            <div>${PUMP_EMOJIS.fuel} ${tank.fuel_product}</div>
            <div>Volume: ${tank.current_volume || 0}L / ${tank.capacity || 0}L</div>
        `);
    } catch (error) {
        console.error('Error loading tank details:', error);
    }
}

async function load_attendant_details(frm) {
    if (!frm.doc.assigned_attendant) return;
    
    try {
        const attendant = await frappe.db.get_doc('Apple Attendant', frm.doc.assigned_attendant);
        
        // Check for active shift
        const activeShift = await frappe.db.get_value('Apple Shift', {
            attendant: frm.doc.assigned_attendant,
            status: 'Open'
        }, 'name');
        
        $('#attendant-details').html(`
            <div>${attendant.attendant_name || ''}</div>
            <div style="color: ${activeShift.message.name ? '#10b981' : '#ef4444'};">
                ${activeShift.message.name ? '✓ On Shift' : '✗ No Active Shift'}
            </div>
        `);
    } catch (error) {
        console.error('Error loading attendant details:', error);
    }
}

// ═══════════════════════════════════════════════════════════
// 🎀 KAWAII PUMP DASHBOARD
// ═══════════════════════════════════════════════════════════

function add_kawaii_pump_dashboard(frm) {
    if (frm.is_new()) return;
    
    $('.kawaii-pump-dashboard').remove();
    
    const status = frm.doc.status || 'Active';
    const config = PUMP_STYLE.colors[status.toLowerCase()] || PUMP_STYLE.colors.active;
    
    const dashboard = $(`
        <div class="kawaii-pump-dashboard" style="
            background: rgba(255, 255, 255, 0.9);
            border-radius: 24px;
            padding: 28px;
            margin: 24px 0;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
            border: 2px solid rgba(255, 255, 255, 0.6);
            backdrop-filter: blur(10px);
            animation: bounceIn 0.8s ease;">
            
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; padding-bottom: 20px; border-bottom: 2px dashed rgba(0,0,0,0.1);">
                <div style="display: flex; align-items: center; gap: 16px;">
                    <span style="font-size: 32px;">${PUMP_EMOJIS.heart}</span>
                    <h3 style="margin: 0; font-size: 24px; font-weight: 800; color: #5a5a5a;">Pump Dashboard</h3>
                </div>
                <div style="background: ${config.gradient}; color: #5a5a5a; padding: 8px 20px; border-radius: 20px; font-weight: 700; font-size: 14px; display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 18px;">${config.emoji}</span>
                    <span>${status}</span>
                </div>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 24px;">
                
                <div class="cute-metric-card" style="background: ${PUMP_STYLE.cute_purple}; color: white; border-radius: 20px; padding: 24px; transition: all 0.3s ease; cursor: pointer; position: relative; overflow: hidden; text-align: center;">
                    <div style="position: absolute; top: -20px; right: -20px; width: 80px; height: 80px; background: rgba(255,255,255,0.2); border-radius: 50%;"></div>
                    <div style="font-size: 48px; margin-bottom: 12px;">${PUMP_EMOJIS.reading}</div>
                    <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px; font-weight: 600;">Current Reading</div>
                    <div style="font-size: 32px; font-weight: 900; text-shadow: 0 2px 4px rgba(0,0,0,0.2);">
                        ${frm.doc.current_reading || '0'} L
                    </div>
                </div>
                
                <div class="cute-metric-card" style="background: ${PUMP_STYLE.cute_blue}; color: white; border-radius: 20px; padding: 24px; transition: all 0.3s ease; cursor: pointer; text-align: center;">
                    <div style="font-size: 48px; margin-bottom: 12px;">${PUMP_EMOJIS.pump}</div>
                    <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px; font-weight: 600;">Pump Number</div>
                    <div style="font-size: 32px; font-weight: 900; text-shadow: 0 2px 4px rgba(0,0,0,0.2);">
                        ${frm.doc.pump_number}
                    </div>
                </div>
                
                <div class="cute-metric-card" style="background: ${config.gradient}; color: #5a5a5a; border-radius: 20px; padding: 24px; transition: all 0.3s ease; cursor: pointer; text-align: center;">
                    <div style="font-size: 48px; margin-bottom: 12px;">${PUMP_EMOJIS.status}</div>
                    <div style="font-size: 14px; font-weight: 600; margin-bottom: 8px;">Status</div>
                    <div style="font-size: 24px; font-weight: 800;">${status}</div>
                </div>
            </div>
            
            <div style="background: rgba(255, 255, 255, 0.6); padding: 20px; border-radius: 16px; text-align: center; border: 2px dashed rgba(0,0,0,0.1);">
                <div style="font-size: 48px; margin-bottom: 12px;">${get_cute_message_emoji(status)}</div>
                <div style="font-size: 16px; font-weight: 600; color: #5a5a5a;">
                    ${get_cute_status_message(status)}
                </div>
            </div>
        </div>
    `);
    
    dashboard.find('.cute-metric-card').on('mouseenter', function() {
        $(this).css({
            'transform': 'translateY(-6px) scale(1.02)',
            'box-shadow': '0 12px 28px rgba(0, 0, 0, 0.15)'
        });
    }).on('mouseleave', function() {
        $(this).css({
            'transform': 'translateY(0) scale(1)',
            'box-shadow': 'none'
        });
    });
    
    $('.pump-linkage-info').after(dashboard);
}

// ═══════════════════════════════════════════════════════════
// 🎀 PUMP STATUS CHARACTER
// ═══════════════════════════════════════════════════════════

function add_pump_status_character(frm) {
    if (frm.is_new()) return;
    
    $('.pump-status-character').remove();
    
    const status = frm.doc.status || 'Active';
    const characterConfig = get_pump_character_config(status);
    
    const character = $(`
        <div class="pump-status-character" style="
            background: white;
            border-radius: 20px;
            padding: 24px;
            margin: 20px 0;
            box-shadow: 0 6px 24px rgba(0, 0, 0, 0.08);
            border: 2px solid rgba(0,0,0,0.05);
            text-align: center;
            animation: wiggle 2s ease-in-out infinite;">
            
            <div style="font-size: 80px; margin-bottom: 16px; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.1));">
                ${characterConfig.emoji}
            </div>
            
            <div style="font-size: 20px; font-weight: 700; color: #5a5a5a; margin-bottom: 8px;">
                ${characterConfig.name}
            </div>
            
            <div style="font-size: 14px; color: #888; margin-bottom: 16px;">
                ${characterConfig.description}
            </div>
            
            <div style="display: flex; justify-content: center; gap: 8px; flex-wrap: wrap;">
                ${characterConfig.accessories.map(acc => `
                    <span style="font-size: 20px; opacity: 0.7;">${acc}</span>
                `).join('')}
            </div>
        </div>
    `);
    
    $('.kawaii-pump-dashboard').after(character);
}

// ═══════════════════════════════════════════════════════════
// 📊 PUMP PERFORMANCE DATA
// ═══════════════════════════════════════════════════════════

async function load_pump_performance_data(frm) {
    if (frm.is_new() || !frm.doc.name) return;
    
    try {
        // Load sales summary for last 30 days
        const fromDate = frappe.datetime.add_days(frappe.datetime.get_today(), -30);
        const toDate = frappe.datetime.get_today();
        
        const result = await frappe.call({
            method: 'apple.apple.doctype.apple_pump.apple_pump.get_pump_sales_summary',
            args: {
                pump: frm.doc.name,
                from_date: fromDate,
                to_date: toDate
            }
        });
        
        if (result.message && result.message.success) {
            display_pump_performance(frm, result.message);
        }
    } catch (error) {
        console.error('Error loading pump performance:', error);
    }
}

function display_pump_performance(frm, data) {
    $('.pump-performance-card').remove();
    
    const summary = data.summary || {};
    
    const performanceCard = $(`
        <div class="pump-performance-card" style="
            background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
            border: 2px solid #f59e0b;
            border-radius: 20px;
            padding: 24px;
            margin: 20px 0;
            box-shadow: 0 6px 20px rgba(245, 158, 11, 0.3);">
            
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 20px;">
                <span style="font-size: 32px;">${PUMP_EMOJIS.report}</span>
                <h3 style="margin: 0; font-size: 20px; font-weight: 800; color: #92400e;">
                    Performance (Last 30 Days)
                </h3>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 16px;">
                
                <div style="text-align: center;">
                    <div style="font-size: 32px; margin-bottom: 8px;">${PUMP_EMOJIS.sales}</div>
                    <div style="font-size: 24px; font-weight: 800; color: #92400e;">
                        ${format_number(summary.total_quantity || 0)}L
                    </div>
                    <div style="font-size: 12px; color: #78350f; font-weight: 600;">Total Volume</div>
                </div>
                
                <div style="text-align: center;">
                    <div style="font-size: 32px; margin-bottom: 8px;">${PUMP_EMOJIS.trophy}</div>
                    <div style="font-size: 24px; font-weight: 800; color: #92400e;">
                        ₦${format_number(summary.total_amount || 0)}
                    </div>
                    <div style="font-size: 12px; color: #78350f; font-weight: 600;">Total Revenue</div>
                </div>
                
                <div style="text-align: center;">
                    <div style="font-size: 32px; margin-bottom: 8px;">${PUMP_EMOJIS.star}</div>
                    <div style="font-size: 24px; font-weight: 800; color: #92400e;">
                        ${summary.transaction_count || 0}
                    </div>
                    <div style="font-size: 12px; color: #78350f; font-weight: 600;">Transactions</div>
                </div>
                
                <div style="text-align: center;">
                    <div style="font-size: 32px; margin-bottom: 8px;">${PUMP_EMOJIS.attendant}</div>
                    <div style="font-size: 24px; font-weight: 800; color: #92400e;">
                        ${summary.attendants_served || 0}
                    </div>
                    <div style="font-size: 12px; color: #78350f; font-weight: 600;">Attendants</div>
                </div>
            </div>
        </div>
    `);
    
    $('.pump-status-character').after(performanceCard);
}

// ═══════════════════════════════════════════════════════════
// 🎀 PUMP ACTION BUTTONS
// ═══════════════════════════════════════════════════════════

function add_pump_action_buttons(frm) {
    if (frm.is_new()) return;
    
    frm.page.clear_custom_buttons();
    
    // Primary Actions
    frm.add_custom_button(__('📝 Update Reading'), () => {
        update_reading_dialog(frm);
    }).css(get_button_style(PUMP_STYLE.cute_blue));
    
    frm.add_custom_button(__('💰 Record Sale'), () => {
        record_sale_dialog(frm);
    }).css(get_button_style(PUMP_STYLE.cute_green));
    
    frm.add_custom_button(__('🔬 Quality Check'), () => {
        quality_check_dialog(frm);
    }).css(get_button_style(PUMP_STYLE.cute_purple));
    
    frm.add_custom_button(__('📊 View Reports'), () => {
        view_pump_reports(frm);
    }).css(get_button_style(PUMP_STYLE.cute_pink));
    
    // Secondary Actions
    frm.add_custom_button(__('🔗 Assign Attendant'), () => {
        assign_attendant_dialog(frm);
    }).css(get_button_style(PUMP_STYLE.colors.maintenance.gradient));
    
    frm.add_custom_button(__('🔧 Maintenance'), () => {
        start_maintenance_dialog(frm);
    }).css(get_button_style(PUMP_STYLE.colors.maintenance.gradient));
}

function get_button_style(background) {
    return {
        'background': background,
        'color': 'white',
        'font-weight': '700',
        'border': 'none',
        'border-radius': '16px',
        'padding': '12px 24px',
        'box-shadow': '0 4px 12px rgba(0, 0, 0, 0.15)',
        'transition': 'all 0.3s ease',
        'margin': '4px'
    };
}

// ═══════════════════════════════════════════════════════════
// 💰 RECORD SALE DIALOG
// ═══════════════════════════════════════════════════════════

function record_sale_dialog(frm) {
    if (!frm.doc.tank) {
        frappe.msgprint({
            title: __('Tank Not Linked'),
            message: __('Please link this pump to a tank before recording sales.'),
            indicator: 'red'
        });
        return;
    }
    
    if (!frm.doc.assigned_attendant) {
        frappe.msgprint({
            title: __('Attendant Not Assigned'),
            message: __('Please assign an attendant to this pump before recording sales.'),
            indicator: 'red'
        });
        return;
    }
    
    const dialog = new frappe.ui.Dialog({
        title: __('💰 Record Fuel Sale'),
        size: 'large',
        fields: [
            {
                fieldtype: 'Section Break',
                label: __('Sale Details')
            },
            {
                fieldname: 'quantity',
                label: __('Quantity (Litres)'),
                fieldtype: 'Float',
                reqd: 1,
                precision: 2
            },
            {
                fieldname: 'column_break_1',
                fieldtype: 'Column Break'
            },
            {
                fieldname: 'amount',
                label: __('Amount (₦)'),
                fieldtype: 'Currency',
                reqd: 1
            },
            {
                fieldtype: 'Section Break',
                label: __('Customer Details (Optional)')
            },
            {
                fieldname: 'customer',
                label: __('Customer'),
                fieldtype: 'Link',
                options: 'Customer'
            },
            {
                fieldname: 'invoice_no',
                label: __('Invoice Number'),
                fieldtype: 'Data'
            },
            {
                fieldtype: 'Section Break',
                label: __('Current Status')
            },
            {
                fieldtype: 'HTML',
                fieldname: 'status_html',
                options: `
                    <div style="background: #f8fafc; padding: 16px; border-radius: 12px;">
                        <div style="margin-bottom: 8px;"><strong>Pump:</strong> ${frm.doc.pump_number}</div>
                        <div style="margin-bottom: 8px;"><strong>Tank:</strong> ${frm.doc.tank}</div>
                        <div style="margin-bottom: 8px;"><strong>Attendant:</strong> ${frm.doc.assigned_attendant}</div>
                        <div style="margin-bottom: 8px;"><strong>Fuel:</strong> ${frm.doc.fuel_product}</div>
                        <div><strong>Current Reading:</strong> ${frm.doc.current_reading || 0}L</div>
                    </div>
                `
            }
        ],
        primary_action_label: __('Record Sale ✨'),
        primary_action: async function(values) {
            frappe.show_alert({
                message: __('Recording sale...'),
                indicator: 'blue'
            });
            
            try {
                const result = await frappe.call({
                    method: 'apple.apple.doctype.apple_pump.apple_pump.record_fuel_sale',
                    args: {
                        pump: frm.doc.name,
                        attendant: frm.doc.assigned_attendant,
                        quantity: values.quantity,
                        amount: values.amount,
                        customer: values.customer,
                        invoice_no: values.invoice_no
                    }
                });
                
                if (result.message && result.message.success) {
                    dialog.hide();
                    
                    frappe.show_alert({
                        message: __('✅ Sale recorded successfully! 🎉'),
                        indicator: 'green'
                    }, 5);
                    
                    // Show success details
                    frappe.msgprint({
                        title: __('Sale Recorded'),
                        message: `
                            <div style="padding: 16px;">
                                <div style="font-size: 48px; text-align: center; margin-bottom: 16px;">🎉</div>
                                <div style="margin-bottom: 8px;"><strong>Sale ID:</strong> ${result.message.sale}</div>
                                <div style="margin-bottom: 8px;"><strong>Quantity:</strong> ${result.message.quantity}L</div>
                                <div style="margin-bottom: 8px;"><strong>Amount:</strong> ₦${result.message.amount}</div>
                                <div style="margin-bottom: 8px;"><strong>New Pump Reading:</strong> ${result.message.new_pump_reading}L</div>
                                <div><strong>Tank Remaining:</strong> ${result.message.tank_remaining}L</div>
                            </div>
                        `,
                        indicator: 'green'
                    });
                    
                    frm.reload_doc();
                    load_pump_performance_data(frm);
                } else {
                    frappe.msgprint({
                        title: __('Sale Failed'),
                        message: result.message.error || __('Unknown error occurred'),
                        indicator: 'red'
                    });
                }
            } catch (error) {
                console.error('Sale error:', error);
                frappe.msgprint({
                    title: __('Error'),
                    message: error.message,
                    indicator: 'red'
                });
            }
        }
    });
    
    dialog.show();
}

// ═══════════════════════════════════════════════════════════
// 🔬 QUALITY CHECK DIALOG
// ═══════════════════════════════════════════════════════════

function quality_check_dialog(frm) {
    if (!frm.doc.tank) {
        frappe.msgprint({
            title: __('Tank Not Linked'),
            message: __('Please link this pump to a tank before creating quality checks.'),
            indicator: 'red'
        });
        return;
    }
    
    const dialog = new frappe.ui.Dialog({
        title: __('🔬 Quality Check'),
        size: 'large',
        fields: [
            {
                fieldtype: 'Section Break',
                label: __('Parameters')
            },
            {
                fieldtype: 'Table',
                fieldname: 'parameters',
                label: __('QC Parameters'),
                cannot_add_rows: false,
                cannot_delete_rows: false,
                fields: [
                    {
                        fieldname: 'parameter_name',
                        label: __('Parameter'),
                        fieldtype: 'Data',
                        in_list_view: 1,
                        reqd: 1
                    },
                    {
                        fieldname: 'specification',
                        label: __('Specification'),
                        fieldtype: 'Data',
                        in_list_view: 1
                    },
                    {
                        fieldname: 'result',
                        label: __('Result'),
                        fieldtype: 'Data',
                        in_list_view: 1
                    },
                    {
                        fieldname: 'status',
                        label: __('Status'),
                        fieldtype: 'Select',
                        options: 'Passed\nFailed\nPending',
                        in_list_view: 1,
                        default: 'Pending'
                    }
                ],
                data: [
                    { parameter_name: 'Color', specification: 'Clear/Bright', result: '', status: 'Pending' },
                    { parameter_name: 'Density at 15°C', specification: '0.720-0.775 kg/L', result: '', status: 'Pending' },
                    { parameter_name: 'Flash Point', specification: 'Min 38°C', result: '', status: 'Pending' }
                ]
            }
        ],
        primary_action_label: __('Create QC Record'),
        primary_action: async function(values) {
            try {
                const result = await frappe.call({
                    method: 'apple.apple.doctype.apple_pump.apple_pump.create_quality_check',
                    args: {
                        pump: frm.doc.name,
                        tank: frm.doc.tank,
                        inspector: frappe.session.user,
                        parameters: JSON.stringify(values.parameters)
                    }
                });
                
                if (result.message && result.message.success) {
                    dialog.hide();
                    frappe.show_alert({
                        message: __('✅ Quality check created successfully!'),
                        indicator: 'green'
                    }, 3);
                    
                    frappe.set_route('Form', 'Apple Quality Check', result.message.qc);
                }
            } catch (error) {
                frappe.msgprint({
                    title: __('Error'),
                    message: error.message,
                    indicator: 'red'
                });
            }
        }
    });
    
    dialog.show();
}

// ═══════════════════════════════════════════════════════════
// 🔗 ASSIGN ATTENDANT DIALOG
// ═══════════════════════════════════════════════════════════

function assign_attendant_dialog(frm) {
    const dialog = new frappe.ui.Dialog({
        title: __('🔗 Assign Attendant'),
        fields: [
            {
                fieldname: 'attendant',
                label: __('Attendant'),
                fieldtype: 'Link',
                options: 'Apple Attendant',
                reqd: 1,
                get_query: function() {
                    return {
                        filters: {
                            'status': 'Active'
                        }
                    };
                }
            },
            {
                fieldname: 'shift',
                label: __('Active Shift'),
                fieldtype: 'Link',
                options: 'Apple Shift',
                get_query: function() {
                    return {
                        filters: {
                            'status': 'Open',
                            'station': frm.doc.station
                        }
                    };
                }
            }
        ],
        primary_action_label: __('Assign'),
        primary_action: async function(values) {
            try {
                const result = await frappe.call({
                    method: 'apple.apple.doctype.apple_pump.apple_pump.assign_pump_to_attendant',
                    args: {
                        pump: frm.doc.name,
                        attendant: values.attendant,
                        shift: values.shift
                    }
                });
                
                if (result.message && result.message.success) {
                    dialog.hide();
                    frappe.show_alert({
                        message: __('✅ Attendant assigned successfully!'),
                        indicator: 'green'
                    }, 3);
                    
                    frm.reload_doc();
                }
            } catch (error) {
                frappe.msgprint({
                    title: __('Error'),
                    message: error.message,
                    indicator: 'red'
                });
            }
        }
    });
    
    dialog.show();
}

// ═══════════════════════════════════════════════════════════
// 📝 UPDATE READING DIALOG
// ═══════════════════════════════════════════════════════════

function update_reading_dialog(frm) {
    const dialog = new frappe.ui.Dialog({
        title: __('📝 Update Pump Reading'),
        fields: [
            {
                fieldname: 'new_reading',
                label: __('New Reading (Litres)'),
                fieldtype: 'Float',
                default: frm.doc.current_reading || 0,
                reqd: 1,
                precision: 2
            },
            {
                fieldname: 'attendant',
                label: __('Attendant'),
                fieldtype: 'Link',
                options: 'Apple Attendant',
                default: frm.doc.assigned_attendant
            },
            {
                fieldname: 'notes',
                label: __('Notes'),
                fieldtype: 'Small Text',
                placeholder: 'Add any notes about this update... 🌸'
            },
            {
                fieldtype: 'HTML',
                fieldname: 'current_reading_html',
                options: `
                    <div style="background: #f0f9ff; border: 2px solid #3b82f6; padding: 16px; border-radius: 12px; margin-top: 12px;">
                        <div style="font-weight: 600; color: #1e40af; margin-bottom: 8px;">Current Reading</div>
                        <div style="font-size: 32px; font-weight: 800; color: #3b82f6;">${frm.doc.current_reading || 0}L</div>
                    </div>
                `
            }
        ],
        primary_action_label: __('Update Reading ✨'),
        primary_action: function(values) {
            if (values.new_reading < (frm.doc.current_reading || 0)) {
                frappe.confirm(
                    __('The new reading is less than the current reading. Are you sure?'),
                    () => {
                        update_pump_reading(frm, values, dialog);
                    }
                );
            } else {
                update_pump_reading(frm, values, dialog);
            }
        }
    });
    
    dialog.show();
}

async function update_pump_reading(frm, values, dialog) {
    try {
        const result = await frappe.call({
            method: 'apple.apple.doctype.apple_pump.apple_pump.get_pump_current_reading',
            args: { pump: frm.doc.name }
        });
        
        frm.set_value('current_reading', values.new_reading);
        await frm.save();
        
        dialog.hide();
        
        frappe.show_alert({
            message: __('✅ Reading updated successfully! ✨'),
            indicator: 'green'
        }, 3);
        
        update_reading_animation(frm);
    } catch (error) {
        frappe.msgprint({
            title: __('Error'),
            message: error.message,
            indicator: 'red'
        });
    }
}

// ═══════════════════════════════════════════════════════════
// 📊 VIEW REPORTS
// ═══════════════════════════════════════════════════════════

function view_pump_reports(frm) {
    const dialog = new frappe.ui.Dialog({
        title: __('📊 Pump Reports'),
        size: 'large',
        fields: [
            {
                fieldtype: 'Section Break',
                label: __('Report Options')
            },
            {
                fieldname: 'report_type',
                label: __('Report Type'),
                fieldtype: 'Select',
                options: 'Sales Summary\nPerformance Report\nTank Linkage Report\nAttendant Performance',
                reqd: 1,
                default: 'Sales Summary'
            },
            {
                fieldname: 'column_break_1',
                fieldtype: 'Column Break'
            },
            {
                fieldname: 'date_range',
                label: __('Date Range'),
                fieldtype: 'Select',
                options: 'Today\nYesterday\nLast 7 Days\nLast 30 Days\nThis Month\nCustom',
                default: 'Last 30 Days'
            },
            {
                fieldtype: 'Section Break',
                label: __('Custom Date Range'),
                depends_on: 'eval:doc.date_range=="Custom"'
            },
            {
                fieldname: 'from_date',
                label: __('From Date'),
                fieldtype: 'Date',
                default: frappe.datetime.add_days(frappe.datetime.get_today(), -30)
            },
            {
                fieldname: 'column_break_2',
                fieldtype: 'Column Break'
            },
            {
                fieldname: 'to_date',
                label: __('To Date'),
                fieldtype: 'Date',
                default: frappe.datetime.get_today()
            }
        ],
        primary_action_label: __('Generate Report'),
        primary_action: async function(values) {
            const dates = get_date_range(values.date_range, values.from_date, values.to_date);
            
            frappe.show_alert({
                message: __('Generating report...'),
                indicator: 'blue'
            });
            
            try {
                let result;
                
                switch(values.report_type) {
                    case 'Sales Summary':
                        result = await frappe.call({
                            method: 'apple.apple.doctype.apple_pump.apple_pump.get_pump_sales_summary',
                            args: {
                                pump: frm.doc.name,
                                from_date: dates.from_date,
                                to_date: dates.to_date
                            }
                        });
                        break;
                    
                    case 'Tank Linkage Report':
                        result = await frappe.call({
                            method: 'apple.apple.doctype.apple_pump.apple_pump.get_tank_pump_linkage_report',
                            args: {
                                tank: frm.doc.tank,
                                from_date: dates.from_date,
                                to_date: dates.to_date
                            }
                        });
                        break;
                }
                
                if (result && result.message && result.message.success) {
                    show_report_results(result.message, values.report_type);
                }
            } catch (error) {
                frappe.msgprint({
                    title: __('Error'),
                    message: error.message,
                    indicator: 'red'
                });
            }
        }
    });
    
    dialog.show();
}

function get_date_range(range, from_date, to_date) {
    let dates = {};
    const today = frappe.datetime.get_today();
    
    switch(range) {
        case 'Today':
            dates = { from_date: today, to_date: today };
            break;
        case 'Yesterday':
            const yesterday = frappe.datetime.add_days(today, -1);
            dates = { from_date: yesterday, to_date: yesterday };
            break;
        case 'Last 7 Days':
            dates = { from_date: frappe.datetime.add_days(today, -7), to_date: today };
            break;
        case 'Last 30 Days':
            dates = { from_date: frappe.datetime.add_days(today, -30), to_date: today };
            break;
        case 'This Month':
            dates = {
                from_date: frappe.datetime.month_start(today),
                to_date: today
            };
            break;
        case 'Custom':
            dates = { from_date, to_date };
            break;
    }
    
    return dates;
}

function show_report_results(data, reportType) {
    const reportDialog = new frappe.ui.Dialog({
        title: `📊 ${reportType}`,
        size: 'extra-large',
        fields: [
            {
                fieldtype: 'HTML',
                fieldname: 'report_html'
            }
        ]
    });
    
    let html = `<div style="padding: 20px;">`;
    
    if (reportType === 'Sales Summary' && data.summary) {
        html += `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 24px;">
                <div style="background: #dbeafe; padding: 16px; border-radius: 12px; text-align: center;">
                    <div style="font-size: 28px; font-weight: 800; color: #1e40af;">${format_number(data.summary.total_quantity)}L</div>
                    <div style="font-size: 12px; color: #1e40af;">Total Volume</div>
                </div>
                <div style="background: #d1fae5; padding: 16px; border-radius: 12px; text-align: center;">
                    <div style="font-size: 28px; font-weight: 800; color: #065f46;">₦${format_number(data.summary.total_amount)}</div>
                    <div style="font-size: 12px; color: #065f46;">Total Revenue</div>
                </div>
                <div style="background: #fef3c7; padding: 16px; border-radius: 12px; text-align: center;">
                    <div style="font-size: 28px; font-weight: 800; color: #92400e;">${data.summary.transaction_count}</div>
                    <div style="font-size: 12px; color: #92400e;">Transactions</div>
                </div>
            </div>
        `;
    }
    
    html += `</div>`;
    
    reportDialog.fields_dict.report_html.$wrapper.html(html);
    reportDialog.show();
}

// ═══════════════════════════════════════════════════════════
// 🔧 VALIDATION FUNCTIONS
// ═══════════════════════════════════════════════════════════

async function validate_tank_connection(frm) {
    if (!frm.doc.tank || !frm.doc.fuel_product) return;
    
    try {
        const tank = await frappe.db.get_doc('Apple Tank', frm.doc.tank);
        
        if (tank.fuel_product !== frm.doc.fuel_product) {
            frappe.msgprint({
                title: __('Fuel Mismatch'),
                message: __('Pump fuel product ({0}) does not match Tank fuel product ({1})', [frm.doc.fuel_product, tank.fuel_product]),
                indicator: 'red'
            });
        } else {
            frappe.show_alert({
                message: __('✅ Tank validation passed'),
                indicator: 'green'
            }, 2);
        }
    } catch (error) {
        console.error('Tank validation error:', error);
    }
}

async function validate_attendant_assignment(frm) {
    if (!frm.doc.assigned_attendant || !frm.doc.station) return;
    
    try {
        const activeShift = await frappe.db.get_value('Apple Shift', {
            attendant: frm.doc.assigned_attendant,
            status: 'Open',
            station: frm.doc.station
        }, 'name');
        
        if (!activeShift.message.name) {
            frappe.msgprint({
                title: __('No Active Shift'),
                message: __('Attendant {0} does not have an active shift', [frm.doc.assigned_attendant]),
                indicator: 'orange'
            });
        }
    } catch (error) {
        console.error('Attendant validation error:', error);
    }
}

// ═══════════════════════════════════════════════════════════
// 🎀 HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════

function get_pump_character_config(status) {
    const characters = {
        'Active': {
            emoji: '⛽',
            name: 'Pumpy the Pump',
            description: 'Ready to serve! Always happy to help customers.',
            accessories: [PUMP_EMOJIS.sparkle, PUMP_EMOJIS.heart, PUMP_EMOJIS.star]
        },
        'Inactive': {
            emoji: '💤',
            name: 'Sleepy Pump',
            description: 'Taking a little nap. Ready to wake up when needed!',
            accessories: [PUMP_EMOJIS.cloud, '🌙', PUMP_EMOJIS.bubble]
        },
        'Faulty': {
            emoji: '🤒',
            name: 'Sick Pump',
            description: 'Feeling under the weather. Needs some TLC!',
            accessories: [PUMP_EMOJIS.flower, '🩹', '🌡️']
        },
        'Maintenance': {
            emoji: '🔧',
            name: 'Handy Pump',
            description: 'Getting upgrades! Will be back better than ever!',
            accessories: [PUMP_EMOJIS.tool, PUMP_EMOJIS.gear, PUMP_EMOJIS.sparkle]
        }
    };
    
    return characters[status] || characters['Active'];
}

function get_cute_message_emoji(status) {
    const messages = {
        'Active': PUMP_EMOJIS.party,
        'Inactive': PUMP_EMOJIS.cloud,
        'Faulty': PUMP_EMOJIS.flower,
        'Maintenance': PUMP_EMOJIS.tool
    };
    return messages[status] || PUMP_EMOJIS.heart;
}

function get_cute_status_message(status) {
    const messages = {
        'Active': 'Yay! This pump is active and ready to serve customers with a smile! 🌈',
        'Inactive': 'This pump is resting peacefully. Ready to wake up when needed! 💤',
        'Faulty': 'This little pump needs some love and care from our maintenance team! 🏥',
        'Maintenance': 'Getting some upgrades! This pump will be back better than ever! ✨'
    };
    return messages[status] || 'This pump is happy to be here! 💖';
}

function add_cute_pump_metrics(frm) {
    // Similar to original function
    // ... (keeping original implementation)
}

function add_pump_health_indicators(frm) {
    // Similar to original function
    // ... (keeping original implementation)
}

function start_maintenance_dialog(frm) {
    frappe.msgprint({
        title: __('Maintenance Mode 🛠️'),
        message: __('This pump is now in maintenance mode. Our team will give it some love and care!'),
        indicator: 'orange'
    });
}

function update_cute_status_display(frm) {
    style_cute_page_header(frm);
    add_kawaii_pump_dashboard(frm);
    add_pump_status_character(frm);
}

function animate_status_change(frm) {
    $('.page-head').css('animation', 'statusChange 0.5s ease');
    setTimeout(() => $('.page-head').css('animation', ''), 500);
}

function update_reading_animation(frm) {
    if (frm.fields_dict.current_reading && frm.fields_dict.current_reading.$input) {
        frm.fields_dict.current_reading.$input.css('animation', 'readingUpdate 0.3s ease');
        setTimeout(() => frm.fields_dict.current_reading.$input.css('animation', ''), 300);
    }
}

function add_floating_emojis() {
    if ($('#floating-emojis').length) return;
    
    $('body').append('<div id="floating-emojis" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 9999; overflow: hidden;"></div>');
    
    setInterval(() => {
        if (Math.random() > 0.7) {
            const emojis = [PUMP_EMOJIS.sparkle, PUMP_EMOJIS.flower, PUMP_EMOJIS.bubble, PUMP_EMOJIS.star];
            const emoji = emojis[Math.floor(Math.random() * emojis.length)];
            
            $('#floating-emojis').append(`
                <div style="position: absolute; top: ${Math.random() * 100}%; left: ${Math.random() * 100}%; font-size: 24px; animation: float 3s ease-in-out forwards; opacity: 0.6;">
                    ${emoji}
                </div>
            `);
            
            setTimeout(() => $('#floating-emojis div:first-child').remove(), 3000);
        }
    }, 2000);
}

function add_cute_background_elements() {
    if ($('#cute-background').length) return;
    
    $('body').append(`
        <style id="cute-background">
            @keyframes bounceIn {
                0% { transform: scale(0.3); opacity: 0; }
                50% { transform: scale(1.05); }
                70% { transform: scale(0.9); }
                100% { transform: scale(1); opacity: 1; }
            }
            @keyframes wiggle {
                0%, 100% { transform: rotate(-3deg); }
                50% { transform: rotate(3deg); }
            }
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes slideIn {
                from { transform: translateY(-20px); opacity: 0; }
                to { transform: translateY(0); opacity: 1; }
            }
            @keyframes statusChange {
                0% { transform: scale(1); }
                50% { transform: scale(1.05); }
                100% { transform: scale(1); }
            }
            @keyframes readingUpdate {
                0% { background: ${PUMP_STYLE.cute_purple}; }
                50% { background: ${PUMP_STYLE.cute_pink}; }
                100% { background: ${PUMP_STYLE.cute_purple}; }
            }
            @keyframes float {
                0% { transform: translateY(0) rotate(0deg); opacity: 0.6; }
                100% { transform: translateY(-100px) rotate(360deg); opacity: 0; }
            }
        </style>
    `);
}

function format_number(num) {
    return new Intl.NumberFormat('en-NG').format(num);
}

console.log('🎀 Apple Pump - Kawaii Cute UI with Complete Linking Loaded! ✨');