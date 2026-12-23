const fs = require("fs"),
  r = require("./runtime.js"),
  meta = require("./meta.json");
const raw = fs.readFileSync(process.argv[2] || "epoch3.bin");
r.loadModel(raw);
const expected = Object.fromEntries(
  fs
    .readFileSync("topics.tsv", "utf8")
    .trim()
    .split("\n")
    .map((l) => {
      const a = l.split("\t");
      return [a[0], a[4]];
    }),
);
const run = async () => {
  let rows = [];
  for (const [key, { title, context }] of Object.entries(meta)) {
    for (const q of [
      key === "sales"
        ? "Show me selling cycle"
        : key === "stock"
          ? "How I manage my stock"
          : "I’m new to this. What is the process for " + title + "?",
      "Can you break this down for a new operator with a useful flowchart?",
    ]) {
      await r.generate({ id: 1, question: q, title, context }, (m) => {
        if (m.done) {
          const ok = m.ended && m.text === expected[key];
          if (!ok) console.log(key, m.text);
          rows.push({ key, q, out: m.text, ended: m.ended, ok });
        }
      });
    }
  }
  console.log("Completed", rows.filter((x) => x.ok).length, "/", rows.length);
  fs.writeFileSync("measured.json", JSON.stringify(rows, null, 2));
};
run();
