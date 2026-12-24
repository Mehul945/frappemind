"use strict";
const $ = (id) => document.getElementById(id),
  app = $("app"),
  input = $("ask"),
  thread = $("thread"),
  scrollBox = $("stream");
const compact = matchMedia("(max-width:850px)");
function node(parent, tag, text, cls) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  parent.append(e);
  return e;
}
function icon(parent, name, first = false) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", "#" + name);
  svg.append(use);
  svg.setAttribute("aria-hidden", "true");
  if (first) parent.prepend(svg);
  else parent.append(svg);
  return svg;
}
function button(parent, text, fn, cls, ic, tip) {
  const b = node(parent, "button", text, cls);
  b.type = "button";
  b.onclick = fn;
  if (ic) icon(b, ic, true);
  if (tip) {
    b.title = tip;
    b.setAttribute("aria-label", tip);
  }
  return b;
}
function external(parent, text, url) {
  if (
    !/^https:\/\/(docs\.frappe\.io\/|github\.com\/(?:frappe\/|jingyaogong\/minimind$))/.test(
      url,
    )
  )
    return;
  const a = node(parent, "a", text, "link");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  icon(a, "external");
  return a;
}
let workflowReady = false;
let serial = 0,
  worker = null,
  ready = false,
  busy = null,
  failure = false,
  timer = null;
let conversations = [],
  current = null;
