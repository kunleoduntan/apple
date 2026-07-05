# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import now_datetime, get_datetime, flt, cint, time_diff_in_hours, add_to_date
from frappe import _
import json
from datetime import datetime, timedelta
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
import io

class JobOrder(Document):
	def validate(self):
		"""Validate job order before saving"""
		self.calculate_progress()
		self.calculate_total_hours()
		self.calculate_efficiency()
	
	def on_submit(self):
		"""Actions after submission"""
		self.update_production_order()
	
	def on_cancel(self):
		"""Actions after cancellation"""
		self.status = "Cancelled"
		self.save()
	
	def calculate_progress(self):
		"""Calculate completion progress"""
		if self.planned_qty and self.planned_qty > 0:
			self.progress_percent = min(
				(flt(self.completed_qty) / flt(self.planned_qty)) * 100,
				100
			)
		else:
			self.progress_percent = 0
	
	def calculate_total_hours(self):
		"""Calculate total hours from time logs"""
		if self.time_logs:
			total_hours = sum(flt(log.duration_hours) for log in self.time_logs)
			self.total_hours = total_hours
		elif self.actual_start_time and self.actual_end_time:
			self.total_hours = time_diff_in_hours(
				self.actual_end_time,
				self.actual_start_time
			)
		else:
			self.total_hours = 0
	
	def calculate_efficiency(self):
		"""Calculate operator efficiency"""
		if not self.total_hours or self.total_hours == 0:
			self.efficiency_percent = 0
			return
		
		# Get planned time from production
		if self.production_order:
			production = frappe.get_doc("Production", self.production_order)
			
			# Calculate planned hours based on labour from BOM
			planned_hours = 0
			if production.labour:
				planned_hours = sum(flt(l.hours_total) for l in production.labour)
			
			if planned_hours > 0:
				self.efficiency_percent = (planned_hours / self.total_hours) * 100
			else:
				self.efficiency_percent = 100 if self.completed_qty >= self.planned_qty else 0
		else:
			self.efficiency_percent = 100 if self.completed_qty >= self.planned_qty else 0
	
	def update_production_order(self):
		"""Update linked production order"""
		if self.production_order:
			production = frappe.get_doc("Production", self.production_order)
			
			# Update production status based on job orders
			job_orders = frappe.get_all(
				"Job Order",
				filters={"production_order": self.production_order, "docstatus": 1},
				fields=["status", "completed_qty"]
			)
			
			all_completed = all(jo.status == "Completed" for jo in job_orders)
			
			if all_completed:
				production.status = "Completed"
			elif any(jo.status == "In Progress" for jo in job_orders):
				production.status = "In Progress"
			
			production.save(ignore_permissions=True)


# ══════════════════════════════════════════════════════════════
# ⚙️ JOB ORDER OPERATIONS API
# ══════════════════════════════════════════════════════════════

@frappe.whitelist()
def start_job_order(job_order_name):
	"""
	Start a job order
	Records start time and creates time log
	"""
	try:
		jo = frappe.get_doc("Job Order", job_order_name)
		
		# Validate status
		if jo.status != "Not Started":
			return {
				"success": False,
				"error": f"Cannot start job order with status: {jo.status}"
			}
		
		# Set actual start time
		jo.actual_start_time = now_datetime()
		jo.status = "In Progress"
		
		# Create time log
		jo.append("time_logs", {
			"log_type": "Start",
			"timestamp": now_datetime(),
			"operator": jo.assigned_operator,
			"remarks": "Work started"
		})
		
		jo.save(ignore_permissions=True)
		
		# Create Stock Entry for material issue (if materials exist)
		if jo.materials_consumed:
			create_material_issue_entry(jo)
		
		frappe.db.commit()
		
		return {
			"success": True,
			"message": "Job order started successfully",
			"start_time": jo.actual_start_time
		}
	
	except Exception as e:
		frappe.log_error(f"Error starting job order: {str(e)}")
		return {
			"success": False,
			"error": str(e)
		}


