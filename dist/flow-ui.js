"use strict";
// Charts use reviewed labels and formatted numeric values. Never interpolate a prompt or model text.
let graphSequence = 0,
  mermaidLoading = null;
function getMermaid() {
  if (!mermaidLoading)
    mermaidLoading = new Promise((resolve, reject) => {
      function initialize() {
        try {
          window.mermaid.initialize({
            startOnLoad: false,
            securityLevel: "strict",
            suppressErrorRendering: true,
            htmlLabels: false,
            theme: "base",
            fontFamily: "system-ui, sans-serif",
            themeVariables: {
              fontFamily: "system-ui, sans-serif",
              fontSize: "14px",
              primaryColor: "#e6f6ef",
              primaryBorderColor: "#408b78",
              primaryTextColor: "#0f4137",
              lineColor: "#46736d",
              tertiaryColor: "#fff1d8",
              secondaryColor: "#f8f2df",
              edgeLabelBackground: "#ffffff",
              background: "#ffffff",
            },
            flowchart: {
              htmlLabels: false,
              useMaxWidth: false,
              curve: "basis",
              nodeSpacing: 18,
              rankSpacing: 30,
              padding: 9,
              wrappingWidth: 160,
            },
          });
          resolve(window.mermaid);
        } catch (err) {
          reject(err);
        }
      }
      if (window.mermaid) {
        initialize();
        return;
      }
      const script = document.createElement("script");
      script.src = "mermaid.min.js";
      script.async = true;
      script.onload = initialize;
      script.onerror = () => {
        mermaidLoading = null;
        reject(Error("Unable to load diagram renderer"));
      };
      document.head.append(script);
    });
  return mermaidLoading;
}
function graphMarkdown(t) {
  const ticks = String.fromCharCode(96).repeat(3);
  return ticks + "mermaid\n" + mermaidText(t) + "\n" + ticks;
}
function renderGraph(parent, t) {
  const graph = mermaidText(t);
  if (!graph) return;
  const title = (lessons[t.lessonKey] || getDoc(t.docId)).title;
  const fig = node(parent, "figure", null, "process-chart");
  const bar = node(fig, "figcaption");
  node(bar, "strong", "Flowchart");
  const switcher = button(
    bar,
    "Mermaid code",
    () => toggle(!canvas.hidden),
    "link",
  );
  const zoom = button(
    bar,
    "Enlarge",
    () => {
      const big = canvas.classList.toggle("larger");
      zoom.textContent = big ? "Fit" : "Enlarge";
      zoom.setAttribute("aria-pressed", String(big));
    },
    "link",
  );
  zoom.hidden = true;
  button(bar, "Copy Mermaid", () => copy(graph), "link", "copy");
  const canvas = node(fig, "div", "Drawing the workflow…", "process-canvas");
  const raw = node(fig, "pre", graph);
  raw.hidden = true;
  const toggle = (code) => {
    canvas.hidden = code;
    raw.hidden = !code;
    switcher.textContent = code ? "Diagram" : "Mermaid code";
    zoom.hidden = code || !canvas.querySelector("svg");
  };
  getMermaid()
    .then(async (m) => {
      if (!fig.isConnected) return;
      const { svg } = await m.render("workflowChart" + ++graphSequence, graph);
      const output = new DOMParser().parseFromString(
        svg,
        "image/svg+xml",
      ).documentElement;
      if (output.localName !== "svg") throw Error("Invalid chart");
      output.setAttribute("role", "img");
      output.setAttribute(
        "aria-label",
        title + " workflow. See the steps or Mermaid code for text.",
      );
      const width = Number.parseFloat(output.getAttribute("width"));
      if (Number.isFinite(width))
        canvas.style.setProperty("--chart-width", width + "px");
      canvas.replaceChildren(document.importNode(output, true));
      zoom.hidden = canvas.hidden;
    })
    .catch(() => {
      node(
        bar,
        "span",
        "Diagram unavailable. Use the Mermaid code.",
        "chart-error",
      );
      toggle(true);
      switcher.hidden = true;
    });
}
function recipeHints(parent, keys) {
  for (const k of keys) {
    const l = lessons[k];
    if (l && flowScope(k, $("scope").value))
      button(parent, l.title, () =>
        send("Walk me through " + l.title, "workflow/" + k),
      );
  }
}
function lessonText(t) {
  const l = lessons[t.lessonKey];
  const rows = ["### " + l.title];
  if (t.work)
    rows.push(
      t.scenario,
      t.work.lines
        .map(([label, value]) => "- **" + label + "**  " + value)
        .join("\n"),
    );
  rows.push(t.text);
  if (!t.compactAnswer) {
    rows.push(
      l.steps
        .map(([id, title, body], i) => i + 1 + ". **" + title + "**. " + body)
        .join("\n"),
    );
    if (!t.work && !t.omitExample)
      rows.push(
        "**" +
          (t.scenario ? "Your figures" : "Worked example") +
          "**\n\n" +
          (t.scenario || l.example),
        l.tip,
      );
    if (t.work || t.omitExample) rows.push(l.tip);
    if (!t.noDiagram) rows.push(graphMarkdown(t));
  }
  rows.push(
    "**Sources**\n\n" +
      l.refs
        .map(guide)
        .map((d) => "- [" + d.title + "](" + d.url + ")")
        .join("\n"),
  );
  return rows.join("\n\n");
}
function renderLesson(t, ui) {
  const l = lessons[t.lessonKey];
  const title = node(ui.body, "h3", l.title, "lesson-title");
  ui.body.prepend(title);
  if (t.work) {
    const box = node(ui.body, "section", null, "solution");
    const head = node(box, "div", null, "solve-header");
    node(
      head,
      "strong",
      t.beforeCase && t.memory?.kind === t.beforeCase.kind
        ? "Calculation in this chat"
        : "Calculated from your figures",
    );
    button(head, "Reset figures", () => send("Reset figures"), "link");
    node(box, "div", t.scenario, "solution-value");
    const rows = node(box, "dl");
    for (const [label, value] of t.work.lines) {
      const line = node(rows, "div");
      node(line, "dt", label);
      node(line, "dd", value);
    }
    ui.body.insertBefore(box, ui.response);
  }
  if (t.omitExample)
    node(
      ui.body,
      "p",
      "I could not verify all the figures in this question. The steps below are general guidance.",
      "calc-warning",
    );
  function steps(parent) {
    const list = node(parent, "ol", null, "steps");
    for (const [id, name, body] of l.steps) {
      const item = node(list, "li");
      node(item, "strong", name);
      node(item, "span", body);
      const ref = guide(id);
      if (ref) external(item, ref.title, ref.url);
    }
  }
  function example(parent) {
    const box = node(parent, "div", null, "scenario");
    node(box, "strong", t.scenario ? "Using your figures" : "Worked example");
    node(box, "div", t.scenario || l.example);
  }
  if (!t.compactAnswer) {
    const firstExample = t.focus === "example" || t.scenario;
    const firstChart = t.focus === "diagram" && !t.noDiagram;
    if (firstExample && !t.work && !t.omitExample) example(ui.body);
    if (firstChart) renderGraph(ui.body, t);
    let expanded = ui.body;
    if (firstExample || firstChart) {
      expanded = node(ui.body, "details");
      node(
        expanded,
        "summary",
        "Walk through all " + l.steps.length + " steps",
      );
    }
    steps(expanded);
    if (!firstExample && !t.omitExample) example(expanded);
    node(expanded, "p", l.tip, "lesson-tip");
    if (!firstChart && !t.noDiagram)
      renderGraph(t.chart ? ui.body : expanded, t);
  }
  const sources = node(ui.body, "details", null, "references");
  node(sources, "summary", l.refs.length + " source links");
  for (const ref of l.refs) {
    const d = guide(ref);
    external(sources, d.title, d.url);
  }
  const foot = node(ui.body, "div", null, "foot");
  button(foot, "Copy answer", () => copy(toText(t)), "link", "copy");
  if (t.compactAnswer || t.noDiagram)
    button(
      foot,
      "Full walkthrough with diagram",
      () => send("Show the full workflow", "workflow/" + l.key),
      "link",
    );
  const hints = node(ui.body, "div", null, "hints");
  if (t.work) {
    const demo =
      t.memory.kind === "invoice"
        ? "Paid another 500"
        : t.memory.kind === "sale"
          ? "What is the remaining balance?"
          : t.memory.kind === "stock"
            ? "Received 10 more units"
            : null;
    if (demo)
      button(hints, "Try a follow-up", () => {
        input.value = demo;
        fit();
        input.focus();
      });
  }
  recipeHints(hints, l.next);
}
