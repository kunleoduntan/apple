# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt

from __future__ import unicode_literals
import frappe
from frappe.model.document import Document
from frappe import _
from frappe.utils import flt, now_datetime, get_datetime
import json

class Production(Document):
	def validate(self):
		self.validate_bom()
		self.calculate_material_requirements()
		self.check_material_shortages()
		self.calculate_costing()
		self.update_stage_status()
	
	def validate_bom(self):
		"""Ensure BOM is submitted and active"""
		if self.bom_configurator:
			bom = frappe.get_doc("BOM Configurator", self.bom_configurator)
			if bom.docstatus != 1:
				frappe.throw(_("BOM {0} must be submitted").format(self.bom_configurator))
			
			if bom.status != "Active":
				frappe.throw(_("BOM {0} is not active").format(self.bom_configurator))
	
	def calculate_material_requirements(self):
		"""Calculate total material requirements based on planned qty"""
		for material in self.materials:
			if material.qty_per_unit and self.planned_qty:
				material.qty_required = material.qty_per_unit * self.planned_qty
				
				# Apply wastage
				if material.wastage_pct:
					material.qty_required *= (1 + material.wastage_pct / 100)
				
				# Calculate amount
				if material.rate:
					material.amount = material.qty_required * material.rate
	
	def check_material_shortages(self):
		"""Check stock availability and flag shortages"""
		shortages = []
		
		for material in self.materials:
			# Get current stock balance
			stock_balance = self.get_stock_balance(
				material.item,
				material.warehouse or self.source_warehouse
			)
			
			material.stock_balance = stock_balance
			material.shortfall_qty = max(0, material.qty_required - stock_balance)
			
			if material.shortfall_qty > 0:
				shortages.append({
					"item": material.item,
					"item_name": material.item_name,
					"required": material.qty_required,
					"available": stock_balance,
					"shortfall": material.shortfall_qty,
					"uom": material.uom
				})
		
		self.has_shortage = len(shortages) > 0
		
		if self.has_shortage:
			self.generate_shortage_html(shortages)
	
	def get_stock_balance(self, item_code, warehouse):
		"""Get current stock balance for item in warehouse"""
		if not warehouse:
			return 0
		
		balance = frappe.db.sql("""
			SELECT 
				SUM(actual_qty) as qty
			FROM `tabBin`
			WHERE item_code = %s 
			AND warehouse = %s
		""", (item_code, warehouse))
		
		return balance[0][0] if balance and balance[0][0] else 0
	
	def generate_shortage_html(self, shortages):
		"""Generate beautiful HTML for shortage display"""
		html = """
		<div class="shortage-alert" style="
			background: #fff3cd;
			border: 2px solid #ffc107;
			border-radius: 8px;
			padding: 15px;
			margin: 10px 0;
		">
			<h4 style="color: #856404; margin-top: 0;">
				⚠️ Material Shortage Detected
			</h4>
			<table class="table table-bordered" style="margin: 0;">
				<thead style="background: #ffc107;">
					<tr>
						<th>Item</th>
						<th>Required</th>
						<th>Available</th>
						<th>Shortfall</th>
						<th>Action</th>
					</tr>
				</thead>
				<tbody>
		"""
		
		for shortage in shortages:
			html += f"""
				<tr>
					<td><strong>{shortage['item_name']}</strong><br><small>{shortage['item']}</small></td>
					<td class="text-right">{shortage['required']:.2f} {shortage['uom']}</td>
					<td class="text-right">{shortage['available']:.2f} {shortage['uom']}</td>
					<td class="text-right" style="color: #dc3545; font-weight: bold;">
						{shortage['shortfall']:.2f} {shortage['uom']}
					</td>
					<td>
						<button class="btn btn-xs btn-primary" onclick="createPO('{shortage['item']}')">
							Create PO
						</button>
					</td>
				</tr>
			"""
		
		html += """
				</tbody>
			</table>
		</div>
		"""
		
		self.shortage_html = html
	
	def calculate_costing(self):
		"""Calculate total production costing"""
		# Material cost
		self.total_material_cost = sum([
			flt(d.amount) for d in self.materials
		])
		
		# Labour cost
		self.total_labour_cost = sum([
			flt(d.amount) for d in self.labour
		])
		
		# Overhead cost
		self.total_overhead_cost = sum([
			flt(d.amount) for d in self.overhead
		])
		
		# Total cost
		self.total_cost = (
			self.total_material_cost +
			self.total_labour_cost +
			self.total_overhead_cost
		)
		
		# Cost per unit
		if self.planned_qty:
			self.cost_per_unit = self.total_cost / self.planned_qty
	
	def update_stage_status(self):
		"""Update overall production status based on stage status"""
		if not self.stages:
			return
		
		all_completed = all([s.status == "Completed" for s in self.stages])
		any_in_progress = any([s.status == "In Progress" for s in self.stages])
		any_qc_pending = any([s.status == "QC Pending" for s in self.stages])
		
		if all_completed:
			self.status = "Completed"
		elif any_qc_pending:
			self.status = "QC Pending"
		elif any_in_progress:
			self.status = "In Progress"
		elif self.has_shortage:
			self.status = "Material Reserved"
		else:
			self.status = "Planned"
	
	def before_submit(self):
		"""Validations before submit"""
		if self.has_shortage:
			frappe.throw(_("Cannot submit Production with material shortages. Please resolve shortages first."))
		
		if not self.stages:
			frappe.throw(_("Cannot submit Production without production stages"))
	
	def on_submit(self):
		"""Actions on submit"""
		self.status = "Planned"
		self.save()
		
		# Reserve materials
		self.reserve_materials()
	
	def reserve_materials(self):
		"""Reserve materials from stock"""
		for material in self.materials:
			if material.qty_required > 0:
				# Create material reservation
				# Implementation depends on your reservation system
				pass
	
	def on_cancel(self):
		"""Actions on cancel"""
		self.status = "Cancelled"
		self.save()
		
		# Release reserved materials
		self.release_material_reservations()
	
	def release_material_reservations(self):
		"""Release material reservations"""
		# Implementation depends on your reservation system
		pass
	
	def autoname(self):
		"""Auto-generate batch number"""
		if not self.batch_no:
			from frappe.model.naming import make_autoname
			date_part = self.production_date or frappe.utils.today()
			year_month = frappe.utils.formatdate(date_part, "yyyy-MM")
			self.batch_no = make_autoname(f'BATCH-PROD-{year_month}-.####')
	
	def before_save(self):
		"""Calculate stage timings and efficiency before saving"""
		self.calculate_stage_timings()
		self.calculate_production_efficiency()
	
	def calculate_stage_timings(self):
		"""Calculate actual time spent on each stage"""
		for stage in self.stages:
			if stage.started_at and stage.completed_at:
				# Calculate actual hours spent
				start_dt = get_datetime(stage.started_at)
				end_dt = get_datetime(stage.completed_at)
				
				stage.actual_hours = time_diff_in_hours(end_dt, start_dt)
				
				# Calculate efficiency vs expected lead time
				if stage.expected_lead_time:
					expected_hours = flt(stage.expected_lead_time) * 24  # Convert days to hours
					if expected_hours > 0:
						stage.time_efficiency_pct = (expected_hours / stage.actual_hours) * 100
						
						# Set efficiency status
						if stage.time_efficiency_pct >= 100:
							stage.efficiency_status = "On Time"
						elif stage.time_efficiency_pct >= 80:
							stage.efficiency_status = "Acceptable"
						elif stage.time_efficiency_pct >= 60:
							stage.efficiency_status = "Delayed"
						else:
							stage.efficiency_status = "Critical Delay"
	
	def calculate_production_efficiency(self):
		"""AI-powered overall production efficiency analysis"""
		if not self.stages or len(self.stages) == 0:
			return
		
		completed_stages = [s for s in self.stages if s.status == "Completed"]
		
		if len(completed_stages) == 0:
			return
		
		# Calculate various efficiency metrics
		total_time_efficiency = 0
		total_yield_efficiency = 0
		total_cost_efficiency = 0
		
		for stage in completed_stages:
			# Time Efficiency
			if stage.time_efficiency_pct:
				total_time_efficiency += stage.time_efficiency_pct
			
			# Yield Efficiency
			if stage.planned_qty and stage.completed_qty:
				yield_pct = (stage.completed_qty / stage.planned_qty) * 100
				stage.yield_efficiency_pct = yield_pct
				total_yield_efficiency += yield_pct
			
			# Cost Efficiency (actual vs planned)
			planned_cost = stage.actual_labour_hours * 0  # You can add hourly rate
			actual_cost = stage.actual_overhead_amount
			# Add logic based on your costing structure
		
		# Calculate averages
		num_completed = len(completed_stages)
		avg_time_efficiency = total_time_efficiency / num_completed if num_completed > 0 else 0
		avg_yield_efficiency = total_yield_efficiency / num_completed if num_completed > 0 else 0
		
		# Overall Production Efficiency Score (AI Weighted)
		self.overall_efficiency_score = (
			avg_time_efficiency * 0.4 +  # 40% weight on time
			avg_yield_efficiency * 0.4 +  # 40% weight on yield
			100 * 0.2  # 20% baseline (can add more metrics)
		)
		
		# Set efficiency rating
		if self.overall_efficiency_score >= 95:
			self.efficiency_rating = "Excellent"
			self.efficiency_color = "#10b981"  # Green
		elif self.overall_efficiency_score >= 85:
			self.efficiency_rating = "Good"
			self.efficiency_color = "#3b82f6"  # Blue
		elif self.overall_efficiency_score >= 70:
			self.efficiency_rating = "Average"
			self.efficiency_color = "#f59e0b"  # Amber
		elif self.overall_efficiency_score >= 50:
			self.efficiency_rating = "Below Average"
			self.efficiency_color = "#ef4444"  # Red
		else:
			self.efficiency_rating = "Poor"
			self.efficiency_color = "#dc2626"  # Dark Red
		
		# Generate AI Insights
		self.generate_ai_efficiency_insights()
	
	def generate_ai_efficiency_insights(self):
		"""AI-powered insights on production efficiency"""
		insights = []
		
		# Analyze bottleneck stages
		if self.stages:
			slowest_stage = None
			slowest_efficiency = 999999
			
			for stage in self.stages:
				if stage.status == "Completed" and stage.time_efficiency_pct:
					if stage.time_efficiency_pct < slowest_efficiency:
						slowest_efficiency = stage.time_efficiency_pct
						slowest_stage = stage
			
			if slowest_stage and slowest_efficiency < 80:
				insights.append({
					"type": "bottleneck",
					"severity": "high" if slowest_efficiency < 60 else "medium",
					"message": f"Stage '{slowest_stage.stage_name}' is a bottleneck with {slowest_efficiency:.1f}% efficiency",
					"recommendation": "Consider adding resources or reviewing process"
				})
		
		# Material utilization analysis
		if self.materials:
			total_wastage = sum([m.wastage_pct for m in self.materials if m.wastage_pct])
			avg_wastage = total_wastage / len(self.materials) if self.materials else 0
			
			if avg_wastage > 5:
				insights.append({
					"type": "waste",
					"severity": "high" if avg_wastage > 10 else "medium",
					"message": f"Average material wastage is {avg_wastage:.1f}%",
					"recommendation": "Review cutting/handling processes to reduce waste"
				})
		
		# Cost variance analysis
		if self.total_cost and self.cost_per_unit:
			# Compare against historical average (you can implement this)
			insights.append({
				"type": "cost",
				"severity": "info",
				"message": f"Current cost per unit: {self.cost_per_unit:.2f}",
				"recommendation": "Monitor for cost trends"
			})
		
		self.ai_efficiency_insights = json.dumps(insights, indent=2)


