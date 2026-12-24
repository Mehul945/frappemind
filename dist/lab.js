"use strict";
// The only remote request downloads fixed model weights on explicit opt-in.
const lab = (() => {
  const toggle = $("tryQwen"),
    status = $("labState");
  let runtime, engine, controller, pending;
  function report(text) {
    status.hidden = !text;
    status.textContent = text;
  }
  async function modelBlob(signal) {
    const res = await fetch(runtime.url, {
      signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!res.ok || !res.body) throw Error("Download unavailable");
    const reader = res.body.getReader(),
      parts = [];
    let loaded = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      loaded += value.length;
      if (loaded > runtime.size) {
        await reader.cancel();
        throw Error("Unexpected model size");
      }
      parts.push(value);
      report("Downloading " + Math.round(loaded / 1e6) + " of 491 MB");
    }
    return new Blob(parts);
  }
  async function begin(file) {
    if (controller || engine) return;
    controller = new AbortController();
    const { signal } = controller;
    report("Preparing local model…");
    toggle.textContent = "Cancel download";
    try {
      runtime = await import("./engine/inference.mjs");
      const blob = file || (await modelBlob(signal));
      signal.throwIfAborted();
      report("Checking the model file…");
      await runtime.verify(blob);
      const parts = await Promise.all(
        [0, 1, 2, 3].map(async (i) => {
          const r = await fetch("engine/cpu-0" + i + ".bin", { signal });
          if (!r.ok) throw Error("Runtime download failed");
          return r.blob();
        }),
      );
      report("Starting Qwen on this device…");
      const next = await runtime.createEngine(blob, new Blob(parts));
      if (signal.aborted) {
        await next.exit();
        signal.throwIfAborted();
      }
      engine = next;
      toggle.textContent = "Qwen 0.5B on";
      toggle.setAttribute("aria-pressed", "true");
      report(
        "Comparison on. Supported questions also get a local Qwen draft. Press Qwen 0.5B on to unload.",
      );
      const last = current?.turns.at(-1);
      if (last?.done)
        compare(last, thread.lastElementChild?.querySelector(".body"));
    } catch (err) {
      toggle.textContent = "Try Qwen 0.5B";
      if (signal.aborted) report("Qwen cancelled. Standard chat is available.");
      else
        report(
          file
            ? "Couldn’t load that model. Use the exact Q4_K_M file and a recent desktop browser."
            : "Qwen didn’t load. Try choosing the downloaded file in Try Qwen 0.5B. Standard chat is available.",
        );
    } finally {
      controller = null;
    }
  }
  function clearPending() {
    if (!pending) return;
    pending.controller.abort();
    pending.box.remove();
    pending = null;
  }
  function drawDraft(t, parent) {
    const el = node(parent, "section", null, "qwen-draft");
    node(el, "strong", "Qwen 0.5B · experimental draft");
    if (t.draftWarning) {
      node(el, "p", t.draftWarning);
      const detail = node(el, "details");
      node(detail, "summary", "Inspect raw model reply");
      node(detail, "p", t.draft);
    } else node(el, "p", t.draft);
    node(
      el,
      "small",
      "Check this draft against the source above. It can miss steps or reverse an answer.",
    );
    return el;
  }
  function compare(t, parent) {
    if (
      !parent ||
      !engine ||
      !t.comparisonSource ||
      t.draft ||
      t.mode === "Stopped"
    )
      return;
    clearPending();
    const box = node(parent, "section", null, "qwen-draft");
    node(box, "strong", "Qwen 0.5B · writing a second answer locally…");
    button(box, "Stop comparison", clearPending, "link");
    const job = { box, controller: new AbortController() };
    pending = job;
    runtime
      .infer(engine, t.question, t.comparisonSource, job.controller.signal)
      .then((result) => {
        if (pending !== job) return;
        t.draft =
          result.answer +
          (result.finish === "length" ? "\n[Reached the token limit]" : "");
        const source = t.comparisonSource.toLowerCase();
        const reply = t.draft.toLowerCase();
        const identifiers =
          reply.match(
            /\b(?:frappe|doc|frm|self)(?:\.\w+)+|\b[a-z]\w*_\w+\b/g,
          ) || [];
        const technical = source.match(/\b[a-z]\w*_\w+\b/g) || [];
        if (identifiers.some((name) => !source.includes(name)))
          t.draftWarning =
            "The draft contains an identifier missing from the source.";
        else if (
          technical.length &&
          !technical.some((name) => reply.includes(name))
        )
          t.draftWarning =
            "This draft omits identifiers from the retrieved example.";
        else if (
          /\b(must|always|never|cannot|guarantee)\b/.test(reply) &&
          !/\b(must|always|never|cannot|guarantee)\b/.test(source)
        )
          t.draftWarning =
            "This draft makes a stronger claim than the source may support.";
        box.remove();
        drawDraft(t, parent);
      })
      .catch(() => {
        if (pending === job)
          box.textContent =
            "Qwen could not finish this draft. The standard answer is available above.";
      })
      .finally(() => {
        if (pending === job) pending = null;
      });
  }
  toggle.onclick = async () => {
    if (controller) {
      controller.abort();
      return;
    }
    if (engine) {
      clearPending();
      const prior = engine;
      engine = null;
      toggle.textContent = "Try Qwen 0.5B";
      toggle.setAttribute("aria-pressed", "false");
      report("");
      await prior.exit().catch(() => {});
      return;
    }
    const box = modal("Compare Qwen 0.5B");
    node(
      box,
      "p",
      "Run a second answer on this device using the same retrieved material. The standard answer stays visible. Exact field lookups and calculations use the existing tools.",
    );
    node(
      box,
      "p",
      "The model is a 491 MB download from Hugging Face. Your questions stay in this tab. Allow extra memory and time on a desktop browser. Closing or reloading the page unloads the model.",
    );
    button(
      box,
      "Download and run locally",
      () => {
        $("modal").close();
        begin();
      },
      "lab-primary",
    );
    const p = node(box, "p", "Already have the ");
    const link = node(p, "a", "Qwen2.5 0.5B Instruct Q4_K_M file", "link");
    link.href =
      "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    p.append("? Select it here to skip the download.");
    const pick = node(box, "input");
    pick.type = "file";
    pick.accept = ".gguf";
    pick.setAttribute("aria-label", "Choose a local Qwen GGUF file");
    pick.onchange = () => {
      if (pick.files[0]) {
        $("modal").close();
        begin(pick.files[0]);
      }
    };
  };
  return { clearPending, drawDraft, compare };
})();
changeChat(null);
