# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe import _
from datetime import datetime
import json

class ApplePump(Document):
    def validate(self):
        """Validate pump details with enhanced linking"""
        self.validate_tank_connection()
        self.validate_attendant_assignment()
        self.calculate_total_dispensed()
        self.calculate_nozzle_dispensed()
        self.update_pump_status()
    
    def validate_tank_connection(self):
        """Ensure pump is properly connected to a tank"""
        if not self.tank:
            frappe.throw(_("Pump {0} must be connected to a tank").format(self.pump_number))
        
        # Verify tank fuel matches pump fuel
        tank_fuel = frappe.db.get_value("Apple Tank", self.tank, "fuel_product")
        if tank_fuel != self.fuel_product:
            frappe.throw(_(
                "Pump fuel product ({0}) does not match Tank fuel product ({1})"
            ).format(self.fuel_product, tank_fuel))
    
    def validate_attendant_assignment(self):
        """Validate attendant assignment"""
        if self.assigned_attendant and self.status == "Active":
            # Check if attendant is currently on shift
            active_shift = frappe.db.exists("Apple Shift", {
                "attendant": self.assigned_attendant,
                "status": "Open",
                "station": self.station
            })
            
            if not active_shift:
                frappe.msgprint(_(
                    "Warning: Attendant {0} does not have an active shift"
                ).format(self.assigned_attendant), indicator="orange")
    
    def calculate_total_dispensed(self):
        """Calculate total dispensed volume"""
        if self.current_reading and self.opening_reading:
            self.total_dispensed = self.current_reading - self.opening_reading
    
    def calculate_nozzle_dispensed(self):
        """Calculate dispensed volume for each nozzle"""
        for nozzle in self.nozzles:
            if nozzle.closing_reading and nozzle.opening_reading:
                nozzle.dispensed = nozzle.closing_reading - nozzle.opening_reading
    
    def update_pump_status(self):
        """Update pump operational status"""
        if self.status == "Active":
            # Check if tank has sufficient fuel
            if self.tank:
                tank_volume = frappe.db.get_value("Apple Tank", self.tank, "current_volume")
                if tank_volume and tank_volume < 100:  # Less than 100L
                    frappe.msgprint(_(
                        "Warning: Tank {0} is running low on fuel"
                    ).format(self.tank), indicator="orange")
    
    def update_reading(self, new_reading, attendant=None):
        """Update pump reading with full linking"""
        try:
            old_reading = self.current_reading
            self.current_reading = new_reading
            self.last_reading_date = frappe.utils.now()
            self.calculate_total_dispensed()
            
            # Create reading log with full linkage
            self.create_reading_log(old_reading, new_reading, attendant)
            
            self.save(ignore_permissions=True)
            
            frappe.logger().info(
                f"Pump {self.pump_number} reading updated: {old_reading}L → {new_reading}L by {attendant or 'System'}"
            )
            
            return {
                "success": True,
                "pump": self.name,
                "old_reading": old_reading,
                "new_reading": new_reading,
                "dispensed": new_reading - old_reading if old_reading else 0
            }
            
        except Exception as e:
            frappe.log_error(f"Error updating pump reading: {str(e)}")
            frappe.throw(f"Failed to update pump reading: {str(e)}")
    
    def create_reading_log(self, old_reading, new_reading, attendant):
        """Create detailed reading log with linkages"""
        try:
            log = frappe.get_doc({
                "doctype": "Apple Pump Reading Log",
                "pump": self.name,
                "pump_number": self.pump_number,
                "tank": self.tank,
                "fuel_product": self.fuel_product,
                "attendant": attendant or self.assigned_attendant,
                "station": self.station,
                "reading_date": frappe.utils.now(),
                "opening_reading": old_reading or 0,
                "closing_reading": new_reading,
                "dispensed_volume": (new_reading - old_reading) if old_reading else 0,
                "reading_type": "Manual Update"
            })
            log.insert(ignore_permissions=True)
            
        except Exception as e:
            frappe.log_error(f"Error creating reading log: {str(e)}")


