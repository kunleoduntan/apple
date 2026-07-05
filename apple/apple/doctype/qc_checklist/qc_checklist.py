# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import now_datetime, get_datetime, flt, cint, getdate, add_days
from frappe import _
import json
from datetime import datetime, timedelta

class QCChecklist(Document):
	def validate(self):
		"""Validate QC Checklist before saving"""
		self.calculate_overall_status()
		self.calculate_metrics()
	
	def on_submit(self):
		"""Actions after submission"""
		self.update_production_qc_status()
		self.send_qc_notifications()
	
	def calculate_overall_status(self):
		"""Calculate overall QC status based on checklist items"""
		if not self.items:
			self.overall_status = "Pending"
			return
		
		all_checked = all(item.status != "Pending" for item in self.items)
		any_failed = any(item.status == "Failed" for item in self.items)
		any_critical_failed = any(
			item.status == "Failed" and item.severity == "Critical" 
			for item in self.items
		)
		
		if not all_checked:
			self.overall_status = "Pending"
		elif any_critical_failed or any_failed:
			self.overall_status = "Failed"
		else:
			self.overall_status = "Passed"
	
	def calculate_metrics(self):
		"""Calculate QC metrics"""
		if not self.items:
			return
		
		total_checks = len(self.items)
		passed_checks = sum(1 for item in self.items if item.status == "Passed")
		failed_checks = sum(1 for item in self.items if item.status == "Failed")
		
		self.total_checks = total_checks
		self.passed_checks = passed_checks
		self.failed_checks = failed_checks
		self.pass_rate = (passed_checks / total_checks * 100) if total_checks > 0 else 0
	
	def update_production_qc_status(self):
		"""Update linked production order QC status"""
		if self.production and self.docstatus == 1:
			production = frappe.get_doc("Production", self.production)
			production.qc_status = self.overall_status
			production.save(ignore_permissions=True)
	
	def send_qc_notifications(self):
		"""Send notifications based on QC results"""
		if self.overall_status == "Failed":
			# Send alert for failed QC
			recipients = frappe.get_all(
				"User",
				filters={
					"role_profile_name": ["in", ["Quality Manager", "Production Manager"]]
				},
				pluck="email"
			)
			
			if recipients:
				frappe.sendmail(
					recipients=recipients,
					subject=f"QC Failed: {self.name}",
					message=self.get_failure_notification_message(),
					reference_doctype=self.doctype,
					reference_name=self.name
				)
	
	def get_failure_notification_message(self):
		"""Get email message for failed QC"""
		failed_items = [item for item in self.items if item.status == "Failed"]
		
		message = f"""
		<h3>Quality Control Failed</h3>
		<p><strong>QC Checklist:</strong> {self.name}</p>
		<p><strong>Production Order:</strong> {self.production or 'N/A'}</p>
		<p><strong>Inspector:</strong> {self.inspector}</p>
		<p><strong>Date:</strong> {self.inspection_date}</p>
		
		<h4>Failed Items ({len(failed_items)}):</h4>
		<ul>
		"""
		
		for item in failed_items:
			message += f"""
			<li>
				<strong>{item.parameter}</strong> ({item.severity})<br>
				Result: {item.result or 'N/A'}<br>
				Remarks: {item.remarks or 'N/A'}
			</li>
			"""
		
		message += """
		</ul>
		<p>Please review and take necessary corrective actions.</p>
		"""
		
		return message


# ══════════════════════════════════════════════════════════════
# 📊 AI-POWERED QC REPORT GENERATION
# ══════════════════════════════════════════════════════════════

@frappe.whitelist()
def generate_qc_report(qc_checklist_name):
	"""
	Generate comprehensive AI-powered QC report
	Returns HTML report with metrics, analysis, and recommendations
	"""
	qc = frappe.get_doc("QC Checklist", qc_checklist_name)
	
	# Gather report data
	report_data = {
		"qc_checklist": qc,
		"metrics": calculate_detailed_metrics(qc),
		"analysis": generate_ai_analysis(qc),
		"historical_data": get_historical_comparison(qc),
		"recommendations": generate_recommendations(qc),
		"trend_analysis": analyze_trends(qc)
	}
	
	# Generate HTML report
	html_report = generate_html_report(report_data)
	
	return {
		"success": True,
		"html": html_report,
		"data": report_data
	}


