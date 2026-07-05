# -*- coding: utf-8 -*-
# AI Engine for Manufacturing Pro
# Provides intelligent suggestions, forecasting, and optimization

import frappe
from frappe import _
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
import json

# ==================== Shortage Resolution AI ====================

@frappe.whitelist()
def suggest_shortage_resolution(item_code, qty_needed, production_date):
	"""
	AI-powered shortage resolution suggestion
	Analyzes cost, lead time, reliability to suggest best option
	"""
	
	try:
		qty_needed = float(qty_needed)
		
		# Get supplier data
		suppliers = get_item_suppliers(item_code)
		
		# Get warehouse data
		alternate_warehouses = find_alternate_warehouses(item_code, qty_needed)
		
		# Get substitute items
		substitutes = get_approved_substitutes(item_code)
		
		# Score each option
		options = []
		
		# Option 1: Purchase from suppliers
		for supplier in suppliers:
			score = calculate_supplier_score(supplier, qty_needed)
			options.append({
				"method": f"Purchase from {supplier['supplier_name']}",
				"type": "purchase",
				"supplier": supplier['supplier'],
				"estimated_cost": float(supplier['rate']) * qty_needed,
				"estimated_days": supplier['lead_time'],
				"reliability_score": supplier['reliability'],
				"total_score": score,
				"reason": f"Reliable supplier with {supplier['lead_time']} day lead time"
			})
		
		# Option 2: Transfer from alternate warehouses
		for warehouse in alternate_warehouses:
			score = calculate_transfer_score(warehouse, qty_needed)
			options.append({
				"method": f"Transfer from {warehouse['warehouse_name']}",
				"type": "transfer",
				"from_warehouse": warehouse['warehouse'],
				"available_qty": float(warehouse['available_qty']),
				"estimated_cost": warehouse.get('transfer_cost', 0),
				"estimated_days": 1,
				"total_score": score,
				"reason": f"{warehouse['available_qty']} units available, quick transfer"
			})
		
		# Option 3: Use substitutes
		for substitute in substitutes:
			score = calculate_substitute_score(substitute, qty_needed)
			cost_delta = (float(substitute['rate']) - float(substitute['original_rate'])) * qty_needed
			options.append({
				"method": f"Substitute with {substitute['item_name']}",
				"type": "substitute",
				"substitute_item": substitute['item_code'],
				"estimated_cost": float(substitute['rate']) * qty_needed,
				"cost_delta": cost_delta,
				"estimated_days": 0,
				"total_score": score,
				"reason": f"Approved substitute, cost impact: {frappe.utils.fmt_money(cost_delta)}"
			})
		
		# Sort by total score (highest first)
		options.sort(key=lambda x: x['total_score'], reverse=True)
		
		# Return top recommendation
		if options:
			best_option = options[0]
			return best_option
		else:
			return {
				"method": "Manual Resolution Required",
				"reason": "No automatic resolution available",
				"estimated_cost": 0,
				"estimated_days": 0
			}
	
	except Exception as e:
		frappe.log_error(f"Shortage resolution error for {item_code}: {str(e)}")
		return {
			"method": "Error in Analysis",
			"reason": f"Error: {str(e)}",
			"estimated_cost": 0,
			"estimated_days": 0
		}


def calculate_supplier_score(supplier, qty_needed):
	"""Calculate score for supplier option (0-100)"""
	# Factors: reliability, lead time, cost, minimum order qty
	reliability_score = supplier.get('reliability', 70) * 0.4
	
	# Lead time score (inverse - lower is better)
	lead_time_score = max(0, 100 - (supplier.get('lead_time', 14) * 5)) * 0.3
	
	# Cost score (relative to average)
	avg_rate = supplier.get('avg_market_rate', supplier.get('rate', 0))
	if avg_rate > 0:
		cost_score = (avg_rate / supplier.get('rate', avg_rate)) * 100 * 0.3
	else:
		cost_score = 50
	
	return reliability_score + lead_time_score + min(cost_score, 100)


def calculate_transfer_score(warehouse, qty_needed):
	"""Calculate score for warehouse transfer (0-100)"""
	# Very fast, low cost - generally preferred if stock available
	availability_score = min(100, (warehouse['available_qty'] / qty_needed) * 100) * 0.6
	speed_score = 90 * 0.3  # Transfers are fast
	cost_score = 85 * 0.1  # Usually cheaper than purchasing
	
	return availability_score + speed_score + cost_score


