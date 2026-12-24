// Node 24 adapters for the shipped browser worker, with real WASM inference.
import { Worker as Thread, parentPort, workerData } from "node:worker_threads";
import { resolveObjectURL } from "node:buffer";
import { readFile, writeFile } from "node:fs/promises";
import { createEngine, verify, infer } from "../dist/engine/inference.mjs";
if (parentPort) {
  globalThis.self = globalThis;
  globalThis.onmessage = null;
  globalThis.process = undefined;
  globalThis.addEventListener = (event, callback) => {
    if (event === "message")
      parentPort.on("message", (data) => callback({ data }));
  };
  globalThis.removeEventListener = () => {};
  globalThis.location = { href: "https://local.test/worker.js" };
  globalThis.postMessage = (...args) => parentPort.postMessage(...args);
  globalThis.WorkerGlobalScope = Object;
  globalThis.importScripts = () => {
    throw new Error("unexpected worker import");
  };
  const code = Buffer.from(workerData).toString("base64");
  await import("data:text/javascript;base64," + code);
  parentPort.on("message", (data) => globalThis.onmessage?.({ data }));
} else {
  globalThis.window = globalThis;
  globalThis.self = globalThis;
  globalThis.location = { href: "https://local.test/" };
  globalThis.document = { baseURI: "https://local.test/" };
  globalThis.Worker = class {
    constructor(url) {
      this.worker = resolveObjectURL(url)
        .text()
        .then((workerData) => {
          const w = new Thread(new URL(import.meta.url), { workerData });
          w.on("message", (data) => this.onmessage({ data }));
          w.on("error", (err) => {
            console.error(String(err).slice(0, 260));
            this.onerror(err);
          });
          return w;
        });
    }
    async postMessage(...args) {
      (await this.worker).postMessage(...args);
    }
    async terminate() {
      return (await this.worker).terminate();
    }
  };
  const paths = Array.from(
    { length: 4 },
    (_, i) => "dist/engine/cpu-0" + i + ".bin",
  );
  const compressed = new Blob(await Promise.all(paths.map((p) => readFile(p))));
  const model = new Blob([await readFile(process.argv[2])]);
  await verify(model);
  const engine = await createEngine(model, compressed);
  try {
    const rows = JSON.parse(
      await readFile("benchmark/r6/retrieval.json", "utf8"),
    );
    for (const r of rows) {
      if (!r.source) continue;
      const start = Date.now();
      const result = await infer(engine, r.question, r.source);
      Object.assign(r, result, { ms: Date.now() - start });
      console.log(rows.indexOf(r) + 1, r.r6, r.ms, r.finish);
      await writeFile(
        process.argv[3] || "benchmark/r6/wasm.json",
        JSON.stringify(rows, null, 2) + "\n",
      );
    }
  } finally {
    await engine.exit();
  }
}