def calculate_detailed_metrics(qc):
	"""Calculate comprehensive QC metrics"""
	if not qc.items:
		return {}
	
	total_checks = len(qc.items)
	passed_checks = sum(1 for item in qc.items if item.status == "Passed")
	failed_checks = sum(1 for item in qc.items if item.status == "Failed")
	pending_checks = sum(1 for item in qc.items if item.status == "Pending")
	
	# Severity breakdown
	critical_items = [item for item in qc.items if item.severity == "Critical"]
	major_items = [item for item in qc.items if item.severity == "Major"]
	minor_items = [item for item in qc.items if item.severity == "Minor"]
	
	critical_failed = sum(1 for item in critical_items if item.status == "Failed")
	major_failed = sum(1 for item in major_items if item.status == "Failed")
	minor_failed = sum(1 for item in minor_items if item.status == "Failed")
	
	# Calculate rates
	pass_rate = (passed_checks / total_checks * 100) if total_checks > 0 else 0
	fail_rate = (failed_checks / total_checks * 100) if total_checks > 0 else 0
	completion_rate = ((passed_checks + failed_checks) / total_checks * 100) if total_checks > 0 else 0
	
	# Quality score (weighted by severity)
	quality_score = calculate_quality_score(qc)
	
	return {
		"total_checks": total_checks,
		"passed_checks": passed_checks,
		"failed_checks": failed_checks,
		"pending_checks": pending_checks,
		"pass_rate": round(pass_rate, 2),
		"fail_rate": round(fail_rate, 2),
		"completion_rate": round(completion_rate, 2),
		"quality_score": round(quality_score, 2),
		"severity": {
			"critical": {
				"total": len(critical_items),
				"failed": critical_failed,
				"passed": len(critical_items) - critical_failed
			},
			"major": {
				"total": len(major_items),
				"failed": major_failed,
				"passed": len(major_items) - major_failed
			},
			"minor": {
				"total": len(minor_items),
				"failed": minor_failed,
				"passed": len(minor_items) - minor_failed
			}
		},
		"status_distribution": {
			"Passed": passed_checks,
			"Failed": failed_checks,
			"Pending": pending_checks
		}
	}


def calculate_quality_score(qc):
	"""
	Calculate weighted quality score
	Critical: weight 10, Major: weight 5, Minor: weight 1
	"""
	if not qc.items:
		return 0
	
	total_weight = 0
	achieved_weight = 0
	
	for item in qc.items:
		weight = 10 if item.severity == "Critical" else 5 if item.severity == "Major" else 1
		total_weight += weight
		
		if item.status == "Passed":
			achieved_weight += weight
		elif item.status == "Failed":
			achieved_weight += 0
		# Pending items are not counted
	
	return (achieved_weight / total_weight * 100) if total_weight > 0 else 0


def generate_ai_analysis(qc):
	"""
	Generate AI-powered analysis of QC results
	Uses pattern recognition and historical data
	"""
	analysis = {
		"overall_assessment": "",
		"risk_level": "",
		"key_findings": [],
		"failure_patterns": [],
		"improvement_areas": []
	}
	
	metrics = calculate_detailed_metrics(qc)
	
	# Overall Assessment
	if qc.overall_status == "Passed":
		if metrics["pass_rate"] >= 95:
			analysis["overall_assessment"] = "Excellent quality standards achieved. All critical parameters passed inspection."
			analysis["risk_level"] = "Low"
		else:
			analysis["overall_assessment"] = "Quality standards met, but some minor issues detected. Monitor closely."
			analysis["risk_level"] = "Low to Medium"
	else:
		if metrics["severity"]["critical"]["failed"] > 0:
			analysis["overall_assessment"] = "Critical quality issues detected. Immediate corrective action required."
			analysis["risk_level"] = "Critical"
		elif metrics["severity"]["major"]["failed"] > 0:
			analysis["overall_assessment"] = "Major quality concerns identified. Corrective actions needed before proceeding."
			analysis["risk_level"] = "High"
		else:
			analysis["overall_assessment"] = "Minor quality issues detected. Review and address before final approval."
			analysis["risk_level"] = "Medium"
	
	# Key Findings
	failed_items = [item for item in qc.items if item.status == "Failed"]
	for item in failed_items:
		analysis["key_findings"].append({
			"parameter": item.parameter,
			"severity": item.severity,
			"result": item.result or "N/A",
			"expected": item.acceptance_criteria,
			"impact": get_failure_impact(item)
		})
	
	# Identify failure patterns
	analysis["failure_patterns"] = identify_failure_patterns(qc, failed_items)
	
	# Improvement areas
	analysis["improvement_areas"] = identify_improvement_areas(qc, metrics)
	
	return analysis


