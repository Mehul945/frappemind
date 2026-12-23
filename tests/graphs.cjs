const { JSDOM } = require("jsdom"),
  fs = require("node:fs");
const read = (name) => fs.readFileSync("dist/" + name + ".js", "utf8");
const dom = new JSDOM("<body></body>", {
  runScripts: "outside-only",
  url: "https://example.test",
});
const w = dom.window;
w.TextEncoder = TextEncoder;
w.TextDecoder = TextDecoder;
w.structuredClone = structuredClone;
w.SVGElement.prototype.getBBox = function () {
  return {
    width: Math.max(16, this.textContent.length * 7),
    height: 18,
    x: 0,
    y: 0,
  };
};
w.SVGElement.prototype.getComputedTextLength = function () {
  return this.getBBox().width;
};
w.eval(
  [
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
  ]
    .map(read)
    .join("\n") +
    "\nwindow.lib={guide,lessons,graphPaths,mermaidText,planTurn:v16.route,verifiedSummary,notes:v16.notes}",
);
const { lessons, guide, graphPaths, mermaidText, planTurn } = w.lib;
require("node:vm").runInContext(
  read("mermaid.min"),
  dom.getInternalVMContext(),
);
w.mermaid.initialize({
  startOnLoad: false,
  securityLevel: "strict",
  suppressErrorRendering: true,
  theme: "base",
  htmlLabels: false,
  flowchart: { htmlLabels: false, useMaxWidth: false },
});
(async () => {
  let graphCount = 0,
    rendered = 0,
    errors = [];
  async function test(t) {
    const g = mermaidText(t);
    try {
      if (!g) throw Error("No graph");
      await w.mermaid.parse(g);
      graphCount++;
      const { svg } = await w.mermaid.render("example" + graphCount, g);
      if (!svg.includes("<svg") || !svg.includes('class="node '))
        throw Error("missing nodes");
      rendered++;
    } catch (e) {
      errors.push([t, String(e).slice(0, 260)]);
    }
  }
  for (const [key, l] of Object.entries(lessons)) {
    await test({ lessonKey: key });
    for (const ref of l.refs) if (!guide(ref)?.url) errors.push([key, ref]);
    for (const rel of l.next) if (!lessons[rel]) errors.push([key, rel]);
  }
  for (const id of Object.keys(graphPaths)) await test({ docId: id });
  for (const note of w.lib.notes) if (note.chart) await test(note);
  let generated = 0;
  const unique = new Set();
  for (const conversation of require("./review.json")) {
    let last;
    for (const q of conversation) {
      const t = planTurn(q, last);
      if (t.chart && !unique.has(t.chart)) {
        await test(t);
        unique.add(t.chart);
        generated++;
      }
      last = t;
    }
  }
  const alt = planTurn(
    "Draw the workflow for a purchase order at least ₹70000 that needs three approvals. Lower amounts require no approval.",
  );
  if (!alt.chart?.includes("Approval 3")) throw Error("Missing third stage");
  await test(alt);
  generated++;
  console.log("Additional scenario graphs", generated);
  console.log(
    "Parsed " + graphCount + ", rendered " + rendered + ". Errors:",
    errors.length,
    errors.slice(0, 7),
  );
  if (errors.length) process.exitCode = 1;
  w.close();
})();
