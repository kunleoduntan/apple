// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt



// ═══════════════════════════════════════════════════════════
// 🍎 APPLE DELIVERY - apple_delivery.js
// ═══════════════════════════════════════════════════════════
frappe.ui.form.on('Apple Delivery', {
    refresh: function(frm) {
        style_delivery_form(frm);
        add_delivery_summary_card(frm);
        add_variance_indicator(frm);
    },
    
    before_dip_reading: function(frm) {
        if (frm.doc.tank) {
            calculate_before_volume(frm);
        }
    },
    
    after_dip_reading: function(frm) {
        if (frm.doc.tank) {
            calculate_after_volume(frm);
        }
    }
});

function style_delivery_form(frm) {
    setTimeout(() => {
        $('.page-head').css({
            'background': 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
            'color': 'white',
            'padding': '24px',
            'border-radius': '16px'
        });
        
        // Delivery quantity - PROMINENT
        if (frm.fields_dict.delivery_quantity) {
            frm.fields_dict.delivery_quantity.$input.css({
                'background': 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
                'color': 'white',
                'border-radius': '16px',
                'padding': '20px',
                'font-size': '36px',
                'font-weight': '900',
                'text-align': 'center',
                'box-shadow': '0 8px 24px rgba(79, 172, 254, 0.5)',
                'text-shadow': '0 2px 6px rgba(0,0,0,0.3)'
            });
        }
        
        // Actual received
        if (frm.fields_dict.actual_received) {
            frm.fields_dict.actual_received.$input.css({
                'background': 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
                'color': 'white',
                'border-radius': '14px',
                'padding': '18px',
                'font-size': '30px',
                'font-weight': '800',
                'text-align': 'center'
            });
        }
        
        // Variance - Color-coded
        if (frm.doc.variance !== undefined && frm.fields_dict.variance) {
            const isPositive = parseFloat(frm.doc.variance) >= 0;
            const gradient = isPositive 
                ? 'linear-gradient(135deg, #d4fc79 0%, #96e6a1 100%)'
                : 'linear-gradient(135deg, #eb3349 0%, #f45c43 100%)';
            
            frm.fields_dict.variance.$input.css({
                'background': gradient,
                'color': 'white',
                'border-radius': '12px',
                'padding': '16px',
                'font-size': '26px',
                'font-weight': '800',
                'text-align': 'center',
                'box-shadow': '0 6px 20px rgba(0,0,0,0.3)'
            });
        }
    }, 200);
}

function add_variance_indicator(frm) {
    if (frm.doc.variance === undefined) return;
    
    const variance = parseFloat(frm.doc.variance);
    const isHigh = Math.abs(variance) > 50; // Adjust threshold
    
    if (isHigh) {
        $('.variance-alert').remove();
        const alert = $(`
            <div class="variance-alert" style="
                background: linear-gradient(135deg, #eb3349 0%, #f45c43 100%);
                color: white;
                padding: 20px;
                border-radius: 16px;
                margin: 20px 0;
                text-align: center;
                font-size: 20px;
                font-weight: 700;
                box-shadow: 0 8px 24px rgba(235, 51, 73, 0.5);
                animation: pulse 2s infinite;">
                🚨 HIGH VARIANCE DETECTED: ${variance.toFixed(2)} Litres
            </div>
        `);
        $('.form-layout').prepend(alert);
    }
}

