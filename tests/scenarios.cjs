const fs = require("node:fs"),
  vm = require("node:vm"),
  assert = require("node:assert/strict");
const run = vm.createContext({ console });
vm.runInContext(
  ["retrieve", "dialogue", "workflows", "cases"]
    .map((f) => fs.readFileSync("dist/" + f + ".js", "utf8"))
    .join("\n") + "\nthis.ask=planTurn;",
  run,
);
const { ask } = run;
let n = 0;
function expect(q, pattern, previous) {
  const p = ask(q, previous);
  assert.match(
    p.scenario || p.text || "",
    pattern,
    q + " → " + (p.scenario || p.text || p.mode),
  );
  n++;
  return p;
}
const amount = (n) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
for (let i = 0; i < 100; i++) {
  const issued = 157 + i,
    first = 12 + i,
    second = i + 4.5,
    received = 21 + i;
  const punctuation = [".", ",", "?", " units.", ""][i % 5];
  const total = 10000 + i * 81.75;
  const paid1 = i * 11.5,
    paid2 = 173 + i;
  const paid = ask(
    "Invoice ₹" +
      amount(total) +
      ". Customer paid ₹" +
      amount(paid1) +
      " and " +
      (i % 2 ? "then paid " : "") +
      "₹" +
      amount(paid2) +
      [".", ",", "?", " today", ""][i % 5],
  );
  assert.equal(
    paid.memory?.amount - paid.memory?.paid.reduce((a, b) => a + b, 0),
    Math.round((total - paid1 - paid2) * 100),
  );
  assert(
    paid.scenario.startsWith(
      "₹" + amount(total - paid1 - paid2) + " outstanding",
    ),
  );
  n++;
  expect(
    "Started with " +
      issued +
      " units, received " +
      first +
      " units and received " +
      second +
      " more. Sold " +
      received +
      " units.",
    new RegExp("^" + amount(issued + first + second - received) + " units"),
  );
  const order = expect(
    "A customer ordered " +
      issued +
      " units at ₹" +
      received +
      " each and we delivered " +
      first +
      punctuation +
      " How many remain?",
    new RegExp("^" + (issued - first) + " to ship"),
  );
  assert(order.scenario.includes("₹" + amount(received * first) + " before"));
  const follow = expect(
    "They paid ₹" + paid1 + " against that invoice.",
    new RegExp("^₹" + amount(received * first - paid1) + " outstanding"),
    order,
  );
  assert.equal(follow.memory.shipped, first * 100);
  const locations = expect(
    "Main has " +
      issued +
      " units and Shop has " +
      first +
      ". Transfer " +
      received +
      " from Main to Shop.",
    new RegExp(
      "Main has " + (issued - received) + ". Shop has " + (first + received),
    ),
  );
  assert.equal(
    locations.memory.balances.reduce((sum, [, qty]) => sum + qty, 0),
    (issued + first) * 100,
  );
}
console.log("Parameterized arithmetic checks", n);
let data = ask("I have 100 units in Main Warehouse.");
data = expect(
  "Transfer 30 to Shop.",
  /Shop has 30.*assumes Shop opened at zero/,
  data,
);
data = expect(
  "Sell 10 from Shop.",
  /Main has 70. Shop has 20. Combined stock is 90/,
  data,
);
const denied = ask("Sell 200 from Shop.", data);
assert.equal(denied.clarify, true);
assert.strictEqual(denied.memory, data.memory);
assert.equal(ask("Reset figures", denied).memory, null);
assert(!ask("Paid another 20").scenario);
const invoice = ask("Invoice ₹20,000, paid ₹5,000.");
assert.deepEqual(invoice.memory.paid.join(), "500000");
expect("I paid another ₹1000", /14,000 outstanding/, invoice);
expect("Paid ₹2000", /13,000 outstanding/, invoice);
assert.equal(ask("I paid $50", invoice).clarify, true);
assert.equal(ask("Invoice ₹200 and paid $20").clarify, true);
assert.equal(ask("Invoice 1500 and paid 20%").clarify, true);
assert.equal(
  ask("Invoice 1500 paid 1100 and 400 and 500").memory.paid.length,
  3,
);
assert.equal(
  ask("Invoice 4000 paid 500 and 1000 tax adjustment").work,
  undefined,
);
assert.equal(ask("Invoice 1500 and paid 20.555").clarify, true);
assert.equal(ask("I ordered 5 units and delivered 12").clarify, true);
assert.equal(
  ask("Show me my stock today", data).mode,
  "Reference · no live data",
);
assert.equal(ask("Sales Invoice due_date").field[0], "due_date");
assert.equal(ask("System shows 105 but I counted 98").memory.kind, "counting");
assert.equal(
  ask("Show me my outstanding invoices today", invoice).mode,
  "Reference · no live data",
);
assert.equal(ask("Invoice 15000 paid 1000", null, "Frappe").work, undefined);
assert.equal(
  ask("Invoice 500 and paid 200", {
    ...invoice,
    mode: "Stopped",
    beforeCase: null,
  }).memory.amount,
  50000,
);
const code = ask(
  "Write a Frappe client script to filter item_code in Sales Order Item to enabled stock items only.",
).code;
let validated = false;
vm.runInNewContext(code, {
  frappe: {
    ui: {
      form: {
        on(owner, handlers) {
          assert.equal(owner, "Sales Order");
          handlers.setup({
            set_query(name, parent, query) {
              assert.equal(name, "item_code");
              assert.equal(parent, "items");
              assert.equal(query().filters.is_stock_item, 1);
              assert.equal(query().filters.disabled, 0);
              validated = true;
            },
          });
        },
      },
    },
  },
});
assert(validated);
console.log(
  "Context, reset, ambiguity, scopes and client script checks passed",
);
