# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt

from __future__ import unicode_literals

import frappe
from frappe.model.document import Document
from frappe import _


class BOMConfigurator(Document):

	def validate(self):
		self.validate_finished_product()
		self.fetch_material_rates()
		self.calculate_amounts()
		self.calculate_costing()
		self.calculate_selling_price()

	def validate_finished_product(self):
		if self.product:
			item = frappe.get_doc("Item", self.product)
			if not item.is_stock_item:
				frappe.throw(_("Selected item {0} must be a stock item").format(self.product))

	def fetch_material_rates(self):
		for material in self.raw_materials:
			if not material.rate:
				material.rate = get_material_rate(item_code=material.item, warehouse=material.warehouse, cost_basis=self.cost_basis)

			if not material.uom:
				item = frappe.get_doc("Item", material.item)
				material.uom = item.stock_uom

	def calculate_amounts(self):
		for material in self.raw_materials:
			if material.qty_per_unit and material.rate:
				material.amount = material.qty_per_unit * material.rate

		for labour in self.labour_lines:
			if labour.hours_per_unit and labour.hourly_rate:
				labour.amount = labour.hours_per_unit * labour.hourly_rate

		for overhead in self.overhead_lines:
			if overhead.basis == "per_unit":
				overhead.amount = overhead.value

		for subcontract in self.subcontract_lines:
			if subcontract.rate:
				subcontract.amount = subcontract.rate

	def calculate_costing(self):
		yield_qty = self.yield_per_run or 1
		wastage_multiplier = 1 + (self.wastage_percentage or 0) / 100

		material_total = sum([
			(d.qty_per_unit * d.rate * (1 + (d.wastage_pct or 0) / 100))
			for d in self.raw_materials
		]) * wastage_multiplier

		self.material_cost_per_unit = material_total / yield_qty

		labour_total = sum([d.amount or 0 for d in self.labour_lines])
		self.labour_cost_per_unit = labour_total / yield_qty

		total_labour_hours = sum([d.hours_per_unit or 0 for d in self.labour_lines])

		overhead_total = 0
		for overhead in self.overhead_lines:
			if overhead.basis == "per_unit":
				overhead_total += overhead.value or 0
			elif overhead.basis == "per_hour":
				overhead.amount = (overhead.value or 0) * total_labour_hours
				overhead_total += overhead.amount
			elif overhead.basis == "percent_of_materials":
				overhead.amount = (overhead.value or 0) / 100 * material_total
				overhead_total += overhead.amount

		self.overhead_cost_per_unit = overhead_total / yield_qty

		subcontract_total = sum([d.amount or 0 for d in self.subcontract_lines])
		self.subcontract_cost_per_unit = subcontract_total / yield_qty

		self.total_cost_per_unit = (
			self.material_cost_per_unit +
			self.labour_cost_per_unit +
			self.overhead_cost_per_unit +
			self.subcontract_cost_per_unit
		)

	def calculate_selling_price(self):
		if self.total_cost_per_unit and self.sales_margin_percent:
			self.suggested_selling_price = self.total_cost_per_unit * (1 + self.sales_margin_percent / 100)
		else:
			self.suggested_selling_price = self.total_cost_per_unit

	def on_submit(self):
		self.status = "Active"
		self.save()

	def on_cancel(self):
		self.status = "Inactive"
		self.save()


@frappe.whitelist()
def get_material_rate(item_code, warehouse=None, cost_basis="Standard"):
	"""Public API called by class and client"""
	rate = 0

	if cost_basis == "Standard":
		rate = frappe.db.get_value("Item Price", {
			"item_code": item_code,
			"price_list": frappe.db.get_single_value("Buying Settings", "buying_price_list")
		}, "price_list_rate")

		if not rate:
			rate = frappe.db.get_value("Item", item_code, "standard_rate")

	elif cost_basis == "Average":
		rate = frappe.db.sql("""
			SELECT AVG(valuation_rate)
			FROM `tabStock Ledger Entry`
			WHERE item_code = %s
			AND valuation_rate > 0
			AND is_cancelled = 0
		""", item_code)[0][0] or 0

	elif cost_basis == "Landed":
		rr = frappe.db.sql("""
			SELECT rate
			FROM `tabPurchase Receipt Item`
			WHERE item_code = %s
			AND docstatus = 1
			ORDER BY creation DESC
			LIMIT 1
		""", item_code)
		rate = rr[0][0] if rr else 0

	return rate or 0


