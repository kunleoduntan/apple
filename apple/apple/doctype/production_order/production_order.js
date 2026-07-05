// apple/production_order/production_order.js
// Full client-side logic for the Production Order DocType

frappe.ui.form.on("Production Order", {

    // ─────────────────────────────────────────────
    //  FORM SETUP
    // ─────────────────────────────────────────────

    setup(frm) {
        // Filter BOM by the selected finished item
        frm.set_query("bom", function () {
            return {
                filters: {
                    item: frm.doc.finished_item,
                    is_active: 1,
                    docstatus: 1,
                },
            };
        });
    },

    refresh(frm) {
        apple.production_order.setup_indicators(frm);
        apple.production_order.setup_custom_buttons(frm);
        apple.production_order.lock_fields_after_submit(frm);
    },

    // ─────────────────────────────────────────────
    //  BOM / ITEM CHANGE → POPULATE MATERIALS
    // ─────────────────────────────────────────────

    bom(frm) {
        if (frm.doc.bom && frm.doc.required_qty) {
            apple.production_order.load_bom_items(frm);
        }
    },

    required_qty(frm) {
        if (frm.doc.bom && frm.doc.required_qty) {
            apple.production_order.load_bom_items(frm);
        }
        apple.production_order.recalculate(frm);
    },

    actual_output_qty(frm) {
        apple.production_order.recalculate(frm);
    },

    finished_item(frm) {
        // Clear BOM when item changes so user picks a matching one
        if (frm.doc.bom) {
            frm.set_value("bom", "");
        }
    },

    source_warehouse(frm) {
        // Refresh valuation rates if materials are already loaded
        if (frm.doc.materials && frm.doc.materials.length) {
            apple.production_order.refresh_valuation_rates(frm);
        }
    },

    // ─────────────────────────────────────────────
    //  QUALITY STATUS
    // ─────────────────────────────────────────────

    quality_status(frm) {
        const status = frm.doc.quality_status;
        if (status === "Rejected") {
            frappe.msgprint({
                title: __("Quality Rejected"),
                message: __("This batch has been rejected. Please review quality remarks before proceeding."),
                indicator: "red",
            });
        }
    },
});

// ─────────────────────────────────────────────
//  MATERIALS CHILD TABLE
// ─────────────────────────────────────────────

frappe.ui.form.on("Production BOM Item", {
    actual_qty(frm, cdt, cdn) {
        apple.production_order.recalculate_row(frm, cdt, cdn);
        apple.production_order.recalculate(frm);
    },

    valuation_rate(frm, cdt, cdn) {
        apple.production_order.recalculate_row(frm, cdt, cdn);
        apple.production_order.recalculate(frm);
    },

    required_qty(frm, cdt, cdn) {
        apple.production_order.recalculate_row(frm, cdt, cdn);
        apple.production_order.recalculate(frm);
    },

    item_code(frm, cdt, cdn) {
        const row = locals[cdt][cdn];
        if (row.item_code && frm.doc.source_warehouse) {
            // Fetch live valuation rate from the server
            frappe.db.get_value(
                "Bin",
                { item_code: row.item_code, warehouse: frm.doc.source_warehouse },
                "valuation_rate",
                (r) => {
                    if (r && r.valuation_rate) {
                        frappe.model.set_value(cdt, cdn, "valuation_rate", r.valuation_rate);
                    }
                }
            );
        }
    },
});

// ─────────────────────────────────────────────
//  ATTRIBUTABLE COSTS CHILD TABLE
// ─────────────────────────────────────────────

frappe.ui.form.on("Production Attributable Cost", {
    amount(frm) {
        apple.production_order.recalculate(frm);
    },
    attributable_costs_remove(frm) {
        apple.production_order.recalculate(frm);
    },
});

// ─────────────────────────────────────────────
//  ALLOCATION MATRIX CHILD TABLE
// ─────────────────────────────────────────────

