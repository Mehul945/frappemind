const fs = require("fs"),
  r = require("./runtime.js");
const topics = fs
  .readFileSync("topics.tsv", "utf8")
  .trim()
  .split("\n")
  .map((l) => l.split("\t"));
let rows = [],
  desc = {};
for (const [key, title, source, context, answer, aliases] of topics) {
  const tags = aliases.split("|");
  const qs = [
    title,
    "Explain " + title,
    "Can you show this process?",
    "Could you walk me through this?",
    "What do I do first?",
    "Show an example with a diagram",
    "I need step by step help",
    "Help me understand " + title,
    "Draw the full workflow",
    "What happens next?",
    "How does this work in ERPNext v16?",
    "Explain it simply",
    ...tags,
    ...tags.map((a) => "How do I handle " + a + "?"),
    ...tags.map((a) => "Show " + a + " with an example"),
  ];
  const ids = r.encode(answer);
  if (ids.length > 90) throw Error(key);
  for (let q of qs) rows.push([r.prompt(q, title, context), ids, "overview"]);
  desc[key] = { title, context, source: source.split(" "), tags };
}
fs.writeFileSync("tokens.json", JSON.stringify(rows));
fs.writeFileSync("meta.json", JSON.stringify(desc, null, 2));
console.log(rows.length);