def get_failure_impact(item):
	"""Get impact description based on severity"""
	impact_map = {
		"Critical": "High impact - May affect product safety or functionality. Requires immediate attention.",
		"Major": "Moderate impact - May affect product quality or performance. Needs prompt resolution.",
		"Minor": "Low impact - Cosmetic or minor deviation. Can be addressed in regular process improvement."
	}
	return impact_map.get(item.severity, "Impact assessment needed")


def identify_failure_patterns(qc, failed_items):
	"""Identify patterns in failures"""
	patterns = []
	
	if not failed_items:
		return patterns
	
	# Check if failures are concentrated in specific categories
	severity_counts = {}
	for item in failed_items:
		severity_counts[item.severity] = severity_counts.get(item.severity, 0) + 1
	
	if severity_counts.get("Critical", 0) > 1:
		patterns.append({
			"type": "Multiple Critical Failures",
			"description": f"{severity_counts['Critical']} critical parameters failed. Indicates systemic quality issues.",
			"action": "Halt production and conduct root cause analysis."
		})
	
	# Check for sequential failures (if parameter names indicate process steps)
	if len(failed_items) >= 3:
		patterns.append({
			"type": "Multiple Failure Points",
			"description": f"{len(failed_items)} different parameters failed inspection.",
			"action": "Review entire production process and quality control procedures."
		})
	
	# Historical pattern analysis
	historical_failures = get_common_failure_parameters(qc)
	if historical_failures:
		patterns.append({
			"type": "Recurring Issues",
			"description": f"Parameters {', '.join(historical_failures)} have failed in previous inspections.",
			"action": "Implement preventive measures for these specific parameters."
		})
	
	return patterns


def get_common_failure_parameters(qc):
	"""Get parameters that commonly fail in historical data"""
	if not qc.production:
		return []
	
	# Get historical QC checklists for similar products
	production = frappe.get_doc("Production", qc.production)
	
	historical_qcs = frappe.get_all(
		"QC Checklist",
		filters={
			"production": ["!=", qc.name],
			"overall_status": "Failed",
			"docstatus": 1,
			"creation": [">=", add_days(getdate(), -90)]  # Last 90 days
		},
		limit=10
	)
	
	failed_params = {}
	for qc_name in historical_qcs:
		qc_doc = frappe.get_doc("QC Checklist", qc_name)
		for item in qc_doc.items:
			if item.status == "Failed":
				failed_params[item.parameter] = failed_params.get(item.parameter, 0) + 1
	
	# Return parameters that failed more than twice
	return [param for param, count in failed_params.items() if count >= 2]


def identify_improvement_areas(qc, metrics):
	"""Identify areas for quality improvement"""
	improvements = []
	
	# Check pass rate
	if metrics["pass_rate"] < 95:
		improvements.append({
			"area": "Overall Pass Rate",
			"current": f"{metrics['pass_rate']}%",
			"target": "≥95%",
			"recommendation": "Implement additional quality checks during production to catch issues earlier."
		})
	
	# Check critical items
	if metrics["severity"]["critical"]["failed"] > 0:
		improvements.append({
			"area": "Critical Parameters",
			"current": f"{metrics['severity']['critical']['failed']} failed",
			"target": "0 failures",
			"recommendation": "Review and strengthen controls for critical quality parameters."
		})
	
	# Check completion rate
	if metrics["completion_rate"] < 100:
		improvements.append({
			"area": "Inspection Completion",
			"current": f"{metrics['completion_rate']}%",
			"target": "100%",
			"recommendation": "Ensure all checklist items are inspected before final approval."
		})
	
	return improvements


def get_historical_comparison(qc):
	"""Compare current QC with historical data"""
	if not qc.production:
		return None
	
	production = frappe.get_doc("Production", qc.production)
	
	# Get recent QC checklists for same product
	historical_qcs = frappe.get_all(
		"QC Checklist",
		filters={
			"name": ["!=", qc.name],
			"docstatus": 1,
			"creation": [">=", add_days(getdate(), -30)]  # Last 30 days
		},
		fields=["name", "pass_rate", "overall_status", "creation"],
		limit=10,
		order_by="creation desc"
	)
	
	if not historical_qcs:
		return None
	
	# Calculate averages
	avg_pass_rate = sum(qc_item.get("pass_rate", 0) for qc_item in historical_qcs) / len(historical_qcs)
	pass_count = sum(1 for qc_item in historical_qcs if qc_item.overall_status == "Passed")
	
	current_pass_rate = calculate_detailed_metrics(qc)["pass_rate"]
	
	return {
		"period": "Last 30 Days",
		"sample_size": len(historical_qcs),
		"average_pass_rate": round(avg_pass_rate, 2),
		"current_pass_rate": current_pass_rate,
		"variance": round(current_pass_rate - avg_pass_rate, 2),
		"historical_pass_count": pass_count,
		"historical_fail_count": len(historical_qcs) - pass_count,
		"trend": "Improving" if current_pass_rate > avg_pass_rate else "Declining" if current_pass_rate < avg_pass_rate else "Stable"
	}


