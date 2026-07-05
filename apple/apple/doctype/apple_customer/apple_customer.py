# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt


import frappe
from frappe.model.document import Document
from frappe.utils import flt, random_string

class AppleCustomer(Document):
    def validate(self):
        """Validate customer details"""
        self.generate_loyalty_card_if_needed()
        self.update_statistics()
        self.check_credit_limit()
        self.update_loyalty_tier()
    
    def generate_loyalty_card_if_needed(self):
        """Generate loyalty card number if not exists"""
        if not self.loyalty_card_number:
            settings = frappe.get_single("Apple Settings")
            if settings.enable_loyalty_program:
                self.loyalty_card_number = random_string(12).upper()
    
    def update_statistics(self):
        """Update purchase statistics"""
        try:
            # Get sales data
            sales_data = frappe.db.sql("""
                SELECT
                    COUNT(*) as total_transactions,
                    SUM(amount) as total_purchases,
                    SUM(quantity) as total_litres,
                    AVG(amount) as avg_amount,
                    MAX(posting_date) as last_purchase
                FROM `tabApple Sale`
                WHERE customer = %s
                AND docstatus = 1
            """, self.name, as_dict=True)
            
            if sales_data and sales_data[0]:
                data = sales_data[0]
                self.total_purchases = data.total_purchases or 0
                self.total_litres_purchased = data.total_litres or 0
                self.average_purchase_amount = data.avg_amount or 0
                self.last_purchase_date = data.last_purchase
            
            # Update outstanding balance for credit customers
            if self.allow_credit:
                self.outstanding_balance = frappe.db.sql("""
                    SELECT COALESCE(SUM(amount), 0)
                    FROM `tabApple Sale`
                    WHERE customer = %s
                    AND payment_mode = 'Credit'
                    AND docstatus = 1
                """, self.name)[0][0] or 0
        
        except Exception as e:
            frappe.log_error(f"Error updating customer statistics: {str(e)}")
    
    def check_credit_limit(self):
        """Check if outstanding balance exceeds credit limit"""
        if self.allow_credit and self.credit_limit:
            if self.outstanding_balance > self.credit_limit:
                frappe.msgprint(
                    f"⚠️ Outstanding balance (₦{self.outstanding_balance:,.2f}) exceeds credit limit (₦{self.credit_limit:,.2f})",
                    title="Credit Limit Exceeded",
                    indicator="red"
                )
    
    def update_loyalty_tier(self):
        """Update loyalty tier based on points"""
        if self.loyalty_points:
            if self.loyalty_points >= 10000:
                self.loyalty_tier = "Platinum"
            elif self.loyalty_points >= 5000:
                self.loyalty_tier = "Gold"
            elif self.loyalty_points >= 2000:
                self.loyalty_tier = "Silver"
            else:
                self.loyalty_tier = "Bronze"


@frappe.whitelist()
def get_customer_details(phone_or_card):
    """Get customer details by phone or loyalty card"""
    try:
        customer = None
        
        # Try to find by phone
        customer = frappe.db.exists("Apple Customer", {"phone": phone_or_card})
        
        # Try to find by loyalty card
        if not customer:
            customer = frappe.db.get_value("Apple Customer", 
                {"loyalty_card_number": phone_or_card}, "name")
        
        if customer:
            doc = frappe.get_doc("Apple Customer", customer)
            return {
                "success": True,
                "customer": doc.name,
                "customer_name": doc.customer_name,
                "phone": doc.phone,
                "email": doc.email,
                "loyalty_card_number": doc.loyalty_card_number,
                "loyalty_points": doc.loyalty_points,
                "loyalty_tier": doc.loyalty_tier,
                "allow_credit": doc.allow_credit,
                "credit_limit": doc.credit_limit,
                "outstanding_balance": doc.outstanding_balance,
                "vehicle_number": doc.vehicle_number
            }
        else:
            return {"success": False, "message": "Customer not found"}
    
    except Exception as e:
        frappe.log_error(f"Error getting customer details: {str(e)}")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def create_customer(customer_data):
    """Create a new customer"""
    try:
        import json
        if isinstance(customer_data, str):
            customer_data = json.loads(customer_data)
        
        # Check if customer already exists
        existing = frappe.db.exists("Apple Customer", {"phone": customer_data.get("phone")})
        if existing:
            return {"success": False, "error": "Customer with this phone number already exists"}
        
        customer = frappe.get_doc({
            "doctype": "Apple Customer",
            "customer_name": customer_data.get("customer_name"),
            "customer_type": customer_data.get("customer_type", "Individual"),
            "phone": customer_data.get("phone"),
            "email": customer_data.get("email"),
            "vehicle_number": customer_data.get("vehicle_number"),
            "company_name": customer_data.get("company_name"),
            "tax_id": customer_data.get("tax_id")
        })
        
        customer.insert()
        
        return {
            "success": True,
            "customer": customer.name,
            "loyalty_card_number": customer.loyalty_card_number,
            "message": f"Customer {customer.customer_name} created successfully"
        }
    
    except Exception as e:
        frappe.log_error(f"Error creating customer: {str(e)}")
        return {"success": False, "error": str(e)}


@frappe.whitelist()
def redeem_loyalty_points(customer, points_to_redeem):
    """Redeem loyalty points"""
    try:
        customer_doc = frappe.get_doc("Apple Customer", customer)
        settings = frappe.get_single("Apple Settings")
        
        points_to_redeem = flt(points_to_redeem)
        
        if points_to_redeem > customer_doc.loyalty_points:
            return {"success": False, "error": "Insufficient loyalty points"}
        
        # Calculate redemption value
        redemption_value = points_to_redeem * flt(settings.loyalty_redemption_rate)
        
        return {
            "success": True,
            "points_to_redeem": points_to_redeem,
            "redemption_value": redemption_value,
            "remaining_points": customer_doc.loyalty_points - points_to_redeem
        }
    
    except Exception as e:
        frappe.log_error(f"Error redeeming loyalty points: {str(e)}")
        return {"success": False, "error": str(e)}