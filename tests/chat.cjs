// Execute the shipped scripts, including real WASM inference, with an in-memory
// DOM, simulated SVG text bounds, and reads of local assets instead of HTTP.
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  vm = require("node:vm");
const { JSDOM } = require("jsdom"),
  { Worker } = require("node:worker_threads");
const read = (name) => fs.readFileSync("dist/" + name, "utf8");
const dom = new JSDOM(
  read(
    process.env.BASELINE
      ? "revision-4.html"
      : process.env.LEGACY
        ? "revision-3.html"
        : "revision-6.html",
  ),
  {
    runScripts: "outside-only",
    url: "https://example.test",
  },
);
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
        if (row.work) {
          assert(el.querySelector(".solution"));
          assert(
            el.querySelector(".solution-value").textContent === row.scenario,
          );
          assert(!el.querySelector(".scenario"));
        } else assert(el.querySelector(".scenario"));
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
  if (process.env.SUITE) {
    const results = [];
    for (const [product, question] of require("../benchmark/questions.json")) {
      run("changeChat(null)");
      const start = Date.now();
      w.document.getElementById("ask").value = question;
      w.document
        .getElementById("composer")
        .dispatchEvent(new w.Event("submit", { cancelable: true }));
      await until(() => !run("busy"));
      const t = run("current.turns.at(-1)");
      // Exclude labels, source titles, prompts, related questions and field lists.
      const answer = [
        t.text,
        t.stepBody,
        t.ref?.signature,
        t.code,
        ...Array.from(
          w.document.querySelectorAll(
            ".turn:last-child .steps li, .turn:last-child .lesson-tip",
          ),
          (el) => el.textContent,
        ),
      ]
        .filter(Boolean)
        .join("\n");
      results.push({
        product,
        question,
        answer,
        mode: t.mode,
        ms: Date.now() - start,
      });
    }
    fs.writeFileSync(process.env.SUITE, JSON.stringify(results, null, 2));
    await sleep(800);
    return;
  }
  if (process.env.REVIEW) {
    // Specific acceptance criteria for each turn. For calculations check the
    // actual user scenario, never numbers from a generic worked example.
    const has =
      (...words) =>
      ({ t }) =>
        words.every((word) => (t.scenario || "").includes(word));
    const delivered = has("7 to ship", "₹8,250");
    const paid = has("₹5,250 outstanding");
    const balance = has("₹8,000 outstanding");
    const checks = [
      delivered,
      paid,
      has("4 to ship", "14 of 18"),
      ({ t, body }) =>
        t.lessonKey === "stock" &&
        /Purchase Receipt/.test(body) &&
        /Transfer/.test(body),
      has("110", "35", "145"),
      has("110", "31", "141"),
      balance,
      ({ body }) =>
        /separate rows/i.test(body) &&
        /service/i.test(body) &&
        /parts/i.test(body) &&
        /Update Stock/.test(body),
      ({ chart }) =>
        /50/.test(chart) &&
        /30/.test(chart) &&
        /one sales invoice/i.test(chart),
      ({ t }) =>
        /3 returned/.test(t.text) &&
        /Credit Note/.test(t.text) &&
        /9/.test(t.text),
      ({ t }) =>
        /30 accepted/.test(t.text) &&
        /2 rejected/.test(t.text) &&
        /8 units/.test(t.text),
      ({ t }) =>
        [
          "frm.set_query",
          "item_code",
          "items",
          "disabled: 0",
          "is_stock_item: 1",
          "Sales Order",
        ].every((x) => t.code?.includes(x)),
      ({ t }) =>
        /get_list/.test(t.text) &&
        /get_all/.test(t.text) &&
        /permission/.test(t.text),
      ({ t }) => /Link/.test(t.text) && /Customer/.test(t.text),
      ({ t }) => /links to (the )?Customer/.test(t.text),
      ({ chart }) =>
        /50,?000/.test(chart) &&
        /Approval 2/.test(chart) &&
        /Single approval/.test(chart),
      ({ t }) =>
        t.compactAnswer &&
        /Sales Order/.test(t.text) &&
        /Payment Entry/.test(t.text),
      ({ body }) =>
        /Delivery Note/.test(body) &&
        /Update Stock/.test(body) &&
        /already/.test(body),
      delivered,
      delivered,
      delivered,
      paid,
      balance,
      balance,
      balance,
      has("120 units"),
      has("₹40,000 outstanding"),
      has("₹35,000 outstanding"),
    ];
    let i = 0,
      misses = [];
    for (const conversation of require("./review.json")) {
      run("changeChat(null)");
      for (const question of conversation) {
        const t = await ask(question, undefined, question.includes("Mermaid"));
        const body = run("toText(current.turns.at(-1))");
        const chart = run("mermaidText(current.turns.at(-1))");
        if (!checks[i]({ t, body, chart })) misses.push(i + 1);
        i++;
      }
    }
    assert.equal(i, checks.length);
    console.log(
      "Review checks",
      i - misses.length,
      "/",
      i,
      "Missed questions",
      misses,
    );
    if (!process.env.LEGACY) assert.equal(misses.length, 0);
    await sleep(1000);
    return;
  }
  if (!process.env.LEGACY && !process.env.BASELINE) {
    const modal = w.document.getElementById("modal");
    modal.showModal ||= function () {
      this.open = true;
    };
    modal.close ||= function () {
      this.open = false;
    };
    assert(await run("semanticReady"), "Missing local search embeddings");
    let copied = "";
    Object.defineProperty(w.navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          copied = text;
        },
      },
    });
    const all = w.document.getElementById("copyChat");
    assert(all.disabled);
    w.document.getElementById("tryQwen").click();
    assert(modal.open && modal.textContent.includes("491 MB"));
    modal.close();
    const apiTurn = await ask("Create api to list active customers");
    assert.equal(apiTurn.api.filters.disabled, 0);
    assert.match(apiTurn.code, /frappe\.get_list\(\s+"Customer"/);
    assert.match(apiTurn.api.url, /^\/api\/resource\/Customer\?/);
    assert(
      !w.document
        .querySelector(".turn:last-child .body")
        .textContent.includes("Sales Order"),
    );
    assert.equal(w.document.querySelectorAll(".turn:last-child pre").length, 3);
    const next = await ask("Now include territory and limit to 15");
    assert.equal(next.api.limit, 15);
    assert(next.api.fields.includes("territory"));
    assert.equal(next.api.filters.disabled, 0);
    await ask("How do I move goods in transit?", undefined, true);
    assert(!all.disabled);
    await all.onclick();
    assert.equal(copied, run("chatMarkdown()"));
    for (const required of [
      "Create api to list active customers",
      "Now include territory",
      "GET /api/resource/Customer",
      "@frappe.whitelist",
      "github.com/frappe/erpnext",
      "flowchart TD",
      "https://docs.frappe.io/",
    ])
      assert(copied.includes(required), required);
    assert(!copied.includes("Sales Order"));
    w.navigator.clipboard.writeText = async () => {
      throw Error("denied");
    };
    await all.onclick();
    assert(modal.open);
    assert.equal(w.document.getElementById("manualCopy").value, copied);
    modal.close();
    run("changeChat(null)");
    assert(all.disabled);
    console.log(
      "Copy chat, fallback, API owner, pagination and model dialog passed",
    );
    const search = (term) => {
      w.document.getElementById("openSources").click();
      const input = modal.querySelector("input");
      input.value = term;
      input.dispatchEvent(new w.Event("input"));
      return modal.querySelector(".ref-title");
    };
    const match = search("Sales Order status");
    assert.equal(match.textContent, "Sales Order · status");
    match.click();
    assert.match(
      run("toText(current.turns.at(-1))"),
      /Standard options.*Draft/,
    );
    assert(!modal.open);
    const api = search("frappe.db.exists");
    assert.equal(api.textContent, "frappe.db.exists");
    api.click();
    assert.match(
      run("toText(current.turns.at(-1))"),
      /frappe\.db\.exists\(dt, dn/,
    );
    await ask("How do I track goods in transit?", undefined, true);
    assert.equal(
      w.document.querySelectorAll(".turn:last-child .foot a").length,
      2,
    );
    await ask("How do I prevent duplicate background jobs in frappe.enqueue?");
    assert.match(run("toText(current.turns.at(-1))"), /deduplicate=True/);
    const follow = await ask("Show me the code");
    assert.match(follow.code, /job_id/);
    assert.equal(follow.ref.key, "duplicateJob");
    run("changeChat(null)");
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
