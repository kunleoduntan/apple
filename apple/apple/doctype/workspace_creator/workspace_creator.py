# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt

# Copyright (c) 2025, Value Impacts Consulting and contributors
# For license information, please see license.txt

import json
import frappe
from frappe import _
from frappe.model.document import Document


class WorkspaceCreator(Document):
    """Controller for Workspace Creator - Single DocType workflow for quick Workspace creation."""
    
    def validate(self):
        """Validate before saving."""
        frappe.log_error("VALIDATE METHOD CALLED", "WORKSPACE DEBUG")
        frappe.msgprint("Validate method called", indicator="blue")
        
        if self.create_workspace:
            frappe.log_error(f"create_workspace is checked: {self.create_workspace}", "WORKSPACE DEBUG")
            frappe.msgprint(f"create_workspace is checked: {self.create_workspace}", indicator="blue")
            
            if self.workspace_json:
                frappe.log_error("JSON found, validating...", "WORKSPACE DEBUG")
                # Validate JSON syntax
                try:
                    json_data = frappe.parse_json(self.workspace_json)
                    frappe.msgprint("JSON parsed successfully", indicator="green")
                    
                    # Validate structure
                    structure = self.detect_json_structure(json_data)
                    frappe.msgprint(f"JSON structure detected: {structure}", indicator="green")
                    
                    if structure == "unknown":
                        frappe.throw(_("Unrecognized JSON structure. Please check the format."))
                    
                except frappe.ValidationError:
                    raise
                except Exception as e:
                    frappe.log_error(f"JSON validation error: {str(e)}", "WORKSPACE DEBUG")
                    frappe.throw(_("Invalid JSON format: {0}").format(str(e)))
    
    def on_update(self):
        """Create Workspace(s) when document is updated and checkbox is checked."""
        frappe.log_error("ON_UPDATE METHOD CALLED", "WORKSPACE DEBUG")
        frappe.msgprint("on_update method called", indicator="blue")
        
        if self.create_workspace:
            frappe.log_error("create_workspace is TRUE in on_update", "WORKSPACE DEBUG")
            frappe.msgprint("create_workspace is TRUE, starting creation...", indicator="blue")
            
            try:
                self.create_workspaces()
                frappe.db.commit()
                
                frappe.msgprint("Workspaces created successfully! Unchecking box...", indicator="green")
                
                # Auto-uncheck after creation
                frappe.db.set_value('Workspace Creator', self.name, 'create_workspace', 0, update_modified=False)
                
            except Exception as e:
                frappe.db.rollback()
                error_msg = str(e)
                frappe.log_error(
                    message=f"{error_msg}\n\n{frappe.get_traceback()}",
                    title=f"Workspace Creation Failed"
                )
                frappe.msgprint(f"ERROR: {error_msg}", indicator="red")
                frappe.throw(_("Failed to create Workspace(s): {0}").format(error_msg))
        else:
            frappe.log_error("create_workspace is FALSE in on_update", "WORKSPACE DEBUG")
            frappe.msgprint("create_workspace is FALSE - nothing to do", indicator="orange")
    
    def detect_json_structure(self, json_data):
        """Detect the structure of the provided JSON."""
        if isinstance(json_data, dict):
            # Multiple workspaces structure
            if "workspaces" in json_data and isinstance(json_data["workspaces"], list):
                return "multiple_workspaces"
            
            # Single workspace structure - check for workspace-specific fields
            workspace_fields = ["name", "title", "module", "icon", "shortcuts", "charts", "cards"]
            if any(field in json_data for field in workspace_fields):
                return "single_workspace"
        
        if isinstance(json_data, list):
            # Array of workspaces
            if json_data and isinstance(json_data[0], dict):
                if any(field in json_data[0] for field in ["name", "title", "module"]):
                    return "workspace_array"
        
        return "unknown"
    
    def create_workspaces(self):
        """Main method to create Workspace(s) with intelligent JSON parsing."""
        frappe.log_error("CREATE_WORKSPACES METHOD CALLED", "WORKSPACE DEBUG")
        frappe.msgprint("Starting create_workspaces...", indicator="blue")
        
        if not self.workspace_json:
            frappe.throw(_("Workspace JSON is required"))
        
        try:
            json_data = frappe.parse_json(self.workspace_json)
            frappe.msgprint("JSON parsed in create_workspaces", indicator="green")
        except Exception as e:
            error_msg = _("Invalid JSON format: {0}").format(str(e))
            frappe.log_error(
                message=f"JSON Parse Error:\n{self.workspace_json}\n\nError: {str(e)}",
                title="JSON Parse Failed"
            )
            frappe.throw(error_msg)
        
        json_structure = self.detect_json_structure(json_data)
        frappe.msgprint(f"Structure: {json_structure}", indicator="blue")
        
        created_workspaces = []
        
        if json_structure == "multiple_workspaces":
            frappe.msgprint("Creating multiple workspaces...", indicator="blue")
            created_workspaces = self.create_multiple_workspaces(json_data)
            
        elif json_structure == "single_workspace":
            frappe.msgprint("Creating single workspace...", indicator="blue")
            workspace_name = self.create_workspace_from_definition(json_data)
            created_workspaces = [workspace_name]
            
        elif json_structure == "workspace_array":
            frappe.msgprint("Creating from workspace array...", indicator="blue")
            created_workspaces = self.create_multiple_workspaces({"workspaces": json_data})
        else:
            frappe.throw(_("Unrecognized JSON structure"))
        
        # Success message
        if created_workspaces:
            success_msg = _("Successfully created {0} Workspace(s):<br><ul>{1}</ul>").format(
                len(created_workspaces),
                "".join([f"<li>{ws}</li>" for ws in created_workspaces])
            )
            
            frappe.msgprint(
                msg=success_msg,
                title=_("Success"),
                indicator="green"
            )
        
        frappe.log_error(f"Workspaces created: {', '.join(created_workspaces)}", "WORKSPACE SUCCESS")
    
    def create_multiple_workspaces(self, json_data):
        """Create multiple Workspaces from a JSON structure."""
        workspaces_list = json_data.get("workspaces", [])
        
        if not workspaces_list:
            frappe.throw(_("No workspaces found in JSON"))
        
        frappe.msgprint(f"Found {len(workspaces_list)} workspaces to create", indicator="blue")
        
        created_workspaces = []
        failed_workspaces = []
        
        for idx, workspace_def in enumerate(workspaces_list, 1):
            workspace_name = workspace_def.get("name") or workspace_def.get("title", "Unknown")
            frappe.msgprint(f"Creating {idx}/{len(workspaces_list)}: {workspace_name}", indicator="blue")
            
            try:
                created_name = self.create_workspace_from_definition(workspace_def)
                created_workspaces.append(created_name)
                frappe.msgprint(f"✓ Created: {created_name}", indicator="green")
                
            except Exception as e:
                error_msg = f"Error creating Workspace '{workspace_name}': {str(e)}"
                frappe.log_error(
                    message=f"{error_msg}\n\nTraceback:\n{frappe.get_traceback()}",
                    title=f"Workspace Creation Error: {workspace_name}"
                )
                frappe.msgprint(error_msg, indicator="red")
                failed_workspaces.append(workspace_name)
                continue
        
        if failed_workspaces:
            frappe.msgprint(
                _("Failed to create {0} Workspace(s): {1}").format(
                    len(failed_workspaces),
                    ", ".join(failed_workspaces)
                ),
                indicator="orange"
            )
        
        return created_workspaces
    
    def create_workspace_from_definition(self, workspace_def):
        """Create a Workspace from a complete definition dictionary."""
        workspace_name = workspace_def.get("name") or workspace_def.get("title")
        
        frappe.msgprint(f"Processing: {workspace_name}", indicator="blue")
        
        if not workspace_name:
            frappe.throw(_("Workspace name or title is required in JSON"))
        
        # Check if Workspace already exists
        if frappe.db.exists("Workspace", workspace_name):
            frappe.msgprint(
                _("Workspace '{0}' already exists - skipping").format(workspace_name),
                indicator="orange"
            )
            return workspace_name
        
        # Extract workspace properties
        title = workspace_def.get("title", workspace_name)
        module = workspace_def.get("module")
        icon = workspace_def.get("icon", "folder-normal")
        color = workspace_def.get("color", "#3498db")
        category = workspace_def.get("category", "Modules")
        is_hidden = workspace_def.get("is_hidden", 0)
        onboard = workspace_def.get("onboard", 0)
        
        frappe.msgprint(f"Workspace: {workspace_name}, Module: {module}, Category: {category}", indicator="blue")
        
        # Build Workspace dictionary
        workspace_dict = {
            "doctype": "Workspace",
            "name": workspace_name,
            "title": title,
            "module": module,
            "icon": icon,
            "color": color,
            "category": category,
            "is_hidden": is_hidden,
            "onboard": onboard,
            "public": 1,  # Make it public by default
        }
        
        # Add label if provided
        if workspace_def.get("label"):
            workspace_dict["label"] = workspace_def.get("label")
        
        # Process shortcuts
        if "shortcuts" in workspace_def:
            workspace_dict["shortcuts"] = self.process_shortcuts(workspace_def["shortcuts"])
        
        # Process charts
        if "charts" in workspace_def:
            workspace_dict["charts"] = self.process_charts(workspace_def["charts"])
        
        # Process cards (links)
        if "cards" in workspace_def:
            workspace_dict["links"] = self.process_cards(workspace_def["cards"])
        
        # Process custom blocks
        if "custom_blocks" in workspace_def:
            workspace_dict["custom_blocks"] = self.process_custom_blocks(workspace_def["custom_blocks"])
        
        frappe.msgprint(f"Creating Workspace document for: {workspace_name}", indicator="blue")
        
        try:
            new_workspace = frappe.get_doc(workspace_dict)
            new_workspace.insert(ignore_permissions=True)
            
            frappe.msgprint(f"✓ Successfully inserted: {workspace_name}", indicator="green")
            return workspace_name
            
        except Exception as e:
            error_detail = f"Error creating Workspace {workspace_name}:\n{str(e)}\n\n{frappe.get_traceback()}"
            frappe.log_error(message=error_detail, title=f"Workspace Creation Failed: {workspace_name}")
            frappe.msgprint(f"Failed to create {workspace_name}: {str(e)}", indicator="red")
            raise
    
    def process_shortcuts(self, shortcuts_list):
        """Process shortcuts array into Workspace Shortcut child table format."""
        processed_shortcuts = []
        idx = 1
        
        for shortcut in shortcuts_list:
            link_to = shortcut.get("link_to")
            shortcut_type = shortcut.get("type", "DocType")
            
            # Validate that the referenced item exists
            if not self.validate_link_exists(link_to, shortcut_type):
                frappe.msgprint(
                    f"Skipping shortcut '{shortcut.get('label')}' - {shortcut_type} '{link_to}' does not exist",
                    indicator="orange"
                )
                continue
            
            shortcut_dict = {
                "doctype": "Workspace Shortcut",
                "label": shortcut.get("label"),
                "type": shortcut_type,
                "link_to": link_to,
                "idx": idx
            }
            
            # Optional fields
            if shortcut.get("color"):
                shortcut_dict["color"] = shortcut.get("color")
            
            if shortcut.get("icon"):
                shortcut_dict["icon"] = shortcut.get("icon")
            
            if shortcut.get("format"):
                shortcut_dict["format"] = shortcut.get("format")
            
            if shortcut.get("stats_filter"):
                shortcut_dict["stats_filter"] = shortcut.get("stats_filter")
            
            processed_shortcuts.append(shortcut_dict)
            idx += 1
        
        return processed_shortcuts
    
    def process_charts(self, charts_list):
        """Process charts array into Workspace Chart child table format."""
        processed_charts = []
        idx = 1
        
        for chart in charts_list:
            chart_name = chart.get("chart_name")
            
            # Validate that the chart exists
            if not chart_name or not frappe.db.exists("Dashboard Chart", chart_name):
                frappe.msgprint(
                    f"Skipping chart '{chart.get('label') or chart_name}' - Chart '{chart_name}' does not exist",
                    indicator="orange"
                )
                continue
            
            chart_dict = {
                "doctype": "Workspace Chart",
                "chart_name": chart_name,
                "label": chart.get("label", chart_name),
                "idx": idx
            }
            
            processed_charts.append(chart_dict)
            idx += 1
        
        return processed_charts
    
    def process_cards(self, cards_list):
        """Process cards array into Workspace Link child table format."""
        processed_links = []
        link_idx = 1
        
        for card in cards_list:
            # Card label becomes a section/header
            card_label = card.get("label")
            
            # Add card header as a link with type "Card Break"
            if card_label:
                processed_links.append({
                    "doctype": "Workspace Link",
                    "label": card_label,
                    "type": "Card Break",
                    "idx": link_idx
                })
                link_idx += 1
            
            # Process items under this card
            items = card.get("items", [])
            for item in items:
                link_to = item.get("name") or item.get("link_to")
                link_type = item.get("type", "DocType")
                
                # Validate that the referenced item exists
                if not self.validate_link_exists(link_to, link_type):
                    frappe.msgprint(
                        f"Skipping link '{item.get('label')}' - {link_type} '{link_to}' does not exist",
                        indicator="orange"
                    )
                    continue
                
                link_dict = {
                    "doctype": "Workspace Link",
                    "label": item.get("label"),
                    "type": link_type,
                    "link_to": link_to,
                    "idx": link_idx
                }
                
                # Optional fields
                if item.get("description"):
                    link_dict["description"] = item.get("description")
                
                if item.get("icon"):
                    link_dict["icon"] = item.get("icon")
                
                if item.get("onboard"):
                    link_dict["onboard"] = item.get("onboard")
                
                if item.get("only_for"):
                    link_dict["only_for"] = item.get("only_for")
                
                if item.get("is_query_report"):
                    link_dict["is_query_report"] = item.get("is_query_report")
                
                processed_links.append(link_dict)
                link_idx += 1
        
        return processed_links
    
    def process_custom_blocks(self, blocks_list):
        """Process custom blocks array into Workspace Custom Block child table format."""
        processed_blocks = []
        
        for idx, block in enumerate(blocks_list):
            block_dict = {
                "doctype": "Workspace Custom Block",
                "label": block.get("label"),
                "block_name": block.get("name") or block.get("block_name"),
                "idx": idx + 1
            }
            
            processed_blocks.append(block_dict)
        
        return processed_blocks
    
    def validate_link_exists(self, link_to, link_type):
        """Validate that a link reference exists in the system."""
        if not link_to:
            return False
        
        try:
            if link_type == "DocType":
                return frappe.db.exists("DocType", link_to)
            elif link_type == "Report":
                return frappe.db.exists("Report", link_to)
            elif link_type == "Page":
                return frappe.db.exists("Page", link_to)
            elif link_type == "Dashboard":
                return frappe.db.exists("Dashboard", link_to)
            elif link_type in ["Link", "URL"]:
                # External links are always valid
                return True
            else:
                # For any other type, assume it's valid
                return True
        except Exception as e:
            frappe.log_error(f"Error validating link {link_to} of type {link_type}: {str(e)}")
            return False


