app_name = "apple"
app_title = "Apple"
app_publisher = "Value Impacts Consulting"
app_description = "Apple"
app_email = "kunleoduntan@gmail.com"
app_license = "MIT"


# Includes in <head>
# ------------------


# include js in doctype views
doctype_js = {
    "DocType": "public/js/save_multiple_records.js"
}

# include js, css files in header of desk.html
# app_include_css = "/assets/apple/css/apple.css"
# app_include_js = "/assets/apple/js/apple.js"

# include js, css files in header of web template
# web_include_css = "/assets/apple/css/apple.css"
# web_include_js = "/assets/apple/js/apple.js"

# include custom scss in every website theme (without file extension ".scss")
# website_theme_scss = "apple/public/scss/website"

# include js, css files in header of web form
# webform_include_js = {"doctype": "public/js/doctype.js"}
# webform_include_css = {"doctype": "public/css/doctype.css"}

# include js in page
# page_js = {"page" : "public/js/file.js"}

# include js in doctype views
# doctype_js = {"doctype" : "public/js/doctype.js"}
# doctype_list_js = {"doctype" : "public/js/doctype_list.js"}
# doctype_tree_js = {"doctype" : "public/js/doctype_tree.js"}
# doctype_calendar_js = {"doctype" : "public/js/doctype_calendar.js"}

# Home Pages
# ----------

# application home page (will override Website Settings)
# home_page = "login"

# website user home page (by Role)
# role_home_page = {
#	"Role": "home_page"
# }

# Generators
# ----------

# automatically create page for each record of this doctype
# website_generators = ["Web Page"]

# Jinja
# ----------

# add methods and filters to jinja environment
# jinja = {
# 	"methods": "apple.utils.jinja_methods",
# 	"filters": "apple.utils.jinja_filters"
# }

# Installation
# ------------

# before_install = "apple.install.before_install"
# after_install = "apple.install.after_install"

# Uninstallation
# ------------

# before_uninstall = "apple.uninstall.before_uninstall"
# after_uninstall = "apple.uninstall.after_uninstall"

# Desk Notifications
# -------------------
# See frappe.core.notifications.get_notification_config

# notification_config = "apple.notifications.get_notification_config"

# Permissions
# -----------
# Permissions evaluated in scripted ways

# permission_query_conditions = {
# 	"Event": "frappe.desk.doctype.event.event.get_permission_query_conditions",
# }
#
# has_permission = {
# 	"Event": "frappe.desk.doctype.event.event.has_permission",
# }

# DocType Class
# ---------------
# Override standard doctype classes

# override_doctype_class = {
# 	"ToDo": "custom_app.overrides.CustomToDo"
# }

# Document Events
# ---------------
# Hook on document methods and events

# doc_events = {
# 	"*": {
# 		"on_update": "method",
# 		"on_cancel": "method",
# 		"on_trash": "method"
#	}
# }

# Scheduled Tasks
# ---------------

scheduler_events = {
	"daily": [
		"apple.tasks.daily.send_license_expiry_alerts",
		"apple.tasks.daily.check_low_stock_alerts",
		"apple.tasks.daily.close_unclosed_shifts"
	],
	"hourly": [
		"apple.tasks.hourly.sync_atg_readings"
	],
	"weekly": [
		"apple.tasks.weekly.generate_weekly_reports"
	],
	"monthly": [
		"apple.tasks.monthly.generate_monthly_reports"
	]
}

# Testing
# -------

# before_tests = "apple.install.before_tests"

# Overriding Methods
# ------------------------------
#
# override_whitelisted_methods = {
# 	"frappe.desk.doctype.event.event.get_events": "apple.event.get_events"
# }
#
# each overriding function accepts a `data` argument;
# generated from the base implementation of the doctype dashboard,
# along with any modifications made in other Frappe apps
# override_doctype_dashboards = {
# 	"Task": "apple.task.get_dashboard_data"
# }

# exempt linked doctypes from being automatically cancelled
#
# auto_cancel_exempted_doctypes = ["Auto Repeat"]


# User Data Protection
# --------------------

# user_data_fields = [
# 	{
# 		"doctype": "{doctype_1}",
# 		"filter_by": "{filter_by}",
# 		"redact_fields": ["{field_1}", "{field_2}"],
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_2}",
# 		"filter_by": "{filter_by}",
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_3}",
# 		"strict": False,
# 	},
# 	{
# 		"doctype": "{doctype_4}"
# 	}
# ]

# Authentication and authorization
# --------------------------------

# auth_hooks = [
# 	"apple.auth.validate"
# ]

# Fixtures
# --------
# fixtures = []

# Fixtures for initial setup
fixtures = [
	{
		"doctype": "Custom Field",
		"filters": [
			["name", "in", [
				"Item-is_fuel_product",
				"Item-fuel_type"
			]]
		]
	}
]