# ═══════════════════════════════════════════════════════════
# 🔗 SALES LINKING FUNCTIONS
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def record_fuel_sale(pump, attendant, quantity, amount, customer=None, invoice_no=None):
    """
    Record fuel sale with complete Tank→Pump→Attendant linking
    This is the CRITICAL function for sales tracking
    """
    try:
        # Get pump details
        pump_doc = frappe.get_doc("Apple Pump", pump)
        
        # Validate pump status
        if pump_doc.status != "Active":
            return {
                "success": False,
                "error": f"Pump {pump_doc.pump_number} is not active"
            }
        
        # Validate attendant assignment
        if pump_doc.assigned_attendant != attendant:
            return {
                "success": False,
                "error": f"Attendant {attendant} is not assigned to pump {pump_doc.pump_number}"
            }
        
        # Validate tank has sufficient fuel
        tank_doc = frappe.get_doc("Apple Tank", pump_doc.tank)
        if tank_doc.current_volume < quantity:
            return {
                "success": False,
                "error": f"Insufficient fuel in tank {tank_doc.tank_number}. Available: {tank_doc.current_volume}L"
            }
        
        # Get attendant's active shift
        active_shift = frappe.db.get_value("Apple Shift", {
            "attendant": attendant,
            "status": "Open",
            "station": pump_doc.station
        }, "name")
        
        if not active_shift:
            return {
                "success": False,
                "error": f"Attendant {attendant} does not have an active shift"
            }
        
        # Create sale record with COMPLETE LINKING
        sale = frappe.get_doc({
            "doctype": "Apple Fuel Sale",
            "posting_date": frappe.utils.today(),
            "posting_time": frappe.utils.nowtime(),
            "station": pump_doc.station,
            
            # CRITICAL LINKAGES
            "pump": pump,
            "pump_number": pump_doc.pump_number,
            "tank": pump_doc.tank,
            "tank_number": tank_doc.tank_number,
            "attendant": attendant,
            "shift": active_shift,
            
            # Sale details
            "fuel_product": pump_doc.fuel_product,
            "quantity": quantity,
            "rate": amount / quantity if quantity > 0 else 0,
            "amount": amount,
            "customer": customer or frappe.db.get_single_value("Apple Settings", "default_customer"),
            "invoice_no": invoice_no,
            
            # Tracking
            "created_via": "POS",
            "validated": 0  # Will be validated later
        })
        
        sale.insert(ignore_permissions=True)
        sale.submit()
        
        # Update pump reading
        new_reading = pump_doc.current_reading + quantity
        pump_doc.update_reading(new_reading, attendant)
        
        # Update tank volume
        tank_doc.current_volume -= quantity
        tank_doc.save(ignore_permissions=True)
        
        # Update shift totals
        update_shift_sales(active_shift, quantity, amount)
        
        # Create linking record for tracking
        create_sale_linkage_record(sale.name, pump, tank_doc.tank, attendant, active_shift)
        
        frappe.db.commit()
        
        return {
            "success": True,
            "sale": sale.name,
            "pump": pump,
            "tank": pump_doc.tank,
            "attendant": attendant,
            "shift": active_shift,
            "quantity": quantity,
            "amount": amount,
            "new_pump_reading": new_reading,
            "tank_remaining": tank_doc.current_volume
        }
        
    except Exception as e:
        frappe.db.rollback()
        frappe.log_error(f"Error recording fuel sale: {str(e)}", "Fuel Sale Error")
        return {
            "success": False,
            "error": str(e)
        }


@frappe.whitelist()
def create_sale_linkage_record(sale, pump, tank, attendant, shift):
    """Create explicit linkage record for sale tracking"""
    try:
        linkage = frappe.get_doc({
            "doctype": "Apple Sale Linkage",
            "sale": sale,
            "pump": pump,
            "tank": tank,
            "attendant": attendant,
            "shift": shift,
            "link_date": frappe.utils.now(),
            "link_status": "Active"
        })
        linkage.insert(ignore_permissions=True)
        
        return linkage.name
        
    except Exception as e:
        frappe.log_error(f"Error creating sale linkage: {str(e)}")


