# Copyright (c) 2026, Value Impacts Consulting and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import flt, nowdate


class ProductionOrder(Document):

    # ─────────────────────────────────────────────
    #  VALIDATION
    # ─────────────────────────────────────────────

    def validate(self):
        self._validate_quantities()
        self._fetch_valuation_rates()
        self._recalculate_materials()
        self._recalculate_attributable_costs()
        self._recalculate_allocation_matrix()
        self._recalculate_summary()

    def _validate_quantities(self):
        if flt(self.required_qty) <= 0:
            frappe.throw(_("Planned Output Qty must be greater than zero."))

        if self.actual_output_qty and flt(self.actual_output_qty) < 0:
            frappe.throw(_("Actual Output Qty cannot be negative."))

        for row in self.materials:
            if flt(row.required_qty) <= 0:
                frappe.throw(
                    _("Row {0}: Required Qty for {1} must be greater than zero.").format(
                        row.idx, row.item_code
                    )
                )
            if row.actual_qty and flt(row.actual_qty) < 0:
                frappe.throw(
                    _("Row {0}: Actual Qty for {1} cannot be negative.").format(
                        row.idx, row.item_code
                    )
                )

    def _fetch_valuation_rates(self):
        """
        Auto-populate valuation_rate on materials rows from the stock ledger
        if the field is blank. Does not overwrite a manually set rate.
        """
        for row in self.materials:
            if not flt(row.valuation_rate) and row.item_code and self.source_warehouse:
                rate = self._get_item_valuation_rate(row.item_code, self.source_warehouse)
                if rate:
                    row.valuation_rate = rate

    def _get_item_valuation_rate(self, item_code, warehouse):
        """
        Return the latest valuation rate from the stock ledger for this
        item + warehouse combination.
        """
        result = frappe.db.sql(
            """
            SELECT valuation_rate
            FROM `tabStock Ledger Entry`
            WHERE item_code = %s
              AND warehouse = %s
              AND is_cancelled = 0
            ORDER BY posting_date DESC, posting_time DESC
            LIMIT 1
            """,
            (item_code, warehouse),
            as_dict=True,
        )
        if result:
            return flt(result[0].valuation_rate)
        return 0.0

    def _recalculate_materials(self):
        """
        For every BOM item row compute:
          variance_qty   = actual_qty - required_qty
          expected_cost  = required_qty × valuation_rate
          actual_cost    = actual_qty  × valuation_rate
          cost_variance  = actual_cost - expected_cost
        """
        for row in self.materials:
            required = flt(row.required_qty)
            actual   = flt(row.actual_qty)
            rate     = flt(row.valuation_rate)

            row.variance_qty   = actual - required
            row.expected_cost  = required * rate
            row.actual_cost    = actual * rate
            row.cost_variance  = row.actual_cost - row.expected_cost

    def _recalculate_attributable_costs(self):
        """
        Mark each cost row is_allocated = 0 by default.
        Summation is done in _recalculate_summary.
        """
        for row in self.attributable_costs:
            if not flt(row.amount):
                row.amount = 0.0
            row.is_allocated = 0

    def _recalculate_allocation_matrix(self):
        """
        Given the allocation rows and the total attributable cost pool:
        1. Determine which cost types each allocation row applies to.
        2. Sum weights per row.
        3. Compute weight_percent and allocated_amount.
        """
        total_attributable = sum(flt(r.amount) for r in self.attributable_costs)

        if not self.cost_allocations:
            return

        # Group allocations by cost_type_filter to compute weights per pool
        # When cost_type_filter is blank, the row applies to the full cost pool
        pools = {}  # key: frozenset of cost types (or "ALL"), value: list of rows

        for row in self.cost_allocations:
            filter_val = (row.cost_type_filter or "").strip()
            if filter_val:
                key = filter_val
            else:
                key = "__ALL__"
            pools.setdefault(key, []).append(row)

        for key, rows in pools.items():
            # Determine the cost sub-pool this group of rows should allocate
            if key == "__ALL__":
                pool_amount = total_attributable
            else:
                cost_types = [ct.strip() for ct in key.split(",")]
                pool_amount = sum(
                    flt(r.amount)
                    for r in self.attributable_costs
                    if r.cost_type in cost_types
                )

            total_weight = sum(flt(r.weight) for r in rows)

            for row in rows:
                weight = flt(row.weight)
                if total_weight:
                    row.weight_percent  = (weight / total_weight) * 100
                    row.allocated_amount = (weight / total_weight) * pool_amount
                else:
                    row.weight_percent   = 0.0
                    row.allocated_amount = 0.0

        # Mark costs as allocated
        for cost_row in self.attributable_costs:
            cost_row.is_allocated = 1

    def _recalculate_summary(self):
        """
        Roll up all computed values into the parent-level summary fields.
        """
        expected_rm_cost   = 0.0
        actual_rm_cost     = 0.0
        total_attr_cost    = 0.0

        for row in self.materials:
            expected_rm_cost = expected_rm_cost + flt(row.expected_cost)
            actual_rm_cost   = actual_rm_cost   + flt(row.actual_cost)

        for cost in self.attributable_costs:
            total_attr_cost = total_attr_cost + flt(cost.amount)

        self.expected_rm_cost       = expected_rm_cost
        self.actual_rm_cost         = actual_rm_cost
        self.rm_cost_variance       = actual_rm_cost - expected_rm_cost
        self.total_attributable_cost = total_attr_cost
        self.total_production_cost  = actual_rm_cost + total_attr_cost

        planned  = flt(self.required_qty)
        actual   = flt(self.actual_output_qty)

        if planned:
            self.yield_percent  = (actual / planned) * 100
        else:
            self.yield_percent  = 0.0

        self.yield_variance = actual - planned

        if actual:
            self.cost_per_unit = self.total_production_cost / actual
        else:
            self.cost_per_unit = 0.0

    # ─────────────────────────────────────────────
    #  BEFORE SUBMIT
    # ─────────────────────────────────────────────

    def before_submit(self):
        self._validate_for_submission()

    def _validate_for_submission(self):
        if self.quality_status not in ("Approved", "Conditional Approval"):
            frappe.throw(
                _(
                    "Quality Status must be 'Approved' or 'Conditional Approval' before "
                    "submitting the Production Order."
                )
            )
        if not flt(self.actual_output_qty):
            frappe.throw(_("Actual Output Qty must be set before submitting."))

        # Validate every material row has actual_qty filled
        for row in self.materials:
            if not flt(row.actual_qty):
                frappe.throw(
                    _(
                        "Row {0}: Actual Qty for {1} must be filled before submission."
                    ).format(row.idx, row.item_code)
                )

    # ─────────────────────────────────────────────
    #  ON SUBMIT — CREATE STOCK ENTRIES
    # ─────────────────────────────────────────────

    def on_submit(self):
        self._create_material_transfer()
        self._create_manufacture_entry()
        self.db_set("status", "Completed")

    def _create_material_transfer(self):
        """
        Stock Entry Type: Material Transfer for Manufacture
        Moves actual_qty of each raw material from source_warehouse
        to the WIP warehouse (we use source as WIP here for simplicity,
        but callers can customise this via a Production Settings DocType).
        """
        se = frappe.new_doc("Stock Entry")
        se.stock_entry_type  = "Material Transfer for Manufacture"
        se.company           = self.company
        se.posting_date      = nowdate()
        se.production_order  = self.name

        for row in self.materials:
            actual_qty = flt(row.actual_qty)
            if not actual_qty:
                continue
            item_row                = se.append("items", {})
            item_row.item_code      = row.item_code
            item_row.qty            = actual_qty
            item_row.uom            = row.uom
            item_row.s_warehouse    = self.source_warehouse
            item_row.t_warehouse    = self.source_warehouse  # WIP — adjust per site
            item_row.basic_rate     = flt(row.valuation_rate)
            item_row.allow_zero_valuation_rate = 0

        se.insert(ignore_permissions=True)
        se.submit()
        self.db_set("material_transfer_entry", se.name)
        frappe.msgprint(
            _("Material Transfer Entry <b>{0}</b> created.").format(se.name),
            alert=True,
        )

    def _create_manufacture_entry(self):
        """
        Stock Entry Type: Manufacture
        - Deducts each raw material from source_warehouse at its valuation rate.
        - Adds finished good to target_warehouse with the OVERRIDDEN valuation rate
          (total_production_cost / actual_output_qty) — this is the critical step
          that makes FG valuation reflect true production cost, not BOM standard cost.
        """
        se = frappe.new_doc("Stock Entry")
        se.stock_entry_type  = "Manufacture"
        se.company           = self.company
        se.posting_date      = nowdate()
        se.production_order  = self.name

        # ── Finished Good row ──────────────────────────────────────────────
        fg_row                 = se.append("items", {})
        fg_row.item_code       = self.finished_item
        fg_row.qty             = flt(self.actual_output_qty)
        fg_row.t_warehouse     = self.target_warehouse
        fg_row.is_finished_item = 1

        # Override the valuation rate with true cost per unit
        if flt(self.actual_output_qty):
            true_rate             = flt(self.total_production_cost) / flt(self.actual_output_qty)
            fg_row.basic_rate     = true_rate
            fg_row.basic_amount   = flt(self.total_production_cost)
            fg_row.allow_zero_valuation_rate = 0

        # ── Raw Material rows ──────────────────────────────────────────────
        for row in self.materials:
            actual_qty = flt(row.actual_qty)
            if not actual_qty:
                continue
            rm_row                = se.append("items", {})
            rm_row.item_code      = row.item_code
            rm_row.qty            = actual_qty
            rm_row.uom            = row.uom
            rm_row.s_warehouse    = self.source_warehouse
            rm_row.basic_rate     = flt(row.valuation_rate)
            rm_row.basic_amount   = flt(row.actual_cost)
            rm_row.is_finished_item = 0

        se.insert(ignore_permissions=True)
        se.submit()
        self.db_set("manufacture_entry", se.name)
        frappe.msgprint(
            _("Manufacture Stock Entry <b>{0}</b> created. FG valuation rate = ₦{1:.2f}").format(
                se.name, flt(self.cost_per_unit)
            ),
            alert=True,
        )

    # ─────────────────────────────────────────────
    #  ON CANCEL
    # ─────────────────────────────────────────────

    def on_cancel(self):
        self._cancel_linked_stock_entries()
        self.db_set("status", "Cancelled")

    def _cancel_linked_stock_entries(self):
        for field in ("manufacture_entry", "material_transfer_entry"):
            entry_name = self.get(field)
            if entry_name:
                try:
                    se = frappe.get_doc("Stock Entry", entry_name)
                    if se.docstatus == 1:
                        se.cancel()
                        frappe.msgprint(
                            _("Stock Entry <b>{0}</b> cancelled.").format(entry_name),
                            alert=True,
                        )
                except Exception as e:
                    frappe.log_error(
                        message=str(e),
                        title=f"Failed to cancel Stock Entry {entry_name}",
                    )


