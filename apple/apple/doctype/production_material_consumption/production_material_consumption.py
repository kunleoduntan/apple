# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import flt, now, getdate, add_days, cint, fmt_money
import json
from datetime import datetime

class ProductionMaterialConsumption(Document):
    """
    Tracks actual material consumption vs Production Order planned quantities
    Performs variance analysis and creates adjustment entries
    Includes AI-powered insights and comprehensive reporting
    """
    
    def validate(self):
        """Validation before saving"""
        # Only load production details if production is set
        if self.production:
            self.load_production_details()
        
        # Only calculate if we have materials
        if self.materials:
            self.calculate_variances()
            self.assess_variance_status()
            self.calculate_totals()
    
    def on_submit(self):
        """On document submission"""
        self.create_stock_entry()
        self.update_production_status()
        
        # Auto-post adjustment if variance exceeds threshold
        if self.should_auto_adjust():
            self.create_adjustment_entry()
        
        # Generate AI insights for significant variances
        if self.variance_status in ['Major Variance', 'Critical Variance']:
            self.generate_ai_insights()
    
    def on_cancel(self):
        """On document cancellation"""
        # Cancel related stock entries
        if self.stock_entry:
            se = frappe.get_doc("Stock Entry", self.stock_entry)
            if se.docstatus == 1:
                se.cancel()
        
        if self.adjustment_entry:
            ae = frappe.get_doc("Stock Entry", self.adjustment_entry)
            if ae.docstatus == 1:
                ae.cancel()
    
    # ═══════════════════════════════════════════════════════════
    # 📊 DATA LOADING - UPDATED TO USE PRODUCTION MATERIAL ROW
    # ═══════════════════════════════════════════════════════════
    
    def load_production_details(self):
        """Load production order details"""
        if not self.production:
            return
        
        try:
            production = frappe.get_doc("Production", self.production)
            
            # Load finished item
            if production.finished_item:
                self.finished_item = production.finished_item
            
            # Load produced quantity
            if not self.produced_qty:
                if production.planned_qty:
                    self.produced_qty = production.planned_qty
            
            # Load company
            if not self.company and production.company:
                self.company = production.company
            
            # Load warehouses
            if not self.source_warehouse and production.source_warehouse:
                self.source_warehouse = production.source_warehouse
                
            if not self.target_warehouse and production.target_warehouse:
                self.target_warehouse = production.target_warehouse
                
        except Exception as e:
            frappe.log_error(
                title="Production Material Consumption - Load Details Error",
                message=f"Production: {self.production}\nError: {str(e)}"
            )
            frappe.throw(f"Error loading production details: {str(e)}")
    
    @frappe.whitelist()
    def load_production_materials(self):
        """
        Load materials from Production Order's materials table (Production Material Row)
        Scaled based on produced quantity vs planned quantity
        """
        if not self.production:
            frappe.throw("Please select a Production Order first")
        
        if not self.produced_qty or self.produced_qty <= 0:
            frappe.throw("Please enter a valid Produced Quantity before loading materials")
        
        try:
            production = frappe.get_doc("Production", self.production)
            
            # Validate production has materials
            if not hasattr(production, 'materials') or not production.materials:
                frappe.throw(
                    f"Production Order {self.production} has no materials defined. "
                    f"Please add materials to the Production Order first."
                )
            
            # Get planned quantity from production
            planned_qty = flt(production.planned_qty)
            if planned_qty <= 0:
                frappe.throw(
                    f"Production Order {self.production} has invalid planned quantity ({planned_qty}). "
                    f"Please set a valid planned quantity in the Production Order."
                )
            
            # Calculate scaling ratio
            qty_ratio = flt(self.produced_qty) / planned_qty
            
            # Get default warehouse
            default_warehouse = production.source_warehouse or self.source_warehouse
            
            # Clear existing materials
            self.materials = []
            
            materials_loaded = 0
            errors = []
            
            # Load materials from Production Material Row
            for prod_material in production.materials:
                try:
                    # Validate item exists
                    if not prod_material.item:
                        errors.append(f"Row {prod_material.idx}: No item specified")
                        continue
                    
                    item_code = prod_material.item
                    
                    # Get item details
                    item_doc = frappe.get_cached_doc("Item", item_code)
                    item_name = prod_material.item_name or item_doc.item_name
                    
                    # Calculate planned quantity (scaled by ratio)
                    material_qty_required = flt(prod_material.qty_required)
                    if material_qty_required <= 0:
                        errors.append(f"Row {prod_material.idx} ({item_code}): Invalid quantity required")
                        continue
                    
                    # Apply wastage if specified
                    wastage_pct = flt(prod_material.wastage_pct) or 0
                    wastage_qty = material_qty_required * (wastage_pct / 100)
                    total_qty_required = material_qty_required + wastage_qty
                    
                    # Scale to produced quantity
                    planned_material_qty = total_qty_required * qty_ratio
                    
                    # Get warehouse
                    material_warehouse = prod_material.warehouse or default_warehouse
                    if not material_warehouse:
                        errors.append(f"Row {prod_material.idx} ({item_code}): No warehouse specified")
                        continue
                    
                    # Get UOM
                    uom = prod_material.uom or item_doc.stock_uom
                    
                    # Get rate
                    material_rate = flt(prod_material.rate)
                    if material_rate <= 0:
                        # Fetch valuation rate
                        material_rate = get_valuation_rate(item_code, material_warehouse)
                    
                    # Get current stock balance
                    stock_balance = get_stock_balance(item_code, material_warehouse)
                    
                    # Calculate shortfall
                    shortfall = max(0, planned_material_qty - stock_balance)
                    
                    # Get item group
                    item_group = item_doc.item_group
                    
                    # Append to consumption materials
                    self.append("materials", {
                        "item_code": item_code,
                        "item_name": item_name,
                        "item_group": item_group,
                        "uom": uom,
                        "warehouse": material_warehouse,
                        "planned_qty": planned_material_qty,
                        "actual_qty": planned_material_qty,  # Default to planned (user will adjust)
                        "planned_rate": material_rate,
                        "actual_rate": material_rate,
                        "stock_balance": stock_balance,
                        "shortfall_qty": shortfall,
                        "wastage_pct": wastage_pct,
                        "production_material_ref": prod_material.name,
                        "allow_substitution": prod_material.allow_substitution or 0
                    })
                    
                    materials_loaded += 1
                    
                except Exception as e:
                    errors.append(f"Row {prod_material.idx}: {str(e)}")
                    continue
            
            # Check if any materials loaded
            if materials_loaded == 0:
                error_msg = "No materials could be loaded."
                if errors:
                    error_msg += "\n\nErrors:\n" + "\n".join(errors)
                frappe.throw(error_msg)
            
            # Calculate variances
            self.calculate_variances()
            self.calculate_totals()
            
            # Check for shortfalls
            total_shortfall = sum(flt(d.shortfall_qty) for d in self.materials)
            has_shortage = total_shortfall > 0
            
            # Prepare success message
            message_parts = [
                f"✅ Loaded {materials_loaded} materials from Production Order",
                f"📦 Production: {production.name}",
                f"🎯 Qty Ratio: {qty_ratio:.4f} (Produced: {self.produced_qty}, Planned: {planned_qty})"
            ]
            
            if has_shortage:
                message_parts.append(f"⚠️ Total Shortfall: {total_shortfall:.2f} units")
            
            if errors:
                message_parts.append(f"\n⚠️ {len(errors)} items skipped due to errors")
            
            frappe.msgprint(
                "<br>".join(message_parts),
                indicator="green" if not errors else "orange",
                alert=True
            )
            
            return {
                "success": True,
                "message": f"Loaded {materials_loaded} materials",
                "materials_count": materials_loaded,
                "production": production.name,
                "qty_ratio": qty_ratio,
                "has_shortage": has_shortage,
                "total_shortfall": total_shortfall,
                "errors": errors if errors else None
            }
            
        except Exception as e:
            frappe.log_error(
                title="Production Material Consumption - Load Materials Error",
                message=f"Production: {self.production}\nProduced Qty: {self.produced_qty}\nError: {str(e)}"
            )
            frappe.throw(f"Failed to load materials: {str(e)}")
    
    # ═══════════════════════════════════════════════════════════
    # 🔢 VARIANCE CALCULATIONS
    # ═══════════════════════════════════════════════════════════
    
    def calculate_variances(self):
        """Calculate variance for each material with enhanced accuracy"""
        for item in self.materials:
            # Quantity variance
            item.variance_qty = flt(item.actual_qty) - flt(item.planned_qty)
            
            # Amount calculations with precision
            item.planned_amount = flt(item.planned_qty) * flt(item.planned_rate)
            item.actual_amount = flt(item.actual_qty) * flt(item.actual_rate)
            item.variance_amount = item.actual_amount - item.planned_amount
            
            # Percentage variance
            if item.planned_qty > 0:
                item.variance_percentage = (item.variance_qty / item.planned_qty) * 100
            else:
                item.variance_percentage = 0 if item.actual_qty == 0 else 100
            
            # Classify variance severity
            abs_var_pct = abs(item.variance_percentage)
            if abs_var_pct <= 2:
                item.variance_category = "Within Tolerance"
            elif abs_var_pct <= 5:
                item.variance_category = "Minor"
            elif abs_var_pct <= 10:
                item.variance_category = "Major"
            else:
                item.variance_category = "Critical"
            
            # Rate variance analysis (price variance)
            item.rate_variance = flt(item.actual_rate) - flt(item.planned_rate)
            item.rate_variance_amount = item.rate_variance * flt(item.actual_qty)
    
    def calculate_totals(self):
        """Calculate total variances with enhanced accuracy"""
        self.total_planned_qty = sum(flt(d.planned_qty) for d in self.materials)
        self.total_actual_qty = sum(flt(d.actual_qty) for d in self.materials)
        self.total_variance_qty = sum(flt(d.variance_qty) for d in self.materials)
        
        self.total_planned_cost = sum(flt(d.planned_amount) for d in self.materials)
        self.total_actual_cost = sum(flt(d.actual_amount) for d in self.materials)
        self.total_variance_cost = sum(flt(d.variance_amount) for d in self.materials)
        
        # Calculate variance percentage
        if self.total_planned_cost > 0:
            self.variance_percentage = (self.total_variance_cost / self.total_planned_cost) * 100
        else:
            self.variance_percentage = 0
        
        # Calculate efficiency metrics
        if self.total_actual_cost > 0 and self.total_planned_cost > 0:
            self.efficiency_percentage = (self.total_planned_cost / self.total_actual_cost) * 100
        else:
            self.efficiency_percentage = 100
    
    def assess_variance_status(self):
        """Assess variance severity based on configurable thresholds"""
        variance_pct = abs(flt(self.variance_percentage))
        
        # Get tolerance settings (with fallback defaults)
        try:
            tolerance_minor = flt(frappe.db.get_single_value("Production Settings", "variance_tolerance_minor")) or 2.0
            tolerance_major = flt(frappe.db.get_single_value("Production Settings", "variance_tolerance_major")) or 5.0
            tolerance_critical = flt(frappe.db.get_single_value("Production Settings", "variance_tolerance_critical")) or 10.0
        except:
            tolerance_minor = 2.0
            tolerance_major = 5.0
            tolerance_critical = 10.0
        
        if variance_pct <= tolerance_minor:
            self.variance_status = "Within Tolerance"
        elif variance_pct <= tolerance_major:
            self.variance_status = "Minor Variance"
        elif variance_pct <= tolerance_critical:
            self.variance_status = "Major Variance"
        else:
            self.variance_status = "Critical Variance"
    
    # ═══════════════════════════════════════════════════════════
    # 📦 STOCK ENTRY CREATION - ENHANCED
    # ═══════════════════════════════════════════════════════════
    
    def create_stock_entry(self):
        """Create stock entry for material consumption with enhanced validation"""
        if self.stock_entry:
            return  # Already created
        
        try:
            production = frappe.get_doc("Production", self.production)
            
            se = frappe.new_doc("Stock Entry")
            se.stock_entry_type = "Material Consumption for Manufacture"
            se.production = self.production
            se.company = production.company
            se.posting_date = self.posting_date or getdate()
            se.posting_time = self.posting_time or now().split(' ')[1]
            se.set_posting_time = 1
            se.remarks = f"Material consumption for {self.name} - Production: {self.production}"
            
            # Add consumed materials (using ACTUAL quantities)
            items_added = 0
            for item in self.materials:
                actual_qty = flt(item.variance_qty)
                
                if actual_qty <= 0:
                    continue  # Skip zero or negative quantities
                
                warehouse = item.warehouse or production.source_warehouse
                if not warehouse:
                    frappe.throw(
                        f"Warehouse not specified for item {item.item_code}. "
                        f"Please set warehouse in materials table or production order."
                    )
                
                # Validate stock availability
                stock_balance = get_stock_balance(item.item_code, warehouse)
                if stock_balance < actual_qty:
                    frappe.msgprint(
                        f"⚠️ Insufficient stock for {item.item_code} in {warehouse}. "
                        f"Available: {stock_balance}, Required: {actual_qty}",
                        indicator="orange"
                    )
                
                se_item = {
                    "item_code": item.item_code,
                    "qty": actual_qty,
                    "s_warehouse": warehouse,
                    "basic_rate": flt(item.actual_rate),
                    "allow_zero_valuation_rate": 0,
                    "expense_account": get_expense_account(item.item_code, production.company)
                }
                
                # Add cost center if available
                if hasattr(production, 'cost_center') and production.cost_center:
                    se_item["cost_center"] = production.cost_center
                
                # Add batch/serial if tracked
                if hasattr(item, 'batch_no') and item.batch_no:
                    se_item["batch_no"] = item.batch_no
                if hasattr(item, 'serial_no') and item.serial_no:
                    se_item["serial_no"] = item.serial_no
                
                se.append("items", se_item)
                items_added += 1
            
            if items_added == 0:
                frappe.throw("No materials to consume. Please add actual quantities greater than zero.")
            
            # Save and submit
            se.insert()
            se.submit()
            
            self.db_set("stock_entry", se.name)
            self.db_set("status", "Submitted")
            
            frappe.msgprint(
                f"✅ Stock Entry {se.name} created successfully with {items_added} items",
                indicator="green"
            )
            
        except Exception as e:
            frappe.log_error(
                title="Production Material Consumption - Stock Entry Error",
                message=f"Document: {self.name}\nProduction: {self.production}\nError: {str(e)}"
            )
            frappe.throw(f"Failed to create Stock Entry: {str(e)}")
    
    def should_auto_adjust(self):
        """Determine if variance should trigger automatic adjustment"""
        # Only adjust if variance is significant
        if self.variance_status not in ["Major Variance", "Critical Variance"]:
            return False
        
        # Check if auto-adjustment is enabled
        try:
            auto_adjust = cint(frappe.db.get_single_value("Production Settings", "auto_adjust_variance"))
            return auto_adjust == 1
        except:
            return False
    
    @frappe.whitelist()
    def create_adjustment_entry(self, remarks=None):
        """Create stock adjustment entry for variance"""
        if self.adjustment_posted:
            frappe.throw("Adjustment already posted")
        
        try:
            production = frappe.get_doc("Production", self.production)
            
            # Determine entry type
            net_variance = flt(self.total_variance_cost)
            
            se = frappe.new_doc("Stock Entry")
            se.stock_entry_type = "Material Issue" if net_variance > 0 else "Material Receipt"
            se.production = self.production
            se.company = production.company
            se.posting_date = getdate()
            se.set_posting_time = 1
            se.remarks = remarks or f"Variance Adjustment for {self.name} - {self.variance_status}"
            
            # Add items with significant variance
            items_added = 0
            for item in self.materials:
                variance_qty = flt(item.variance_qty)
                
                if abs(variance_qty) <= 0.001:  # Ignore tiny variances
                    continue
                
                warehouse = item.warehouse or self.source_warehouse
                if not warehouse:
                    continue
                
                se_item = {
                    "item_code": item.item_code,
                    "qty": abs(variance_qty),
                    "basic_rate": flt(item.actual_rate),
                    "expense_account": get_expense_account(item.item_code, production.company),
                    "remarks": getattr(item, 'variance_reason', None) or f"Variance adjustment: {variance_qty:.2f}"
                }
                
                # Set warehouse based on variance type
                if variance_qty > 0:  # Over-consumption
                    se_item["s_warehouse"] = warehouse
                else:  # Under-consumption
                    se_item["t_warehouse"] = warehouse
                
                # Add cost center
                if hasattr(production, 'cost_center') and production.cost_center:
                    se_item["cost_center"] = production.cost_center
                
                # Add batch if available
                if hasattr(item, 'batch_no') and item.batch_no:
                    se_item["batch_no"] = item.batch_no
                
                se.append("items", se_item)
                items_added += 1
            
            if items_added > 0:
                se.insert()
                se.submit()
                
                self.db_set("adjustment_entry", se.name)
                self.db_set("adjustment_posted", 1)
                
                frappe.msgprint(
                    f"✅ Adjustment Entry {se.name} posted successfully with {items_added} items",
                    indicator="green"
                )
                
                return {
                    "success": True,
                    "adjustment_entry": se.name,
                    "items_adjusted": items_added,
                    "message": "Adjustment posted successfully"
                }
            else:
                frappe.msgprint("No significant variance to adjust", indicator="orange")
                return {
                    "success": False,
                    "message": "No significant variance to adjust"
                }
                
        except Exception as e:
            frappe.log_error(
                title="Production Material Consumption - Adjustment Entry Error",
                message=f"Document: {self.name}\nError: {str(e)}"
            )
            frappe.throw(f"Failed to create adjustment entry: {str(e)}")
    
    def update_production_status(self):
        """Update production order with consumption data"""
        try:
            production = frappe.get_doc("Production", self.production)
            production.add_comment(
                "Comment", 
                f"Material consumption recorded: {self.name}<br>"
                f"Variance: {self.variance_status} ({flt(self.variance_percentage):.2f}%)<br>"
                f"Total Variance Cost: {self.get_formatted('total_variance_cost')}"
            )
            production.save(ignore_permissions=True)
        except Exception as e:
            frappe.log_error(
                title="Production Material Consumption - Update Production Error",
                message=f"Production: {self.production}\nError: {str(e)}"
            )
    
    # ═══════════════════════════════════════════════════════════
    # 🤖 AI INSIGHTS & ANALYTICS - ENHANCED
    # ═══════════════════════════════════════════════════════════
    
    @frappe.whitelist()
    def generate_ai_insights(self):
        """Generate AI-powered insights for variance analysis"""
        insights = {
            "analysis_date": now(),
            "variance_status": self.variance_status,
            "total_variance_pct": flt(self.variance_percentage),
            "total_variance_cost": flt(self.total_variance_cost),
            "efficiency_percentage": flt(self.efficiency_percentage),
            "patterns": [],
            "recommendations": [],
            "risk_factors": []
        }
        
        # Analyze patterns
        critical_items = [d for d in self.materials if d.variance_category == "Critical"]
        major_items = [d for d in self.materials if d.variance_category == "Major"]
        
        if critical_items:
            insights["patterns"].append({
                "type": "Critical Items Detected",
                "count": len(critical_items),
                "detail": f"{len(critical_items)} items have critical variance (>10%)",
                "items": [
                    {
                        "item": d.item_code,
                        "variance_pct": flt(d.variance_percentage),
                        "variance_qty": flt(d.variance_qty)
                    } for d in critical_items[:5]
                ]
            })
        
        if major_items:
            insights["patterns"].append({
                "type": "Major Variances",
                "count": len(major_items),
                "detail": f"{len(major_items)} items have major variance (5-10%)"
            })
        
        # Item group analysis
        item_group_variances = {}
        for item in self.materials:
            group = item.item_group or "Uncategorized"
            if group not in item_group_variances:
                item_group_variances[group] = {
                    "variances": [],
                    "total_cost_variance": 0
                }
            item_group_variances[group]["variances"].append(flt(item.variance_percentage))
            item_group_variances[group]["total_cost_variance"] += flt(item.variance_amount)
        
        for group, data in item_group_variances.items():
            avg_variance = sum(data["variances"]) / len(data["variances"])
            if abs(avg_variance) > 5:
                insights["patterns"].append({
                    "type": "Item Group Pattern",
                    "group": group,
                    "avg_variance": avg_variance,
                    "item_count": len(data["variances"]),
                    "total_cost_impact": data["total_cost_variance"]
                })
        
        # Generate recommendations
        if self.variance_status == "Critical Variance":
            insights["recommendations"].append({
                "priority": "High",
                "action": "Immediate Investigation Required",
                "detail": "Variance exceeds critical threshold. Review production process, material quality, and operator training."
            })
        
        if critical_items:
            insights["recommendations"].append({
                "priority": "High",
                "action": "Review Critical Items",
                "detail": f"{len(critical_items)} items have critical variance. Check for: quality issues, measurement errors, or process inefficiencies."
            })
        
        # Efficiency recommendations
        if flt(self.efficiency_percentage) < 90:
            insights["recommendations"].append({
                "priority": "Medium",
                "action": "Improve Process Efficiency",
                "detail": f"Current efficiency at {flt(self.efficiency_percentage):.1f}%. Target: >95%. Review material handling and waste management."
            })
        
        # Historical comparison
        historical_avg = get_historical_variance(self.finished_item)
        if historical_avg:
            if abs(self.variance_percentage) > historical_avg * 1.5:
                insights["risk_factors"].append({
                    "factor": "Above Historical Average",
                    "severity": "High",
                    "detail": f"Current variance ({flt(self.variance_percentage):.2f}%) is {((abs(self.variance_percentage) / historical_avg) - 1) * 100:.1f}% higher than historical average ({historical_avg:.2f}%)"
                })
        
        # Rate variance analysis
        rate_variances = [d for d in self.materials if abs(flt(d.rate_variance_amount)) > 100]
        if rate_variances:
            total_rate_variance = sum(flt(d.rate_variance_amount) for d in rate_variances)
            insights["risk_factors"].append({
                "factor": "Significant Price Variance",
                "severity": "Medium",
                "detail": f"Rate variances detected in {len(rate_variances)} items, total impact: {fmt_money(total_rate_variance)}"
            })
        
        # Store insights
        self.db_set("ai_insights", json.dumps(insights, indent=2, default=str))
        
        return insights
    
    # ═══════════════════════════════════════════════════════════
    # 📊 REPORTING & ANALYTICS - ENHANCED
    # ═══════════════════════════════════════════════════════════
    
    @frappe.whitelist()
    def generate_variance_report(self):
        """Generate detailed variance analysis report"""
        
        # Categorize variances
        favorable = []
        unfavorable = []
        critical = []
        rate_variances = []
        
        for item in self.materials:
            variance_data = {
                "item_code": item.item_code,
                "item_name": item.item_name,
                "item_group": item.item_group,
                "planned_qty": flt(item.planned_qty),
                "actual_qty": flt(item.actual_qty),
                "variance_qty": flt(item.variance_qty),
                "variance_pct": flt(item.variance_percentage),
                "planned_amount": flt(item.planned_amount),
                "actual_amount": flt(item.actual_amount),
                "variance_amount": flt(item.variance_amount),
                "variance_category": item.variance_category,
                "rate_variance": flt(item.rate_variance),
                "rate_variance_amount": flt(item.rate_variance_amount),
                "reason": getattr(item, 'variance_reason', '')
            }
            
            # Categorize
            if abs(item.variance_percentage) > 10:
                critical.append(variance_data)
            elif item.variance_qty < 0:  # Under-consumption
                favorable.append(variance_data)
            elif item.variance_qty > 0:  # Over-consumption
                unfavorable.append(variance_data)
            
            # Track significant rate variances
            if abs(flt(item.rate_variance_amount)) > 10:
                rate_variances.append(variance_data)
        
        # Get AI insights
        ai_insights = None
        if self.ai_insights:
            try:
                ai_insights = json.loads(self.ai_insights)
            except:
                pass
        
        report = {
            "summary": {
                "production": self.production,
                "finished_item": self.finished_item,
                "produced_qty": flt(self.produced_qty),
                "total_planned_cost": flt(self.total_planned_cost),
                "total_actual_cost": flt(self.total_actual_cost),
                "total_variance_cost": flt(self.total_variance_cost),
                "variance_percentage": flt(self.variance_percentage),
                "variance_status": self.variance_status,
                "efficiency_percentage": flt(self.efficiency_percentage),
                "posting_date": str(self.posting_date or getdate())
            },
            "favorable_variances": sorted(favorable, key=lambda x: abs(x['variance_amount']), reverse=True),
            "unfavorable_variances": sorted(unfavorable, key=lambda x: abs(x['variance_amount']), reverse=True),
            "critical_variances": sorted(critical, key=lambda x: abs(x['variance_pct']), reverse=True),
            "rate_variances": sorted(rate_variances, key=lambda x: abs(x['rate_variance_amount']), reverse=True),
            "total_items": len(self.materials),
            "items_with_variance": len([d for d in self.materials if abs(d.variance_qty) > 0.001]),
            "ai_insights": ai_insights
        }
        
        return report


