"use strict";
// Int4 static WordPiece embeddings shared across the question and guide index.
const semantic = (() => {
  let vocab,
    packed,
    units,
    library = [];
  const noise = new Set(
    "a an and are as at be but by can could did do does doing done for from give has have help how i if in into is it its me my of on or our please should show so some tell than that the their them there these they this to us use using v16 we what when where which who why will with would you your need want find explain erpnext frappe make way through without about example question".split(
      " ",
    ),
  );
  const tokens = (s) =>
    normalized(s)
      .split(" ")
      .filter((t) => t.length > 1 && !noise.has(t))
      .map((t) =>
        t.length > 4 ? t.replace(/ies$/, "y").replace(/(ed|ing|s)$/, "") : t,
      );
  function ids(w) {
    if (vocab.has(w)) return [vocab.get(w)];
    if (w.length > 38) return [];
    const pieces = [];
    let pos = 0;
    while (pos < w.length) {
      let end = w.length;
      for (; end > pos; end--) {
        const id = vocab.get((pos ? "##" : "") + w.slice(pos, end));
        if (id !== undefined) {
          pieces.push(id);
          break;
        }
      }
      if (end === pos) return [];
      pos = end;
    }
    return pieces;
  }
  function vector(text) {
    const a = new Float32Array(256);
    for (const w of normalized(text).split(" ")) {
      if (noise.has(w) || w.length < 2) continue;
      const pieces = ids(w);
      for (const i of pieces) {
        const scale = units[i] / pieces.length;
        for (let j = 0; j < 128; j++) {
          const b = packed[i * 128 + j];
          a[j * 2] += ((b & 15) - 8) * scale;
          a[j * 2 + 1] += ((b >> 4) - 8) * scale;
        }
      }
    }
    let norm = 0;
    for (const n of a) norm += n * n;
    norm = Math.sqrt(norm) || 1;
    for (let i = 0; i < 256; i++) a[i] /= norm;
    return a;
  }
  function dot(a, b) {
    let total = 0;
    for (let i = 0; i < 256; i++) total += a[i] * b[i];
    return total;
  }
  function init(bytes) {
    const len = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
    const words = new TextDecoder()
      .decode(bytes.subarray(4, len + 4))
      .split("\n");
    if (words.length !== 27558 || bytes.length !== len + 4 + words.length * 132)
      throw Error("Incomplete word vectors");
    vocab = new Map(words.map((k, i) => [k, i]));
    units = new Float32Array(
      bytes.slice(4 + len, 4 + len + 4 * words.length).buffer,
    );
    packed = bytes.subarray(4 + len + 4 * words.length);
    library = [
      ...KB.topics.map((d) => ({
        id: d.id,
        product: d.product,
        title: d.title,
        body: d.answer,
        tags: d.tags,
      })),
      ...v16.notes.map((n) => ({
        id: n.id,
        product: n.product,
        title: n.title,
        body: n.text,
        tags: n.concepts.flat(),
      })),
    ].map((d) => {
      const title = d.title + " " + d.tags.join(" ");
      return {
        ...d,
        vectors: [
          vector(title),
          vector(d.title + " " + d.body),
          ...d.tags
            .filter((t) => t.includes(" "))
            .map((t) => vector(d.title + " " + t)),
        ],
        keywords: new Set(tokens(title)),
        bodyWords: new Set(tokens(d.body)),
      };
    });
  }
  async function load() {
    const parts = await Promise.all(
      Array.from({ length: 6 }, async (_, i) => {
        const r = await fetch("engine/vec-" + i + ".bin");
        if (!r.ok) throw Error("Vector download failed");
        return new Uint8Array(await r.arrayBuffer());
      }),
    );
    const b = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let i = 0;
    for (const p of parts) {
      b.set(p, i);
      i += p.length;
    }
    init(b);
  }
  function rank(query, scope = "All") {
    if (!library.length) return [];
    const q = vector(query),
      words = [...new Set(tokens(query))];
    if (!words.length) return [];
    const dev =
      /\b(python|frappe\.|enqueue|job[s]?|worker|database|callback|doctype|javascript|code|cache|commit|rollback|method|query|transaction[s]?|hook[s]?|validation|doc\.)/i.test(
        query,
      );
    return library
      .filter((d) => scope === "All" || d.product === scope)
      .map((d) => {
        const scores = d.vectors.map((v) => dot(q, v));
        const sim =
          0.49 * Math.max(...scores) + 0.26 * scores[0] + 0.25 * scores[1];
        const hits = words.filter(
          (t) => d.keywords.has(t) || d.bodyWords.has(t),
        ).length;
        const exact = words.filter((t) => d.keywords.has(t)).length;
        const lex = (0.55 * exact + 0.45 * hits) / Math.sqrt(words.length);
        const score =
          sim +
          Math.min(0.25, 0.13 * lex) +
          (dev && d.product === "Frappe" ? 0.04 : 0);
        return { id: d.id, title: d.title, score, hits };
      })
      .sort((a, b) => b.score - a.score);
  }
  return { rank, init, load };
})();
