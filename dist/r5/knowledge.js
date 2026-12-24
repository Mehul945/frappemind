"use strict";
// Shared by the browser and the local model evaluation. Keep navigation,
// calculations and personal-data refusals separate from reference retrieval.
const v16 = (() => {
  const url = (path) => {
    const repo = path.split("/")[0];
    return (
      "https://github.com/frappe/" +
      repo +
      "/blob/" +
      sourcePins[repo] +
      "/" +
      path
    );
  };
  const tablesByName = new Map(KB.tables.map((t) => [t.nt, t]));
  let fieldCount = 0;
  for (const [title, group, path, fields] of [
    ...erpnextTables,
    ...frappeTables,
  ]) {
    const t = tablesByName.get(normalized(title));
    if (!t) throw new Error("Unknown DocType " + title);
    Object.assign(t, { title, group, fields, url: url(path) });
    // Keep the original guide and DocType scoring. New field names are
    // resolved directly against the named owner, and indexed in Search.
    fieldCount += fields.length;
  }
  const inScope = (r, scope) => scope === "All" || r.product === scope;
  const common = new Set(
    "a an and are as at be by can do does for from give how i if in into is it me my of on or our show tell that the this to us use using v16 what when where which with you".split(
      " ",
    ),
  );
  const terms = (s) =>
    normalized(s)
      .split(" ")
      .filter((t) => t && !common.has(t));
  // Common workflow language where the user may not know the DocType name.
  // Require a pair of concepts to avoid matching "kit", "undo" or "truck" alone.
  const alternatives = {
    reorder: [
      ["material request", "material requests", "restock", "restocking"],
      [
        "automatic",
        "automatically",
        "scheduled",
        "scheduler",
        "minimum",
        "threshold",
      ],
    ],
    bundle: [
      ["kit", "kits", "combo", "pack", "bundle"],
      ["sell", "selling", "sales", "components", "parts", "inventory", "stock"],
    ],
    transit: [
      ["in route", "en route", "on the road", "truck", "in transport"],
      [
        "goods",
        "stock",
        "inventory",
        "branch",
        "warehouse",
        "dispatch",
        "receipt",
        "arrive",
      ],
    ],
    savepoint: [
      ["undo", "roll back", "rollback", "revert"],
      [
        "one row",
        "failed row",
        "one insert",
        "single row",
        "one record",
        "partial",
        "part of",
        "only one",
        "partially",
      ],
    ],
    variants: [
      ["colour", "size", "color", "sizes", "colours", "colors"],
      [
        "template",
        "variant",
        "variants",
        "separate items",
        "one item",
        "one design",
      ],
    ],
    terms: [
      ["installments", "instalments", "milestones"],
      ["invoice", "payment", "portion", "percent", "percentage"],
    ],
    changed: [
      ["previous", "old", "original", "prior"],
      ["validate", "validation", "before saving", "before save", "on update"],
    ],
    duplicateJob: [
      ["job", "worker", "task", "enqueue"],
      [
        "already running",
        "already queued",
        "once",
        "multiple times",
        "double click",
      ],
    ],
    pluck: [
      ["flat", "one column", "single column"],
      ["get list", "array", "names", "list", "query"],
    ],
  };
  const notes = referenceNotes.map((n) => ({
    ...n,
    id: "note/" + n.key,
    kind: "Guide",
    url: url(n.path),
    manualURL: n.manual ? "https://docs.frappe.io/erpnext/" + n.manual : null,
  }));
  const methods = pythonAPI.map(([name, args, text, path]) => ({
    id: "api/" + name,
    kind: "Python",
    product: "Frappe",
    title: name,
    text,
    signature: name + "(" + args + ")",
    url: url(path),
  }));
  const sources = [...notes, ...methods];
  const byId = new Map(sources.map((d) => [d.id, d]));
  const schema = KB.tables.filter((t) => t.fields.length);
  const fields = new Map();
  function fieldRecord(table, f) {
    const [
      name,
      label,
      type,
      target,
      required,
      help,
      choices,
      readOnly,
      conditional,
    ] = f;
    const text = [
      table.title +
        "." +
        name +
        (label && normalized(label) !== normalized(name)
          ? " (" + label + ")"
          : "") +
        " has type " +
        type +
        ".",
      target &&
        (type === "Dynamic Link"
          ? "The target DocType comes from the " + target + " field."
          : type === "Link"
            ? "It links to " + target + "."
            : "Its child DocType is " + target + "."),
      choices && "Standard options are " + choices + ".",
      required
        ? "It is required in the standard definition."
        : conditional
          ? "A condition controls when this field is mandatory."
          : "It is not marked unconditionally required.",
      readOnly ? "The standard field is read-only." : "",
      help,
    ]
      .filter(Boolean)
      .join(" ");
    return {
      id: "field/" + table.id + "/" + name,
      kind: "Field",
      title: table.title + " · " + name,
      product: table.product,
      url: table.url,
      tableId: table.id,
      field: f,
      text,
    };
  }
  // Store postings by token. Title and exact identifier matches rank ahead
  // of explanatory text. Fewer results for a token give it higher weight.
  const postings = new Map(),
    index = [];
  function insert(d, words, body) {
    const i = index.push(d) - 1,
      weights = new Map();
    for (const t of terms(body)) weights.set(t, 1);
    for (const t of terms(words)) weights.set(t, 4);
    for (const [t, w] of weights) {
      if (!postings.has(t)) postings.set(t, []);
      postings.get(t).push([i, w]);
    }
  }
  for (const d of sources)
    insert(
      d,
      d.title +
        " " +
        (d.concepts?.flat().join(" ") || "") +
        " " +
        (alternatives[d.key]?.flat().join(" ") || ""),
      d.text + " " + (d.signature || ""),
    );
  for (const t of schema) {
    insert(t, t.title + " fields columns schema", "");
    for (const f of t.fields) {
      const d = fieldRecord(t, f);
      fields.set(d.id, d);
      insert(d, d.title + " " + f[1], [f[2], f[3], f[5], f[6]].join(" "));
    }
  }
  function anchored(d, s) {
    return [d.concepts, alternatives[d.key]].some((groups) =>
      groups?.every((group) => group.some((word) => hasTerm(s, word))),
    );
  }
  function search(q, scope = "All", limit = 10) {
    const s = normalized(q),
      unique = new Set(terms(q)),
      scores = new Map();
    if (!s) return sources.filter((r) => inScope(r, scope)).slice(0, limit);
    for (const word of unique) {
      const list = postings.get(word) || [];
      const idf = Math.log(
        1 + (index.length - list.length + 0.5) / (list.length + 0.5),
      );
      for (const [i, w] of list) {
        if (!inScope(index[i], scope)) continue;
        scores.set(i, (scores.get(i) || 0) + idf * w);
      }
    }
    const out = [];
    for (const [i, score] of scores) {
      const d = index[i],
        title = normalized(d.title);
      const schemaQuery = /\b(fields|columns|schema|fieldnames)\b/.test(s);
      const boost =
        (schemaQuery && d.kind === "DocType" && hasTerm(s, title)
          ? 80 + title.length
          : 0) +
        (title === s ? 250 : hasTerm(s, title) ? 30 : 0) +
        (anchored(d, s) ? 150 : 0) +
        (d.field &&
        q
          .toLowerCase()
          .split(/[^\w]+/)
          .includes(d.field[0])
          ? 32
          : 0);
      out.push([score + boost, d]);
    }
    return out
      .sort((a, b) => b[0] - a[0])
      .slice(0, limit)
      .map(([, r]) => r);
  }
  function direct(r, base, q) {
    const doc = r.manualURL && KB.refs.find((d) => d.url === r.manualURL);
    return {
      ref: r,
      docId: r.tableId || doc?.id,
      field: r.field,
      tableId: r.tableId,
      mode:
        r.kind === "Python"
          ? "v16 · Python source"
          : r.kind === "Field"
            ? "v16 · field definition"
            : "v16 · reference guide",
      text: r.text,
      code: r.code,
      chart: r.chart,
      diagramRequested:
        !!r.chart &&
        !/\b(no|without|skip) ((the|a) )?(chart|graph|diagram|mermaid|flowchart)\b/.test(
          normalized(q),
        ),
      memory: base.memory,
      beforeCase: base.beforeCase,
    };
  }
  function route(q, previous, scope = "All", force) {
    const chosen = byId.get(force) || fields.get(force);
    if (chosen && inScope(chosen, scope))
      return direct(chosen, { memory: scenarioEngine.unchanged(previous) }, q);
    const base = planTurn(q, previous, scope, force);
    if (
      force ||
      base.text?.includes("can’t access your company") ||
      base.work ||
      base.clarify ||
      base.greeting ||
      base.origin ||
      /no live|calculation|approval plan/i.test(base.mode)
    )
      return base;
    const s = normalized(q);
    if (
      previous?.ref &&
      inScope(previous.ref, scope) &&
      /^(?:(?:please|show|me|the|give|an|a|for|this|its|more|with) )*(source|sources|code|example|snippet|diagram|flowchart|graph|mermaid|options|details|reference)( for (it|this))?$/.test(
        s,
      )
    )
      return direct(previous.ref, base, q);
    // Resolve the owner after a preposition before treating a field name
    // like "employee" as a separate DocType. Require an exact field match.
    const ownerQuery = s.match(
      /\b(?:type of|field type for|field type of|options for|describe|explain|field|column|definition of)\s+(?:the )?(?:field )?(.+?) (?:on|in|of|from|for) (?:the )?(.+?)(?: doctype)?$/,
    );
    if (ownerQuery) {
      const table = tablesByName.get(ownerQuery[2]);
      if (table && inScope(table, scope)) {
        const k = ownerQuery[1].replace(/ field$/, "");
        const match =
          table.fields.find((f) => normalized(f[0]) === k) ||
          table.fields.find((f) => f[1] && normalized(f[1]) === k);
        if (
          match &&
          (base.tableId !== table.id || base.field?.[0] !== match[0])
        ) {
          return direct(
            fields.get("field/" + table.id + "/" + match[0]),
            base,
            q,
          );
        }
      }
    }
    if (base.field && base.tableId) {
      const r = fields.get("field/" + base.tableId + "/" + base.field[0]);
      if (
        r &&
        (/options?|choices|possible values|allowed values|description|explain|read only|mandatory|required|help text/.test(
          s,
        ) ||
          ["Table", "Table MultiSelect", "Dynamic Link"].includes(r.field[2]))
      )
        return direct(r, base, q);
      return base;
    }
    if (
      /\b(options?|choices|possible values|allowed values|read only|help text|description)\b/.test(
        s,
      )
    ) {
      const owner =
        tableNames.find((t) => inScope(t, scope) && hasTerm(s, t.title)) ||
        (previous?.tableId && getDoc(previous.tableId));
      if (owner && inScope(owner, scope)) {
        const rest = s.replace(owner.nt, " ");
        const f = owner.fields
          .filter((f) => hasTerm(rest, f[0]) || (f[1] && hasTerm(rest, f[1])))
          .sort((a, b) => b[0].length - a[0].length)[0];
        if (f)
          return direct(fields.get("field/" + owner.id + "/" + f[0]), base, q);
      }
    }
    const identifiers =
      q.toLowerCase().match(/\b(?:frappe|doc|meta)(?:\.[a-z][\w]*)+\b/g) || [];
    const found = methods.filter((m) =>
      identifiers.includes(m.title.toLowerCase()),
    );
    if (
      scope !== "ERPNext" &&
      found.length === 1 &&
      (s === normalized(found[0].title) ||
        /\b(signature|source|docstring|api reference)\b/.test(s))
    )
      return direct(found[0], base, q);
    const matches = notes.filter((n) => inScope(n, scope) && anchored(n, s));
    if (
      matches.length &&
      (matches.some((n) => n.product === "Frappe") ||
        !/\b(fields?|fieldnames|columns|schema|client script|frm|javascript)\b/.test(
          s,
        ))
    ) {
      const match =
        matches.length === 1
          ? matches[0]
          : search(q, scope, 30).find((r) => matches.includes(r));
      if (match) return direct(match, base, q);
    }
    if (scope !== "ERPNext") {
      if (
        found.length === 1 &&
        (!base.code || /\b(arguments|parameters)\b/.test(s))
      )
        return direct(found[0], base, q);
      if (
        identifiers.length === 1 &&
        !found.length &&
        !base.schemaRefs &&
        !base.lessonKey
      ) {
        const d = getDoc(base.docId || base.source);
        const target = identifiers[0];
        const evidence = [d?.title, d?.answer, d?.code, base.code, base.text]
          .join(" ")
          .toLowerCase();
        if (
          !evidence.includes(target) &&
          !/\b(frm|js|javascript|client script)\b/.test(s)
        ) {
          return {
            mode: "v16 · no exact match",
            text:
              "I couldn’t verify " +
              target +
              " in the indexed v16 Python sources. Check the spelling or search for its method name in Search v16 sources. The offline index covers selected modules.",
            memory: base.memory,
          };
        }
      }
      if (identifiers.length === 0 && /_/.test(q) && !base.table) {
        const bySuffix = methods.filter((m) =>
          q
            .toLowerCase()
            .split(/[^\w]+/)
            .includes(m.title.split(".").at(-1)),
        );
        if (bySuffix.length === 1 && !base.code)
          return direct(bySuffix[0], base, q);
      }
    }
    return base;
  }
  function lookup(q) {
    const p = route(q, null),
      doc = getDoc(p.docId || p.source);
    if (/no live/.test(p.mode)) return null;
    let r = p.ref;
    if (!r && p.field && doc) r = fieldRecord(doc, p.field);
    if (r)
      return {
        evidence: [r.title, r.text, r.signature, r.code]
          .filter(Boolean)
          .join("\n"),
        url: r.url,
      };
    if (p.lessonKey) {
      const l = lessons[p.lessonKey];
      return {
        evidence: [
          l.title,
          ...l.steps.map((step) => step.slice(1, 3).join(" ")),
        ].join("\n"),
        url: guide(l.refs[0])?.url,
      };
    }
    if (doc?.answer)
      return {
        evidence: [doc.title, doc.answer, p.code].filter(Boolean).join("\n"),
        url: doc.url,
      };
    return null;
  }
  return {
    route,
    lookup,
    search,
    notes,
    methods,
    fieldCount,
    tableCount: schema.length,
  };
})();