def update_shift_sales(shift, quantity, amount):
    """Update shift sales totals"""
    try:
        shift_doc = frappe.get_doc("Apple Shift", shift)
        
        # Update totals
        if not shift_doc.total_sales:
            shift_doc.total_sales = 0
        if not shift_doc.total_volume:
            shift_doc.total_volume = 0
        
        shift_doc.total_sales += amount
        shift_doc.total_volume += quantity
        shift_doc.transaction_count = (shift_doc.transaction_count or 0) + 1
        
        shift_doc.save(ignore_permissions=True)
        
    except Exception as e:
        frappe.log_error(f"Error updating shift sales: {str(e)}")


# ═══════════════════════════════════════════════════════════
# 🔬 QUALITY CONTROL LINKING FUNCTIONS
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def create_quality_check(pump, tank, inspector, parameters):
    """
    Create quality check with Tank→Pump linking
    This ensures QC is tracked to specific pump-tank combinations
    """
    try:
        pump_doc = frappe.get_doc("Apple Pump", pump)
        tank_doc = frappe.get_doc("Apple Tank", tank)
        
        # Parse parameters if string
        if isinstance(parameters, str):
            parameters = json.loads(parameters)
        
        # Create QC record with full linking
        qc = frappe.get_doc({
            "doctype": "Apple Quality Check",
            "inspection_date": frappe.utils.today(),
            "inspection_time": frappe.utils.nowtime(),
            "station": pump_doc.station,
            
            # CRITICAL LINKAGES
            "pump": pump,
            "pump_number": pump_doc.pump_number,
            "tank": tank,
            "tank_number": tank_doc.tank_number,
            "fuel_product": pump_doc.fuel_product,
            "inspector": inspector,
            
            # QC Status
            "status": "Pending",
            "overall_result": "Pending"
        })
        
        # Add parameters
        for param in parameters:
            qc.append("parameters", {
                "parameter_name": param.get("parameter_name"),
                "specification": param.get("specification"),
                "result": param.get("result"),
                "status": param.get("status", "Pending")
            })
        
        qc.insert(ignore_permissions=True)
        
        # Create QC linkage
        create_qc_linkage_record(qc.name, pump, tank, inspector)
        
        return {
            "success": True,
            "qc": qc.name,
            "pump": pump,
            "tank": tank,
            "status": "Quality check created successfully"
        }
        
    except Exception as e:
        frappe.log_error(f"Error creating quality check: {str(e)}")
        return {
            "success": False,
            "error": str(e)
        }


@frappe.whitelist()
def create_qc_linkage_record(qc, pump, tank, inspector):
    """Create explicit QC linkage record"""
    try:
        linkage = frappe.get_doc({
            "doctype": "Apple QC Linkage",
            "quality_check": qc,
            "pump": pump,
            "tank": tank,
            "inspector": inspector,
            "link_date": frappe.utils.now(),
            "link_status": "Active"
        })
        linkage.insert(ignore_permissions=True)
        
        return linkage.name
        
    except Exception as e:
        frappe.log_error(f"Error creating QC linkage: {str(e)}")


@frappe.whitelist()
def flag_pump_for_quality_issue(pump, tank, issue_description, severity="Medium"):
    """Flag a pump-tank combination for quality issues"""
    try:
        pump_doc = frappe.get_doc("Apple Pump", pump)
        tank_doc = frappe.get_doc("Apple Tank", tank)
        
        # Create quality issue flag
        issue = frappe.get_doc({
            "doctype": "Apple Quality Issue",
            "issue_date": frappe.utils.now(),
            "station": pump_doc.station,
            "pump": pump,
            "pump_number": pump_doc.pump_number,
            "tank": tank,
            "tank_number": tank_doc.tank_number,
            "fuel_product": pump_doc.fuel_product,
            "issue_description": issue_description,
            "severity": severity,
            "status": "Open",
            "requires_action": 1 if severity in ["High", "Critical"] else 0
        })
        issue.insert(ignore_permissions=True)
        
        # Update pump status if critical
        if severity == "Critical":
            pump_doc.status = "Maintenance"
            pump_doc.save(ignore_permissions=True)
            
            frappe.msgprint(_(
                "Pump {0} has been flagged for maintenance due to critical quality issue"
            ).format(pump_doc.pump_number), indicator="red")
        
        return {
            "success": True,
            "issue": issue.name,
            "status": "Quality issue flagged successfully"
        }
        
    except Exception as e:
        frappe.log_error(f"Error flagging quality issue: {str(e)}")
        return {
            "success": False,
            "error": str(e)
        }