# ═══════════════════════════════════════════════════════════
# 🔧 HELPER FUNCTIONS
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def get_stock_balance(item_code, warehouse):
    """
    Get current stock balance for an item in a warehouse
    """
    try:
        if not item_code or not warehouse:
            return 0.0
        
        balance = frappe.db.sql("""
            SELECT actual_qty 
            FROM `tabBin` 
            WHERE item_code = %s AND warehouse = %s
        """, (item_code, warehouse))
        
        return flt(balance[0][0]) if balance else 0.0
        
    except Exception:
        return 0.0


def get_valuation_rate(item_code, warehouse):
    """
    Get valuation rate for an item in a warehouse
    """
    try:
        if not item_code or not warehouse:
            return 0.0
        
        # Try to get from Bin
        valuation_rate = frappe.db.sql("""
            SELECT valuation_rate 
            FROM `tabBin` 
            WHERE item_code = %s AND warehouse = %s
        """, (item_code, warehouse))
        
        if valuation_rate and valuation_rate[0][0]:
            return flt(valuation_rate[0][0])
        
        # Fallback to item's last purchase rate
        last_purchase_rate = frappe.db.get_value("Item", item_code, "last_purchase_rate")
        return flt(last_purchase_rate) or 0.0
        
    except Exception:
        return 0.0