# ==================== HELPER FUNCTION ====================

def time_diff_in_hours(end_dt, start_dt):
	"""Calculate time difference in hours"""
	diff = end_dt - start_dt
	return diff.total_seconds() / 3600


# ==================== STAGE PROGRESSION API ====================

@frappe.whitelist()
def start_stage(production_name, stage_idx):
	"""Start a specific production stage with validation"""
	production = frappe.get_doc("Production", production_name)
	stage_idx = int(stage_idx)
	
	if stage_idx < 0 or stage_idx >= len(production.stages):
		frappe.throw(_("Invalid stage index"))
	
	stage = production.stages[stage_idx]
	
	# Validate previous stage is completed (except first stage)
	if stage_idx > 0:
		prev_stage = production.stages[stage_idx - 1]
		if prev_stage.status != "Completed":
			frappe.throw(_(f"Previous stage '{prev_stage.stage_name}' must be completed first"))
	
	# Start the stage
	stage.status = "In Progress"
	stage.started_at = now_datetime()
	stage.started_by = frappe.session.user
	
	# Update overall production status
	if production.status == "Planned":
		production.status = "In Progress"
	
	production.save()
	
	frappe.msgprint({
		"title": _("Stage Started"),
		"message": _(f"Stage '{stage.stage_name}' has been started"),
		"indicator": "green"
	})
	
	return {
		"success": True,
		"stage_name": stage.stage_name,
		"started_at": stage.started_at
	}