function notice(text) {
  $("toast").textContent = text;
  $("toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").hidden = true), 2800);
}
function toggleMenu(open) {
  app.classList.toggle("folded", !open);
  $("shade").hidden = !compact.matches || !open;
}
toggleMenu(!compact.matches);
compact.addEventListener("change", () => toggleMenu(!compact.matches));
$("showHistory").onclick = () => toggleMenu(true);
$("hideHistory").onclick = $("shade").onclick = () => toggleMenu(false);
function modal(title) {
  const box = $("modalBody");
  box.replaceChildren();
  node(box, "h2", title);
  if (!$("modal").open) $("modal").showModal();
  return box;
}
$("closeModal").onclick = () => $("modal").close();
$("modal").onclick = (e) => {
  if (e.target === $("modal")) {
    const r = $("modal").getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      $("modal").close();
  }
};
$("about").onclick = $("state").onclick = () => {
  const box = modal("FrappeMind Chat · Revision 6 · Test");
  node(
    box,
    "p",
    "A local assistant for ERPNext 16.64.0 and Frappe 16.68.0. FrappeMind 64M is an independent adaptation of MiniMind-3. Its 63.9 million parameters were fine-tuned for this assistant and compressed for local inference.",
  );
  node(box, "h3", "How answers work");
  node(
    box,
    "p",
    "For 22 workflows, FrappeMind uses specialized weights to write a short overview from a selected topic. The steps, example, diagram and links come from curated guides. For supported calculations, a local calculator tracks order quantities, payments and warehouse balances from this conversation. The figures are estimates based on your entries. Use Reset figures to start another case. Use the sidebar to open Revision 5 separately. For specific lookups the original model uses one guide or field. The model often repeats learned wording. A reference label marks direct notes or a fallback.",
  );
  node(
    box,
    "p",
    "Search v16 sources covers 10,350 fields in 868 standard DocTypes, 437 Python API entries and 26 topic guides. The original 81 guides and manual links remain available. A v16 source label means the answer comes directly from indexed material. Semantic search compares the wording of questions and guides. List APIs are built from standard DocType fields. Try Qwen 0.5B downloads a separate experimental model on request. Its draft can contain errors. Follow-ups can reuse the last topic or DocType. This small model may misunderstand questions or give an incomplete answer.",
  );
  node(box, "h3", "Your data");
  node(
    box,
    "p",
    "Chats stay in this tab and disappear when you reload or close it. Use the download button to keep a Markdown copy. This app does not access your ERP records. Source links open external sites.",
  );
  if (ready && !workflowReady)
    node(
      box,
      "p",
      "The workflow weights are unavailable. Guided answers use reference summaries. Other answers still use FrappeMind.",
    );
  if (failure)
    node(
      box,
      "p",
      "The model could not load. Check your connection and select Retry. Use a recent browser with WebAssembly SIMD support.",
    );
  external(
    box,
    "MiniMind base model on GitHub",
    "https://github.com/jingyaogong/minimind",
  );
  const legal = node(box, "a", "Sources and licenses", "link");
  legal.href = "NOTICES.txt";
  legal.target = "_blank";
  legal.rel = "noopener noreferrer";
};
function fit() {
  input.style.height = "auto";
  input.style.height = Math.min(140, input.scrollHeight + 4) + "px";
  $("chars").textContent =
    input.value.length > 300 ? input.value.length + " / 400" : "";
  buttons();
}
function buttons() {
  $("send").disabled = !busy && (!input.value.trim() || (!ready && !failure));
  $("send").textContent = busy ? "Stop" : "Send";
  $("send").title = busy ? "Stop generating" : "Send message";
  $("send").setAttribute("aria-label", $("send").title);
  $("copyChat").disabled = $("export").disabled =
    !current?.turns.length || !!busy;
  $("erase").hidden = !conversations.length;
  $("scope").disabled = !!busy;
}
function scroll() {
  scrollBox.scrollTop = scrollBox.scrollHeight;
}
function changeChat(c) {
  lab.clearPending();
  if (busy) stop();
  current = c;
  thread.replaceChildren();
  input.value = "";
  $("scope").value = c?.scope || "All";
  app.classList.toggle("landing", !c?.turns.length);
  if (c) for (const t of c.turns) renderTurn(t);
  historyUI();
  fit();
  scroll();
  if (compact.matches) toggleMenu(false);
  else input.focus();
}
function historyUI() {
  const el = $("chats");
  el.replaceChildren();
  if (!conversations.length)
    node(
      el,
      "div",
      "Your conversations will appear here until you close or reload this tab.",
      "empty",
    );
  for (const c of conversations) {
    const row = node(
      el,
      "div",
      null,
      "chatLink" + (c === current ? " active" : ""),
    );
    const b = button(row, "", () => changeChat(c), "", "msg");
    b.title = c.title;
    node(b, "span", c.title);
    button(
      row,
      "",
      () => {
        conversations = conversations.filter((x) => x !== c);
        if (c === current) changeChat(conversations[0] || null);
        else {
          historyUI();
          buttons();
        }
      },
      "icon",
      "close",
      "Remove chat",
    );
  }
}
$("newChat").onclick = () => changeChat(null);
$("erase").onclick = () => {
  const box = modal("Clear this session?");
  node(
    box,
    "p",
    "This removes all conversations in this tab. Any chat files you downloaded will stay on your device.",
  );
  button(
    box,
    "Clear all chats",
    () => {
      conversations = [];
      changeChat(null);
      $("modal").close();
    },
    "link",
  );
};
async function copy(value) {
  try {
    await navigator.clipboard.writeText(value);
    notice("Copied");
  } catch {
    const field = node(document.body, "textarea");
    field.value = value;
    field.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {}
    field.remove();
    if (ok) notice("Copied");
    else {
      const box = modal("Copy text");
      node(
        box,
        "p",
        "Clipboard access is unavailable. The text is selected. Use your device’s Copy command.",
      );
      const field = node(box, "textarea");
      field.id = "manualCopy";
      field.readOnly = true;
      field.value = value;
      field.focus();
      field.select();
    }
  }
}
function fieldTable(p, rows) {
  const wrap = node(p, "div", null, "tablewrap");
  const filter = rows.length > 10 ? node(wrap, "input") : null;
  if (filter) {
    filter.placeholder = "Filter names, types and links";
    filter.setAttribute("aria-label", "Filter field definitions");
  }
  const table = node(wrap, "table");
  const draw = () => {
    table.replaceChildren();
    const head = node(table, "tr");
    ["Field", "Type", "Linked DocType"].forEach((t) => node(head, "th", t));
    for (const f of rows) {
      if (
        filter &&
        !f
          .slice(0, 4)
          .join(" ")
          .toLowerCase()
          .includes(filter.value.trim().toLowerCase())
      )
        continue;
      const line = node(table, "tr"),
        k = node(line, "td");
      node(k, "code", f[0]);
      if (f[4]) k.append(" *");
      if (f[1]) {
        node(k, "br");
        node(k, "small", f[1]);
      }
      node(line, "td", f[2]);
      node(line, "td", f[3] || "—");
    }
    if (table.rows.length === 1) {
      const row = node(table, "tr");
      node(row, "td", "No matching fields").colSpan = 3;
    }
  };
  if (filter) filter.oninput = draw;
  draw();
  if (rows.some((r) => r[4]))
    node(p, "small", "* Required in the standard definition.");
}
function browseSources(query = "") {
  const box = modal("Search v16 sources");
  const scope = $("scope").value;
  node(
    box,
    "p",
    (scope === "All" ? "ERPNext and Frappe" : scope) +
      " · Includes standard fields, Python signatures and reference guides. Change the product under the chat box to narrow the search.",
  );
  const search = node(box, "input", null, "ref-input");
  search.type = "search";
  search.maxLength = 150;
  search.placeholder = "Try Sales Order status or frappe.db.exists";
  search.setAttribute("aria-label", "Search reference material");
  search.value = query;
  const results = node(box, "div", null, "ref-results");
  results.setAttribute("aria-live", "polite");
  const refresh = () => {
    results.replaceChildren();
    const rows = v16.search(search.value, scope);
    if (!rows.length)
      node(
        results,
        "p",
        "No matching source. Try a shorter name or a different product.",
      );
    for (const r of rows) {
      const row = node(results, "div", null, "ref-result");
      node(row, "small", r.product + " · " + r.kind);
      button(
        row,
        r.title,
        () => {
          if (busy || (!ready && !failure)) {
            notice("Wait for the current operation to finish.");
            return;
          }
          $("modal").close();
          if (compact.matches) toggleMenu(false);
          send(
            r.kind === "DocType" ? "Show the fields for " + r.title : r.title,
            r.id,
          );
        },
        "ref-title",
        "forward",
      );
      if (r.kind === "DocType")
        node(row, "p", r.fields.length + " indexed fields");
      else node(row, "p", r.signature || r.text);
    }
  };
  search.oninput = refresh;
  refresh();
  search.focus();
}
$("openSources").onclick = $("searchSources").onclick = () =>
  browseSources(input.value);
