# FrappeMind Chat

FrappeMind 64M is an independent adaptation of [MiniMind-3](https://github.com/jingyaogong/minimind) for ERPNext and Frappe v16. The chat runs inference, retrieval, calculations and diagram rendering in the browser. It does not connect to a live ERP system.

## Run locally

Use a current browser with WebAssembly SIMD support. From the repository root, serve the static files over HTTP.

    python3 -m http.server 8080 --bind 127.0.0.1 --directory dist

Open [FrappeMind Chat](http://127.0.0.1:8080/) or [the archived Revision 3 chat](http://127.0.0.1:8080/revision-3.html). The first load reads about 74 MB of model assets. Keep the eight model segments and workflow checkpoint together in the dist directory.

## Try a conversation

1. Ask “A customer ordered 18 units at ₹750 each and I delivered 11. How many remain?”
2. Follow with “They paid ₹3,000 against that invoice. How much is outstanding?”
3. Use **Reset figures** before starting another calculation.

For a diagram, try “Draw the approval workflow for purchase orders above ₹50,000 that need two approvals. Lower amounts need one.”

## How it works

- A 63,912,192-parameter model runs in a local WebAssembly worker. A compressed weight difference switches the same model between workflow summaries and individual lookups.
- Local retrieval covers 81 guides and 6,294 indexed fields. The app also links to manual entries and v16 DocType definitions.
- The 22 walkthroughs combine checked model summaries with authored steps, source links and Mermaid diagrams. A local calculator handles supported orders, payments and warehouse movements.
- Chats stay in the current tab. Export Markdown to keep a conversation. Check calculations, generated scripts and linked documentation before using them on an ERP site.

## Tests and training

See [the test and training guide](tests/README.md) for commands, evaluation scope, checkpoint preparation and limitations. The review questions are development regressions. They were used to improve the app.

## Attribution

The original MiniMind authors, Frappe, ERPNext and Mermaid contributors retain their respective rights. See [sources, pinned versions and license notices](dist/NOTICES.txt). FrappeMind is independent of the upstream projects.
