// Deterministic diagnostic of retrieval only. Sample without replacement
// from the pinned v16 definitions. No question text or answer key in the app.
const fs = require("node:fs"),
  vm = require("node:vm"),
  api = require("../reference/query.cjs");
const read = (name) => fs.readFileSync("dist/" + name + ".js", "utf8");
const ctx = vm.createContext({});
for (const name of [
  "retrieve",
  "dialogue",
  "workflows",
  "cases",
  "schema-erpnext",
  "schema-frappe",
])
  vm.runInContext(read(name), ctx, { filename: name + ".js" });
const old = vm.runInContext("planTurn", ctx);
const data = vm.runInContext("[erpnextTables,frappeTables]", ctx);
const validation = process.argv[3] === "validation";
let seed = 160068;
function sample(arr, n) {
  const rows = [...arr],
    picked = [];
  while (picked.length < n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    picked.push(rows.splice(seed % rows.length, 1)[0]);
  }
  return picked;
}
function match(plan, field) {
  return (
    plan?.tableId &&
    plan.field &&
    plan.field[0] === field[0] &&
    plan.field[2] === field[2] &&
    plan.field[3] === field[3]
  );
}
const rows = [];
for (const schema of data) {
  const fields = schema.flatMap(([title, group, path, columns]) =>
    columns.map((col) => [title, path, col]),
  );
  const dev = sample(fields, 60);
  const state = seed;
  for (const [title, path, field] of validation
    ? sample(
        fields.filter((x) => !dev.includes(x)),
        60,
      )
    : dev) {
    const q = validation
      ? "What is the type of field " + field[0] + " in " + title + "?"
      : "What is the field type of " + field[0] + " on " + title + "?";
    const a = old(q, null, "All"),
      b = api.route(q, null);
    const owner = vm.runInContext(
      "getDoc(" + JSON.stringify(a.tableId) + ")?.title",
      ctx,
    );
    const bOwner = vm.runInContext(
      "getDoc(" + JSON.stringify(b.tableId) + ")?.title",
      ctx,
    );
    const valid = (p, name) =>
      Boolean(match(p, field) && title.toLowerCase() === name?.toLowerCase());
    rows.push({
      question: q,
      expected: field.slice(0, 4),
      r4: valid(a, owner),
      r5: valid(b, bOwner),
    });
  }
  seed = state;
}
for (const group of [rows.slice(0, 60), rows.slice(60), rows]) {
  console.log(
    "Fields",
    group.length,
    "R4",
    group.filter((row) => row.r4).length,
    "R5",
    group.filter((row) => row.r5).length,
  );
}
const devMethods = sample(api.methods, 40);
const methods = (
  validation
    ? sample(
        api.methods.filter((m) => !devMethods.includes(m)),
        40,
      )
    : devMethods
).map((r) => {
  const q = "Show the Python signature of " + r.title;
  return {
    question: q,
    expected: r.signature,
    found: api.route(q, null)?.ref?.signature === r.signature,
  };
});
console.log(
  "R5 Python signatures",
  methods.filter((row) => row.found).length,
  "/",
  methods.length,
);
if (process.argv[2])
  fs.writeFileSync(
    process.argv[2],
    JSON.stringify({ fields: rows, methods }, null, 2) + "\n",
  );