# ═══════════════════════════════════════════════════════════
# 📊 REPORTING & TRACKING FUNCTIONS
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def get_pump_sales_summary(pump, from_date=None, to_date=None):
    """Get complete sales summary for a pump with all linkages"""
    try:
        filters = {
            "pump": pump,
            "docstatus": 1
        }
        
        if from_date:
            filters["posting_date"] = [">=", from_date]
        if to_date:
            if "posting_date" in filters:
                filters["posting_date"] = ["between", [from_date, to_date]]
            else:
                filters["posting_date"] = ["<=", to_date]
        
        # Get sales with full linkage data
        sales = frappe.db.sql("""
            SELECT 
                fs.name,
                fs.posting_date,
                fs.posting_time,
                fs.pump,
                fs.pump_number,
                fs.tank,
                fs.tank_number,
                fs.attendant,
                fs.shift,
                fs.fuel_product,
                fs.quantity,
                fs.rate,
                fs.amount,
                fs.customer,
                a.attendant_name,
                s.shift_type,
                t.current_volume as tank_current_volume
            FROM `tabApple Fuel Sale` fs
            LEFT JOIN `tabApple Attendant` a ON fs.attendant = a.name
            LEFT JOIN `tabApple Shift` s ON fs.shift = s.name
            LEFT JOIN `tabApple Tank` t ON fs.tank = t.name
            WHERE fs.pump = %(pump)s
            AND fs.docstatus = 1
            {date_filter}
            ORDER BY fs.posting_date DESC, fs.posting_time DESC
        """.format(
            date_filter="AND fs.posting_date >= %(from_date)s" if from_date else ""
        ), {"pump": pump, "from_date": from_date}, as_dict=1)
        
        # Calculate summary
        total_quantity = sum(sale.quantity for sale in sales)
        total_amount = sum(sale.amount for sale in sales)
        transaction_count = len(sales)
        
        # Get unique attendants and shifts
        attendants = list(set(sale.attendant for sale in sales if sale.attendant))
        shifts = list(set(sale.shift for sale in sales if sale.shift))
        
        pump_doc = frappe.get_doc("Apple Pump", pump)
        
        return {
            "success": True,
            "pump": pump,
            "pump_number": pump_doc.pump_number,
            "tank": pump_doc.tank,
            "fuel_product": pump_doc.fuel_product,
            "summary": {
                "total_quantity": total_quantity,
                "total_amount": total_amount,
                "transaction_count": transaction_count,
                "average_transaction": total_amount / transaction_count if transaction_count > 0 else 0,
                "attendants_served": len(attendants),
                "shifts_active": len(shifts)
            },
            "sales": sales,
            "attendants": attendants,
            "shifts": shifts
        }
        
    except Exception as e:
        frappe.log_error(f"Error getting pump sales summary: {str(e)}")
        return {
            "success": False,
            "error": str(e)
        }