# Standalone whitelisted functions
@frappe.whitelist()
def preview_workspace_json(json_str):
    """API endpoint to preview Workspace JSON structure without creating."""
    if not json_str:
        return {"error": "No JSON provided", "valid": False}
    
    try:
        json_data = frappe.parse_json(json_str)
        temp_doc = WorkspaceCreator()
        structure = temp_doc.detect_json_structure(json_data)
        
        preview = {
            "structure_type": structure,
            "valid": structure != "unknown"
        }
        
        if structure == "multiple_workspaces":
            workspaces_list = json_data.get("workspaces", [])
            preview["workspace_count"] = len(workspaces_list)
            preview["workspace_names"] = [w.get("name") or w.get("title") for w in workspaces_list]
            preview["modules"] = list(set([w.get("module") for w in workspaces_list if w.get("module")]))
            
        elif structure == "single_workspace":
            preview["workspace_name"] = json_data.get("name") or json_data.get("title", "Not specified")
            preview["module"] = json_data.get("module", "Not specified")
            preview["shortcut_count"] = len(json_data.get("shortcuts", []))
            preview["chart_count"] = len(json_data.get("charts", []))
            preview["card_count"] = len(json_data.get("cards", []))
            preview["category"] = json_data.get("category", "Modules")
            
        elif structure == "workspace_array":
            preview["workspace_count"] = len(json_data)
            preview["workspace_names"] = [w.get("name") or w.get("title") for w in json_data]
            
        else:
            preview["error"] = "Unrecognized JSON structure"
        
        return preview
        
    except Exception as e:
        return {"error": str(e), "valid": False}


