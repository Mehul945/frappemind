# Revision 5 evaluation

## What improved

| Check | Revision 4 | Revision 5 |
| --- | ---: | ---: |
| Required concepts in 24 development answers | 3/24 | 24/24 |
| Field retrieval on the first 120 questions | 84/120 | 120/120 |
| Field retrieval on 120 fresh questions | 77/120 | 120/120 |
| Exact Python signature selection on a fresh sample | — | 40/40 |
| Topic selection on 12 fresh conversational prompts | — | 8/12 |

The fresh field test used 60 fields from each product and a fixed question template. It checks owner, field name, type and target against the indexed v16 schema. The signature test checks that the router returns the expected record from the generated index. Neither test verifies the upstream data independently. The first sample initially returned 116/120 correct fields. After four ambiguous owner errors were fixed, the same sample returned 120. The validation sample excludes the original records and changes the question template.

The first 12 paraphrases improved from 8 to 12 topic matches after adding vocabulary for kits, transit, replenishment and partial rollback. The [second set](topic-validation-results.json) is the untouched check. It missed bundle sales, reserving units and two specific queue questions. An answer on a related broad topic can still fail this check. These small, author-written sets have no statistical claim to represent normal use.

## Model comparison

The [24 questions](questions.json) were used in development. They focus on gaps in the previous app and include two existing field lookups. Each run starts every question in a fresh chat. The checklist requires a case-insensitive match for every pattern on the row. It includes the reply, steps and code while excluding the prompt, source labels, hints and field lists. The transit check was corrected to match the inward transfer linked through Stock Entry (Outward GIT) in the v16 schema. The same checks were applied to all saved outputs.

| System | ERPNext | Frappe | Tokens capped | Median elapsed |
| --- | ---: | ---: | ---: | ---: |
| Revision 4 browser chat | 1/12 | 2/12 | — | 760 ms |
| Revision 5 browser chat | 12/12 | 12/12 | — | 19.5 ms |
| Qwen3 4B without retrieval | 1/12 | 3/12 | 7 | 6.44 s |
| Qwen3 4B with one retrieved passage | 12/12 | 12/12 | 1 | 5.82 s |

**Do not treat checklist passes as factual accuracy.** Read the [raw responses](results.json) before choosing a model. On this set Revision 5 served 22 authored guides directly and two checked 64M field replies. It used the existing weights. The 4B experiment received the selected guide or field, including examples, as context. It can restate a complete answer it was given. The test does not measure training or independent reasoning.

- All four closed-book matches contain problems. For example, answer 12 mentions Blanket Order but names Sales Order as the target. Answer 23 says refresh() reloads the document, which triggers a substring match for reload.
- The grounded model gets the bundle parent and duplicate job settings right. It still omits manual reservation in answer 5, calls Frequency “Repeat Frequency” in answer 11 and implies cached reads verify access automatically in answer 19. Check permissions separately. Answer 17 reached the token limit.
- The jsdom test executes the browser form and WebAssembly worker, with simulated SVG bounds. Timing starts after model initialization and excludes graph completion. The browser runs shared CPU resources with other tests. The 4B CPU run includes a local HTTP round trip, plus starting Node and loading the index for each retrieval. The runs differ in output length and work performed. Timings are indicative only.

## Reproduce the checks

From the repository root use Node 24, jsdom 26.1.0 and Python 3.12. Run the saved score without models or generate new samples.

    python3 benchmark/score.py
    node benchmark/sample.cjs
    node benchmark/sample.cjs validation.json validation
    node benchmark/paraphrases.cjs
    node benchmark/paraphrases.cjs topics.json validation
    node tests/reference.cjs
    BASELINE=1 SUITE=r4.json node tests/chat.cjs
    SUITE=r5.json node tests/chat.cjs

## Optional local 4B question answering

This experiment used [llama.cpp b13655](https://github.com/ggml-org/llama.cpp/releases/tag/b13655) and [Qwen3-4B-Instruct-2507 Q3_K_M from Unsloth](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/tree/a06e946bb6b655725eafa393f4a9745d460374c9). Download the GGUF separately. Its SHA-256 is 9c6e0763577125a994a9bea0bbd7a737ac4498b8a6a4e0f788727553af1806c9. No additional model ships in the repository or website.

Start the local model server in a separate terminal. Keep it bound to loopback.

    llama-server -m Qwen3-4B-Instruct-2507-Q3_K_M.gguf -t 6 -tb 8 -ngl 0 --ctx-size 2048 --parallel 1 --host 127.0.0.1 --port 8186 --no-webui

From the project directory, ask a question or run both evaluations. The runner uses temperature zero, seed 42 and a 96-token limit. The last command replaces the saved results with your run.

    python3 benchmark/run.py --ask "How do I prevent duplicate background jobs?"
    python3 benchmark/run.py --closed --out closed.json
    python3 benchmark/run.py --out grounded.json
    python3 benchmark/score.py r4.json r5.json closed.json grounded.json

Review outputs before using them on a live site. Stop the local server when finished.