def analyze_trends(qc):
	"""Analyze quality trends over time"""
	# Get last 90 days of QC data
	qc_history = frappe.get_all(
		"QC Checklist",
		filters={
			"docstatus": 1,
			"creation": [">=", add_days(getdate(), -90)]
		},
		fields=["name", "pass_rate", "overall_status", "creation"],
		order_by="creation asc"
	)
	
	if not qc_history or len(qc_history) < 3:
		return None
	
	# Group by week
	weekly_data = {}
	for qc_item in qc_history:
		week = qc_item.creation.isocalendar()[1]
		if week not in weekly_data:
			weekly_data[week] = {"pass_rates": [], "passed": 0, "failed": 0}
		
		weekly_data[week]["pass_rates"].append(qc_item.pass_rate or 0)
		if qc_item.overall_status == "Passed":
			weekly_data[week]["passed"] += 1
		else:
			weekly_data[week]["failed"] += 1
	
	# Calculate weekly averages
	trend_data = []
	for week, data in sorted(weekly_data.items()):
		avg_pass_rate = sum(data["pass_rates"]) / len(data["pass_rates"])
		trend_data.append({
			"week": f"Week {week}",
			"average_pass_rate": round(avg_pass_rate, 2),
			"passed": data["passed"],
			"failed": data["failed"]
		})
	
	# Determine trend direction
	if len(trend_data) >= 2:
		recent_avg = sum(t["average_pass_rate"] for t in trend_data[-2:]) / 2
		earlier_avg = sum(t["average_pass_rate"] for t in trend_data[:-2]) / max(len(trend_data) - 2, 1)
		trend_direction = "Improving" if recent_avg > earlier_avg else "Declining" if recent_avg < earlier_avg else "Stable"
	else:
		trend_direction = "Insufficient Data"
	
	return {
		"trend_direction": trend_direction,
		"weekly_data": trend_data[-4:],  # Last 4 weeks
		"overall_quality_trend": "Positive" if trend_direction == "Improving" else "Negative" if trend_direction == "Declining" else "Neutral"
	}


def generate_recommendations(qc):
	"""Generate AI-powered recommendations"""
	recommendations = []
	metrics = calculate_detailed_metrics(qc)
	
	# Overall status based recommendations
	if qc.overall_status == "Failed":
		if metrics["severity"]["critical"]["failed"] > 0:
			recommendations.append({
				"priority": "Critical",
				"category": "Immediate Action",
				"recommendation": "Halt production immediately. Critical quality parameters have failed.",
				"actions": [
					"Stop production line",
					"Quarantine affected products",
					"Conduct immediate root cause analysis",
					"Implement corrective actions before resuming production"
				]
			})
		
		recommendations.append({
			"priority": "High",
			"category": "Quality Investigation",
			"recommendation": "Conduct detailed investigation of failed parameters.",
			"actions": [
				"Review production process for these parameters",
				"Check equipment calibration and maintenance",
				"Verify raw material quality",
				"Interview operators for process deviations"
			]
		})
	
	# Pass rate based recommendations
	if metrics["pass_rate"] < 90:
		recommendations.append({
			"priority": "Medium",
			"category": "Process Improvement",
			"recommendation": f"Pass rate of {metrics['pass_rate']}% is below target. Implement quality improvement initiatives.",
			"actions": [
				"Review and update work instructions",
				"Provide additional operator training",
				"Implement statistical process control (SPC)",
				"Increase in-process quality checks"
			]
		})
	
	# Historical comparison recommendations
	historical = get_historical_comparison(qc)
	if historical and historical["variance"] < -5:
		recommendations.append({
			"priority": "Medium",
			"category": "Quality Trend",
			"recommendation": f"Quality declining compared to historical average. Current pass rate is {abs(historical['variance'])}% lower.",
			"actions": [
				"Analyze recent process changes",
				"Review maintenance schedules",
				"Check for raw material variations",
				"Conduct process capability study"
			]
		})
	
	# Best practices
	if qc.overall_status == "Passed" and metrics["pass_rate"] >= 95:
		recommendations.append({
			"priority": "Low",
			"category": "Best Practices",
			"recommendation": "Excellent quality performance. Document and share best practices.",
			"actions": [
				"Document current process parameters",
				"Share success factors with other teams",
				"Consider process standardization",
				"Maintain current quality controls"
			]
		})
	
	return recommendations