@frappe.whitelist()
def complete_stage(production_name, stage_idx, completed_qty=None, remarks=None):
	"""Complete a stage with QC validation"""
	production = frappe.get_doc("Production", production_name)
	stage_idx = int(stage_idx)
	
	stage = production.stages[stage_idx]
	
	if stage.status != "In Progress":
		frappe.throw(_("Stage must be 'In Progress' to complete it"))
	
	# Set completion details
	stage.completed_at = now_datetime()
	stage.completed_by = frappe.session.user
	stage.completed_qty = completed_qty or stage.planned_qty
	stage.remarks = remarks
	
	# Check if QC is required
	if stage.qc_checklist_template:
		stage.status = "QC Pending"
		stage.qc_status = "Pending"
	else:
		stage.status = "Completed"
		stage.qc_status = "Not Required"
	
	# Check if all stages are completed
	all_completed = all([s.status == "Completed" for s in production.stages])
	if all_completed:
		production.status = "Completed"
	
	production.save()
	
	return {
		"success": True,
		"stage_name": stage.stage_name,
		"status": stage.status,
		"time_efficiency": stage.time_efficiency_pct if hasattr(stage, 'time_efficiency_pct') else None
	}


@frappe.whitelist()
def approve_stage_qc(production_name, stage_idx, qc_passed=True, qc_remarks=None):
	"""Approve or reject stage QC"""
	production = frappe.get_doc("Production", production_name)
	stage_idx = int(stage_idx)
	
	stage = production.stages[stage_idx]
	
	if stage.qc_status != "Pending":
		frappe.throw(_("No pending QC for this stage"))
	
	if qc_passed:
		stage.status = "Completed"
		stage.qc_status = "Passed"
	else:
		stage.status = "In Progress"  # Send back to production
		stage.qc_status = "Failed"
		stage.completed_at = None
		stage.completed_qty = 0
	
	stage.qc_remarks = qc_remarks
	stage.qc_approved_by = frappe.session.user
	stage.qc_approved_at = now_datetime()
	
	production.save()
	
	return {
		"success": True,
		"qc_passed": qc_passed,
		"stage_name": stage.stage_name
	}


