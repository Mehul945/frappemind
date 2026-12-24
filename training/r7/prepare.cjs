const fs = require("node:fs"),
  r = require("../../dist/direct.js"),
  dir = process.argv[2];
const examples = new Map();
for (const line of fs
  .readFileSync("tests/training/topics.tsv", "utf8")
  .trim()
  .split("\n")) {
  const [key, title, , , answer, names] = line.split("\t");
  examples.set(key, { answer, names: [title, ...names.split("|")] });
}
const data = fs
  .readFileSync("training/r7/examples.txt", "utf8")
  .replace(/^#.*$/gm, "")
  .trim();
for (const block of data.split(/\n\n+/)) {
  const [id, phrases, value] = block.split("\n"),
    key = id.replace(/^-/, "");
  const previous = examples.get(key)?.names || [];
  examples.set(key, {
    answer: value.replace(/\\n/g, "\n"),
    names: [
      ...new Set(
        [...previous, ...phrases.split("|")].map((q) => q.toLowerCase()),
      ),
    ],
  });
}
const rows = [],
  seen = new Map();
const patterns = [
  "how do i @?",
  "please explain @",
  "where to start with @",
  "hi how can i @ in erpnext?",
  "can you show me @",
  "guide me through @",
  "how i can @ in v16",
  "i need help with @",
  "what is the process for @?",
  "steps for @ please",
  "tell me how to @",
  "walk me through @ in detail",
  "how to @",
  "help with @",
  "give me an example of @",
  "hello how do i @",
  "how can we @?",
  "explain @ step by step",
];
const add = (q, answer, key) => {
  const tokens = r.prompt(q),
    a = r.encode(answer);
  if (a.length > 188 || tokens.length > 308)
    throw Error(key + " answer length " + a.length);
  const id = tokens.join(",");
  if (seen.has(id)) {
    if (seen.get(id) !== key) throw Error(q);
    return;
  }
  seen.set(id, key);
  rows.push([tokens, a, key]);
};
let i = 0;
for (const [key, { names, answer }] of examples) {
  for (const n of names) add(n, answer, key);
  if (!["other", "live", "greet"].includes(key)) {
    const count = names.length >= 10 ? 20 : 10;
    for (let j = 0; j < count; j++)
      add(
        patterns[(i + j) % patterns.length].replace(
          "@",
          names[j % names.length],
        ),
        answer,
        key,
      );
  }
  i += 5;
}
const base = Buffer.concat(
  Array.from({ length: 8 }, (_, i) =>
    fs.readFileSync("dist/mm-r2-" + i + ".bin"),
  ),
);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + "/base.bin", base);
fs.writeFileSync(dir + "/tokens.json", JSON.stringify(rows));
console.log(
  examples.size,
  rows.length,
  rows.reduce((s, [p, a]) => s + p.length + a.length, 0),
  Math.max(...rows.map((r) => r[1].length)),
);
