# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt

"""
Beautiful Excel Export for Production Material Variance Analysis
Includes conditional formatting, charts, and professional styling
"""

import frappe
from frappe import _
from frappe.utils import flt, getdate, fmt_money, now_datetime
import json
from datetime import datetime
import io

try:
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Border, Side, Alignment
    from openpyxl.chart import BarChart, LineChart, Reference
    from openpyxl.utils import get_column_letter
    OPENPYXL_AVAILABLE = True
except ImportError:
    OPENPYXL_AVAILABLE = False


@frappe.whitelist()
def export_variance_analysis_excel(filters=None):
    """
    Export Production Material Variance Analysis to beautifully formatted Excel
    """
    
    if not OPENPYXL_AVAILABLE:
        frappe.throw(_("openpyxl library is required for Excel export. Please install: pip install openpyxl"))
    
    if isinstance(filters, str):
        filters = json.loads(filters)
    
    # Create workbook
    wb = openpyxl.Workbook()
    
    # Remove default sheet
    wb.remove(wb.active)
    
    # Create sheets
    create_summary_sheet(wb, filters)
    create_detailed_sheet(wb, filters)
    create_item_group_sheet(wb, filters)
    create_charts_sheet(wb, filters)
    
    # Save to bytes
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    
    # Return file
    filename = f"Production_Material_Variance_Analysis_{getdate()}.xlsx"
    
    frappe.response['filename'] = filename
    frappe.response['filecontent'] = output.getvalue()
    frappe.response['type'] = 'binary'