@frappe.whitelist()
def get_production_efficiency_report(production_name):
	"""Generate comprehensive efficiency report"""
	production = frappe.get_doc("Production", production_name)
	
	report = {
		"batch_no": production.batch_no,
		"overall_score": production.overall_efficiency_score if hasattr(production, 'overall_efficiency_score') else 0,
		"rating": production.efficiency_rating if hasattr(production, 'efficiency_rating') else "N/A",
		"color": production.efficiency_color if hasattr(production, 'efficiency_color') else "#6b7280",
		"stages": []
	}
	
	for stage in production.stages:
		stage_data = {
			"name": stage.stage_name,
			"status": stage.status,
			"planned_qty": stage.planned_qty,
			"completed_qty": stage.completed_qty or 0,
			"time_efficiency": stage.time_efficiency_pct if hasattr(stage, 'time_efficiency_pct') else None,
			"yield_efficiency": stage.yield_efficiency_pct if hasattr(stage, 'yield_efficiency_pct') else None,
			"efficiency_status": stage.efficiency_status if hasattr(stage, 'efficiency_status') else "N/A",
			"actual_hours": stage.actual_hours if hasattr(stage, 'actual_hours') else 0
		}
		report["stages"].append(stage_data)
	
	# Parse AI insights
	if hasattr(production, 'ai_efficiency_insights') and production.ai_efficiency_insights:
		try:
			report["insights"] = json.loads(production.ai_efficiency_insights)
		except:
			report["insights"] = []
	else:
		report["insights"] = []
	
	return report


