// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt

frappe.ui.form.on('Apple Settings', {
	// refresh: function(frm) {

	// }
});

// Copyright (c) 2025, Value Impacts Consulting
// For license information, please see license.txt

// ---------------------------------------------------------
// UNIVERSAL FORM STYLING SYSTEM — Reusable & Customizable
// ---------------------------------------------------------

const STYLE = {
    // Field background colors (customize as needed)
    primary_bg: '#eafaf0',      // soft mint
    secondary_bg: '#eef7ff',    // light sky
    tertiary_bg: '#f6f0ff',     // light lavender
    highlight_bg: '#fff0f2',    // pale pink
    info_bg: '#e3f2fd',         // light blue
    warning_bg: '#fff7e0',      // warm amber
    admin_bg: '#f3e8ff',        // soft purple
    
    // Table styling
    row1: '#ffffff',
    row2: '#f9fbfd',
    table_border: '#c7ddff',         // 🌤️ Lighter blue border
    table_header_bg: '#f0f6ff',      // soft pastel blue header
    table_header_text: '#1e3a8a',    // dark navy for text

    // Border and separator colors
    border_color: '#d1d5db',
    section_border: '#e5e7eb',
};

// ---------------------------------------------------------
// FIELD STYLING CONFIGURATION
// Configure which fields get which colors by keyword matching
// ---------------------------------------------------------
const FIELD_STYLE_RULES = {
    // Keywords in field names and their corresponding styles
    'gross|premium': { bg: STYLE.primary_bg, bold: false, large: true, border: true },
    'commission': { bg: STYLE.secondary_bg, bold: false, large: true, border: true },
    'vat|tax': { bg: STYLE.tertiary_bg, bold: false, large: true, border: true },
    'net': { bg: STYLE.highlight_bg, bold: true, large: true, border: true, emphasize: true },
    'naicom|levy': { bg: STYLE.warning_bg, bold: false, large: false, border: true },
    'rate|exchange': { bg: STYLE.info_bg, bold: true, large: false, border: true },
    'currency': { bg: STYLE.info_bg, bold: true, large: false, border: true },
    'insured|insurer|customer|supplier|party': { bg: STYLE.admin_bg, bold: false, large: false, border: false },
    'date|period': { bg: STYLE.primary_bg, bold: false, large: false, border: false }
};

// ---------------------------------------------------------
// SECTION CONFIGURATION
// Auto-detect and style sections based on keywords
// ---------------------------------------------------------
const SECTION_COLORS = {
    'date|period|duration': '#10b981',
    'currency|exchange|rate': '#3b82f6',
    'amount|premium|transaction|financial': '#8b5cf6',
    'tax|levy|charge': '#f59e0b',
    'party|customer|supplier|insured|insurer': '#06b6d4',
    'default': '#6b7280'
};

// ---------------------------------------------------------
// CONFIGURATION OPTIONS
// Customize behavior for your form
// ---------------------------------------------------------
const FORM_CONFIG = {
    // Set to true to make form read-only (like Credit Note)
    READ_ONLY_MODE: false,
    
    // Set to true to disable manual creation
    DISABLE_MANUAL_CREATION: false,
    
    // Show read-only banner (only if READ_ONLY_MODE is true)
    SHOW_READONLY_BANNER: false,
    
    // Your form name - CHANGE THIS!
    FORM_NAME: "Apple Settings"
};

// ---------------------------------------------------------
// MAIN FORM EVENTS
// ---------------------------------------------------------
frappe.ui.form.on(FORM_CONFIG.FORM_NAME, {
    onload: async function(frm) {
        if (FORM_CONFIG.READ_ONLY_MODE) {
            setAllFieldsReadOnly(frm);
        }
        if (FORM_CONFIG.DISABLE_MANUAL_CREATION) {
            disableManualCreation(frm);
        }
        apply_universal_field_styling(frm);
        apply_section_styling(frm);
        apply_universal_table_styling(frm);
        apply_status_badge(frm);
        if (FORM_CONFIG.SHOW_READONLY_BANNER && FORM_CONFIG.READ_ONLY_MODE) {
            apply_readonly_banner(frm);
        }
    },
    
    refresh: function(frm) {
        if (FORM_CONFIG.READ_ONLY_MODE) {
            setAllFieldsReadOnly(frm);
        }
        apply_universal_field_styling(frm);
        apply_section_styling(frm);
        apply_universal_table_styling(frm);
        apply_status_badge(frm);
        if (FORM_CONFIG.SHOW_READONLY_BANNER && FORM_CONFIG.READ_ONLY_MODE) {
            apply_readonly_banner(frm);
        }
    }
});

// ---------------------------------------------------------
// READ-ONLY UTILITIES (Optional - only if READ_ONLY_MODE is true)
// ---------------------------------------------------------
function setAllFieldsReadOnly(frm) {
    if (!FORM_CONFIG.READ_ONLY_MODE) return;
    
    // Make all fields read-only
    if (frm.fields_dict) {
        Object.keys(frm.fields_dict).forEach(f => {
            frm.set_df_property(f, 'read_only', 1);
        });
    }

    // Hide add/remove buttons in all child tables
    Object.keys(frm.fields_dict).forEach(fieldname => {
        const field = frm.fields_dict[fieldname];
        if (field && field.grid) {
            field.grid.wrapper.find('.grid-add-row, .grid-remove-rows').hide();
        }
    });
}

