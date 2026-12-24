# Revision 7 · Direct generation

These checks compare the earlier Revision 2 int8 weights with a new fine-tune in the same WebAssembly decoder. Both get only a lowercased, whitespace-normalized question in the same chat delimiters. They use greedy decoding with a maximum of 194 output tokens. Neither uses retrieval, prior messages, answers from a guide, schema lookup, external calls or a fallback. This baseline measures the underlying model with its former reference input removed. The archived Revision 6 app uses additional information and behaves differently.

| Questions | Original 64M | After five epochs | Released fine-tune |
| --- | ---: | ---: | ---: |
| Five user-reported questions | 0/5 | 5/5 | 5/5 |
| Additional development questions | 0/15 | 11/15 | 13/15 |
| Live-data and unrelated prompts | 0/2 | 1/2 | 2/2 |
| Separate final check | 0/16 | Unmeasured | 13/16 |

**Scope.** The user questions informed the training topics. We reviewed the first 22 results and trained a second round with additional phrases, so these 22 are development checks. The [16 additional questions](holdout.json) were written after the second training set was fixed and before evaluating that checkpoint. They test familiar topics in different words, with two prompts testing scope. The evaluator rejects exact tokenized prompt overlap with the training set. All runs use the same decoder. Each check requires a normal stop and all listed case-insensitive patterns in the raw answer. The patterns never influence generation.

**Memorization.** On all 38 questions the final model generated one of the 55 training demonstrations word for word, including when it chose the wrong one. This behavior comes from the learned weights. The chat does not have those demonstrations available at runtime. Scores measure whether answers include expected terms. They cannot establish reasoning ability, procedural correctness, support for arbitrary numbers or coverage of unfamiliar workflows. For instance, the split-shipment answer uses a fixed example of 6 units out of 10 even when asked about 12 out of 30. A keyword pass can still miss part of the question.

**Where it failed.** The final model confused outgoing invoices with purchases and answered a background job question with a live-data limitation in the development set. On the separate check it responded to both the VAT and regional tax rule questions with database list instructions and treated a partial shipment as creating a Sales Order. Check any advice before use.

## Evidence

- [Development questions and criteria](questions.json), [original answers](before.json), [first round](first-pass.json) and [released answers](after.json)
- [Final questions and criteria](holdout.json), [original answers](holdout-before.json) and [released answers](holdout-after.json)
- [Fine-tuning procedure](../../training/r7/README.md) and [packaged checkpoint manifest](../../dist/r7/checkpoint.json)

## Reproduce without training

Use Python 3.11+ and Node 24 from the project root. The training inputs are read by the evaluator only to detect exact prompt overlap. The separate audit compares the generated text with the demonstrations after inference.

    work=$(mktemp -d)
    node training/r7/prepare.cjs "$work"
    node training/r7/replay.cjs "$work"
    python3 training/r7/pack.py --restore "$work/final.bin"
    node benchmark/r7/evaluate.cjs "$work/base.bin" "$work/before.json" "$work/union.json"
    node benchmark/r7/evaluate.cjs "$work/final.bin" "$work/after.json" "$work/union.json"
    node benchmark/r7/evaluate.cjs "$work/base.bin" "$work/holdout-before.json" "$work/union.json" --holdout
    node benchmark/r7/evaluate.cjs "$work/final.bin" "$work/holdout-after.json" "$work/union.json" --holdout
    node benchmark/r7/audit.cjs "$work/union.json"
    for file in before after holdout-before holdout-after; do cmp "benchmark/r7/$file.json" "$work/$file.json"; done

For the chat test, install jsdom 26.1.0 as described in [the test guide](../../tests/README.md) and run the following command. It executes the delivered WebAssembly worker in a simulated DOM and uses local file reads for network requests.

    node tests/direct.cjs