# ==================== API Methods ====================

@frappe.whitelist()
def start_production(production_name):
	"""Start production and create material issue"""
	production = frappe.get_doc("Production", production_name)
	
	if production.has_shortage:
		frappe.throw(_("Cannot start production with material shortages"))
	
	# Create Stock Entry for Material Issue
	stock_entry = create_material_issue(production)
	
	# Update status
	production.status = "In Progress"
	production.save()
	
	return stock_entry.name


@frappe.whitelist()
def complete_production(production_name):
	"""Complete production and create finished goods receipt"""
	production = frappe.get_doc("Production", production_name)
	
	# Validate all stages are completed
	incomplete_stages = [s.stage_name for s in production.stages if s.status != "Completed"]
	if incomplete_stages:
		frappe.throw(_("Following stages are not completed: {0}").format(", ".join(incomplete_stages)))
	
	# Create Stock Entry for Manufacture
	stock_entry = create_manufacture_entry(production)
	
	# Update status
	production.status = "Completed"
	production.save()
	
	return stock_entry.name


@frappe.whitelist()
def resolve_shortage(production_name, resolution_data):
	"""Resolve material shortages through various methods"""
	production = frappe.get_doc("Production", production_name)
	resolution = json.loads(resolution_data)
	
	results = []
	
	for item_data in resolution:
		method = item_data.get("method")
		item = item_data.get("item")
		qty = item_data.get("qty")
		
		if method == "create_po":
			# Create Purchase Order
			po = create_purchase_order_for_item(
				item,
				qty,
				production.company,
				item_data.get("supplier")
			)
			results.append({
				"item": item,
				"method": "Purchase Order",
				"reference": po.name
			})
		
		elif method == "transfer":
			# Create Stock Transfer
			transfer = create_stock_transfer(
				item,
				qty,
				item_data.get("from_warehouse"),
				item_data.get("to_warehouse")
			)
			results.append({
				"item": item,
				"method": "Stock Transfer",
				"reference": transfer.name
			})
		
		elif method == "substitute":
			# Update material with substitute item
			substitute_item = item_data.get("substitute_item")
			update_material_with_substitute(production, item, substitute_item)
			results.append({
				"item": item,
				"method": "Substitution",
				"reference": substitute_item
			})
	
	# Recalculate shortages
	production.check_material_shortages()
	production.save()
	
	return results


# ==================== Helper Functions ====================

def create_material_issue(production):
	"""Create Stock Entry for Material Issue"""
	stock_entry = frappe.new_doc("Stock Entry")
	stock_entry.stock_entry_type = "Material Issue"
	stock_entry.production_order = production.name
	stock_entry.company = production.company
	stock_entry.from_warehouse = production.source_warehouse
	
	for material in production.materials:
		stock_entry.append("items", {
			"item_code": material.item,
			"qty": material.qty_required,
			"uom": material.uom,
			"s_warehouse": material.warehouse or production.source_warehouse,
			"basic_rate": material.rate
		})
	
	stock_entry.insert()
	stock_entry.submit()
	
	return stock_entry