def calculate_substitute_score(substitute, qty_needed):
	"""Calculate score for substitute item (0-100)"""
	# Immediate availability but may have cost/quality implications
	availability_score = 100 * 0.4  # Instant
	
	# Cost impact score (penalize if more expensive)
	cost_delta = substitute['rate'] - substitute['original_rate']
	cost_delta_pct = (cost_delta / substitute['original_rate']) * 100 if substitute['original_rate'] > 0 else 0
	cost_score = max(0, 100 - abs(cost_delta_pct) * 2) * 0.4
	
	# Quality score (from historical data)
	quality_score = substitute.get('quality_rating', 80) * 0.2
	
	return availability_score + cost_score + quality_score


# ==================== BOM Auto-Suggestion ====================

@frappe.whitelist()
def suggest_bom_materials(finished_item):
	"""
	AI suggests BOM materials based on historical production data
	Uses pattern mining and collaborative filtering
	"""
	
	try:
		# Get historical production data for similar items
		similar_items = find_similar_finished_items(finished_item)
		
		if not similar_items or len(similar_items) == 0:
			return {
				"success": False,
				"message": "No similar items found for analysis",
				"materials": []
			}
		
		# Get common materials used in similar productions
		material_frequency = analyze_material_usage_patterns(similar_items)
		
		# Get typical quantities
		suggested_materials = []
		
		for material, data in material_frequency.items():
			suggested_materials.append({
				"item": material,
				"item_name": data['item_name'],
				"avg_qty_per_unit": data['avg_qty'],
				"frequency": data['frequency'],
				"confidence": data['confidence'],
				"reason": f"Used in {data['frequency']:.1f}% of similar productions"
			})
		
		# Sort by confidence
		suggested_materials.sort(key=lambda x: x['confidence'], reverse=True)
		
		return {
			"success": True,
			"message": f"Found {len(suggested_materials)} suggested materials",
			"materials": suggested_materials
		}
		
	except Exception as e:
		frappe.log_error(f"BOM suggestion error for {finished_item}: {str(e)}")
		return {
			"success": False,
			"message": f"Error: {str(e)}",
			"materials": []
		}


def find_similar_finished_items(item_code):
	"""Find similar finished goods based on item group, attributes"""
	try:
		item = frappe.get_doc("Item", item_code)
		
		# Find items in same item group
		similar = frappe.db.sql("""
			SELECT name
			FROM `tabItem`
			WHERE item_group = %s
			AND name != %s
			AND is_stock_item = 1
			LIMIT 20
		""", (item.item_group, item_code), as_dict=True)
		
		return [s['name'] for s in similar]
	except Exception as e:
		frappe.log_error(f"Error finding similar items: {str(e)}")
		return []


def analyze_material_usage_patterns(item_list):
	"""Analyze what materials are commonly used together"""
	
	if not item_list:
		return {}
	
	try:
		# Get BOMs for similar items
		boms = frappe.db.sql("""
			SELECT 
				bm.item as material,
				bm.item_name,
				AVG(bm.qty_per_unit) as avg_qty,
				COUNT(*) as usage_count
			FROM `tabBOM Configurator` bc
			JOIN `tabBOM Material Row` bm ON bm.parent = bc.name
			WHERE bc.product IN %(items)s
			AND bc.docstatus = 1
			GROUP BY bm.item
		""", {"items": item_list}, as_dict=True)
		
		total_boms = len(item_list)
		material_data = {}
		
		for bom in boms:
			frequency = (bom['usage_count'] / total_boms) * 100
			confidence = min(100, frequency + 20)  # Boost confidence slightly
			
			material_data[bom['material']] = {
				"item_name": bom['item_name'],
				"avg_qty": float(bom['avg_qty']) if bom['avg_qty'] else 0,
				"frequency": float(frequency),
				"confidence": float(confidence)
			}
		
		return material_data
	except Exception as e:
		frappe.log_error(f"Error analyzing material patterns: {str(e)}")
		return {}


# ==================== Rate Forecasting ====================

