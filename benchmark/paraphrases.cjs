// These prompts probe generalization beyond the topic-development suite.
const { route } = require("../reference/query.cjs");
const rows = require(
  process.argv[3] === "validation"
    ? "./topic-validation.json"
    : "./paraphrases.json",
).map(([question, expected]) => {
  const p = route(question, null);
  const actual = p.ref?.key || p.lessonKey || p.docId || p.source || p.mode;
  return { question, expected, actual, pass: expected === actual };
});
console.log(
  "Topic matches",
  rows.filter((r) => r.pass).length,
  "/",
  rows.length,
);
for (const r of rows) if (!r.pass) console.log(r.expected, "->", r.actual);
if (process.argv[2])
  require("node:fs").writeFileSync(
    process.argv[2],
    JSON.stringify(rows, null, 2) + "\n",
  );