def create_manufacture_entry(production):
	"""Create Stock Entry for Manufacture"""
	stock_entry = frappe.new_doc("Stock Entry")
	stock_entry.stock_entry_type = "Manufacture"
	stock_entry.production_order = production.name
	stock_entry.company = production.company
	stock_entry.to_warehouse = production.target_warehouse
	
	# Add finished goods
	stock_entry.append("items", {
		"item_code": production.finished_item,
		"qty": production.planned_qty,
		"uom": production.uom,
		"t_warehouse": production.target_warehouse,
		"basic_rate": production.cost_per_unit,
		"is_finished_item": 1
	})
	
	stock_entry.insert()
	stock_entry.submit()
	
	# Create GL Entries for WIP
	create_wip_journal_entry(production)
	
	return stock_entry


def create_qc_checklist(production, stage, qc_data):
	"""Create QC Checklist for stage"""
	qc = frappe.new_doc("QC Checklist")
	qc.production = production.name
	qc.stage = stage.stage_name
	qc.template = stage.qc_checklist_template
	qc.inspector = frappe.session.user
	qc.inspection_datetime = now_datetime()
	
	# Copy checklist items from template
	template = frappe.get_doc("QC Checklist Template", stage.qc_checklist_template)
	for item in template.items:
		qc.append("items", {
			"parameter": item.parameter,
			"acceptance_criteria": item.acceptance_criteria,
			"result": qc_data.get(item.parameter, {}).get("result"),
			"status": qc_data.get(item.parameter, {}).get("status"),
			"remarks": qc_data.get(item.parameter, {}).get("remarks")
		})
	
	# Determine overall status
	failed_items = [i for i in qc.items if i.status == "Failed"]
	qc.overall_status = "Failed" if failed_items else "Passed"
	
	qc.insert()
	qc.submit()
	
	return qc


def create_wip_journal_entry(production):
	"""Create Journal Entry for WIP accounting"""
	je = frappe.new_doc("Journal Entry")
	je.voucher_type = "Journal Entry"
	je.company = production.company
	je.posting_date = now_datetime()
	je.remark = _("WIP Entry for Production {0}").format(production.name)
	
	# Debit: Finished Goods Inventory
	je.append("accounts", {
		"account": get_finished_goods_account(production.company),
		"debit_in_account_currency": production.total_cost,
		"reference_type": "Production",
		"reference_name": production.name
	})
	
	# Credit: WIP Account
	je.append("accounts", {
		"account": production.wip_account,
		"credit_in_account_currency": production.total_cost,
		"reference_type": "Production",
		"reference_name": production.name
	})
	
	je.insert()
	je.submit()
	
	return je


def get_finished_goods_account(company):
	"""Get finished goods inventory account"""
	account = frappe.db.get_value(
		"Company",
		company,
		"stock_received_but_not_billed"
	)
	return account


def create_purchase_order_for_item(item, qty, company, supplier=None):
	"""Create Purchase Order for material shortage"""
	if not supplier:
		# Get default supplier for item
		supplier = frappe.db.get_value(
			"Item Supplier",
			{"parent": item},
			"supplier"
		)
	
	if not supplier:
		frappe.throw(_("No supplier found for item {0}").format(item))
	
	po = frappe.new_doc("Purchase Order")
	po.supplier = supplier
	po.company = company
	po.schedule_date = frappe.utils.add_days(frappe.utils.today(), 7)
	
	po.append("items", {
		"item_code": item,
		"qty": qty,
		"schedule_date": po.schedule_date
	})
	
	po.insert()
	
	return po


def create_stock_transfer(item, qty, from_warehouse, to_warehouse):
	"""Create Stock Transfer between warehouses"""
	stock_entry = frappe.new_doc("Stock Entry")
	stock_entry.stock_entry_type = "Material Transfer"
	
	stock_entry.append("items", {
		"item_code": item,
		"qty": qty,
		"s_warehouse": from_warehouse,
		"t_warehouse": to_warehouse
	})
	
	stock_entry.insert()
	stock_entry.submit()
	
	return stock_entry


def update_material_with_substitute(production, original_item, substitute_item):
	"""Update production material with substitute"""
	for material in production.materials:
		if material.item == original_item:
			material.item = substitute_item
			material.rate = frappe.db.get_value("Item", substitute_item, "standard_rate")
			material.amount = material.qty_required * material.rate
			break
	
	production.save()