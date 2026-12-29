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
    const paras = new Map(), paraOrder = new Map();
    let paraIdx = 0;
    for (const u of D.units) for (const s of u.sections) {
      if (!/wade/i.test(s.title)) continue;
      for (const it of s.items) if (it.kind === "quote" && it.id) {
        paras.set(it.id, { id: it.id, h: it.h, u, item: it });
        paraOrder.set(it.id, paraIdx++);
      }
    }
    const byPara = new Map(), byIdea = new Map(), first = new Map();
    for (const l of links) {
      let bp = byPara.get(l.p);
      if (!bp) byPara.set(l.p, (bp = []));
      bp.push(l);
      let bi = byIdea.get(l.i);
      if (!bi) byIdea.set(l.i, (bi = []));
      bi.push(l);
      const prev = first.get(l.i);
      if (prev === undefined || l.h < prev) first.set(l.i, l.h);
    }
    // Pre-indexed paragraphs with their [minH, maxH] so at(X, h) skips later paragraphs in O(1)
    const paraList = [];
    for (const [p, ls] of byPara) {
      let minH = Infinity, maxH = -Infinity;
      for (let i = 0; i < ls.length; i++) {
        const lh = ls[i].h;
        if (lh < minH) minH = lh;
        if (lh > maxH) maxH = lh;
      }
      paraList.push({ p, ls, minH, maxH });
    }
    // the chapters a note of Wade's changed the map at, in reading order
    const steps = [...new Set(links.map((l) => l.h))].sort((a, b) => a - b);
    return { D, ideas, links, paras, paraOrder, paraList, byPara, byIdea, first, steps };
  }

  // one order for every list and every tie-break: how many of his paragraphs, then the chapter he
  // first wrote of it, then the name
  const cmpStr = typeof Intl !== "undefined" && Intl.Collator ? new Intl.Collator().compare : (a, b) => a.localeCompare(b);
  const order = (a, b) => b.n - a.n || a.first - b.first || cmpStr(a.name, b.name);

  // ------------------------------------------------------------ the map at a chapter
  function at(X, h) {
    const n = new Map(), last = new Map(), added = new Map();
    const links = X.links;
    for (let i = 0; i < links.length; i++) {
      const l = links[i];
      if (l.h > h) continue;
      const id = l.i;
      n.set(id, (n.get(id) || 0) + 1);
      const pl = last.get(id);
      if (pl === undefined || l.h > pl) last.set(id, l.h);
      if (l.h === h) added.set(id, (added.get(id) || 0) + 1);
    }
    const nodes = [];
    for (const [id, cnt] of n) {
      const x = X.ideas.get(id), f = X.first.get(id);
      nodes.push({ id, name: x.name, kind: x.kind, cite: x.cite || "", ch: x.ch, line: x.line || "", codex: x.codex || "",
        n: cnt, first: f, last: last.get(id), isNew: f === h, added: added.get(id) || 0 });
    }
    nodes.sort(order);
    const byId = new Map();
    for (let i = 0; i < nodes.length; i++) byId.set(nodes[i].id, nodes[i]);
    const ties = new Map();
    let paraCount = 0;
    const plist = X.paraList;
    for (let pi = 0; pi < plist.length; pi++) {
      const entry = plist[pi];
      if (entry.minH > h) continue;
      const v = entry.maxH <= h ? entry.ls : entry.ls.filter((l) => l.h <= h);
      const vl = v.length;
      if (!vl) continue;
      paraCount += 1;
      const p = entry.p, invW = 2 / vl;
      for (let i = 0; i < vl; i++) {
        const vi = v[i];
        for (let j = i + 1; j < vl; j++) {
          const vj = v[j];
          const a = vi.i < vj.i ? vi : vj, b = vi.i < vj.i ? vj : vi;
          if (a.i === b.i) continue;
          const key = a.i + "|" + b.i;
          let t = ties.get(key);
          if (!t) ties.set(key, (t = { key, a: a.i, b: b.i, n: 0, w: 0, close: false, first: Infinity, paras: [] }));
          t.n += 1;
          // for the layout alone: a paragraph that names many ideas ties each pair loosely, unless
          // the two were named in one breath
          const isClose = a.c !== null && a.c !== undefined && a.c === b.c;
          t.w += isClose ? 1 : invW;
          t.paras.push(p);
          if (a.h < t.first) t.first = a.h;
          // named in one breath: both pointers sit in one clause of his
          if (isClose) t.close = true;
        }
      }
    }
    const tieList = [];
    for (const t of ties.values()) { t.isNew = t.first === h; tieList.push(t); }
    tieList.sort((x, y) => y.n - x.n || x.first - y.first || (x.key < y.key ? -1 : 1));
    let step = null;
    for (let i = 0; i < X.steps.length; i++) { if (X.steps[i] <= h) step = X.steps[i]; else break; }
    return { h, nodes, byId, ties: tieList, paraCount, step };
  }

  // the ideas one idea meets at h: each with the paragraphs they share, in the one order
  function meets(S, id) {
    const out = [];
    const ties = S.ties;
    for (let i = 0; i < ties.length; i++) {
      const t = ties[i];
      const other = t.a === id ? t.b : t.b === id ? t.a : null;
      if (other) out.push({ node: S.byId.get(other), n: t.n, close: t.close });
    }
    return out.sort((a, b) => b.n - a.n || order(a.node, b.node));
  }

  // an idea's paragraphs at h, in the order Wade wrote them
  function parasOf(X, id, h) {
    const ls = X.byIdea.get(id);
    if (!ls) return [];
    const po = X.paraOrder;
    const out = [];
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i];
      if (l.h > h) continue;
      const para = X.paras.get(l.p);
      if (!para) continue;
      const bp = X.byPara.get(l.p) || [];
      const also = [];
      for (let j = 0; j < bp.length; j++) if (bp[j].i !== id) also.push(bp[j]);
      out.push({ link: l, para, also });
    }
    return out.sort((a, b) => a.link.h - b.link.h || (po.get(a.link.p) ?? -1) - (po.get(b.link.p) ?? -1));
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
    const G = GEOM[tall ? "tall" : "wide"], A = G.aspect, sa = Math.pow(A, SHAPE / 2), pad = G.pad;
    const snodes = S.nodes, nLen = snodes.length;
    const nodes = new Array(nLen);
    for (let i = 0; i < nLen; i++) {
      const nd = snodes[i];
      nodes[i] = { nd, id: nd.id, b: geom(nd, tall), old: pos.has(nd.id) };
    }
    const px = new Float64Array(nLen), py = new Float64Array(nLen);
    const phw = new Float64Array(nLen), ptop = new Float64Array(nLen), pbot = new Float64Array(nLen);
    const pid = new Array(nLen), actIdx = new Int32Array(nLen);
    const idxOf = new Map();
    let np = 0;
    for (let i = 0; i < nLen; i++) {
      const v = nodes[i];
      if (!v.old) continue;
      const p = pos.get(v.id);
      px[np] = p.x; py[np] = p.y;
      phw[np] = v.b.hw; ptop[np] = v.b.top; pbot[np] = v.b.bot;
      pid[np] = v.id;
      idxOf.set(v.id, np);
      np += 1;
    }
    // an idea that grew into a neighbour: each touching pair parts along the shorter way out, and
    // so on outward; only if that can't settle it does the smaller find the nearest free spot
    for (let k = 0; k < 300; k++) {
      let any = false;
      for (let i = 0; i < np; i++) {
        const ax = px[i], ay = py[i], ahw = phw[i], atop = ptop[i], abot = pbot[i];
        let cax = ax, cay = ay;
        for (let j = i + 1; j < np; j++) {
          const dx = px[j] - cax, dy = py[j] - cay;
          const ox = ahw + phw[j] + pad - (dx < 0 ? -dx : dx);
          if (ox <= 0) continue;
          const oy = (dy > 0 ? abot + ptop[j] : atop + pbot[j]) + pad - (dy < 0 ? -dy : dy);
          if (oy <= 0) continue;
          any = true;
          // both give half, so the room spreads into a small swell rather than a long shove
          if (ox < oy) { const m = (dx >= 0 ? 1 : -1) * (ox + 0.5) / 2; cax -= m; px[j] += m; }
          else { const m = (dy >= 0 ? 1 : -1) * (oy + 0.5) / 2; cay -= m; py[j] += m; }
        }
        px[i] = cax; py[i] = cay;
      }
      if (!any) break;
    }
    const clearFull = (skip, b, x, y) => {
      const ahwPad = b.hw + pad, atop = b.top, abot = b.bot;
      for (let i = 0; i < np; i++) {
        if (i === skip) continue;
        const dx = px[i] - x;
        if (ahwPad + phw[i] - (dx < 0 ? -dx : dx) <= 0) continue;
        const dy = py[i] - y;
        if ((dy > 0 ? abot + ptop[i] : atop + pbot[i]) + pad - (dy < 0 ? -dy : dy) > 0) return false;
      }
      return true;
    };
    const clearAct = (actLen, b, y) => {
      const atop = b.top, abot = b.bot;
      for (let m = 0; m < actLen; m++) {
        const i = actIdx[m];
        const dy = py[i] - y;
        if ((dy > 0 ? abot + ptop[i] : atop + pbot[i]) + pad - (dy < 0 ? -dy : dy) > 0) return false;
      }
      return true;
    };
    const fillAct = (skip, ahwPad, x) => {
      let actLen = 0;
      for (let i = 0; i < np; i++) {
        if (i === skip) continue;
        const dx = px[i] - x;
        if (ahwPad + phw[i] - (dx < 0 ? -dx : dx) > 0) actIdx[actLen++] = i;
      }
      return actLen;
    };
    // Relocate any old node still overlapping after swell (reverse order: smaller gives way)
    for (let ni = nLen - 1; ni >= 0; ni--) {
      const v = nodes[ni];
      const pi = idxOf.get(v.id);
      if (pi === undefined || clearFull(pi, v.b, px[pi], py[pi])) continue;
      const tx = px[pi], ty = py[pi], b = v.b, ahwPad = b.hw + pad;
      let bx = 0, by = 0, bstep = 0, bc = Infinity, found = false;
      for (let R = 24; R < 6000; R *= 1.5) {
        const step = Math.max(3, R / 10), xLim = tx + R + 0.01, yLim = ty + R + 0.01;
        for (let x = tx - R; x <= xLim; x += step) {
          const dx = x - tx, adx = dx < 0 ? -dx : dx;
          if (adx >= bc) continue;
          const dx2 = dx * dx, actLen = fillAct(pi, ahwPad, x);
          for (let y = ty - R; y <= yLim; y += step) {
            const dy = y - ty, c = Math.sqrt(dx2 + dy * dy);
            if (c < bc && clearAct(actLen, b, y)) { bc = c; bx = x; by = y; bstep = step; found = true; }
          }
        }
        if (found && bc <= R) break;
      }
      for (let f = bstep / 2; f >= 1; f /= 2) {
        const ox = bx, oy = by;
        for (let i = -2; i <= 2; i++) {
          const x = ox + i * f, dx = x - tx, dx2 = dx * dx;
          if ((dx < 0 ? -dx : dx) >= bc) continue;
          const actLen = fillAct(pi, ahwPad, x);
          for (let j = -2; j <= 2; j++) {
            const y = oy + j * f, dy = y - ty, c = Math.sqrt(dx2 + dy * dy);
            if (c < bc && clearAct(actLen, b, y)) { bc = c; bx = x; by = y; bstep = f; }
          }
        }
      }
      px[pi] = bx; py[pi] = by;
    }
    // Place new ideas in the one order. Only build tie adjacency when there are new ideas.
    if (np < nLen) {
      const tiesByNode = new Map();
      const sties = S.ties;
      for (let i = 0; i < sties.length; i++) {
        const t = sties[i];
        let la = tiesByNode.get(t.a);
        if (!la) tiesByNode.set(t.a, (la = []));
        la.push(t);
        let lb = tiesByNode.get(t.b);
        if (!lb) tiesByNode.set(t.b, (lb = []));
        lb.push(t);
      }
      for (let ni = 0; ni < nLen; ni++) {
        const v = nodes[ni];
        if (v.old) continue;
        let sx = 0, sy = 0, w = 0;
        const vt = tiesByNode.get(v.id);
        if (vt) {
          for (let i = 0; i < vt.length; i++) {
            const t = vt[i], o = t.a === v.id ? t.b : t.a;
            const oi = idxOf.get(o);
            if (oi !== undefined) { sx += px[oi] * t.w; sy += py[oi] * t.w; w += t.w; }
          }
        }
        const tx = w ? sx / w : 0, ty = w ? sy / w : 0;
        const b = v.b, ahwPad = b.hw + pad, vid = v.id;
        let bx = 0, by = 0, bstep = 0, bc = Infinity, found = false;
        for (let R = 24; R < 6000; R *= 1.5) {
          const step = Math.max(3, R / 10), xLim = tx + R + 0.01, yLim = ty + R + 0.01;
          for (let x = tx - R; x <= xLim; x += step) {
            const dx = x - tx, adx = dx < 0 ? -dx : dx, ex = x / sa, aex = ex < 0 ? -ex : ex;
            const minBase = adx + MIDDLE * aex;
            if (minBase - 1e-9 >= bc) continue;
            const dx2 = dx * dx, ex2 = ex * ex, actLen = fillAct(-1, ahwPad, x);
            let maxDy = bc - MIDDLE * aex + 1e-9;
            for (let y = ty - R; y <= yLim; y += step) {
              const dy = y - ty;
              if (bc < Infinity) {
                if ((dy < 0 ? -dy : dy) >= maxDy) continue;
                const ey = y * sa;
                const base = Math.sqrt(dx2 + dy * dy) + MIDDLE * Math.sqrt(ex2 + ey * ey);
                if (base >= bc) continue;
                if (base + 1e-6 < bc) {
                  if (!clearAct(actLen, b, y)) continue;
                  const c = base + 1e-6 * hash(vid + x + "," + y);
                  if (c < bc) { bc = c; maxDy = bc - MIDDLE * aex + 1e-9; bx = x; by = y; bstep = step; found = true; }
                } else {
                  const c = base + 1e-6 * hash(vid + x + "," + y);
                  if (c < bc && clearAct(actLen, b, y)) { bc = c; maxDy = bc - MIDDLE * aex + 1e-9; bx = x; by = y; bstep = step; found = true; }
                }
              } else {
                if (!clearAct(actLen, b, y)) continue;
                const ey = y * sa;
                const c = Math.sqrt(dx2 + dy * dy) + MIDDLE * Math.sqrt(ex2 + ey * ey) + 1e-6 * hash(vid + x + "," + y);
                bc = c; maxDy = bc - MIDDLE * aex + 1e-9; bx = x; by = y; bstep = step; found = true;
              }
            }
          }
          if (found && bc <= R) break;
        }
        for (let f = bstep / 2; f >= 1; f /= 2) {
          const ox = bx, oy = by;
          for (let i = -2; i <= 2; i++) {
            const x = ox + i * f, dx = x - tx, ex = x / sa;
            if ((dx < 0 ? -dx : dx) + MIDDLE * (ex < 0 ? -ex : ex) - 1e-9 >= bc) continue;
            const dx2 = dx * dx, ex2 = ex * ex, actLen = fillAct(-1, ahwPad, x);
            for (let j = -2; j <= 2; j++) {
              const y = oy + j * f, dy = y - ty, ey = y * sa;
              const base = Math.sqrt(dx2 + dy * dy) + MIDDLE * Math.sqrt(ex2 + ey * ey);
              if (base >= bc) continue;
              if (base + 1e-6 < bc) {
                if (!clearAct(actLen, b, y)) continue;
                const c = base + 1e-6 * hash(vid + x + "," + y);
                if (c < bc) { bc = c; bx = x; by = y; bstep = f; }
              } else {
                const c = base + 1e-6 * hash(vid + x + "," + y);
                if (c < bc && clearAct(actLen, b, y)) { bc = c; bx = x; by = y; bstep = f; }
              }
            }
          }
        }
        px[np] = bx; py[np] = by;
        phw[np] = b.hw; ptop[np] = b.top; pbot[np] = b.bot;
        pid[np] = vid;
        idxOf.set(vid, np);
        np += 1;
      }
    }
    for (let i = 0; i < np; i++) pos.set(pid[i], { x: px[i], y: py[i] });
  }

  // the boxes of the ideas at a chapter, in map units, and how many pairs overlap (none, ever)
  const boxes = (S, pos, tall = false) => S.nodes.filter((n) => pos.has(n.id)).map((n) => {
    const g = geom(n, tall), p = pos.get(n.id);
    return { id: n.id, kind: n.kind, x0: p.x - g.hw, x1: p.x + g.hw, y0: p.y - g.top, y1: p.y + g.bot };
  });
  const overlaps = (bs) => { let c = 0; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j]; if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) c += 1; } return c; };

  // Read a precomputed layout (window.PALANAEUM_IDEAS_LAYOUT) when its signature matches X,
  // slicing steps <= upTo (causal prefix, so a friend's map is identical to Wade's up to their
  // chapter); otherwise fall back seamlessly to live layout(X, upTo, tall).
  function layoutSig(X) {
    const H = X.D && X.D.meta && X.D.meta.horizon ? X.D.meta.horizon.h : -1;
    return `${H}|${X.ideas.size}|${X.links.length}|${X.steps.join(",")}`;
  }
  function layoutFromCache(X, upTo = Infinity, tall = false, cache = root.PALANAEUM_IDEAS_LAYOUT) {
    if (!cache || cache.sig !== layoutSig(X)) return layout(X, upTo, tall);
    const raw = tall ? cache.tall : cache.wide;
    if (!Array.isArray(raw)) return layout(X, upTo, tall);
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const h = raw[i][0];
      if (h > upTo) break;
      const src = raw[i][1], pos = new Map();
      for (const id in src) pos.set(id, { x: src[id][0], y: src[id][1] });
      out.push({ h, pos });
    }
    return out;
  }

  const Model = { index, at, meets, parasOf, order, layout, layoutFromCache, posAt, geom, radius, boxes, overlaps, GEOM, hash };
  if (typeof module !== "undefined" && module.exports) module.exports = Model;
  root.IdeasModel = Model;
})(typeof window !== "undefined" ? window : globalThis);