def get_expense_account(item_code, company):
    """
    Get expense account for an item
    """
    try:
        # Get default expense account from company
        default_account = frappe.db.get_value("Company", company, "default_expense_account")
        
        if not default_account:
            # Get from item's default expense account
            item_defaults = frappe.db.get_value("Item Default", 
                {"parent": item_code, "company": company}, 
                "expense_account")
            
            if item_defaults:
                return item_defaults
        
        # Get from item group
        if not default_account:
            item_group = frappe.db.get_value("Item", item_code, "item_group")
            if item_group:
                group_defaults = frappe.db.get_value("Item Group Default", 
                    {"parent": item_group, "company": company}, 
                    "expense_account")
                if group_defaults:
                    return group_defaults
        
        return default_account or "Stock Received But Not Billed - SC"
        
    except Exception:
        return "Stock Received But Not Billed - SC"


def get_historical_variance(finished_item, days=90):
    """
    Get historical variance percentage for a finished item
    """
    try:
        if not finished_item:
            return None
        
        from_date = add_days(getdate(), -days)
        
        # Get historical variance data
        variances = frappe.db.sql("""
            SELECT variance_percentage 
            FROM `tabProduction Material Consumption`
            WHERE finished_item = %s 
                AND docstatus = 1 
                AND posting_date >= %s
                AND variance_percentage IS NOT NULL
            ORDER BY posting_date DESC
            LIMIT 10
        """, (finished_item, from_date))
        
        if not variances:
            return None
        
        # Calculate average variance (absolute values)
        total_var = sum(abs(flt(v[0])) for v in variances)
        avg_variance = total_var / len(variances)
        
        return avg_variance
        
    except Exception:
        return None