def create_summary_sheet(wb, filters):
    """Create summary overview sheet"""
    
    ws = wb.create_sheet("Summary", 0)
    
    # Header styling
    header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True, size=14)
    
    # Title
    ws['A1'] = "PRODUCTION MATERIAL VARIANCE ANALYSIS"
    ws['A1'].font = Font(bold=True, size=16, color="1F4E78")
    ws.merge_cells('A1:F1')
    
    # Report info
    ws['A2'] = f"Generated: {now_datetime().strftime('%Y-%m-%d %H:%M:%S')}"
    ws['A3'] = f"Date Range: {filters.get('from_date', 'All')} to {filters.get('to_date', 'All')}"
    ws['A4'] = f"Company: {filters.get('company', 'All')}"
    
    # Get summary data
    from apple.apple.report.production_material_variance_analysis.production_material_variance_analysis import get_summary_data
    
    data = get_summary_data(filters)
    
    if not data:
        ws['A6'] = "No data found for the selected filters"
        return
    
    # Calculate statistics
    total_records = len(data)
    total_planned = sum(flt(row.get("total_planned_cost", 0)) for row in data)
    total_actual = sum(flt(row.get("total_actual_cost", 0)) for row in data)
    total_variance = sum(flt(row.get("total_variance_cost", 0)) for row in data)
    avg_variance_pct = sum(abs(flt(row.get("variance_percentage", 0))) for row in data) / total_records if total_records > 0 else 0
    
    # Count by status
    within_tolerance = len([r for r in data if r.get("variance_status") == "Within Tolerance"])
    minor = len([r for r in data if r.get("variance_status") == "Minor Variance"])
    major = len([r for r in data if r.get("variance_status") == "Major Variance"])
    critical = len([r for r in data if r.get("variance_status") == "Critical Variance"])
    
    # Key metrics section
    row_num = 6
    ws[f'A{row_num}'] = "KEY METRICS"
    ws[f'A{row_num}'].font = header_font
    ws[f'A{row_num}'].fill = header_fill
    ws.merge_cells(f'A{row_num}:B{row_num}')
    
    row_num += 1
    metrics = [
        ("Total Productions", total_records, "number"),
        ("Total Planned Cost", total_planned, "currency"),
        ("Total Actual Cost", total_actual, "currency"),
        ("Total Variance", total_variance, "currency"),
        ("Average Variance %", avg_variance_pct, "percentage"),
    ]
    
    for label, value, data_type in metrics:
        ws[f'A{row_num}'] = label
        ws[f'B{row_num}'] = value
        
        if data_type == "currency":
            ws[f'B{row_num}'].number_format = '"$"#,##0.00'
        elif data_type == "percentage":
            ws[f'B{row_num}'].number_format = '0.00"%"'
        
        # Color code based on value
        if "Variance" in label and data_type == "currency":
            if value > 0:
                ws[f'B{row_num}'].fill = PatternFill(start_color="FFC7CE", end_color="FFC7CE", fill_type="solid")
            else:
                ws[f'B{row_num}'].fill = PatternFill(start_color="C6EFCE", end_color="C6EFCE", fill_type="solid")
        
        row_num += 1
    
    # Variance status breakdown
    row_num += 2
    ws[f'A{row_num}'] = "VARIANCE STATUS BREAKDOWN"
    ws[f'A{row_num}'].font = header_font
    ws[f'A{row_num}'].fill = header_fill
    ws.merge_cells(f'A{row_num}:C{row_num}')
    
    row_num += 1
    ws[f'A{row_num}'] = "Status"
    ws[f'B{row_num}'] = "Count"
    ws[f'C{row_num}'] = "Percentage"
    
    for cell in [ws[f'A{row_num}'], ws[f'B{row_num}'], ws[f'C{row_num}']]:
        cell.font = Font(bold=True)
        cell.fill = PatternFill(start_color="D9E1F2", end_color="D9E1F2", fill_type="solid")
    
    row_num += 1
    status_breakdown = [
        ("Within Tolerance", within_tolerance, "70C97A"),
        ("Minor Variance", minor, "FFD966"),
        ("Major Variance", major, "F4B183"),
        ("Critical Variance", critical, "FF6B6B")
    ]
    
    for status, count, color in status_breakdown:
        ws[f'A{row_num}'] = status
        ws[f'B{row_num}'] = count
        ws[f'C{row_num}'] = (count / total_records * 100) if total_records > 0 else 0
        ws[f'C{row_num}'].number_format = '0.0"%"'
        
        ws[f'A{row_num}'].fill = PatternFill(start_color=color, end_color=color, fill_type="solid")
        
        row_num += 1
    
    # Top 10 variances
    row_num += 2
    ws[f'A{row_num}'] = "TOP 10 VARIANCES"
    ws[f'A{row_num}'].font = header_font
    ws[f'A{row_num}'].fill = header_fill
    ws.merge_cells(f'A{row_num}:E{row_num}')
    
    row_num += 1
    headers = ["Production", "Finished Item", "Variance Cost", "Variance %", "Status"]
    for col_num, header in enumerate(headers, start=1):
        cell = ws.cell(row=row_num, column=col_num, value=header)
        cell.font = Font(bold=True)
        cell.fill = PatternFill(start_color="D9E1F2", end_color="D9E1F2", fill_type="solid")
    
    row_num += 1
    
    # Sort by variance and get top 10
    top_variances = sorted(data, key=lambda x: abs(flt(x.get("total_variance_cost", 0))), reverse=True)[:10]
    
    for record in top_variances:
        ws[f'A{row_num}'] = record.get("production", "")
        ws[f'B{row_num}'] = record.get("finished_item_name", "")
        ws[f'C{row_num}'] = flt(record.get("total_variance_cost", 0))
        ws[f'C{row_num}'].number_format = '"$"#,##0.00'
        ws[f'D{row_num}'] = flt(record.get("variance_percentage", 0))
        ws[f'D{row_num}'].number_format = '0.00"%"'
        ws[f'E{row_num}'] = record.get("variance_status", "")
        
        # Color code variance
        if flt(record.get("total_variance_cost", 0)) > 0:
            ws[f'C{row_num}'].fill = PatternFill(start_color="FFC7CE", end_color="FFC7CE", fill_type="solid")
        else:
            ws[f'C{row_num}'].fill = PatternFill(start_color="C6EFCE", end_color="C6EFCE", fill_type="solid")
        
        row_num += 1
    
    # Auto-fit columns
    for column in ws.columns:
        max_length = 0
        column_letter = get_column_letter(column[0].column)
        for cell in column:
            try:
                if len(str(cell.value)) > max_length:
                    max_length = len(str(cell.value))
            except:
                pass
        adjusted_width = min(max_length + 2, 50)
        ws.column_dimensions[column_letter].width = adjusted_width