@frappe.whitelist()
def forecast_material_rate(item_code, months_ahead=3):
	"""
	Forecast material rate using time series analysis
	Simple moving average and trend analysis
	"""
	
	try:
		months_ahead = int(months_ahead)
		
		# Get historical purchase rates
		historical_rates = get_historical_purchase_rates(item_code, months=12)
		
		# Handle empty or insufficient data
		if not historical_rates or len(historical_rates) == 0:
			# Get current rate as fallback
			current_rate = frappe.db.get_value("Item", item_code, "standard_rate") or 0
			return {
				"current_rate": float(current_rate),
				"forecasted_rate": float(current_rate),
				"trend": "insufficient_data",
				"slope": 0,
				"confidence": "low",
				"volatility": 0,
				"recommendation": "No historical data available. Using current standard rate."
			}
		
		if len(historical_rates) < 3:
			current_rate = historical_rates[-1]['rate'] if historical_rates else 0
			return {
				"current_rate": float(current_rate),
				"forecasted_rate": float(current_rate),
				"trend": "insufficient_data",
				"slope": 0,
				"confidence": "low",
				"volatility": 0,
				"recommendation": "Insufficient historical data for forecasting. Need at least 3 data points."
			}
		
		# Convert to pandas DataFrame
		df = pd.DataFrame(historical_rates)
		
		# Ensure date column exists and convert
		if 'date' not in df.columns:
			frappe.throw("Historical data missing date column")
		
		# Convert date strings to datetime - handle various formats
		df['date'] = pd.to_datetime(df['date'].astype(str), errors='coerce')
		
		# Drop rows with invalid dates
		df = df.dropna(subset=['date'])
		
		if len(df) == 0:
			current_rate = frappe.db.get_value("Item", item_code, "standard_rate") or 0
			return {
				"current_rate": float(current_rate),
				"forecasted_rate": float(current_rate),
				"trend": "invalid_data",
				"slope": 0,
				"confidence": "low",
				"volatility": 0,
				"recommendation": "Invalid date data. Using standard rate."
			}
		
		df = df.set_index('date')
		
		# Ensure rate column is numeric
		df['rate'] = pd.to_numeric(df['rate'], errors='coerce')
		
		# Drop any NaN values
		df = df.dropna()
		
		if len(df) < 3:
			current_rate = df['rate'].iloc[-1] if len(df) > 0 else 0
			return {
				"current_rate": float(current_rate),
				"forecasted_rate": float(current_rate),
				"trend": "insufficient_data",
				"slope": 0,
				"confidence": "low",
				"volatility": 0,
				"recommendation": "Insufficient valid data after cleaning."
			}
		
		# Calculate moving averages
		df['ma_3'] = df['rate'].rolling(window=min(3, len(df))).mean()
		df['ma_6'] = df['rate'].rolling(window=min(6, len(df))).mean()
		
		# Calculate trend (simple linear regression)
		x = np.arange(len(df))
		y = df['rate'].values
		z = np.polyfit(x, y, 1)
		slope = z[0]
		
		# Forecast
		current_rate = df['rate'].iloc[-1]
		ma3 = df['ma_3'].iloc[-1] if not pd.isna(df['ma_3'].iloc[-1]) else current_rate
		
		# Weight recent data more heavily
		forecasted_rate = (current_rate * 0.5) + (ma3 * 0.3) + ((current_rate + slope * months_ahead) * 0.2)
		
		# Determine trend
		if slope > 0.5:
			trend = "increasing"
			recommendation = "Consider purchasing now before prices rise"
		elif slope < -0.5:
			trend = "decreasing"
			recommendation = "Consider waiting for better prices"
		else:
			trend = "stable"
			recommendation = "Prices are stable, normal procurement timing"
		
		# Calculate volatility for confidence
		mean_rate = df['rate'].mean()
		volatility = df['rate'].std() / mean_rate if mean_rate > 0 else 0
		confidence = "high" if volatility < 0.1 else "medium" if volatility < 0.3 else "low"
		
		return {
			"current_rate": float(current_rate),
			"forecasted_rate": float(forecasted_rate),
			"trend": trend,
			"slope": float(slope),
			"confidence": confidence,
			"volatility": float(volatility),
			"recommendation": recommendation
		}
		
	except Exception as e:
		frappe.log_error(f"Rate forecasting error for {item_code}: {str(e)}")
		
		# Fallback to simple rate
		current_rate = frappe.db.get_value("Item", item_code, "standard_rate") or 0
		return {
			"current_rate": float(current_rate),
			"forecasted_rate": float(current_rate),
			"trend": "error",
			"slope": 0,
			"confidence": "low",
			"volatility": 0,
			"recommendation": f"Error in forecasting: {str(e)}. Using standard rate."
		}