@frappe.whitelist()
def pause_job_order(job_order_name, reason=None):
	"""Pause a job order"""
	try:
		jo = frappe.get_doc("Job Order", job_order_name)
		
		if jo.status != "In Progress":
			return {
				"success": False,
				"error": "Can only pause work that is in progress"
			}
		
		# Get last start/resume time
		last_log = None
		for log in reversed(jo.time_logs):
			if log.log_type in ["Start", "Resume"]:
				last_log = log
				break
		
		if last_log:
			duration = time_diff_in_hours(now_datetime(), last_log.timestamp)
		else:
			duration = 0
		
		# Create pause log
		jo.append("time_logs", {
			"log_type": "Pause",
			"timestamp": now_datetime(),
			"operator": jo.assigned_operator,
			"duration_hours": duration,
			"remarks": reason or "Work paused"
		})
		
		jo.status = "Paused"
		jo.downtime_reason = reason
		jo.save(ignore_permissions=True)
		frappe.db.commit()
		
		return {
			"success": True,
			"message": "Job order paused",
			"duration": duration
		}
	
	except Exception as e:
		frappe.log_error(f"Error pausing job order: {str(e)}")
		return {
			"success": False,
			"error": str(e)
		}


@frappe.whitelist()
def resume_job_order(job_order_name):
	"""Resume a paused job order"""
	try:
		jo = frappe.get_doc("Job Order", job_order_name)
		
		if jo.status != "Paused":
			return {
				"success": False,
				"error": "Can only resume paused work"
			}
		
		# Create resume log
		jo.append("time_logs", {
			"log_type": "Resume",
			"timestamp": now_datetime(),
			"operator": jo.assigned_operator,
			"remarks": "Work resumed"
		})
		
		jo.status = "In Progress"
		jo.save(ignore_permissions=True)
		frappe.db.commit()
		
		return {
			"success": True,
			"message": "Job order resumed"
		}
	
	except Exception as e:
		frappe.log_error(f"Error resuming job order: {str(e)}")
		return {
			"success": False,
			"error": str(e)
		}


@frappe.whitelist()
def complete_job_order(job_order_name, completed_qty, rejected_qty=0, qc_status="Passed", remarks=None):
	"""Complete a job order"""
	try:
		jo = frappe.get_doc("Job Order", job_order_name)
		
		if jo.status not in ["In Progress", "Paused"]:
			return {
				"success": False,
				"error": f"Cannot complete job order with status: {jo.status}"
			}
		
		# Get last start/resume time
		last_log = None
		for log in reversed(jo.time_logs):
			if log.log_type in ["Start", "Resume"]:
				last_log = log
				break
		
		if last_log:
			duration = time_diff_in_hours(now_datetime(), last_log.timestamp)
		else:
			duration = 0
		
		# Create completion log
		jo.append("time_logs", {
			"log_type": "Complete",
			"timestamp": now_datetime(),
			"operator": jo.assigned_operator,
			"duration_hours": duration,
			"completed_qty": completed_qty,
			"remarks": remarks or "Work completed"
		})
		
		# Update completion details
		jo.actual_end_time = now_datetime()
		jo.status = "Completed"
		jo.completed_qty = flt(completed_qty)
		jo.rejected_qty = flt(rejected_qty)
		jo.qc_status = qc_status
		if remarks:
			jo.remarks = remarks
		
		jo.save(ignore_permissions=True)
		
		# Create Stock Entry for finished goods receipt
		stock_entry = create_finished_goods_receipt(jo)
		
		# Update production order
		jo.update_production_order()
		
		frappe.db.commit()
		
		return {
			"success": True,
			"message": "Job order completed successfully",
			"stock_entry": stock_entry.name if stock_entry else None
		}
	
	except Exception as e:
		frappe.log_error(f"Error completing job order: {str(e)}")
		frappe.db.rollback()
		return {
			"success": False,
			"error": str(e)
		}


