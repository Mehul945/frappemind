"use strict";
const smart = (() => {
  function route(q, prev, scope = "All", force) {
    if (!force) {
      const api = apiPlan(q, prev, scope);
      if (api) return api;
    }
    const p = v16.route(q, prev, scope, force);
    if (
      force ||
      p.ref ||
      p.work ||
      p.origin ||
      p.field ||
      p.schemaRefs ||
      p.clarify ||
      p.greeting ||
      p.table ||
      /no live|calculation|approval plan|no exact match|Welcome/.test(p.mode)
    )
      return p;
    const s = normalized(q),
      d = getDoc(p.docId || p.source);
    if (
      (prev && s.split(" ").length < 4) ||
      /\b(mermaid|flowchart|diagram|reset|next step|previous step|workflow|cycle|manage|steps|fields|schema|mandatory|field type|script|frm|javascript)\b/.test(
        s,
      )
    )
      return p;
    const [top, second] = semantic.rank(q, scope);
    if (!top) return p;
    const gap = top.score - second.score;
    const specific =
      top.score >= 0.6 && top.hits >= 2 && (gap > 0.035 || top.hits >= 3);
    if (
      specific &&
      top.id.startsWith("note/") &&
      (!p.lessonKey || top.score > 0.7)
    ) {
      const direct = v16.route(q, prev, scope, top.id);
      direct.mode = "v16 · semantic match";
      return direct;
    }
    if (p.lessonKey || p.code || (d?.title && hasTerm(s, d.title))) return p;
    if (
      specific &&
      getDoc(top.id)?.kind === "Guide" &&
      top.id !== p.docId &&
      gap > 0.08
    ) {
      const picked = v16.route(q, prev, scope, top.id);
      if (picked.docId === top.id) return picked;
    }
    return p;
  }
  function evidence(p) {
    const d = getDoc(p.docId || p.source);
    if (p.api) return [p.text, p.code].join("\n");
    if (
      p.field ||
      p.work ||
      p.clarify ||
      p.table ||
      p.schemaRefs ||
      p.origin ||
      p.greeting ||
      /no live|calculation|approval plan|no exact match|Welcome/.test(p.mode)
    )
      return null;
    if (p.ref)
      return [p.ref.title, p.ref.text, p.ref.signature, p.ref.code]
        .filter(Boolean)
        .join("\n");
    if (p.lessonKey)
      return [
        lessons[p.lessonKey].title,
        lessons[p.lessonKey].context,
        ...lessons[p.lessonKey].steps.map((step) => step.slice(1, 3).join(" ")),
      ].join("\n");
    if (!p.text && d?.kind === "Guide")
      return [d.title, d.answer, p.code].filter(Boolean).join("\n");
    return null;
  }
  return { route, evidence };
})();