@frappe.whitelist()
def get_material_shortage_details(production, produced_qty=None):
    """
    Get detailed shortage information for production materials
    """
    try:
        production_doc = frappe.get_doc("Production", production)
        planned_qty = flt(production_doc.planned_qty)
        
        if not produced_qty:
            produced_qty = planned_qty
        
        qty_ratio = flt(produced_qty) / planned_qty if planned_qty > 0 else 1
        
        shortage_details = []
        total_shortfall = 0
        
        for item in production_doc.materials:
            item_code = item.item_code
            warehouse = item.warehouse or production_doc.source_warehouse
            
            if not item_code or not warehouse:
                continue
            
            # Calculate required quantity
            material_qty_required = flt(item.qty_required)
            wastage_pct = flt(item.wastage_pct) or 0
            wastage_qty = material_qty_required * (wastage_pct / 100)
            total_qty_required = material_qty_required + wastage_qty
            
            # Scale to produced quantity
            required_qty = total_qty_required * qty_ratio
            
            # Get stock balance
            stock_balance = get_stock_balance(item_code, warehouse)
            shortfall = max(0, required_qty - stock_balance)
            
            if shortfall > 0:
                total_shortfall += shortfall
                
                # Get item details
                item_doc = frappe.get_cached_doc("Item", item_code)
                
                shortage_details.append({
                    "item_code": item_code,
                    "item_name": item.item_name or item_doc.item_name,
                    "warehouse": warehouse,
                    "required_qty": required_qty,
                    "stock_balance": stock_balance,
                    "shortfall_qty": shortfall,
                    "uom": item.uom or item_doc.stock_uom,
                    "rate": flt(item.rate) or get_valuation_rate(item_code, warehouse),
                    "allow_substitution": item.allow_substitution or 0
                })
        
        return {
            "production": production,
            "planned_qty": planned_qty,
            "produced_qty": produced_qty,
            "qty_ratio": qty_ratio,
            "shortage_details": shortage_details,
            "total_shortfall": total_shortfall,
            "has_shortage": total_shortfall > 0
        }
        
    except Exception as e:
        frappe.log_error(
            title="Material Shortage Details Error",
            message=f"Production: {production}\nError: {str(e)}"
        )
        return {
            "production": production,
            "shortage_details": [],
            "total_shortfall": 0,
            "has_shortage": False,
            "error": str(e)
        }


