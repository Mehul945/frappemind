/* Multi-document planning for ERPNext and Frappe. Only authored graph labels
   enter Mermaid. Model output and user text are always plain text. */
const workflowInfo = {
  sales: {
    title: "Selling cycle",
    context:
      "Quotation if needed. Confirm a Sales Order, then ship with a Delivery Note, bill the delivered quantities with a Sales Invoice and allocate a Payment Entry. Stock must move only once.",
    source: ["quote", "so", "dn", "si", "pay"],
    tags: ["sales cycle", "order to cash", "selling process", "sales flow"],
  },
  stock: {
    title: "Stock management",
    context:
      "Warehouses hold stock items. Receive purchases, transfer between locations and record deliveries. Check current stock, use the Stock Ledger to investigate transactions, and reconcile verified count differences.",
    source: ["item", "pr", "movement", "dn", "count", "sl"],
    tags: [
      "inventory control",
      "manage inventory",
      "stock processes",
      "warehouse management",
    ],
  },
  buy: {
    title: "Buying cycle",
    context:
      "A Purchase Order commits to a supplier. A Purchase Receipt records accepted and rejected quantities. A Purchase Invoice records the bill. Pay the supplier with Payment Entry.",
    source: ["mr", "rfq", "sq", "po", "pr", "pi", "pay"],
    tags: ["procure to pay", "purchase cycle", "purchasing flow", "buy goods"],
  },
  make: {
    title: "Manufacturing cycle",
    context:
      "Define components and output in a BOM. Use a Work Order to control production. Transfer components, record work and enter actual finished goods through a manufacturing Stock Entry.",
    source: ["bom", "plan", "work", "job", "movement"],
    tags: [
      "production cycle",
      "manufacturing process",
      "make finished goods",
      "manufacture products",
    ],
  },
  service: {
    title: "Selling services",
    context:
      "Use a non-stock item and bill without a stock movement. A quotation or order can record scope. No physical delivery or Update Stock is needed for a pure service.",
    source: ["quote", "so", "si", "pay"],
    tags: [
      "service invoice",
      "services only",
      "consulting work",
      "no physical goods",
    ],
  },
  direct: {
    title: "Direct sale",
    context:
      "A direct invoice may issue stock with Update Stock if no Delivery Note has posted that movement. Use the issuing warehouse. Site settings can require an order or delivery.",
    source: ["si", "dn", "pay"],
    tags: [
      "skip delivery",
      "direct invoice",
      "without delivery note",
      "immediate sale",
    ],
  },
  partial: {
    title: "Partial delivery",
    context:
      "Create a Delivery Note for shipped quantities only. Invoice the delivered rows. Leave the remaining order quantity open and repeat for later shipments.",
    source: ["so", "dn", "si", "pay"],
    tags: [
      "part delivery",
      "partial shipment",
      "split delivery",
      "deliver in stages",
    ],
  },
  transfer: {
    title: "Warehouse transfer",
    context:
      "Transfer between warehouses with a Material Transfer Stock Entry, then compare the outgoing and incoming movements in the Stock Ledger.",
    source: ["movement", "sl", "serial"],
    tags: [
      "move between stores",
      "stock transfer",
      "move inventory",
      "warehouse to warehouse",
    ],
  },
  counting: {
    title: "Physical stock count",
    context:
      "Compare the physical count against the recorded quantity for an item and warehouse. Check missed transactions. Post the actual count with Stock Reconciliation only after investigation.",
    source: ["count", "sl", "item"],
    tags: ["stock mismatch", "physical count", "stock audit", "wrong quantity"],
  },
  opening: {
    title: "Opening stock",
    context:
      "Set up warehouses and stock items. Choose the opening date and load the opening quantities and valuation rates. Verify quantities by warehouse before ordinary transactions.",
    source: ["item", "count", "sl"],
    tags: [
      "initial inventory",
      "opening balances for stock",
      "start stock",
      "existing inventory",
    ],
  },
  balance: {
    title: "Stock availability",
    context:
      "Quick Stock Balance checks an item and warehouse. Use the Stock Ledger to review changes by date and voucher. No live company data is available.",
    source: ["sl", "movement", "count"],
    tags: [
      "available stock",
      "stock on hand",
      "how much stock",
      "check quantity",
    ],
  },
  returns: {
    title: "Sales return and credit",
    context:
      "Match the stock return to the original document. A Credit Note adjusts the customer invoice. Keep the physical and financial effects separate to prevent receiving twice.",
    source: ["return", "credit", "dn", "si", "pay"],
    tags: [
      "customer returns",
      "goods returned",
      "sales refund",
      "credit customer",
    ],
  },
  collections: {
    title: "Collecting customer payments",
    context:
      "A submitted invoice records the amount due. A new receipt uses Payment Entry with Receive. An existing unallocated receipt uses Payment Reconciliation. Verify the outstanding balance.",
    source: ["si", "pay", "reconcile", "bank"],
    tags: [
      "invoice payments",
      "payment cycle",
      "customer payment process",
      "collect money",
    ],
  },
  books: {
    title: "Accounting cycle",
    context:
      "Posted invoices create receivables or payables. Allocate payments to invoices, review balances in the General Ledger and compare the bank statement with vouchers.",
    source: ["si", "pi", "pay", "ledger", "bank", "journal"],
    tags: [
      "accounting process",
      "manage accounts",
      "bookkeeping",
      "financial workflow",
    ],
  },
  approval: {
    title: "Approval workflow",
    context:
      "Choose a DocType, define states and transitions with roles and conditions. Test allowed and denied actions with representative users before activation.",
    source: ["flow", "roles", "perms"],
    tags: [
      "approval process",
      "multiple approvals",
      "workflow setup",
      "approve a document",
    ],
  },
  productionapp: {
    title: "Frappe app development",
    context:
      "Create a development site and app, install it, define DocTypes and permissions, add server and client behavior, then test and migrate changes.",
    source: ["site", "app", "doctype", "controller", "form", "migrate"],
    tags: [
      "build a frappe app",
      "custom application",
      "development cycle",
      "start frappe development",
    ],
  },
  integration: {
    title: "Frappe API integration",
    context:
      "Use a limited integration user, resource endpoints for records, method calls for approved operations and webhooks for outbound notifications. Protect credentials.",
    source: ["rest", "rpc", "getlist", "webhook"],
    tags: [
      "integration workflow",
      "external application",
      "connect erpnext",
      "integrate a system",
    ],
  },
  access: {
    title: "Roles and permissions",
    context:
      "Role permissions control actions on DocTypes. User Permissions narrow linked values. Test both lists and individual documents as the affected user.",
    source: ["roles", "perms", "permhook", "getlist"],
    tags: [
      "permission model",
      "role setup",
      "access control",
      "restrict user access",
    ],
  },
  crm: {
    title: "Lead to customer",
    context:
      "Record a lead, qualify the opportunity, offer a quotation and use an accepted offer to start a Sales Order for a Customer.",
    source: ["quote", "so", "si"],
    tags: ["lead conversion", "lead to order", "crm flow", "sales pipeline"],
  },
  rollout: {
    title: "ERPNext setup",
    context:
      "Set up company defaults, records and permissions. Prepare opening records as applicable. Test a purchase and a sale with representative users before launch.",
    source: ["item", "roles", "import", "so", "po"],
    tags: [
      "start erpnext",
      "implementation steps",
      "erp setup",
      "how to use erpnext",
    ],
  },
  reports: {
    title: "Frappe report development",
    context:
      "Choose Query Report for one SQL statement or Script Report for Python logic. Check access, fields, filters and results with representative users.",
    source: ["queryreport", "scriptreport", "getlist", "roles"],
    tags: [
      "build a report",
      "custom reporting",
      "script or query",
      "report types",
    ],
  },
  customize: {
    title: "Customizing a form",
    context:
      "Use Customize Form for a field, confirm its fieldname in metadata, add client behavior as needed and move app-owned configuration with fixtures.",
    source: ["custom", "meta", "form", "fixtures"],
    tags: [
      "customize standard doctype",
      "form customization",
      "custom fields process",
      "customize erpnext",
    ],
  },
};
const manualNames = {
  warehouse: "Warehouse",
  openingStock: "Opening Stock",
  quick: "Quick Stock Balance",
  settings: "Selling Settings",
  impact: "Selling Cycle Ledger Impact",
  debts: "Accounts Receivable and Payable",
  lead: "Lead",
  opp: "Opportunity",
  customer: "Customer",
  company: "Company",
  chart: "Chart Of Accounts",
  supplier: "Supplier",
  buySettings: "Buying Settings",
  reserve: "Stock Reservation",
};
function guide(id) {
  return getDoc(id) || KB.refs.find((d) => d.title === manualNames[id]);
}
const lessons = {};
function lesson(key, steps, example, tip, diagram, next) {
  const info = workflowInfo[key];
  const product = [
    "productionapp",
    "integration",
    "access",
    "reports",
    "customize",
  ].includes(key)
    ? "Frappe"
    : "ERPNext";
  const refs = [...new Set([...steps.map((x) => x[0]), ...info.source])];
  lessons[key] = {
    ...info,
    key,
    product,
    steps,
    example,
    tip,
    diagram,
    next,
    refs,
  };
}
lesson(
  "sales",
  [
    [
      "quote",
      "Offer a price if needed",
      "Send a Quotation with the items, quantities, rates and expiry date. If the customer already agreed, start with the order.",
    ],
    [
      "so",
      "Confirm the order",
      "Create a Sales Order from the accepted quote or enter it directly. Check the delivery date and warehouse before submitting. This records the commitment.",
    ],
    [
      "dn",
      "Ship the actual quantity",
      "From the submitted order choose Create, then Delivery Note. Enter only the items leaving the warehouse. Submission reduces stock and updates the pending quantity.",
    ],
    [
      "si",
      "Bill the customer",
      "Create the Sales Invoice from that delivery. Leave Update Stock off for goods already dispatched. Submitting the invoice records what the customer owes.",
    ],
    [
      "pay",
      "Collect and verify",
      "Create a Payment Entry from the invoice. Choose Receive, verify the bank or cash account and allocate the amount received. Check the remaining outstanding balance.",
    ],
  ],
  "A customer orders 10 boxes at ₹500 each. Deliver 6 now and invoice ₹3,000 before tax. A ₹2,000 receipt leaves ₹1,000 due on that invoice and 4 boxes still to ship.",
  "For an immediate sale without a Delivery Note, use Update Stock on the invoice only if the site permits it. For a pure service, leave it off. Record each physical issue once.",
  "A[Optional Quotation] -. Accepted .-> B[Sales Order if needed]|B --> C{How do you deliver?}|C -->|Ship goods| D[Delivery Note]|C -->|Direct sale| E[Invoice with Update Stock]|C -->|Service| F[Service invoice]|D --> G[Invoice without stock update]|G --> H[Payment Entry]|E --> H|F --> H",
  ["partial", "direct", "service", "collections"],
);
lesson(
  "stock",
  [
    [
      "warehouse",
      "Set up your locations",
      "Create a Warehouse for each place you track, such as Main Store and Shop. Use a separate location for rejected goods if needed.",
    ],
    [
      "item",
      "Create the items",
      "In Item, enable Maintain Stock for physical goods and choose a stock unit such as Nos or Kg. Decide on batch or serial tracking before the first transaction.",
    ],
    [
      "openingStock",
      "Enter the starting balance",
      "For stock you already own, count each item by warehouse and record its opening quantity and valuation. Skip this if you are starting from zero.",
    ],
    [
      "pr",
      "Receive purchases",
      "When goods arrive, create a Purchase Receipt against the order. Put accepted and rejected quantities in the correct warehouses.",
    ],
    [
      "movement",
      "Move or issue goods",
      "Use Stock Entry with Material Transfer between warehouses. For internal consumption, choose Material Issue and specify the source warehouse.",
    ],
    [
      "dn",
      "Record customer shipments",
      "Submit a Delivery Note for what leaves the warehouse. If a direct invoice already issued those goods, do not issue them again.",
    ],
    [
      "quick",
      "Check and correct",
      "Check Quick Stock Balance for a quantity. Use Stock Ledger to trace transactions. Investigate discrepancies before entering a verified physical count in Stock Reconciliation.",
    ],
  ],
  "Start with 100 units at Main Store. Receive 20, transfer 30 to Shop, then sell 5 from Shop. Main Store has 90, Shop has 25 and the company has 115. The transfer changed locations only.",
  "Keep the warehouse and unit consistent on every entry. A common cause of an apparent shortage is checking a different warehouse or posting date.",
  "A[Item and warehouse] --> B{What happened?}|B -->|Goods arrived| C[Purchase Receipt]|B -->|Changed location| D[Material Transfer]|B -->|Shipped to buyer| E[Delivery Note]|C --> F[Check stock balance]|D --> F|E --> F|F -->|Count differs| G[Investigate Stock Ledger]|G -->|Verified difference| H[Stock Reconciliation]",
  ["opening", "transfer", "balance", "counting"],
);
lesson(
  "buy",
  [
    [
      "mr",
      "Define demand",
      "If you need internal approval, start with a Material Request for the item, quantity, required date and receiving warehouse.",
    ],
    [
      "rfq",
      "Compare offers if needed",
      "Send a Request for Quotation and record Supplier Quotations. Compare the same units, freight and delivery terms.",
    ],
    [
      "po",
      "Commit to the supplier",
      "Submit the Purchase Order after checking quantity, price, taxes, delivery schedule and warehouse.",
    ],
    [
      "pr",
      "Record what arrived",
      "Create a Purchase Receipt for the actual quantity. Split rejected items and check the balance still on order.",
    ],
    [
      "pi",
      "Match the bill",
      "Compare the supplier bill to the quantities received and the agreed rate. Create a Purchase Invoice without duplicating a posted stock receipt.",
    ],
    [
      "pay",
      "Pay and verify",
      "Choose Pay in a Payment Entry, allocate against the invoice and check what remains payable.",
    ],
  ],
  "Order 50 units at ₹100 and receive 40. If the supplier bills only those 40 at the agreed rate, the bill is ₹4,000 before taxes. Leave 10 on the order for the next receipt.",
  "An order is a commitment. A receipt changes stock, and an invoice creates the payable. Your buying settings may allow a combined path.",
  "A[Material Request] -. Optional .-> B[Compare quotes]|B --> C[Purchase Order]|C --> D[Purchase Receipt]|D --> E{Bill matches?}|E -->|Yes| F[Purchase Invoice]|E -->|No| G[Resolve discrepancy]|F --> H[Payment Entry]",
  ["stock", "books", "counting"],
);
lesson(
  "make",
  [
    [
      "bom",
      "Define the recipe",
      "Create an active Bill of Materials for the output item. Check component quantities, units, operations and expected output.",
    ],
    [
      "plan",
      "Check demand and shortages",
      "For multiple orders, use a Production Plan. Check available materials and request any shortage before scheduling.",
    ],
    [
      "work",
      "Release the work",
      "Create a Work Order with the BOM and output quantity. Set the source, work-in-progress and finished goods warehouses.",
    ],
    [
      "job",
      "Record production",
      "Transfer required components as configured. When tracking operations, use Job Cards for the workstation, time and completed quantity.",
    ],
    [
      "movement",
      "Record output",
      "Use a manufacturing Stock Entry against the Work Order for the actual output and consumption. Verify the finished stock and outstanding quantity.",
    ],
  ],
  "A BOM for one chair uses four legs and one seat. To make 10 chairs, plan for 40 legs and 10 seats before losses. If only 8 are complete, record 8 as finished.",
  "Check whether your setup requires a transfer to work in progress. A transfer alone does not record finished goods.",
  "A[Bill of Materials] --> B[Check material demand]|B --> C[Work Order]|C --> D[Transfer and produce]|D --> E[Manufacturing Stock Entry]|E --> F[Finished stock]",
  ["buy", "stock", "transfer"],
);
lesson(
  "service",
  [
    [
      "item",
      "Use a service item",
      "Set up a non-stock Item representing the service. Choose a useful unit such as an hour or visit.",
    ],
    [
      "so",
      "Record scope if needed",
      "Use a quotation or Sales Order to record the agreed work, rate and dates. Check whether your site requires an order or allows skipping delivery.",
    ],
    [
      "si",
      "Invoice the work",
      "Create a Sales Invoice for the service delivered. Verify the amount and leave Update Stock disabled.",
    ],
    [
      "pay",
      "Record the receipt",
      "Use Receive in a Payment Entry, allocate it to the invoice and check the balance.",
    ],
  ],
  "For 8 consulting hours at ₹750 per hour, invoice ₹6,000 before taxes. No warehouse stock changes.",
  "If the same sale also includes physical parts, review those rows separately and record their stock movement once.",
  "A[Service agreement] --> B[Work completed]|B --> C[Invoice without stock update]|C --> D[Payment Entry]",
  ["sales", "collections"],
);
lesson(
  "direct",
  [
    [
      "settings",
      "Check the permitted route",
      "Check Selling Settings for mandatory Sales Order or Delivery Note requirements. Follow those controls if enabled.",
    ],
    [
      "si",
      "Create the invoice",
      "Select the customer, physical items, quantities and issuing warehouse. Use Update Stock only if no delivery already recorded this issue.",
    ],
    [
      "sl",
      "Verify the posting",
      "Submit once. Check the warehouse deduction in the Stock Ledger and the outstanding balance on the invoice.",
    ],
    [
      "pay",
      "Record payment",
      "Allocate the receipt to the invoice. If the transaction is already paid, check the existing payment before creating another.",
    ],
  ],
  "Sell 2 boxes directly from a warehouse containing 12. If the invoice is the only stock movement, the closing quantity is 10.",
  "If a submitted Delivery Note already reduced stock, create the invoice from that note and leave Update Stock off.",
  "A{Already delivered?} -->|Yes| B[Invoice from Delivery Note]|A -->|No| C{Direct issue allowed?}|C -->|Yes| D[Invoice with Update Stock]|C -->|No| E[Follow delivery controls]|B --> F[Verify one stock issue]|D --> F",
  ["sales", "service", "collections"],
);
lesson(
  "partial",
  [
    [
      "so",
      "Identify the open quantity",
      "Open the submitted Sales Order and check the ordered quantities and what has already been delivered.",
    ],
    [
      "dn",
      "Ship the available part",
      "Create a Delivery Note from the order. Reduce the rows to the quantity leaving today and verify the warehouse before submission.",
    ],
    [
      "si",
      "Bill only that delivery",
      "Create a Sales Invoice from the Delivery Note. Leave Update Stock off for those items.",
    ],
    [
      "so",
      "Finish later",
      "For the next shipment, use the remaining quantities on the order. Check the delivered and billed percentages separately.",
    ],
  ],
  "Order 10 units and deliver 6 today. Invoice those 6. The order still has 4 units to ship even if the first invoice is fully paid.",
  "Payment progress and delivery progress are independent. A fully paid invoice can belong to an order with goods still to ship.",
  "A[Sales Order] --> B[Ship available units]|B --> C[Invoice delivered units]|C --> D{More to ship?}|D -->|Yes| B|D -->|No| E[Check billing and payment]",
  ["sales", "collections", "returns"],
);
lesson(
  "transfer",
  [
    [
      "quick",
      "Check the starting quantities",
      "Use Quick Stock Balance for both warehouses on the intended posting date. Confirm the item and stock unit.",
    ],
    [
      "movement",
      "Make the transfer",
      "Open Stock Entry and choose Material Transfer. Add the item and quantity, then set different source and target warehouses.",
    ],
    [
      "serial",
      "Confirm tracking",
      "For tracked items verify the serial or batch assignments and total quantity. Review the posting time and submit once.",
    ],
    [
      "sl",
      "Verify both sides",
      "Filter Stock Ledger by item and voucher. The outgoing and incoming quantities should match for a completed direct transfer.",
    ],
  ],
  "Main has 50 units and Shop has 10. Transfer 12 from Main to Shop. Main ends with 38, Shop with 22, and the combined total stays 60.",
  "If the goods are still travelling, check your transit workflow before recording receipt at the destination.",
  "A[Source warehouse] --> B[Stock Entry]|B --> C[Material Transfer]|C --> D[Target warehouse]|D --> E[Verify both ledger entries]",
  ["balance", "counting", "stock"],
);
lesson(
  "counting",
  [
    [
      "quick",
      "Pick a cutoff",
      "Use the same warehouse, stock unit, date and time for the system quantity and the physical count.",
    ],
    [
      "sl",
      "Investigate first",
      "Trace the latest receipts, shipments, transfers and returns. Correct missing or wrong source transactions through the appropriate process.",
    ],
    [
      "count",
      "Reconcile a confirmed difference",
      "Choose Stock Reconciliation. Enter the actual count for the item and warehouse. Review valuation, the difference account and any serial or batch details.",
    ],
    [
      "sl",
      "Recheck",
      "After approval and submission, check the ledger and balance at the same cutoff. Keep a record of why the count differed.",
    ],
  ],
  "If ERPNext shows 100 units and you count 97, investigate the shortage of 3. For a verified count adjustment, enter 97 as the quantity.",
  "Use reconciliation for a verified count. A missing receipt or delivery has a source document that may also affect other records.",
  "A[Physical count] --> B{Matches system?}|B -->|Yes| C[Finish count]|B -->|No| D[Trace stock movements]|D --> E{Transaction missing?}|E -->|Yes| F[Correct source document]|E -->|No| G[Reconcile verified count]",
  ["balance", "opening", "stock"],
);
lesson(
  "opening",
  [
    [
      "warehouse",
      "Map the locations",
      "Choose a starting date and prepare a list of items by warehouse. Pause movements during the count or record them separately.",
    ],
    [
      "item",
      "Check master data",
      "Create the stock items and confirm the stock unit, valuation details and any serial or batch requirements.",
    ],
    [
      "count",
      "Enter the opening balances",
      "For ordinary untracked items use Stock Reconciliation with the opening purpose. Enter quantity and valuation rate for each item and warehouse. Follow the opening stock guide for tracked items.",
    ],
    [
      "quick",
      "Validate the opening",
      "Review quantities and total values before submission. Verify the balances as of the opening date.",
    ],
  ],
  "With 40 units in Main and 15 in Shop, create separate rows for each location. At ₹100 per unit the combined starting value is ₹5,500.",
  "Do not load the same opening quantities again through purchase receipts. Check for transactions already posted before importing.",
  "A[Count by location] --> B[Confirm units and rates]|B --> C[Post opening balances]|C --> D[Verify quantity and value]",
  ["stock", "buy", "balance"],
);
lesson(
  "balance",
  [
    [
      "quick",
      "Check one item",
      "Open Quick Stock Balance using the search bar. Choose the item, warehouse and date to see its recorded quantity and value.",
    ],
    [
      "sl",
      "Explain a change",
      "Open Stock Ledger for the same item and warehouse. Set the date range and inspect the incoming, outgoing and balance quantities.",
    ],
    [
      "reserve",
      "Check commitments",
      "If you need to promise delivery, check reservations and commitments as well as the physical quantity.",
    ],
    [
      "count",
      "Investigate differences",
      "If the shelf count disagrees with the system, check the source vouchers and count cutoff before considering an adjustment.",
    ],
  ],
  "If the warehouse has 30 units and 12 are already reserved, the entire 30 may not be available for a new order.",
  "I can show you where to look. This chat has no connection to your company data.",
  "A[Choose item and warehouse] --> B[Quick Stock Balance]|B --> C{What do you need?}|C -->|History| D[Stock Ledger]|C -->|Commitments| E[Check reservations]|C -->|Count difference| F[Investigate the variance]",
  ["stock", "counting", "transfer"],
);
lesson(
  "returns",
  [
    [
      "return",
      "Find the original transaction",
      "Check which document issued stock and whether the customer has been billed. Confirm the returned quantity and receiving location.",
    ],
    [
      "dn",
      "Receive returned goods",
      "If a Delivery Note issued stock, create a return against it. For a direct stock-updating invoice, use the corresponding invoice return process.",
    ],
    [
      "credit",
      "Correct the invoice",
      "If billed, create a Credit Note against the original invoice for the value being reversed. Match the stock option to whether the return already received the goods.",
    ],
    [
      "sl",
      "Verify both effects",
      "Check the warehouse balance and the customer credit separately. Confirm whether the credit will be allocated to an invoice or refunded.",
    ],
  ],
  "A customer returns 2 of 10 invoiced boxes. Receive 2 boxes once and credit the value of 2. Do not receive another 2 when posting the credit.",
  "Use the source transaction to keep the original reference and rate. Damaged goods may need a separate receiving warehouse.",
  "A[Original sale] --> B{Goods returned?}|B -->|Yes| C[Record return once]|B -->|No| D[Check invoice adjustment]|C --> D|D --> E{Already billed?}|E -->|Yes| F[Credit Note]|E -->|No| G[Check order balance]",
  ["sales", "collections", "stock"],
);
lesson(
  "collections",
  [
    [
      "si",
      "Find the unpaid invoice",
      "Open the submitted Sales Invoice. Check the customer, currency and outstanding amount.",
    ],
    [
      "pay",
      "For a new payment",
      "Create a Payment Entry with Receive. Confirm the bank or cash account and reference. Allocate only the amount being settled to this invoice.",
    ],
    [
      "reconcile",
      "For an existing payment",
      "If the receipt is already posted but unallocated, use Payment Reconciliation to match it to the invoice. Skip the new payment step.",
    ],
    [
      "bank",
      "Verify the result",
      "Check the outstanding amount again. Separately compare the bank statement with the voucher if you are reconciling the bank.",
    ],
  ],
  "If the outstanding invoice is ₹10,000 and the customer pays ₹6,000, allocate ₹6,000. The remaining balance is ₹4,000, assuming no other adjustments.",
  "Invoice reconciliation links a payment to an invoice. Bank reconciliation checks whether a bank transaction matches a voucher.",
  "A[Open invoice] --> B{Receipt already posted?}|B -->|No| C[Payment Entry · Receive]|B -->|Yes, unallocated| D[Payment Reconciliation]|C --> E[Check outstanding amount]|D --> E",
  ["sales", "books", "returns"],
);
lesson(
  "books",
  [
    [
      "chart",
      "Prepare the accounts",
      "Check the company, accounting period and chart of accounts. Verify receivable, payable, bank and cash account defaults.",
    ],
    [
      "si",
      "Record customer bills",
      "A submitted Sales Invoice records the amount due from the customer. Check the linked transaction and due date.",
    ],
    [
      "pi",
      "Record supplier bills",
      "Match the Purchase Invoice to the supplier bill, quantities and rates. Check for an existing receipt before updating stock.",
    ],
    [
      "pay",
      "Allocate payments",
      "Record money received from customers or paid to suppliers. Match each amount to the relevant invoice.",
    ],
    [
      "ledger",
      "Review the period",
      "Trace entries in General Ledger by account and date. Review unpaid balances and reconcile the bank statement against vouchers.",
    ],
  ],
  "A customer invoice for ₹5,000 with a ₹3,000 receipt leaves ₹2,000 outstanding, assuming no adjustments. The invoice and the cash movement take place at different times.",
  "For a particular accounting entry, check the posted ledger on your site. Taxes, inventory settings and your chart of accounts can change the result.",
  "A[Sales Invoice] --> B[Receivables]|C[Purchase Invoice] --> D[Payables]|B --> E[Receive funds]|D --> F[Pay supplier]|E --> G[Reconcile and review]|F --> G",
  ["collections", "sales", "buy"],
);
lesson(
  "approval",
  [
    [
      "flow",
      "Define the decision",
      "Choose one DocType and list your states, for example Draft, Pending Approval, Approved and Rejected. Decide which states map to draft or submitted status.",
    ],
    [
      "roles",
      "Assign responsibilities",
      "Choose which roles can edit each state and who can perform each action. Verify the underlying document permissions.",
    ],
    [
      "flow",
      "Connect the states",
      "Add transitions with an action, permitted role, next state and any condition. Include a way to return a rejected draft for correction.",
    ],
    [
      "flow",
      "Test before activation",
      "Use representative users and values on both sides of each threshold. Verify that forbidden actions are unavailable and that intended submissions work.",
    ],
  ],
  "A buyer prepares an order and sends it for review. A manager may approve it or send it back with a correction. Test both routes with separate users.",
  "The state names here are examples. Review existing workflows and document status rules on a test site before changing production.",
  "A[Draft] --> B[Pending approval]|B --> C{Reviewer decision}|C -->|Approve| D[Approved]|C -->|Return| E[Needs changes]|E --> A",
  ["access", "buy"],
);
lesson(
  "productionapp",
  [
    [
      "site",
      "Prepare a development site",
      "Create an isolated site in a working Bench. Keep production records and credentials out of your test data.",
    ],
    [
      "app",
      "Create and install the app",
      "Create a Frappe app in the bench and install it on the intended development site. Check the installed apps list.",
    ],
    [
      "doctype",
      "Define a DocType",
      "Choose a module and add fields, naming and role permissions. Create a test record and review access as a normal user.",
    ],
    [
      "controller",
      "Enforce rules on the server",
      "Put validations in a controller or an appropriate document event. Use a form script to improve data entry. Test imports and API calls as well.",
    ],
    [
      "migrate",
      "Release safely",
      "Track the app changes in version control. Back up, test the migration on staging and verify the migrated forms and permissions.",
    ],
  ],
  "For an equipment register, start with a Device DocType, a serial number and a link to its owner. Test who can read and change a device before adding automation.",
  "For a small change to a standard form, first consider Customize Form. Keep reusable server behavior in an app.",
  "A[Development site] --> B[Install app]|B --> C[DocType and permissions]|C --> D[Controller and form]|D --> E[Test and migrate]",
  ["customize", "access", "integration"],
);
lesson(
  "integration",
  [
    [
      "rest",
      "Define the operation",
      "Use a resource endpoint for document operations. Use a whitelisted method for a specific server action. Choose the smallest set of fields required.",
    ],
    [
      "roles",
      "Limit access",
      "Create a dedicated integration user with only the roles it needs. Keep credentials in a server-side secret store, outside client scripts and logs.",
    ],
    [
      "getlist",
      "Test one request",
      "Start with a small read. Verify filters and pagination, then test an account that should be denied access.",
    ],
    [
      "webhook",
      "Handle changes",
      "When ERPNext needs to notify another system, use a Webhook. Verify its signature at the receiver and guard against duplicate deliveries.",
    ],
  ],
  "A shipping service can receive a dispatch notification and retrieve the permitted delivery details. Use the document name to recognize a retried notification.",
  "Test against a development site first. This chat cannot call your ERPNext API or inspect your credentials.",
  "A[Integration service] --> B[Authenticate]|B --> C{Operation}|C -->|Record| D[REST resource]|C -->|Custom logic| E[Whitelisted method]|D --> F[Check result]|E --> F",
  ["access", "productionapp"],
);
lesson(
  "access",
  [
    [
      "roles",
      "Start with the action",
      "Identify the DocType and the action, such as reading or submitting an invoice. Check the roles assigned to the user.",
    ],
    [
      "roles",
      "Review Role Permission Manager",
      "Grant the required actions at the correct permission level. Check which other roles may grant more access.",
    ],
    [
      "perms",
      "Restrict linked data",
      "Use User Permissions for applicable linked values such as Company. Review which DocTypes the restriction applies to.",
    ],
    [
      "permhook",
      "Check all entry points",
      "Test the list and a direct document link as a representative user. For custom apps, verify both query conditions and document-level access.",
    ],
  ],
  "A salesperson may be able to read Sales Orders while only seeing those belonging to the allowed company. Test one allowed order and one outside that company.",
  "Filtering a dropdown controls what appears on a form. Sensitive data still needs server-side permission checks.",
  "A[User] --> B[Assigned roles]|B --> C{Action allowed?}|C -->|No| D[Deny]|C -->|Yes| E[Check record permissions]|E --> F[Test list and document]",
  ["approval", "productionapp"],
);
lesson(
  "crm",
  [
    [
      "lead",
      "Capture the enquiry",
      "Create a Lead for the prospect and record contact details, source and the next conversation. Check for duplicates.",
    ],
    [
      "opp",
      "Qualify the opportunity",
      "For a real deal, record the expected items or services, value and follow-up. Existing customers may already be known.",
    ],
    [
      "quote",
      "Make the offer",
      "Prepare a Quotation with items, prices, terms and a validity date. Record revisions when the scope changes.",
    ],
    [
      "so",
      "Confirm the sale",
      "When accepted, confirm the Customer record and create the Sales Order. Continue with delivery, invoicing and collection as applicable.",
    ],
  ],
  "A shop asks for 25 chairs. Qualify the delivery date and budget, send a quote, then confirm the accepted quantity in the order.",
  "An existing buyer may start directly with a quotation or order. Use the lead stages when you need to track a prospect.",
  "A[Lead] --> B[Opportunity]|B --> C[Quotation]|C --> D{Accepted?}|D -->|Yes| E[Sales Order]|D -->|Revise| C",
  ["sales", "service"],
);
lesson(
  "rollout",
  [
    [
      "company",
      "Define your company",
      "Check base currency, fiscal settings and accounts with the person responsible for your books. Use a test company to practise.",
    ],
    [
      "item",
      "Prepare master data",
      "Set up warehouses, units and items, then add customers and suppliers. Agree on naming conventions before a large import.",
    ],
    [
      "roles",
      "Set access",
      "Assign roles, approval responsibilities and company restrictions. Verify the permissions with normal accounts.",
    ],
    [
      "import",
      "Prepare the starting data",
      "Try a small import and check duplicates. Confirm opening stock and the financial opening balances at a single cutoff.",
    ],
    [
      "so",
      "Rehearse the business cycle",
      "On a test site receive an item, sell it and collect payment. Confirm quantities, outstanding balances and ledger entries before going live.",
    ],
  ],
  "Pilot one warehouse, one supplier, one customer and five common items. A small end-to-end test can reveal a wrong default before bulk import.",
  "Choose the modules you actually use. A service business can start with selling and accounting without setting up physical stock.",
  "A[Company defaults] --> B[Master records]|B --> C[Roles and rules]|C --> D[Opening data]|D --> E[Test a full transaction]",
  ["stock", "sales", "buy"],
);
lesson(
  "reports",
  [
    [
      "roles",
      "Define the question",
      "Choose the source DocType, intended users, columns and filters. Specify what one row represents.",
    ],
    [
      "queryreport",
      "For a single query",
      "Use a Query Report if a single SQL statement is enough. Bind filter values and account for record-level access rules.",
    ],
    [
      "scriptreport",
      "For extra logic",
      "Use a Script Report for calculations or branching. Implement execute in Python and return columns and rows.",
    ],
    [
      "getlist",
      "Test the output",
      "Compare a known record with the report. Test filters, empty results and a user with restricted access.",
    ],
  ],
  "A simple grouped total may fit a Query Report. A report that combines multiple calculations and conditional categories may be clearer in Python.",
  "Do not assume that raw SQL enforces the same record rules as a permission-aware API.",
  "A[Choose columns and access] --> B{One query enough?}|B -->|Yes| C[Query Report]|B -->|No| D[Script Report]|C --> E[Verify filters and access]|D --> E",
  ["access", "productionapp"],
);
lesson(
  "customize",
  [
    [
      "custom",
      "Choose the form",
      "Open Customize Form and select the target DocType. Place the new field and choose a type that matches its data.",
    ],
    [
      "meta",
      "Check metadata",
      "Save and reload. Confirm the actual fieldname and permission level. Site-specific fields can differ from standard v16 definitions.",
    ],
    [
      "form",
      "Add behavior",
      "Use a Client Script for form events and helpful defaults. Enforce essential checks on the server as well.",
    ],
    [
      "fixtures",
      "Move changes deliberately",
      "If a custom app owns the configuration, export filtered fixtures and test migration on a second development site.",
    ],
  ],
  "For a customer reference on a Sales Order, add a Data field. Use the fieldname saved by your site when writing a script.",
  "Changing a standard field can affect imports, reports and integrations. Test those paths before rolling out the change.",
  "A[Customize Form] --> B[Save and reload]|B --> C[Verify metadata]|C --> D[Add behavior if needed]|D --> E[Test roles and imports]",
  ["productionapp", "access"],
);
const standardMap = {
  sales: "quote so dn si return credit price rate pos",
  stock: "item movement sl count serial pick quality",
  buy: "mr rfq sq po pr pi pret debit landed",
  make: "work bom plan job sub",
  collections: "pay advance reconcile bank",
  books: "ledger dim journal",
  access: "roles perms permhook",
  approval: "flow",
  rollout: "import",
  productionapp:
    "doctype site app events extend controller jobs schedule migrate server backup patch",
  customize:
    "custom meta fixtures form button link childjs setform toggle child name print",
  integration:
    "rest rpc webhook realtime getdoc getlist value query newdoc exists setval append",
  reports: "queryreport scriptreport",
};
function parentKey(id) {
  return Object.keys(standardMap).find((k) =>
    standardMap[k].split(" ").includes(id),
  );
}
function flowScope(k, scope) {
  return scope === "All" || lessons[k]?.product === scope;
}
const flowRequests =
  /\b(mermaid|draw|graph|diagram|visualize|visualise|flowchart|flow chart|process map|diagrammatically|pictorial)\b/;