@frappe.whitelist()
def log_material_consumption(job_order_name, item, qty, warehouse=None, batch_no=None):
	"""Log material consumption for job order"""
	try:
		jo = frappe.get_doc("Job Order", job_order_name)
		
		# Add to materials consumed
		jo.append("materials_consumed", {
			"item": item,
			"consumed_qty": flt(qty),
			"warehouse": warehouse,
			"batch_no": batch_no
		})
		
		jo.save(ignore_permissions=True)
		
		# Create Stock Entry for material consumption
		stock_entry = create_material_consumption_entry(jo, item, qty, warehouse, batch_no)
		
		frappe.db.commit()
		
		return {
			"success": True,
			"message": "Material consumption logged",
			"stock_entry": stock_entry.name if stock_entry else None
		}
	
	except Exception as e:
		frappe.log_error(f"Error logging material: {str(e)}")
		return {
			"success": False,
			"error": str(e)
		}


# ══════════════════════════════════════════════════════════════
# 📦 STOCK ENTRY CREATION
# ══════════════════════════════════════════════════════════════

def create_material_issue_entry(jo):
	"""Create Stock Entry for material issue"""
	try:
		if not jo.materials_consumed:
			return None
		
		stock_entry = frappe.new_doc("Stock Entry")
		stock_entry.stock_entry_type = "Material Issue for Manufacture"
		stock_entry.company = jo.company
		stock_entry.job_order = jo.name
		stock_entry.posting_date = frappe.utils.today()
		stock_entry.posting_time = frappe.utils.nowtime()
		
		for material in jo.materials_consumed:
			if material.required_qty and material.warehouse:
				stock_entry.append("items", {
					"item_code": material.item,
					"qty": material.required_qty,
					"s_warehouse": material.warehouse,
					"batch_no": material.batch_no,
					"serial_no": material.serial_no
				})
		
		if stock_entry.items:
			stock_entry.insert(ignore_permissions=True)
			stock_entry.submit()
			
			# Update material rows with stock entry reference
			for material in jo.materials_consumed:
				material.stock_entry = stock_entry.name
			
			jo.save(ignore_permissions=True)
			
			return stock_entry
		
		return None
	
	except Exception as e:
		frappe.log_error(f"Error creating material issue: {str(e)}")
		return None


def create_finished_goods_receipt(jo):
	"""Create Stock Entry for finished goods receipt"""
	try:
		if not jo.completed_qty or jo.completed_qty <= 0:
			return None
		
		# Get finished item from production order
		if not jo.production_order:
			return None
		
		production = frappe.get_doc("Production", jo.production_order)
		
		stock_entry = frappe.new_doc("Stock Entry")
		stock_entry.stock_entry_type = "Manufacture"
		stock_entry.company = jo.company
		stock_entry.job_order = jo.name
		stock_entry.posting_date = frappe.utils.today()
		stock_entry.posting_time = frappe.utils.nowtime()
		
		# Add finished goods
		target_warehouse = frappe.db.get_value("Company", jo.company, "default_warehouse")
		
		stock_entry.append("items", {
			"item_code": production.finished_item,
			"qty": jo.completed_qty,
			"t_warehouse": target_warehouse,
			"is_finished_item": 1
		})
		
		# Add consumed materials
		for material in jo.materials_consumed:
			if material.consumed_qty and material.warehouse:
				stock_entry.append("items", {
					"item_code": material.item,
					"qty": material.consumed_qty,
					"s_warehouse": material.warehouse,
					"batch_no": material.batch_no,
					"serial_no": material.serial_no
				})
		
		stock_entry.insert(ignore_permissions=True)
		stock_entry.submit()
		
		return stock_entry
	
	except Exception as e:
		frappe.log_error(f"Error creating finished goods receipt: {str(e)}")
		return None


def create_material_consumption_entry(jo, item, qty, warehouse, batch_no):
	"""Create Stock Entry for individual material consumption"""
	try:
		stock_entry = frappe.new_doc("Stock Entry")
		stock_entry.stock_entry_type = "Material Consumption for Manufacture"
		stock_entry.company = jo.company
		stock_entry.job_order = jo.name
		stock_entry.posting_date = frappe.utils.today()
		stock_entry.posting_time = frappe.utils.nowtime()
		
		stock_entry.append("items", {
			"item_code": item,
			"qty": qty,
			"s_warehouse": warehouse,
			"batch_no": batch_no
		})
		
		stock_entry.insert(ignore_permissions=True)
		stock_entry.submit()
		
		return stock_entry
	
	except Exception as e:
		frappe.log_error(f"Error creating material consumption: {str(e)}")
		return None