@frappe.whitelist()
def validate_workspace_json_syntax(json_str):
    """Validate JSON syntax without checking structure."""
    if not json_str:
        return {"valid": False, "error": "No JSON provided"}
    
    try:
        frappe.parse_json(json_str)
        return {"valid": True, "message": "JSON syntax is valid"}
    except Exception as e:
        return {"valid": False, "error": str(e)}


@frappe.whitelist()
def scan_workspace_dependencies(json_str):
    """Scan workspace JSON and report on existing vs missing dependencies."""
    if not json_str:
        return {"error": "No JSON provided"}
    
    try:
        json_data = frappe.parse_json(json_str)
        
        dependencies = {
            "doctypes": {"missing": [], "existing": []},
            "reports": {"missing": [], "existing": []},
            "charts": {"missing": [], "existing": []},
            "pages": {"missing": [], "existing": []},
            "summary": {}
        }
        
        # Check shortcuts
        shortcuts = json_data.get("shortcuts", [])
        for shortcut in shortcuts:
            link_to = shortcut.get("link_to")
            link_type = shortcut.get("type", "DocType")
            label = shortcut.get("label")
            
            if link_type == "DocType":
                if frappe.db.exists("DocType", link_to):
                    dependencies["doctypes"]["existing"].append({"name": link_to, "label": label})
                else:
                    dependencies["doctypes"]["missing"].append({"name": link_to, "label": label})
            elif link_type == "Report":
                if frappe.db.exists("Report", link_to):
                    dependencies["reports"]["existing"].append({"name": link_to, "label": label})
                else:
                    dependencies["reports"]["missing"].append({"name": link_to, "label": label})
            elif link_type == "Page":
                if frappe.db.exists("Page", link_to):
                    dependencies["pages"]["existing"].append({"name": link_to, "label": label})
                else:
                    dependencies["pages"]["missing"].append({"name": link_to, "label": label})
        
        # Check charts
        charts = json_data.get("charts", [])
        for chart in charts:
            chart_name = chart.get("chart_name")
            label = chart.get("label")
            
            if frappe.db.exists("Dashboard Chart", chart_name):
                dependencies["charts"]["existing"].append({"name": chart_name, "label": label})
            else:
                dependencies["charts"]["missing"].append({"name": chart_name, "label": label})
        
        # Check cards/links
        cards = json_data.get("cards", [])
        for card in cards:
            items = card.get("items", [])
            for item in items:
                link_to = item.get("name") or item.get("link_to")
                link_type = item.get("type", "DocType")
                label = item.get("label")
                
                if link_type == "DocType":
                    if frappe.db.exists("DocType", link_to):
                        if {"name": link_to, "label": label} not in dependencies["doctypes"]["existing"]:
                            dependencies["doctypes"]["existing"].append({"name": link_to, "label": label})
                    else:
                        if {"name": link_to, "label": label} not in dependencies["doctypes"]["missing"]:
                            dependencies["doctypes"]["missing"].append({"name": link_to, "label": label})
                elif link_type == "Report":
                    if frappe.db.exists("Report", link_to):
                        if {"name": link_to, "label": label} not in dependencies["reports"]["existing"]:
                            dependencies["reports"]["existing"].append({"name": link_to, "label": label})
                    else:
                        if {"name": link_to, "label": label} not in dependencies["reports"]["missing"]:
                            dependencies["reports"]["missing"].append({"name": link_to, "label": label})
                elif link_type == "Page":
                    if frappe.db.exists("Page", link_to):
                        if {"name": link_to, "label": label} not in dependencies["pages"]["existing"]:
                            dependencies["pages"]["existing"].append({"name": link_to, "label": label})
                    else:
                        if {"name": link_to, "label": label} not in dependencies["pages"]["missing"]:
                            dependencies["pages"]["missing"].append({"name": link_to, "label": label})
        
        # Generate summary
        dependencies["summary"] = {
            "total_missing": (
                len(dependencies["doctypes"]["missing"]) +
                len(dependencies["reports"]["missing"]) +
                len(dependencies["charts"]["missing"]) +
                len(dependencies["pages"]["missing"])
            ),
            "total_existing": (
                len(dependencies["doctypes"]["existing"]) +
                len(dependencies["reports"]["existing"]) +
                len(dependencies["charts"]["existing"]) +
                len(dependencies["pages"]["existing"])
            ),
            "ready_to_create": (
                len(dependencies["doctypes"]["missing"]) == 0 and
                len(dependencies["reports"]["missing"]) == 0 and
                len(dependencies["charts"]["missing"]) == 0 and
                len(dependencies["pages"]["missing"]) == 0
            )
        }
        
        return dependencies
        
    except Exception as e:
        return {"error": str(e)}


@frappe.whitelist()
def find_similar_doctypes(search_term, limit=10):
    """Find similar DocTypes in the system to help with naming."""
    if not search_term:
        return []
    
    try:
        # Search for similar DocType names
        similar = frappe.get_all(
            "DocType",
            filters=[
                ["name", "like", f"%{search_term}%"]
            ],
            fields=["name", "module", "istable", "issingle"],
            limit=limit
        )
        
        return similar
        
    except Exception as e:
        frappe.log_error(f"Error finding similar doctypes: {str(e)}")
        return []