# ═══════════════════════════════════════════════════════════
# 📊 DASHBOARD AND REPORTING METHODS
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def get_variance_analysis_dashboard(production=None, from_date=None, to_date=None):
    """
    Get variance analysis dashboard data
    """
    try:
        filters = {"docstatus": 1}
        
        if production:
            filters["production"] = production
        
        if from_date:
            filters["posting_date"] = [">=", from_date]
        
        if to_date:
            if "posting_date" in filters and isinstance(filters["posting_date"], list):
                filters["posting_date"].append("<=", to_date)
            else:
                filters["posting_date"] = ["<=", to_date]
        
        # Get consumption records
        records = frappe.get_all(
            "Production Material Consumption",
            filters=filters,
            fields=[
                "name", "production", "finished_item", "produced_qty",
                "total_planned_cost", "total_actual_cost", "total_variance_cost",
                "variance_percentage", "variance_status", "posting_date", "company"
            ],
            order_by="posting_date desc",
            limit=50
        )
        
        # Calculate statistics
        total_records = len(records)
        within_tolerance = len([r for r in records if r.variance_status == "Within Tolerance"])
        minor_variance = len([r for r in records if r.variance_status == "Minor Variance"])
        major_variance = len([r for r in records if r.variance_status == "Major Variance"])
        critical_variance = len([r for r in records if r.variance_status == "Critical Variance"])
        
        # Calculate cost impact
        total_variance_cost = sum(flt(r.total_variance_cost) for r in records)
        avg_variance_pct = sum(flt(r.variance_percentage) for r in records) / total_records if total_records > 0 else 0
        
        # Get top variances
        top_variances = sorted(records, key=lambda x: abs(flt(x.total_variance_cost)), reverse=True)[:10]
        
        # Group by item
        item_variance_summary = {}
        for record in records:
            item = record.finished_item
            if item not in item_variance_summary:
                item_variance_summary[item] = {
                    "count": 0,
                    "total_variance_cost": 0,
                    "avg_variance_pct": 0,
                    "productions": []
                }
            
            item_variance_summary[item]["count"] += 1
            item_variance_summary[item]["total_variance_cost"] += flt(record.total_variance_cost)
            item_variance_summary[item]["productions"].append(record.production)
        
        # Calculate average per item
        for item in item_variance_summary:
            item_records = [r for r in records if r.finished_item == item]
            if item_records:
                item_variance_summary[item]["avg_variance_pct"] = sum(flt(r.variance_percentage) for r in item_records) / len(item_records)
        
        # Sort items by total variance cost
        top_items = sorted(
            [(item, data) for item, data in item_variance_summary.items()],
            key=lambda x: abs(x[1]["total_variance_cost"]),
            reverse=True
        )[:10]
        
        dashboard_data = {
            "summary": {
                "total_records": total_records,
                "within_tolerance": within_tolerance,
                "minor_variance": minor_variance,
                "major_variance": major_variance,
                "critical_variance": critical_variance,
                "total_variance_cost": total_variance_cost,
                "avg_variance_pct": avg_variance_pct
            },
            "top_variances": top_variances,
            "top_items": [{"item": item, **data} for item, data in top_items],
            "recent_records": records[:10]
        }
        
        return dashboard_data
        
    except Exception as e:
        frappe.log_error(
            title="Variance Dashboard Error",
            message=f"Error: {str(e)}"
        )
        return {
            "summary": {
                "total_records": 0,
                "within_tolerance": 0,
                "minor_variance": 0,
                "major_variance": 0,
                "critical_variance": 0,
                "total_variance_cost": 0,
                "avg_variance_pct": 0
            },
            "top_variances": [],
            "top_items": [],
            "recent_records": []
        }


