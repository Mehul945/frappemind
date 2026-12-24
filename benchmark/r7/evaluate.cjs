// Criteria are post-generation checks. Only the question reaches the decoder.
const fs = require("node:fs"),
  crypto = require("node:crypto"),
  r = require("../../dist/direct.js");
const questions =
  process.argv[5] === "--holdout"
    ? require("./holdout.json")
    : require("./questions.json");
const [bin, output, tokens] = process.argv.slice(2);
const raw = fs.readFileSync(bin);
const rows = JSON.parse(fs.readFileSync(tokens));
const trained = new Set(rows.map(([t]) => t.join(",")));
const data = {
  sha256: crypto.createHash("sha256").update(raw).digest("hex"),
  scores: {},
  results: [],
};
const overlaps = questions.filter(([, q]) =>
  trained.has(r.prompt(q).join(",")),
);
if (overlaps.length)
  throw Error("Exact training prompts: " + overlaps.map(([, q]) => q));
async function main() {
  r.loadModel(
    raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength),
  );
  for (const [set, question, checks] of questions) {
    let response;
    await r.generate({ id: 1, question }, (m) => {
      if (m.done) response = m;
    });
    const { text, ended, count } = response;
    const missing = checks.filter(
      (pattern) => !new RegExp(pattern, "i").test(text),
    );
    const pass = ended && !missing.length;
    const score = (data.scores[set] ??= { pass: 0, total: 0 });
    ++score.total;
    if (pass) ++score.pass;
    data.results.push({ set, question, text, ended, count, missing, pass });
    console.log(
      pass ? "OK" : "--",
      question,
      text.slice(0, 53).replace(/\n/g, " "),
    );
  }
  fs.writeFileSync(output, JSON.stringify(data, null, 2) + "\n");
  console.log(data.scores);
}
main();