const flowFollow =
  /^(?:and |ok |then |now |please |can you |give me |show me |show |give |i want |with |an |the |a |explain |more |in |for |this |that |it |me |yes )*(?:flow|graph|chart|steps|flowchart|mermaid|diagram|mermaid diagram|diagram for this|details|detail|more|more details|full process|workflow|example|examples|sample|real example|an example|practical example|step by step|whole cycle|full cycle|end to end|how do i do this|explain properly|guide|process|visual|all steps)(?: please| for this| for it| in detail| with example)?$/;
function chooseLesson(s, previous, scope) {
  const prev = previous?.lessonKey,
    prior = prev || parentKey(previous?.docId);
  const erp = scope !== "Frappe",
    dev = scope !== "ERPNext";
  const general =
    /\b(manag\w*|understand|explain|overview|guide|cycle|lifecycle|process|workflow|flow|end to end|steps|beginner|start|take me through|mermaid|graph|basic\w*|learn|diagram|flowchart|complete|module|setup|set up|set-up|how does|introduction|teach|walk me|roadmap|how to use|how do i use|training)\b/.test(
      s,
    );
  const inventory =
    /\b(stock|stocks|inventory|warehous(?:e|es|ing)|godown|store management)\b/.test(
      s,
    );
  const sales =
    /\b(sales|selling|sell|sold|order to cash|quote to cash|salescycle|o2c)\b/.test(
      s,
    );
  const contextSales =
    sales ||
    ["sales", "partial", "service", "direct", "collections"].includes(prior);
  const contextStock =
    inventory ||
    ["stock", "counting", "transfer", "balance", "opening"].includes(prior);
  if (flowFollow.test(s) && prev) return prev;
  if (
    prior &&
    /\b(full cycle|whole process|complete process|end to end|whole flow)\b/.test(
      s,
    ) &&
    !inventory &&
    !sales
  )
    return prior;
  if (erp) {
    if (
      /\b(valuation|difference account|valuation rate|accounting details|accounting dimension|valuation method)\b/.test(
        s,
      )
    )
      return null;
    if (
      /\b(invoice|bill|billing)\b.*\b(services?|consulting|consultancy)\b|\b(service|consulting) (invoice|billing)\b/.test(
        s,
      ) &&
      !/\b(purchase|vendor|supplier|web|api)\b/.test(s)
    )
      return "service";
    if (
      /\b(ordered|order)\b.*\d+.*\b(deliver|ship|dispatch)\w* (?:only )?\d+|\b(ship|deliver|shipped|delivered) (?:only )?\d+ (?:units? |boxes |items? )?(out )?of \d+\b/.test(
        s,
      ) &&
      !/\b(purchase|supplier)\b/.test(s)
    )
      return "partial";
    if (
      /\b(counted|actual count)\b/.test(s) &&
      /\b(system|erpnext|books|recorded)\b/.test(s) &&
      /\d/.test(s)
    )
      return "counting";
    if (
      /\b(started|start|have|had|opening stock)\b.*\d+/.test(s) &&
      /\b(sold|issued|moved|consumed|transferred|received)\b.*\d+/.test(s) &&
      !/\b(invoice|money|paid|price|payment|tax|bill)\b/.test(s)
    )
      return "stock";
    if (
      contextSales &&
      /\b(paid|pays|received) (?:only )?\d+ (?:out )?of \d+/.test(s)
    )
      return "collections";
    if (
      /\b(customer|buyer|client|invoice)\b/.test(s) &&
      /\b(paid|pays|pay|payment)\b/.test(s) &&
      /\b(only|part|partial|half|instalments|installments|partly)\b/.test(s) &&
      !/\b(advance|supplier|purchase|vendor)\b/.test(s)
    )
      return "collections";
    if (
      /\bbuy (some |my |more )?(stock|inventory|items|goods|materials|products)\b/.test(
        s,
      )
    )
      return "buy";
    if (
      /\b(invoice|delivery note)\b/.test(s) &&
      /\b(double|twice|again|already|update stock)\b/.test(s) &&
      /\b(stock|issued|delivery note)\b/.test(s) &&
      !/\b(purchase|supplier|return)\b/.test(s)
    )
      return "direct";
    if (
      /\b(multiple warehouses|more than one warehouse|several warehouses)\b/.test(
        s,
      ) &&
      general &&
      !/\b(transfer|move|report|filter)\b/.test(s)
    )
      return "stock";
    if (
      /\b(ledger impact|accounting impact|debits? and credits?|accounting entries|journal entries|ledger entries)\b/.test(
        s,
      ) &&
      sales
    )
      return "books";
    if (
      /\b(lead to (cash|order|customer)|crm|customer relationship|sales pipeline|lead management|lead conversion|lead to sale)\b/.test(
        s,
      ) &&
      !/\b(fields?|doctype|script)\b/.test(s)
    )
      return "crm";
    if (
      (sales || contextSales) &&
      /\b(delivery|order|shipment|invoice|quotation)\b/.test(s) &&
      /\b(purpose|why|when|difference|what happens)\b/.test(s) &&
      !/\b(payment|return|tax|delete|cancel|edit|credit|stock|service|without|mandatory|pick|purchase|buy|supplier|ledger|discount|amend)\b/.test(
        s,
      ) &&
      !/\bwhich\b/.test(s) &&
      /\b(sales order|delivery note|sales invoice|quotation)\b.+\b(sales order|delivery note|sales invoice|quotation)\b/.test(
        s,
      )
    )
      return "sales";
    if (
      contextSales &&
      /\b(service|services|consulting|consultancy|no physical goods|non stock item)\b/.test(
        s,
      ) &&
      !/\b(web service|service provider)\b/.test(s)
    )
      return "service";
    if (
      /\b(skip|without|omit|need|mandatory|required|optional|necessary|avoid)\b.*\bdelivery note\b|\bdelivery note\b.*\b(mandatory|required|optional|necessary)\b|\b(direct (sales )?invoice|direct sale|without delivery|skip delivery|counter sale)\b/.test(
        s,
      ) &&
      !/\b(field|doctype)\b/.test(s)
    )
      return "direct";
    if (
      contextSales &&
      /\b(do i need (one|it)|is (it|that) (required|necessary|mandatory)|can i skip (it|that))\b/.test(
        s,
      ) &&
      previous?.docId === "dn"
    )
      return "direct";
    if (
      /\b(partial|split|multiple|part|staggered)\b.*\b(deliver\w*|ship\w*|dispatch\w*|fulfil\w*)\b|\b(deliver\w*|ship\w*|dispatch\w*)\b.*\b(partially|in parts|in stages|part of|only|out of)\b/.test(
        s,
      ) ||
      (contextSales &&
        /\b(only|partially|partial|half|of|out of)\b/.test(s) &&
        /\b(deliver\w*|ship\w*|dispatch\w*)\b/.test(s))
    )
      return "partial";
    if (
      /\b(sales? return(s)?|customer return(s)?|return(ed)? goods|customer refund|return process|return cycle)\b/.test(
        s,
      ) ||
      (contextSales &&
        /\b(return|refund|sent back|returns|returned)\b/.test(s) &&
        !/\b(supplier|purchase|vendor|python)\b/.test(s))
    )
      return "returns";
    if (
      /\b(payment cycle|receivables process|collections process|collect(ing)? (customer )?(payment|payments|money)|manage (my )?(payments|receivables))\b/.test(
        s,
      ) ||
      (prior &&
        ["sales", "partial", "direct", "collections", "service"].includes(
          prior,
        ) &&
        /\b(partial payment|part payment|already paid|paid only|payment already|pay in parts|half paid|partly paid|only paid|pays only)\b/.test(
          s,
        ))
    )
      return "collections";
    if (
      /\b(payment|payment entry|paid|pay|received)\b/.test(s) &&
      /\b(invoice|bill)\b/.test(s) &&
      /\d/.test(s) &&
      !/\b(purchase|vendor|supplier)\b/.test(s)
    )
      return "collections";
    if (
      /\b(opening (stock|inventory|quantity)|initial (stock|inventory)|existing (stock|inventory)|starting stock|stock opening|closing stock to opening)\b/.test(
        s,
      ) ||
      (contextStock &&
        /\b(starting balance|opening balance|first time|opening quantities)\b/.test(
          s,
        ))
    )
      return "opening";
    if (
      /\b(stock reconciliation|physical (stock|inventory|count)|stock (audit|count|difference|discrepancy|mismatch|adjustment)|cycle count)\b/.test(
        s,
      ) ||
      (contextStock &&
        /\b(mismatch|shortage|discrepancy|counted|difference|wrong|adjust|doesn t match|does not match|missing units|reconcile|negative stock)\b/.test(
          s,
        ))
    )
      return "counting";
    if (
      (inventory &&
        /\b(transfe\w*|shift\w*|mov(e|ing)(?:d)?|relocate)\b/.test(s) &&
        !/\b(transfer order|manufacture|production|payment)\b/.test(s)) ||
      (contextStock &&
        /\b(transfer|between warehouses|move it|from one to another)\b/.test(s))
    )
      return "transfer";
    if (
      inventory &&
      /\b(balance|available|availability|on hand|qty available|how much|how many|stock level|current quantity|check quantity)\b/.test(
        s,
      ) &&
      !/\b(stock ledger|general ledger)\b/.test(s)
    )
      return "balance";
    if (contextStock && /\b(actual count|physically|count shows)\b/.test(s))
      return "counting";
    if (
      (prior === "transfer" || prior === "counting") &&
      /^(how (can|do) i (check|verify) (it|that|this)|how to verify|check it)$/.test(
        s,
      )
    )
      return "balance";
    if (
      /\b(mrp|manufacturing|production cycle|production flow|production process|produce finished|from bom|make finished|manufacture)\b/.test(
        s,
      ) &&
      (general ||
        /\b(manufacture|how (do|can) i (make|produce)|from bom)\b/.test(s)) &&
      !/\b(subcontract\w*|job card|fields?)\b/.test(s)
    )
      return "make";
    if (
      /\b(purchasing|purchase|purchases|procurement|buying|buy|procure to pay|purchase to pay|p2p)\b/.test(
        s,
      ) &&
      (general ||
        /\b(procure to pay|purchase to pay|buy goods|p2p)\b/.test(s) ||
        /^(purchasing|buying|procurement|purchases)$/.test(s)) &&
      !/\b(purchase (invoice|receipt|return|order)|return|tax|cost|account|payable|stock entry)\b/.test(
        s,
      )
    )
      return "buy";
    if (
      /\b(sales cycle|sales process|sales workflow|selling cycle|sell cycle|sales flow|selling process|selling flow|selling workflow|sales lifecycle|order to cash|quote to cash|salescycle|o2c|sell goods|sell (a |an )?(product|item|stock)|sales and distribution)\b/.test(
        s,
      ) &&
      !/\b(ledger|accounts?|return|impact)\b/.test(s)
    )
      return "sales";
    if (
      sales &&
      (/\b(manage|start|how to sell|how do i sell|sell my|sales module|selling module|make a sale|sell products|learn|end to end)\b/.test(
        s,
      ) ||
        general ||
        /^(?:show me |what is )?(?:selling|sales|sell)(?: in erpnext)?$/.test(
          s,
        )) &&
      !/\b(invoice|note|sales order|report|return|tax|analytics|billing|payment|quote|ledger|stage|price|charges|requires)\b/.test(
        s,
      )
    )
      return "sales";
    if (
      /\b(sales order|quotation)\b.*\b(to|through|till|until)\b.*\b(payment|collection|cash)\b/.test(
        s,
      )
    )
      return "sales";
    if (
      inventory &&
      !/\b(stock ledger|stock entry|purchase|transfer|delivery note|sales invoice|return|invoice|batches|serial|batch|reservation|reserve|reorder|valuation|reports?|balance sheet|forecast|ageing|aging|material (issue|receipt)|price|cost|ledger|valuation|safety stock|tracking number|update stock|manufacturing|received|receive|reconciliation|job card|replenish)\b/.test(
        s,
      ) &&
      (general ||
        /\b(control|maintain|handle|track|store|keep|operations|monitor|use|inward|outward|organize|stock in and out)\b/.test(
          s,
        ) ||
        /^(?:what is |show me |tell me about )?(?:inventory|stock|stock management|warehouse|stocks)(?: in erpnext)?$/.test(
          s,
        ))
    )
      return "stock";
    if (
      /\b(bookkeeping|accounting|accounts|accountancy)\b/.test(s) &&
      general &&
      !/\b(chart of accounts|accounting dimension|tax|accounts (receivable|payable)|payment entry)\b/.test(
        s,
      )
    )
      return "books";
    if (
      /\b(approval|approvals|approv\w* workflow|workflow)\b/.test(s) &&
      /\b(approv\w*|set up|setup|creat\w*|multiple levels|rejection|define)\b/.test(
        s,
      ) &&
      !/\b(sales cycle|purchase cycle)\b/.test(s)
    )
      return "approval";
    if (
      /\b(implement\w* erpnext|erpnext implementation|how (to|do i|can i) (start|use|set up|setup|learn) erpnext|new to erpnext|erpnext setup|set up (my )?company)\b/.test(
        s,
      )
    )
      return "rollout";
  }
  if (dev) {
    if (
      /\b(secret|secrets|credentials?|auth|authentication|token|api key|headers?)\b/.test(
        s,
      )
    )
      return null;
    if (
      /\b(roles? and permissions?|permission model|access control|manage (user )?(access|permissions)|role management|setup permissions|restrict users|user permission setup)\b/.test(
        s,
      )
    )
      return "access";
    if (
      /\b(integrating|integration|integrate|connect\w* (erpnext|frappe) (with|to)|external (app|system)|rest api)\b/.test(
        s,
      ) &&
      !/\b(webhook|endpoint|python|request body|url|rate limit)\b/.test(s)
    )
      return "integration";
    if (
      /\b(customize|customise|customization|customisation)\b/.test(s) &&
      /\b(form|doctype|erpnext|standard|sales invoice|field)\b/.test(s) &&
      !/\b(add (a )?(new )?custom field|script|button|hide)\b/.test(s)
    )
      return "customize";
    if (
      /\b(query report|script report)\b.*\b(vs|or|and|versus|difference|compare)\b/.test(
        s,
      ) ||
      /\b(custom report|report types|report development|build a report|create a report)\b/.test(
        s,
      )
    )
      return "reports";
    if (
      /\b(frappe development|frappe app|custom app|build an app|develop an app|new application|developer roadmap|learn frappe)\b/.test(
        s,
      ) &&
      !/\b(install|hook|event|python|override|extend|migrate|existing|uninstall)\b/.test(
        s,
      )
    )
      return "productionapp";
  }
  // Handle bare workflow names and short forms with aliases from the catalog.
  const topic = s
    .replace(
      /^(?:(?:hi|please|can you|tell me about|what is|show me|explain|draw|give me|diagram of|flowchart for|help with|the|a|an|erpnext|v16) )+/,
      "",
    )
    .replace(
      / (?:in erpnext(?: v16)?|in frappe|flowchart|diagram|steps|with an example|in detail)$/,
      "",
    );
  for (const l of Object.values(lessons)) {
    if (
      flowScope(l.key, scope) &&
      [l.title, ...l.tags].some((a) => normalized(a) === topic)
    )
      return l.key;
  }
  return null;
}