@frappe.whitelist()
def get_material_consumption_trends(item_code=None, days=30):
    """
    Get material consumption trends for analysis
    """
    try:
        from_date = add_days(getdate(), -days)
        
        filters = {
            "docstatus": 1,
            "posting_date": [">=", from_date]
        }
        
        if item_code:
            filters["finished_item"] = item_code
        
        records = frappe.get_all(
            "Production Material Consumption",
            filters=filters,
            fields=[
                "name", "posting_date", "finished_item", "production",
                "total_variance_cost", "variance_percentage", "variance_status"
            ],
            order_by="posting_date"
        )
        
        # Group by date
        daily_trends = {}
        for record in records:
            date_str = str(record.posting_date)
            if date_str not in daily_trends:
                daily_trends[date_str] = {
                    "date": date_str,
                    "count": 0,
                    "total_variance": 0,
                    "avg_variance_pct": 0,
                    "critical_count": 0
                }
            
            daily_trends[date_str]["count"] += 1
            daily_trends[date_str]["total_variance"] += flt(record.total_variance_cost)
            
            if record.variance_status == "Critical Variance":
                daily_trends[date_str]["critical_count"] += 1
        
        # Calculate averages
        for date_str in daily_trends:
            date_records = [r for r in records if str(r.posting_date) == date_str]
            if date_records:
                daily_trends[date_str]["avg_variance_pct"] = sum(
                    flt(r.variance_percentage) for r in date_records
                ) / len(date_records)
        
        trends_list = sorted(daily_trends.values(), key=lambda x: x["date"])
        
        # Calculate moving average (3-day)
        moving_avg = []
        for i in range(len(trends_list)):
            if i >= 2:
                avg = sum(trends_list[j]["avg_variance_pct"] for j in range(i-2, i+1)) / 3
                moving_avg.append({
                    "date": trends_list[i]["date"],
                    "moving_avg": avg
                })
        
        return {
            "daily_trends": trends_list,
            "moving_average": moving_avg,
            "total_days": len(trends_list),
            "total_records": len(records),
            "critical_days": len([t for t in trends_list if t["critical_count"] > 0])
        }
        
    except Exception as e:
        frappe.log_error(
            title="Consumption Trends Error",
            message=f"Error: {str(e)}"
        )
        return {
            "daily_trends": [],
            "moving_average": [],
            "total_days": 0,
            "total_records": 0,
            "critical_days": 0
        }


@frappe.whitelist()
def suggest_substitute_items(item_code, warehouse=None):
    """
    Suggest substitute items based on item group and properties
    """
    try:
        if not item_code:
            return []
        
        item_doc = frappe.get_cached_doc("Item", item_code)
        
        # Get items from same item group with similar properties
        substitutes = frappe.get_all(
            "Item",
            filters={
                "item_group": item_doc.item_group,
                "stock_uom": item_doc.stock_uom,
                "disabled": 0,
                "is_stock_item": 1,
                "name": ["!=", item_code]
            },
            fields=["name", "item_name", "stock_uom", "description", "standard_rate"]
        )
        
        # Add stock information
        for sub in substitutes:
            if warehouse:
                sub["stock_balance"] = get_stock_balance(sub["name"], warehouse)
                sub["valuation_rate"] = get_valuation_rate(sub["name"], warehouse)
            else:
                sub["stock_balance"] = 0
                sub["valuation_rate"] = sub["standard_rate"]
            
            # Calculate similarity score
            sub["similarity_score"] = calculate_item_similarity(item_doc, sub["name"])
        
        # Sort by similarity score and stock availability
        substitutes.sort(key=lambda x: (x["similarity_score"], x["stock_balance"]), reverse=True)
        
        return substitutes[:10]  # Return top 10
        
    except Exception as e:
        frappe.log_error(
            title="Substitute Suggestions Error",
            message=f"Item: {item_code}\nError: {str(e)}"
        )
        return []


def calculate_item_similarity(item1_doc, item2_name):
    """
    Calculate similarity between two items
    """
    try:
        item2_doc = frappe.get_cached_doc("Item", item2_name)
        score = 0
        
        # Item group match
        if item1_doc.item_group == item2_doc.item_group:
            score += 30
        
        # UOM match
        if item1_doc.stock_uom == item2_doc.stock_uom:
            score += 20
        
        # Check if item2 is in item1's substitute list
        substitutes = frappe.get_all(
            "Item Substitute",
            filters={"parent": item1_doc.name},
            fields=["item_code"]
        )
        
        for sub in substitutes:
            if sub["item_code"] == item2_name:
                score += 50  # Highest priority for defined substitutes
        
        # Similar rate (within 20%)
        rate1 = flt(item1_doc.standard_rate)
        rate2 = flt(item2_doc.standard_rate)
        if rate1 > 0 and rate2 > 0:
            rate_diff = abs(rate1 - rate2) / rate1
            if rate_diff <= 0.2:
                score += 20 - (rate_diff * 100)
        
        return min(score, 100)  # Cap at 100
        
    except Exception:
        return 0