# ══════════════════════════════════════════════════════════════
# 📊 EXCEL REPORT GENERATION
# ══════════════════════════════════════════════════════════════

@frappe.whitelist()
def generate_job_order_report(job_order_name, format="excel"):
	"""
	Generate comprehensive job order report in Excel format
	"""
	try:
		jo = frappe.get_doc("Job Order", job_order_name)
		
		if format == "excel":
			file_data = generate_excel_report(jo)
			
			# Save file
			file_name = f"Job_Order_Report_{jo.name}.xlsx"
			file_doc = save_excel_file(file_data, file_name, jo.doctype, jo.name)
			
			return {
				"success": True,
				"file_url": file_doc.file_url,
				"file_name": file_name
			}
		else:
			return {
				"success": False,
				"error": "Unsupported format"
			}
	
	except Exception as e:
		frappe.log_error(f"Error generating job order report: {str(e)}")
		return {
			"success": False,
			"error": str(e)
		}


def generate_excel_report(jo):
	"""Generate Excel report for job order"""
	
	# Create workbook
	wb = openpyxl.Workbook()
	
	# Remove default sheet
	wb.remove(wb.active)
	
	# Create sheets
	create_summary_sheet(wb, jo)
	create_time_logs_sheet(wb, jo)
	create_materials_sheet(wb, jo)
	create_operations_sheet(wb, jo)
	
	# Save to bytes
	output = io.BytesIO()
	wb.save(output)
	output.seek(0)
	
	return output.getvalue()


def create_summary_sheet(wb, jo):
	"""Create summary sheet"""
	ws = wb.create_sheet("Summary", 0)
	
	# Define styles
	header_fill = PatternFill(start_color="667EEA", end_color="667EEA", fill_type="solid")
	header_font = Font(bold=True, color="FFFFFF", size=12)
	title_font = Font(bold=True, size=16, color="1E293B")
	label_font = Font(bold=True, size=11, color="64748B")
	value_font = Font(size=11, color="1E293B")
	border = Border(
		left=Side(style='thin'),
		right=Side(style='thin'),
		top=Side(style='thin'),
		bottom=Side(style='thin')
	)
	
	# Title
	ws.merge_cells('A1:D1')
	ws['A1'] = "JOB ORDER REPORT"
	ws['A1'].font = title_font
	ws['A1'].alignment = Alignment(horizontal='center', vertical='center')
	ws.row_dimensions[1].height = 30
	
	# Job Order Details
	row = 3
	details = [
		("Job Order:", jo.name),
		("Operation:", jo.operation_name),
		("Status:", jo.status),
		("Production Order:", jo.production_order or "N/A"),
		("Workstation:", jo.workstation or "N/A"),
		("", ""),
		("Operator:", jo.operator_name or "N/A"),
		("Shift:", jo.shift or "N/A"),
		("Supervisor:", jo.supervisor or "N/A"),
		("", ""),
		("Planned Start:", str(jo.planned_start_time) if jo.planned_start_time else "N/A"),
		("Actual Start:", str(jo.actual_start_time) if jo.actual_start_time else "N/A"),
		("Actual End:", str(jo.actual_end_time) if jo.actual_end_time else "N/A"),
		("Total Hours:", f"{jo.total_hours:.2f}"),
	]
	
	for label, value in details:
		ws[f'A{row}'] = label
		ws[f'A{row}'].font = label_font
		ws[f'B{row}'] = value
		ws[f'B{row}'].font = value_font
		row += 1
	
	# Production Metrics
	row += 1
	ws.merge_cells(f'A{row}:D{row}')
	ws[f'A{row}'] = "PRODUCTION METRICS"
	ws[f'A{row}'].font = Font(bold=True, size=12, color="667EEA")
	ws[f'A{row}'].fill = PatternFill(start_color="F0F6FF", end_color="F0F6FF", fill_type="solid")
	ws[f'A{row}'].alignment = Alignment(horizontal='center')
	
	row += 1
	metrics = [
		("Planned Quantity:", f"{jo.planned_qty:.2f}"),
		("Completed Quantity:", f"{jo.completed_qty:.2f}"),
		("Rejected Quantity:", f"{jo.rejected_qty:.2f}"),
		("Progress:", f"{jo.progress_percent:.1f}%"),
		("Efficiency:", f"{jo.efficiency_percent:.1f}%"),
		("QC Status:", jo.qc_status or "N/A"),
	]
	
	for label, value in metrics:
		ws[f'A{row}'] = label
		ws[f'A{row}'].font = label_font
		ws[f'B{row}'] = value
		ws[f'B{row}'].font = value_font
		row += 1
	
	# Set column widths
	ws.column_dimensions['A'].width = 25
	ws.column_dimensions['B'].width = 30
	ws.column_dimensions['C'].width = 20
	ws.column_dimensions['D'].width = 20


