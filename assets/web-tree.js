/* Family trees (playbooks/unfolding/family-trees.md, F.1): the tree's maths, in one copy that the
   page (web.js) and the build (tools/layout/layout.mjs) both run. It adds to P.webLayout:

   - gens(ids, rows, o): each member's generation, worked out from the family rows alone, or
     { ok: false, ids } when the rows disagree.
   - tree(ids, rows, o): the generations, then where each drawn member sits and the connectors
     between them, in px around the tree's centre.

   It lives in its own file, not web-layout.js, so that the friends' maps drawn ahead (whose key
   hashes web-layout.js) aren't drawn again for a change that can't move them.

   ids: the family's members (Kin & crews' `has`); rows: family rows among them, each
   { from, to, kin: "father/son" }. Rows that follow from others (basis "follows") carry no kin
   and are ignored: the tree shows them. o: { first(id), name(id) }, and for tree() also
   { drawn(id), r(id), w(id) } (sphere radius and name width) and the spacing { unit, group, row,
   bar, nameH }. Nothing here is random and nothing is picked by hand: the same rows always give
   the same tree, for every family alike. */
(function (root) {
  "use strict";
  const P = root.P || (root.P = {});
  const L = P.webLayout || (P.webLayout = {});

  // a role's relation, as tools/ardent/kin.py ROLES has it
  const REL = {
    father: "parent", mother: "parent", parent: "parent", son: "child", daughter: "child", child: "child",
    brother: "sibling", sister: "sibling", sibling: "sibling", husband: "spouse", wife: "spouse", spouse: "spouse",
    uncle: "uncle-aunt", aunt: "uncle-aunt", nephew: "nephew-niece", niece: "nephew-niece", cousin: "cousin",
    grandfather: "grandparent", grandmother: "grandparent", grandparent: "grandparent",
    grandson: "grandchild", granddaughter: "grandchild", grandchild: "grandchild",
    stepfather: "step-parent", stepmother: "step-parent", stepson: "step-child", stepdaughter: "step-child",
    "in-law": "in-law", other: "other",
  };
  // generation of `to` minus generation of `from`, by the from end's relation. Parent, child,
  // sibling and spouse rows are premises; uncle and aunt, cousin, grandparent and step rows are
  // stated kin that fix a difference where no premise joins two members. In-law and "other"
  // (betrothed and the like) say nothing about generations: they only join a member who has
  // nothing else, at the same generation.
  const DIFF = { parent: 1, child: -1, sibling: 0, spouse: 0, "uncle-aunt": 1, "nephew-niece": -1, cousin: 0,
    grandparent: 2, grandchild: -2, "step-parent": 1, "step-child": -1, "in-law": null, other: null };
  const PREMISE = new Set(["parent", "child", "sibling", "spouse"]);
  const SPACING = { unit: 24, group: 36, row: 90, bar: 12, nameH: 15 };

  // rows as { a, b, rel, d }: a's relation to b, and gen(b) - gen(a); rows without kin are skipped
  function parse(ids, rows) {
    const inside = new Set(ids), out = [];
    rows.forEach((r) => {
      if (!r || typeof r.kin !== "string" || r.kin.split("/").length !== 2) return;
      if (!inside.has(r.from) || !inside.has(r.to) || r.from === r.to) return;
      const [ra, rb] = r.kin.split("/").map((x) => REL[x.trim()]);
      if (!ra || !rb) return;
      out.push({ a: r.from, b: r.to, rel: ra, d: DIFF[ra] });
    });
    return out;
  }
  const byFirst = (o) => (a, b) => o.first(a) - o.first(b) || String(o.name(a)).localeCompare(String(o.name(b))) || (a < b ? -1 : a > b ? 1 : 0);

  // Generations. The earliest-seen member is generation 0 (ties by name); the premises are walked
  // breadth-first (parent to child +1, siblings and spouses level). Where no premise joins the
  // rest, a stated uncle or aunt, cousin, grandparent or step row fixes the difference; a member
  // joined only by an in-law or "other" row takes the generation of whoever it joins. Then every
  // row with a say is checked against the result: one that disagrees means no tree.
  L.gens = function (ids, rows, o) {
    const order = ids.slice().sort(byFirst(o));
    const es = parse(ids, rows);
    const adj = new Map(ids.map((id) => [id, []]));
    es.forEach((e) => { if (PREMISE.has(e.rel)) { adj.get(e.a).push([e.b, e.d]); adj.get(e.b).push([e.a, -e.d]); } });
    const stated = es.filter((e) => !PREMISE.has(e.rel) && e.d !== null);
    const loose = es.filter((e) => e.d === null);
    const gen = new Map();
    const walk = (id, g) => {
      gen.set(id, g);
      const q = [id];
      while (q.length) {
        const x = q.shift();
        adj.get(x).forEach(([y, d]) => { if (!gen.has(y)) { gen.set(y, gen.get(x) + d); q.push(y); } });
      }
    };
    // the first row in `list` with one end placed places the other; false when none does
    const join = (list, d0) => {
      for (const e of list) {
        const ia = gen.has(e.a), ib = gen.has(e.b);
        if (ia && !ib) { walk(e.b, gen.get(e.a) + (d0 ?? e.d)); return true; }
        if (ib && !ia) { walk(e.a, gen.get(e.b) - (d0 ?? e.d)); return true; }
      }
      return false;
    };
    for (const id of order) {
      if (gen.has(id)) continue;
      walk(id, 0);
      for (;;) { if (join(stated)) continue; if (join(loose, 0)) continue; break; }
    }
    const bad = es.some((e) => e.d !== null && gen.get(e.b) - gen.get(e.a) !== e.d);
    if (bad) return { ok: false, ids: order };
    const low = Math.min(...gen.values());
    gen.forEach((g, id) => gen.set(id, g - low));
    return { ok: true, gen, rows: es };
  };

  // The tree: generations, then units (a married pair is one unit; co-parents who aren't married
  // sit side by side as one block with no bar), placed as a small layered tidy tree with rows
  // `row` apart, the earliest generation on top. Children sit under their parents' block, by
  // which of its members they hang from, then first seen, then name; blocks with no known
  // parents are ordered by first seen, then name, with siblings joined only by a sibling row
  // together. Only drawn members are placed: nobody gets a slot the page hasn't given.
  L.tree = function (ids, rows, o) {
    const G = L.gens(ids, rows, o);
    if (!G.ok) return G;
    const sp = { ...SPACING, ...(o.spacing || {}) };
    const cmp = byFirst(o);
    const drawn = ids.filter((id) => !o.drawn || o.drawn(id)).sort(cmp);
    const isIn = new Set(drawn);
    const es = G.rows.filter((e) => isIn.has(e.a) && isIn.has(e.b));
    const gen = (id) => G.gen.get(id);
    const R = (id) => o.r(id), Wn = (id) => o.w(id);
    // a unit is as wide as its sphere or its name; a large sphere also keeps 1.8 × its radius
    // (less half a gap) to each side, so no two spheres touch, as the overlap check asks
    const half = (id) => Math.max(R(id), Wn(id) / 2, 1.8 * R(id) - sp.unit / 2 + 0.5);
    const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    // premises among the drawn
    const parents = new Map(drawn.map((id) => [id, new Set()])), steps = new Map(drawn.map((id) => [id, new Set()]));
    const mates = new Set(), sibs = new Set();
    es.forEach((e) => {
      if (e.rel === "parent") parents.get(e.b).add(e.a);
      else if (e.rel === "child") parents.get(e.a).add(e.b);
      else if (e.rel === "step-parent") steps.get(e.b).add(e.a);
      else if (e.rel === "step-child") steps.get(e.a).add(e.b);
      else if (e.rel === "spouse") mates.add(key(e.a, e.b));
      else if (e.rel === "sibling") sibs.add(key(e.a, e.b));
    });
    // who a child hangs from: its parents; with none, its step-parents (drawn dashed)
    const hang = (id) => (parents.get(id).size ? parents.get(id) : steps.get(id));
    const stepHang = (id) => !parents.get(id).size && steps.get(id).size > 0;
    // blocks: spouses, and the parents of one child, joined
    const up = new Map(drawn.map((id) => [id, id]));
    const find = (x) => { while (up.get(x) !== x) x = up.get(x); return x; };
    const unite = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) up.set(cmp(ra, rb) < 0 ? rb : ra, cmp(ra, rb) < 0 ? ra : rb); };
    mates.forEach((k) => { const [a, b] = k.split("|"); unite(a, b); });
    drawn.forEach((c) => { const ps = [...hang(c)]; ps.slice(1).forEach((p) => unite(ps[0], p)); });
    const blocks = new Map();
    drawn.forEach((id) => { const r = find(id); if (!blocks.has(r)) blocks.set(r, { id: r, ms: [], kids: [] }); blocks.get(r).ms.push(id); });
    const blockOf = (id) => blocks.get(find(id));
    blocks.forEach((b) => { b.ms.sort(cmp); b.gen = gen(b.ms[0]); b.first = b.ms[0]; });
    // each block hangs under the block of the first of its members with parents drawn
    blocks.forEach((b) => {
      const m = b.ms.find((id) => hang(id).size);
      b.parent = m ? blockOf([...hang(m)][0]) : null;
      b.via = m || null;
    });
    // siblings (a sibling row, or a parent in common)
    const sibOf = (a, b) => sibs.has(key(a, b)) || [...parents.get(a)].some((p) => parents.get(b).has(p));
    // a parentless block below the top that a sibling row joins to a block with parents sits with
    // that sibling, under the same block (adopted: no line from the parents, an arc for the row)
    blocks.forEach((b) => {
      if (b.parent) return;
      const s = b.ms.map((m) => drawn.find((x) => sibs.has(key(m, x)) && blockOf(x).parent && blockOf(x) !== b)).find(Boolean);
      if (s) { b.parent = blockOf(s).parent; b.adopt = s; }
    });
    // children under each block, by the block member(s) they hang from (left to right), then first seen
    const rootsAll = [];
    blocks.forEach((b) => { if (b.parent) b.parent.kids.push(b); else rootsAll.push(b); });
    const anchorIdx = (pb, b) => {
      const via = b.adopt ? blockOf(b.adopt).via : b.via, ps = [...hang(via)];
      return ps.reduce((a, p) => a + pb.ms.indexOf(p), 0) / ps.length;
    };
    const sortKids = (pb) => {
      const sortKey = (b) => (b.adopt ? blockOf(b.adopt) : b);
      pb.kids.sort((x, y) => anchorIdx(pb, x) - anchorIdx(pb, y) || cmp(sortKey(x).first, sortKey(y).first) || (x.adopt ? 1 : 0) - (y.adopt ? 1 : 0) || cmp(x.first, y.first));
    };
    blocks.forEach(sortKids);
    // roots: sibling groups (joined by sibling rows), ordered by their earliest member
    const rup = new Map(rootsAll.map((b) => [b, b]));
    const rfind = (x) => { while (rup.get(x) !== x) x = rup.get(x); return x; };
    rootsAll.forEach((a) => rootsAll.forEach((b) => {
      if (a !== b && a.ms.some((x) => b.ms.some((y) => sibs.has(key(x, y))))) rup.set(rfind(a), rfind(b));
    }));
    const rgroups = new Map();
    rootsAll.forEach((b) => { const r = rfind(b); if (!rgroups.has(r)) rgroups.set(r, []); rgroups.get(r).push(b); });
    const groups = [...rgroups.values()].map((g) => g.sort((x, y) => cmp(x.first, y.first)))
      .sort((x, y) => cmp(x[0].first, y[0].first));
    const roots = groups.flat();
    const groupOf = new Map();
    groups.forEach((g, i) => g.forEach((b) => groupOf.set(b, i)));

    // a block's own width and its members' x from its left edge (a married pair keeps
    // max(1.8 × (r1 + r2), (w1 + w2) / 2 + 12) between centres, so their names never touch)
    const sepOf = (a, b) => (mates.has(key(a, b)) ? Math.max(1.8 * (R(a) + R(b)) + 0.5, (Wn(a) + Wn(b)) / 2 + 12) : Math.max(1.8 * (R(a) + R(b)) + 0.5, half(a) + sp.unit + half(b)));
    const shape = (b) => {
      const xs = [half(b.ms[0])];
      for (let i = 1; i < b.ms.length; i++) xs.push(xs[i - 1] + sepOf(b.ms[i - 1], b.ms[i]));
      b.dx = xs;
      b.w = xs[xs.length - 1] + half(b.ms[b.ms.length - 1]);
    };
    blocks.forEach(shape);
    // two blocks side by side: unit apart if they're siblings with no children below, else group
    const gapOf = (a, b, sameGroup) => (sameGroup && !a.kids.length && !b.kids.length ? sp.unit : sp.group);
    // tidy: each subtree is a box; children left to right, the parent centred over the first and
    // last child, everything shifted so the subtree starts at 0
    const place = (b) => {
      if (!b.kids.length) { b.x0 = 0; b.sw = b.w; return; }
      b.kids.forEach(place);
      let x = 0;
      const lefts = [];
      b.kids.forEach((k, i) => {
        if (i) x += gapOf(b.kids[i - 1], k, true);
        lefts.push(x);
        x += k.sw;
      });
      const kidMid = (i) => lefts[i] + b.kids[i].x0 + b.kids[i].w / 2;
      const centre = (kidMid(0) + kidMid(b.kids.length - 1)) / 2;
      const left = Math.min(0, centre - b.w / 2), right = Math.max(x, centre + b.w / 2);
      b.kidLefts = lefts.map((l) => l - left);
      b.x0 = centre - b.w / 2 - left;
      b.sw = right - left;
    };
    roots.forEach(place);
    const pos = new Map();
    const put = (b, left) => {
      b.ms.forEach((m, i) => pos.set(m, [left + b.x0 + b.dx[i], gen(m) * sp.row]));
      (b.kids || []).forEach((k, i) => put(k, left + b.kidLefts[i]));
    };
    let x = 0;
    roots.forEach((b, i) => { if (i) x += gapOf(roots[i - 1], b, groupOf.get(roots[i - 1]) === groupOf.get(b)); put(b, x); x += b.sw; });

    // a married pair faces its own kin: the member whose parents or siblings sit to the other
    // side swaps places with their spouse (the pair keeps its width and its spot)
    blocks.forEach((b) => {
      if (b.ms.length !== 2) return;
      const [m0, m1] = b.ms;
      const pull = (m) => {
        const kin = parents.get(m).size ? [...parents.get(m)] : drawn.filter((y) => y !== m && !b.ms.includes(y) && sibs.has(key(m, y)));
        return kin.length ? kin.reduce((a, y) => a + pos.get(y)[0], 0) / kin.length : null;
      };
      const mid = (pos.get(m0)[0] + pos.get(m1)[0]) / 2, p0 = pull(m0), p1 = pull(m1);
      const swap = (p0 !== null && p1 !== null && p0 > p1) || (p0 === null && p1 !== null && p1 < mid) || (p1 === null && p0 !== null && p0 > mid);
      if (!swap) return;
      const left = pos.get(m0)[0] - half(m0);
      b.ms.reverse();
      shape(b);
      b.ms.forEach((m, i) => pos.set(m, [left + b.dx[i], pos.get(m)[1]]));
    });

    // connectors, in the same px: polylines (d), dashed for step rows; faint arcs (curve)
    const conn = [];
    const below = (id) => pos.get(id)[1] + R(id) + sp.nameH + 3;   // under the name
    const top = (id) => pos.get(id)[1] - R(id) - 2;
    const rowR = new Map();
    drawn.forEach((id) => rowR.set(gen(id), Math.max(rowR.get(gen(id)) || 0, R(id))));
    // the couple bars
    blocks.forEach((b) => b.ms.slice(1).forEach((m, i) => {
      const a = b.ms[i];
      if (!mates.has(key(a, m))) return;
      const [xa, y] = pos.get(a), [xb] = pos.get(m);
      conn.push({ d: [[xa + R(a) + 1, y], [xb - R(m) - 1, y]], bar: true });
    }));
    // where a set of parents' line leaves them: one parent, from under their name; two side by
    // side, from between their names (on the bar when they're married)
    const leave = (ps) => {
      const xs = ps.map((p) => pos.get(p)[0]);
      if (ps.length === 1) return [xs[0], below(ps[0])];
      const s = ps.slice().sort((a, b) => pos.get(a)[0] - pos.get(b)[0]);
      const a = s[0], b = s[s.length - 1];
      if (s.length === 2) {
        const [xa, y] = pos.get(a), [xb] = pos.get(b);
        const gm = ((xa + Wn(a) / 2) + (xb - Wn(b) / 2)) / 2;
        const xm = Math.max(xa + R(a) + 2, Math.min(xb - R(b) - 2, gm));
        return [xm, mates.has(key(a, b)) ? y : y + Math.max(R(a), R(b))];
      }
      return [xs.reduce((u, v) => u + v, 0) / xs.length, Math.max(...ps.map(below))];
    };
    // elbows: from the parents down to a sibling bar, then down to each child
    blocks.forEach((pb) => {
      const sets = new Map();
      drawn.forEach((c) => {
        const ps = [...hang(c)].filter((p) => blockOf(p) === pb);
        if (!ps.length) return;
        const k = ps.sort().join("|") + (stepHang(c) ? "|step" : "");
        if (!sets.has(k)) sets.set(k, { ps, kids: [], dash: stepHang(c) });
        sets.get(k).kids.push(c);
      });
      [...sets.values()].sort((s, t) => leave(s.ps)[0] - leave(t.ps)[0]).forEach((s, j) => {
        const [ax, ay] = leave(s.ps);
        const g = gen(s.kids[0]);
        const by = g * sp.row - (rowR.get(g) || 0) - sp.bar - j * 6;
        const xs = s.kids.map((c) => pos.get(c)[0]);
        // one child all but under its parents: one straight line, not a jog of a few px
        if (s.kids.length === 1 && Math.abs(xs[0] - ax) < 8) { conn.push({ d: [[xs[0], ay], [xs[0], top(s.kids[0])]], dash: s.dash }); return; }
        conn.push({ d: [[ax, ay], [ax, by]], dash: s.dash });
        const lo = Math.min(ax, ...xs), hi = Math.max(ax, ...xs);
        if (hi - lo > 0.5) conn.push({ d: [[lo, by], [hi, by]], dash: s.dash });
        s.kids.forEach((c) => conn.push({ d: [[pos.get(c)[0], by], [pos.get(c)[0], top(c)]], dash: s.dash }));
      });
    });
    // siblings with no parents drawn, side by side at the top of their group: a bracket above them
    const bracketed = new Set();
    groups.forEach((g) => {
      const ms = g.flatMap((b) => b.ms).filter((m) => !hang(m).size && g.some((b) => b.ms.some((y) => y !== m && sibs.has(key(m, y)))));
      if (ms.length < 2) return;
      const gg = gen(ms[0]);
      if (ms.some((m) => gen(m) !== gg)) return;
      const by = gg * sp.row - (rowR.get(gg) || 0) - sp.bar;
      const xs = ms.map((m) => pos.get(m)[0]);
      conn.push({ d: [[Math.min(...xs), by], [Math.max(...xs), by]] });
      ms.forEach((m) => conn.push({ d: [[pos.get(m)[0], by], [pos.get(m)[0], top(m)]] }));
      ms.forEach((a) => ms.forEach((b) => { if (a < b && sibs.has(key(a, b))) bracketed.add(key(a, b)); }));
    });
    // a stated row the structure above doesn't show is a faint arc between the two
    const isParent = (p, c) => parents.get(c).has(p);
    const shownBy = (e) => {
      const { a, b, rel } = e;
      if (rel === "parent") return true;
      if (rel === "child") return true;
      if (rel === "step-parent") return stepHang(b) && steps.get(b).has(a);
      if (rel === "step-child") return stepHang(a) && steps.get(a).has(b);
      if (rel === "spouse") { const bl = blockOf(a); return bl === blockOf(b) && Math.abs(bl.ms.indexOf(a) - bl.ms.indexOf(b)) === 1; }
      if (rel === "sibling") return [...parents.get(a)].some((p) => parents.get(b).has(p)) || bracketed.has(key(a, b));
      const sibOrMate = (x, y) => sibOf(x, y) || mates.has(key(x, y));
      if (rel === "uncle-aunt" || rel === "nephew-niece") {
        const [u, n] = rel === "uncle-aunt" ? [a, b] : [b, a];
        return [...parents.get(n)].some((p) => sibOf(u, p) || drawn.some((s) => mates.has(key(u, s)) && sibOf(s, p)));
      }
      if (rel === "cousin") return [...parents.get(a)].some((p) => [...parents.get(b)].some((q) => p !== q && sibOf(p, q)));
      if (rel === "grandparent" || rel === "grandchild") {
        const [g, c] = rel === "grandparent" ? [a, b] : [b, a];
        return [...parents.get(c)].some((p) => isParent(g, p));
      }
      if (rel === "in-law") return drawn.some((s) => (mates.has(key(a, s)) && sibOrMate(s, b) && s !== b) || (mates.has(key(b, s)) && sibOf(s, a)));
      return false;
    };
    es.forEach((e) => {
      if (shownBy(e)) return;
      const [xa, ya] = pos.get(e.a), [xb, yb] = pos.get(e.b);
      if (ya === yb) {   // the same row: under their names
        const y = below(e.a) > below(e.b) ? below(e.a) : below(e.b);
        conn.push({ d: [[xa, below(e.a)], [xb, below(e.b)]], curve: [(xa + xb) / 2, y + 22], faint: true });
      } else {
        const [hi, lo] = ya < yb ? [e.a, e.b] : [e.b, e.a];
        const [x1, y1] = [pos.get(hi)[0], below(hi)], [x2, y2] = [pos.get(lo)[0], top(lo)];
        conn.push({ d: [[x1, y1], [x2, y2]], curve: [(x1 + x2) / 2 + (x2 >= x1 ? -18 : 18), (y1 + y2) / 2], faint: true });
      }
    });

    // centre everything on the tree's box: spheres, names under them, connectors
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const grow = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
    drawn.forEach((id) => { const [px, py] = pos.get(id); grow(px - half(id), py - R(id)); grow(px + half(id), py + R(id) + sp.nameH); });
    conn.forEach((c) => { c.d.forEach(([px, py]) => grow(px, py)); if (c.curve) grow(c.curve[0], c.curve[1]); });
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    pos.forEach((p, id) => pos.set(id, [p[0] - cx, p[1] - cy]));
    conn.forEach((c) => { c.d = c.d.map(([px, py]) => [px - cx, py - cy]); if (c.curve) c.curve = [c.curve[0] - cx, c.curve[1] - cy]; });
    return { ok: true, gen: G.gen, pos, conn, w: x1 - x0, h: y1 - y0, ids: drawn };
  };
})(typeof window !== "undefined" ? window : globalThis);
