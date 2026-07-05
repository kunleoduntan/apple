// Client Script for a specific DocType
// Go to: Customize Form > Client Script

frappe.ui.form.on('DocType', {
    refresh: function(frm) {
        // Add custom button to save multiple records
        frm.add_custom_button(__('Create Multiple Records'), function() {
            create_multiple_records_dialog(frm);
        });
    }
});

function create_multiple_records_dialog(frm) {
    let dialog = new frappe.ui.Dialog({
        title: __('Create Multiple Records'),
        fields: [
            {
                fieldname: 'records_data',
                fieldtype: 'Code',
                label: __('Records Data (JSON)'),
                description: __('Enter JSON array of records'),
                options: 'JSON',
                reqd: 1
            },
            {
                fieldname: 'doctype',
                fieldtype: 'Link',
                label: __('DocType'),
                options: 'DocType',
                reqd: 1,
                default: frm.doctype
            }
        ],
        primary_action_label: __('Create Records'),
        primary_action: function(values) {
            try {
                let records = JSON.parse(values.records_data);
                
                frappe.call({
                    method: 'apple.api,save_multiple_records.save_multiple_records',
                    args: {
                        doctype: values.doctype,
                        records: records
                    },
                    freeze: true,
                    freeze_message: __('Creating records...'),
                    callback: function(r) {
                        if (r.message && r.message.success) {
                            frappe.msgprint({
                                title: __('Success'),
                                message: r.message.message,
                                indicator: 'green'
                            });
                            dialog.hide();
                            frm.reload_doc();
                        } else {
                            frappe.msgprint({
                                title: __('Error'),
                                message: r.message.message || __('Failed to create records'),
                                indicator: 'red'
                            });
                        }
                    },
                    error: function(r) {
                        frappe.msgprint({
                            title: __('Error'),
                            message: __('An error occurred while creating records'),
                            indicator: 'red'
                        });
                    }
                });
            } catch(e) {
                frappe.msgprint({
                    title: __('Invalid JSON'),
                    message: __('Please enter valid JSON data'),
                    indicator: 'red'
                });
            }
        }
    });
    
    dialog.show();
}

// Alternative: Programmatic way to save multiple records
function save_multiple_records_programmatic(doctype, records_array) {
    frappe.call({
        method: 'apple.api,save_multiple_records.api.bulk_create_documents',
        args: {
            doctype: doctype,
            records: records_array
        },
        callback: function(r) {
            if (r.message) {
                console.log('Created:', r.message.success_count);
                console.log('Failed:', r.message.failed_count);
                
                if (r.message.failed.length > 0) {
                    console.log('Failed records:', r.message.failed);
                }
            }
        }
    });
}

// Example usage in button click
frappe.ui.form.on('DocType', {
    custom_bulk_create: function(frm) {
        let records = [
            {
                field1: 'value1',
                field2: 'value2'
            },
            {
                field1: 'value3',
                field2: 'value4'
            }
        ];
        
        save_multiple_records_programmatic('DocType', records);
    }
});