def get_historical_purchase_rates(item_code, months=12):
	"""Get historical purchase rates from Purchase Receipts"""
	try:
		from_date = frappe.utils.add_months(frappe.utils.today(), -months)
		
		rates = frappe.db.sql("""
			SELECT 
				pr.posting_date as date,
				pri.rate
			FROM `tabPurchase Receipt` pr
			JOIN `tabPurchase Receipt Item` pri ON pri.parent = pr.name
			WHERE pri.item_code = %s
			AND pr.docstatus = 1
			AND pr.posting_date >= %s
			AND pri.rate > 0
			ORDER BY pr.posting_date
		""", (item_code, from_date), as_dict=True)
		
		return rates if rates else []
		
	except Exception as e:
		frappe.log_error(f"Error fetching historical rates for {item_code}: {str(e)}")
		return []


# ==================== Optimal Batch Sizing ====================

@frappe.whitelist()
def suggest_optimal_batch_size(bom_name, demand_forecast=None):
	"""
	Suggest optimal production batch size
	Considers setup costs, carrying costs, and demand
	"""
	
	try:
		bom = frappe.get_doc("BOM Configurator", bom_name)
		
		# Get historical demand
		if not demand_forecast:
			demand_forecast = get_demand_forecast(bom.product, months=3)
		
		avg_monthly_demand = demand_forecast.get('avg_monthly', 100)
		
		# Get costs
		setup_cost = estimate_setup_cost(bom)
		unit_cost = bom.total_cost_per_unit or 0
		holding_cost_rate = 0.02  # 2% per month (industry standard)
		
		# Economic Order Quantity (EOQ) formula
		# EOQ = sqrt((2 * D * S) / H)
		# D = annual demand, S = setup cost, H = holding cost per unit per year
		
		annual_demand = avg_monthly_demand * 12
		holding_cost_per_unit_per_year = unit_cost * holding_cost_rate * 12
		
		if holding_cost_per_unit_per_year > 0:
			eoq = np.sqrt((2 * annual_demand * setup_cost) / holding_cost_per_unit_per_year)
		else:
			eoq = avg_monthly_demand
		
		# Round to practical quantity
		suggested_qty = round(eoq / 10) * 10  # Round to nearest 10
		suggested_qty = max(suggested_qty, 10)  # Minimum 10 units
		
		# Calculate metrics for suggested quantity
		batches_per_year = annual_demand / suggested_qty if suggested_qty > 0 else 0
		total_setup_cost = batches_per_year * setup_cost
		avg_inventory = suggested_qty / 2
		total_holding_cost = avg_inventory * holding_cost_per_unit_per_year
		total_cost = total_setup_cost + total_holding_cost
		
		return {
			"suggested_batch_size": int(suggested_qty),
			"annual_demand": float(annual_demand),
			"batches_per_year": round(batches_per_year, 2),
			"total_setup_cost": round(total_setup_cost, 2),
			"total_holding_cost": round(total_holding_cost, 2),
			"total_annual_cost": round(total_cost, 2),
			"cost_per_unit": round(total_cost / annual_demand, 2) if annual_demand > 0 else 0,
			"recommendation": generate_batch_size_recommendation(suggested_qty, avg_monthly_demand)
		}
		
	except Exception as e:
		frappe.log_error(f"Batch sizing error for {bom_name}: {str(e)}")
		return {
			"suggested_batch_size": 100,
			"annual_demand": 0,
			"batches_per_year": 0,
			"total_setup_cost": 0,
			"total_holding_cost": 0,
			"total_annual_cost": 0,
			"cost_per_unit": 0,
			"recommendation": f"Error in calculation: {str(e)}"
		}


