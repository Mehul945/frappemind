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
  const box = modal("FrappeMind 64M · Revision 7");
  node(
    box,
    "p",
    "Choose Fine-tuned 64M to test the updated weights, or Original 64M to try the same question with the Revision 2 base weights. Both run locally with the same settings.",
  );
  node(
    box,
    "p",
    "The model sees only the current question. It has no search index, access to your ERP system or memory of previous messages. On our 16 new test questions it repeated learned answers word for word. Three were about the wrong workflow. It can also invent details. Check its answers before using them.",
  );
  node(
    box,
    "p",
    "Switching models keeps this tab’s chat history. Use Copy chat to save both answers before reloading.",
  );
  const download = button(
    box,
    "Download fine-tuned weights · 64 MB",
    async () => {
      download.disabled = true;
      try {
        const buffer = await checkpointBytes(true, (n, total) => {
          download.textContent =
            n === total
              ? "Verifying weights…"
              : "Preparing weights · " + Math.floor((100 * n) / total) + "%";
        });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob([buffer], { type: "application/octet-stream" }),
        );
        link.download = "FrappeMind-64M-R7.bin";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      } catch (e) {
        notice(e.message);
      } finally {
        download.disabled = false;
        download.textContent = "Download fine-tuned weights · 64 MB";
      }
    },
    "link",
  );
  download.id = "downloadWeights";
  node(
    box,
    "p",
    "The .bin file uses FrappeMind’s packed int8 format for the local WebAssembly engine.",
  );
  const legal = node(box, "a", "Sources and licenses", "link");
  legal.href = "NOTICES.txt";
  legal.target = "_blank";
  legal.rel = "noopener";
};
function fit() {
  input.style.height = "auto";
  input.style.height = Math.min(140, input.scrollHeight + 4) + "px";
  $("chars").textContent =
    input.value.length > 300 ? input.value.length + " / 400" : "";
  buttons();
}
function buttons() {
  $("send").disabled = !busy && (!input.value.trim() || !ready);
  $("send").textContent = busy ? "Stop" : "Send";
  $("send").title = busy ? "Stop generating" : "Send message";
  $("send").setAttribute("aria-label", $("send").title);
  $("copyChat").disabled = $("export").disabled =
    !current?.turns.length || !!busy;
  $("erase").hidden = !conversations.length;
  $("scope").disabled = !!busy || (!ready && !failure);
}
function scroll() {
  scrollBox.scrollTop = scrollBox.scrollHeight;
}
function changeChat(c) {
  if (busy) stop();
  current = c;
  thread.replaceChildren();
  input.value = "";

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
function renderTurn(t) {
  const box = node(thread, "div", null, "turn");
  node(box, "div", t.question, "question");
  const line = node(box, "div", null, "byline");
  icon(node(line, "span", null, "logo"), "mark");
  node(line, "span", "FrappeMind");
  const label = node(line, "small", t.mode),
    body = node(box, "div", null, "body"),
    response = node(body, "div", t.text || "Generating", "response");
  if (!t.done) response.classList.add("working");
  const ui = { box, body, response, label };
  if (t.done) finishUI(t, ui);
  return ui;
}
function finishUI(t, ui) {
  ui.label.textContent = t.mode;
  ui.response.classList.remove("working");
  ui.response.textContent = t.text;
  const foot = node(ui.body, "div", null, "foot");
  if (t.text) button(foot, "Copy answer", () => copy(t.text), "", "copy");
  button(
    foot,
    "Use question again",
    () => {
      input.value = t.question;
      fit();
      input.focus();
    },
    "",
    "msg",
  );
  if (t.count)
    node(
      foot,
      "small",
      t.count + " tokens · " + (t.time / 1000).toFixed(1) + " s",
      "push",
    );
}
function chatMarkdown() {
  return (
    "# FrappeMind Chat · Revision 7 · No retrieval\n\n" +
    current.turns
      .map((t) => "## " + t.question + "\n\n" + t.mode + "\n\n" + t.text)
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
function stop() {
  if (!busy) return;
  worker.postMessage({ type: "stop" });
  finalize(busy.turn.text, busy.turn.mode + " · Stopped");
}
function send(question) {
  if (!question || busy || !ready) return;
  if (!current) {
    current = { title: question, turns: [] };
    conversations.unshift(current);
    app.classList.remove("landing");
    historyUI();
  }
  const id = ++serial;
  const turn = {
    question,
    mode: $("scope").selectedOptions[0].textContent,
    text: "",
    done: false,
  };
  current.turns.push(turn);
  busy = { turn, id, ui: renderTurn(turn) };
  input.value = "";
  fit();
  scroll();
  worker.postMessage({ type: "ask", id, question });
}
function state(name, cls = "") {
  $("state").className = cls;
  $("state").querySelector("span").textContent = name;
}
function failed(error) {
  failure = true;
  ready = false;
  if (busy) finalize(busy.turn.text, busy.turn.mode + " · Interrupted");
  state("Unavailable", "error");
  $("loading").hidden = false;
  $("loadLabel").textContent =
    error?.message || "Model unavailable on this device.";
  $("retry").hidden = false;
  $("loadBar").hidden = true;
  worker?.terminate();
  worker = null;
  buttons();
}
function receive({ data: m }) {
  if (m.ready) {
    ready = true;
    state("64M ready", "ready");
    $("loading").hidden = true;
    buttons();
    return;
  }
  if (m.error && m.id === undefined) {
    failed(new Error(m.error));
    return;
  }
  if (!busy || m.id !== busy.id) return;
  const { ui, turn } = busy;
  if (m.error) {
    finalize("", turn.mode + " · " + m.error);
    return;
  }
  if (m.done) {
    turn.count = m.count;
    turn.time = m.time;
    finalize(
      m.text,
      turn.mode +
        (!m.text ? " · Empty output" : m.ended ? "" : " · Incomplete"),
    );
  } else if (m.text) {
    turn.text = m.text;
    ui.response.classList.remove("working");
    ui.response.textContent = m.text;
    scroll();
  }
}
async function loadWeights() {
  if (busy) return;
  worker?.terminate();
  worker = null;
  ready = false;
  failure = false;
  state("Loading 64M");
  $("loadBar").hidden = $("loading").hidden = false;
  $("retry").hidden = true;
  $("loadLabel").textContent = "Loading weights…";
  $("loadBar").value = 0;
  buttons();
  try {
    const buffer = await checkpointBytes(
      $("scope").value === "tuned",
      (n, total) => {
        $("loadLabel").textContent =
          n === total
            ? "Verifying weights…"
            : "Loading weights · " + Math.floor((100 * n) / total) + "%";
        $("loadBar").max = total;
        $("loadBar").value = n;
      },
    );
    const url = URL.createObjectURL(
      new Blob(["(" + directWorker.toString() + ")()"], {
        type: "text/javascript",
      }),
    );
    try {
      worker = new Worker(url);
    } finally {
      URL.revokeObjectURL(url);
    }
    worker.onmessage = receive;
    worker.onerror = failed;
    worker.postMessage({ type: "init", buffer }, [buffer]);
  } catch (err) {
    failed(err);
  }
}
for (const [key, label, q] of [
  ["bill", "Set up a tax template", "How do I set up tax templates?"],
  ["stock", "Use a Pick List", "How do I use a Pick List for delivery?"],
  ["db", "Create an account", "How do I set up an account in ERPNext?"],
  ["code", "List active customers", "Create api to list active customers"],
]) {
  const b = button(
    $("examples"),
    label,
    () => {
      input.value = q;
      fit();
      input.focus();
    },
    "",
    key,
  );
  b.title = q;
  icon(b, "forward");
}
$("scope").onchange = $("retry").onclick = loadWeights;
changeChat(null);
loadWeights();
