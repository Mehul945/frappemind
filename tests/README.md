# MiniMind workflow checks

Use Node 24. From the repository root run the following commands.

    npm install --no-save --no-package-lock jsdom@26.1.0
    node tests/routes.cjs
    node tests/graphs.cjs
    node tests/chat.cjs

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
