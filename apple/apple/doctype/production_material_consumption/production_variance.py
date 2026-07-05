# ═══════════════════════════════════════════════════════════
# 📊 PRODUCTION VARIANCE (GAIN/LOSS) HANDLING
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def calculate_production_variance(production_consumption_id, actual_qty=None):
    """
    Calculate production variance for Production Material Consumption
    """
    try:
        if not production_consumption_id:
            return {
                "success": False,
                "error": "Production Material Consumption ID is required"
            }
        
        # Get the consumption document
        consumption_doc = frappe.get_doc("Production Material Consumption", production_consumption_id)
        
        if not consumption_doc.production:
            return {
                "success": False,
                "error": "No Production Order linked"
            }
        
        production_doc = frappe.get_doc("Production", consumption_doc.production)
        planned_qty = flt(production_doc.planned_qty)
        
        # Use provided actual_qty or from the document
        if actual_qty:
            actual_qty = flt(actual_qty)
        elif consumption_doc.produced_qty:
            actual_qty = flt(consumption_doc.produced_qty)
        else:
            return {
                "success": False,
                "error": "Please enter actual produced quantity"
            }
        
        if planned_qty <= 0:
            return {
                "success": False,
                "error": "Planned quantity must be greater than 0"
            }
        
        # Calculate variance
        variance_qty = actual_qty - planned_qty
        variance_percentage = (variance_qty / planned_qty) * 100 if planned_qty > 0 else 0
        
        # Get item details
        finished_item = consumption_doc.finished_item or production_doc.finished_item
        item = frappe.get_cached_doc("Item", finished_item)
        stock_uom = item.stock_uom
        
        # Get valuation rate
        valuation_rate = get_finished_item_valuation_rate(finished_item, consumption_doc.target_warehouse, consumption_doc.company)
        
        # Calculate variance value
        variance_value = variance_qty * valuation_rate
        
        # Determine variance type
        if variance_qty > 0:
            variance_type = "Production Gain"
            variance_nature = "Gain"
            variance_icon = "fa-arrow-up"
            variance_color = "green"
        elif variance_qty < 0:
            variance_type = "Production Loss"
            variance_nature = "Loss"
            variance_icon = "fa-arrow-down"
            variance_color = "red"
        else:
            variance_type = "No Variance"
            variance_nature = "None"
            variance_icon = "fa-equals"
            variance_color = "blue"
        
        # Get accounts
        inventory_account = get_company_inventory_account(consumption_doc.company)
        gain_loss_account = get_production_variance_account(consumption_doc.company)
        
        # Get stock entries for this production
        existing_stock_entries = get_existing_stock_entries(consumption_doc.production)
        
        return {
            "success": True,
            "variance_details": {
                "production_consumption": consumption_doc.name,
                "production": consumption_doc.production,
                "finished_item": finished_item,
                "item_name": item.item_name,
                "planned_qty": planned_qty,
                "actual_qty": actual_qty,
                "variance_qty": abs(variance_qty),
                "raw_variance_qty": variance_qty,
                "variance_percentage": variance_percentage,
                "stock_uom": stock_uom,
                "valuation_rate": valuation_rate,
                "variance_value": abs(variance_value),
                "raw_variance_value": variance_value,
                "variance_type": variance_type,
                "variance_nature": variance_nature,
                "variance_icon": variance_icon,
                "variance_color": variance_color,
                "target_warehouse": consumption_doc.target_warehouse,
                "inventory_account": inventory_account,
                "gain_loss_account": gain_loss_account,
                "company": consumption_doc.company,
                "existing_stock_entries": existing_stock_entries
            }
        }
        
    except Exception as e:
        frappe.log_error(
            title="Calculate Production Variance Error",
            message=f"Consumption: {production_consumption_id}\nError: {str(e)}"
        )
        return {
            "success": False,
            "error": str(e)
        }


