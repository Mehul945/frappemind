const assert = require("node:assert/strict");
const v = require("../reference/query.cjs");
const fs = require("node:fs");
assert.equal(v.fieldCount, 10350);
assert.equal(v.tableCount, 868);
assert.equal(v.notes.length, 26);
assert.equal(v.methods.length, 437);
for (const r of [...v.notes, ...v.methods]) {
  assert.match(
    r.url,
    /^https:\/\/github\.com\/frappe\/(erpnext|frappe)\/blob\/[0-9a-f]{40}\//,
  );
  if (r.chart) assert(v.route(r.title, null, "All", r.id).docId);
  if (r.manual)
    assert.match(r.manualURL, /^https:\/\/docs\.frappe\.io\/erpnext\//);
  if (process.argv[2]) {
    const [path, line] = r.url.split(/\/blob\/[0-9a-f]{40}\//)[1].split("#L");
    const file = fs.readFileSync(process.argv[2] + "/" + path, "utf8");
    if (line) assert(file.split("\n")[Number(line) - 1] !== undefined, r.url);
  }
}
assert.equal(v.search("Sales Order status")[0].field[0], "status");
assert.equal(v.search("frappe.db.exists")[0].title, "frappe.db.exists");
assert.equal(
  v.search("Sales Invoice Item item_code")[0].title,
  "Sales Invoice Item · item_code",
);
assert(v.search("stock", "Frappe").every((d) => d.product === "Frappe"));
assert(v.search("job", "ERPNext").every((d) => d.product === "ERPNext"));
assert.match(
  v.route("What options are allowed for Payment Entry payment_type?").text,
  /Receive/,
);
assert.equal(
  v.route("What is the field type of employee on Driver?").field[3],
  "Employee",
);
assert.equal(v.route("How do I schedule a job every month?").ref, undefined);
assert.equal(
  v.route("frappe.db.fake_nonexistent_method").mode,
  "v16 · no exact match",
);
assert.equal(
  v.route("How do I set a savepoint?", null, "ERPNext").ref,
  undefined,
);
assert.equal(
  v.route("How do I transfer goods in transit?", null, "Frappe").ref,
  undefined,
);
assert.equal(v.lookup("Show me my stock balance today"), null);
assert.equal(
  v.route("Show me my stock in transit today").mode,
  "Reference · no live data",
);
assert.equal(
  v.route("Explain goods in transit without a diagram").diagramRequested,
  false,
);
assert.match(v.lookup("How I manage my stock").evidence, /warehouse/i);
for (const item of require("../benchmark/results.json")) {
  const r = v.lookup(item.question);
  assert.equal(r?.url, item.grounded.source, item.question);
}
console.log(
  "Index, source links, scope, field ownership, privacy and retrieval checks passed",
);