function planTurn(question, previous, scope = "All", force) {
  const s = normalized(question),
    prevKey = previous?.lessonKey;
  const raw = () => basicPlan(question, previous, scope, force);
  const graph = flowRequests.test(s);
  const fieldIntent =
    /\b(fieldnames?|fields|schema|columns?|field type|type of|mandatory fields|fields list|database column)\b/.test(
      s,
    ) || /\b[a-z]\w*_\w+\b/i.test(question);
  const privateRequest =
    /\b(sinv|sord|sal ord|acc sinv|mat ste|pinv|pur ord) [0-9]/.test(s) ||
    (/\b(my|our|actual|current|today|right now|live|yesterday|this month)\b/.test(
      s,
    ) &&
      /\b(balance|how many|how much|how much is|what is|show me|tell me|what s|list|fetch|give me|check|display)\b/.test(
        s,
      ) &&
      /\b(stock|inventory|invoice[s]?|order[s]?|revenue|transactions|customers|qty|outstanding|profit|payments?)\b/.test(
        s,
      ) &&
      !/\b(how (do|can|should|to)|where|process|workflow|cycle|manage|example|setup|step by step)\b/.test(
        s,
      ));
  if (!force && privateRequest) {
    if (scope !== "Frappe" && /\b(stock|inventory)\b/.test(s))
      return {
        mode: "Reference · no live data",
        text: "I can’t inspect your warehouse. In ERPNext, open Quick Stock Balance, choose the item and warehouse, then set the date. Use Stock Ledger to see which receipts or issues changed the balance.",
        source: guide("quick").id,
        options: ["sl", "count"],
      };
    return {
      mode: "Reference · no live data",
      text: "I can’t access your company’s records. I can explain where to look if you name the document or report.",
    };
  }
  if (
    !force &&
    previous?.lessonKey &&
    flowScope(previous.lessonKey, scope) &&
    /^(?:why|why is (?:this|that) important|what should i (?:watch|look) out for|any tips|common mistakes|what can go wrong|what to avoid)$/.test(
      s,
    )
  ) {
    const l = lessons[previous.lessonKey];
    return {
      text: l.tip,
      mode: "Workflow note · reference",
      source: l.source[0],
      related: [l.key, ...l.next.slice(0, 2)],
    };
  }
  if (
    !force &&
    /^(?:hello|hi|hey|help|how are you|what can you do|who are you|hello minimind|good morning)$/.test(
      s,
    )
  )
    return {
      text: "Hi! I can walk you through an ERPNext process, draw its flowchart or look up a Frappe API. What would you like to do?",
      mode: "Welcome",
      greeting: true,
    };
  let key =
    typeof force === "string" && force.startsWith("workflow/")
      ? force.slice(9)
      : null;
  const lookup =
    /\b(code|script|button|client script|sql|javascript|python|hooks?|validation|frm|method)\b/.test(
      s.replace(/\bscript report\b/g, "report"),
    );
  if (!key && !force && !fieldIntent && !lookup) {
    if (
      previous?.options?.includes("pi") &&
      previous.options.includes("si") &&
      /^(sales|selling|customer|purchase|buying|supplier|vendor)( invoice)?$/.test(
        s,
      )
    )
      return raw();
    key = chooseLesson(s, previous, scope);
  }
  const stepMatch = s.match(
    /^(?:(?:please|tell me about|more on|explain|go to|show me|what is|expand|how do i do) )*step (?:number )?(\d+)(?: in detail| please)?$/,
  );
  const stepKey = prevKey || previous?.origin;
  if (
    !force &&
    !key &&
    stepKey &&
    flowScope(stepKey, scope) &&
    (stepMatch ||
      /^(?:next|next step|previous step|what s next|continue)$/.test(s))
  ) {
    const l = lessons[stepKey];
    const i = stepMatch
      ? Number(stepMatch[1]) - 1
      : (previous?.stepIndex ?? -1) + (s === "previous step" ? -1 : 1);
    const row = l.steps[i];
    if (!row)
      return {
        text:
          "There are " +
          l.steps.length +
          " steps in this workflow. Ask for a step from 1 to " +
          l.steps.length +
          " or reopen the full workflow.",
        mode: "Reference",
        origin: stepKey,
        stepIndex: previous?.stepIndex,
      };
    const [id, name, body] = row,
      doc = guide(id);
    const stepInfo = {
      origin: stepKey,
      stepIndex: i,
      stepName: "Step " + (i + 1) + " of " + l.steps.length + " · " + name,
      stepBody: body,
    };
    if (doc.kind === "Guide")
      return {
        ...basicPlan("Explain " + doc.title, null, scope, doc.id),
        steps: true,
        ...stepInfo,
      };
    return {
      text: body,
      mode: "Workflow step · reference",
      source: doc.id,
      ...stepInfo,
    };
  }
  if (
    !key &&
    !force &&
    prevKey &&
    /^(?:show |draw |give me |explain |can you |please |the |a |it |this |as |with |me )*(?:flow ?chart|mermaid|diagram|graph|example|process|steps|more details|more|more detail|full details|details|explain it|what next|how does it work)(?: please| for this| with an example)?$/.test(
      s,
    )
  )
    key = prevKey;
  if (
    !key &&
    !force &&
    prevKey &&
    graph &&
    !fieldIntent &&
    !lookup &&
    !/\b(stock|sales|sell|purchase|buy|order|payment|manufacturing|frappe|invoice|workflow|api)\b/.test(
      s,
    )
  )
    key = prevKey;
  if (
    !key &&
    !force &&
    prevKey &&
    ["sales", "direct", "partial", "service"].includes(prevKey) &&
    /\b(what if|how about|what about|and if|suppose|can i|i have|i sell)\b/.test(
      s,
    )
  ) {
    if (/\b(service|services|consulting)\b/.test(s)) key = "service";
    if (/\b(without|skip|no)\b.*\b(delivery|delivery note)\b/.test(s))
      key = "direct";
    if (/\b(paid|pay|pays|payment)\b/.test(s)) key = "collections";
  }
  if (key && lessons[key] && flowScope(key, scope)) {
    const l = lessons[key];
    const compactAnswer =
      /\b(brief|briefly|one line|short answer|in short|summari[sz]e)\b/.test(s);
    const focus =
      prevKey === key && /\b(example|numbers|sample)\b/.test(s)
        ? "example"
        : graph
          ? "diagram"
          : "all";
    return {
      docId: l.source[0],
      lessonKey: key,
      title: l.title,
      context: l.context,
      mode: "MiniMind · workflow",
      focus,
      compactAnswer,
      noDiagram:
        /\b(no|without|skip) (the )?(chart|graph|diagram|mermaid|flowchart)\b/.test(
          s,
        ),
      scenario: scenarioFor(key, question, previous),
      options: [],
    };
  }
  if (force && String(force).startsWith("workflow/"))
    return {
      text: "Set the collection to Both products to open this workflow.",
      mode: "Reference",
    };
  if (
    !force &&
    previous &&
    graph &&
    getDoc(previous.docId)?.kind === "Guide" &&
    /^(?:(?:and|show|draw|me|it|this|give|as|a|the|add|please|flow|can|you|with|in|mermaid|chart|graph|diagram|flowchart|for|that) *)+$/.test(
      s,
    )
  ) {
    return {
      ...basicPlan(question, null, scope, previous.docId),
      steps: true,
      diagramRequested: true,
    };
  }
  const plan = raw();
  const d = getDoc(plan.docId || plan.source);
  if (d?.kind === "Manual" && plan.text?.includes("full text")) {
    const candidates = Object.values(lessons).filter(
      (l) =>
        flowScope(l.key, scope) && l.refs.some((id) => guide(id)?.id === d.id),
    );
    const matched = candidates.flatMap((l) =>
      l.steps.filter((row) => guide(row[0]).id === d.id).map((row) => [l, row]),
    );
    if (matched.length) {
      const [l, row] = matched[0];
      plan.text = row[2];
      plan.mode = "Workflow step · reference";
      plan.origin = l.key;
      plan.stepIndex = l.steps.indexOf(row);
    } else {
      plan.text =
        "The local index has a link to “" +
        d.title +
        "” only. Open the manual for the full procedure.";
    }
    plan.related = candidates.map((l) => l.key).slice(0, 3);
    if (!plan.related.length)
      plan.related = Object.values(lessons)
        .filter(
          (l) =>
            flowScope(l.key, scope) &&
            normalized(d.title)
              .split(" ")
              .some((w) => w.length >= 4 && hasTerm(normalized(l.title), w)),
        )
        .map((l) => l.key)
        .slice(0, 2);
  }
  if (d?.kind === "Guide" && !plan.field) {
    plan.diagramRequested = graph;
    plan.steps =
      plan.steps ||
      /\b(explain|elaborate|walk me|why|guide|properly|in detail|process|step by step|how does)\b/.test(
        s,
      );
    if (plan.text && previous && graph) plan.diagramRequested = true;
  }
  return plan;
}