def get_finished_item_valuation_rate(item_code, warehouse, company):
    """
    Get valuation rate for finished item
    """
    try:
        # Try to get from Bin
        if warehouse:
            valuation_rate = frappe.db.sql("""
                SELECT valuation_rate 
                FROM `tabBin` 
                WHERE item_code = %s AND warehouse = %s
            """, (item_code, warehouse))
            
            if valuation_rate and valuation_rate[0][0]:
                return flt(valuation_rate[0][0])
        
        # Try from Stock Ledger Entry
        valuation_rate = frappe.db.sql("""
            SELECT valuation_rate 
            FROM `tabStock Ledger Entry` 
            WHERE item_code = %s 
            ORDER BY posting_date DESC, posting_time DESC 
            LIMIT 1
        """, item_code)
        
        if valuation_rate and valuation_rate[0][0]:
            return flt(valuation_rate[0][0])
        
        # Try item's standard cost
        standard_rate = frappe.db.get_value("Item", item_code, "standard_rate")
        return flt(standard_rate) or 0.0
        
    except Exception:
        return 0.0


def get_company_inventory_account(company):
    """
    Get default inventory account for company
    """
    try:
        company_doc = frappe.get_cached_doc("Company", company)
        return company_doc.default_inventory_account or "Stock In Hand - SC"
    except Exception:
        return "Stock In Hand - SC"


def get_production_variance_account(company):
    """
    Get production variance account for a company
    """
    try:
        # Check if account is set in Prodction Settings
        variance_account = frappe.db.get_single_value("Prodction Settings", "production_variance_account")
        
        if variance_account:
            return variance_account
        
        # Try to get from Company default expense account
        company_doc = frappe.get_cached_doc("Company", company)
        return company_doc.default_expense_account or "Cost of Goods Sold - SC"
        
    except Exception:
        return "Cost of Goods Sold - SC"


def get_existing_stock_entries(production):
    """
    Get existing stock entries for production variance
    """
    try:
        stock_entries = frappe.get_all(
            "Stock Entry",
            filters={
                "production": production,
                "stock_entry_type": ["in", ["Manufacture", "Material Issue"]],
                "docstatus": 1
            },
            fields=["name", "stock_entry_type", "posting_date", "remarks"],
            order_by="posting_date desc"
        )
        
        return stock_entries
        
    except Exception:
        return []


