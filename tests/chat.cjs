// Execute the shipped scripts, including real WASM inference, with an in-memory
// DOM, simulated SVG text bounds, and reads of local assets instead of HTTP.
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  vm = require("node:vm");
const { JSDOM } = require("jsdom"),
  { Worker } = require("node:worker_threads");
const read = (name) => fs.readFileSync("dist/" + name, "utf8");
const dom = new JSDOM(read("index.html"), {
  runScripts: "outside-only",
  url: "https://example.test",
});
const w = dom.window,
  ctx = dom.getInternalVMContext();
w.matchMedia = () => ({ matches: false, addEventListener() {} });
w.HTMLElement.prototype.scrollIntoView = function () {};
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
Object.assign(w, {
  TextEncoder,
  TextDecoder,
  structuredClone,
  Response,
  DecompressionStream,
  Blob,
});
Object.defineProperty(w, "crypto", { value: crypto });
let thread, workerCode;
w.URL.createObjectURL = (blob) => {
  workerCode = blob.text();
  return "blob:test";
};
w.URL.revokeObjectURL = () => {};
w.fetch = async (path) => new Response(fs.readFileSync("dist/" + path));
w.Worker = class {
  constructor() {
    this.p = workerCode.then((script) => {
      const pre =
        "const {parentPort}=require('node:worker_threads'); const self={postMessage:m=>parentPort.postMessage(m)}; module=undefined;\n";
      thread = new Worker(
        pre +
          script +
          "\nparentPort.on('message',data=>self.onmessage({data}));",
        { eval: true },
      );
      thread.on("message", (data) => this.onmessage({ data }));
      thread.on("error", (err) => {
        console.error(err.message);
        this.onerror();
      });
      return thread;
    });
  }
  async postMessage(data, t) {
    (await this.p).postMessage(data, t);
  }
};
const sleep = (time) => new Promise((resolve) => setTimeout(resolve, time));
async function until(predicate, max = 20000) {
  const start = Date.now();
  while (!predicate()) {
    await sleep(25);
    if (Date.now() > start + max)
      throw Error("Timed out waiting for " + predicate);
  }
}
const run = (js) => vm.runInContext(js, ctx);
async function main() {
  for (const script of w.document.scripts)
    run(read(script.getAttribute("src")));
  run(read("mermaid.min.js"));
  await until(() => run("ready||failure"));
  assert(run("ready&&workflowReady"), "Failed to load model and workflow");
  async function ask(question, expected, graph = false) {
    const turns = run("current?.turns.length||0");
    w.document.getElementById("ask").value = question;
    w.document
      .getElementById("composer")
      .dispatchEvent(new w.Event("submit", { cancelable: true }));
    await until(() => !run("busy"));
    assert.equal(run("current.turns.length"), turns + 1);
    const row = run("current.turns.at(-1)");
    console.log(
      question,
      row.mode,
      row.lessonKey || row.docId || "",
      row.scenario || row.text.slice(0, 190),
    );
    const el = w.document.querySelector(".turn:last-child");
    if (expected) assert.equal(row.lessonKey || row.docId, expected);
    if (row.lessonKey) {
      assert.equal(row.mode, "64M summary · guided steps");
      if (!row.compactAnswer) {
        assert(el.querySelectorAll(".steps li").length >= 3);
        assert(el.querySelector(".scenario"));
      }
    }
    if (graph) {
      await until(() => el.querySelector(".process-canvas svg,.chart-error"));
      assert(!el.querySelector(".chart-error"), "Rendering failed");
      assert(run("toText(current.turns.at(-1)).includes('flowchart TD')"));
      el.querySelector(".process-chart button").click();
      assert(!el.querySelector(".process-chart pre").hidden);
      el.querySelector(".process-chart button").click();
      assert(!el.querySelector(".process-canvas").hidden);
    }
    return row;
  }
  await ask("Hello");
  await ask("How I manage my stock", "stock", true);
  await ask("Show me selling cycle", "sales", true);
  await ask("Show me the Mermaid diagram", "sales", true);
  assert.match(
    (
      await ask(
        "What if I ordered 10 units at ₹500 each and only delivered 6?",
        "partial",
        true,
      )
    ).scenario,
    /4 to ship.*₹3,000/,
  );
  assert.match(
    (await ask("Invoice ₹3,000 and paid ₹2,000", "collections", true)).scenario,
    /₹1,000 outstanding/,
  );
  const field = await ask(
    "What is the field type of due_date on Sales Invoice?",
  );
  assert.equal(field.field[0], "due_date");
  assert.equal(field.field[2], "Date");
  await ask("How do I filter a Link field in a child table?", "link");
  await ask("Show me a diagram", "link", true);
  await ask("Show me buying cycle", "buy", true);
  await ask("How do I create a Frappe app?", "productionapp", true);
  await ask("How do I transfer stock between warehouses?", "transfer", true);
  const count = await ask(
    "System shows 100 but I counted 94",
    "counting",
    true,
  );
  assert.match(count.scenario, /shortage of 6/);
  await ask("How I manage my stock", "stock", true);
  const step = await ask("Explain step 1");
  assert.equal(step.stepIndex, 0);
  const step2 = await ask("Next step", "item");
  assert.equal(step2.stepIndex, 1);
  await ask("Show me selling cycle", "sales", true);
  const delivery = await ask("Explain step 3", "dn");
  assert.equal(delivery.origin, "sales");
  assert.equal(delivery.stepIndex, 2);
  const limited = await ask("Show me my stock balance today");
  assert.match(limited.mode, /no live/);
  run('workflowReady=false;send("Show me selling cycle")');
  assert.equal(run("current.turns.at(-1).mode"), "Reference · guided steps");
  assert.equal(
    w.document.querySelectorAll(".turn:last-child .steps li").length,
    5,
  );
  await until(() =>
    w.document.querySelector(".turn:last-child .process-canvas svg"),
  );
  console.log("Chat and reference fallback passed");
}
main()
  .catch((e) => {
    console.error(e.message, e.stack?.slice(-420));
    process.exitCode = 1;
  })
  .finally(() => {
    thread?.terminate();
    w.close();
  });