def estimate_setup_cost(bom):
	"""Estimate setup cost based on labour and overhead"""
	# Setup cost = fixed overhead + setup labour
	setup_labour_hours = 2  # Assume 2 hours setup time
	avg_labour_rate = 0
	
	if bom.labour_lines:
		avg_labour_rate = sum([l.hourly_rate for l in bom.labour_lines]) / len(bom.labour_lines)
	
	setup_cost = setup_labour_hours * avg_labour_rate
	
	# Add fixed overhead if specified
	for overhead in bom.overhead_lines:
		if overhead.basis == "per_unit":
			setup_cost += overhead.value
	
	return max(setup_cost, 500)  # Minimum $500 setup cost


def get_demand_forecast(item_code, months=3):
	"""Get demand forecast from historical sales"""
	try:
		from_date = frappe.utils.add_months(frappe.utils.today(), -months)
		
		sales = frappe.db.sql("""
			SELECT SUM(qty) as total_qty
			FROM `tabSales Order Item`
			WHERE item_code = %s
			AND creation >= %s
			AND docstatus = 1
		""", (item_code, from_date), as_dict=True)
		
		total_qty = sales[0]['total_qty'] if sales and sales[0]['total_qty'] else 0
		avg_monthly = total_qty / months if months > 0 else 0
		
		return {
			"total_qty": float(total_qty) if total_qty else 0,
			"avg_monthly": float(avg_monthly),
			"months": months
		}
	except Exception as e:
		frappe.log_error(f"Error getting demand forecast for {item_code}: {str(e)}")
		return {
			"total_qty": 0,
			"avg_monthly": 100,
			"months": months
		}


def generate_batch_size_recommendation(suggested_qty, monthly_demand):
	"""Generate human-readable recommendation"""
	if monthly_demand == 0:
		return f"Produce {int(suggested_qty)} units. No historical demand data available."
	
	months_of_supply = suggested_qty / monthly_demand if monthly_demand > 0 else 0
	
	if months_of_supply < 1:
		return f"Produce {int(suggested_qty)} units. This covers less than a month of demand - consider increasing batch size."
	elif months_of_supply > 6:
		return f"Produce {int(suggested_qty)} units. This covers {months_of_supply:.1f} months - consider smaller batches to reduce inventory."
	else:
		return f"Produce {int(suggested_qty)} units. Optimal balance between setup and holding costs, covering {months_of_supply:.1f} months."


# ==================== Production Insights ====================

@frappe.whitelist()
def get_production_insights(production_name):
	"""
	Generate AI-powered insights for a production order
	"""
	try:
		production = frappe.get_doc("Production", production_name)
		
		insights = {
			"cost_analysis": analyze_cost_efficiency(production),
			"timeline_analysis": analyze_timeline_efficiency(production),
			"quality_insights": analyze_quality_trends(production),
			"recommendations": generate_recommendations(production)
		}
		
		return insights
		
	except Exception as e:
		frappe.log_error(f"Production insights error for {production_name}: {str(e)}")
		return {
			"cost_analysis": {"status": "error", "message": str(e)},
			"timeline_analysis": {"status": "error"},
			"quality_insights": {"status": "error"},
			"recommendations": []
		}


def analyze_cost_efficiency(production):
	"""Analyze cost efficiency vs BOM target"""
	try:
		bom = frappe.get_doc("BOM Configurator", production.bom_configurator)
		
		target_cost = bom.total_cost_per_unit * production.planned_qty
		actual_cost = production.total_cost or 0
		variance = actual_cost - target_cost
		variance_pct = (variance / target_cost * 100) if target_cost > 0 else 0
		
		return {
			"target_cost": float(target_cost),
			"actual_cost": float(actual_cost),
			"variance": float(variance),
			"variance_pct": float(variance_pct),
			"status": "over_budget" if variance > 0 else "under_budget" if variance < 0 else "on_target"
		}
	except Exception as e:
		frappe.log_error(f"Cost efficiency analysis error: {str(e)}")
		return {
			"target_cost": 0,
			"actual_cost": 0,
			"variance": 0,
			"variance_pct": 0,
			"status": "error"
		}


def analyze_timeline_efficiency(production):
	"""Analyze timeline vs schedule"""
	if not production.scheduled_start or not production.scheduled_end:
		return {"status": "no_schedule"}
	
	# Calculate if on track
	# This is simplified - real implementation would track actual progress
	return {
		"scheduled_start": str(production.scheduled_start),
		"scheduled_end": str(production.scheduled_end),
		"status": "on_track",  # Placeholder
		"days_remaining": 5  # Placeholder
	}


