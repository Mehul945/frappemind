# FrappeMind workflow checks

Use Node 24. From the repository root run the following commands.

    npm install --no-save --no-package-lock jsdom@26.1.0
    node tests/direct.cjs
    node tests/routes.cjs
    node tests/graphs.cjs
    node tests/chat.cjs

The direct test loads Revision 7 with the real WebAssembly worker in a simulated DOM. It compares chat responses with benchmark outputs, verifies the checkpoint download and checks the network paths, worker inputs, copy, stop, history, switching weights and failed verification. See the [direct benchmark](../benchmark/r7/README.md). The other tests cover archived releases, with chat.cjs defaulting to revision-6.html.

The 60 routing checks cover the 22 workflows and follow-up questions. These are development tests used to refine the router. They measure topic selection and include the two reported misses. They do not establish general accuracy. The remaining assertions cover field lookups, scope, step numbers, examples and live-data limits.

The graph checks use the shipped Mermaid parser and renderer for every diagram. The chat test starts the actual local model and exercises the form, WebAssembly worker, answer checks, source-backed fallback and Markdown output. Both tests use a simulated DOM and text bounds. Visual layout and HTTP delivery require a browser check.

## Reproduce the workflow checkpoint

Use Python with CPU PyTorch 2.8 and NumPy. Training starts from the eight packed revision 2 segments and uses 528 prompt and target pairs across 22 topics. Run these commands from the repository root.

    cd tests/training
    node prepare.cjs
    python train.py base.bin
    node evaluate.js epoch3.bin

The evaluator uses two questions for every topic with the correct guide already supplied. It checks the short overview against the same reviewed text used for training. The 44 checks measure reproduction only. Training can vary by platform. The shipped int8 workflow checkpoint has SHA-256 db39189e6760cd563d391d3f924c7a0ec07cc7d243cf903aaf22da944bd0047c. To package a new run, use the following commands from the training directory.

    cd ../..
    python tests/build-patch.py tests/training/epoch3.bin

Update the size and digest in dist/start.js if they change. Keep the topic metadata, steps and summary checks in dist/workflows.js in sync with topics.tsv.

The browser applies the compressed difference to the loaded weights for workflows. It reverses the difference for field and guide requests. Each pass uses the same 63,912,192 parameter architecture. Model text is checked against the expected overview. Any unverified overview falls back to the source note. Detailed steps, examples and charts are curated content. Simple quantity and payment arithmetic runs locally in JavaScript. No live ERP connection is present.

## Revision 4

The archived Revision 3 is Site version 2, source commit 7aaf5bf90228369178ddf5b57fa3ff241defad62. The comparison page revision-3.html runs the previous JS and CSS from r3 with the unchanged retrieval index, worker, weights, Mermaid bundle and original loader. Keep these shared files immutable while the comparison page relies on them. No chat history passes between the tabs.

Revision 4 adds a local scenario calculator, per-chat memory and graphs for supported order, payment, stock and approval questions. Values use hundredths. A new explicit starting balance or invoice total starts another example. Additional receipts apply to the current invoice. Reset figures clears the active case. An inferred bill is an estimate on the delivered units before adjustments. The app has no connection to company records.

The existing 64M model continues to generate guided summaries. Calculations, custom approval plans, document-specific advice and schema-based examples use application code. The Frappe example reads the parent table, child link and Item filters from the pinned v16 index. The simulated form test verifies that the example registers the expected filters. Test custom scripts on a development site with the site's existing queries and permissions.

Run from the source root with jsdom installed as above.

    node tests/scenarios.cjs
    node tests/direct.cjs
    node tests/routes.cjs
    node tests/graphs.cjs
    LEGACY=1 node tests/chat.cjs
    node tests/chat.cjs
    LEGACY=1 REVIEW=1 node tests/chat.cjs
    REVIEW=1 node tests/chat.cjs

The comparison replays 28 review messages from tests/review.json, including repeated punctuation controls and linked turns. The checks in tests/chat.cjs look for required output facts, graph nodes, code and references. In the development run, Revision 3 met 9 of 28 checks and Revision 4 met 28 of 28. These prompts informed the fixes. This is a regression comparison, not an estimate of accuracy on novel questions. The 500 arithmetic checks vary amounts and quantities across five patterns. They cover multiple payments, stock movements, deliveries, a linked payment and a warehouse transfer. Other checks cover invalid values, reset behavior, diagram rendering and schema lookups.

Review example workflows against the linked v16 sources. Calculations are limited to explicit quantities and simple amounts in one currency. The natural-language parser can misinterpret unfamiliar phrasing. Complex terms, taxes, discounts, serial and batch tracking, currency conversion and live record lookup are outside the calculator.

## Revision 5

The default suite now loads the v16 reference layer. The chat smoke test also opens source search, selects a field and a signature, verifies the transit diagram and follows up on a job example. The graph suite covers 74 diagrams in a simulated DOM. The [benchmark notes](../benchmark/README.md) describe the comparison, failures, additional samples and the optional command-line experiment. Use BASELINE=1 to load revision-4.html with the archived chat script and original shared assets.

    node tests/reference.cjs
    node tests/direct.cjs
    node tests/routes.cjs
    node tests/graphs.cjs
    node tests/scenarios.cjs
    node tests/chat.cjs
    REVIEW=1 node tests/chat.cjs