@frappe.whitelist()
def get_attendant_pump_performance(attendant, from_date=None, to_date=None):
    """Get attendant performance across all pumps with linkages"""
    try:
        filters = {
            "attendant": attendant,
            "docstatus": 1
        }
        
        if from_date and to_date:
            filters["posting_date"] = ["between", [from_date, to_date]]
        
        # Get sales by pump
        sales_by_pump = frappe.db.sql("""
            SELECT 
                fs.pump,
                fs.pump_number,
                fs.tank,
                fs.tank_number,
                fs.fuel_product,
                COUNT(fs.name) as transaction_count,
                SUM(fs.quantity) as total_quantity,
                SUM(fs.amount) as total_amount,
                AVG(fs.amount) as avg_transaction
            FROM `tabApple Fuel Sale` fs
            WHERE fs.attendant = %(attendant)s
            AND fs.docstatus = 1
            {date_filter}
            GROUP BY fs.pump, fs.tank
            ORDER BY total_amount DESC
        """.format(
            date_filter="AND fs.posting_date BETWEEN %(from_date)s AND %(to_date)s" if from_date and to_date else ""
        ), {"attendant": attendant, "from_date": from_date, "to_date": to_date}, as_dict=1)
        
        # Calculate totals
        total_transactions = sum(p.transaction_count for p in sales_by_pump)
        total_quantity = sum(p.total_quantity for p in sales_by_pump)
        total_amount = sum(p.total_amount for p in sales_by_pump)
        
        return {
            "success": True,
            "attendant": attendant,
            "summary": {
                "total_transactions": total_transactions,
                "total_quantity": total_quantity,
                "total_amount": total_amount,
                "pumps_operated": len(sales_by_pump),
                "avg_transaction": total_amount / total_transactions if total_transactions > 0 else 0
            },
            "pump_breakdown": sales_by_pump
        }
        
    except Exception as e:
        frappe.log_error(f"Error getting attendant performance: {str(e)}")
        return {
            "success": False,
            "error": str(e)
        }


@frappe.whitelist()
def get_tank_pump_linkage_report(tank, from_date=None, to_date=None):
    """Get complete linkage report for tank showing all connected pumps and sales"""
    try:
        tank_doc = frappe.get_doc("Apple Tank", tank)
        
        # Get all pumps connected to this tank
        pumps = frappe.get_all("Apple Pump", 
            filters={"tank": tank, "status": "Active"},
            fields=["name", "pump_number", "fuel_product", "assigned_attendant", "current_reading"]
        )
        
        # Get sales for each pump
        pump_sales = []
        for pump in pumps:
            sales_data = get_pump_sales_summary(pump.name, from_date, to_date)
            if sales_data.get("success"):
                pump_sales.append({
                    "pump": pump.name,
                    "pump_number": pump.pump_number,
                    "sales_summary": sales_data.get("summary", {})
                })
        
        # Calculate tank totals
        total_dispensed = sum(ps["sales_summary"].get("total_quantity", 0) for ps in pump_sales)
        total_revenue = sum(ps["sales_summary"].get("total_amount", 0) for ps in pump_sales)
        
        return {
            "success": True,
            "tank": tank,
            "tank_number": tank_doc.tank_number,
            "fuel_product": tank_doc.fuel_product,
            "current_volume": tank_doc.current_volume,
            "capacity": tank_doc.capacity,
            "summary": {
                "connected_pumps": len(pumps),
                "total_dispensed": total_dispensed,
                "total_revenue": total_revenue,
                "tank_utilization": (tank_doc.capacity - tank_doc.current_volume) / tank_doc.capacity * 100 if tank_doc.capacity > 0 else 0
            },
            "pumps": pumps,
            "pump_sales": pump_sales
        }
        
    except Exception as e:
        frappe.log_error(f"Error getting tank linkage report: {str(e)}")
        return {
            "success": False,
            "error": str(e)
        }


# ═══════════════════════════════════════════════════════════
# 🔧 UTILITY FUNCTIONS
# ═══════════════════════════════════════════════════════════

