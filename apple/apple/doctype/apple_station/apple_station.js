// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt


// ═══════════════════════════════════════════════════════════
// 🍎 APPLE STATION - apple_station.js
// ═══════════════════════════════════════════════════════════
frappe.ui.form.on('Apple Station', {
    refresh: function(frm) {
        style_station_form(frm);
        add_station_dashboard(frm);
    }
});

function style_station_form(frm) {
    setTimeout(() => {
        $('.page-head').css({
            'background': 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            'color': 'white',
            'padding': '28px',
            'border-radius': '16px',
            'box-shadow': '0 10px 30px rgba(102, 126, 234, 0.4)'
        });
        
        $('.page-title').css({
            'font-size': '32px',
            'font-weight': '800',
            'display': 'flex',
            'align-items': 'center',
            'gap': '16px'
        });
        
        $('.page-title').html(`
            <span style="font-size: 48px;">🏪</span>
            <span>${frm.doc.station_name || 'New Station'}</span>
        `);
        
        if (frm.fields_dict.is_active) {
            frm.fields_dict.is_active.$wrapper.css({
                'background': frm.doc.is_active ? '#d4edda' : '#f8d7da',
                'border': `3px solid ${frm.doc.is_active ? '#28a745' : '#dc3545'}`,
                'border-radius': '12px',
                'padding': '16px'
            });
        }
    }, 200);
}

function add_station_dashboard(frm) {
    if (frm.is_new()) return;
    
    frappe.call({
        method: 'apple.apple.doctype.apple_station.apple_station.get_station_summary',
        args: { station: frm.doc.name },
        callback: function(r) {
            if (r.message) {
                display_station_metrics(frm, r.message);
            }
        }
    });
}

function display_station_metrics(frm, data) {
    $('.station-metrics').remove();
    
    const metrics = $(`
        <div class="station-metrics" style="
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 16px;
            margin: 24px 0;">
            
            <div style="background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%); padding: 20px; border-radius: 14px; color: white; text-align: center;">
                <div style="font-size: 36px;">🔄</div>
                <div style="font-size: 14px; margin-top: 8px;">Active Shifts</div>
                <div style="font-size: 28px; font-weight: 800;">${data.active_shifts}</div>
            </div>
            
            <div style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%); padding: 20px; border-radius: 14px; color: white; text-align: center;">
                <div style="font-size: 36px;">🛢️</div>
                <div style="font-size: 14px; margin-top: 8px;">Total Tanks</div>
                <div style="font-size: 28px; font-weight: 800;">${data.total_tanks}</div>
            </div>
            
            <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; border-radius: 14px; color: white; text-align: center;">
                <div style="font-size: 36px;">⛽</div>
                <div style="font-size: 14px; margin-top: 8px;">Active Pumps</div>
                <div style="font-size: 28px; font-weight: 800;">${data.active_pumps}</div>
            </div>
            
            <div style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); padding: 20px; border-radius: 14px; color: white; text-align: center;">
                <div style="font-size: 36px;">💰</div>
                <div style="font-size: 14px; margin-top: 8px;">Today's Sales</div>
                <div style="font-size: 24px; font-weight: 800;">₦${parseFloat(data.today_sales).toLocaleString()}</div>
            </div>
        </div>
    `);
    
    $('.form-layout').prepend(metrics);
}