# ─────────────────────────────────────────────────────────────────────────────
#  WHITELISTED HELPERS (called from JS)
# ─────────────────────────────────────────────────────────────────────────────


@frappe.whitelist()
def fetch_bom_items(bom, required_qty, source_warehouse=None):
    """
    Given a BOM and a planned output quantity, return the scaled list of
    raw materials so the JS can populate the materials child table.
    """
    if not bom or not required_qty:
        return []

    required_qty = flt(required_qty)

    bom_doc = frappe.get_doc("BOM", bom)
    bom_base_qty = flt(bom_doc.quantity) or 1.0
    scale_factor  = required_qty / bom_base_qty

    items = []
    for item in bom_doc.items:
        scaled_qty = flt(item.qty) * scale_factor

        # Try to get live valuation rate
        valuation_rate = 0.0
        if source_warehouse:
            result = frappe.db.sql(
                """
                SELECT valuation_rate
                FROM `tabStock Ledger Entry`
                WHERE item_code = %s
                  AND warehouse = %s
                  AND is_cancelled = 0
                ORDER BY posting_date DESC, posting_time DESC
                LIMIT 1
                """,
                (item.item_code, source_warehouse),
                as_dict=True,
            )
            if result:
                valuation_rate = flt(result[0].valuation_rate)

        # Fallback: use BOM item rate
        if not valuation_rate:
            valuation_rate = flt(item.rate)

        items.append(
            {
                "item_code":      item.item_code,
                "item_name":      item.item_name,
                "uom":            item.uom or item.stock_uom,
                "required_qty":   scaled_qty,
                "actual_qty":     0.0,
                "valuation_rate": valuation_rate,
                "expected_cost":  scaled_qty * valuation_rate,
                "actual_cost":    0.0,
                "variance_qty":   0.0,
                "cost_variance":  0.0,
            }
        )

    return items