def create_time_logs_sheet(wb, jo):
	"""Create time logs sheet"""
	ws = wb.create_sheet("Time Logs")
	
	# Define styles
	header_fill = PatternFill(start_color="667EEA", end_color="667EEA", fill_type="solid")
	header_font = Font(bold=True, color="FFFFFF", size=11)
	border = Border(
		left=Side(style='thin'),
		right=Side(style='thin'),
		top=Side(style='thin'),
		bottom=Side(style='thin')
	)
	
	# Headers
	headers = ["#", "Type", "Timestamp", "Operator", "Duration (Hours)", "Completed Qty", "Remarks"]
	for col, header in enumerate(headers, 1):
		cell = ws.cell(row=1, column=col)
		cell.value = header
		cell.font = header_font
		cell.fill = header_fill
		cell.alignment = Alignment(horizontal='center', vertical='center')
		cell.border = border
	
	# Data
	if jo.time_logs:
		for idx, log in enumerate(jo.time_logs, 1):
			ws.cell(row=idx+1, column=1, value=idx)
			ws.cell(row=idx+1, column=2, value=log.log_type)
			ws.cell(row=idx+1, column=3, value=str(log.timestamp))
			ws.cell(row=idx+1, column=4, value=log.operator or "")
			ws.cell(row=idx+1, column=5, value=f"{log.duration_hours:.2f}" if log.duration_hours else "")
			ws.cell(row=idx+1, column=6, value=f"{log.completed_qty:.2f}" if log.completed_qty else "")
			ws.cell(row=idx+1, column=7, value=log.remarks or "")
			
			# Apply borders
			for col in range(1, 8):
				ws.cell(row=idx+1, column=col).border = border
	
	# Set column widths
	ws.column_dimensions['A'].width = 8
	ws.column_dimensions['B'].width = 15
	ws.column_dimensions['C'].width = 22
	ws.column_dimensions['D'].width = 20
	ws.column_dimensions['E'].width = 18
	ws.column_dimensions['F'].width = 18
	ws.column_dimensions['G'].width = 30


