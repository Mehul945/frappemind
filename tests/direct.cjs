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
let thread,
  workerCode,
  clipboard,
  corrupt = false;
const asks = [],
  requests = [];
Object.defineProperty(w.navigator, "clipboard", {
  value: {
    writeText: async (t) => {
      clipboard = t;
    },
  },
});
w.URL.createObjectURL = (blob) => {
  workerCode = blob.text();
  return "blob:test";
};
w.URL.revokeObjectURL = () => {};
w.fetch = async (path) => {
  requests.push(path);
  const bytes = fs.readFileSync("dist/" + path);
  if (corrupt && path === "mm-r2-0.bin") bytes[0] ^= 1;
  return new Response(bytes);
};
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
  async terminate() {
    await (await this.p).terminate();
  }
  async postMessage(data, t) {
    if (data.type === "ask") asks.push(data);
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
  const $ = (id) => w.document.getElementById(id);
  const scripts = Array.from(w.document.scripts, (s) => s.getAttribute("src"));
  assert.deepEqual(scripts, ["direct.js", "weights.js", "model-chat.js"]);
  for (const s of scripts) run(read(s));
  const after = require("../benchmark/r7/after.json"),
    before = require("../benchmark/r7/before.json");
  const loaded = async () => {
    await until(() => run("ready||failure"));
    assert.equal(run("ready"), true, $("loadLabel").textContent);
  };
  await loaded();
  assert.equal($("scope").value, "tuned");
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  let download, blob;
  const create = w.URL.createObjectURL;
  w.URL.createObjectURL = (b) => {
    blob = b;
    return create(b);
  };
  w.HTMLAnchorElement.prototype.click = function () {
    download = this.download;
  };
  $("about").click();
  $("downloadWeights").click();
  await until(() => !!download);
  assert.equal(download, "FrappeMind-64M-R7.bin");
  assert.equal(
    require("node:crypto")
      .createHash("sha256")
      .update(new Uint8Array(await blob.arrayBuffer()))
      .digest("hex"),
    after.sha256,
  );
  $("closeModal").click();
  const initN = requests.length;
  const prompt = async (expected) => {
    $("ask").value = expected.question;
    $("ask").dispatchEvent(new w.Event("input"));
    $("send").click();
    await until(() => run("busy===null"));
    const msg = asks.at(-1);
    assert.deepEqual(Object.keys(msg).sort(), ["id", "question", "type"]);
    assert.equal(msg.question, expected.question);
    assert.equal(
      Array.from(w.document.querySelectorAll(".response")).at(-1).textContent,
      expected.text,
    );
  };
  for (const r of after.results.slice(0, 5)) await prompt(r);
  assert.equal(requests.length, initN);
  $("copyChat").click();
  assert.ok(clipboard.includes(after.results[0].text));
  assert.ok(clipboard.includes(after.results[4].question));
  assert.ok(clipboard.includes("Fine-tuned"));
  assert.equal($("export").disabled, false);
  const select = (key) => {
    $("scope").value = key;
    $("scope").dispatchEvent(new w.Event("change"));
  };
  select("base");
  await loaded();
  assert.equal(
    requests.slice(initN).filter((p) => p.includes("delta")).length,
    0,
  );
  await prompt(before.results[0]);
  $("copyChat").click();
  assert.ok(clipboard.includes("Original 64M"));
  assert.ok(clipboard.includes("Fine-tuned 64M"));
  $("newChat").click();
  assert.equal($("thread").children.length, 0);
  $("chats").querySelector("button").click();
  assert.equal($("thread").children.length, 6);
  run('send("What is my balance?");stop()');
  assert.ok($("thread").lastElementChild.textContent.includes("Stopped"));
  corrupt = true;
  select("tuned");
  await until(() => run("failure"));
  assert.equal($("retry").hidden, false);
  assert.equal($("send").disabled, true);
  assert.match($("loadLabel").textContent, /verification failed/i);
  corrupt = false;
  $("retry").click();
  await loaded();
  await prompt(after.results[1]);
  assert.ok(
    requests.every((p) =>
      /^mm-r2-[0-7]\.bin$|^r7\/(delta-\d+\.bin|checkpoint\.json)$/.test(p),
    ),
  );
  console.log(
    "OK. Real int8 inference, model switching, copy, history, stop, corrupted checkpoint and retry. No retrieval assets or supplied context.",
  );
}
main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (thread) await thread.terminate();
    w.close();
  });
