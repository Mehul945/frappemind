const assert = require("node:assert/strict"),
  { spawnSync } = require("node:child_process");
const {
  smart: { route },
  getDoc,
} = require("../reference/smart.cjs");
const rows = [
  ["Create api to list active customers", "Customer", "disabled", 0],
  [
    "Write a GET endpoint that returns disabled suppliers",
    "Supplier",
    "disabled",
    1,
  ],
  ["Give me a REST API to list enabled users", "User", "enabled", 1],
  ["Get inactive users via API", "User", "enabled", 0],
  ["Create an endpoint to return active items", "Item", "disabled", 0],
  [
    "List overdue sales invoices with REST",
    "Sales Invoice",
    "status",
    "Overdue",
  ],
  ["Build a REST endpoint for open tasks", "Task", "status", "Open"],
  [
    "I need an API to list submitted purchase orders",
    "Purchase Order",
    "docstatus",
    1,
  ],
  ["Fetch disabled warehouses with a REST call", "Warehouse", "disabled", 1],
  ["Use REST to list draft quotations", "Quotation", "docstatus", 0],
];
const samples = [];
for (const [q, name, key, value] of rows) {
  const t = route(q, null);
  assert(t.api, q + " " + t.text);
  assert.equal(getDoc(t.api.tableId).title, name);
  const u = new URL(t.api.url, "https://example.test");
  assert.equal(decodeURIComponent(u.pathname), "/api/resource/" + name);
  assert.deepEqual(JSON.parse(u.searchParams.get("filters")), [
    [key, "=", value],
  ]);
  assert(!/ignore_permissions|get_all|allow_guest/.test(t.code));
  samples.push({
    name,
    key,
    value,
    code: t.code,
    fn: t.api.method.split(".").at(-1),
    fields: JSON.parse(u.searchParams.get("fields")),
  });
}
for (const q of [
  "API to list active sales orders",
  "List active customers who purchased last month via API",
  "Create API to list inactive unicorns",
  "Get customers with api_key via API",
]) {
  assert(!route(q, null).api, q);
}
assert(!route("Show my customers today", null).api);
const check = spawnSync(
  "python3",
  [
    "-c",
    String.raw`
import sys, types, json
frappe=sys.modules['frappe']=types.ModuleType('frappe')
utils=sys.modules['frappe.utils']=types.ModuleType('frappe.utils')
utils.cint=int
def whitelist(methods):
    assert methods==['GET']
    return lambda f:f
frappe.whitelist=whitelist
frappe.get_list=lambda name, **kw:(name,kw)
for case in json.load(sys.stdin):
    env={}
    exec(compile(case['code'],'generated','exec'),env)
    name,kw=env[case['fn']](start='-1',page_length='900')
    assert name==case['name'] and kw['filters']=={case['key']:case['value']}
    assert kw['limit']==100 and kw['offset']==0 and kw['fields']==case['fields']
`.trim(),
  ],
  { input: JSON.stringify(samples), encoding: "utf8" },
);
assert.equal(check.status, 0, check.stderr);
console.log("REST request and Python mock checks passed", samples.length);
