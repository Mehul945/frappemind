// Original summaries of v16 behavior. A "|" separates synonyms, consecutive
// groups are independent concepts that must all be present to take over a turn.
const referenceNotes = (() => {
  const records = [];
  function add(key, title, concepts, text, path, manual, code, chart) {
    const product =
      path.startsWith("erpnext/") || manual ? "ERPNext" : "Frappe";
    records.push({
      key,
      title,
      concepts: concepts.split(";").map((s) => s.split("|")),
      text,
      path,
      manual,
      code,
      chart,
      product,
    });
  }
  const stock = "erpnext/stock/doctype/",
    db = "frappe/database/database.py#L",
    documentPath = "frappe/model/document.py#L",
    queue = "frappe/utils/background_jobs.py#L";
  add(
    "reorder",
    "Automatic stock replenishment",
    "reorder|reordering|auto indent|replenishment|re order level",
    "ERPNext checks projected quantity for the warehouse or warehouse group on the Item’s reorder row. When it reaches or falls below the configured threshold, the scheduler can create a Material Request of the selected type. Check the automatic reorder setting in Stock Settings, then compare open demand and incoming stock. For example, 30 on hand minus 24 reserved leaves 6 projected. A level of 8 can trigger a request even with 30 on the shelf.",
    "erpnext/stock/reorder_item.py#L29",
    "projected-quantity",
    null,
    "flowchart TD\n A[Automatic reorder enabled] --> B[Read projected quantity]\n B --> C{At or below reorder level?}\n C -->|No| D[Wait for next check]\n C -->|Yes| E[Calculate request quantity]\n E --> F[Create Material Request]",
  );
  add(
    "projection",
    "Projected quantity in a Bin",
    "projected quantity|projected stock|projected qty|bin projection",
    "Start with actual stock. Add ordered, requested (indented) and planned quantities. Subtract reservations for sales, production, subcontracting and production plans. These commitments can bring the projected balance below the physical count. Check one item and warehouse at a time. For example, 60 on hand plus 10 incoming minus 25 reserved gives 45 projected.",
    stock + "bin/bin.py#L100",
    "projected-quantity",
  );
  add(
    "putaway",
    "Putaway rules and warehouse capacity",
    "putaway|put away",
    "ERPNext considers eligible warehouses with spare capacity for the item. Lower priority numbers go first. For equal priorities, the warehouse with the most free space comes first. A receipt can split across warehouses as each fills up. Check the rule’s capacity, stock unit and current balance if goods go to an unexpected location.",
    stock + "putaway_rule/putaway_rule.py#L326",
    "putaway-rule",
  );
  add(
    "bundle",
    "Product Bundle inventory",
    "product bundle|sales bundle|packed items|bundle parent",
    "Use a non-stock parent Item with Maintain Stock cleared. The parent sets the selling price. Add the physical components and quantities to the Product Bundle, then check the Packed Items rows and warehouses before delivery. Inventory moves for the stock components when you post the stock transaction. To hold the assembled product itself in stock, review a BOM and assembly process instead.",
    "erpnext/selling/doctype/product_bundle/product_bundle.py#L79",
    "product-bundle",
  );
  add(
    "reserve",
    "Reserve stock for a Sales Order",
    "reserve|reserving|reservation|earmark|set aside;stock|inventory|sales order",
    "Enable stock reservation in Stock Settings. Mark Reserve Stock on the relevant Sales Order lines and submit the order. For manual reservation choose Stock Reservation → Reserve, confirm the warehouse and quantity, then review the Stock Reservation Entry. If automatic reservation is active, check existing entries first. A reservation holds units for the customer. They stay in the warehouse until a delivery posts.",
    stock + "stock_reservation_entry/stock_reservation_entry.py#L95",
    "stock-reservation",
    null,
    "flowchart TD\n A[Submit marked Sales Order lines] --> B{Auto reserve enabled?}\n B -->|No| C[Choose Reserve and confirm quantity]\n B -->|Yes| D[Review reservation entries]\n C --> D\n D --> E{Enough stock held?}\n E -->|Yes| F[Deliver when ready]\n E -->|No| G[Check availability and partial reservation]",
  );
  add(
    "countBlocked",
    "Reserved stock during reconciliation",
    "reconciliation|reconcile|physical count;reserved|reservation|unreserve",
    "Changing a quantity in Stock Reconciliation can be blocked by a Stock Reservation Entry for the same item and warehouse. Check which orders depend on those units. With approval, release the affected reservation, verify the physical count and post the reconciliation. Recheck availability before reserving again.",
    stock + "stock_reconciliation/stock_reconciliation.py#L951",
    "stock-reservation",
  );
  add(
    "transit",
    "Goods in transit",
    "in transit|to transit|transit warehouse|outward git|goods in transit",
    "Create an outward Material Transfer Stock Entry and enable Add to Transit. Use a transit warehouse as the target, check quantities and submit. At receipt, create an inward Material Transfer linked to the original via Stock Entry (Outward GIT). Verify the actual receiving warehouse and quantities before submitting. The second entry moves those units out of transit.",
    stock + "stock_entry/stock_entry.json#L123",
    "how-to-manage-material-transfers-and-goods-in-transit",
    null,
    "flowchart TD\n A[Dispatch goods] --> B[Submit outward transfer with Add to Transit]\n B --> C[Transit warehouse]\n C --> D{Goods received?}\n D -->|No| E[Keep in transit]\n D -->|Yes| F[Link inward transfer to outward entry]\n F --> G[Submit to receiving warehouse]",
  );
  add(
    "variants",
    "Item variants and attributes",
    "item variant|item variants|has variants|variant of|attributes|attribute;item|template|size|colour|color|variant|variants",
    "Create an Item template with Has Variants enabled. Set Variant Based On to Item Attribute and add attributes such as Colour or Size. Generate an Item Variant for each combination you sell. Use the specific variant codes in receipts and sales so each colour has its own balance. The template holds the shared definition.",
    stock + "item/item.json",
    "item-variants",
  );
  add(
    "landedBasis",
    "Landed cost allocation",
    "landed cost|freight|landed charges;amount|qty|quantity|value|distribute|basis|allocation|allocate|split",
    "In the Landed Cost Voucher, set Distribute Charges Based On to Amount to allocate by line value. Qty weights the split by units. Distribute Manually lets you specify the allocation. For two eligible lines worth 300 and 100, an extra 40 splits into 30 and 10 by amount. Review the resulting item charges before submitting.",
    stock + "landed_cost_voucher/landed_cost_voucher.json#L107",
    "landed-cost-voucher",
  );
  add(
    "terms",
    "Payment Terms Template",
    "payment terms template|invoice portion|payment instalments|payment installments|split payment terms",
    "Add one row per instalment in the Payment Terms Template. Set Invoice Portion as the percentage due on that row and choose its due-date rule. Together the portions must equal 100%. For example, set 30% immediately and 70% after 30 days. Apply the template and check the generated payment schedule on the invoice.",
    "erpnext/accounts/doctype/payment_terms_template/payment_terms_template.py#L33",
    "payment-terms-template",
  );
  add(
    "blanket",
    "Blanket Order releases",
    "blanket order|blanket orders|blanket agreement",
    "A Blanket Order sets the party, validity period, agreed quantity and rate per item. Use a selling agreement for a Quotation or Sales Order and a purchasing agreement for a Purchase Order. As linked orders are submitted, compare ordered quantities with the commitment before each release. Check the warehouse and delivery date on each order separately.",
    "erpnext/manufacturing/doctype/blanket_order/blanket_order.py",
    "blanket-order",
  );
  add(
    "repeat",
    "Recurring invoices with Auto Repeat",
    "auto repeat|recurring invoice|recurring sales invoice|every month|monthly invoice|repeat invoice|recurring order|monthly billing;auto repeat|invoice|invoices|order|billing|subscription",
    "Use Auto Repeat for a recurring Sales Invoice. Choose the reference DocType and source document, set Frequency to Monthly and select the start date and repeat day. Review the next scheduled date. Leave automatic submission off while testing, then check the first generated invoice for dates, amounts and taxes.",
    "frappe/automation/doctype/auto_repeat/auto_repeat.json#L90",
    "auto-repeat",
  );
  add(
    "duplicateJob",
    "Deduplicate background jobs",
    "deduplicate|deduplication|duplicate|duplicates|twice|duplicate jobs;job|jobs|enqueue|worker|background",
    "Pass a stable job_id and deduplicate=True to frappe.enqueue. Frappe skips another job with that ID while it is queued or running. A completed job can run again. Make the worker safe to retry and choose a distinct ID for each unit of work.",
    queue + 166,
    null,
    'frappe.enqueue("my_app.jobs.sync_order",\n    job_id=f"order-{doc.name}", deduplicate=True,\n    order=doc.name)',
  );
  add(
    "commitJob",
    "Queue work after commit",
    "enqueue|queue|queues|job|jobs|worker|background;commit|committed|after save|after submit",
    "Pass enqueue_after_commit=True to frappe.enqueue. Frappe registers the enqueue operation for a successful commit, so the worker can load the saved document. Pass the document name and reload it in the worker. A full rollback discards the pending enqueue.",
    queue + 124,
    null,
    'frappe.enqueue("my_app.jobs.sync_order",\n    order=doc.name, enqueue_after_commit=True)',
  );
  add(
    "single",
    "Read one Single DocType setting",
    "get single value|single doctype|single settings|singleton|single type;value|setting|single|singleton|read|retrieve",
    "Use frappe.db.get_single_value with the Single DocType and fieldname. There is no document ID argument. For example, read the automatic reorder switch from Stock Settings in trusted server code. Check the caller’s permissions before exposing settings.",
    db + 902,
    null,
    'enabled = frappe.db.get_single_value("Stock Settings", "auto_indent")',
  );
  add(
    "changed",
    "Inspect changes during validation",
    "has value changed|get doc before save|previous value|old value|previous document|old document|field changed|field has changed|before save value|changed field",
    "Inside validate, call self.get_doc_before_save() for the previous document and self.has_value_changed(fieldname) for the comparison. Guard the previous document first. On a new record there may be no earlier version and has_value_changed can return True.",
    documentPath + 951,
    null,
    'def validate(self):\n    old = self.get_doc_before_save()\n    if old and self.has_value_changed("status"):\n        previous_status = old.status',
  );
  add(
    "bulk",
    "Batch database updates",
    "bulk update|bulk updates|batch update|update in bulk",
    "frappe.db.bulk_update takes a DocType and a dictionary keyed by document name. Each value is a mapping of field names to new values. Use chunk_size to set documents per batch (default 100). This direct update bypasses normal document validation. Check authorization and prefer doc.save() when controller events matter.",
    db + 1025,
    null,
    'changes = {"TASK-001": {"priority": "High"},\n           "TASK-002": {"priority": "Medium"}}\nfrappe.db.bulk_update("Task", changes, chunk_size=50)',
  );
  add(
    "savepoint",
    "Partial rollback with a savepoint",
    "savepoint|savepoints|save point|partial rollback",
    "Create a named savepoint before the optional work. In the exception handler call frappe.db.rollback with the keyword save_point and the same fixed name. Earlier database changes remain in the open transaction. A partial rollback cannot undo external side effects such as a sent email.",
    db + 1266,
    null,
    'frappe.db.savepoint("optional_row")\ntry:\n    process_optional_row()\nexcept frappe.ValidationError:\n    frappe.db.rollback(save_point="optional_row")',
  );
  add(
    "cached",
    "Read a cached document",
    "cached doc|cache|cached|caching;document|doc|get doc|doctype|master",
    "Use frappe.get_cached_doc(doctype, name) for repeated reads. It checks the document cache before loading from the database. Treat the result as a read and check the caller’s access before showing it. Prefer a fresh read when you need a current value after external changes.",
    documentPath + 4110,
    null,
    'company = frappe.get_cached_doc("Company", company_name)\ncompany.check_permission("read")',
  );
  add(
    "callback",
    "Transaction callbacks",
    "after commit|after transaction|committed|commit;callback|callbacks|effect|external|hook|hooks|add|webhook|notification",
    "Register a callable with frappe.db.after_commit.add. Pass the function itself so it runs after a successful commit. A full rollback clears pending commit callbacks. If the work is slow, enqueue it with enqueue_after_commit=True. An external failure after commit cannot roll back the saved document.",
    db + 1250,
    null,
    "frappe.db.after_commit.add(lambda: notify_partner(doc.name))",
  );
  add(
    "pluck",
    "Fetch a flat list of one column",
    "pluck|flat list|flat array|list of names|only names|only ids|just the names",
    "Use pluck with frappe.get_list to return the values of one field as a flat list. For document IDs, use name. For customer display names, use customer_name. The query applies user permissions. Use pagination for more rows.",
    "frappe/model/qb_query.py#L91",
    null,
    'ids = frappe.get_list("Customer", pluck="name", page_length=50)\nlabels = frappe.get_list("Customer", pluck="customer_name", page_length=50)',
  );
  add(
    "formURL",
    "Build a Desk document URL",
    "desk url|form url|get url to form|link to a document|document url|url to a document|desk link|url for;desk|document|doctype|form|invoice",
    "Use get_url_to_form with a DocType and document name. It builds an absolute Desk URL and quotes the name. The recipient still needs permission to view the document.",
    "frappe/utils/data.py#L2141",
    null,
    'from frappe.utils.data import get_url_to_form\nurl = get_url_to_form("Sales Invoice", invoice.name)',
  );
  add(
    "reload",
    "Refresh a Python document",
    "reload|refreshes|refresh|re read|reread;document|database|python|memory|doc",
    "Call doc.reload() to reload the existing Python Document from the database. This replaces in-memory values. Save or set aside any unsaved changes first. Check the transaction’s visibility if a change made by another worker still does not appear.",
    documentPath + 640,
    null,
    "doc.reload()\nstatus = doc.status",
  );
  add(
    "inspectMeta",
    "Read runtime field metadata",
    "get meta|has field|get field|field metadata;meta|doctype|custom|has field|field metadata",
    "Use frappe.get_meta to inspect the effective DocType on your site, including customizations. Check has_field before using get_field. For a Link, options normally holds the target DocType. For a Dynamic Link it names the field that supplies the target.",
    "frappe/model/meta.py#L291",
    null,
    'meta = frappe.get_meta("Sales Order")\nif meta.has_field("customer"):\n    field = meta.get_field("customer")\n    target = field.options',
  );
  add(
    "direct",
    "Controller hooks and direct writes",
    "set value|db set|direct database;validation|validate|events|trigger|hooks|bypass|save",
    "frappe.db.set_value writes directly and skips the usual Document validation and update events. When business rules depend on those events, load the document, check the change and save through the normal controller path.",
    db + 958,
    null,
    'task = frappe.get_doc("Task", task_name)\ntask.priority = "High"\ntask.save()',
  );
  add(
    "perms",
    "List query permissions",
    "get all|get list;permission|permissions|bypass|difference|get all and get list|get list vs get all",
    "frappe.get_list applies the user’s permissions. frappe.get_all skips those permission checks, so keep it out of user-facing lookups unless your code separately enforces access. Limit requested fields, apply filters and paginate the result.",
    "frappe/__init__.py#L1384",
    null,
    'rows = frappe.get_list("Task", fields=["name", "subject"],\n    filters={"status": "Open"}, page_length=20)',
  );
  return records;
})();
