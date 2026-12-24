const { smart, v16 } = require("../../reference/smart.cjs");
const label = (p) => p.ref?.id || p.lessonKey || p.docId || p.source || p.mode;
const rows = require("./unseen.json").map(([question, expected]) => {
  const before = v16.route(question, null),
    after = smart.route(question, null);
  return {
    question,
    expected,
    r5: label(before),
    r6: label(after),
    source: smart.evidence(after),
  };
});
for (const k of ["r5", "r6"])
  console.log(
    k,
    rows.filter((r) => r.expected.split("|").includes(r[k])).length,
    rows.length,
  );
require("node:fs").writeFileSync(
  process.argv[2] || "benchmark/r6/retrieval.json",
  JSON.stringify(rows, null, 2) + "\n",
);