@frappe.whitelist()
def create_production_variance_stock_entry(variance_data):
    """
    Create stock entry for production variance adjustment
    """
    try:
        if isinstance(variance_data, str):
            variance_data = json.loads(variance_data)
        
        # Validate required fields
        required_fields = ["production_consumption", "production", "finished_item", 
                          "variance_qty", "raw_variance_qty", "variance_type",
                          "target_warehouse", "company", "valuation_rate"]
        
        for field in required_fields:
            if field not in variance_data:
                return {
                    "success": False,
                    "error": f"Missing required field: {field}"
                }
        
        consumption_doc = frappe.get_doc("Production Material Consumption", variance_data["production_consumption"])
        
        variance_qty = abs(flt(variance_data["variance_qty"]))
        raw_variance_qty = flt(variance_data["raw_variance_qty"])
        variance_type = variance_data["variance_type"]
        valuation_rate = flt(variance_data["valuation_rate"])
        
        if variance_qty <= 0:
            return {
                "success": False,
                "error": "No variance quantity to adjust"
            }
        
        # Determine stock entry type
        if variance_type == "Production Gain":
            stock_entry_type = "Manufacture"
            is_gain = True
            remarks = f"Production Gain Adjustment for {consumption_doc.production} - Variance: +{variance_qty}"
        elif variance_type == "Production Loss":
            stock_entry_type = "Material Issue"
            is_gain = False
            remarks = f"Production Loss Adjustment for {consumption_doc.production} - Variance: -{variance_qty}"
        else:
            return {
                "success": False,
                "error": "Invalid variance type"
            }
        
        # Create stock entry
        se = frappe.new_doc("Stock Entry")
        se.stock_entry_type = stock_entry_type
        se.production = consumption_doc.production
        se.production_consumption = consumption_doc.name
        se.company = consumption_doc.company
        se.posting_date = getdate()
        se.set_posting_time = 1
        se.remarks = remarks
        
        # Get accounts
        inventory_account = variance_data.get("inventory_account", "Stock In Hand - SC")
        gain_loss_account = variance_data.get("gain_loss_account", "Cost of Goods Sold - SC")
        
        # Get cost center
        cost_center = get_cost_center_for_production(consumption_doc.production, consumption_doc.company)
        
        if is_gain:
            # Production Gain: Receive additional finished goods
            se_item = {
                "item_code": variance_data["finished_item"],
                "qty": variance_qty,
                "t_warehouse": variance_data["target_warehouse"],
                "basic_rate": valuation_rate,
                "expense_account": gain_loss_account,
                "cost_center": cost_center,
                "remarks": f"Production gain: +{variance_qty} units"
            }
            
            # Add account for manufacturing
            se_item["expense_account"] = gain_loss_account
            
            se.append("items", se_item)
        else:
            # Production Loss: Write off finished goods
            se_item = {
                "item_code": variance_data["finished_item"],
                "qty": variance_qty,
                "s_warehouse": variance_data["target_warehouse"],
                "basic_rate": valuation_rate,
                "expense_account": gain_loss_account,
                "cost_center": cost_center,
                "remarks": f"Production loss: -{variance_qty} units"
            }
            
            se.append("items", se_item)
        
        # Save and submit
        se.insert()
        se.submit()
        
        # Update consumption document
        update_consumption_with_variance(consumption_doc, se.name, variance_data)
        
        return {
            "success": True,
            "stock_entry": se.name,
            "variance_qty": raw_variance_qty,
            "variance_value": abs(variance_qty * valuation_rate),
            "message": f"Production variance adjustment entry {se.name} created successfully",
            "variance_type": variance_type
        }
        
    except Exception as e:
        frappe.log_error(
            title="Create Production Variance Stock Entry Error",
            message=f"Variance Data: {json.dumps(variance_data)}\nError: {str(e)}"
        )
        return {
            "success": False,
            "error": str(e)
        }


def get_cost_center_for_production(production, company):
    """
    Get cost center for production
    """
    try:
        # Try to get from production
        production_doc = frappe.get_doc("Production", production)
        if hasattr(production_doc, 'cost_center') and production_doc.cost_center:
            return production_doc.cost_center
        
        # Get company default cost center
        company_doc = frappe.get_cached_doc("Company", company)
        return company_doc.cost_center or "Main - SC"
        
    except Exception:
        return "Main - SC"


def update_consumption_with_variance(consumption_doc, stock_entry, variance_data):
    """
    Update consumption document with variance information
    """
    try:
        # Add variance fields to consumption document
        consumption_doc.db_set({
            "production_variance_qty": variance_data.get("raw_variance_qty", 0),
            "production_variance_percentage": variance_data.get("variance_percentage", 0),
            "production_variance_type": variance_data.get("variance_type"),
            "production_variance_value": variance_data.get("raw_variance_value", 0),
            "production_variance_stock_entry": stock_entry,
            "variance_adjusted": 1
        })
        
        # Add comment
        consumption_doc.add_comment(
            "Comment",
            f"Production variance adjusted: {variance_data['variance_type']}<br>"
            f"Planned: {variance_data.get('planned_qty', 0)}, Actual: {variance_data.get('actual_qty', 0)}<br>"
            f"Variance: {variance_data.get('variance_qty', 0)} units ({variance_data.get('variance_percentage', 0):.2f}%)<br>"
            f"Stock Entry: {stock_entry}"
        )
        
    except Exception as e:
        frappe.log_error(
            title="Update Consumption with Variance Error",
            message=f"Consumption: {consumption_doc.name}\nError: {str(e)}"
        )