def generate_html_report(data):
	"""Generate comprehensive HTML report"""
	qc = data["qc_checklist"]
	metrics = data["metrics"]
	analysis = data["analysis"]
	historical = data.get("historical_data")
	recommendations = data["recommendations"]
	trends = data.get("trend_analysis")
	
	html = f"""
	<!DOCTYPE html>
	<html>
	<head>
		<meta charset="UTF-8">
		<title>QC Report - {qc.name}</title>
		<style>
			@media print {{
				body {{ margin: 0; padding: 20px; }}
				.no-print {{ display: none !important; }}
				.page-break {{ page-break-after: always; }}
			}}
			
			body {{
				font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
				line-height: 1.6;
				color: #333;
				max-width: 1200px;
				margin: 0 auto;
				padding: 20px;
				background: #f5f7fa;
			}}
			
			.report-container {{
				background: white;
				padding: 40px;
				border-radius: 12px;
				box-shadow: 0 2px 12px rgba(0,0,0,0.1);
			}}
			
			.header {{
				text-align: center;
				border-bottom: 4px solid #667eea;
				padding-bottom: 20px;
				margin-bottom: 30px;
			}}
			
			.header h1 {{
				color: #1e293b;
				font-size: 32px;
				margin: 0 0 10px 0;
			}}
			
			.header .subtitle {{
				color: #64748b;
				font-size: 16px;
			}}
			
			.status-badge {{
				display: inline-block;
				padding: 8px 20px;
				border-radius: 20px;
				font-weight: 700;
				font-size: 14px;
				margin: 15px 0;
			}}
			
			.status-passed {{
				background: #d1fae5;
				color: #065f46;
				border: 2px solid #10b981;
			}}
			
			.status-failed {{
				background: #fee2e2;
				color: #991b1b;
				border: 2px solid #dc2626;
			}}
			
			.status-pending {{
				background: #fef3c7;
				color: #92400e;
				border: 2px solid #f59e0b;
			}}
			
			.info-grid {{
				display: grid;
				grid-template-columns: repeat(2, 1fr);
				gap: 20px;
				margin: 30px 0;
				padding: 20px;
				background: #f8fafc;
				border-radius: 10px;
			}}
			
			.info-item {{
				padding: 10px;
			}}
			
			.info-item .label {{
				font-size: 12px;
				color: #64748b;
				font-weight: 600;
				text-transform: uppercase;
				letter-spacing: 0.5px;
				margin-bottom: 4px;
			}}
			
			.info-item .value {{
				font-size: 16px;
				color: #1e293b;
				font-weight: 700;
			}}
			
			.metrics-grid {{
				display: grid;
				grid-template-columns: repeat(4, 1fr);
				gap: 20px;
				margin: 30px 0;
			}}
			
			.metric-card {{
				background: white;
				border: 2px solid #e2e8f0;
				border-radius: 12px;
				padding: 20px;
				text-align: center;
			}}
			
			.metric-card.highlight {{
				border-color: #667eea;
				background: linear-gradient(135deg, #f0f6ff 0%, #e0e7ff 100%);
			}}
			
			.metric-card .metric-value {{
				font-size: 36px;
				font-weight: 900;
				color: #1e293b;
				margin: 10px 0;
			}}
			
			.metric-card .metric-label {{
				font-size: 12px;
				color: #64748b;
				font-weight: 600;
				text-transform: uppercase;
				letter-spacing: 0.5px;
			}}
			
			.metric-card .metric-subtitle {{
				font-size: 11px;
				color: #94a3b8;
				margin-top: 5px;
			}}
			
			.section {{
				margin: 40px 0;
			}}
			
			.section-title {{
				font-size: 20px;
				font-weight: 700;
				color: #1e293b;
				border-left: 4px solid #667eea;
				padding-left: 16px;
				margin-bottom: 20px;
			}}
			
			.assessment-box {{
				background: #f0f6ff;
				border: 2px solid #667eea;
				border-radius: 12px;
				padding: 24px;
				margin: 20px 0;
			}}
			
			.risk-badge {{
				display: inline-block;
				padding: 6px 14px;
				border-radius: 16px;
				font-weight: 700;
				font-size: 12px;
				margin-left: 10px;
			}}
			
			.risk-low {{ background: #d1fae5; color: #065f46; }}
			.risk-medium {{ background: #fef3c7; color: #92400e; }}
			.risk-high {{ background: #fee2e2; color: #991b1b; }}
			.risk-critical {{ background: #7f1d1d; color: white; }}
			
			table {{
				width: 100%;
				border-collapse: collapse;
				margin: 20px 0;
			}}
			
			table th {{
				background: #f0f6ff;
				color: #1e40af;
				padding: 14px;
				text-align: left;
				font-size: 12px;
				font-weight: 700;
				text-transform: uppercase;
				letter-spacing: 0.5px;
				border-bottom: 2px solid #c7ddff;
			}}
			
			table td {{
				padding: 12px 14px;
				border-bottom: 1px solid #e2e8f0;
			}}
			
			table tr:nth-child(even) {{
				background: #f9fbfd;
			}}
			
			table tr:hover {{
				background: #f0f9ff;
			}}
			
			.status-cell {{
				font-weight: 700;
				padding: 4px 10px;
				border-radius: 12px;
				display: inline-block;
				font-size: 11px;
			}}
			
			.severity-critical {{ color: #991b1b; background: #fee2e2; }}
			.severity-major {{ color: #dc2626; background: #fef2f2; }}
			.severity-minor {{ color: #f59e0b; background: #fffbeb; }}
			
			.recommendation-card {{
				background: white;
				border-left: 4px solid #667eea;
				border-radius: 8px;
				padding: 20px;
				margin: 15px 0;
				box-shadow: 0 2px 8px rgba(0,0,0,0.05);
			}}
			
			.recommendation-card .priority {{
				display: inline-block;
				padding: 4px 12px;
				border-radius: 12px;
				font-size: 11px;
				font-weight: 700;
				margin-bottom: 10px;
			}}
			
			.priority-critical {{ background: #7f1d1d; color: white; }}
			.priority-high {{ background: #fee2e2; color: #991b1b; }}
			.priority-medium {{ background: #fef3c7; color: #92400e; }}
			.priority-low {{ background: #e0e7ff; color: #3730a3; }}
			
			.action-list {{
				margin: 10px 0;
				padding-left: 20px;
			}}
			
			.action-list li {{
				margin: 8px 0;
				color: #475569;
			}}
			
			.trend-chart {{
				background: #f8fafc;
				border-radius: 10px;
				padding: 20px;
				margin: 20px 0;
			}}
			
			.footer {{
				margin-top: 50px;
				padding-top: 20px;
				border-top: 2px solid #e2e8f0;
				text-align: center;
				color: #64748b;
				font-size: 12px;
			}}
			
			.print-button {{
				background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
				color: white;
				border: none;
				padding: 12px 32px;
				border-radius: 8px;
				font-weight: 700;
				font-size: 14px;
				cursor: pointer;
				margin: 20px 0;
			}}
			
			.print-button:hover {{
				box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
			}}
		</style>
	</head>
	<body>
		<div class="report-container">
			<!-- Header -->
			<div class="header">
				<h1>📋 Quality Control Report</h1>
				<div class="subtitle">Comprehensive Quality Analysis & Recommendations</div>
				<div class="status-badge status-{qc.overall_status.lower()}">
					{qc.overall_status.upper()}
				</div>
			</div>
			
			<!-- Basic Information -->
			<div class="info-grid">
				<div class="info-item">
					<div class="label">QC Checklist</div>
					<div class="value">{qc.name}</div>
				</div>
				<div class="info-item">
					<div class="label">Production Order</div>
					<div class="value">{qc.production or 'N/A'}</div>
				</div>
				<div class="info-item">
					<div class="label">Inspector</div>
					<div class="value">{qc.inspector or 'N/A'}</div>
				</div>
				<div class="info-item">
					<div class="label">Inspection Date</div>
					<div class="value">{qc.inspection_date or 'N/A'}</div>
				</div>
			</div>
			
			<!-- Key Metrics -->
			<div class="section">
				<h2 class="section-title">📊 Key Metrics</h2>
				<div class="metrics-grid">
					<div class="metric-card">
						<div class="metric-label">Total Checks</div>
						<div class="metric-value">{metrics['total_checks']}</div>
						<div class="metric-subtitle">Parameters Inspected</div>
					</div>
					<div class="metric-card">
						<div class="metric-label">Passed</div>
						<div class="metric-value" style="color: #10b981;">{metrics['passed_checks']}</div>
						<div class="metric-subtitle">{metrics['pass_rate']}% Pass Rate</div>
					</div>
					<div class="metric-card">
						<div class="metric-label">Failed</div>
						<div class="metric-value" style="color: #dc2626;">{metrics['failed_checks']}</div>
						<div class="metric-subtitle">{metrics['fail_rate']}% Fail Rate</div>
					</div>
					<div class="metric-card highlight">
						<div class="metric-label">Quality Score</div>
						<div class="metric-value" style="color: #667eea;">{metrics['quality_score']}</div>
						<div class="metric-subtitle">Weighted Score</div>
					</div>
				</div>
			</div>
			
			<!-- AI Analysis -->
			<div class="section page-break">
				<h2 class="section-title">🤖 AI-Powered Analysis</h2>
				<div class="assessment-box">
					<h3 style="margin: 0 0 10px 0; color: #1e293b;">Overall Assessment
						<span class="risk-badge risk-{analysis['risk_level'].lower().replace(' ', '-')}">{analysis['risk_level']} Risk</span>
					</h3>
					<p style="margin: 0; font-size: 15px; line-height: 1.8;">{analysis['overall_assessment']}</p>
				</div>
	"""
	
	# Key Findings
	if analysis['key_findings']:
		html += """
				<h3 style="margin: 30px 0 15px 0; color: #1e293b;">Key Findings</h3>
				<table>
					<thead>
						<tr>
							<th>Parameter</th>
							<th>Severity</th>
							<th>Result</th>
							<th>Expected</th>
							<th>Impact</th>
						</tr>
					</thead>
					<tbody>
		"""
		
		for finding in analysis['key_findings']:
			html += f"""
						<tr>
							<td><strong>{finding['parameter']}</strong></td>
							<td><span class="status-cell severity-{finding['severity'].lower()}">{finding['severity']}</span></td>
							<td>{finding['result']}</td>
							<td>{finding['expected']}</td>
							<td style="font-size: 12px;">{finding['impact']}</td>
						</tr>
			"""
		
		html += """
					</tbody>
				</table>
		"""
	
	# Failure Patterns
	if analysis['failure_patterns']:
		html += """
				<h3 style="margin: 30px 0 15px 0; color: #1e293b;">Identified Patterns</h3>
		"""
		for pattern in analysis['failure_patterns']:
			html += f"""
				<div class="recommendation-card" style="border-left-color: #dc2626;">
					<h4 style="margin: 0 0 10px 0; color: #991b1b;">{pattern['type']}</h4>
					<p style="margin: 0 0 10px 0;">{pattern['description']}</p>
					<p style="margin: 0; font-weight: 600; color: #475569;"><strong>Action:</strong> {pattern['action']}</p>
				</div>
			"""
	
	html += """
			</div>
	"""
	
	# Historical Comparison
	if historical:
		html += f"""
			<div class="section">
				<h2 class="section-title">📈 Historical Comparison</h2>
				<div class="trend-chart">
					<div class="metrics-grid">
						<div class="metric-card">
							<div class="metric-label">Sample Period</div>
							<div class="metric-value" style="font-size: 20px;">{historical['period']}</div>
							<div class="metric-subtitle">{historical['sample_size']} inspections</div>
						</div>
						<div class="metric-card">
							<div class="metric-label">Historical Avg</div>
							<div class="metric-value" style="font-size: 24px;">{historical['average_pass_rate']}%</div>
							<div class="metric-subtitle">Pass Rate</div>
						</div>
						<div class="metric-card">
							<div class="metric-label">Current</div>
							<div class="metric-value" style="font-size: 24px;">{historical['current_pass_rate']}%</div>
							<div class="metric-subtitle">Pass Rate</div>
						</div>
						<div class="metric-card {'highlight' if historical['variance'] > 0 else ''}">
							<div class="metric-label">Variance</div>
							<div class="metric-value" style="font-size: 24px; color: {'#10b981' if historical['variance'] > 0 else '#dc2626' if historical['variance'] < 0 else '#64748b'};">
								{'+' if historical['variance'] > 0 else ''}{historical['variance']}%
							</div>
							<div class="metric-subtitle">{historical['trend']}</div>
						</div>
					</div>
				</div>
			</div>
		"""
	
	# Recommendations
	html += """
			<div class="section page-break">
				<h2 class="section-title">💡 Recommendations & Action Plan</h2>
	"""
	
	for rec in recommendations:
		priority_class = rec['priority'].lower()
		html += f"""
				<div class="recommendation-card">
					<div class="priority priority-{priority_class}">{rec['priority']} Priority</div>
					<h3 style="margin: 10px 0; color: #1e293b;">{rec['category']}</h3>
					<p style="margin: 0 0 15px 0; font-size: 15px;">{rec['recommendation']}</p>
					<strong style="color: #475569;">Recommended Actions:</strong>
					<ul class="action-list">
		"""
		for action in rec['actions']:
			html += f"<li>{action}</li>"
		
		html += """
					</ul>
				</div>
		"""
	
	html += """
			</div>
	"""
	
	# Checklist Details
	html += """
			<div class="section">
				<h2 class="section-title">✅ Complete Checklist Details</h2>
				<table>
					<thead>
						<tr>
							<th>#</th>
							<th>Parameter</th>
							<th>Severity</th>
							<th>Acceptance Criteria</th>
							<th>Result</th>
							<th>Status</th>
							<th>Remarks</th>
						</tr>
					</thead>
					<tbody>
	"""
	
	for idx, item in enumerate(qc.items, 1):
		status_class = 'status-passed' if item.status == 'Passed' else 'status-failed' if item.status == 'Failed' else 'status-pending'
		html += f"""
					<tr>
						<td><strong>{idx}</strong></td>
						<td>{item.parameter}</td>
						<td><span class="status-cell severity-{item.severity.lower()}">{item.severity}</span></td>
						<td>{item.acceptance_criteria}</td>
						<td>{item.result or '-'}</td>
						<td><span class="status-cell {status_class}">{item.status}</span></td>
						<td style="font-size: 12px;">{item.remarks or '-'}</td>
					</tr>
		"""
	
	html += """
					</tbody>
				</table>
			</div>
	"""
	
	# Footer
	html += f"""
			<div class="footer">
				<p><strong>Report Generated:</strong> {now_datetime().strftime('%Y-%m-%d %H:%M:%S')}</p>
				<p>This is a system-generated report. For questions, contact the Quality Assurance team.</p>
			</div>
			
			<!-- Print Button -->
			<div class="no-print" style="text-align: center; margin: 30px 0;">
				<button class="print-button" onclick="window.print()">
					🖨️ Print Report
				</button>
			</div>
		</div>
	</body>
	</html>
	"""
	
	return html