function disableManualCreation(frm) {
    if (!FORM_CONFIG.DISABLE_MANUAL_CREATION) return;
    
    if (frm.is_new()) {
        frappe.show_alert({
            message: '⚠️ This document cannot be created manually — it is system-generated only.',
            indicator: 'red'
        });
        frm.disable_save();
        frm.page.btn_primary?.addClass('disabled').off('click');
        frm.page.btn_secondary?.addClass('disabled').off('click');
        frm.page.btn_delete?.addClass('disabled').off('click');
    }
}

// ---------------------------------------------------------
// UNIVERSAL FIELD STYLING
// Automatically styles fields based on keyword matching
// ---------------------------------------------------------
function apply_universal_field_styling(frm) {
    setTimeout(() => {
        if (!frm.fields_dict) return;

        Object.keys(frm.fields_dict).forEach(fieldname => {
            const field = frm.fields_dict[fieldname];
            if (!field || !field.$input) return;

            // Skip tables and sections
            if (field.df.fieldtype === 'Table' || field.df.fieldtype === 'Section Break') return;

            // Find matching style rule
            let matchedStyle = null;
            const lowerFieldname = fieldname.toLowerCase();
            const lowerLabel = (field.df.label || '').toLowerCase();

            for (let [pattern, style] of Object.entries(FIELD_STYLE_RULES)) {
                const regex = new RegExp(pattern, 'i');
                if (regex.test(lowerFieldname) || regex.test(lowerLabel)) {
                    matchedStyle = style;
                    break;
                }
            }

            // Apply matched style or default
            if (matchedStyle) {
                applyFieldStyle(field, matchedStyle);
            } else {
                // Default minimal styling
                field.$input.css({
                    'transition': 'all 0.3s ease'
                });
            }
        });
    }, 150);
}

function applyFieldStyle(field, style) {
    const cssProps = {
        'background-color': style.bg,
        'font-weight': style.bold ? '600' : '500',
        'font-size': style.large ? '14px' : '13px',
        'transition': 'all 0.3s ease'
    };

    if (style.border) {
        cssProps['border'] = style.emphasize 
            ? '2px solid #dc2626' 
            : `1.5px solid ${STYLE.border_color}`;
        cssProps['border-radius'] = '8px';
        cssProps['padding'] = '8px 12px';
        cssProps['box-shadow'] = style.emphasize 
            ? '0 2px 8px rgba(220, 38, 38, 0.15)' 
            : '0 1px 3px rgba(0, 0, 0, 0.08)';
    }

    field.$input.css(cssProps);
}

