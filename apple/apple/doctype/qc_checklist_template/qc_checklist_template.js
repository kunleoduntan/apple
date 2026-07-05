// Copyright (c) 2025, Value Impacts Consulting and contributors
// For license information, please see license.txt

frappe.ui.form.on('QC Checklist Template', {
	refresh: function(frm) {
		if (frm.doc.docstatus === 0) {
			frm.add_custom_button(__('Add Standard Parameters'), function() {
				add_standard_parameters(frm);
			});
		}
	}
});

function add_standard_parameters(frm) {
	let dialog = new frappe.ui.Dialog({
		title: __('Add Standard QC Parameters'),
		fields: [
			{
				fieldtype: 'Select',
				fieldname: 'parameter_set',
				label: __('Parameter Set'),
				options: [
					'',
					'Visual Inspection',
					'Dimensional Check',
					'Material Testing',
					'Performance Testing'
				],
				reqd: 1
			}
		],
		primary_action_label: __('Add'),
		primary_action: function(values) {
			let parameters = get_standard_parameters(values.parameter_set);
			
			parameters.forEach(param => {
				let row = frm.add_child('items');
				row.parameter = param.parameter;
				row.acceptance_criteria = param.criteria;
				row.severity = param.severity;
				row.measurement_method = param.method;
			});
			
			frm.refresh_field('items');
			dialog.hide();
		}
	});
	
	dialog.show();
}

function get_standard_parameters(set_name) {
	const parameter_sets = {
		'Visual Inspection': [
			{parameter: 'Surface Finish', criteria: 'No scratches or dents', severity: 'Major', method: 'Visual'},
			{parameter: 'Color Match', criteria: 'Matches approved sample', severity: 'Minor', method: 'Visual'},
			{parameter: 'Cleanliness', criteria: 'Free from dirt and debris', severity: 'Major', method: 'Visual'}
		],
		'Dimensional Check': [
			{parameter: 'Length', criteria: 'Within ±0.5mm tolerance', severity: 'Critical', method: 'Measurement'},
			{parameter: 'Width', criteria: 'Within ±0.5mm tolerance', severity: 'Critical', method: 'Measurement'},
			{parameter: 'Weight', criteria: 'Within ±2% tolerance', severity: 'Major', method: 'Measurement'}
		],
		'Material Testing': [
			{parameter: 'Hardness', criteria: 'Within specified range', severity: 'Critical', method: 'Test'},
			{parameter: 'Tensile Strength', criteria: 'Meets minimum spec', severity: 'Critical', method: 'Test'},
			{parameter: 'Chemical Composition', criteria: 'Matches specification', severity: 'Critical', method: 'Sample'}
		],
		'Performance Testing': [
			{parameter: 'Functionality', criteria: 'All functions operate correctly', severity: 'Critical', method: 'Test'},
			{parameter: 'Durability', criteria: 'Passes stress test', severity: 'Major', method: 'Test'},
			{parameter: 'Safety', criteria: 'Meets safety standards', severity: 'Critical', method: 'Test'}
		]
	};
	
	return parameter_sets[set_name] || [];
}