function showEvidence(t) {
  const d = getDoc(t.docId);
  if (!d) return;
  const box = modal(d.title);
  node(box, "p", d.product + " · " + d.group + " · " + d.kind);
  if (d.answer) node(box, "p", d.answer);
  if (d.fields?.length) fieldTable(box, t.field ? [t.field] : d.fields);
  if (t.code) node(box, "pre", t.code);
  external(
    box,
    d.kind === "DocType" ? "Open pinned v16 source" : "Open official manual",
    d.url,
  );
}
function toText(t) {
  const parts = [primaryText(t)];
  if (t.draft)
    parts.push(
      "### Qwen 0.5B · experimental draft",
      t.draftWarning || "",
      t.draft,
    );
  return parts.join("\n\n");
}
function primaryText(t) {
  if (t.mode === "Stopped") return t.text;
  if (t.ref)
    return [
      t.ref.title,
      t.text,
      t.ref.signature,
      t.code &&
        "\n" +
          String.fromCharCode(96).repeat(3) +
          "python\n" +
          t.code +
          "\n" +
          String.fromCharCode(96).repeat(3),
      t.diagramRequested && graphMarkdown(t),
      t.ref.url,
      t.ref.manualURL,
    ]
      .filter(Boolean)
      .join("\n\n");
  if (t.lessonKey) return lessonText(t);
  const d = getDoc(t.docId);
  return [
    t.stepName,
    t.text,
    t.api &&
      "\nBuilt-in REST\n\n~~~http\nGET " +
        t.api.url +
        "\n~~~\n\nCustom endpoint\n\n~~~http\nGET " +
        t.api.method +
        "\n~~~",
    t.api &&
      "Database API — https://docs.frappe.io/framework/user/en/api/database",
    ...(t.schemaRefs || []).map(
      (id) => getDoc(id).title + " — " + getDoc(id).url,
    ),
    t.stepBody !== t.text ? t.stepBody : "",
    t.diagramRequested && mermaidText(t) ? graphMarkdown(t) : "",
    t.steps && d?.answer && t.text !== d.answer ? "\n" + d.answer : "",
    t.code ? "\n```\n" + t.code + "\n```" : "",
    t.table && d
      ? d.fields
          .filter((f) => !t.required || f[4])
          .map((f) => f.slice(0, 4).filter(Boolean).join(" · "))
          .join("\n")
      : "",
    d ? "\n" + d.title + " — " + d.url : "",
  ]
    .filter(Boolean)
    .join("\n");
}
function renderTurn(t) {
  const box = node(thread, "div", null, "turn");
  node(box, "div", t.question, "question");
  const line = node(box, "div", null, "byline");
  icon(node(line, "span", null, "logo"), "mark");
  node(line, "span", "FrappeMind");
  const label = node(line, "small", t.mode),
    body = node(box, "div", null, "body"),
    response = node(body, "div", t.text || "Retrieving context", "response");
  if (!t.done) response.classList.add("working");
  const ui = { box, body, response, label };
  if (t.done) finishUI(t, ui);
  return ui;
}
function finishUI(t, ui) {
  renderAnswer(t, ui);
  if (t.moreSources?.length && t.mode !== "Stopped") {
    const alternatives = node(ui.body, "details", null, "references");
    node(alternatives, "summary", "Other possible matches");
    for (const r of t.moreSources)
      button(alternatives, r.title, () => send(r.title, r.id), "link");
  }
  if (t.draft) lab.drawDraft(t, ui.body);
  else if (t === current?.turns.at(-1)) lab.compare(t, ui.body);
}
function renderAnswer(t, ui) {
  const d = getDoc(t.docId);
  ui.label.textContent = t.mode;
  ui.response.textContent = t.text;
  ui.response.className = "response";
  if (t.ref) {
    ui.body.prepend(node(ui.body, "h3", t.ref.title, "lesson-title"));
    if (t.ref.signature) node(ui.body, "pre", t.ref.signature);
  }
  if (t.lessonKey && t.mode !== "Stopped") {
    renderLesson(t, ui);
    return;
  }
  if (t.stepName && t.mode !== "Stopped") {
    ui.body.prepend(node(ui.body, "h3", t.stepName, "lesson-title"));
    if (t.stepBody !== t.text) node(ui.body, "p", t.stepBody, "lesson-tip");
  }
  if (t.mode !== "Stopped" && t.diagramRequested && mermaidText(t))
    renderGraph(ui.body, t);
  if (t.table && d?.fields?.some((f) => !t.required || f[4]))
    fieldTable(
      ui.body,
      d.fields.filter((f) => !t.required || f[4]),
    );
  if (t.api) {
    for (const [label, url] of [
      ["Built-in REST request", t.api.url],
      ["Custom endpoint after installation", t.api.method],
    ]) {
      const bar = node(ui.body, "div", null, "snippet");
      node(bar, "span", label);
      button(bar, "Copy URL", () => copy(url), "link", "copy");
      node(ui.body, "pre", "GET " + url);
    }
  }
  if (t.code) {
    const bar = node(ui.body, "div", null, "snippet");
    node(
      bar,
      "span",
      t.api ? "Python · my_app/api.py" : "Reference example · adapt before use",
    );
    button(bar, "Copy code", () => copy(t.code), "link", "copy");
    node(ui.body, "pre", t.code);
  }
  if (t.schemaRefs) {
    const section = node(ui.body, "details", null, "references");
    node(section, "summary", "Fields checked against v16");
    for (const id of t.schemaRefs) {
      const d = getDoc(id);
      external(section, d.title, d.url);
    }
  }
  if (t.ref) {
    const foot = node(ui.body, "div", null, "foot");
    external(foot, "v16 source", t.ref.url);
    if (t.ref.manualURL) external(foot, "Manual", t.ref.manualURL);
    button(
      foot,
      "Search sources",
      () => browseSources(t.ref.title),
      "link",
      "search",
    );
    button(foot, "", () => copy(toText(t)), "icon", "copy", "Copy answer");
    const related = {
      reorder: ["projection", "reserve"],
      projection: ["reorder", "reserve"],
      reserve: ["countBlocked", "projection"],
      countBlocked: ["reserve"],
      transit: ["putaway"],
      duplicateJob: ["commitJob"],
      commitJob: ["duplicateJob", "callback"],
      callback: ["commitJob", "savepoint"],
      savepoint: ["callback"],
      changed: ["direct", "reload"],
      bulk: ["direct"],
      cached: ["reload"],
      pluck: ["perms"],
      perms: ["pluck"],
    };
    const hints = node(ui.body, "div", null, "hints");
    for (const key of related[t.ref.key] || []) {
      const r = v16.notes.find((n) => n.key === key);
      button(hints, r.title, () => send(r.title, r.id));
    }
    if (t.tableId)
      button(hints, "View " + d.title + " fields", () =>
        send("Show the fields for " + d.title, d.id),
      );
    return;
  }
  if (!t.api && d?.answer && d.answer !== t.text) {
    const detail = node(ui.body, "details");
    detail.open = !!t.steps;
    node(
      detail,
      "summary",
      d.product === "ERPNext" ? "Workflow details" : "Reference notes",
    );
    node(detail, "p", d.answer);
  }
  const foot = node(ui.body, "div", null, "foot");
  if (t.api) {
    external(foot, "REST API", d.url);
    external(
      foot,
      "Database API",
      "https://docs.frappe.io/framework/user/en/api/database",
    );
  } else if (d) {
    button(foot, "1 · " + d.title, () => showEvidence(t), "source");
    external(foot, d.kind === "DocType" ? "Source" : "Manual", d.url);
  }
  button(foot, "", () => copy(toText(t)), "icon", "copy", "Copy answer");
  if (t.mode === "Stopped")
    button(foot, "Try again", () => send(t.question), "link");
  const hints = node(ui.body, "div", null, "hints");
  if (t.mode === "Stopped" || t.api) return;
  if (t.memory && t.clarify)
    button(hints, "Reset figures", () => send("Reset figures"));
  if (t.origin) {
    if (t.stepIndex + 1 < lessons[t.origin].steps.length)
      button(hints, "Next step", () =>
        send(
          "Explain step " + (t.stepIndex + 2),
          "step/" + t.origin + "/" + (t.stepIndex + 1),
        ),
      );
    recipeHints(hints, [t.origin]);
  }
  if (t.related)
    recipeHints(
      hints,
      t.related.filter((k) => k !== t.origin),
    );
  if (t.greeting)
    recipeHints(hints, ["stock", "sales", "productionapp", "integration"]);
  if (d?.kind === "Guide" && !t.field) {
    if (!t.diagramRequested && t.chart)
      button(hints, "Show diagram", () => send("Show diagram for this"));
    if (!t.diagramRequested && !t.chart && diagramFor(t))
      button(hints, "Show diagram", () =>
        send("Show a diagram for " + d.title, d.id),
      );
    const k = parentKey(d.id);
    if (k && k !== t.origin) recipeHints(hints, [k]);
  }
  for (let id of t.options || []) {
    const opt = getDoc(id);
    if (opt)
      button(hints, opt.title, () => send("Tell me about " + opt.title, id));
  }
  if (
    t.tableId &&
    !t.table &&
    d?.kind === "Guide" &&
    getDoc(t.tableId)?.fields?.length &&
    ($("scope").value === "All" ||
      getDoc(t.tableId).product === $("scope").value)
  )
    button(hints, "View " + getDoc(t.tableId).title + " fields", () =>
      send("Show the fields for " + getDoc(t.tableId).title, t.tableId),
    );
}
function chatMarkdown() {
  return (
    "# FrappeMind Chat · Frappe and ERPNext v16\n\n" +
    current.turns
      .map((t) => "## " + t.question + "\n\n" + t.mode + "\n\n" + toText(t))
      .join("\n\n")
  );
}
$("copyChat").onclick = () => {
  if (current?.turns.length && !busy) return copy(chatMarkdown());
};
$("export").onclick = () => {
  if (!current) return;
  const str = chatMarkdown();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([str], { type: "text/markdown" }));
  link.download = "FrappeMind-chat.md";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
};
function finalize(text, mode) {
  if (!busy) return;
  const { turn, ui } = busy;
  turn.text = text;
  turn.done = true;
  turn.mode = mode;
  busy = null;
  finishUI(turn, ui);
  buttons();
  scroll();
  if (ui.box.offsetHeight > scrollBox.clientHeight - 30)
    ui.box.scrollIntoView({ block: "start" });
}
function backup(why) {
  const t = busy.turn,
    d = getDoc(t.docId);
  if (t.lessonKey) {
    finalize(lessons[t.lessonKey].context, "Reference · guided steps");
    return;
  }
  finalize(
    t.field
      ? "Indexed field " +
          t.field[0] +
          " · " +
          t.field[2] +
          (t.field[3] ? " → " + t.field[3] : "")
      : d?.answer || "Please rephrase your question.",
    why,
  );
}
function stop() {
  if (!busy) return;
  worker?.postMessage({ type: "stop" });
  finalize("Generation stopped.", "Stopped");
}
function send(question, force) {
  if (!question.trim() || busy) return;
  if (!ready && !failure) {
    input.value = question;
    fit();
    notice("Your question is ready. Press Send when the model loads.");
    return;
  }
  if (!current) {
    current = { title: question, turns: [], scope: $("scope").value };
    conversations.unshift(current);
  }
  current.scope = $("scope").value;
  app.classList.remove("landing");
  lab.clearPending();
  const prev = current.turns.at(-1),
    plan = force?.startsWith("step/")
      ? planTurn(question, { lessonKey: force.split("/")[1] }, current.scope)
      : smart.route(question, prev, current.scope, force);
  const turn = {
    ...plan,
    comparisonSource: smart.evidence(plan),
    moreSources:
      !force &&
      !plan.lessonKey &&
      !plan.api &&
      !plan.ref &&
      smart.evidence(plan)
        ? semantic
            .rank(question, current.scope)
            .filter((r) => r.id !== plan.docId && r.score > 0.45 && r.hits >= 2)
            .slice(0, 2)
        : [],
    question,
    docId: plan.docId || plan.source,
    tableId: plan.tableId,
    mode: plan.mode,
    code: plan.code,
    steps: plan.steps,
    field: plan.field,
    table: plan.table,
    required: plan.required,
    options: plan.options,
    text: plan.text || "",
    done: !!plan.text,
  };
  current.turns.push(turn);
  historyUI();
  const ui = renderTurn(turn);
  input.value = "";
  fit();
  scroll();
  if (turn.done) {
    buttons();
    ui.box.scrollIntoView({ block: "start" });
    return;
  }
  const id = ++serial;
  busy = { id, ui, turn };
  buttons();
  if (failure || (turn.lessonKey && !workflowReady)) {
    backup("Reference · model unavailable");
    return;
  }
  const d = getDoc(plan.docId);
  worker.postMessage({
    type: "ask",
    id,
    question,
    title: plan.title || d.title,
    workflow: !!plan.lessonKey,
    context: plan.context,
  });
}
function engineFailure() {
  failure = true;
  ready = false;
  $("state").className = "error";
  $("state").querySelector("span").textContent = "Reference only";
  buttons();
  if (busy) backup("Reference · model unavailable");
  $("loading").hidden = false;
  $("retry").hidden = false;
  $("loadBar").hidden = true;
  $("loadLabel").textContent = "Model unavailable. Showing reference answers.";
  notice("Check your connection or try a recent browser.");
}
function onWorker({ data: m }) {
  if (m.ready) {
    workflowReady = !!m.workflow;
    $("loading").hidden = true;
    ready = true;
    $("state").className = "ready";
    $("state").querySelector("span").textContent = "64M local";
    buttons();
    return;
  }
  if (m.error && !m.id) {
    engineFailure();
    return;
  }
  if (!busy || busy.id !== m.id) return;
  const { turn: t, ui } = busy;
  if (m.error) {
    backup("Reference · model limit");
    return;
  }
  if (m.progress) {
    ui.response.textContent = "Reading " + (t.title || getDoc(t.docId).title);
    return;
  }
  if (m.text && !m.done) {
    ui.response.textContent = "Writing a local answer…";
  }
  if (!m.done) return;
  if (t.lessonKey) {
    if (!m.ended || !verifiedSummary(t.lessonKey, m.text)) {
      backup("Reference · guided steps");
      return;
    }
    finalize(m.text, "64M summary · guided steps");
    return;
  }
  const d = getDoc(t.docId);
  if (t.field) {
    const [n, , k, to] = t.field;
    const expected =
      "The field " +
      n +
      " has type " +
      k +
      "." +
      (to ? " It links to " + to + "." : "");
    if (expected !== m.text) {
      backup("Reference · field definition");
      return;
    }
  } else {
    const evidence = (
      d.title +
      " " +
      d.answer +
      " " +
      d.code +
      " " +
      d.tags.join(" ")
    ).toLowerCase();
    const claims =
      m.text.match(/\b(?:[a-z]+\.)+[a-z_]+\b|\b[a-z]+_\w+\b/g) || [];
    if (claims.some((c) => !hasTerm(normalized(evidence), c))) {
      backup("Reference · API check");
      return;
    }
  }
  if (
    !m.ended ||
    m.text.length < 10 ||
    /(.{10,})\1\1|[\u4e00-\u9fff]|�/.test(m.text)
  ) {
    backup("Reference · incomplete answer");
    return;
  }
  finalize(m.text, "64M · local answer");
}
$("composer").onsubmit = (e) => {
  e.preventDefault();
  if (busy) stop();
  else send(input.value.trim());
};
input.oninput = fit;
input.onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    if (!busy) send(input.value.trim());
  }
};
for (const [key, label, q] of examples) {
  const b = button(
    $("examples"),
    label,
    () => {
      $("scope").value = "All";
      send(q);
    },
    "",
    key,
  );
  b.title = q;
}

const semanticReady = semantic
  .load()
  .then(() => true)
  .catch(() => {
    notice("Semantic search unavailable. Using standard lookup.");
    return false;
  });