@frappe.whitelist()
def get_pump_current_reading(pump):
    """Get current pump reading with full linkage info"""
    try:
        pump_doc = frappe.get_doc("Apple Pump", pump)
        tank_doc = frappe.get_doc("Apple Tank", pump_doc.tank) if pump_doc.tank else None
        
        return {
            "success": True,
            "pump": pump,
            "pump_number": pump_doc.pump_number,
            "current_reading": pump_doc.current_reading,
            "total_dispensed": pump_doc.total_dispensed,
            "fuel_product": pump_doc.fuel_product,
            "status": pump_doc.status,
            "assigned_attendant": pump_doc.assigned_attendant,
            "tank": pump_doc.tank,
            "tank_number": tank_doc.tank_number if tank_doc else None,
            "tank_current_volume": tank_doc.current_volume if tank_doc else None,
            "tank_capacity": tank_doc.capacity if tank_doc else None
        }
    
    except Exception as e:
        frappe.log_error(f"Error getting pump reading: {str(e)}")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def get_active_pumps(station):
    """Get all active pumps with complete linkage info"""
    try:
        pumps = frappe.db.sql("""
            SELECT 
                p.name,
                p.pump_number,
                p.fuel_product,
                p.current_reading,
                p.assigned_attendant,
                p.tank,
                p.status,
                t.tank_number,
                t.current_volume,
                t.capacity,
                a.attendant_name
            FROM `tabApple Pump` p
            LEFT JOIN `tabApple Tank` t ON p.tank = t.name
            LEFT JOIN `tabApple Attendant` a ON p.assigned_attendant = a.name
            WHERE p.station = %(station)s
            AND p.status = 'Active'
            ORDER BY p.pump_number
        """, {"station": station}, as_dict=1)
        
        return {
            "success": True,
            "pumps": pumps,
            "count": len(pumps)
        }
    
    except Exception as e:
        frappe.log_error(f"Error getting active pumps: {str(e)}")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def assign_pump_to_attendant(pump, attendant, shift=None):
    """Assign pump to attendant with validation"""
    try:
        pump_doc = frappe.get_doc("Apple Pump", pump)
        
        # Validate attendant has active shift
        if shift:
            shift_doc = frappe.get_doc("Apple Shift", shift)
            if shift_doc.status != "Open":
                return {
                    "success": False,
                    "error": "Cannot assign pump to attendant with closed shift"
                }
        
        # Assign pump
        pump_doc.assigned_attendant = attendant
        pump_doc.save(ignore_permissions=True)
        
        # Log assignment
        frappe.get_doc({
            "doctype": "Apple Pump Assignment Log",
            "pump": pump,
            "pump_number": pump_doc.pump_number,
            "attendant": attendant,
            "shift": shift,
            "assignment_date": frappe.utils.now(),
            "assigned_by": frappe.session.user
        }).insert(ignore_permissions=True)
        
        frappe.msgprint(
            f"Pump {pump_doc.pump_number} assigned to {attendant}",
            alert=True,
            indicator="green"
        )
        
        return {
            "success": True,
            "pump": pump,
            "pump_number": pump_doc.pump_number,
            "attendant": attendant,
            "shift": shift
        }
    
    except Exception as e:
        frappe.log_error(f"Error assigning pump: {str(e)}")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def validate_sale_linkage(sale):
    """Validate that a sale has complete Tank→Pump→Attendant linkage"""
    try:
        sale_doc = frappe.get_doc("Apple Fuel Sale", sale)
        
        validation = {
            "has_pump": bool(sale_doc.pump),
            "has_tank": bool(sale_doc.tank),
            "has_attendant": bool(sale_doc.attendant),
            "has_shift": bool(sale_doc.shift),
            "pump_tank_match": False,
            "attendant_shift_match": False
        }
        
        # Validate pump-tank connection
        if sale_doc.pump and sale_doc.tank:
            pump_tank = frappe.db.get_value("Apple Pump", sale_doc.pump, "tank")
            validation["pump_tank_match"] = (pump_tank == sale_doc.tank)
        
        # Validate attendant-shift connection  
        if sale_doc.attendant and sale_doc.shift:
            shift_attendant = frappe.db.get_value("Apple Shift", sale_doc.shift, "attendant")
            validation["attendant_shift_match"] = (shift_attendant == sale_doc.attendant)
        
        validation["is_valid"] = all([
            validation["has_pump"],
            validation["has_tank"],
            validation["has_attendant"],
            validation["has_shift"],
            validation["pump_tank_match"],
            validation["attendant_shift_match"]
        ])
        
        return {
            "success": True,
            "sale": sale,
            "validation": validation
        }
        
    except Exception as e:
        frappe.log_error(f"Error validating sale linkage: {str(e)}")
        return {"success": False, "error": str(e)}