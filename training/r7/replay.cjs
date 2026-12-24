// A second round on varied scenarios mixed with a fixed slice of the first set.
const fs = require("node:fs"),
  r = require("../../dist/direct.js"),
  dir = process.argv[2];
const rows = JSON.parse(fs.readFileSync(dir + "/tokens.json"));
const answers = new Map(rows.map(([, a, key]) => [key, a])),
  seen = new Set(rows.map(([q]) => q.join(",")));
const replay = rows.filter(([, a, key], i) => i % 4 === 0 || key === "greet");
const variants = [
  (n) => n,
  (n) => "please help me with " + n + " in ERPNext",
  (n) => "hi, " + n + "?",
];
for (const line of fs
  .readFileSync("training/r7/contrast.txt", "utf8")
  .trim()
  .split("\n")) {
  const [key, ...phrases] = line.split("|");
  if (!answers.has(key)) throw Error(key);
  for (const phrase of phrases)
    for (const variant of variants) {
      const q = r.prompt(variant(phrase));
      if (seen.has(q.join(","))) continue;
      seen.add(q.join(","));
      replay.push([q, answers.get(key), key]);
    }
}
fs.writeFileSync(dir + "/replay-tokens.json", JSON.stringify(replay));
fs.writeFileSync(dir + "/union.json", JSON.stringify(rows.concat(replay)));
console.log({ replay: replay.length, unique: seen.size });
