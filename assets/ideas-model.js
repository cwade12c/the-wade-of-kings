/* Ideas: the model behind the map (playbooks/ideas.md). Pure functions of window.PALANAEUM, so the
   page and the Node checks (tools/shots/rig/ideas-data.mjs) read exactly the same thing.

   Everything comes from data.ideas, which the build writes from journal/ideas.toml: the list of
   ideas and the links, one per idea a paragraph of Wade's names, each dated by that paragraph's
   stamp (h). At a chapter h the map holds only links dated h or earlier, so a reader set at h
   sees just what Wade had written by then. Nothing here weighs an idea by anything but his
   paragraphs: its size is how many of them name it; its order is that count, then the chapter he
   first wrote of it, then its name; two ideas are tied when one paragraph names both. */
(function (root) {
  "use strict";

  // ------------------------------------------------------------ what the data holds
  function index(D) {
    const I = (D && D.ideas) || { list: [], links: [] };
    const ideas = new Map(I.list.map((x) => [x.id, x]));
    const links = I.links.filter((l) => ideas.has(l.i));
    // Wade's paragraphs, where the journal shows them (a note on several chapters puts each
    // paragraph on its own chapter), with the stamp-dated h the build gave them
    const paras = new Map();
    for (const u of D.units) for (const s of u.sections) {
      if (!/wade/i.test(s.title)) continue;
      for (const it of s.items) if (it.kind === "quote" && it.id) paras.set(it.id, { id: it.id, h: it.h, u, item: it });
    }
    const byPara = new Map(), byIdea = new Map(), first = new Map();
    for (const l of links) {
      if (!byPara.has(l.p)) byPara.set(l.p, []);
      byPara.get(l.p).push(l);
      if (!byIdea.has(l.i)) byIdea.set(l.i, []);
      byIdea.get(l.i).push(l);
      if (!first.has(l.i) || l.h < first.get(l.i)) first.set(l.i, l.h);
    }
    // the chapters a note of Wade's changed the map at, in reading order
    const steps = [...new Set(links.map((l) => l.h))].sort((a, b) => a - b);
    return { D, ideas, links, paras, byPara, byIdea, first, steps };
  }

  // one order for every list and every tie-break: how many of his paragraphs, then the chapter he
  // first wrote of it, then the name
  const order = (a, b) => b.n - a.n || a.first - b.first || a.name.localeCompare(b.name);

  // ------------------------------------------------------------ the map at a chapter
  function at(X, h) {
    const n = new Map(), last = new Map(), added = new Map();
    for (const l of X.links) {
      if (l.h > h) continue;
      n.set(l.i, (n.get(l.i) || 0) + 1);
      last.set(l.i, Math.max(last.has(l.i) ? last.get(l.i) : -1, l.h));
      if (l.h === h) added.set(l.i, (added.get(l.i) || 0) + 1);
    }
    const nodes = [...n.keys()].map((id) => {
      const x = X.ideas.get(id);
      return { id, name: x.name, kind: x.kind, cite: x.cite || "", ch: x.ch, line: x.line || "", codex: x.codex || "",
        n: n.get(id), first: X.first.get(id), last: last.get(id), isNew: X.first.get(id) === h, added: added.get(id) || 0 };
    }).sort(order);
    const byId = new Map(nodes.map((x) => [x.id, x]));
    const ties = new Map();
    let paraCount = 0;
    for (const [p, ls] of X.byPara) {
      const v = ls.filter((l) => l.h <= h);
      if (!v.length) continue;
      paraCount += 1;
      for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) {
        const [a, b] = v[i].i < v[j].i ? [v[i], v[j]] : [v[j], v[i]];
        if (a.i === b.i) continue;
        const key = a.i + "|" + b.i;
        let t = ties.get(key);
        if (!t) ties.set(key, (t = { key, a: a.i, b: b.i, n: 0, w: 0, close: false, first: Infinity, paras: [] }));
        t.n += 1;
        // for the layout alone: a paragraph that names many ideas ties each pair loosely, unless
        // the two were named in one breath
        t.w += a.c !== null && a.c !== undefined && a.c === b.c ? 1 : 2 / v.length;
        t.paras.push(p);
        t.first = Math.min(t.first, a.h);
        // named in one breath: both pointers sit in one clause of his
        if (a.c !== null && a.c !== undefined && a.c === b.c) t.close = true;
      }
    }
    const tieList = [...ties.values()].map((t) => Object.assign(t, { isNew: t.first === h }))
      .sort((x, y) => y.n - x.n || x.first - y.first || (x.key < y.key ? -1 : 1));
    return { h, nodes, byId, ties: tieList, paraCount, step: X.steps.filter((s) => s <= h).pop() ?? null };
  }

  // the ideas one idea meets at h: each with the paragraphs they share, in the one order
  function meets(S, id) {
    const out = [];
    for (const t of S.ties) {
      const other = t.a === id ? t.b : t.b === id ? t.a : null;
      if (other) out.push({ node: S.byId.get(other), n: t.n, close: t.close });
    }
    return out.sort((a, b) => b.n - a.n || order(a.node, b.node));
  }

  // an idea's paragraphs at h, in the order Wade wrote them
  function parasOf(X, id, h) {
    const seen = [...X.paras.keys()];
    return (X.byIdea.get(id) || []).filter((l) => l.h <= h)
      .map((l) => ({ link: l, para: X.paras.get(l.p), also: (X.byPara.get(l.p) || []).filter((o) => o.i !== id) }))
      .filter((x) => x.para)
      .sort((a, b) => a.link.h - b.link.h || seen.indexOf(a.link.p) - seen.indexOf(b.link.p));
  }

  // ------------------------------------------------------------ the layout, drawn as Wade wrote
  // Each step (a chapter whose note changed the map) places the ideas new at it, among the ones
  // already there, which barely move. So the map at a chapter is worked out from what Wade had
  // written by then and nothing later: a friend's map is Wade's map as it stood at their chapter.
  // Deterministic: no randomness, only a hash of each id.
  const hash = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0) / 4294967296; };
  // What each drawing reserves for an idea: its sphere and, under it, its name, sized by kind and
  // by paragraph count. The page draws the name in exactly this box, scaled with the map, so boxes
  // that never overlap here are names that never overlap on screen. A wide screen reserves a box
  // for every name; a portrait one reserves Wade's ideas' names and the page's, and a thinker's
  // small italic name is drawn only where it finds room (the page's `labels`).
  const GEOM = {
    wide: { aspect: 1.6, pad: 12, rad: { wade: [8, 5.4], page: [7, 4.2], thinker: [4.5, 2.2] },
      font: { wade: [13.4, 1.15], page: [12.8, 0.8], thinker: [11.6, 0] }, thinkerNames: true },
    tall: { aspect: 0.65, pad: 5, rad: { wade: [4.8, 2.6], page: [4.6, 2.2], thinker: [3.4, 1.2] },
      font: { wade: [12.8, 0.7], page: [12.2, 0.45], thinker: [11, 0] }, thinkerNames: false },
  };
  const PAD = 4;      // the least room between two ideas' boxes
  function geom(node, tall = false) {
    const G = GEOM[tall ? "tall" : "wide"], [r0, r1] = G.rad[node.kind], [f0, f1] = G.font[node.kind];
    const r = r0 + r1 * Math.sqrt(node.n), fs = f0 + f1 * Math.sqrt(node.n), italic = node.kind === "thinker";
    const named = !italic || G.thinkerNames, gap = 3;
    // Fell runs 0.40–0.60 em a letter (0.34–0.58 in italic); the box allows for the widest
    const lw = node.name.length * fs * (italic ? 0.42 : 0.5) + fs * 0.6, lh = fs * (italic ? 1.2 : 1.05);
    return { r, fs, italic, named, lw, lh, gap, hw: (named ? Math.max(r, lw / 2) : r) + 2, top: r + 2, bot: (named ? r + gap + lh : r) + 2 };
  }
  const radius = (kind, n, tall = false) => geom({ kind, n, name: "" }, tall).r;
  // `tall`: for a portrait screen, the same rules drawn to a portrait frame
  function layout(X, upTo = Infinity, tall = false) {
    const pos = new Map(), out = [];
    for (const h of X.steps) {
      if (h > upTo) break;
      place(at(X, h), pos, tall);
      out.push({ h, pos: new Map([...pos].map(([k, v]) => [k, { x: v.x, y: v.y }])) });
    }
    return out;
  }
  // the positions at h: those of the last step at or before it
  const posAt = (L, h) => { let p = null; for (const s of L) { if (s.h > h) break; p = s.pos; } return p || new Map(); };

  // One step. Ideas already on the map stay where they are. Each idea new at it, in the one order,
  // takes the free spot (its box touching no other) that best weighs being near the ideas it's
  // tied to against being near the middle, the middle measured on an ellipse the shape of the
  // screen. An idea that grew into a neighbour moves to the nearest free spot (the smaller of the
  // two, in the one order). So no box ever overlaps another, and no idea moves unless it must.
  const MIDDLE = 0.9;        // how much the middle counts against the ideas it's tied to
  const SHAPE = 1.8;         // how hard the middle's ellipse leans toward the screen's shape
  function place(S, pos, tall) {
    const G = GEOM[tall ? "tall" : "wide"], A = G.aspect, sa = Math.pow(A, SHAPE / 2);
    const nodes = S.nodes.map((nd) => ({ nd, id: nd.id, b: geom(nd, tall), old: pos.has(nd.id) }));
    const at_ = new Map();                               // placed: id -> {v, x, y}
    const clear = (v, x, y) => {
      for (const p of at_.values()) {
        if (p.v === v) continue;
        const a = v.b, o = p.v.b, dx = p.x - x, dy = p.y - y;
        if (a.hw + o.hw + G.pad - Math.abs(dx) > 0 && (dy > 0 ? a.bot + o.top : a.top + o.bot) + G.pad - Math.abs(dy) > 0) return false;
      }
      return true;
    };
    // the best free spot by a cost no less than the distance from (tx, ty): search squares that
    // widen until the best spot found lies inside the square searched, then refine around it
    const find = (v, tx, ty, cost) => {
      let best = null, bc = Infinity;
      for (let R = 24; R < 6000; R *= 1.5) {
        const step = Math.max(3, R / 10);
        for (let x = tx - R; x <= tx + R + 0.01; x += step) for (let y = ty - R; y <= ty + R + 0.01; y += step) {
          const c = cost(x, y);
          if (c < bc && clear(v, x, y)) { bc = c; best = { x, y, step }; }
        }
        if (best && bc <= R) break;
      }
      for (let f = best.step / 2; f >= 1; f /= 2) {
        const { x: bx, y: by } = best;
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
          const x = bx + i * f, y = by + j * f, c = cost(x, y);
          if (c < bc && clear(v, x, y)) { bc = c; best = { x, y, step: f }; }
        }
      }
      return best;
    };
    for (const v of nodes) if (v.old) { const p = pos.get(v.id); at_.set(v.id, { v, x: p.x, y: p.y }); }
    // an idea that grew into a neighbour: each touching pair parts along the shorter way out, and
    // so on outward; only if that can't settle it does the smaller find the nearest free spot
    for (let k = 0; k < 300; k++) {
      let any = false;
      const ps = [...at_.values()];
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j], dx = b.x - a.x, dy = b.y - a.y;
        const ox = a.v.b.hw + b.v.b.hw + G.pad - Math.abs(dx), oy = (dy > 0 ? a.v.b.bot + b.v.b.top : a.v.b.top + b.v.b.bot) + G.pad - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        any = true;
        // both give half, so the room spreads into a small swell rather than a long shove
        if (ox < oy) { const m = (dx >= 0 ? 1 : -1) * (ox + 0.5) / 2; a.x -= m; b.x += m; }
        else { const m = (dy >= 0 ? 1 : -1) * (oy + 0.5) / 2; a.y -= m; b.y += m; }
      }
      if (!any) break;
    }
    for (const v of nodes.slice().reverse()) {
      const p = at_.get(v.id);
      if (!p || clear(v, p.x, p.y)) continue;
      const s = find(v, p.x, p.y, (x, y) => Math.hypot(x - p.x, y - p.y));
      p.x = s.x; p.y = s.y;
    }
    const ell = (x, y) => Math.hypot(x / sa, y * sa);    // the middle, on the screen's ellipse
    for (const v of nodes) {
      if (v.old) continue;
      let sx = 0, sy = 0, w = 0;
      for (const t of S.ties) {
        const o = t.a === v.id ? t.b : t.b === v.id ? t.a : null;
        const p = o && at_.get(o);
        if (p) { sx += p.x * t.w; sy += p.y * t.w; w += t.w; }
      }
      const tx = w ? sx / w : 0, ty = w ? sy / w : 0;
      const s = find(v, tx, ty, (x, y) => Math.hypot(x - tx, y - ty) + MIDDLE * ell(x, y) + 1e-6 * hash(v.id + x + "," + y));
      at_.set(v.id, { v, x: s.x, y: s.y });
    }
    for (const p of at_.values()) pos.set(p.v.id, { x: p.x, y: p.y });
  }

  // the boxes of the ideas at a chapter, in map units, and how many pairs overlap (none, ever)
  const boxes = (S, pos, tall = false) => S.nodes.filter((n) => pos.has(n.id)).map((n) => {
    const g = geom(n, tall), p = pos.get(n.id);
    return { id: n.id, kind: n.kind, x0: p.x - g.hw, x1: p.x + g.hw, y0: p.y - g.top, y1: p.y + g.bot };
  });
  const overlaps = (bs) => { let c = 0; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j]; if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) c += 1; } return c; };

  const Model = { index, at, meets, parasOf, order, layout, posAt, geom, radius, boxes, overlaps, GEOM, hash };
  if (typeof module !== "undefined" && module.exports) module.exports = Model;
  root.IdeasModel = Model;
})(typeof window !== "undefined" ? window : globalThis);
