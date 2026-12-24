# Revision 6 test report

## What the comparison measured

The previous 24-question checklist was used to write the reference guides. This run uses [16 different questions](unseen.json) about those topics. Each prompt was tried as the first message in a chat. The expected topic was defined before the first run. These questions are now visible and should be treated as regression checks.

| Measure | Revision 5 | Revision 6 |
| --- | ---: | ---: |
| Correct ERPNext topic | 7/8 | 8/8 |
| Correct Frappe topic | 5/8 | 6/8 |
| Total topic matches | 12/16 | 14/16 |

[Selected sources](retrieval.json) show what the system supplied to the generator. The two misses were reading a setting from a Single DocType and rolling back one failed row. The system selected a general document lookup and the Data Import guide. Additional matches now appear under some broad answers.

The change combines standard schema lookup and existing workflow routing with similarity search. Search blends word overlap, guide tags and cosine similarity between compact WordPiece embeddings. It uses a quantized subset of Potion base 8M. The MiniMind weights are unchanged.

## Qwen 0.5B

[All 16 raw Qwen replies](wasm.json) were generated on CPU using the browser WebAssembly build in Node 24 with a web worker adapter. Temperature was zero, seed 42, context 2,048, and the maximum reply was 96 tokens. One CPU thread ran the model. Median time per answer was 10.2 seconds excluding the download and startup. Device performance will vary.

**Topic matches do not measure answer accuracy.** The model identified job_id and deduplicate, and correctly named doc.reload(). It also contradicted the Auto Repeat guide on question 6, suggested the wrong single-setting accessor on question 9 and invented a Discard feature on question 14. Some answers omitted necessary steps. The test UI always keeps the primary answer, shows draft warnings and collapses some suspicious replies. Those checks cannot detect every error.

## API requests and copying

The reported prompt “Create api to list active customers” is tested separately from the topic set. Revision 5 showed a Sales Order example. Revision 6 chooses Customer and uses disabled = 0 for enabled customers. This is a standard master-record filter. Recent purchase activity requires a separate date and transaction rule.

The generator constructs a GET URL and an authenticated Python method against supported standard fields. Tests check 10 listing requests and execute the snippets with mock Frappe calls. They cover filters, field projection, GET-only methods and bounded pagination. No live ERP site or real customer records were accessed.

The chat test exercises Copy chat with an API request, a follow-up that adds territory and changes the limit, and a transit graph. It checks the clipboard content and the selectable fallback when clipboard permission is denied.

## Reproduce

Run these from the project root with Node 24 and jsdom 26.1.0. The last command also needs [the official Qwen GGUF file](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf). The runner checks the size and SHA-256 before loading it.

    node tests/list-api.cjs
    node tests/chat.cjs
    node benchmark/r6/evaluate.cjs
    node tests/qwen-worker.mjs /path/to/qwen2.5-0.5b-instruct-q4_k_m.gguf local-run.json

To regenerate the compact search index, place model.safetensors and tokenizer.json from [this pinned revision](https://huggingface.co/minishlab/potion-base-8M/tree/bf8b056651a2c21b8d2565580b8569da283cab23) in the same directory. Run the following with NumPy installed.

    python3 reference/pack_vectors.py /path/to/potion-files

The included runtime comes from @wllama/wllama 4.1.0. Its esm/index.min.js is engine/wllama.mjs. The wasm binary in esm/wasm was compressed with gzip -9nc and divided into 780,000-byte segments. The runtime uses those same-origin assets with CDN fallback disabled. Qwen weights are separate and loaded only on request.
