const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const read = (file) =>
  fs.readFileSync(path.join(__dirname, "..", "dist", file));
const ctx = vm.createContext({ TextDecoder });
for (const name of [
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
  "semantic",
  "api-plan",
  "smart",
]) {
  vm.runInContext(read(name + ".js").toString(), ctx, {
    filename: name + ".js",
  });
}
ctx.embeddings = new Uint8Array(
  Buffer.concat(
    Array.from({ length: 6 }, (_, i) => read("engine/vec-" + i + ".bin")),
  ),
);
vm.runInContext("semantic.init(embeddings)", ctx);
module.exports = vm.runInContext(
  "({semantic,smart,v16,getDoc,lessons,guide,graphPaths,mermaidText,basicPlan})",
  ctx,
);
