import { Wllama } from "./wllama.mjs";
export const size = 491400032;
export const digest =
  "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db";
export const url =
  "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf";
export async function verify(blob) {
  if (blob.size !== size) throw Error("Choose the 491 MB Q4_K_M file.");
  const hash = new Uint8Array(
    await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()),
  );
  if (
    Array.from(hash, (x) => x.toString(16).padStart(2, "0")).join("") !== digest
  )
    throw Error("The selected model does not match the verified release.");
}
export async function createEngine(model, compressed) {
  const decoded = new Response(
    compressed.stream().pipeThrough(new DecompressionStream("gzip")),
  );
  const uri = URL.createObjectURL(
    new Blob([await decoded.arrayBuffer()], { type: "application/wasm" }),
  );
  const engine = new Wllama(
    { default: uri },
    {
      cacheManager: {},
      modelManager: {},
      suppressNativeLog: true,
      logger: { debug() {}, log() {}, info() {}, warn() {}, error() {} },
    },
  );
  engine.setCompat(null);
  try {
    await engine.loadModel([model], {
      n_ctx: 2048,
      n_batch: 256,
      n_threads: 1,
      n_gpu_layers: 0,
    });
    return engine;
  } catch (err) {
    try {
      await engine.exit();
    } catch {}
    throw err;
  } finally {
    URL.revokeObjectURL(uri);
  }
}
export async function infer(engine, question, source, abortSignal) {
  const reply = await engine.createChatCompletion({
    messages: [
      {
        role: "system",
        content:
          "You help with ERPNext and Frappe v16. Use only the reference below. Answer the user's question in two short English sentences. Keep identifiers and conditions exact. Do not write code or invent fields. If there is insufficient evidence, say you cannot verify the answer.\n\nReference material:\n" +
          source.slice(0, 2400),
      },
      { role: "user", content: question.slice(0, 400) },
    ],
    temperature: 0,
    seed: 42,
    max_tokens: 96,
    abortSignal,
  });
  const choice = reply.choices[0];
  return {
    answer: choice.message.content.trim(),
    finish: choice.finish_reason,
  };
}
