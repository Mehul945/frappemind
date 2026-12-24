"use strict";
// A lossless binary patch keeps the old checkpoint available for comparisons.
async function checkpointBytes(tuned, progress) {
  async function read(path) {
    const response = await fetch(path);
    if (!response.ok) throw Error("Could not download " + path);
    return response;
  }
  const meta = await (await read("r7/checkpoint.json")).json();
  const total = meta.bytes + (tuned ? meta.compressedBytes : 0);
  let loaded = 0;
  progress(0, total);
  const paths = Array.from({ length: 8 }, (_, i) => "mm-r2-" + i + ".bin");
  if (tuned) paths.push(...meta.parts.map((name) => "r7/" + name));
  const buffers = [];
  let index = 0;
  async function download() {
    while (index < paths.length) {
      const at = index++;
      const result = await (await read(paths[at])).arrayBuffer();
      buffers[at] = result;
      loaded += result.byteLength;
      progress(loaded, total);
    }
  }
  await Promise.all([download(), download(), download()]);
  const base = await new Blob(buffers.slice(0, 8)).arrayBuffer();
  const check = async (expected) => {
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", base));
    if (
      base.byteLength !== meta.bytes ||
      Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("") !==
        expected
    )
      throw Error("Checkpoint verification failed");
  };
  await check(meta.baseSha256);
  if (tuned) {
    const stream = new Blob(buffers.slice(8))
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));
    const mask = new Uint32Array(await new Response(stream).arrayBuffer()),
      weights = new Uint32Array(base);
    if (mask.length !== weights.length) throw Error("Incomplete weight update");
    for (let i = 0; i < mask.length; i++) weights[i] ^= mask[i];
    await check(meta.sha256);
  }
  return base;
}