@frappe.whitelist()
def get_production_variance_history(production_consumption_id=None, production=None, days=30):
    """
    Get production variance history for a consumption document or production
    """
    try:
        filters = {
            "docstatus": 1,
            "stock_entry_type": ["in", ["Manufacture", "Material Issue"]],
            "remarks": ["like", "%Production variance%"]
        }
        
        if production_consumption_id:
            filters["production_consumption"] = production_consumption_id
        
        if production:
            filters["production"] = production
        
        if days:
            from_date = add_days(getdate(), -days)
            filters["posting_date"] = [">=", from_date]
        
        # Get variance stock entries
        variance_entries = frappe.get_all(
            "Stock Entry",
            filters=filters,
            fields=["name", "production", "production_consumption", "stock_entry_type", 
                   "posting_date", "remarks", "company"],
            order_by="posting_date desc",
            limit=50
        )
        
        # Get item details for each entry
        for entry in variance_entries:
            # Get items from the stock entry
            items = frappe.get_all(
                "Stock Entry Detail",
                filters={"parent": entry.name},
                fields=["item_code", "qty", "basic_rate", "s_warehouse", "t_warehouse", 
                       "expense_account", "cost_center"]
            )
            
            if items:
                item = items[0]
                entry["item_code"] = item["item_code"]
                entry["item_name"] = frappe.db.get_value("Item", item["item_code"], "item_name")
                entry["variance_qty"] = item["qty"]
                entry["rate"] = item["basic_rate"]
                entry["value"] = item["qty"] * item["basic_rate"]
                entry["expense_account"] = item["expense_account"]
                entry["cost_center"] = item["cost_center"]
                
                # Determine variance type
                if entry["stock_entry_type"] == "Manufacture":
                    entry["variance_type"] = "Gain"
                    entry["warehouse"] = item["t_warehouse"]
                else:
                    entry["variance_type"] = "Loss"
                    entry["warehouse"] = item["s_warehouse"]
                
                # Get consumption document info
                if entry.get("production_consumption"):
                    consumption_name = frappe.db.get_value(
                        "Production Material Consumption",
                        entry["production_consumption"],
                        "name"
                    )
                    entry["consumption_link"] = consumption_name
        
        # Calculate statistics
        total_gains = sum(flt(e["value"]) for e in variance_entries if e.get("variance_type") == "Gain")
        total_losses = sum(flt(e["value"]) for e in variance_entries if e.get("variance_type") == "Loss")
        net_variance = total_gains - total_losses
        
        return {
            "variance_entries": variance_entries,
            "statistics": {
                "total_entries": len(variance_entries),
                "total_gains": total_gains,
                "total_losses": total_losses,
                "net_variance": net_variance,
                "gains_count": len([e for e in variance_entries if e.get("variance_type") == "Gain"]),
                "losses_count": len([e for e in variance_entries if e.get("variance_type") == "Loss"])
            }
        }
        
    except Exception as e:
        frappe.log_error(
            title="Get Production Variance History Error",
            message=f"Error: {str(e)}"
        )
        return {
            "variance_entries": [],
            "statistics": {
                "total_entries": 0,
                "total_gains": 0,
                "total_losses": 0,
                "net_variance": 0,
                "gains_count": 0,
                "losses_count": 0
            }
        }


@frappe.whitelist()
def auto_adjust_production_variance(production_consumption_id):
    """
    Automatically calculate and adjust production variance for consumption document
    """
    try:
        consumption_doc = frappe.get_doc("Production Material Consumption", production_consumption_id)
        
        if not consumption_doc.produced_qty:
            return {
                "success": False,
                "error": "Please enter produced quantity first"
            }
        
        # Calculate variance
        variance_result = calculate_production_variance(
            production_consumption_id=production_consumption_id,
            actual_qty=consumption_doc.produced_qty
        )
        
        if not variance_result["success"]:
            return variance_result
        
        variance_data = variance_result["variance_details"]
        
        # Check if variance is significant (more than 0.5%)
        if abs(variance_data["variance_percentage"]) < 0.5:
            return {
                "success": True,
                "message": "No significant variance found (less than 0.5%)",
                "variance_qty": variance_data["raw_variance_qty"],
                "variance_percentage": variance_data["variance_percentage"]
            }
        
        # Create adjustment entry
        adjustment_result = create_production_variance_stock_entry(variance_data)
        
        if adjustment_result["success"]:
            return {
                "success": True,
                "message": f"Production variance automatically adjusted: {variance_data['variance_type']}",
                "variance_qty": variance_data["raw_variance_qty"],
                "variance_percentage": variance_data["variance_percentage"],
                "stock_entry": adjustment_result["stock_entry"],
                "variance_details": variance_data
            }
        else:
            return adjustment_result
        
    except Exception as e:
        frappe.log_error(
            title="Auto Adjust Production Variance Error",
            message=f"Consumption: {production_consumption_id}\nError: {str(e)}"
        )
        return {
            "success": False,
            "error": str(e)
        }