def create_materials_sheet(wb, jo):
	"""Create materials consumption sheet"""
	ws = wb.create_sheet("Materials")
	
	# Define styles
	header_fill = PatternFill(start_color="F59E0B", end_color="F59E0B", fill_type="solid")
	header_font = Font(bold=True, color="FFFFFF", size=11)
	border = Border(
		left=Side(style='thin'),
		right=Side(style='thin'),
		top=Side(style='thin'),
		bottom=Side(style='thin')
	)
	
	# Headers
	headers = ["#", "Item", "Item Name", "Required Qty", "Consumed Qty", "UOM", "Warehouse", "Batch No", "Stock Entry"]
	for col, header in enumerate(headers, 1):
		cell = ws.cell(row=1, column=col)
		cell.value = header
		cell.font = header_font
		cell.fill = header_fill
		cell.alignment = Alignment(horizontal='center', vertical='center')
		cell.border = border
	
	# Data
	if jo.materials_consumed:
		for idx, material in enumerate(jo.materials_consumed, 1):
			ws.cell(row=idx+1, column=1, value=idx)
			ws.cell(row=idx+1, column=2, value=material.item)
			ws.cell(row=idx+1, column=3, value=material.item_name or "")
			ws.cell(row=idx+1, column=4, value=f"{material.required_qty:.2f}" if material.required_qty else "")
			ws.cell(row=idx+1, column=5, value=f"{material.consumed_qty:.2f}" if material.consumed_qty else "")
			ws.cell(row=idx+1, column=6, value=material.uom or "")
			ws.cell(row=idx+1, column=7, value=material.warehouse or "")
			ws.cell(row=idx+1, column=8, value=material.batch_no or "")
			ws.cell(row=idx+1, column=9, value=material.stock_entry or "")
			
			# Apply borders
			for col in range(1, 10):
				ws.cell(row=idx+1, column=col).border = border
	
	# Set column widths
	ws.column_dimensions['A'].width = 8
	ws.column_dimensions['B'].width = 20
	ws.column_dimensions['C'].width = 25
	ws.column_dimensions['D'].width = 15
	ws.column_dimensions['E'].width = 15
	ws.column_dimensions['F'].width = 10
	ws.column_dimensions['G'].width = 20
	ws.column_dimensions['H'].width = 15
	ws.column_dimensions['I'].width = 20


def create_operations_sheet(wb, jo):
	"""Create operations sheet"""
	ws = wb.create_sheet("Operations")
	
	# Define styles
	header_fill = PatternFill(start_color="10B981", end_color="10B981", fill_type="solid")
	header_font = Font(bold=True, color="FFFFFF", size=11)
	border = Border(
		left=Side(style='thin'),
		right=Side(style='thin'),
		top=Side(style='thin'),
		bottom=Side(style='thin')
	)
	
	# Headers
	headers = ["#", "Operation", "Description", "Status", "Completed Qty", "Time Taken (Hours)"]
	for col, header in enumerate(headers, 1):
		cell = ws.cell(row=1, column=col)
		cell.value = header
		cell.font = header_font
		cell.fill = header_fill
		cell.alignment = Alignment(horizontal='center', vertical='center')
		cell.border = border
	
	# Data
	if jo.operations:
		for idx, operation in enumerate(jo.operations, 1):
			ws.cell(row=idx+1, column=1, value=idx)
			ws.cell(row=idx+1, column=2, value=operation.operation)
			ws.cell(row=idx+1, column=3, value=operation.description or "")
			ws.cell(row=idx+1, column=4, value=operation.status)
			ws.cell(row=idx+1, column=5, value=f"{operation.completed_qty:.2f}" if operation.completed_qty else "")
			ws.cell(row=idx+1, column=6, value=f"{operation.time_taken:.2f}" if operation.time_taken else "")
			
			# Apply borders
			for col in range(1, 7):
				ws.cell(row=idx+1, column=col).border = border
	
	# Set column widths
	ws.column_dimensions['A'].width = 8
	ws.column_dimensions['B'].width = 25
	ws.column_dimensions['C'].width = 40
	ws.column_dimensions['D'].width = 15
	ws.column_dimensions['E'].width = 18
	ws.column_dimensions['F'].width = 20


def save_excel_file(file_data, file_name, doctype, docname):
	"""Save Excel file and return file document"""
	
	file_doc = frappe.get_doc({
		"doctype": "File",
		"file_name": file_name,
		"attached_to_doctype": doctype,
		"attached_to_name": docname,
		"content": file_data,
		"is_private": 0
	})
	
	file_doc.save(ignore_permissions=True)
	frappe.db.commit()
	
	return file_doc


# ══════════════════════════════════════════════════════════════
# 📊 DASHBOARD & ANALYTICS
# ══════════════════════════════════════════════════════════════