frappe.ui.form.on("Production Cost Allocation", {
    weight(frm) {
        apple.production_order.recalculate_allocation(frm);
    },
    allocation_basis(frm) {
        apple.production_order.recalculate_allocation(frm);
    },
    cost_type_filter(frm) {
        apple.production_order.recalculate_allocation(frm);
    },
    cost_allocations_remove(frm) {
        apple.production_order.recalculate_allocation(frm);
    },
});


// ─────────────────────────────────────────────
//  NAMESPACE
// ─────────────────────────────────────────────

var apple = apple || {};
apple.production_order = {

    // ── Load BOM items from server ─────────────────────────────────────────
    load_bom_items(frm) {
        frappe.call({
            method: "apple.apple.production_order.production_order.fetch_bom_items",
            args: {
                bom:              frm.doc.bom,
                required_qty:     frm.doc.required_qty,
                source_warehouse: frm.doc.source_warehouse,
            },
            callback: function(r) {
                if (r.message) {
                    frm.clear_table("materials");
                    r.message.forEach(function(item) {
                        var row = frm.add_child("materials");
                        Object.assign(row, item);
                    });
                    frm.refresh_field("materials");
                    apple.production_order.recalculate(frm);
                    frappe.show_alert({
                        message: __("BOM items loaded and scaled to {0} units.", [frm.doc.required_qty]),
                        indicator: "green",
                    });
                }
            },
        });
    },

    // ── Refresh valuation rates when warehouse changes ──────────────────────
    refresh_valuation_rates(frm) {
        frm.doc.materials.forEach(function(row) {
            frappe.db.get_value(
                "Bin",
                { item_code: row.item_code, warehouse: frm.doc.source_warehouse },
                "valuation_rate",
                function(r) {
                    if (r && r.valuation_rate) {
                        frappe.model.set_value(
                            row.doctype, row.name, "valuation_rate", r.valuation_rate
                        );
                    }
                }
            );
        });
    },

    // ── Recalculate a single materials row client-side ──────────────────────
    recalculate_row: function(frm, cdt, cdn) {
        var row = locals[cdt][cdn];
        var required = flt(row.required_qty);
        var actual   = flt(row.actual_qty);
        var rate     = flt(row.valuation_rate);

        frappe.model.set_value(cdt, cdn, "variance_qty",  actual - required);
        frappe.model.set_value(cdt, cdn, "expected_cost", required * rate);
        frappe.model.set_value(cdt, cdn, "actual_cost",   actual * rate);
        frappe.model.set_value(cdt, cdn, "cost_variance", (actual * rate) - (required * rate));
    },

    // ── Recalculate allocation matrix client-side ───────────────────────────
    recalculate_allocation: function(frm) {
        var total_attr = 0;
        if (frm.doc.attributable_costs) {
            total_attr = frm.doc.attributable_costs.reduce(function(s, r) {
                return s + flt(r.amount);
            }, 0);
        }

        // Group rows by their cost_type_filter
        var pools = {};
        if (frm.doc.cost_allocations) {
            frm.doc.cost_allocations.forEach(function(row) {
                var key = (row.cost_type_filter || "").trim() || "__ALL__";
                if (!pools[key]) pools[key] = [];
                pools[key].push(row);
            });
        }

        Object.keys(pools).forEach(function(key) {
            var rows = pools[key];
            var pool_amount;
            if (key === "__ALL__") {
                pool_amount = total_attr;
            } else {
                var types = key.split(",").map(function(t) { return t.trim(); });
                pool_amount = 0;
                if (frm.doc.attributable_costs) {
                    pool_amount = frm.doc.attributable_costs.reduce(function(s, r) {
                        return s + (types.includes(r.cost_type) ? flt(r.amount) : 0);
                    }, 0);
                }
            }

            var total_weight = rows.reduce(function(s, r) {
                return s + flt(r.weight);
            }, 0);
            
            rows.forEach(function(row) {
                var pct = total_weight ? (flt(row.weight) / total_weight) * 100 : 0;
                frappe.model.set_value(row.doctype, row.name, "weight_percent",  pct);
                frappe.model.set_value(row.doctype, row.name, "allocated_amount", (pct / 100) * pool_amount);
            });
        });
    },

    // ── Full form-level recalculation ───────────────────────────────────────
    recalculate: function(frm) {
        var expected_rm  = 0;
        var actual_rm    = 0;
        var total_attr   = 0;

        if (frm.doc.materials) {
            frm.doc.materials.forEach(function(row) {
                expected_rm += flt(row.expected_cost);
                actual_rm   += flt(row.actual_cost);
            });
        }

        if (frm.doc.attributable_costs) {
            frm.doc.attributable_costs.forEach(function(row) {
                total_attr += flt(row.amount);
            });
        }

        var total_production = actual_rm + total_attr;
        var actual_out = flt(frm.doc.actual_output_qty);
        var planned    = flt(frm.doc.required_qty);

        frm.set_value("expected_rm_cost",        expected_rm);
        frm.set_value("actual_rm_cost",          actual_rm);
        frm.set_value("rm_cost_variance",        actual_rm - expected_rm);
        frm.set_value("total_attributable_cost", total_attr);
        frm.set_value("total_production_cost",   total_production);
        frm.set_value("cost_per_unit",           actual_out ? total_production / actual_out : 0);
        frm.set_value("yield_percent",           planned ? (actual_out / planned) * 100 : 0);
        frm.set_value("yield_variance",          actual_out - planned);

        // Also recompute allocations when totals change
        apple.production_order.recalculate_allocation(frm);
    },

    // ── Status indicators ───────────────────────────────────────────────────
    setup_indicators: function(frm) {
        var color_map = {
            "Draft":               "grey",
            "In Progress":         "blue",
            "Quality Check":       "orange",
            "Completed":           "green",
            "Cancelled":           "red",
        };
        var color = color_map[frm.doc.status] || "grey";
        frm.page.set_indicator(frm.doc.status, color);
    },

    // ── Custom action buttons ───────────────────────────────────────────────
    setup_custom_buttons: function(frm) {
        if (frm.doc.docstatus === 0) {
            // Load/Reload BOM Items button
            if (frm.doc.bom && frm.doc.required_qty) {
                frm.add_custom_button(__("Load BOM Items"), function() {
                    apple.production_order.load_bom_items(frm);
                }, __("Actions"));
            }

            // Move to Quality Check
            if (frm.doc.status === "In Progress") {
                frm.add_custom_button(__("Submit for Quality Check"), function() {
                    frm.set_value("status", "Quality Check");
                    frm.save();
                }, __("Actions"));
            }

            // Mark In Progress
            if (frm.doc.status === "Draft") {
                frm.add_custom_button(__("Start Production"), function() {
                    frm.set_value("status", "In Progress");
                    frm.save();
                }, __("Actions"));
            }
        }

        // View linked stock entries
        if (frm.doc.manufacture_entry) {
            frm.add_custom_button(__("View Manufacture Entry"), function() {
                frappe.set_route("Form", "Stock Entry", frm.doc.manufacture_entry);
            }, __("Links"));
        }

        if (frm.doc.material_transfer_entry) {
            frm.add_custom_button(__("View Material Transfer"), function() {
                frappe.set_route("Form", "Stock Entry", frm.doc.material_transfer_entry);
            }, __("Links"));
        }
    },

    // ── Lock non-editable fields post-submit ────────────────────────────────
    lock_fields_after_submit: function(frm) {
        if (frm.doc.docstatus === 1) {
            // Fields that must remain read-only once submitted
            ["finished_item", "bom", "required_qty", "source_warehouse", "target_warehouse"].forEach(
                function(field) {
                    frm.set_df_property(field, "read_only", 1);
                }
            );
        }
    },
};