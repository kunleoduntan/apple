# In your custom app's doctype folder or as a whitelisted method
import frappe
from frappe import _

@frappe.whitelist()
def save_multiple_records(doctype, records):
    """
    Save multiple records of a doctype
    
    Args:
        doctype: Name of the doctype
        records: List of dictionaries containing record data
    
    Returns:
        List of saved document names
    """
    try:
        # Parse records if it's a JSON string
        if isinstance(records, str):
            import json
            records = json.loads(records)
        
        saved_docs = []
        
        for record_data in records:
            try:
                # Check if document exists (for updates)
                if record_data.get('name'):
                    doc = frappe.get_doc(doctype, record_data.get('name'))
                    doc.update(record_data)
                else:
                    # Create new document
                    doc = frappe.get_doc({
                        'doctype': doctype,
                        **record_data
                    })
                
                # Insert or save
                if doc.is_new():
                    doc.insert()
                else:
                    doc.save()
                
                saved_docs.append(doc.name)
                
            except Exception as e:
                frappe.log_error(f"Error saving record: {str(e)}", "Save Multiple Records Error")
                frappe.throw(_("Error saving record: {0}").format(str(e)))
        
        frappe.db.commit()
        return {
            'success': True,
            'saved_docs': saved_docs,
            'message': f'Successfully saved {len(saved_docs)} records'
        }
        
    except Exception as e:
        frappe.db.rollback()
        frappe.log_error(frappe.get_traceback(), "Save Multiple Records Error")
        return {
            'success': False,
            'message': str(e)
        }


@frappe.whitelist()
def bulk_create_documents(doctype, records, ignore_permissions=False):
    """
    Bulk create documents with better error handling
    
    Args:
        doctype: DocType name
        records: List of record dictionaries
        ignore_permissions: Whether to ignore permissions (default: False)
    """
    if isinstance(records, str):
        import json
        records = json.loads(records)
    
    created = []
    failed = []
    
    for idx, record in enumerate(records):
        try:
            doc = frappe.get_doc({
                'doctype': doctype,
                **record
            })
            
            doc.insert(ignore_permissions=ignore_permissions)
            created.append({
                'index': idx,
                'name': doc.name,
                'status': 'success'
            })
            
        except Exception as e:
            failed.append({
                'index': idx,
                'error': str(e),
                'data': record
            })
            frappe.log_error(
                f"Failed to create record at index {idx}: {str(e)}", 
                f"Bulk Create - {doctype}"
            )
    
    frappe.db.commit()
    
    return {
        'created': created,
        'failed': failed,
        'total': len(records),
        'success_count': len(created),
        'failed_count': len(failed)
    }