@frappe.whitelist()
def get_production_variance_summary(from_date=None, to_date=None, company=None):
    """
    Get production variance summary report
    """
    try:
        filters = {
            "docstatus": 1,
            "stock_entry_type": ["in", ["Manufacture", "Material Issue"]],
            "remarks": ["like", "%Production variance%"]
        }
        
        if from_date:
            filters["posting_date"] = [">=", from_date]
        
        if to_date:
            if "posting_date" in filters and isinstance(filters["posting_date"], list):
                filters["posting_date"].append("<=", to_date)
            else:
                filters["posting_date"] = ["<=", to_date]
        
        if company:
            filters["company"] = company
        
        # Get variance entries
        variance_entries = frappe.get_all(
            "Stock Entry",
            filters=filters,
            fields=["name", "production", "production_consumption", "stock_entry_type", 
                   "posting_date", "company"],
            order_by="posting_date desc"
        )
        
        # Group by item and calculate statistics
        item_summary = {}
        production_summary = {}
        
        for entry in variance_entries:
            # Get item details
            items = frappe.get_all(
                "Stock Entry Detail",
                filters={"parent": entry.name},
                fields=["item_code", "qty", "basic_rate"]
            )
            
            if not items:
                continue
            
            item = items[0]
            item_code = item["item_code"]
            
            # Item summary
            if item_code not in item_summary:
                item_doc = frappe.get_cached_doc("Item", item_code)
                item_summary[item_code] = {
                    "item_code": item_code,
                    "item_name": item_doc.item_name,
                    "total_gain_qty": 0,
                    "total_loss_qty": 0,
                    "total_gain_value": 0,
                    "total_loss_value": 0,
                    "gain_count": 0,
                    "loss_count": 0
                }
            
            # Production summary
            production = entry["production"]
            if production and production not in production_summary:
                production_summary[production] = {
                    "production": production,
                    "total_gain_qty": 0,
                    "total_loss_qty": 0,
                    "total_gain_value": 0,
                    "total_loss_value": 0,
                    "gain_count": 0,
                    "loss_count": 0
                }
            
            variance_qty = flt(item["qty"])
            variance_value = variance_qty * flt(item["basic_rate"])
            
            if entry["stock_entry_type"] == "Manufacture":
                # Gain
                item_summary[item_code]["total_gain_qty"] += variance_qty
                item_summary[item_code]["total_gain_value"] += variance_value
                item_summary[item_code]["gain_count"] += 1
                
                if production:
                    production_summary[production]["total_gain_qty"] += variance_qty
                    production_summary[production]["total_gain_value"] += variance_value
                    production_summary[production]["gain_count"] += 1
            else:
                # Loss
                item_summary[item_code]["total_loss_qty"] += variance_qty
                item_summary[item_code]["total_loss_value"] += variance_value
                item_summary[item_code]["loss_count"] += 1
                
                if production:
                    production_summary[production]["total_loss_qty"] += variance_qty
                    production_summary[production]["total_loss_value"] += variance_value
                    production_summary[production]["loss_count"] += 1
        
        # Convert to list and sort
        item_summary_list = list(item_summary.values())
        item_summary_list.sort(key=lambda x: x["total_gain_value"] + x["total_loss_value"], reverse=True)
        
        production_summary_list = list(production_summary.values())
        production_summary_list.sort(key=lambda x: x["total_gain_value"] + x["total_loss_value"], reverse=True)
        
        # Calculate totals
        total_gain_qty = sum(item["total_gain_qty"] for item in item_summary_list)
        total_loss_qty = sum(item["total_loss_qty"] for item in item_summary_list)
        total_gain_value = sum(item["total_gain_value"] for item in item_summary_list)
        total_loss_value = sum(item["total_loss_value"] for item in item_summary_list)
        net_qty = total_gain_qty - total_loss_qty
        net_value = total_gain_value - total_loss_value
        
        return {
            "item_summary": item_summary_list[:20],  # Top 20 items
            "production_summary": production_summary_list[:20],  # Top 20 productions
            "totals": {
                "total_gain_qty": total_gain_qty,
                "total_loss_qty": total_loss_qty,
                "net_qty": net_qty,
                "total_gain_value": total_gain_value,
                "total_loss_value": total_loss_value,
                "net_value": net_value,
                "total_entries": len(variance_entries),
                "unique_items": len(item_summary_list),
                "unique_productions": len(production_summary_list)
            },
            "period": {
                "from_date": from_date,
                "to_date": to_date,
                "company": company
            }
        }
        
    except Exception as e:
        frappe.log_error(
            title="Production Variance Summary Error",
            message=f"Error: {str(e)}"
        )
        return {
            "item_summary": [],
            "production_summary": [],
            "totals": {
                "total_gain_qty": 0,
                "total_loss_qty": 0,
                "net_qty": 0,
                "total_gain_value": 0,
                "total_loss_value": 0,
                "net_value": 0,
                "total_entries": 0,
                "unique_items": 0,
                "unique_productions": 0
            }
        }