def create_detailed_sheet(wb, filters):
    """Create detailed data sheet"""
    
    ws = wb.create_sheet("Detailed Data")
    
    from apple.apple.report.production_material_variance_analysis.production_material_variance_analysis import get_detailed_data
    
    data = get_detailed_data(filters)
    
    if not data:
        ws['A1'] = "No data found"
        return
    
    # Headers
    headers = [
        "Consumption ID", "Date", "Production", "Finished Item", "Material", 
        "Material Name", "Item Group", "Planned Qty", "Actual Qty", "Variance Qty",
        "Variance %", "Planned Cost", "Actual Cost", "Variance Cost", 
        "Category", "Status", "Operator", "Warehouse"
    ]
    
    header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)
    
    for col_num, header in enumerate(headers, start=1):
        cell = ws.cell(row=1, column=col_num, value=header)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal="center", vertical="center")
    
    # Data rows
    for row_num, record in enumerate(data, start=2):
        ws.cell(row=row_num, column=1, value=record.get("consumption_id"))
        ws.cell(row=row_num, column=2, value=record.get("posting_date"))
        ws.cell(row=row_num, column=3, value=record.get("production"))
        ws.cell(row=row_num, column=4, value=record.get("finished_item_name"))
        ws.cell(row=row_num, column=5, value=record.get("material_code"))
        ws.cell(row=row_num, column=6, value=record.get("material_name"))
        ws.cell(row=row_num, column=7, value=record.get("item_group"))
        
        ws.cell(row=row_num, column=8, value=flt(record.get("planned_qty")))
        ws.cell(row=row_num, column=9, value=flt(record.get("actual_qty")))
        ws.cell(row=row_num, column=10, value=flt(record.get("variance_qty")))
        
        variance_pct_cell = ws.cell(row=row_num, column=11, value=flt(record.get("variance_percentage")))
        variance_pct_cell.number_format = '0.00"%"'
        
        planned_cost_cell = ws.cell(row=row_num, column=12, value=flt(record.get("planned_amount")))
        planned_cost_cell.number_format = '"$"#,##0.00'
        
        actual_cost_cell = ws.cell(row=row_num, column=13, value=flt(record.get("actual_amount")))
        actual_cost_cell.number_format = '"$"#,##0.00'
        
        variance_cost_cell = ws.cell(row=row_num, column=14, value=flt(record.get("variance_amount")))
        variance_cost_cell.number_format = '"$"#,##0.00'
        
        # Color code variance
        variance_qty = flt(record.get("variance_qty"))
        if variance_qty > 0:
            ws.cell(row=row_num, column=10).fill = PatternFill(start_color="FFC7CE", end_color="FFC7CE", fill_type="solid")
            variance_cost_cell.fill = PatternFill(start_color="FFC7CE", end_color="FFC7CE", fill_type="solid")
        elif variance_qty < 0:
            ws.cell(row=row_num, column=10).fill = PatternFill(start_color="C6EFCE", end_color="C6EFCE", fill_type="solid")
            variance_cost_cell.fill = PatternFill(start_color="C6EFCE", end_color="C6EFCE", fill_type="solid")
        
        ws.cell(row=row_num, column=15, value=record.get("variance_category"))
        ws.cell(row=row_num, column=16, value=record.get("variance_status"))
        ws.cell(row=row_num, column=17, value=record.get("operator"))
        ws.cell(row=row_num, column=18, value=record.get("warehouse"))
        
        # Color code category
        category = record.get("variance_category")
        if category == "Critical":
            ws.cell(row=row_num, column=15).fill = PatternFill(start_color="FF6B6B", end_color="FF6B6B", fill_type="solid")
        elif category == "Major":
            ws.cell(row=row_num, column=15).fill = PatternFill(start_color="F4B183", end_color="F4B183", fill_type="solid")
        elif category == "Minor":
            ws.cell(row=row_num, column=15).fill = PatternFill(start_color="FFD966", end_color="FFD966", fill_type="solid")
        else:
            ws.cell(row=row_num, column=15).fill = PatternFill(start_color="70C97A", end_color="70C97A", fill_type="solid")
    
    # Add filters
    ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}1"
    
    # Freeze panes
    ws.freeze_panes = "A2"
    
    # Auto-fit columns
    for column in ws.columns:
        max_length = 0
        column_letter = get_column_letter(column[0].column)
        for cell in column:
            try:
                if len(str(cell.value)) > max_length:
                    max_length = len(str(cell.value))
            except:
                pass
        adjusted_width = min(max_length + 2, 50)
        ws.column_dimensions[column_letter].width = adjusted_width