@frappe.whitelist()
def create_production_from_bom(bom_name, planned_qty=1):
	"""Create Production document from BOM Configurator"""
	bom = frappe.get_doc("BOM Configurator", bom_name)
	
	if bom.docstatus != 1:
		frappe.throw(_("BOM must be submitted before creating Production"))
	
	# Create new Production document
	production = frappe.new_doc("Production")
	production.bom_configurator = bom_name
	production.company = bom.company
	production.finished_item = bom.product
	production.uom = bom.unit_of_measure
	production.planned_qty = planned_qty
	
	# Copy materials
	for material in bom.raw_materials:
		production.append("materials", {
			"item": material.item,
			"item_name": material.item_name,
			"uom": material.uom,
			"qty_per_unit": material.qty_per_unit,
			"qty_required": material.qty_per_unit * planned_qty,
			"rate": material.rate,
			"amount": material.qty_per_unit * planned_qty * material.rate,
			"warehouse": material.warehouse,
			"allow_substitution": material.allow_substitution
		})
	
	# Copy labour
	for labour in bom.labour_lines:
		production.append("labour", {
			"role_or_operation": labour.role_or_operation,
			"hours_per_unit": labour.hours_per_unit,
			"hours_total": labour.hours_per_unit * planned_qty,
			"hourly_rate": labour.hourly_rate,
			"amount": labour.hours_per_unit * planned_qty * labour.hourly_rate
		})
	
	# Copy overhead
	for overhead in bom.overhead_lines:
		production.append("overhead", {
			"description": overhead.description,
			"basis": overhead.basis,
			"value": overhead.value,
			"amount": overhead.amount * planned_qty if overhead.basis == "per_unit" else overhead.amount
		})
	
	# Copy stages
	for stage in bom.stages:
		production.append("stages", {
			"stage_name": stage.stage_name,
			"sequence": stage.sequence,
			"planned_qty": planned_qty,
			"expected_yield_pct": stage.expected_yield_pct,
			"expected_lead_time": stage.expected_lead_time,
			"qc_checklist_template": stage.qc_checklist_template,
			"status": "Not Started"
		})
	
	production.insert()
	
	return production.name


@frappe.whitelist()
def get_bom_cost_breakdown(bom_name):
	"""Get detailed cost breakdown for reporting/analysis"""
	bom = frappe.get_doc("BOM Configurator", bom_name)
	
	breakdown = {
		"materials": [
			{
				"item": d.item,
				"item_name": d.item_name,
				"qty": d.qty_per_unit,
				"rate": d.rate,
				"amount": d.amount,
				"percentage": (d.amount / bom.total_cost_per_unit * 100) if bom.total_cost_per_unit else 0
			}
			for d in bom.raw_materials
		],
		"labour": [
			{
				"role": d.role_or_operation,
				"hours": d.hours_per_unit,
				"rate": d.hourly_rate,
				"amount": d.amount,
				"percentage": (d.amount / bom.total_cost_per_unit * 100) if bom.total_cost_per_unit else 0
			}
			for d in bom.labour_lines
		],
		"summary": {
			"material_cost": bom.material_cost_per_unit,
			"labour_cost": bom.labour_cost_per_unit,
			"overhead_cost": bom.overhead_cost_per_unit,
			"subcontract_cost": bom.subcontract_cost_per_unit,
			"total_cost": bom.total_cost_per_unit,
			"selling_price": bom.suggested_selling_price,
			"margin_amount": bom.suggested_selling_price - bom.total_cost_per_unit,
			"margin_percent": bom.sales_margin_percent
		}
	}
	
	return breakdown