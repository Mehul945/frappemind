"use strict";
/* One scenario per chat. The values below are hypothetical, never ERP writes.
   Amounts and quantities are stored in hundredths. An ambiguous input must
   leave the previous state untouched and must not silently drop a number. */
const scenarioEngine = (() => {
  const numberRE = /\d+(?:\.\d+)?/g;
  const fmt = (n) =>
    (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const unit = (n) => Math.round(Number(n) * 100);
  const plus = (xs) => xs.reduce((a, x) => a + x, 0);
  const graph = (...edges) => "flowchart TD\n  " + edges.join("\n  ");
  const numberLabel = (n) => fmt(n).replace(/,/g, "");
  const clean = (s) =>
    s
      .toLowerCase()
      .replace(/\b(?:(?:erpnext|frappe)\s+v?|v(?:ersion\s*)?)16\b/gi, "")
      .replace(/(\d),(?=\d)/g, "$1")
      .replace(/[₹$£€]|\b(?:inr|rs|rupees|usd|gbp|eur)\b\.?/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  function currencies(raw) {
    const all = [
      ["₹", /₹|\binr\b|\brs\b|\brupees\b/i],
      ["$", /\$|\busd\b/i],
      ["£", /£|\bgbp\b/i],
      ["€", /€|\beur\b/i],
    ];
    return all.filter((x) => x[1].test(raw)).map((x) => x[0]);
  }
  function unchanged(prev) {
    return prev?.mode === "Stopped" ? prev.beforeCase : prev?.memory;
  }
  function clarify(message, memory) {
    return {
      mode: "Check figures",
      text:
        message +
        (memory ? " I have kept the previous figures unchanged." : ""),
      memory,
      clarify: true,
      scenario: null,
    };
  }
  function result(
    key,
    scenario,
    lines,
    memory,
    chart,
    caption = "Using your figures",
  ) {
    const l = lessons[key];
    return {
      lessonKey: key,
      docId: l.source[0],
      title: l.title,
      context: l.context,
      mode: "FrappeMind · workflow",
      scenario,
      work: { lines, caption },
      memory,
      chart,
      options: [],
      focus: "example",
    };
  }
  function reference(id, text, chart, other = {}) {
    return {
      docId: id,
      text,
      mode: "Workflow · reference",
      chart,
      diagramRequested: !!chart,
      ...other,
    };
  }
  function saleContext(m) {
    return m.kind === "sale";
  }
  function read(question, previous, scope, force) {
    const before = unchanged(previous);
    const m = before || {};
    const norm = normalized(question);
    if (
      !force &&
      /^(?:clear|reset|forget|start over|restart)(?: the| my| this| these| all)?(?: figures| amounts| calculation| numbers| scenario| example| case| memory)?$/.test(
        norm,
      )
    )
      return {
        text: "Figures cleared for this conversation. You can start a new calculation.",
        mode: "Reset",
        memory: null,
      };
    if (force) return null;
    const api = developerCase(question, norm, previous, scope);
    if (api) return api;
    if (
      scope === "Frappe" ||
      /\b(?:doctype|fields?|fieldname|python|client script|javascript|frm|sql|api|schema)\b/.test(
        norm,
      ) ||
      /\b(?:sinv|sord|sal ord|acc sinv|mat ste|pinv|pur ord) \d/.test(norm)
    )
      return null;
    const q = clean(question),
      cs = currencies(question),
      currency = cs[0] || "";
    const digits = Array.from(q.matchAll(numberRE));
    const a = digits.map((n) => unit(n[0]));
    const contexts = digits.map((n, i) => ({
      before: q
        .slice(i ? digits[i - 1].index + digits[i - 1][0].length : 0, n.index)
        .trim(),
      after: q
        .slice(
          n.index + n[0].length,
          i + 1 < digits.length ? digits[i + 1].index : q.length,
        )
        .trim(),
    }));
    const asksGraph = flowRequests.test(norm);
    if (
      previous?.chart &&
      asksGraph &&
      !digits.length &&
      /^(?:show|draw|give|can|you|me|it|this|diagram|graph|mermaid|chart|please|flowchart|the|for|a|as|with|in| )+$/.test(
        norm,
      )
    )
      return reference(
        previous.docId,
        "Here is the flow for the same scenario.",
        previous.chart,
        { memory: before },
      );
    if (
      /\b(?:approval|approvals|approvers?|sign off)\b/.test(norm) &&
      /\b(?:purchase order|po|purchases|purchase orders|sales orders?|invoice)\b/.test(
        norm,
      ) &&
      digits.length
    ) {
      return approvalCase(q, currency, before);
    }
    const mixed =
      /\b(?:service|services|consulting|labour|labor)\b/.test(norm) &&
      /\b(?:parts?|stock items?|products?|materials?|physical goods|hardware)\b/.test(
        norm,
      );
    if (mixed && /\b(?:bill|invoice|sold|selling|sell|sales)\b/.test(norm))
      return reference(
        "si",
        "Use separate rows for the service and the physical items. Set up the service as a non-stock item. First check whether a Delivery Note already issued the parts.\n\nIf it did, create the invoice from that delivery, include the service and leave Update Stock off. Otherwise, if a direct sale is permitted, enable Update Stock on the invoice and select the warehouse for the parts. Verify a single issue for the parts in Stock Ledger.",
        graph(
          "A[Separate service and parts] --> B{Parts issued already?}",
          "B -->|Yes| C[Invoice from delivery]",
          "B -->|No| D{Direct issue permitted?}",
          "D -->|Yes| E[Stock invoice for parts]",
          "D -->|No| F[Create Delivery Note]",
          "F --> C",
          "C --> G[Include service and verify stock]",
          "E --> G",
        ),
        { related: ["service", "direct"], diagramRequested: asksGraph },
      );
    if (!digits.length) {
      if (
        saleContext(m) &&
        /\b(?:how many|what|how much|show)\b/.test(norm) &&
        !/\b(?:live|today|site|actual|my account|report)\b/.test(norm)
      ) {
        const bal = m.ordered - m.shipped;
        if (
          /\b(?:ship|deliver|shipments|delivered|delivery|units|items|pieces|quantity|remain|remains)\b/.test(
            norm,
          ) &&
          /\b(?:many|remain|remains|left|pending|remaining|to ship|to deliver)\b/.test(
            norm,
          )
        )
          return reference(
            "so",
            fmt(bal) +
              " units left to deliver. " +
              fmt(m.ordered) +
              " ordered − " +
              fmt(m.shipped) +
              " shipped = " +
              fmt(bal) +
              ".",
            null,
            { memory: m, mode: "Figures in this chat" },
          );
        if (
          /\b(?:bill|billed|invoiced|invoice|outstanding|owe|due|unpaid|amount|pay|paid)\b/.test(
            norm,
          )
        ) {
          if (m.amount == null)
            return clarify("Please give the unit rate or invoice total.", m);
          const money = (x) => m.currency + fmt(x),
            d = m.amount - plus(m.paid);
          return reference(
            "si",
            "Assuming the stated delivery was invoiced, " +
              money(m.amount) +
              " billed less " +
              money(plus(m.paid)) +
              " received leaves " +
              money(Math.abs(d)) +
              (d < 0 ? " excess." : " outstanding.") +
              " This excludes taxes and other adjustments.",
            null,
            { mode: "Figures in this chat", memory: m },
          );
        }
      }
      if (
        m.kind &&
        /^(?:what|how much|how many|show|check|tell|and|give|summarize|summarise|balance|remaining|outstanding|total|where|recap)\b/.test(
          norm,
        ) &&
        /\b(?:left|outstanding|remaining|balance|balances|pending|my figures|numbers|total|recap|this calculation)\b/.test(
          norm,
        ) &&
        !/\b(?:live|site|account|report|today|actual|our|lookup|erpnext|invoices|customers|transactions|orders)\b/.test(
          norm,
        ) &&
        m.summary
      ) {
        return reference(m.docId, m.summary, m.chart, {
          memory: m,
          diagramRequested: asksGraph,
          mode: "Figures in this chat",
        });
      }
      return null;
    }
    const known =
      /\b(?:invoice|invoiced|bill|billed|paid|pays|ordered|order|delivered|shipped|units|items|stock|counted|payment|transfer|receive|received|sold|warehouse|payments|opening|received|total)\b/.test(
        q,
      );
    if (
      !known &&
      !(
        m.kind &&
        /\b(?:more|send|ship|sent|deliver|sell|move|issue|pay|settled|add|another|transfer|bought)\b/.test(
          q,
        )
      )
    )
      return null;
    if (
      /^(?:explain|show|tell me about|go to|what is|expand|how do i do)?\s*step\b/.test(
        norm,
      )
    )
      return null;
    if (
      /\b(?:how many|list|fetch|show me|look up)\b.*\b(?:invoices|orders|payments|customers)\b/.test(
        q,
      ) &&
      a.length === 1
    )
      return null;
    const err = (msg) => clarify(msg, before);
    if (cs.length > 1)
      return err(
        "I found multiple currencies. Convert the amounts to one currency first.",
      );
    if (
      digits.some(
        (n) =>
          !Number.isFinite(+n[0]) || +n[0] > 100000000 || /\.\d{3}/.test(n[0]),
      ) ||
      /\d\s*(?:[km]\b|lakh|crore|thousand|million|dozen|%)|(?:^|\s)[-−]\s*\d|\b(?:discounts?|tax adjustment|tax included|plus tax|sales tax|gst|taxes? of|taxes? paid|credit note|refund|refunded|including (?:gst|tax)|percent|write off|write-off|withholding|deducted|reversed|chargeback|fee|fees)\b/.test(
        q,
      )
    )
      return err(
        "Please give non-negative quantities and amounts in full, with up to two decimal places. I can calculate a simple subtotal without percentage, tax or discount adjustments.",
      );

    const sale = m.kind === "sale" ? m : null;
    const inventory = m.kind === "locations" || m.kind === "stock" ? m : null;
    const isPO =
      /\b(?:purchase|purchased|supplier|purchase receipt|vendor|po)\b/.test(q);
    if (
      /\b(?:received|accepted)\b/.test(q) &&
      /\b(?:damaged|rejected|damages|defective)\b/.test(q) &&
      a.length >= 2
    ) {
      let ordered, received, rejected;
      for (let i = 0; i < a.length; i++) {
        const p = contexts[i].before,
          s = contexts[i].after;
        if (/\b(?:received|accepted|arrived)(?: only)?$/.test(p))
          received = a[i];
        else if (
          /\b(?:ordered|purchase order|out of|of)$/.test(p) &&
          !/^ (damaged|rejected)/.test(" " + s)
        )
          ordered = a[i];
        else if (/damaged|rejected|defective/.test(s + p)) rejected = a[i];
        else if (/ordered/.test(s)) ordered = a[i];
      }
      if (
        a.length > 3 ||
        received == null ||
        rejected == null ||
        rejected > received ||
        received > ordered
      )
        return err(
          "Give the order quantity, total received and rejected quantity separately.",
        );
      return reference(
        "pr",
        "Enter " +
          fmt(received) +
          " received, " +
          fmt(received - rejected) +
          " accepted and " +
          fmt(rejected) +
          " rejected on the Purchase Receipt. " +
          (ordered != null
            ? fmt(ordered - received) + " units have yet to arrive. "
            : "") +
          "Choose the accepted and rejected warehouses. Confirm with the supplier whether the rejected items will be replaced. Check the outstanding order quantity after posting.",
        graph(
          "A[Receive " +
            numberLabel(received) +
            "] --> B[Accept " +
            numberLabel(received - rejected) +
            "]",
          "A --> C[Reject " + numberLabel(rejected) + "]",
          "B --> D[Accepted warehouse]",
          "C --> E[Rejected warehouse]",
        ),
        {
          mode: "Receipt · calculation",
          diagramRequested: asksGraph,
          related: ["buy"],
        },
      );
    }
    if (
      /\b(?:return|returned|returns)\b/.test(q) &&
      /\b(?:customer|sales|invoiced|delivered)\b/.test(q) &&
      /\b(?:of|out of)\b/.test(q) &&
      a.length === 2 &&
      a[0] <= a[1]
    ) {
      return reference(
        "credit",
        "For " +
          fmt(a[0]) +
          " returned out of " +
          fmt(a[1]) +
          " delivered, the customer keeps " +
          fmt(a[1] - a[0]) +
          ". Check the document that reduced stock. Return against the Delivery Note if it issued the goods. If an invoice issued them, use that invoice’s return process. Record the stock receipt once.\n\nFor billed goods, issue a Credit Note against the original invoice for the returned quantity. For an unpaid invoice, apply the credit against the outstanding amount and verify the new balance.",
        null,
        { related: ["returns"], options: ["return"] },
      );
    }
    if (
      /\b(?:single|one|combined|consolidated) invoice\b/.test(q) &&
      /\b(?:ship|deliver|delivery|deliveries|shipment)\b/.test(q) &&
      a.length >= 2
    ) {
      let total = a[0],
        parts = a.slice(1);
      if (a.length === 2 && !/\border\b/.test(contexts[0].before)) {
        parts = a;
        total = plus(a);
      }
      if (parts.length < 2 || parts.length > 6 || plus(parts) !== total)
        return err(
          "Please specify the order quantity and the quantities for each delivery. They must add up to the amount you want to invoice.",
        );
      const chart = graph(
        ...parts.flatMap((n, i) => [
          "A[Sales Order · " +
            numberLabel(total) +
            "] --> D" +
            i +
            "[Delivery " +
            (i + 1) +
            " · " +
            numberLabel(n) +
            "]",
          "D" + i + " --> I[One Sales Invoice · " + numberLabel(total) + "]",
        ]),
        "I --> P[Allocate payment]",
      );
      return reference(
        "so",
        "Plan " +
          parts.length +
          " Delivery Notes for " +
          parts.map(fmt).join(" + ") +
          " = " +
          fmt(total) +
          " units. Submit each for the quantity actually shipped. After the last delivery, bring the unbilled rows from both deliveries into one Sales Invoice if the customer, currency and terms are compatible. Check quantities against the order and leave Update Stock off. Allocate the receipt when paid.".replace(
            "both deliveries",
            parts.length === 2 ? "both deliveries" : "all deliveries",
          ),
        chart,
        {
          related: ["partial", "collections"],
          mode: "Delivery plan · calculation",
        },
      );
    }
    if (
      /\b(?:adjustment|fee|tax|charges?|freight|interest|surcharge|cashback|shipping costs?|deduction|vat)\b/.test(
        q,
      ) &&
      /\b(?:paid|payments?|received)\b/.test(q)
    )
      return err(
        "I can subtract payments from a final invoice total. Please separate charges and adjustments from payments.",
      );
    const explicitInvoice =
      /\b(?:invoice|bill|invoiced|billed|outstanding|payment|payments|paid|pays|pay|settled|receipt of money)\b/.test(
        q,
      );
    const isShip =
      /\b(?:delivered|deliver|ship|shipped|dispatched|send|sent|dispatch)\b/.test(
        q,
      );
    const isPay = /\b(?:paid|pays|pay|payments?|settled|received)\b/.test(q);
    const freshSale = /\b(?:order|ordered|orders)\b/.test(q) && isShip;
    if (
      !isPO &&
      ((isShip && (freshSale || sale || /\bof\b/.test(q))) ||
        (/\b(?:ordered|customer orders|sales order)\b/.test(q) &&
          /\b(?:each|rate|per unit)\b/.test(q) &&
          !isPay))
    ) {
      let total,
        price,
        shipped = [],
        paid = [];
      for (let i = 0; i < a.length; i++) {
        const p = contexts[i].before,
          s = contexts[i].after;
        if (
          /\b(?:ordered|orders|order|order of|order for|qty ordered|order quantity)$/.test(
            p,
          ) ||
          /^(?:units? )?ordered\b/.test(s)
        )
          total = a[i];
        else if (
          /(?:\bat|@|\brate|\bprice)(?: of| is)?$/.test(p) ||
          /^(?:each|per unit)/.test(s)
        )
          price = a[i];
        else if (
          /\b(?:ship|shipped|send|sent|deliver|delivered|dispatch|dispatched)(?: only| another| just| now)?$/.test(
            p,
          ) ||
          /^(?:units? )?(?:delivered|shipped)/.test(s)
        )
          shipped.push(a[i]);
        else if (shipped.length && /\b(?:out of|of)$/.test(p)) total = a[i];
        else if (/\b(?:paid|pays|pay|payment)$/.test(p)) paid.push(a[i]);
        else if (shipped.length && /\band(?: then)?$/.test(p))
          shipped.push(a[i]);
        else
          return err(
            "I could not match each figure to an order, shipment, unit price or receipt. Please label each amount.",
          );
      }
      if (total == null && !sale)
        return err("How many units were originally ordered?");
      if (
        price != null &&
        total == null &&
        sale?.rate != null &&
        price !== sale.rate
      )
        return err(
          "The unit rate changed. Please give each order and rate as a separate example.",
        );
      if (
        total == null &&
        currency &&
        sale.currency &&
        currency !== sale.currency
      )
        return err("Use the same currency as the original order.");
      const old =
        total == null
          ? sale
          : {
              kind: "sale",
              ordered: total,
              shipped: 0,
              currency,
              paid: [],
              amount: null,
            };
      const next = {
        ...old,
        rate: price ?? old.rate,
        shipped: old.shipped + plus(shipped),
        currency: currency || old.currency,
      };
      if (next.shipped > next.ordered)
        return err(
          "The shipment exceeds the order by " +
            fmt(next.shipped - next.ordered) +
            ". Check earlier shipments and the ordered quantity.",
        );
      const remaining = next.ordered - next.shipped;
      const lines = [
        [
          "Order balance",
          fmt(next.ordered) +
            " ordered − " +
            fmt(next.shipped) +
            " delivered = " +
            fmt(remaining) +
            " to ship",
        ],
      ];
      let message =
        fmt(remaining) +
        " to ship. " +
        fmt(next.shipped) +
        " of " +
        fmt(next.ordered) +
        " units delivered.";
      if (next.rate != null && next.shipped) {
        const money = (n) => next.currency + fmt(n);
        if (!Number.isSafeInteger(next.shipped * next.rate))
          return err(
            "This quantity and rate are too large to calculate precisely here.",
          );
        const amount = Math.round((next.shipped * next.rate) / 100);
        lines.push([
          "Delivered value",
          fmt(next.shipped) + " × " + money(next.rate) + " = " + money(amount),
        ]);
        message +=
          " Delivered goods total " +
          money(amount) +
          " before taxes and discounts.";
        if (old.amount == null || old.paid.length === 0) next.amount = amount;
        else if (shipped.length)
          message +=
            " The earlier invoice example stays at " +
            money(old.amount) +
            " until you enter another bill.";
        if (paid.length) {
          next.paid = old.paid.concat(paid);
          const difference = next.amount - plus(next.paid);
          message +=
            " Assuming the delivered goods were invoiced, " +
            money(Math.abs(difference)) +
            (difference < 0 ? " excess received." : " outstanding.");
        }
      } else if (paid.length)
        return err(
          "Please provide the invoice amount or unit price before applying a payment.",
        );
      const chart = graph(
        "A[Ordered " +
          numberLabel(next.ordered) +
          "] --> B[Delivered " +
          numberLabel(next.shipped) +
          "]",
        "A --> C[Remaining " + numberLabel(remaining) + "]",
        "B --> D[Check and invoice delivered items]",
      );
      return result("partial", message, lines, next, chart);
    }
    if (
      !isPO &&
      ((explicitInvoice &&
        (isPay || /\b(?:billed|invoice|outstanding)\b/.test(q))) ||
        ((m.kind === "invoice" || sale) &&
          isPay &&
          !/\b(?:units|items|goods|stock|warehouse)\b/.test(q)))
    ) {
      if (
        /\b(?:against|for|of|number|no)\s+(?:invoice|bill)\s*\d+|(?:invoice|bill)\s*(?:no\.?|#|number|id)\s*\d+/.test(
          q,
        )
      )
        return err(
          "Please give the invoice amount rather than a document number.",
        );
      let total,
        payments = [];
      for (let i = 0; i < a.length; i++) {
        const p = contexts[i].before,
          s = contexts[i].after;
        if (
          /\b(?:paid|pays|pay|received|payment|payments|settled|collected)(?: only| another| again| me| of| is| was| in cash| just| today| yesterday| amount| now| total| so far)*[=: ]*$/.test(
            p,
          ) ||
          (/^(?:paid|received)\b/.test(s) && !/\b(invoice|bill)$/.test(p))
        )
          payments.push(a[i]);
        else if (
          /\b(?:invoice|invoice value|bill|billed|invoiced|total due|due|outstanding|total)(?: is| was| of| amount| for| total| value| balance)*[=: ]*$/.test(
            p,
          ) ||
          /^(?:invoice|bill)\b/.test(s) ||
          (payments.length &&
            /\b(?:of|out of|against|against an invoice of)$/.test(p))
        ) {
          if (total != null)
            return err(
              "Give one invoice total at a time so I can match each payment.",
            );
          total = a[i];
        } else if (
          payments.length &&
          /^(?:[ ,+&]|then |and |plus |another |also |later |today |yesterday )*(?:and|plus|then|another|also|[+&,])?$/.test(
            p,
          )
        )
          payments.push(a[i]);
        else
          return err(
            "Please label the invoice total and every payment, for example “Invoice 15000, paid 4000 and paid 3000”.",
          );
      }
      const old = total == null && (m.kind === "invoice" || sale) ? m : null;
      if (old?.currency && currency && old.currency !== currency)
        return err("The payment currency differs from the earlier invoice.");
      const next = old
        ? { ...old, currency: currency || old.currency }
        : { kind: "invoice", amount: total, paid: [], currency };
      if (next.amount == null)
        return err("What is the invoice total for this payment?");
      if (
        next.paid.length &&
        /\b(?:so far|total paid|paid in total|already paid|cumulative)\b/.test(
          q,
        )
      )
        return err(
          "Is this an additional payment or a replacement for the total already paid? Enter “paid another” for a new receipt, or give the invoice total and all payments together.",
        );
      next.paid = next.paid.concat(payments);
      const paid = plus(next.paid),
        balance = next.amount - paid,
        money = (x) => next.currency + fmt(x);
      const message =
        (balance < 0
          ? money(-balance) + " excess received."
          : money(balance) + " outstanding.") +
        " " +
        money(next.amount) +
        " billed less " +
        money(paid) +
        " received." +
        (balance < 0 ? " Check the unallocated credit." : "") +
        (next.kind === "sale"
          ? " This assumes the delivery was invoiced at its stated rate without taxes or discounts."
          : " This assumes no other adjustments.");
      const lines = [
        [
          "Payments",
          next.paid.length
            ? next.paid.map(money).join(" + ") +
              (next.paid.length > 1 ? " = " + money(paid) : "")
            : "None supplied",
        ],
        [
          balance < 0 ? "Excess" : "Balance",
          money(next.amount) +
            " − " +
            money(paid) +
            " = " +
            (balance < 0 ? "−" : "") +
            money(Math.abs(balance)),
        ],
      ];
      const chart = graph(
        "A[Invoice " +
          numberLabel(next.amount) +
          "] --> B[Received " +
          numberLabel(paid) +
          "]",
        "B --> C[" +
          (balance < 0 ? "Excess " : "Outstanding ") +
          numberLabel(Math.abs(balance)) +
          "]",
      );
      return result("collections", message, lines, next, chart);
    }
    if (
      /\b(?:counted|physical count|actually found|physically|actual count)\b/.test(
        q,
      ) &&
      /\b(?:erpnext|shows|system|books|expected|recorded|ledger)\b/.test(q)
    ) {
      if (a.length !== 2)
        return err(
          "Give one system quantity and one physical count for the same item and warehouse.",
        );
      const physicalFirst =
        /counted|physical|found/.test(contexts[0].before) ||
        (/\b(?:counted|physically)\b/.test(contexts[0].after) &&
          !/\b(?:system|shows|ledger)\b/.test(contexts[0].before));
      const [actual, system] = physicalFirst ? a : [a[1], a[0]],
        diff = actual - system;
      return result(
        "counting",
        fmt(system) +
          " recorded and " +
          fmt(actual) +
          " counted. " +
          (diff === 0
            ? "The quantities match."
            : "There is a " +
              (diff < 0 ? "shortage" : "surplus") +
              " of " +
              fmt(Math.abs(diff)) +
              ". Investigate first. If a correction is verified, enter " +
              fmt(actual) +
              " as the actual quantity."),
        [["Variance", fmt(actual) + " − " + fmt(system) + " = " + fmt(diff)]],
        { kind: "counting" },
        null,
      );
    }
    const location = locations(q, a, inventory, err);
    if (location) return location;
    if (
      !isPO &&
      !currency &&
      (/\b(?:start|started|have|had|opening|starting|on hand|initial|stock|inventory)\b/.test(
        q,
      ) ||
        inventory?.kind === "stock") &&
      /\b(?:received|receive|bought|sold|sell|issued|transferred|moved|transfer|purchased|consumed|have|had|opening|start|started)\b/.test(
        q,
      )
    ) {
      let start, last;
      const moves = [];
      for (let i = 0; i < a.length; i++) {
        const p = contexts[i].before;
        if (
          /\b(?:start|started|starting|have|had|opening|initial|on hand|stock|stock balance)(?: with| is| was| of| quantity| balance| stock| inventory| at| now| currently)*[ :=]*$/.test(
            p,
          ) &&
          !/\b(?:sold|received|issued|moved|transferred|purchased|transfer|bought|sell|receive)\b/.test(
            p,
          )
        ) {
          if (start != null)
            return err(
              "Please give one opening quantity or name the two warehouses separately.",
            );
          start = a[i];
          continue;
        }
        let kind;
        if (
          /\b(?:received|receive|bought|purchased|added|add|purchase)\b/.test(p)
        )
          kind = "Receipt";
        else if (
          /\b(?:sold|sell|issue|issued|consumed|dispatched|shipped|used)\b/.test(
            p,
          )
        )
          kind = "Issue";
        else if (/\b(?:transfer|transferred|moved|move)\b/.test(p))
          kind = "Transfer";
        else if (last && /\b(?:and|plus|another)\s*$/.test(p)) kind = last;
        if (!kind)
          return err(
            "Label the opening quantity and each receipt, issue or internal transfer.",
          );
        last = kind;
        moves.push({ kind, qty: a[i] });
      }
      if (start == null && inventory?.kind !== "stock")
        return err(
          "What is the opening quantity? Please give it together with the receipts and issues.",
        );
      const opening = start ?? inventory.balance;
      let balance = opening;
      const lines = [["Opening", fmt(opening) + " units"]];
      for (const { kind, qty } of moves) {
        if (kind !== "Receipt" && qty > balance)
          return err(
            "An issue or transfer is larger than the available quantity at that step. Please check the order of movements.",
          );
        balance += kind === "Receipt" ? qty : kind === "Issue" ? -qty : 0;
        lines.push([
          kind,
          (kind === "Receipt" ? "+ " : kind === "Issue" ? "− " : "") +
            fmt(qty) +
            (kind === "Transfer" ? " moved internally" : " → " + fmt(balance)),
        ]);
      }
      const totalIn = plus(
          moves.filter((x) => x.kind === "Receipt").map((x) => x.qty),
        ),
        totalOut = plus(
          moves.filter((x) => x.kind === "Issue").map((x) => x.qty),
        );
      const chart = graph(
        "A[Opening " +
          numberLabel(opening) +
          "] --> B[Receipts " +
          numberLabel(totalIn) +
          "]",
        "B --> C[Issues " + numberLabel(totalOut) + "]",
        "C --> D[Closing " + numberLabel(balance) + "]",
      );
      return result(
        "stock",
        fmt(balance) +
          " units remain across all locations. " +
          fmt(opening) +
          " opening + " +
          fmt(totalIn) +
          " received − " +
          fmt(totalOut) +
          " issued." +
          (moves.some((x) => x.kind === "Transfer")
            ? " Internal transfers do not change this total."
            : ""),
        lines,
        { kind: "stock", balance },
        chart,
      );
    }
    return null;
  }
  function locations(q, a, m, err) {
    // Names are parsed as data only. They never enter diagram syntax.
    const entries = new Map();
    const key = (s) =>
      s
        .trim()
        .replace(
          /^(?:(?:and|i have|warehouse|the|in|at|our|my|initially|from|to|then|now|we have|store)\s+)+/,
          "",
        )
        .replace(/\s+(?:store|warehouse)$/, "")
        .trim();
    const show = (s) => s.replace(/\b\w/g, (x) => x.toUpperCase());
    const n = "[a-z][a-z_-]*(?: [a-z][a-z_-]*){0,2}";
    const num = "(\\d+(?:\\.\\d+)?)";
    const put = (name, v) => {
      const k = key(name);
      if (
        k &&
        !/^(?:i|we|you|system|customer|invoice|order|erpnext|it|stock|inventory|count|warehouse|opening|balance|this|there|stock ledger)$/.test(
          k,
        )
      )
        entries.set(k, unit(v));
    };
    for (const match of q.matchAll(
      new RegExp(
        "(?:^|[.;,]|\\band\\b)\\s*(" +
          n +
          ") (?:has|holds|contains|starts with|had|stock is|balance is|has stock of) " +
          num,
        "g",
      ),
    ))
      put(match[1], match[2]);
    for (const match of q.matchAll(
      new RegExp(
        "(?:^|\\bhave |\\bwith |, |\\band )" +
          num +
          " (?:units? |pieces? |items? )?(?:in|at) ([a-z_-]+(?: (?!and\\b|then\\b|transfer\\b|now\\b|sell\\b)[a-z_-]+)?)",
        "g",
      ),
    ))
      put(match[2], match[1]);
    if (!entries.size && m?.kind !== "locations") return null;
    if (
      entries.size === 1 &&
      /\b(?:received|sold|sell|issued|moved)\b/.test(q) &&
      !/\b(?:at|from|to|in)\b/.test(q)
    )
      return null;
    const balances = entries.size ? new Map(entries) : new Map(m.balances);
    const open = new Map(balances);
    let assumed = entries.size ? "" : m?.assumed || "";
    const actions = Array.from(
      q.matchAll(
        /\b(transfer(?:red)?|moved?|sell|sold|issued?|received?|bought|purchased)\s+(?:another |only )?(\d+(?:\.\d+)?)\s*(?:more )?(?:units? |items? |pieces? )?(?:from |at |in |into |to )?([a-z_-]+(?: (?!to\b|and\b|then\b|is\b|now\b|what\b|how\b)[a-z_-]+)?)(?: to (?:the )?([a-z_-]+(?: (?!and\b|then\b|now\b|what\b|how\b)[a-z_-]+)?))?/g,
      ),
    );
    const unnamed = q.match(
      /\b(?:transfer(?:red)?|moved?)\s+(\d+(?:\.\d+)?)\s*(?:units? )?to ([a-z_-]+)/,
    );
    if (!actions.length && !entries.size) return null;
    if (actions.length + entries.size !== a.length)
      return err(
        "Please specify quantities and locations separately, such as “Main has 50, Shop has 10. Transfer 5 from Main to Shop”.",
      );
    for (const [_, verb, v, source, target] of actions) {
      const qty = unit(v),
        transfer = /^(?:move|transfer)/.test(verb),
        incoming = /^(?:receive|bought|purchas)/.test(verb);
      let from = key(source),
        to = target && key(target);
      if (transfer && !to && unnamed) {
        to = key(unnamed[2]);
        const others = Array.from(balances.keys()).filter((k) => k !== to);
        if (others.length === 1) from = others[0];
        else return err("Specify the source and destination warehouses.");
      }
      if (!balances.has(from) && !incoming)
        return err(
          "I need the starting balance of " +
            show(from) +
            " to calculate this movement.",
        );
      if (!incoming && balances.get(from) < qty)
        return err(
          show(from) +
            " has only " +
            fmt(balances.get(from)) +
            " units. Check the source warehouse or missing receipts.",
        );
      if (transfer) {
        if (!to || to === from)
          return err("Specify two different locations for the transfer.");
        if (!balances.has(to)) {
          if (balances.size !== 1)
            return err(
              "What is the opening quantity at " +
                show(to) +
                "? Include both opening balances and the transfer.",
            );
          balances.set(to, 0);
          open.set(to, 0);
          assumed = show(to);
        }
        balances.set(to, balances.get(to) + qty);
      }
      if (incoming && !balances.has(from))
        return err(
          "Please include the starting balance at " + show(from) + ".",
        );
      balances.set(from, balances.get(from) + (incoming ? qty : -qty));
    }
    const lines = Array.from(balances, ([name, qty]) => [
      show(name),
      fmt(open.get(name)) + " → " + fmt(qty) + " units",
    ]);
    const total = plus([...balances.values()]);
    const message =
      Array.from(
        balances,
        ([name, qty]) => show(name) + " has " + fmt(qty),
      ).join(". ") +
      ". Combined stock is " +
      fmt(total) +
      " units." +
      (assumed
        ? " This assumes " +
          assumed +
          " opened at zero. Give both starting balances to change this."
        : "");
    const chart = graph(
      ...[...balances.values()].map(
        (qty, i) =>
          "L" +
          i +
          "[Location " +
          (i + 1) +
          " · " +
          numberLabel(qty) +
          "] --> T[Total " +
          numberLabel(total) +
          "]",
      ),
    );
    return result(
      actions.some((x) => /move|transfer/.test(x[1])) ? "transfer" : "stock",
      message,
      lines,
      { kind: "locations", balances: [...balances], assumed },
      chart,
    );
  }
  function approvalCase(q, currency, memory) {
    const threshold = q.match(
      /(?:above|over|exceeds?|greater than|more than|at least|>=|>)\s*(\d+(?:\.\d{1,2})?)(?!\d|\.\d)\s*(k\b|lakh\b)?/,
    );
    if (!threshold) return null;
    if (
      (
        q.match(
          /(?:above|over|exceeds?|greater than|more than|at least|>=|>|below|under|less than)\s*\d/g,
        ) || []
      ).length > 1
    )
      return clarify(
        "Please give one threshold for the two approval bands.",
        memory,
      );
    const n =
      unit(threshold[1]) *
      (threshold[2] === "k" ? 1000 : threshold[2] ? 100000 : 1);
    if (n <= 0 || n > 1e12)
      return clarify(
        "Please give one positive approval threshold in full.",
        memory,
      );
    const inc = /at least|>=/.test(threshold[0]);
    const doc = /sales order/.test(q)
      ? "Sales Order"
      : /invoice/.test(q)
        ? "Invoice"
        : "Purchase Order";
    const needed = q.match(
      /\b(two|three|[23])(?: levels? of| separate| manager)? (?:approvals?|approvers?|sign offs?)\b/,
    );
    const levels = needed
      ? { one: 1, two: 2, three: 3 }[needed[1]] || +needed[1]
      : 0;
    if (
      levels < 2 ||
      /\b(?:[4-9]|four|five) (?:approvals?|approvers?)\b/.test(q)
    )
      return clarify(
        "Please specify the approval steps for higher and lower amounts. I can map two or three approvals above the threshold.",
        memory,
      );
    const lowSkip =
      /\b(?:auto approve|no approval|skip approval|automatically approved)\b/.test(
        q,
      );
    const condition =
      (inc ? "At least " : "Above ") + (currency || "") + fmt(n);
    const chart = graph(
      "A[Draft " + doc + '] --> B{"' + condition + '?"}',
      "B -->|Yes| C[Approval 1]",
      "C -->|Approved| D[Approval 2]",
      ...(levels === 3
        ? [
            "D -->|Approved| E[Approval 3]",
            "E -->|Approved| F[Submit " + doc + "]",
            "E -->|Return| A",
          ]
        : ["D -->|Approved| F[Submit " + doc + "]"]),
      ...(lowSkip
        ? ["B -->|No| F"]
        : [
            "B -->|No| L[Single approval]",
            "L -->|Approved| F",
            "L -->|Return| A",
          ]),
      "C -->|Return| A",
      "D -->|Return| A",
    );
    const value = currency + fmt(n),
      boundary = inc ? "higher" : "lower";
    return reference(
      "flow",
      condition +
        " requires " +
        levels +
        " approvals. " +
        (lowSkip
          ? "The lower band can go straight to submission."
          : "The lower band has one approval.") +
        " Exactly " +
        value +
        " follows the " +
        boundary +
        " band.\n\nCreate a Workflow for " +
        doc +
        " with a draft, review states and a final submitted state. Assign the permitted roles to each transition. Route by the chosen amount field, using the same currency throughout. Include a return to draft. Test amounts below, at and above " +
        value +
        " with each role.",
      chart,
      { mode: "Approval plan · reference", related: ["approval", "access"] },
    );
  }
  function developerCase(question, norm, previous, scope) {
    if (
      previous?.field &&
      /^(?:and |so )?(?:what|which|where) (?:doctype |record |document |table )?(?:does|is) (?:this|that|it|the field)(?: field)? (?:link|linked|point|refer|connected)(?: to)?$/.test(
        norm,
      )
    ) {
      const f = previous.field,
        doc = getDoc(previous.docId);
      if (!doc || (scope !== "All" && doc.product !== scope)) return null;
      return {
        docId: doc.id,
        tableId: doc.id,
        field: f,
        mode: "Reference · v16 field",
        text:
          doc.title +
          "." +
          f[0] +
          (f[2] === "Link"
            ? " links to the " + f[3] + " DocType."
            : " has type " + f[2] + ". It has no fixed Link target."),
      };
    }
    if (scope === "ERPNext") return null;
    if (
      /\b(?:filter|set query|set_query|dropdown|restrict|limit)\b/.test(norm) &&
      /\b(?:item code|item link|stock items|stock item)\b/.test(norm) &&
      /\b(?:child|sales order|purchase order|sales invoice|purchase invoice|delivery note|quotation|purchase receipt|items table)\b/.test(
        norm,
      )
    ) {
      const owner = [
        "Sales Order",
        "Sales Invoice",
        "Purchase Order",
        "Purchase Invoice",
        "Delivery Note",
        "Quotation",
        "Purchase Receipt",
      ].find((n) => hasTerm(norm, n));
      if (!owner) return null;
      const table = KB.tables.find((t) => t.title === owner);
      const field = table?.fields.find(
        (f) => f[0] === "items" && f[2] === "Table",
      );
      const child = KB.tables.find((t) => t.title === field?.[3]);
      const item = KB.tables.find((t) => t.title === "Item");
      if (
        !child?.fields.some((f) => f[0] === "item_code" && f[3] === "Item") ||
        !item
      )
        return null;
      const filters = [];
      if (/\b(?:disabled only|only disabled|disabled items only)\b/.test(norm))
        filters.push("disabled: 1");
      else filters.push("disabled: 0");
      if (/\b(?:stock|stocked|inventory)\b/.test(norm))
        filters.push(
          /\b(?:non stock|not stock|non inventory)\b/.test(norm)
            ? "is_stock_item: 0"
            : "is_stock_item: 1",
        );
      if (
        !filters.every((f) => item.fields.some((x) => x[0] === f.split(":")[0]))
      )
        return null;
      const code =
        'frappe.ui.form.on("' +
        owner +
        '", {\n  setup(frm) {\n    frm.set_query("item_code", "items", () => ({\n      filters: { ' +
        filters.join(", ") +
        " }\n    }));\n  }\n});";
      return {
        docId: "link",
        mode: "Client Script · v16 schema",
        text:
          "Attach this Client Script to " +
          owner +
          ". The items table contains " +
          child.title +
          " rows. Set the item_code query in setup. The filter fields belong to Item.\n\nCheck for an existing item query before replacing it. Merge any required business filters and test with an ordinary user. A dropdown filter alone does not enforce server permissions.",
        code,
        schemaRefs: [table.id, child.id, item.id],
        options: ["childjs", "form"],
      };
    }
    return null;
  }
  return { read, unchanged };
})();
function planTurn(question, previous, scope = "All", force) {
  const prior = scenarioEngine.unchanged(previous);
  const custom = scenarioEngine.read(question, previous, scope, force);
  const plan = custom || routedTurn(question, previous, scope, force);
  if (
    custom &&
    /\b(?:without|no|skip) (?:the )?(?:flowchart|mermaid|diagram|graph|chart)\b/.test(
      normalized(question),
    )
  )
    plan.diagramRequested = false;
  if (custom?.work) {
    plan.noDiagram =
      /\b(?:no|without|skip) (?:the )?(?:diagram|graph|chart|flowchart|mermaid)\b/.test(
        normalized(question),
      );
    plan.focus = flowRequests.test(normalized(question))
      ? "diagram"
      : "example";
    plan.memory = {
      ...plan.memory,
      summary: plan.scenario,
      docId: plan.docId,
      chart: plan.chart,
    };
  }
  if (
    !custom &&
    plan.lessonKey &&
    /\d/.test(question.replace(/\bv16\b/gi, "")) &&
    /\b(?:units|paid|received|ordered|delivered|stock|invoice|total|outstanding|shipped|transfer|sold|payment)\b/i.test(
      question,
    )
  ) {
    plan.omitExample = true;
  }
  if (
    !custom &&
    plan.lessonKey &&
    !force &&
    previous?.work &&
    previous.lessonKey === plan.lessonKey &&
    flowFollow.test(normalized(question))
  ) {
    plan.scenario = previous.scenario;
    plan.work = previous.work;
    plan.chart = previous.chart;
  }
  if (!Object.hasOwn(plan, "memory")) plan.memory = prior;
  plan.beforeCase = prior;
  return plan;
}