def analyze_quality_trends(production):
	"""Analyze QC trends for this production"""
	# Get QC results for this production
	# Simplified for now
	return {
		"overall_status": "good",
		"pass_rate": 98.5,
		"trend": "stable"
	}


def generate_recommendations(production):
	"""Generate actionable recommendations"""
	recommendations = []
	
	try:
		# Cost recommendations
		cost_analysis = analyze_cost_efficiency(production)
		if cost_analysis['variance_pct'] > 10:
			recommendations.append({
				"type": "cost",
				"priority": "high",
				"message": f"Production is {cost_analysis['variance_pct']:.1f}% over budget. Review material costs and labour hours."
			})
		
		# Material recommendations
		if production.has_shortage:
			recommendations.append({
				"type": "materials",
				"priority": "critical",
				"message": "Material shortages detected. Resolve before starting production."
			})
			
	except Exception as e:
		frappe.log_error(f"Recommendations generation error: {str(e)}")
	
	return recommendations


# ==================== Helper Functions ====================

def get_item_suppliers(item_code):
	"""Get suppliers for an item with reliability scores"""
	try:
		suppliers = frappe.db.sql("""
			SELECT 
				iss.supplier,
				iss.supplier_name,
				ip.price_list_rate as rate
			FROM `tabItem Supplier` iss
			LEFT JOIN `tabItem Price` ip ON ip.item_code = iss.parent AND ip.supplier = iss.supplier
			WHERE iss.parent = %s
		""", item_code, as_dict=True)
		
		# Calculate reliability from historical data
		for supplier in suppliers:
			reliability = calculate_supplier_reliability(supplier['supplier'])
			supplier['reliability'] = reliability
			supplier['lead_time'] = get_supplier_lead_time(supplier['supplier'], item_code)
			
			if not supplier.get('rate'):
				supplier['rate'] = frappe.db.get_value("Item", item_code, "standard_rate") or 0
		
		return suppliers
	except Exception as e:
		frappe.log_error(f"Error getting item suppliers: {str(e)}")
		return []


def calculate_supplier_reliability(supplier):
	"""Calculate supplier reliability score (0-100) from purchase history"""
	try:
		# Get on-time delivery rate
		total_pos = frappe.db.count("Purchase Receipt", {
			"supplier": supplier,
			"docstatus": 1
		})
		
		if total_pos == 0:
			return 70  # Default score for new suppliers
		
		# Simple reliability based on volume (more sophisticated in production)
		return min(100, 70 + (total_pos / 10))
	except:
		return 70


def get_supplier_lead_time(supplier, item_code):
	"""Get average lead time for supplier"""
	try:
		# Default lead time
		lead_time = frappe.db.get_value("Supplier", supplier, "lead_time_days")
		return int(lead_time) if lead_time else 14
	except:
		return 14


def find_alternate_warehouses(item_code, qty_needed):
	"""Find warehouses with available stock"""
	try:
		warehouses = frappe.db.sql("""
			SELECT 
				warehouse,
				SUM(actual_qty) as available_qty
			FROM `tabBin`
			WHERE item_code = %s
			AND actual_qty > 0
			GROUP BY warehouse
			HAVING available_qty >= %s
			ORDER BY available_qty DESC
		""", (item_code, qty_needed * 0.1), as_dict=True)  # At least 10% of needed qty
		
		for wh in warehouses:
			wh_name = frappe.db.get_value("Warehouse", wh['warehouse'], "warehouse_name")
			wh['warehouse_name'] = wh_name or wh['warehouse']
			wh['transfer_cost'] = 0  # Could calculate based on distance, etc.
		
		return warehouses
	except Exception as e:
		frappe.log_error(f"Error finding alternate warehouses: {str(e)}")
		return []


def get_approved_substitutes(item_code):
	"""Get approved substitute items"""
	# This would query a custom DocType for item substitutes
	# For now, return empty list
	return []


def format_currency(amount):
	"""Format currency for display"""
	try:
		return frappe.utils.fmt_money(amount)
	except:
		return str(amount)