@frappe.whitelist()
def bulk_update_actual_quantities(consumption_docname, updates):
    """
    Bulk update actual quantities for multiple items
    """
    try:
        if isinstance(updates, str):
            updates = json.loads(updates)
        
        doc = frappe.get_doc("Production Material Consumption", consumption_docname)
        
        updated_items = []
        for update in updates:
            item_code = update.get("item_code")
            actual_qty = flt(update.get("actual_qty"))
            actual_rate = flt(update.get("actual_rate"))
            variance_reason = update.get("variance_reason", "")
            
            for item in doc.materials:
                if item.item_code == item_code:
                    item.actual_qty = actual_qty
                    if actual_rate > 0:
                        item.actual_rate = actual_rate
                    if variance_reason:
                        item.variance_reason = variance_reason
                    
                    updated_items.append({
                        "item_code": item_code,
                        "actual_qty": actual_qty,
                        "previous_qty": flt(item.planned_qty)
                    })
                    break
        
        # Recalculate
        doc.calculate_variances()
        doc.assess_variance_status()
        doc.calculate_totals()
        doc.save()
        
        return {
            "success": True,
            "updated_items": updated_items,
            "total_variance_cost": doc.total_variance_cost,
            "variance_status": doc.variance_status
        }
        
    except Exception as e:
        frappe.log_error(
            title="Bulk Update Error",
            message=f"Document: {consumption_docname}\nError: {str(e)}"
        )
        return {
            "success": False,
            "error": str(e)
        }


@frappe.whitelist()
def export_variance_report(consumption_docname, format="csv"):
    """
    Export variance report in specified format
    """
    try:
        doc = frappe.get_doc("Production Material Consumption", consumption_docname)
        report_data = doc.generate_variance_report()
        
        if format.lower() == "csv":
            import csv
            from io import StringIO
            
            output = StringIO()
            writer = csv.writer(output)
            
            # Write summary
            writer.writerow(["Variance Analysis Report"])
            writer.writerow(["Production:", doc.production])
            writer.writerow(["Finished Item:", doc.finished_item])
            writer.writerow(["Produced Quantity:", doc.produced_qty])
            writer.writerow(["Total Variance Cost:", doc.total_variance_cost])
            writer.writerow(["Variance Percentage:", f"{doc.variance_percentage:.2f}%"])
            writer.writerow(["Variance Status:", doc.variance_status])
            writer.writerow([])
            
            # Write material details
            writer.writerow(["Material Details"])
            writer.writerow([
                "Item Code", "Item Name", "Planned Qty", "Actual Qty",
                "Variance Qty", "Variance %", "Planned Cost", "Actual Cost",
                "Variance Cost", "Category", "Reason"
            ])
            
            for item in doc.materials:
                writer.writerow([
                    item.item_code,
                    item.item_name,
                    f"{item.planned_qty:.2f}",
                    f"{item.actual_qty:.2f}",
                    f"{item.variance_qty:.2f}",
                    f"{item.variance_percentage:.2f}%",
                    f"{item.planned_amount:.2f}",
                    f"{item.actual_amount:.2f}",
                    f"{item.variance_amount:.2f}",
                    item.variance_category,
                    getattr(item, 'variance_reason', '')
                ])
            
            csv_content = output.getvalue()
            output.close()
            
            return {
                "success": True,
                "format": "csv",
                "content": csv_content,
                "filename": f"variance_report_{doc.name}.csv"
            }
        
        elif format.lower() == "json":
            return {
                "success": True,
                "format": "json",
                "content": json.dumps(report_data, indent=2, default=str),
                "filename": f"variance_report_{doc.name}.json"
            }
        
        else:
            return {
                "success": False,
                "error": f"Unsupported format: {format}"
            }
            
    except Exception as e:
        frappe.log_error(
            title="Export Variance Report Error",
            message=f"Document: {consumption_docname}\nError: {str(e)}"
        )
        return {
            "success": False,
            "error": str(e)
        }


# ═══════════════════════════════════════════════════════════
# 🎯 VALIDATION AND UTILITY FUNCTIONS
# ═══════════════════════════════════════════════════════════

def validate_material_availability(consumption_doc):
    """
    Validate material availability before submission
    """
    warnings = []
    errors = []
    
    for item in consumption_doc.materials:
        actual_qty = flt(item.actual_qty)
        warehouse = item.warehouse
        
        if actual_qty <= 0:
            continue
        
        stock_balance = get_stock_balance(item.item_code, warehouse)
        
        if stock_balance < actual_qty:
            shortfall = actual_qty - stock_balance
            
            if shortfall <= (actual_qty * 0.1):  # Less than 10% shortfall
                warnings.append({
                    "item": item.item_code,
                    "required": actual_qty,
                    "available": stock_balance,
                    "shortfall": shortfall,
                    "warehouse": warehouse
                })
            else:  # More than 10% shortfall
                errors.append({
                    "item": item.item_code,
                    "required": actual_qty,
                    "available": stock_balance,
                    "shortfall": shortfall,
                    "warehouse": warehouse
                })
    
    return {
        "warnings": warnings,
        "errors": errors,
        "has_warnings": len(warnings) > 0,
        "has_errors": len(errors) > 0
    }


@frappe.whitelist()
def check_shortages_before_submission(consumption_docname):
    """
    Check for shortages before submission
    """
    try:
        doc = frappe.get_doc("Production Material Consumption", consumption_docname)
        validation = validate_material_availability(doc)
        
        if validation["has_errors"]:
            error_msg = "Critical Shortages Detected:\n\n"
            for error in validation["errors"]:
                error_msg += f"• {error['item']}: Required {error['required']}, Available {error['available']} in {error['warehouse']}\n"
            
            return {
                "can_submit": False,
                "message": error_msg,
                "errors": validation["errors"],
                "warnings": validation["warnings"]
            }
        
        elif validation["has_warnings"]:
            warning_msg = "Minor Shortages Detected:\n\n"
            for warning in validation["warnings"]:
                warning_msg += f"• {warning['item']}: Shortfall of {warning['shortfall']} units\n"
            
            return {
                "can_submit": True,
                "message": warning_msg,
                "errors": [],
                "warnings": validation["warnings"]
            }
        
        else:
            return {
                "can_submit": True,
                "message": "All materials available",
                "errors": [],
                "warnings": []
            }
            
    except Exception as e:
        return {
            "can_submit": False,
            "message": f"Error checking shortages: {str(e)}",
            "errors": [],
            "warnings": []
        }


