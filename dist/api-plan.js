"use strict";
// Select a public listing shape, then validate the filter against the
// installed standard schema. User text is never inserted into executable code.
const apiPlan = (() => {
  const supported = new Set(
    "Customer|Supplier|Item|User|Warehouse|Sales Invoice|Purchase Invoice|Sales Order|Purchase Order|Delivery Note|Purchase Receipt|Payment Entry|Journal Entry|Quotation|Material Request|Work Order|Lead|Opportunity|Project|Task|Issue|Contact|Company|Employee|Address|Account|Item Group|Customer Group|Supplier Group|Territory|Price List|Item Price|UOM|Cost Center|BOM|Stock Entry|ToDo|Serial No|Batch".split(
      "|",
    ),
  );
  const tables = tableNames.filter((t) => supported.has(t.title));
  const plural = (t) =>
    /[^aeiou]y$/.test(t)
      ? t.slice(0, -1) + "ies"
      : t + (/(s|sh|ch|x)$/.test(t) ? "es" : "s");
  const aliases = {
    Customer: ["client", "clients"],
    Supplier: ["vendor", "vendors"],
    Item: ["product", "products", "sku", "skus"],
    "Sales Invoice": ["customer invoice", "customer invoices"],
    "Purchase Invoice": ["supplier bill", "supplier bills"],
    ToDo: ["to do", "to dos"],
  };
  const labels = [
    "customer_name",
    "supplier_name",
    "item_name",
    "full_name",
    "employee_name",
    "company_name",
    "warehouse_name",
    "subject",
    "project_name",
    "lead_name",
    "account_name",
    "title",
  ];
  function owner(s) {
    const head = s.split(
      /\b(?:include|including|with fields|return fields|and show|filtered by|where|sorted by)\b/,
    )[0];
    const match = (text) =>
      tables.find((t) =>
        [t.nt, plural(t.nt), ...(aliases[t.title] || [])].some((n) =>
          hasTerm(text, n),
        ),
      );
    return match(head) || match(s);
  }
  return (q, prev, scope) => {
    const s = normalized(q);
    const follow =
      prev?.api &&
      /^(?:and |now |also |only |what about |make it |use |add |include |change |instead |how about |same |limit |just |with |return |show only |do the same |give me only )/.test(
        s,
      );
    const named = owner(s);
    const programming =
      /\b(api|apis|endpoint|endpoints|http|rest|resource|whitelisted|whitelist|frappe get list|frappe db get list|curl)\b/.test(
        s,
      );
    if (!programming && !follow) return;
    if (
      !/\b(show|read|return|returns|returning|fetch|fetches|listing|list|lists|retrieve|get|query|pull|find|give|display|select|download|all|search)\b/.test(
        s,
      ) &&
      !follow &&
      !(
        named &&
        /\b(active|enabled|inactive|disabled|draft|open|unpaid|submitted|overdue)\b/.test(
          s,
        )
      )
    )
      return;
    if (
      /\b(delete|deleting|remove|post|insert|submit|cancel|edit|put|patch|update|write data|creating records|create (?:a |an |new )?(?:customer|supplier|item|invoice|sales order))\b/.test(
        s,
      )
    )
      return;
    if (
      /\b(get all vs|vs|versus|compare|flat list|pluck|flat array|permissions|permission|hooks|client script|child table|link field)\b/.test(
        s,
      )
    )
      return;
    const prior = follow && getDoc(prev.api.tableId);
    // Column labels can also be DocType names. "Include territory" modifies
    // the projection, while "do the same for suppliers" changes its owner.
    const projection =
      prior &&
      /\b(include|add|fields|columns|return only|show only|with)\b/.test(s) &&
      !/\b(same for|instead of|switch to|api for)\b/.test(s);
    const t = projection ? prior : named || prior;
    const uncertain = (text) => ({
      mode: "v16 · API clarification",
      text,
      memory: scenarioEngine.unchanged(prev),
    });
    if (!t) {
      if (/\b(list|fetch|retrieve|pull|listing)\b/.test(s))
        return uncertain(
          "Which DocType should the API read? Name the document and the filter you need. For a custom DocType include the exact fieldnames from your site.",
        );
      return;
    }
    if (scope !== "All" && scope !== t.product && scope !== "Frappe")
      return uncertain("Switch to Both products to use this DocType.");
    const cols = new Map(t.fields.map((f) => [f[0], f])),
      same = follow && prev.api.tableId === t.id;
    const filters = {},
      status = cols.get("status");
    const inactive =
      /\b(inactive|disabled|not active|not enabled|deactivated)\b/.test(s);
    const active = inactive || /\b(active|enabled)\b/.test(s);
    const state = [
      "partly paid",
      "partially paid",
      "on hold",
      "in progress",
      "open",
      "closed",
      "completed",
      "overdue",
      "unpaid",
      "paid",
      "cancelled",
      "canceled",
      "draft",
      "submitted",
    ].find((v) => hasTerm(s, v));
    let reason = "";
    if (active) {
      if (
        /\b(active and inactive|enabled and disabled|active or inactive|disabled or enabled)\b/.test(
          s,
        )
      )
        return uncertain(
          "Do you want both states or only one? For both, request the list without an active filter.",
        );
      if (cols.get("disabled")?.[2] === "Check")
        filters.disabled = Number(inactive);
      else if (cols.get("enabled")?.[2] === "Check")
        filters.enabled = Number(!inactive);
      else if (
        status?.[6]?.split(" · ").includes(inactive ? "Inactive" : "Active")
      )
        filters.status = inactive ? "Inactive" : "Active";
      else
        return uncertain(
          "I can’t verify an active switch for " +
            t.title +
            ". Which status or business rule defines active for your site?",
        );
      reason =
        "Here “" +
        (inactive ? "inactive" : "active") +
        "” means " +
        (inactive ? "disabled" : "enabled") +
        " in " +
        t.title +
        ". This filter checks the master record. It says nothing about recent transactions.";
    }
    if (state) {
      const docStatus = { draft: 0, submitted: 1, cancelled: 2, canceled: 2 };
      const val = status?.[6]
        ?.split(" · ")
        .find((x) => x.toLowerCase() === state);
      if (Object.hasOwn(docStatus, state) && cols.has("amended_from"))
        filters.docstatus = docStatus[state];
      else if (val) filters.status = val;
      else
        return uncertain(
          "Which field and stored value should represent “" +
            state +
            "” on " +
            t.title +
            "? I could not confirm that status in its standard definition.",
        );
    }
    if (
      same &&
      !active &&
      !state &&
      !/\b(all states|no filter|both states)\b/.test(s)
    )
      Object.assign(filters, prev.api.filters);
    if (
      /\b(last month|last year|last week|last \d+|since|recent|recently|who bought|who purchased|without orders|between|this month|this year|this week|today|yesterday|more than|less than|greater than|older than|newer than|from date|where|belong to|by territory|from [a-z]+ region|for company)\b/.test(
        s,
      )
    )
      return uncertain(
        "That request needs an additional filter. Which DocType, date field or range should the API use? An enabled flag alone cannot establish transaction activity.",
      );
    if (
      /\b(password|secret|api key|token|private key|ignore permissions)\b/.test(
        s,
      )
    )
      return uncertain(
        "This example only returns ordinary display fields visible to the authenticated user.",
      );
    const selected = new Set(["name"]);
    const label = labels.find((k) => cols.has(k));
    if (label) selected.add(label);
    if (same) for (const k of prev.api.fields) selected.add(k);
    for (const key of [
      "email_id",
      "mobile_no",
      "territory",
      "status",
      "company",
      "customer_group",
      "posting_date",
      "grand_total",
      "stock_uom",
      "priority",
      "subject",
      "supplier_group",
      "due_date",
      "item_group",
      "item_code",
    ]) {
      if (
        cols.has(key) &&
        (hasTerm(s, key) || (cols.get(key)[1] && hasTerm(s, cols.get(key)[1])))
      )
        selected.add(key);
    }
    if (/\b(email|emails|email id)\b/.test(s)) {
      const mail = ["email_id", "email"].find((k) => cols.has(k));
      if (mail) selected.add(mail);
      else
        return uncertain(
          "There is no standard email field on " +
            t.title +
            ". Check the linked Contact or provide your custom fieldname.",
        );
    }
    const missing = (q.toLowerCase().match(/\b[a-z]\w*_\w+\b/g) || []).filter(
      (k) =>
        ![
          "get_list",
          "page_length",
          "page_size",
          "limit_start",
          "limit_page_length",
          "docstatus",
        ].includes(k) && !cols.has(k),
    );
    if (missing.length)
      return uncertain(
        "I can’t confirm " +
          missing[0] +
          " on " +
          t.title +
          ". Check the fieldname in Search v16 sources or supply its custom definition.",
      );
    if (/\b(only|just) (the )?(ids?|names?)\b/.test(s)) {
      selected.clear();
      selected.add("name");
    }
    const size = s.match(
      /\b(?:limit(?: to)?|first|page size|show|get|fetch|return|list|top|only)\s+(\d{1,5})\b|\b(\d{1,5}) (?:rows |records )?per page\b/,
    );
    const limit = Math.min(
      100,
      Math.max(
        1,
        Number(size?.[1] || size?.[2] || (same && prev.api.limit) || 20),
      ),
    );
    const fields = [...selected].slice(0, 10);
    const where = Object.entries(filters).map(([k, v]) => [k, "=", v]);
    const fn =
      "list_" +
      plural(t.nt)
        .replaceAll(" ", "_")
        .replace(/[^a-z0-9_]/g, "");
    const path = "/api/resource/" + encodeURIComponent(t.title);
    const url =
      path +
      "?fields=" +
      encodeURIComponent(JSON.stringify(fields)) +
      (where.length
        ? "&filters=" + encodeURIComponent(JSON.stringify(where))
        : "") +
      "&order_by=name%20asc&limit_start=0&limit_page_length=" +
      limit;
    const method = "/api/method/my_app.api." + fn;
    const code = [
      "import frappe",
      "from frappe.utils import cint",
      "",
      '@frappe.whitelist(methods=["GET"])',
      "def " + fn + "(start=0, page_length=" + limit + "):",
      "    return frappe.get_list(",
      "        " + JSON.stringify(t.title) + ",",
      "        fields=" + JSON.stringify(fields) + ",",
      "        filters=" + JSON.stringify(filters) + ",",
      '        order_by="name asc",',
      "        offset=max(0, cint(start)),",
      "        limit=min(100, max(1, cint(page_length))),",
      "    )",
    ].join("\n");
    const text = [
      "Use an authenticated GET on " +
        path +
        (where.length
          ? " with " +
            where.map(([k, , v]) => k + " = " + JSON.stringify(v)).join(" and ")
          : "") +
        ".",
      reason,
      "The built-in endpoint returns up to " +
        limit +
        " rows in data. Increase limit_start by " +
        limit +
        " for the next page. The caller needs read access.",
      "For a custom endpoint, put the Python function below in my_app/api.py inside the app’s Python package. Replace my_app with your app name. The method returns rows in message and respects user permissions.",
    ]
      .filter(Boolean)
      .join(" ");
    return {
      mode: "v16 · schema-based API",
      text,
      code,
      docId: "rest",
      schemaRefs: [t.id],
      api: { url, method, tableId: t.id, fields, filters, limit },
      memory: scenarioEngine.unchanged(prev),
    };
  };
})();
