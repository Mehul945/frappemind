// Measure memorization separately from the post-generation content checks.
const fs = require("node:fs"),
  rt = require("../../dist/direct.js");
const rows = JSON.parse(fs.readFileSync(process.argv[2]));
const targets = new Map(
  rows.map(([, tokens, topic]) => [rt.decode(tokens).trim(), topic]),
);
for (const file of [
  "before",
  "first-pass",
  "after",
  "holdout-before",
  "holdout-after",
]) {
  const data = require("./" + file + ".json");
  console.log(
    file,
    "matching demonstrations",
    data.results.filter((row) => targets.has(row.text)).length,
    "of",
    data.results.length,
  );
  console.log(
    data.results
      .map(
        (row) =>
          (row.pass ? "" : "!") + (targets.get(row.text) || "other-output"),
      )
      .join(" "),
  );
}