function scenarioFor(key, question, previous) {
  if (
    /[%]|\b(?:percent|dozen|lakh|crore|million|thousand|discount|including tax)\b/i.test(
      question,
    ) ||
    /\d\s*[kKmM]\b/.test(question)
  )
    return null;
  const q = question
    .toLowerCase()
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/₹|\$|£/g, " ")
    .replace(/\b(inr|rs\.?|rupees|usd)\b/g, " ")
    .replace(/\s+/g, " ");
  const value = (re) => {
    const m = q.match(re);
    if (!m) return null;
    const n = Number(m[1]);
    return Number.isFinite(n) && n >= 0 && n <= 100000000 ? n : null;
  };
  const fmt = (n) =>
    Number(n.toFixed(2)).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const money =
    question.includes("₹") || /\binr\b|rupees|\brs\b/i.test(question)
      ? "₹"
      : question.includes("$")
        ? "$"
        : question.includes("£")
          ? "£"
          : "";
  const amount = (n) => money + fmt(n);
  const field = (name) =>
    value(
      new RegExp(
        "\\b(?:" +
          name +
          ")\\b(?: (?:is|was|of|with|only|for|me|another|around|now|to|at|just|the|quantity|qty|amount|shows|have|had|has|received|ordered|balance|stock|total|units|about|currently|:|=))* *[=:]? *(\\d{1,8}(?:\\.\\d{1,2})?)(?![\\d.%])",
      ),
    );
  const quantity = (name) =>
    value(
      new RegExp(
        "(\\d{1,7}(?:\\.\\d{1,2})?) (?:units? |items? |pieces? |pcs |boxes |nos )?(?:" +
          name +
          ")\\b",
      ),
    );
  const n =
    field("order|ordered|customer orders|sales order") ??
    quantity("ordered") ??
    value(
      /\b(?:ship|deliver|delivered|shipped) (?:only )?\d+(?:\.\d+)? (?:units? |boxes |items? )?(?:out )?of (\d+(?:\.\d+)?)/,
    );
  const shipped =
    field("shipped|delivered|deliver|ship|dispatch|dispatched") ??
    quantity("delivered|shipped");
  if (["sales", "partial"].includes(key) && n > 0 && shipped !== null) {
    if (shipped > n)
      return (
        "The shipment exceeds the stated order by " +
        fmt(shipped - n) +
        ". Check the order, previous deliveries and any over-delivery limits before submitting."
      );
    const rate =
      field("rate|price|rate per unit") ??
      value(/(?:at|@) *(\d+(?:\.\d{1,2})?)\s*(?:each|per|\/)/);
    return (
      "For your figures, " +
      fmt(n) +
      " ordered less " +
      fmt(shipped) +
      " delivered leaves " +
      fmt(n - shipped) +
      " to ship. " +
      (rate
        ? "The shipped quantity at " +
          amount(rate) +
          " each gives " +
          amount(shipped * rate) +
          " before taxes and discounts."
        : "Bill only the delivered quantity if you invoice per shipment.")
    );
  }
  const due =
    field(
      "invoice|invoice total|invoice value|total due|billed|outstanding|bill",
    ) ??
    quantity("invoice") ??
    value(
      /\b(?:paid|received|pays) (?:only )?\d+(?:\.\d+)? (?:out )?of (\d+(?:\.\d+)?)/,
    );
  const paid = field("paid|pays|received|payment") ?? quantity("paid|received");
  if (
    ["sales", "collections", "direct", "service"].includes(key) &&
    due > 0 &&
    paid !== null
  ) {
    return (
      "For your figures, assuming no other adjustments, " +
      amount(due) +
      " billed less " +
      amount(paid) +
      " received " +
      (paid > due
        ? "leaves an excess of " +
          amount(paid - due) +
          ". Check the unallocated amount before applying it elsewhere."
        : "leaves " +
          amount(due - paid) +
          " outstanding. Check the invoice after allocation.")
    );
  }
  const actual =
    field(
      "counted|physically|physical count|actual count|actual|found|count",
    ) ?? quantity("counted|physically");
  const system =
    field(
      "system|erpnext|books|recorded|shows|stock ledger|system quantity|expected",
    ) ?? quantity("in the system|recorded");
  if (key === "counting" && actual !== null && system !== null) {
    return (
      "For your figures, " +
      fmt(system) +
      " recorded and " +
      fmt(actual) +
      " counted means " +
      (actual === system
        ? "the quantities match."
        : "a " +
          (actual < system ? "shortage" : "surplus") +
          " of " +
          fmt(Math.abs(actual - system)) +
          ". Investigate first. If you reconcile the count, enter " +
          fmt(actual) +
          " as the actual quantity.")
    );
  }
  if (["stock", "transfer", "balance"].includes(key)) {
    const start = field(
      "opening stock|opening|start|started|on hand|have|had|initial|source|starting stock",
    );
    const receive = field("received|purchased|bought|receive"),
      issue = field("sold|sell|issued|consumed"),
      move = field("transfer|transferred|moved|move");
    if (start !== null && [receive, issue, move].some((v) => v !== null)) {
      const total = start + (receive || 0) - (issue || 0);
      if (total < 0 || move > start + (receive || 0))
        return "These movements may exceed the stated available quantity. Check the starting warehouse, timing and any missing receipt before posting.";
      return (
        "For the quantities you entered, " +
        fmt(start) +
        (receive !== null ? " + " + fmt(receive) + " received" : "") +
        (issue !== null ? " − " + fmt(issue) + " issued" : "") +
        " = " +
        fmt(total) +
        " units across the locations, assuming no other opening balances or changes." +
        (move !== null
          ? " The transfer of " + fmt(move) + " changes the location only."
          : "")
      );
    }
  }
  if (
    previous?.lessonKey === key &&
    previous.scenario &&
    flowFollow.test(normalized(question))
  )
    return previous.scenario;
  return null;
}
const graphPaths = {
  quote: "Customer or lead > Offer and validity > Acceptance > Sales Order",
  so: "Confirm items > Submit Sales Order > Deliver > Invoice > Payment",
  dn: "Open order > Check shipment > Submit Delivery Note > Check stock > Invoice",
  si: "Confirm delivery > Check stock option > Submit invoice > Allocate payment",
  pay: "Open invoice > Select Receive or Pay > Allocate > Check outstanding",
  reconcile: "Select party > Find open entries > Allocate > Verify balances",
  bank: "Bank statement > Match vouchers > Investigate differences > Recheck balance",
  po: "Select supplier > Review order > Receive goods > Match bill",
  pr: "Order > Check received units > Assign warehouses > Submit receipt",
  pi: "Receipt > Match supplier bill > Check stock posting > Invoice > Pay",
  bom: "Output item > Components > Operations > Verify cost > Active BOM",
  work: "BOM > Work Order > Transfer materials > Record output",
  movement:
    "Source warehouse > Material Transfer > Target warehouse > Verify ledger",
  count: "Count > Investigate > Verify difference > Reconcile > Check stock",
  sl: "Item and period > Ledger movements > Source voucher > Check balance",
  item: "Item group > Stock unit > Tracking settings > Defaults > Test",
  link: "Form setup > Register Link filter > Fetch choices > Server permission check",
  button: "Form refresh > Check document state > Add button > Handle click",
  events: "Document action > Hook lookup > Handler > Validate outcome",
  extend: "Register mixin > Extend method > Call super > Test behavior",
  getlist: "Filters and fields > Permission check > Matching rows",
  getdoc:
    "DocType and name > Load record > Check permission > Return permitted data",
  jobs: "Request > Commit > Queue job > Worker > Check result",
  rpc: "Form event > Whitelisted call > Verify access > Return result",
  controller: "Validate > Save > Before submit > On submit",
  app: "Development bench > Create app > Install on site > Check apps",
  form: "Form event > Client handler > Server validation > Save",
  rest: "Authenticate > Select endpoint > Validate inputs > Handle response",
  queryreport: "Filters > Bound query > Verify access > Report",
  scriptreport:
    "Define filters > Python execute > Columns and rows > Check totals",
  pick: "Find items > Confirm location > Pick quantities > Delivery Note",
  quality: "Reference > Collect sample > Readings > Acceptance",
  sub: "Order work > Supply materials > Subcontracting Receipt",
  advance: "Record advance > Invoice > Apply credit > Check balance",
  flow: "Draft > Review > Decision > Approved or returned",
};
function diagramFor(t) {
  if (t.lessonKey) return lessons[t.lessonKey].diagram;
  const d = getDoc(t.docId);
  if (!d || d.kind !== "Guide") return "";
  const path = graphPaths[d.id];
  if (path)
    return path
      .split(" > ")
      .map((x, i) => "N" + i + "[" + x + "]")
      .join(" --> ");
  return "";
}
function mermaidText(t) {
  const spec = diagramFor(t);
  if (!spec) return "";
  // The authored |text| fragments label edges. A separator precedes a node id.
  const edges = spec.split(/\|(?=[A-Z](?:\[|\{| -->| -\.))/);
  return "flowchart TD\n" + edges.map((e) => "  " + e).join("\n");
}

// Check deterministic outputs against reviewed wording before displaying.
const summaryChecks = {
  sales: 2585598836,
  stock: 165432437,
  buy: 974178669,
  make: 4249675359,
  service: 3796543558,
  direct: 1727074934,
  partial: 537401501,
  transfer: 782209399,
  counting: 2476595960,
  opening: 1472019996,
  balance: 2092152125,
  returns: 3580007647,
  collections: 1747606695,
  books: 3572486071,
  approval: 3345043982,
  productionapp: 3233508586,
  integration: 269952668,
  access: 2580713058,
  crm: 3373611145,
  rollout: 3232742081,
  reports: 2779643576,
  customize: 3938922033,
};
function verifiedSummary(key, text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++)
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0 === summaryChecks[key];
}