# ═══════════════════════════════════════════════════════════
# 🔄 BATCH PROCESSING METHODS
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def batch_create_consumption_records(productions):
    """
    Batch create consumption records for multiple productions
    """
    try:
        if isinstance(productions, str):
            productions = json.loads(productions)
        
        created = []
        skipped = []
        errors = []
        
        for production in productions:
            try:
                # Check if consumption already exists
                existing = frappe.db.exists(
                    "Production Material Consumption",
                    {"production": production, "docstatus": ["!=", 2]}
                )
                
                if existing:
                    skipped.append({
                        "production": production,
                        "reason": "Consumption record already exists"
                    })
                    continue
                
                # Create new consumption record
                prod_doc = frappe.get_doc("Production", production)
                
                consumption = frappe.new_doc("Production Material Consumption")
                consumption.production = production
                consumption.company = prod_doc.company
                consumption.finished_item = prod_doc.finished_item
                consumption.produced_qty = prod_doc.planned_qty
                consumption.source_warehouse = prod_doc.source_warehouse
                consumption.target_warehouse = prod_doc.target_warehouse
                consumption.posting_date = getdate()
                
                # Load materials
                consumption.load_production_materials()
                consumption.insert()
                
                created.append({
                    "production": production,
                    "consumption": consumption.name
                })
                
            except Exception as e:
                errors.append({
                    "production": production,
                    "error": str(e)
                })
        
        return {
            "success": True,
            "created": created,
            "skipped": skipped,
            "errors": errors,
            "total_processed": len(productions),
            "summary": f"Created {len(created)}, Skipped {len(skipped)}, Errors {len(errors)}"
        }
        
    except Exception as e:
        frappe.log_error(
            title="Batch Create Consumption Error",
            message=f"Error: {str(e)}"
        )
        return {
            "success": False,
            "error": str(e)
        }


# ═══════════════════════════════════════════════════════════
# 📈 PERFORMANCE MONITORING
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def get_performance_metrics(days=30):
    """
    Get performance metrics for material consumption
    """
    try:
        from_date = add_days(getdate(), -days)
        
        # Get all consumption records
        records = frappe.get_all(
            "Production Material Consumption",
            filters={
                "docstatus": 1,
                "posting_date": [">=", from_date]
            },
            fields=[
                "name", "production", "finished_item", "company",
                "total_variance_cost", "variance_percentage", "efficiency_percentage",
                "posting_date", "status"
            ]
        )
        
        if not records:
            return {
                "total_records": 0,
                "avg_variance": 0,
                "avg_efficiency": 100,
                "cost_savings": 0,
                "improvement_areas": []
            }
        
        # Calculate metrics
        total_variance = sum(abs(flt(r.total_variance_cost)) for r in records)
        avg_variance = sum(flt(r.variance_percentage) for r in records) / len(records)
        avg_efficiency = sum(flt(r.efficiency_percentage) for r in records) / len(records)
        
        # Calculate cost savings opportunities
        negative_variances = [r for r in records if flt(r.total_variance_cost) < 0]
        positive_variances = [r for r in records if flt(r.total_variance_cost) > 0]
        
        cost_savings = abs(sum(flt(r.total_variance_cost) for r in positive_variances))
        cost_overruns = abs(sum(flt(r.total_variance_cost) for r in negative_variances))
        
        # Identify improvement areas
        improvement_areas = []
        
        if avg_efficiency < 95:
            improvement_areas.append({
                "area": "Process Efficiency",
                "current": f"{avg_efficiency:.1f}%",
                "target": ">95%",
                "priority": "High" if avg_efficiency < 90 else "Medium"
            })
        
        if avg_variance > 5:
            improvement_areas.append({
                "area": "Variance Control",
                "current": f"{avg_variance:.1f}%",
                "target": "<5%",
                "priority": "High" if avg_variance > 10 else "Medium"
            })
        
        # Company performance
        company_performance = {}
        for record in records:
            company = record.company
            if company not in company_performance:
                company_performance[company] = {
                    "count": 0,
                    "total_variance": 0,
                    "avg_efficiency": 0
                }
            
            company_performance[company]["count"] += 1
            company_performance[company]["total_variance"] += abs(flt(record.total_variance_cost))
        
        # Calculate averages per company
        for company in company_performance:
            company_records = [r for r in records if r.company == company]
            company_performance[company]["avg_efficiency"] = sum(
                flt(r.efficiency_percentage) for r in company_records
            ) / len(company_records)
        
        return {
            "total_records": len(records),
            "avg_variance": avg_variance,
            "avg_efficiency": avg_efficiency,
            "cost_savings_opportunity": cost_savings,
            "cost_overruns": cost_overruns,
            "negative_variances": len(negative_variances),
            "positive_variances": len(positive_variances),
            "improvement_areas": improvement_areas,
            "company_performance": company_performance,
            "analysis_period": f"Last {days} days"
        }
        
    except Exception as e:
        frappe.log_error(
            title="Performance Metrics Error",
            message=f"Error: {str(e)}"
        )
        return {
            "total_records": 0,
            "avg_variance": 0,
            "avg_efficiency": 100,
            "cost_savings": 0,
            "improvement_areas": []
        }


# ═══════════════════════════════════════════════════════════
# 🔄 ADDITIONAL UTILITY FUNCTIONS
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def get_recent_consumptions(limit=10):
    """Get recent consumption records"""
    try:
        records = frappe.get_all(
            "Production Material Consumption",
            filters={"docstatus": 1},
            fields=["name", "production", "finished_item", "produced_qty", 
                   "variance_status", "posting_date", "total_variance_cost"],
            order_by="posting_date desc",
            limit=limit
        )
        
        for record in records:
            record["total_variance_cost_formatted"] = fmt_money(record["total_variance_cost"])
        
        return records
        
    except Exception as e:
        frappe.log_error(title="Get Recent Consumptions Error", message=str(e))
        return []


@frappe.whitelist()
def get_variance_summary_by_item(item_code, days=90):
    """Get variance summary for a specific item"""
    try:
        from_date = add_days(getdate(), -days)
        
        records = frappe.get_all(
            "Production Material Consumption",
            filters={
                "docstatus": 1,
                "finished_item": item_code,
                "posting_date": [">=", from_date]
            },
            fields=["name", "production", "produced_qty", "variance_percentage",
                   "total_variance_cost", "variance_status", "posting_date"]
        )
        
        if not records:
            return {"item": item_code, "records": [], "summary": {}}
        
        # Calculate statistics
        total_variance_cost = sum(flt(r.total_variance_cost) for r in records)
        avg_variance = sum(flt(r.variance_percentage) for r in records) / len(records)
        
        # Count by status
        status_counts = {}
        for r in records:
            status = r.variance_status
            status_counts[status] = status_counts.get(status, 0) + 1
        
        return {
            "item": item_code,
            "records": records,
            "summary": {
                "total_records": len(records),
                "total_variance_cost": total_variance_cost,
                "avg_variance_percentage": avg_variance,
                "status_counts": status_counts
            }
        }
        
    except Exception as e:
        frappe.log_error(title="Variance Summary by Item Error", message=str(e))
        return {"item": item_code, "records": [], "summary": {}}