@frappe.whitelist()
def get_job_order_dashboard_stats(filters=None):
	"""Get dashboard statistics for job orders"""
	
	if filters:
		filters = json.loads(filters) if isinstance(filters, str) else filters
	else:
		filters = {}
	
	# Default date filter (last 30 days)
	if "from_date" not in filters:
		filters["from_date"] = add_to_date(frappe.utils.today(), days=-30)
	if "to_date" not in filters:
		filters["to_date"] = frappe.utils.today()
	
	# Build query filters
	query_filters = {
		"docstatus": 1,
		"creation": ["between", [filters["from_date"], filters["to_date"]]]
	}
	
	if filters.get("workstation"):
		query_filters["workstation"] = filters["workstation"]
	if filters.get("operator"):
		query_filters["assigned_operator"] = filters["operator"]
	
	# Get job orders
	job_orders = frappe.get_all(
		"Job Order",
		filters=query_filters,
		fields=["name", "status", "planned_qty", "completed_qty", "rejected_qty", "total_hours", "efficiency_percent"]
	)
	
	# Calculate statistics
	total_job_orders = len(job_orders)
	completed = sum(1 for jo in job_orders if jo.status == "Completed")
	in_progress = sum(1 for jo in job_orders if jo.status == "In Progress")
	not_started = sum(1 for jo in job_orders if jo.status == "Not Started")
	
	total_planned = sum(jo.planned_qty or 0 for jo in job_orders)
	total_completed = sum(jo.completed_qty or 0 for jo in job_orders)
	total_rejected = sum(jo.rejected_qty or 0 for jo in job_orders)
	
	total_hours = sum(jo.total_hours or 0 for jo in job_orders)
	avg_efficiency = sum(jo.efficiency_percent or 0 for jo in job_orders) / total_job_orders if total_job_orders > 0 else 0
	
	completion_rate = (completed / total_job_orders * 100) if total_job_orders > 0 else 0
	quality_rate = ((total_completed - total_rejected) / total_completed * 100) if total_completed > 0 else 0
	
	return {
		"total_job_orders": total_job_orders,
		"completed": completed,
		"in_progress": in_progress,
		"not_started": not_started,
		"completion_rate": round(completion_rate, 2),
		"total_planned": round(total_planned, 2),
		"total_completed": round(total_completed, 2),
		"total_rejected": round(total_rejected, 2),
		"quality_rate": round(quality_rate, 2),
		"total_hours": round(total_hours, 2),
		"avg_efficiency": round(avg_efficiency, 2),
		"period": f"{filters['from_date']} to {filters['to_date']}"
	}


@frappe.whitelist()
def get_operator_performance(operator, from_date=None, to_date=None):
	"""Get performance metrics for a specific operator"""
	
	if not from_date:
		from_date = add_to_date(frappe.utils.today(), days=-30)
	if not to_date:
		to_date = frappe.utils.today()
	
	job_orders = frappe.get_all(
		"Job Order",
		filters={
			"assigned_operator": operator,
			"docstatus": 1,
			"creation": ["between", [from_date, to_date]]
		},
		fields=["name", "status", "completed_qty", "rejected_qty", "total_hours", "efficiency_percent", "operation_name"]
	)
	
	total_completed = sum(jo.completed_qty or 0 for jo in job_orders)
	total_rejected = sum(jo.rejected_qty or 0 for jo in job_orders)
	total_hours = sum(jo.total_hours or 0 for jo in job_orders)
	avg_efficiency = sum(jo.efficiency_percent or 0 for jo in job_orders) / len(job_orders) if job_orders else 0
	
	quality_rate = ((total_completed - total_rejected) / total_completed * 100) if total_completed > 0 else 0
	
	return {
		"operator": operator,
		"total_job_orders": len(job_orders),
		"total_completed": round(total_completed, 2),
		"total_rejected": round(total_rejected, 2),
		"total_hours": round(total_hours, 2),
		"avg_efficiency": round(avg_efficiency, 2),
		"quality_rate": round(quality_rate, 2),
		"period": f"{from_date} to {to_date}"
	}