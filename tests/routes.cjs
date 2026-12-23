const fs = require("node:fs"),
  vm = require("node:vm"),
  assert = require("node:assert/strict");
const ctx = vm.createContext({ console });
const js = (f) => fs.readFileSync("dist/" + f + ".js", "utf8");
vm.runInContext(
  js("retrieve") +
    "\n" +
    js("dialogue") +
    "\n" +
    js("workflows") +
    "\n" +
    js("cases") +
    [
      "versions",
      "schema-erpnext",
      "schema-frappe",
      "python-api",
      "notes",
      "knowledge",
    ]
      .map((f) => "\n" + js(f))
      .join("") +
    "\nthis.fn={planTurn:v16.route,basicPlan,lessons,getDoc,mermaidText}",
  ctx,
);
const { planTurn, basicPlan, lessons, getDoc, mermaidText } = ctx.fn;
const targets = {
  stock: [
    "How I manage my stock",
    "How do I track inventory in ERPNext?",
    "How can I handle stock in my shop?",
    "Please explain inventory management with flow chart",
    "Walk me through warehouse operations",
  ],
  sales: [
    "Show me selling cycle",
    "Explain how sales work from start to finish",
    "How can I sell goods in ERPNext v16?",
    "What is the order-to-cash process?",
    "Make a Mermaid chart for selling",
  ],
  buy: [
    "I need the buying cycle please",
    "Take me through procurement",
    "How do I buy stock from a supplier?",
  ],
  make: ["Walk me through manufacturing", "How do I manufacture products?"],
  service: [
    "How do I sell consulting services?",
    "How do I invoice a service?",
  ],
  direct: [
    "Can we bill without a Delivery Note?",
    "Is a Delivery Note mandatory?",
  ],
  partial: [
    "How do I ship in parts?",
    "Customer ordered 10, I delivered 6. What now?",
  ],
  transfer: [
    "How to move stock between warehouses?",
    "Shift inventory to another location",
  ],
  counting: [
    "System stock differs from my physical count",
    "I counted 38 units, the system shows 43",
  ],
  opening: [
    "Bring my existing stock into ERPNext",
    "Enter the initial inventory",
  ],
  balance: [
    "Where can I check my current stock level?",
    "How do I see the stock available to sell?",
  ],
  returns: [
    "The customer returned goods. How do I process this?",
    "What is the sales return process?",
  ],
  collections: [
    "Customer pays only part of an invoice",
    "How do I collect money from customers?",
  ],
  books: [
    "Please explain the accounting workflow",
    "Teach me the fundamentals of bookkeeping",
  ],
  approval: [
    "How to set up approval workflow?",
    "How do I create two levels of approval?",
  ],
  productionapp: [
    "Help me develop my first Frappe app",
    "How do I get started with Frappe development?",
  ],
  integration: [
    "How do I integrate ERPNext with an external system?",
    "Explain the REST API process",
  ],
  access: [
    "How do I manage permissions?",
    "How do roles and permissions work?",
  ],
  crm: ["How do I go from lead to customer?", "Show me the CRM workflow"],
  rollout: [
    "I am new to ERPNext. Where do I start?",
    "What are the ERPNext implementation steps?",
  ],
  reports: [
    "Compare Query Report and Script Report",
    "I want to build a custom report",
  ],
  customize: [
    "How do I customize a form?",
    "Walk me through ERPNext customization",
  ],
};
let failures = 0,
  passed = 0;
function check(q, key, prev = null) {
  const p = planTurn(q, prev, "All");
  if (p.lessonKey !== key) {
    console.log(
      "MISS",
      key,
      q,
      "->",
      p.lessonKey || p.docId || p.source || p.mode,
    );
    failures++;
  } else passed++;
  return p;
}
for (const [key, questions] of Object.entries(targets))
  for (const q of questions) check(q, key);
let prior = check("How I manage my stock", "stock", planTurn("Hello"));
prior = check("Show me selling cycle", "sales", prior);
check("What if we only sell services?", "service", prior);
check("Can I skip delivery?", "direct", prior);
check("Can I deliver only half now?", "partial", prior);
check("What if they only paid half?", "collections", prior);
check("Draw a mermaid diagram for this", "sales", prior);
check("Can you give an example?", "sales", prior);
check("How do I receive a return?", "returns", prior);

assert.match(planTurn("I delivered 7 out of 25", prior).scenario, /18 to ship/);
assert.match(
  planTurn("They paid 550 of 900", prior).scenario,
  /350 outstanding/,
);
assert.match(
  planTurn("I started with 125 units, received 20, moved 40 and sold 14")
    .scenario,
  /131 units/,
);
assert.equal(planTurn("What if I only delivered 40%?", prior).scenario, null);
assert.equal(planTurn("Explain step 3", prior).docId, "dn");
assert.equal(
  planTurn("Next step", planTurn("Explain step 3", prior)).docId,
  "si",
);
assert.equal(planTurn("What can go wrong?", prior).text, lessons.sales.tip);
assert(!planTurn("Show me selling cycle", null, "Frappe").lessonKey);
assert(!planTurn("Learn Frappe development", null, "ERPNext").lessonKey);
assert(!planTurn("How much stock do we have today?").lessonKey);
assert(
  !planTurn("What is the field type of due_date on Sales Invoice?").lessonKey,
);
assert(!planTurn("Explain the Stock Ledger report").lessonKey);
assert(!planTurn("Explain the Sales Order fields").lessonKey);
assert(!planTurn("What does frm.set_query do?").lessonKey);
console.log("Workflow challenge", passed, "/", passed + failures);
if (failures) process.exitCode = 1;
if (process.argv[2]) {
  let changed = 0,
    count = 0;
  for (const file of ["cases.json", "challenge.json"])
    for (const row of JSON.parse(
      fs.readFileSync(process.argv[2] + "/" + file),
    )) {
      const prev = basicPlan(row.question, null, "All");
      const p = planTurn(row.question, null, "All");
      if (prev.docId !== p.docId || prev.source !== p.source || p.lessonKey) {
        changed++;
        console.log(
          prev.docId || prev.source,
          "->",
          p.lessonKey || p.docId || p.mode,
          row.question,
        );
      }
      count++;
    }
  console.log(changed, "previous routes changed out of", count);
}