// ---------------------------------------------------------
// SECTION STYLING - Styles existing Frappe sections
// ---------------------------------------------------------
function apply_section_styling(frm) {
    setTimeout(() => {
        if (!frm.fields_dict) return;

        // Style existing section break labels
        Object.keys(frm.fields_dict).forEach(fieldname => {
            const field = frm.fields_dict[fieldname];
            if (!field || field.df.fieldtype !== 'Section Break') return;
            if (!field.df.label) return; // Skip sections without labels

            const label = field.df.label.toLowerCase();
            
            // Find matching color
            let sectionColor = SECTION_COLORS.default;
            for (let [pattern, color] of Object.entries(SECTION_COLORS)) {
                if (pattern === 'default') continue;
                const regex = new RegExp(pattern, 'i');
                if (regex.test(label)) {
                    sectionColor = color;
                    break;
                }
            }

            // Style the section label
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

// ---------------------------------------------------------
// UNIVERSAL TABLE STYLING WITH GRID LINES
// ---------------------------------------------------------
function apply_universal_table_styling(frm) {
    setTimeout(() => {
        if (!frm.fields_dict) return;

        // Find all table fields
        Object.keys(frm.fields_dict).forEach(fieldname => {
            const field = frm.fields_dict[fieldname];
            if (!field || field.df.fieldtype !== 'Table') return;

            const grid = field.grid;
            if (!grid) return;

            // Style table header with excellent contrast
            grid.wrapper.find('.grid-heading-row').css({
                'background': STYLE.table_header_bg,
                'color': STYLE.table_header_text,
                'font-weight': '700',
                'text-transform': 'uppercase',
                'font-size': '12px',
                'letter-spacing': '1px',
                'padding': '16px 8px',
                'border-radius': '8px 8px 0 0',
                'box-shadow': '0 2px 4px rgba(0, 0, 0, 0.15)'
            });

            // Ensure ALL header text is visible
            grid.wrapper.find('.grid-heading-row .col, .grid-heading-row div, .grid-heading-row span').css({
                'color': STYLE.table_header_text + ' !important',
                'font-weight': '700'
            });

            // Add borders to header cells
            grid.wrapper.find('.grid-heading-row .col').css({
                'border-right': `1px solid rgba(255, 255, 255, 0.2)`,
                'padding': '12px 8px'
            });

            // Style table rows with borders
            grid.wrapper.find('.grid-row').each((i, row) => {
                $(row).css({
                    'background-color': i % 2 === 0 ? STYLE.row1 : STYLE.row2,
                    'transition': 'all 0.3s ease',
                    'border-bottom': `1px solid ${STYLE.table_border}`,
                    'border-left': `1px solid ${STYLE.table_border}`,
                    'border-right': `1px solid ${STYLE.table_border}`
                });

                // Add borders to row cells
                $(row).find('.col').css({
                    'border-right': `1px solid ${STYLE.table_border}`,
                    'padding': '10px 8px'
                });

                // Remove border from last column
                $(row).find('.col:last-child').css({
                    'border-right': 'none'
                });

                // Add hover effect
                $(row).hover(
                    function() {
                        $(this).css({
                            'background-color': '#f0f9ff',
                            'box-shadow': '0 2px 8px rgba(0, 0, 0, 0.08)'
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

            // Style the entire grid container with borders
            grid.wrapper.css({
                'border': `1px solid ${STYLE.table_border}`,
                'border-radius': '8px',
                'overflow': 'hidden',
                'box-shadow': '0 1px 3px rgba(0, 0, 0, 0.1)',
                'margin-bottom': '16px'
            });

            // Style the grid body
            grid.wrapper.find('.grid-body').css({
                'border-top': `2px solid ${STYLE.table_border}`
            });
        });
    }, 200);
}

// ---------------------------------------------------------
// STATUS BADGE STYLING
// ---------------------------------------------------------
function apply_status_badge(frm) {
    setTimeout(() => {
        const status = frm.doc.status || frm.doc.workflow_state || 'Draft';
        const statusConfig = {
            'Draft': { color: '#2563eb', bg: '#dbeafe', icon: '📝' },
            'Submitted': { color: '#065f46', bg: '#d1fae5', icon: '✅' },
            'Approved': { color: '#065f46', bg: '#d1fae5', icon: '✅' },
            'Cancelled': { color: '#991b1b', bg: '#fee2e2', icon: '❌' },
            'Rejected': { color: '#991b1b', bg: '#fee2e2', icon: '❌' },
            'Pending': { color: '#d97706', bg: '#fef3c7', icon: '⏳' }
        };

        const config = statusConfig[status] || { color: '#6b7280', bg: '#f3f4f6', icon: '📄' };

        $('.custom-status-badge').remove();
        const badge = $(`
            <div class="custom-status-badge"
                style="display: inline-flex;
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
                letter-spacing: 0.3px;
                animation: fadeIn 0.5s ease;">
                <span>${config.icon}</span>
                <span>${status.toUpperCase()}</span>
            </div>
        `);

        const title = $('.page-title');
        if (title.length && !title.find('.custom-status-badge').length) {
            title.append(badge);
        }

        // Enhanced page header styling
        $('.page-head').css({
            'border-bottom': `4px solid ${config.color}`,
            'box-shadow': `0 4px 12px ${config.color}20`,
            'background': `linear-gradient(135deg, ${config.bg} 0%, #ffffff 100%)`
        });
    }, 400);
}

// ---------------------------------------------------------
// READ-ONLY MODE BANNER (Optional)
// ---------------------------------------------------------
function apply_readonly_banner(frm) {
    if (!FORM_CONFIG.READ_ONLY_MODE || !FORM_CONFIG.SHOW_READONLY_BANNER) return;
    
    setTimeout(() => {
        $('.readonly-banner').remove();
        const banner = $(`
            <div class="readonly-banner" 
                style="width: 100%;
                background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
                color: #0369a1;
                padding: 14px 20px;
                border-radius: 10px;
                margin-top: 12px;
                font-size: 14px;
                font-weight: 600;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                box-shadow: 0 4px 12px rgba(3, 105, 161, 0.15);
                border: 2px solid #0369a140;
                animation: slideDown 0.5s ease;">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <i class="fa fa-lock" style="font-size: 18px;"></i>
                    <span>This document is <strong>system-generated</strong> and <strong>read-only</strong>.</span>
                </div>
                <div style="display: flex; align-items: center; gap: 6px; font-size: 12px; opacity: 0.9;">
                    <i class="fa fa-shield-alt"></i>
                    <span>Protected</span>
                </div>
            </div>
        `);
        $('.page-head').after(banner);

        // Add CSS animation
        if (!$('#custom-animations').length) {
            $('head').append(`
                <style id="custom-animations">
                    @keyframes fadeIn {
                        from { opacity: 0; transform: scale(0.95); }
                        to { opacity: 1; transform: scale(1); }
                    }
                    @keyframes slideDown {
                        from { opacity: 0; transform: translateY(-10px); }
                        to { opacity: 1; transform: translateY(0); }
                    }
                </style>
            `);
        }
    }, 300);
}

console.log("✅ Universal Form Styling System Loaded — Reusable & Customizable");