@frappe.whitelist()
def export_qc_report_pdf(qc_checklist_name):
	"""Export QC report as PDF"""
	try:
		# Generate HTML report
		result = generate_qc_report(qc_checklist_name)
		html = result["html"]
		
		# Convert to PDF using frappe's pdf utility
		from frappe.utils.pdf import get_pdf
		
		pdf = get_pdf(html)
		
		# Create file
		file_name = f"QC_Report_{qc_checklist_name}.pdf"
		
		return {
			"success": True,
			"pdf": pdf,
			"filename": file_name
		}
	
	except Exception as e:
		frappe.log_error(f"Error generating PDF: {str(e)}")
		return {
			"success": False,
			"error": str(e)
		}


@frappe.whitelist()
def get_qc_dashboard_stats():
	"""Get QC dashboard statistics"""
	# Last 30 days
	from_date = add_days(getdate(), -30)
	
	qc_checklists = frappe.get_all(
		"QC Checklist",
		filters={
			"docstatus": 1,
			"creation": [">=", from_date]
		},
		fields=["name", "overall_status", "pass_rate", "creation"]
	)
	
	total_inspections = len(qc_checklists)
	passed_inspections = sum(1 for qc in qc_checklists if qc.overall_status == "Passed")
	failed_inspections = sum(1 for qc in qc_checklists if qc.overall_status == "Failed")
	
	avg_pass_rate = sum(qc.pass_rate or 0 for qc in qc_checklists) / total_inspections if total_inspections > 0 else 0
	
	return {
		"total_inspections": total_inspections,
		"passed_inspections": passed_inspections,
		"failed_inspections": failed_inspections,
		"average_pass_rate": round(avg_pass_rate, 2),
		"period": "Last 30 Days"
	}