const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const context = vm.createContext({});
const scripts = [
  "retrieve",
  "dialogue",
  "workflows",
  "cases",
  "versions",
  "schema-erpnext",
  "schema-frappe",
  "python-api",
  "notes",
  "knowledge",
];
for (const name of scripts)
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, "..", "dist", name + ".js"), "utf8"),
    context,
    { filename: name + ".js" },
  );
const api = vm.runInContext("v16", context);
module.exports = api;
if (require.main === module)
  console.log(JSON.stringify(api.lookup(process.argv.slice(2).join(" "))));