@frappe.whitelist()
def check_variance_eligibility(production_consumption_id):
    """
    Check if production variance adjustment is eligible
    """
    try:
        consumption_doc = frappe.get_doc("Production Material Consumption", production_consumption_id)
        
        if consumption_doc.docstatus != 1:
            return {
                "eligible": False,
                "reason": "Document must be submitted first",
                "docstatus": consumption_doc.docstatus
            }
        
        if not consumption_doc.produced_qty:
            return {
                "eligible": False,
                "reason": "Produced quantity not entered",
                "produced_qty": consumption_doc.produced_qty
            }
        
        if consumption_doc.get("variance_adjusted"):
            return {
                "eligible": False,
                "reason": "Variance already adjusted",
                "previous_adjustment": consumption_doc.get("production_variance_stock_entry")
            }
        
        # Get production planned quantity
        production_doc = frappe.get_doc("Production", consumption_doc.production)
        planned_qty = flt(production_doc.planned_qty)
        
        if planned_qty <= 0:
            return {
                "eligible": False,
                "reason": "Invalid planned quantity in production order",
                "planned_qty": planned_qty
            }
        
        # Calculate variance
        variance_qty = consumption_doc.produced_qty - planned_qty
        
        if abs(variance_qty) < 0.001:
            return {
                "eligible": False,
                "reason": "No variance (produced quantity equals planned quantity)",
                "variance_qty": variance_qty
            }
        
        return {
            "eligible": True,
            "planned_qty": planned_qty,
            "actual_qty": consumption_doc.produced_qty,
            "variance_qty": variance_qty,
            "variance_percentage": (variance_qty / planned_qty * 100) if planned_qty > 0 else 0,
            "production": consumption_doc.production,
            "finished_item": consumption_doc.finished_item,
            "company": consumption_doc.company
        }
        
    except Exception as e:
        frappe.log_error(
            title="Check Variance Eligibility Error",
            message=f"Consumption: {production_consumption_id}\nError: {str(e)}"
        )
        return {
            "eligible": False,
            "reason": f"Error checking eligibility: {str(e)}"
        }