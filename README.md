# FrappeMind Chat

FrappeMind 64M is an independent adaptation of [MiniMind-3](https://github.com/jingyaogong/minimind) for ERPNext and Frappe v16. The chat runs inference, retrieval, calculations and diagram rendering in the browser. It does not connect to a live ERP system.

## Run locally

Use a current browser with WebAssembly SIMD support. From the repository root, serve the static files over HTTP.

    python3 -m http.server 8080 --bind 127.0.0.1 --directory dist

Open [FrappeMind Chat](http://127.0.0.1:8080/), [Revision 4](http://127.0.0.1:8080/revision-4.html) or [Revision 3](http://127.0.0.1:8080/revision-3.html). The first load reads about 74 MB of model assets. Keep the eight model segments and workflow checkpoint together in the dist directory.

## Revision 6 test chat

Choose **Copy chat** in the header to copy the current conversation as Markdown, including questions, code, links, diagram source and completed experimental drafts. If clipboard access is disabled, the app selects the text in a dialog for manual copying.

Try “Create api to list active customers” and follow it with “Now include territory and limit to 15”. The API example uses the standard Customer enabled flag and checks the schema before selecting fields. It cannot query your live ERP or see custom fields.

**Try Qwen 0.5B** offers a local comparison for questions with a retrieved source. The first option downloads a verified 491 MB file from Hugging Face. You can also select that file from disk. The browser sends no chat content to the model host. Qwen stays in memory until you switch it off or close the tab. If it cannot start, the standard chat remains available. The local 64M weights are unchanged.

See [the test report and raw model results](benchmark/r6/README.md) for limitations. Open [Revision 5](http://127.0.0.1:8080/revision-5.html) for the previous build.

## Revision 5

Use **Search v16 sources** in the sidebar or the link on the welcome screen. Select a result to see its explanation, code or standard schema and a link to the pinned source. Change the product below the message box to narrow results.

Try these questions in new chats.

- “Why did a reorder fire when there is still stock on the shelf?”
- “How do I get goods out of a transit warehouse?”
- “What are the options for Payment Entry payment_type?”
- “How do I prevent duplicate background jobs with frappe.enqueue?”

The browser still runs FrappeMind 64M. Revision 5 changes retrieval and the chat interface. Direct answers have a v16 reference label. The [benchmark and local 4B experiment](benchmark/README.md) include a separate optional command-line Q&A tool, the raw replies and known errors. The website never sends the question to that server.

## Try a conversation

1. Ask “A customer ordered 18 units at ₹750 each and I delivered 11. How many remain?”
2. Follow with “They paid ₹3,000 against that invoice. How much is outstanding?”
3. Use **Reset figures** before starting another calculation.

For a diagram, try “Draw the approval workflow for purchase orders above ₹50,000 that need two approvals. Lower amounts need one.”

## How it works

- A 63,912,192-parameter model runs in a local WebAssembly worker. A compressed weight difference switches the same model between workflow summaries and individual lookups.
- The previous 81 guides are joined by 26 reference guides, 10,350 standard fields across 868 DocTypes, and 437 indexed Python signatures with source excerpts. The offline index covers selected material. Some topics still have just a manual link.
- The 22 walkthroughs combine checked model summaries with authored steps, source links and Mermaid diagrams. A local calculator handles supported orders, payments and warehouse movements.
- Chats stay in the current tab. Export Markdown to keep a conversation. Check calculations, generated scripts and linked documentation before using them on an ERP site.

## Tests and training

See [the test and training guide](tests/README.md) for commands, evaluation scope, checkpoint preparation and limitations. The review questions are development regressions. They were used to improve the app.

## Regenerate the source index

Use Python 3.12. Check out [ERPNext 16.64.0](https://github.com/frappe/erpnext/tree/d22758970c61af330a666f1e2720eb8ed78750c4) and [Frappe 16.68.0](https://github.com/frappe/frappe/tree/1e59ebb8121933131de8bea83d58e8e6c80ac43b). Put the two Python package directories under one source root as sources/erpnext and sources/frappe. For separate checkouts use symlinks from that directory to the inner package directories. The build reads local files, so verify each checkout revision first.

    python3 reference/build.py sources
    node tests/reference.cjs sources
    node reference/query.cjs "What is a product bundle?"

The compiler reads DocType JSON and Python syntax trees. It excludes layout controls, empty field lists, and private functions. Indexed Python signatures omit annotations. Text is shortened for display. Review notes.js and its source links separately on version changes. The application uses standard definitions, which may differ on a customized site.

## Attribution

The original MiniMind authors, Frappe, ERPNext and Mermaid contributors retain their respective rights. See [sources, pinned versions and license notices](dist/NOTICES.txt). FrappeMind is independent of the upstream projects.
