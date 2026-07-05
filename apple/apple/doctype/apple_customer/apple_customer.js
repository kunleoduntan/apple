// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt

// ═══════════════════════════════════════════════════════════
// 🍎 APPLE CUSTOMER - apple_customer.js
// ═══════════════════════════════════════════════════════════
frappe.ui.form.on('Apple Customer', {
    refresh: function(frm) {
        style_customer_form(frm);
        add_customer_loyalty_badge(frm);
        add_quick_actions_customer(frm);
    },
    
    phone: function(frm) {
        if (frm.doc.phone && frm.doc.phone.length >= 10) {
            check_existing_customer(frm);
        }
    }
});

function style_customer_form(frm) {
    setTimeout(() => {
        $('.page-head').css({
            'background': 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
            'color': 'white',
            'padding': '24px',
            'border-radius': '16px'
        });
        
        // Loyalty points - BIG and PROMINENT
        if (frm.fields_dict.loyalty_points) {
            frm.fields_dict.loyalty_points.$input.css({
                'background': 'linear-gradient(135deg, #ffd89b 0%, #19547b 100%)',
                'color': 'white',
                'border-radius': '16px',
                'padding': '24px',
                'font-size': '42px',
                'font-weight': '900',
                'text-align': 'center',
                'box-shadow': '0 8px 24px rgba(255, 216, 155, 0.5)',
                'text-shadow': '0 2px 6px rgba(0,0,0,0.3)'
            });
        }
        
        // Customer type badge
        if (frm.fields_dict.customer_type) {
            const colors = {
                'Individual': '#667eea',
                'Corporate': '#f093fb',
                'Fleet': '#ffd89b'
            };
            const color = colors[frm.doc.customer_type] || '#667eea';
            
            frm.fields_dict.customer_type.$wrapper.css({
                'background': `${color}20`,
                'border': `3px solid ${color}`,
                'border-radius': '12px',
                'padding': '12px'
            });
        }
        
        // Loyalty tier styling
        if (frm.fields_dict.loyalty_tier) {
            const tiers = {
                'Bronze': 'linear-gradient(135deg, #cd7f32 0%, #b87333 100%)',
                'Silver': 'linear-gradient(135deg, #c0c0c0 0%, #a8a8a8 100%)',
                'Gold': 'linear-gradient(135deg, #ffd700 0%, #ffed4e 100%)',
                'Platinum': 'linear-gradient(135deg, #e5e4e2 0%, #bcc6cc 100%)'
            };
            
            frm.fields_dict.loyalty_tier.$wrapper.css({
                'background': tiers[frm.doc.loyalty_tier] || tiers['Bronze'],
                'border-radius': '12px',
                'padding': '16px',
                'box-shadow': '0 4px 12px rgba(0,0,0,0.2)'
            });
            
            frm.fields_dict.loyalty_tier.$input.css({
                'color': 'white',
                'font-weight': '700',
                'font-size': '18px'
            });
        }
    }, 200);
}

function add_customer_loyalty_badge(frm) {
    if (frm.is_new() || !frm.doc.loyalty_points) return;
    
    $('.loyalty-badge').remove();
    const badge = $(`
        <div class="loyalty-badge" style="
            position: fixed;
            top: 80px;
            right: 20px;
            background: linear-gradient(135deg, #ffd89b 0%, #19547b 100%);
            color: white;
            padding: 16px 28px;
            border-radius: 30px;
            font-weight: 800;
            font-size: 20px;
            box-shadow: 0 8px 24px rgba(255, 216, 155, 0.6);
            z-index: 1000;
            display: flex;
            align-items: center;
            gap: 10px;">
            <span style="font-size: 28px;">⭐</span>
            <span>${frm.doc.loyalty_points.toFixed(0)} POINTS</span>
        </div>
    `);
    $('body').append(badge);
}

function add_quick_actions_customer(frm) {
    if (frm.is_new()) return;
    
    frm.add_custom_button(__('📊 View Purchase History'), () => {
        frappe.set_route('List', 'Apple Sale', { customer: frm.doc.name });
    });
    
    frm.add_custom_button(__('💳 Redeem Points'), () => {
        redeem_points_dialog(frm);
    }).css({
        'background': 'linear-gradient(135deg, #ffd89b 0%, #19547b 100%)',
        'color': 'white',
        'font-weight': '700'
    });
}
