# Fine-tuning FrappeMind 64M for direct answers

Revision 7 uses the existing 63,912,192-parameter network and its original vocabulary. The base is the Revision 2 int8 checkpoint already distributed with the chat. The earlier model had been trained with reference context. Here every training prompt consists of a normalized question in the same chat delimiters used at inference. The model is trained to predict the answer tokens and the stop token. Question tokens are masked out of the loss.

## Use the released checkpoint

Run this from the root of the repository with Python 3.11 or later. It rebuilds the exact weights used by the browser and verifies both SHA-256 hashes.

    python3 training/r7/pack.py --restore FrappeMind-64M-R7.bin

The same file is available under **About this assistant** in the web app. It is a packed int8 checkpoint for the included WebAssembly engine. The file contains weight matrices and scales. The tokenizer, architecture and decoder are in [direct.js](../../dist/direct.js). For a minimal Node 24 example, run this from the repository root.

    const fs = require("node:fs");
    const model = require("./dist/direct.js");
    model.loadModel(fs.readFileSync("FrappeMind-64M-R7.bin"));
    model.generate({id: 1, question: "How do I use a Pick List?"}, m => {
      if (m.done) console.log(m.text);
    });

The compressed files under dist/r7 are a lossless binary difference against the eight base segments. They contain no prompt text, search index or lookup table. Loading restores the full checkpoint once, before a question arrives. The inference path never reads the training set, previous messages or benchmark. The browser uses no retrieval, planner, scripted answers, diagram renderer or external model. It displays the generated text even when it is incorrect or incomplete.

## Reproduce the training

The run used Node 24, Python, NumPy, CPU PyTorch 2.8, seven threads and bfloat16 autocasting. Use an empty temporary directory outside the repository. Small numerical differences can occur across CPU types and library builds. To obtain the shipped bytes exactly, use the restore command above.

    work=$(mktemp -d)
    root=$PWD
    node training/r7/runtime.cjs
    node training/r7/prepare.cjs "$work"
    node training/r7/replay.cjs "$work"
    (cd "$work" && BATCH=14 EPOCHS=5 python3 "$root/training/r7/fit.py" base.bin)
    (cd "$work" && BATCH=14 EPOCHS=3 python3 "$root/training/r7/fit.py" epoch5.bin --replay)
    node benchmark/r7/evaluate.cjs "$work/final.bin" "$work/results.json" "$work/union.json"
    node benchmark/r7/evaluate.cjs "$work/final.bin" "$work/holdout.json" "$work/union.json" --holdout

The first round uses 1,083 questions across 55 targets. The examples combine the earlier workflow training source in tests/training/topics.tsv with [new demonstrations](examples.txt) written for this run. A second round mixes 471 further phrasings with 277 earlier examples after reviewing errors in the first round. This gives 1,554 distinct tokenized questions. Each topic uses one demonstration, so memorization is expected. No production ERP records were used.

Both rounds train 18,186,240 parameters in the attention Q, K, V and output projections plus the feed-forward down projections in blocks 3 through 7, counting from zero. All other weights stay frozen. The first round runs 390 AdamW steps at a peak learning rate of 0.000146. Quantization-aware training starts at 80% of that run. The second round uses 162 more steps at 0.000032 with simulated quantization throughout. The last checkpoint of each round is evaluated in the actual int8 runtime.

See the [benchmark](../../benchmark/r7/README.md) for scores and limitations. Rebuild dist/r7 with the following command only to replace the released weights with a new training run. The script verifies the reconstructed model against the input file.

    python3 training/r7/pack.py "$work/final.bin"