def create_item_group_sheet(wb, filters):
    """Create item group analysis sheet"""
    
    ws = wb.create_sheet("Item Group Analysis")
    
    from apple.apple.report.production_material_variance_analysis.production_material_variance_analysis import get_item_group_data
    
    data = get_item_group_data(filters)
    
    if not data:
        ws['A1'] = "No data found"
        return
    
    # Headers
    headers = [
        "Item Group", "Total Items", "Total Consumptions", "Total Planned Cost",
        "Total Actual Cost", "Total Variance", "Avg Variance %", 
        "Critical Count", "Major Count", "Favorable", "Unfavorable"
    ]
    
    header_fill = PatternFill(start_color="70AD47", end_color="70AD47", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)
    
    for col_num, header in enumerate(headers, start=1):
        cell = ws.cell(row=1, column=col_num, value=header)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal="center", vertical="center")
    
    # Data rows
    for row_num, record in enumerate(data, start=2):
        ws.cell(row=row_num, column=1, value=record.get("item_group"))
        ws.cell(row=row_num, column=2, value=flt(record.get("total_items")))
        ws.cell(row=row_num, column=3, value=flt(record.get("total_consumptions")))
        
        ws.cell(row=row_num, column=4, value=flt(record.get("total_planned_cost")))
        ws.cell(row=row_num, column=4).number_format = '"$"#,##0.00'
        
        ws.cell(row=row_num, column=5, value=flt(record.get("total_actual_cost")))
        ws.cell(row=row_num, column=5).number_format = '"$"#,##0.00'
        
        variance_cell = ws.cell(row=row_num, column=6, value=flt(record.get("total_variance")))
        variance_cell.number_format = '"$"#,##0.00'
        
        # Color code variance
        if flt(record.get("total_variance")) > 0:
            variance_cell.fill = PatternFill(start_color="FFC7CE", end_color="FFC7CE", fill_type="solid")
        else:
            variance_cell.fill = PatternFill(start_color="C6EFCE", end_color="C6EFCE", fill_type="solid")
        
        ws.cell(row=row_num, column=7, value=flt(record.get("avg_variance_pct")))
        ws.cell(row=row_num, column=7).number_format = '0.00"%"'
        
        ws.cell(row=row_num, column=8, value=flt(record.get("critical_count")))
        ws.cell(row=row_num, column=9, value=flt(record.get("major_count")))
        ws.cell(row=row_num, column=10, value=flt(record.get("favorable_count")))
        ws.cell(row=row_num, column=11, value=flt(record.get("unfavorable_count")))
    
    # Add filters
    ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}1"
    
    # Auto-fit columns
    for column in ws.columns:
        max_length = 0
        column_letter = get_column_letter(column[0].column)
        for cell in column:
            try:
                if len(str(cell.value)) > max_length:
                    max_length = len(str(cell.value))
            except:
                pass
        adjusted_width = min(max_length + 2, 50)
        ws.column_dimensions[column_letter].width = adjusted_width


def create_charts_sheet(wb, filters):
    """Create charts and visualizations"""
    
    ws = wb.create_sheet("Charts & Analysis")
    
    # Add some instructions
    ws['A1'] = "VARIANCE ANALYSIS CHARTS"
    ws['A1'].font = Font(bold=True, size=16)
    
    ws['A3'] = "This sheet contains visual analysis of the variance data."
    ws['A4'] = "Charts are best viewed when the Excel file is opened in Microsoft Excel or compatible software."
    
    # Note: Full chart creation requires more complex logic
    # This is a placeholder for chart sheet
    ws['A6'] = "Key Insights:"
    ws['A6'].font = Font(bold=True, size=12)
    
    from apple.apple.report.production_material_variance_analysis.production_material_variance_analysis import get_summary_data
    
    data = get_summary_data(filters)
    
    if data:
        total_variance = sum(flt(row.get("total_variance_cost", 0)) for row in data)
        avg_variance_pct = sum(abs(flt(row.get("variance_percentage", 0))) for row in data) / len(data)
        
        ws['A8'] = f"• Total Variance Across All Productions: {fmt_money(total_variance)}"
        ws['A9'] = f"• Average Variance Percentage: {avg_variance_pct:.2f}%"
        ws['A10'] = f"• Total Productions Analyzed: {len(data)}"
        
        # Count by status
        critical = len([r for r in data if r.get("variance_status") == "Critical Variance"])
        if critical > 0:
            ws['A12'] = f"⚠️ WARNING: {critical} productions have CRITICAL variance"
            ws['A12'].font = Font(bold=True, color="FF0000", size=12)