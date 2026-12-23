/* Route each turn to verifiable local evidence. Only the worker can generate text. */
const KB = searchEngine;
const getDoc = (id) => KB.all.find((x) => x.id === id);
const normalized = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const hasTerm = (query, t) =>
  (" " + query + " ").includes(" " + normalized(t) + " ");
const tableNames = [...KB.tables].sort(
  (a, b) => b.title.length - a.title.length,
);
const simpleNames = new Set([
  "user",
  "file",
  "contact",
  "task",
  "event",
  "account",
  "address",
  "item",
  "project",
  "note",
  "role",
  "report",
  "page",
  "web page",
  "country",
  "currency",
  "company",
  "customer",
  "supplier",
  "workflow",
  "doctype",
  "document",
  "payment",
  "settings",
  "field",
  "comment",
  "version",
  "print format",
  "form",
  "email",
  "route",
]);
const examples = [
  [
    "bill",
    "Record a partial payment",
    "How do I record a partial payment against an invoice?",
  ],
  [
    "stock",
    "Move stock between warehouses",
    "How do I move stock between warehouses?",
  ],
  [
    "code",
    "Filter a Link field in a child table",
    "How do I filter a Link dropdown in a child table?",
  ],
  [
    "db",
    "Look up an invoice field",
    "What is the field type of due_date on Sales Invoice?",
  ],
];
const links = {
  si: ["pay", "credit", "dn"],
  so: ["si", "dn", "flow"],
  pay: ["reconcile", "advance", "bank"],
  reconcile: ["pay", "bank"],
  po: ["pr", "pi"],
  pr: ["pi", "pret", "landed"],
  pi: ["pay", "debit"],
  movement: ["sl", "count", "serial"],
  count: ["sl", "movement"],
  work: ["bom", "job", "plan"],
  bom: ["work", "plan"],
  link: ["childjs", "form", "button"],
  button: ["form", "events", "rpc"],
  getlist: ["getdoc", "value", "query"],
  extend: ["events", "controller"],
  jobs: ["schedule"],
  events: ["extend", "jobs", "controller"],
  form: ["button", "link", "toggle"],
  schedule: ["jobs", "migrate"],
  scriptreport: ["queryreport"],
  queryreport: ["scriptreport"],
  custom: ["fixtures", "meta"],
  meta: ["custom", "getdoc"],
};
function planTurn(question, previous, scope, force) {
  const s = normalized(question);
  const last = previous?.docId ? getDoc(previous.docId) : null;
  const prev = scope === "All" || scope === last?.product ? last : null;
  const contextTable = prev && getDoc(previous.tableId);
  const allowed = (id) => scope === "All" || getDoc(id)?.product === scope;
  const all = KB.results(question, scope),
    top = all.items[0];
  const no = (text, topic = null, options = []) => ({
    text,
    source: topic?.id,
    options: options.filter(allowed),
    mode: "Reference",
  });
  if (!s)
    return no("Please ask a question in English about Frappe or ERPNext v16.");
  if (
    /^(hi|hello|hey|help|good morning|what can you do|how are you|who are you|what can you help me with)$/.test(
      s,
    )
  )
    return no(
      "I can help with ERPNext workflows, Frappe development and v16 field definitions. Ask me how to receive a payment or how to filter a Link field.",
      null,
      ["pay", "link"],
    );
  if (/^(thank you|thanks|ok|okay|great|thanks a lot|bye)$/.test(s))
    return no("You’re welcome. Ask another question whenever you’re ready.");
  if (force && !allowed(force))
    return no(
      "That reference belongs to the other product. Choose Both products or change the collection, then try again.",
    );
  if (
    !force &&
    (all.state === "private" ||
      /\b(how many|how much|show me|lookup|list|give me)\b.*\b(my|our|unpaid|overdue|outstanding|yesterday|today|this month)\b/.test(
        s,
      ))
  )
    return no(
      "I can explain the workflow, but I can’t access your company’s records. Ask how to check a transaction or use a report.",
    );
  if (
    !force &&
    previous?.options?.length === 2 &&
    previous.options.includes("si") &&
    previous.options.includes("pi") &&
    /^(sales|selling|customer|purchase|buying|supplier|vendor)( invoice)?$/.test(
      s,
    )
  )
    force = /^(sales|selling|customer)/.test(s) ? "si" : "pi";
  const follow =
    /^(show |give |tell |explain |can you |and |what about |what are |how about |please |me |the |a |an |in |with |more |it |this |that |all |some |any |its |your )*(example|code|code example|details|steps|procedure|instructions|more|more detail|step by step|sources?|links?|guide|reference|documentation|sample|snippet|python code|how does it work|explain this|go on|tell me more|full steps|full guide)$/.test(
      s,
    );
  const fieldAsk =
    /\b(field|fields|fieldname|fieldnames|mandatory|required|schema|type of|column|columns|links to)\b/.test(
      s,
    ) || /\w_\w/.test(question);
  // Resolve a literal schema key against the separately named owner. A link
  // target such as "Currency" inside "account_currency" is not the parent.
  const literalKeys =
    question.toLowerCase().match(/\b[a-z][a-z0-9]*_[a-z0-9_]+\b/g) || [];
  const owners = normalized(
    question.replace(/\b[a-z][a-z0-9]*_[a-z0-9_]+\b/gi, " "),
  );
  if (
    !force &&
    literalKeys.length === 1 &&
    !/\b(frappe\.|frm\.|doc\.|python|javascript|client script|filter|set value|add a custom|create a custom|show a custom|hide|toggle|hook|api)\b/i.test(
      question,
    )
  ) {
    const key = literalKeys[0];
    const owner = tableNames.find(
      (t) =>
        (scope === "All" || scope === t.product) && hasTerm(owners, t.title),
    );
    const exact = owner?.fields.find((f) => f[0].toLowerCase() === key);
    if (exact) return describeColumn(owner, exact, s, no);
  }
  const specific = tableNames.find(
    (t) =>
      (scope === "All" || t.product === scope) &&
      hasTerm(s, t.title) &&
      (!simpleNames.has(t.nt) || s === t.nt || fieldAsk) &&
      !["doctype", "field", "document"].includes(t.nt),
  );
  const sameField = !!contextTable?.fields.some(
    (f) => hasTerm(s, f[0]) || (f[1] && hasTerm(s, f[1])),
  );
  const referBack =
    /^(and |what about |how about |is it |what does it |what type is |is that )/.test(
      s,
    ) || /\b(this|its|that|it)\b/.test(s);
  let table =
    contextTable &&
    (!specific || (simpleNames.has(specific.nt) && sameField)) &&
    (referBack || (sameField && s.split(" ").length < 4))
      ? contextTable
      : specific;
  const shorthand =
    table &&
    table.fields.some((f) =>
      [normalized(f[0]), normalized(f[1] || "")]
        .filter(Boolean)
        .some((x) => [table.nt + " " + x, x + " " + table.nt, x].includes(s)),
    );
  if (
    !table &&
    contextTable &&
    (/\b(it|its|that|this|there|what about|how about|and)\b/.test(s) ||
      fieldAsk)
  )
    table = contextTable;
  if (
    !table &&
    prev?.kind === "DocType" &&
    /\b(about|and|type|mandatory|field)\b/.test(s)
  )
    table = prev;
  let chosen = force ? getDoc(force) : null;
  // Explicit fully qualified API names take precedence over general intent.
  if (!chosen && scope !== "ERPNext") {
    const qualified = [
      ...new Set(
        question
          .toLowerCase()
          .match(/\b(?:frappe|frm|doc)(?:\.[a-z_][a-z_0-9]*)+/g) || [],
      ),
    ];
    if (qualified.length === 1) {
      const target = qualified[0];
      chosen =
        KB.topics.find(
          (d) =>
            d.product === "Frappe" &&
            d.title
              .toLowerCase()
              .split(/\s+and\s+/)
              .includes(target),
        ) || null;
    }
  }
  if (
    !chosen &&
    prev &&
    /^(is (it|that) (required|mandatory)|what does it link to)$/.test(s) &&
    previous.field
  ) {
    const f = previous.field;
    return {
      ...no(
        f[0] +
          (/link/.test(s)
            ? f[3]
              ? " links to " + f[3]
              : " has no linked target"
            : f[4]
              ? " is marked required"
              : " is not unconditionally required") +
          " in the standard schema. Check any site-specific conditions.",
        prev,
      ),
      field: f,
      tableId: prev.id,
    };
  }
  if (!force && prev && follow) {
    if (/\b(source|sources|links|link|reference|documentation)\b/.test(s))
      return no("Here is the reference used for " + prev.title + ".", prev);
    if (previous.field)
      return {
        ...no(
          "The field " +
            previous.field[0] +
            " has type " +
            previous.field[2] +
            (previous.field[3] ? " and links to " + previous.field[3] : "") +
            ".",
          prev,
        ),
        field: previous.field,
        tableId: prev.id,
      };
    if (prev.kind === "Guide")
      return {
        ...no(prev.answer, prev, (links[prev.id] || []).slice(0, 2)),
        code: prev.code,
        tableId: previous.tableId,
      };
    chosen = prev;
  }
  if (
    !force &&
    !chosen &&
    prev &&
    /^(how (can|do) i (verify|check) (that|it|this)|how can i confirm (it|that)|how do i verify|what next)$/.test(
      s,
    )
  ) {
    const next = {
      movement: "sl",
      so: "dn",
      dn: "si",
      si: "pay",
      po: "pr",
      pr: "pi",
      pi: "pay",
      pay: "reconcile",
      bom: "work",
      quote: "so",
    }[prev.id];
    if (next) chosen = getDoc(next);
  }
  const manual = (title) => KB.refs.find((d) => d.title === title);
  const erp = scope !== "Frappe";
  if (
    !chosen &&
    erp &&
    /\b(cancel|delete|amend|cancellation)\b/.test(s) &&
    /\bsales (invoice|order)\b/.test(s)
  )
    chosen = manual(
      "Why can't I cancel, delete or change a Sales Order or Sales Invoice?",
    );
  if (
    !chosen &&
    erp &&
    /\b(unpaid|overdue|outstanding)\b/.test(s) &&
    /\binvoices?\b/.test(s) &&
    !fieldAsk &&
    !/\b(allocate|pay|payment)\b/.test(s)
  )
    chosen = manual("Accounts Receivable and Payable");
  if (!chosen && erp && /\bbarcodes?\b/.test(s))
    chosen = manual("Track Items Using Barcode");
  if (!chosen && erp && /\bgst\b/.test(s) && !top)
    chosen = manual("India GST FAQs: e-invoice and e-way bill");
  if (
    !chosen &&
    prev &&
    !specific &&
    !fieldAsk &&
    ["pay", "si", "pi", "advance", "reconcile"].includes(prev.id) &&
    /\b(already|unallocated|unlinked|previously|existing payment|reconcile)\b/.test(
      s,
    )
  )
    chosen = getDoc("reconcile");
  if (
    !chosen &&
    prev &&
    !fieldAsk &&
    !specific &&
    ["si", "pi", "so", "po"].includes(prev.id) &&
    /\b(payment|pay|paid|settle|partial|receive payment)\b/.test(s)
  )
    chosen = getDoc("pay");
  if (
    !chosen &&
    prev &&
    !fieldAsk &&
    !specific &&
    ["so", "dn"].includes(prev.id) &&
    /\binvoice\b/.test(s)
  )
    chosen = getDoc("si");
  if (
    !chosen &&
    prev &&
    !fieldAsk &&
    !specific &&
    ["po", "pr"].includes(prev.id) &&
    /\b(bill|invoice)\b/.test(s)
  )
    chosen = getDoc("pi");
  if (
    !chosen &&
    prev &&
    !specific &&
    !fieldAsk &&
    ["si", "dn", "so"].includes(prev.id) &&
    /\b(return|refund|credit)\b/.test(s)
  )
    chosen = getDoc(prev.id === "si" ? "credit" : "return");
  if (
    !chosen &&
    prev &&
    !fieldAsk &&
    prev.kind === "Guide" &&
    /\b(why|detail|what if|can i|explain|steps)\b/.test(s) &&
    top?.id === prev.id
  )
    return {
      ...no(prev.answer, prev, (links[prev.id] || []).slice(0, 2)),
      code: prev.code,
      tableId: previous.tableId,
    };
  const anyProduct = scope === "All";
  const inFrappe = scope !== "ERPNext";
  if (
    !chosen &&
    erp &&
    /\binvoice\b/.test(s) &&
    !fieldAsk &&
    !/\b(sales|purchase|supplier|vendor|buying|selling|customer|client|bill|payment|pay|partial|paid|delivery|order|tax|advance|stock|return|proforma|cancel|credit|debit|recurring|python|script|frappe|api|code|button|pos|import|print)\b/.test(
      s,
    ) &&
    /^(an |the )?invoice$|\b(make|create|issue|new|post|raise|generate|prepare)\b/.test(
      s,
    )
  )
    return no(
      "Which invoice do you need? Choose Sales Invoice for a customer or Purchase Invoice for a supplier.",
      null,
      ["si", "pi"],
    );
  if (
    !chosen &&
    erp &&
    /\b(customer|selling|sales)\b/.test(s) &&
    /\binvoice\b/.test(s) &&
    /\b(create|new|make|issue|raise)\b/.test(s) &&
    !/\b(button|custom|payment|credit|return|frappe|api|python|script|print|order|field|note|entry)\b/.test(
      s,
    )
  )
    chosen = getDoc("si");
  if (
    !chosen &&
    inFrappe &&
    /\b(python|server|backend|doc append)\b/.test(s) &&
    /\b(child|rows?|items)\b/.test(s) &&
    /\b(add|insert|append)\b/.test(s)
  )
    chosen = getDoc("append");
  if (
    !chosen &&
    inFrappe &&
    /\b(get|fetch|load|read|retrieve)\b/.test(s) &&
    /\b(document|doc|record)\b/.test(s) &&
    /\b(python|frappe|by name|single|specific|server)\b/.test(s) &&
    !/\b(list|new|fields?|permission|rest|api)\b/.test(s)
  )
    chosen = getDoc("getdoc");
  if (
    !chosen &&
    inFrappe &&
    /\b(custom script|client script|form script)\b/.test(s) &&
    !/\b(button|filter|hide|toggle|link|row|child|call|set value)\b/.test(s)
  )
    chosen = getDoc("form");
  if (
    !chosen &&
    inFrappe &&
    /\b(validate|validation|hook|event|python)\b.*\b(submit|submission|submitted|before save)\b/.test(
      s,
    )
  )
    chosen = getDoc("events");
  if (
    !chosen &&
    inFrappe &&
    /\b(fetch|list|query|view|retrieve)\b/.test(s) &&
    /\b(permissions|permission)\b/.test(s) &&
    !/query builder|qb|hook/.test(s)
  )
    chosen = getDoc("getlist");
  if (
    !chosen &&
    inFrappe &&
    /\b(python|programmatically|server code)\b/.test(s) &&
    /\b(create|insert|new)\b/.test(s) &&
    specific
  )
    chosen = getDoc("newdoc");
  if (
    !chosen &&
    scope !== "Frappe" &&
    /\bsales order\b.*\binvoice\b/.test(s) &&
    !fieldAsk
  )
    chosen = getDoc("si");
  if (
    !chosen &&
    scope !== "Frappe" &&
    /\b(already|existing|unallocated|unlinked)\b.*\b(payment|receipt|paid)\b/.test(
      s,
    )
  )
    chosen = getDoc("reconcile");
  const codeAsk =
    /\b(frappe\.|frm\.|doc\.|get_list|get_all|set_query|get_query|get_doc|new_doc|get_meta|get_value|set_value|doc_events|scheduler_events|add_child|add_custom_button|toggle_display|extend_doctype_class)\b/i.test(
      question,
    );
  if (!chosen && inFrappe && /\b(get_list|get_all)\b/i.test(question))
    chosen = getDoc("getlist");
  if (
    !chosen &&
    !codeAsk &&
    table &&
    (scope === "All" || scope === table.product) &&
    (fieldAsk ||
      shorthand ||
      top?.kind === "DocType" ||
      (prev && /^(and|what about|how about) /.test(s))) &&
    !/\b(filter|hide|toggle|client script|add|custom field|frm|frappe db|hook|python)\b/.test(
      s,
    )
  ) {
    const rest = s.replace(table.nt, " ").replace(/ +/g, " ").trim();
    const unknown = question
      .toLowerCase()
      .match(/\b[a-z][a-z0-9]*_[a-z0-9_]+\b/);
    const explicit =
      unknown &&
      !hasTerm(table.nt, unknown[0]) &&
      !/\b(frm|frappe|doc|api)\b/.test(s);
    const col = explicit
      ? table.fields.find((f) => f[0].toLowerCase() === unknown[0])
      : [...table.fields]
          .sort((a, b) => b[0].length - a[0].length)
          .find((f) => hasTerm(rest, f[0]) || (f[1] && hasTerm(rest, f[1])));
    if (explicit && !col && table.fields.length)
      return no(
        "I couldn’t find " +
          unknown[0] +
          " in the indexed " +
          table.title +
          " fields. It might be a site customization. Check the DocType definition or your site metadata.",
        table,
        ["meta"],
      );
    if (col && table.fields.length) return describeColumn(table, col, s, no);
    if (fieldAsk || top?.id === table.id) chosen = table;
  }
  if (
    !chosen &&
    top?.kind === "DocType" &&
    top.match &&
    !table &&
    !prev &&
    all.items.filter((d) => d.match === top.match).length > 1
  )
    return no(
      "Which DocType do you mean? Several include that field. Try the document name followed by the fieldname.",
    );
  if (
    !chosen &&
    ((scope === "Frappe" && /^(what is )?erpnext$/.test(s)) ||
      (scope === "ERPNext" && /^(what is )?frappe( framework)?$/.test(s)))
  )
    return no("Switch the collection to Both products to look up that topic.");
  if (
    !chosen &&
    /^(what is|tell me about|explain|define|what s)? ?(frappe|frappe framework|erpnext)$/.test(
      s,
    )
  ) {
    const erp = s.endsWith("erpnext");
    return no(
      erp
        ? "ERPNext is an open-source ERP application for workflows such as accounting, purchasing, selling, stock and manufacturing."
        : "Frappe is the web framework behind ERPNext. DocTypes define its records, fields and forms.",
      KB.refs.find((x) =>
        x.url.endsWith(
          erp ? "erpnext/introduction" : "framework/user/en/introduction",
        ),
      ),
      erp ? ["so", "movement"] : ["doctype", "form"],
    );
  }
  const directChoice = !!chosen;
  if (!chosen) chosen = top && getDoc(top.id);
  if (
    !chosen ||
    (!directChoice &&
      chosen.id === top?.id &&
      top.score < 5.8 &&
      !hasTerm(s, top.title))
  )
    return no(
      "I couldn’t find a close match in the v16 reference. Please include a document name, workflow or function. For example, try “Sales Invoice due_date”.",
    );
  if (chosen.kind === "Manual")
    return no(
      "I found a manual entry for “" +
        chosen.title +
        "”, but the full text isn’t in the offline index. Open the linked manual to check the details.",
      chosen,
    );
  if (chosen.kind === "DocType") {
    const required = /\b(mandatory|required)\b/.test(s),
      fields = chosen.fields.filter((f) => !required || f[4]);
    return {
      ...no(
        !chosen.fields.length
          ? "The field list for " +
              chosen.title +
              " is available through the v16 source link."
          : chosen.title +
              " has " +
              fields.length +
              (required ? " fields marked required" : " indexed fields") +
              " in this snapshot. Customizations and conditional rules can change what your site requires.",
        chosen,
      ),
      tableId: chosen.id,
      table: true,
      required,
    };
  }
  const codeDoc =
    specific || (referBack && chosen.id === prev?.id ? contextTable : null);
  let code = chosen.code || "";
  if (chosen.id === "button" && codeDoc)
    code = code.replace('"Sales Invoice"', JSON.stringify(codeDoc.title));
  const options = [
    ...new Set([
      ...(links[chosen.id] || []),
      ...all.items
        .filter((x) => x.kind === "Guide" && x.score > 8)
        .map((x) => x.id),
    ]),
  ]
    .filter(
      (i) =>
        i !== chosen.id &&
        getDoc(i) &&
        (anyProduct || getDoc(i).product === scope),
    )
    .slice(0, 2);
  return {
    docId: chosen.id,
    context: chosen.answer,
    mode: "MiniMind 64M",
    code,
    tableId: codeDoc?.id || KB.tables.find((t) => t.nt === chosen.nt)?.id,
    options,
    steps:
      /\b(step by step|steps|in detail|full guide|difference|vs|versus|compare|which is better)\b/.test(
        s,
      ),
  };
}

function describeColumn(table, col, s, no) {
  if (/\b(required|mandatory)\b/.test(s))
    return {
      ...no(
        col[0] +
          (col[4]
            ? " is marked required"
            : " is not marked unconditionally required") +
          " in the standard " +
          table.title +
          " schema. Your site may have additional rules.",
        table,
      ),
      tableId: table.id,
      field: col,
    };
  return {
    docId: table.id,
    tableId: table.id,
    field: col,
    context: col[0] + " = " + col[2] + (col[3] ? " -> " + col[3] : ""),
    mode: "MiniMind 64M",
  };
}
