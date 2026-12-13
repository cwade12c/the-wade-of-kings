/* The Unfolding: who is connected to whom, drawn from codex/relations.toml.
   Layouts (web-layout.js) are computed once for everything visible, sized to the box they're
   drawn in, so scrubbing through chapters only lights, sizes and dims nodes in place. For Wade
   the build draws both maps ahead of time (gallery/data/layout.js), so the page opens without
   working them out; a friend's maps are always worked out live from their own bookmark, since
   positions encode ties. New nodes "infuse" into view, in step with the storm that sweeps each
   chapter in.

   Two views (opts.view) decide what is drawn and how:
   - "everyone" (the default, and all the home teaser knows): every name and every tie, one line
     per tie, spheres sized by ties. Called without a view, the web draws exactly as it always has.
   - "cast": people and groups, with things, places, field guide and lore as layers to switch on.
     A group's members share a territory instead of lines to its square; each pair gets one
     line, at the same strength as Everything's; spheres grow with how often the book names someone;
     names come and go with the zoom, like towns on a map.
   Spacing (Spacious or Compact) decides where everyone sits; each view keeps its own.

   Everything is drawn on one <canvas>: territories, then lines, then spheres, then names. It is
   redrawn on the next animation frame whenever something changes, and not otherwise; while only
   the glows pulse, the still picture is kept in two layers and the glows are laid between them.
   Spheres come from small cached images, one per size, look and shape. A hidden list of buttons,
   one per name drawn, A to Z, stands in for the canvas for keyboards and screen readers.

   Reading it at any size:
   - Zoom spreads the web apart. Spheres, lines and names keep a steady size on screen, so
     zooming in opens up room between them rather than inflating them; zoomed far out,
     spheres and lines stop shrinking so they stay visible.
   - Names are placed, not just drawn: each tries right, left, below and above its sphere and
     takes the first spot that covers no other name and no other sphere. What's already placed
     sits in a grid of 64 px cells, so each try looks only at its neighbours. During a pinch or a
     scroll the names ride along with the map, and they're placed afresh when the gesture ends
     (and every 250 ms through a long one).
   - Focus: pick someone and everyone tied to them glides into a ring around them, keeping
     roughly the direction they sat in, each labelled with what the tie is. Whatever else
     stood in the way drifts aside. Let go and everything glides home.
     In The Cast the ring is Ripples instead: people and groups only, grouped by their top kind
     of tie, clockwise from 12 o'clock, and "one more step" adds a second ring of the people
     they're tied to.
   - Ties that follow from the family lines (opts.implied) are drawn thin and faint. They join
     focus rings, but have no say in a sphere's size, its name's priority, or the layout.
   - Lenses (setLens) light some names and fade the rest. Nobody moves, nothing is hidden, and
     picking anyone still opens their whole ring. This chapter, at a chapter whose interactions
     are filed, carries who interacts with whom there: a picked ring keeps everyone, but only
     those they interact with stay at full strength, labelled with what passed between them, and
     with nobody picked only lines between two who interact stay at full strength. A traced path
     (showPath) is drawn the same way as a lens, with its own ties on top.

   Salience is mechanical: sizes, tiers and which names show come from counts of the text so far,
   chapter viewpoints and cited ties, by formulas applied to everyone alike, recomputed for
   whichever chapter is on screen. */
(function () {
  "use strict";
  const TEASER_PX = 12.5;      // on-screen name size
  const SUB_PX = 10.5;        // on-screen size of a tie's label under a name, in focus
  const TERR_PX = 13;        // on-screen size of a territory's name
  const AREA = 760000;        // layout room, the density that reads well on a desktop
  const SHAPES = { tall: 0.6, wide: 1.9 };   // the page's two map shapes (tools/layout/layout.mjs draws the same)
  const BOOST_AT = 0.9;       // zoomed out past this, spheres and lines stop shrinking…
  const BOOST_MAX = 1.8;      // …until they're this much larger than drawn
  const CAP = 1.4;            // zoomed in past this, they stop growing: zoom only spreads
  const FOCUS_MS = 700, GLIDE_MS = 700, GROW_MS = 300, LENS_MS = 600;
  const CELL = 64;            // the name grid's cell, in screen px
  const REPLACE_MS = 250;     // during a long gesture, names are placed afresh this often
  // how a lens or a path fades what it doesn't light
  const FADE = { node: 0.28, out: 0.3, none: 0.05, terr: 0.15 };
  const TOUCH_REACH = 12;   // px: how near a finger must come to a line for a tap to open its pair
  // Ripples: everyone off the rings, and the second ring's spheres, names and ties
  // room: on a phone (Room on a phone, R.4), how far out every second name of a crowded ring in
  // Everything steps, and the rim each name of the second ring gets
  // chord (Ties among a ring, C.1): the strength of a line between two ring names who both meet
  // the picked name in the chapter shown and meet each other; pull: how far The Cast bows it in,
  // its control point the chord's midpoint pulled this share of the way to the ring's centre
  const RIPPLE = { rest: 0.06, node2: 0.6, name2: 0.7, tie2: 0.32, gap2: 70, room: 34, chord: 0.6, pull: 0.4 };
  // an ellipse's perimeter (Ramanujan's)
  const rim = (a, b) => Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
  // lighter tints of the tie colours, for text on the dark sky
  const TINT = { family: "#e3ad4c", command: "#74afff", support: "#4fd1a0", hostile: "#f58e9b", other: "#b3bccb" };
  // Keep the lighter ink for lettering. The strokes carry more chroma, even
  // at low opacity. Dash patterns still encode how a tie is known.
  const STROKE = { family: "#ffb121", command: "#4095ff", support: "#16cd8c", hostile: "#ff5268", other: "#a2b1c5" };
  const CAPTION_PX = 12, LEADING = 15;
  // which tie colours a pair's single line in The Cast
  const PRIORITY = ["family", "hostile", "command", "support", "other"];
  const PRIO_RANK = { family: 0, hostile: 1, command: 2, support: 3, other: 4 };
  const cmpStr = new Intl.Collator().compare;
  const ALWAYS = new Set(["cast", "groups"]);   // The Cast's layers that can't be switched off
  // the palette the stylesheet gives the web's text
  const INK = { name: "#ece4d2", minor: "#a9b3c1", halo: "#0e151e", terr: "#d9b77e" };
  // Wade's thinking on the map (M.2): every diamond alike, one size, one gold (Wade's voice, --ink),
  // whatever it stands for. size: across, in screen px; rim: the page's dark edge; link: the dotted
  // line's strength; touch/mouse: a tap's reach from its centre; gap: room kept from a sphere or a name
  const MIND = { size: 9, rim: 1.5, gold: "#f0c36a", link: 0.5, dash: [1, 3], touch: 12, mouse: 7, gap: 2, step: 3 };
  // Family trees (F.2): the glide (ms), the smallest zoom a tree that doesn't fit at k = 1 may use,
  // how far around the tree's box bystanders drift out of (screen px), the connectors' width and
  // step rows' dashes (screen px), and the tree's rows, sibling bars and names (screen px; the
  // gaps between units stay in map px, so they're what a smaller zoom takes in)
  const TREE = { ms: 600, kMin: 0.6, drift: 40, width: 1.4, dash: [5, 4], row: 90, bar: 12, nameH: 15, margin: 8 };

  // CSS timing curves, for the transitions the canvas plays itself
  function bezier(x1, y1, x2, y2) {
    const f = (a, b, t) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
    return (x) => {
      if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
      let lo = 0, hi = 1, t = x;
      for (let i = 0; i < 24; i++) { const v = f(x1, x2, t); if (Math.abs(v - x) < 1e-5) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; }
      return f(y1, y2, t);
    };
  }
  const EASE = bezier(0.25, 0.1, 0.25, 1), EASE_IN_OUT = bezier(0.42, 0, 0.58, 1), EASE_OUT = bezier(0, 0, 0.58, 1);
  const EASE_SOFT = bezier(0.2, 0.8, 0.2, 1), EASE_SPRING = bezier(0.2, 0.9, 0.3, 1.2);
  // Precomputed (sqrt(di^2 + dj^2) + 1) for |di| <= 2, |dj| <= 2 in territory trace().
  const FAR_SQRT = new Float64Array(25);
  for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) FAR_SQRT[(dj + 2) * 5 + (di + 2)] = Math.sqrt(di * di + dj * dj) + 1;
  // Lazy precomputed spiral offsets for project() (identical IEEE-754 arithmetic to 3*sqrt(i)*cos/sin).
  let spiralCap = 0, spiralDx = new Float64Array(0), spiralDy = new Float64Array(0);
  function ensureSpiral(n) {
    if (n <= spiralCap) return;
    const next = Math.max(256, n, spiralCap * 2);
    const ndx = new Float64Array(next), ndy = new Float64Array(next);
    ndx.set(spiralDx); ndy.set(spiralDy);
    for (let i = spiralCap; i < next; i++) {
      const dr = 3 * Math.sqrt(i), a = i * 2.399963;
      ndx[i] = dr * Math.cos(a);
      ndy[i] = dr * Math.sin(a);
    }
    spiralDx = ndx; spiralDy = ndy; spiralCap = next;
  }

  P.web = function (el, opts = {}) {
    const lim = opts.limit ?? P.limit();
    const page = opts.view !== undefined;   // the Unfolding page; the teaser stays as it was
    const LABEL_PX = page ? 15 : TEASER_PX;
    const faint = (r) => !!(P.BASES[r.basis] || {}).faint;
    const g = P.webLayout.graph(P.data, lim, { implied: !!opts.implied, faint, layerOf: P.layerOf, mentionsAt: P.mentionsAt });
    const { nodes, byId, rels } = g;
    const castR = (n, h) => P.webLayout.byMentions(P.mentionsAt(n.e, h));
    nodes.forEach((n, i) => {
      n.i = i;
      n.h = n.e.h;
      n.r = n.rE;
      n.square = n.e.kind === "group" || n.e.kind === "people";
      n.plain = n.e.name.replace(/^The /, "");
      n.drawn = true;
      n.pref = null;
      n.half = false;
      n.rimScale = 1;
      n.hiGen = 0;
      n.belongs = false;
      n.twGen = 0;
      n.dwGen = 0;
    });

    const pairs = {};
    const links = rels.map((r, li) => {
      const key = r.from < r.to ? `${r.from}|${r.to}` : `${r.to}|${r.from}`;
      pairs[key] = (pairs[key] ?? -1) + 1;
      return { ...r, li, source: byId[r.from], target: byId[r.to], idx: pairs[key], key, op: null, fl: null, hot: false, vis: false, chord: null, wd: false };
    });
    for (let i = 0; i < links.length; i++) {
      const l = links[i];
      l.total = pairs[l.key] + 1;
      l.on = Math.max(l.h, l.source.h, l.target.h);
      l.maxOff = Math.max(Math.abs(l.idx - (l.total - 1) / 2) * 20, 55);
    }
    // each name's ties, in the order they're listed
    const adj = new Map(nodes.map((n) => [n.id, []]));
    links.forEach((l) => { adj.get(l.source.id).push(l); if (l.target !== l.source) adj.get(l.target.id).push(l); });
    const width = (l) => (faint(l) ? 1.1 : 2), flowWidth = (l) => (faint(l) ? 1.2 : 2.2);

    // ------------------------------------------------------------ state
    // how often the costly steps have run, for the speed gate's profile (tools/shots/perf.mjs)
    const calls = { refresh: 0, secondRing: 0, restyleCast: 0, trace: 0, placeNames: 0 };
    const state = {
      h: lim, types: new Set(Object.keys(P.TYPES)), styles: new Set(Object.keys(P.STYLES)), selected: null,
      view: opts.view || "everyone", layers: new Set(), tier: "all", rankBy: "named",
      spacing: { cast: "spacious", everyone: "compact" },   // each view keeps its own, for the visit
      lens: null,   // { kind, ids, ring }: the names a lens lights, and who gets a belonging ring
      path: null,   // { ids, ties }: a traced chain of ties
      pair: null,   // { a, b, ring }: an opened pair; ring while the picked name is one of the two
      step: null,   // one more step: null until the reader chooses; then on by stage width
    };
    if (opts.spacing === "spacious" || opts.spacing === "compact") state.spacing[state.view] = opts.spacing;
    const cast = () => state.view === "cast";
    // everything a tie's showing, the view and Show depend on: work kept for a pick is kept for this
    const stateKey = () => `${state.h}|${state.view}|${state.tier}|${state.rankBy}|${[...state.types]}|${[...state.styles]}|${[...state.layers]}`;
    const styleOf = (l) => (P.BASES[l.basis] || P.BASES.seen).style;
    const shown = (l) => l.on <= state.h && state.types.has(l.type) && state.styles.has(styleOf(l));
    // in the current view: The Cast holds people, groups and the layers switched on
    const inView = (n) => !cast() || ALWAYS.has(n.layer) || state.layers.has(n.layer);

    // ------------------------------------------------------------ layouts, shaped to the box
    // Every screen gets the same room per name, shaped to the box: tall on a phone, wide on a
    // monitor. The maps drawn ahead of time come in those two shapes; they're used only on the
    // page, and only if they place everyone drawn: Wade's (data/layout.js) for his bookmark, and
    // for a friend the one worked out from their own unit's data alone (data/layouts/<unit>.js,
    // which the page fetches first), never Wade's cut down. On the page a map worked out live
    // takes the same two shapes, so it's the same map with the file or without it.
    const box0 = el.getBoundingClientRect();
    const shape = (box0.height || 680) > (box0.width || 1000) ? "tall" : "wide";
    const src = !page ? null : P.friendH() === null ? window.PALANAEUM_LAYOUT : window.PALANAEUM_FRIEND_LAYOUT;
    const ahead = src && src.horizon === lim ? src[shape] : null;
    const aspect = ahead ? ahead.aspect : page ? SHAPES[shape] : Math.max(0.6, Math.min(1.9, (box0.width || 1000) / (box0.height || 680)));
    const W = Math.sqrt(AREA * aspect), HGT = Math.sqrt(AREA / aspect);
    // Redistribute the crowded middle of each axis into the empty margins. Blend the
    // existing coordinate with its percentile, then round the corners of the chart.
    // Only the current reader's map contributes. Do this once per spacing, never per
    // chapter or lens, so a recognisable location stays put while reading or filtering.
    function project(pos, spacious) {
      if (!page || !nodes.length) return pos;
      const points = nodes.map(n => ({
        id: n.id, at: pos.get(n.id), r: BOOST_MAX * Math.max(n.rE, n.rMax) + (spacious ? 7 : 1),
      }));
      if (spacious) {
        const span = Math.sqrt(Math.max(12, points.length) * 4800);
        for (const [axis, key] of ["x", "y"].entries()) {
          const line = points.slice().sort((a,b) => a.at[axis] - b.at[axis]);
          const lo = line[0].at[axis], range = line[line.length - 1].at[axis] - lo || 1;
          line.forEach((d,i) => {
            d[key] = .38 * (d.at[axis] - lo) / range + .62 * (i + .5) / line.length - .5;
          });
        }
        const ratio = shape === "wide" ? 2.55 : .7;
        for (const d of points) {
          const { x, y } = d;
          d.x = W / 2 + span * Math.sqrt(ratio) * x * Math.sqrt(1 - 1.65 * y * y);
          d.y = HGT / 2 + span / Math.sqrt(ratio) * y * Math.sqrt(1 - 1.65 * x * x);
        }
      } else points.forEach(d => { [d.x,d.y] = d.at; });

      // Insert large disks first into a fine single-cell spatial grid. Since points are sorted by
      // decreasing radius, any placed disk p satisfies p.r >= d.r, so stamping p into all cells
      // within 2*p.r guarantees a single-cell lookup per spiral step (exact). Cells completely
      // inside (p.r + minR) are marked FULL and rejected in O(1) without distance math.
      const out = new Map();
      points.sort((a, b) => b.r - a.r);
      const minR = points[points.length - 1].r;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < points.length; i++) {
        const d = points[i];
        if (d.x < minX) minX = d.x;
        if (d.x > maxX) maxX = d.x;
        if (d.y < minY) minY = d.y;
        if (d.y > maxY) maxY = d.y;
      }
      const cs = 16, invCs = 1 / cs, pad = 640;
      const gx0 = Math.floor((minX - pad) * invCs), gx1 = Math.floor((maxX + pad) * invCs);
      const gy0 = Math.floor((minY - pad) * invCs), gy1 = Math.floor((maxY + pad) * invCs);
      const gCols = gx1 - gx0 + 1, gRows = gy1 - gy0 + 1;
      const grid = new Array(gCols * gRows), FULL = [];
      const overflow = new Map();
      ensureSpiral(256);
      for (let pi = 0; pi < points.length; pi++) {
        const d = points[pi], dx0 = d.x, dy0 = d.y, dr0 = d.r;
        for (let i = 0; ; i++) {
          if (i >= spiralCap) ensureSpiral(i + 1);
          const x = dx0 + spiralDx[i], y = dy0 + spiralDy[i];
          const ix = Math.floor(x * invCs), iy = Math.floor(y * invCs);
          const inB = ix >= gx0 && ix <= gx1 && iy >= gy0 && iy <= gy1;
          const q = inB ? grid[(iy - gy0) * gCols + (ix - gx0)] : overflow.get(ix * 65536 + iy);
          if (q) {
            if (q === FULL) continue;
            let hit = false;
            for (let p = 0; p < q.length; p += 3) {
              const ex = q[p] - x, ey = q[p + 1] - y, rr = q[p + 2] + dr0;
              if (ex * ex + ey * ey < rr * rr) { hit = true; break; }
            }
            if (hit) continue;
          }
          const reach = 2 * dr0 + 1e-6, fullR2 = (dr0 + minR) * (dr0 + minR) - 1e-6;
          const cx0 = Math.floor((x - reach) * invCs), cx1 = Math.floor((x + reach) * invCs);
          const cy0 = Math.floor((y - reach) * invCs), cy1 = Math.floor((y + reach) * invCs);
          for (let cy = cy0; cy <= cy1; cy++) {
            const y0 = cy * cs, y1 = y0 + cs;
            const d0 = y0 - y, d1 = y1 - y;
            const ad0 = d0 < 0 ? -d0 : d0, ad1 = d1 < 0 ? -d1 : d1;
            const mdy = ad0 > ad1 ? ad0 : ad1, mdy2 = mdy * mdy;
            const inY = cy >= gy0 && cy <= gy1, rOff = (cy - gy0) * gCols;
            for (let cx = cx0; cx <= cx1; cx++) {
              const x0 = cx * cs, x1 = x0 + cs;
              const e0 = x0 - x, e1 = x1 - x;
              const ae0 = e0 < 0 ? -e0 : e0, ae1 = e1 < 0 ? -e1 : e1;
              const mdx = ae0 > ae1 ? ae0 : ae1;
              const isFull = mdx * mdx + mdy2 < fullR2;
              if (inY && cx >= gx0 && cx <= gx1) {
                const idx = rOff + (cx - gx0);
                if (grid[idx] === FULL) continue;
                if (isFull) grid[idx] = FULL;
                else { let cell = grid[idx]; if (!cell) grid[idx] = cell = []; cell.push(x, y, dr0); }
              } else {
                const key = cx * 65536 + cy;
                if (overflow.get(key) === FULL) continue;
                if (isFull) overflow.set(key, FULL);
                else { let cell = overflow.get(key); if (!cell) overflow.set(key, cell = []); cell.push(x, y, dr0); }
              }
            }
          }
          out.set(d.id, [x, y]);
          break;
        }
      }
      return out;
    }
    const layouts = {};
    function layout(name) {   // read from the drawn-ahead map, else worked out the first time it's needed
      if (layouts[name]) return layouts[name];
      const pos = ahead && ahead[name];
      layouts[name] = pos && nodes.every((n) => pos[n.id]) ? new Map(nodes.map((n) => [n.id, pos[n.id]])) : P.webLayout.map(name, g, W, HGT);
      return layouts[name] = project(layouts[name], name === "spacious");
    }
    const layoutName = () => (page && state.spacing[state.view] === "spacious" ? "spacious" : "compact");
    let current = layoutName();
    let movedNodes = [], allMoved = false;
    function setBase(name) {
      const pos = layout(name);
      current = name;
      movedNodes.length = 0; allMoved = false;
      nodes.forEach((n) => { [n.bx, n.by] = pos.get(n.id); n.flip = name === "compact" && n.bx > W * 0.64; });
    }
    setBase(current);
    nodes.forEach((n) => { n.x = n.bx; n.y = n.by; });

    // ------------------------------------------------------------ the canvas
    const canvas = el;
    const ctx = canvas.getContext("2d");
    const textFont = (getComputedStyle(document.documentElement).getPropertyValue("--text") || "").trim() || "system-ui, sans-serif";
    const font = (px, weight = 400) => `${weight} ${px}px ${textFont}`;
    let dpr = 1, size = [box0.width || W, box0.height || HGT];   // the stage, in CSS px (kept by fitCanvas)
    function fitCanvas() {
      const b = canvas.getBoundingClientRect();
      size = [b.width || W, b.height || HGT];
      dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round((b.width || W) * dpr)), h = Math.max(1, Math.round((b.height || HGT) * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; layersStale = true; }
    }
    const stageSize = () => size;

    // A value that eases to where it's sent over ms, as a CSS transition would. Reading it while
    // it moves asks for another frame.
    let clock = performance.now(), busy = false;
    class Ramp {
      constructor(v, ms, curve = EASE) {
        this.v = v; this.to = v; this.from = v; this.t0 = 0; this.ms = 0;
        this.dur = ms; this.curve = curve;
      }
      set(to, dur = this.dur) {
        if (to === this.to) return;
        this.from = this.now(); this.to = to; this.ms = P.reducedMotion ? 0 : dur; this.t0 = this.ms ? performance.now() : 0;   // no clock for a jump
        invalidate();
      }
      setAt(to, nowT, dur = this.dur) {
        if (to === this.to) return;
        this.from = this.now(); this.to = to; this.ms = P.reducedMotion ? 0 : dur; this.t0 = this.ms ? nowT : 0;
      }
      jump(to) { this.to = to; this.ms = 0; }
      now() {
        if (!this.ms) return this.to;
        const t = (clock - this.t0) / this.ms;
        if (t >= 1) { this.ms = 0; return this.to; }
        busy = true;
        return this.from + (this.to - this.from) * this.curve(t < 0 ? 0 : t);
      }
    }
    const ramp = (v, ms, curve = EASE) => new Ramp(v, ms, curve);
    { const _seed = new Ramp(0.5, 1); _seed.setAt(0.25, 0.5); _seed.now(); }
    let bgAlpha = 1, bgLg = 1, nodeGen = 1;
    const belongNodes = [];
    const nAlpha = (n) => (n.hiGen === nodeGen ? n.alpha : bgAlpha);
    const nLg = (n) => (n.hiGen === nodeGen ? n.lg : bgLg);
    nodes.forEach((n) => {
      n.alpha = 1;                 // the sphere's opacity (instant, as before)
      n.lg = 1;                    // its name's group opacity (instant)
      n.la = ramp(1, 250);         // its name's own opacity, placed or not
      n.hs = ramp(1, 400, EASE_SOFT);   // half size, for Ripples' second ring
    });
    const castBg = { op: ramp(1, 300), custom: new Set() };
    const everyBg = { op: ramp(1, 300), custom: new Set() };
    const tieLooks = (l) => { l.op = ramp(1, 300); l.fl = ramp(0, 300); l.hot = false; l.vis = false; };

    // cached spheres: one image per look, shape, size (1 px steps) and zoom (0.1 steps)
    const sprites = new Map();
    function sprite(look, square, rb, u) {
      const key = `${look}|${square ? 1 : 0}|${rb}|${u}|${dpr}`;
      let s = sprites.get(key);
      if (s) return s;
      if (sprites.size > 900) sprites.clear();
      const lit = look === "lit" || look === "lit-sel";
      const sel = look.endsWith("-sel");
      const pad = Math.ceil((lit ? 14 : 4) * u) + (page ? 8 : 2), half = rb + pad, size = half * 2;
      const c = document.createElement("canvas");
      c.width = c.height = Math.ceil(size * dpr);
      const x = c.getContext("2d");
      x.scale(c.width / size, c.height / size);
      x.translate(half, half);
      const R = rb;
      const shape = () => {
        x.beginPath();
        if (!square) { x.arc(0, 0, R, 0, Math.PI * 2); return; }
        const q = Math.min(3 * u, R);
        x.moveTo(-R + q, -R); x.arcTo(R, -R, R, R, q); x.arcTo(R, R, -R, R, q); x.arcTo(-R, R, -R, -R, q); x.arcTo(-R, -R, R, -R, q); x.closePath();
      };
      // the body: a radial light from the upper left, as the SVG gradients drew it
      const gr = x.createRadialGradient(-0.3 * R, -0.4 * R, 0, -0.3 * R, -0.4 * R, R);
      if (lit) {
        gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.45, "#d8ecff");
        if (!page) gr.addColorStop(1, "#6f8fb3");
      } else if (!page) { gr.addColorStop(0, "#3a4a5e"); gr.addColorStop(1, "#18212c"); }
      if (page) {
        if (lit) {
          gr.addColorStop(.58, "#9feaff"); gr.addColorStop(.93, "#3e8dce"); gr.addColorStop(1, "#195793");
        } else {
          gr.addColorStop(0, square ? "#eac789" : "#c9e3f1");
          gr.addColorStop(.46, square ? "#956f41" : "#5d8ca7");
          gr.addColorStop(1, square ? "#382c22" : "#102942");
        }
      }
      shape();
      x.fillStyle = gr;
      if (lit) {   // a viewpoint's glow, blurred once here and never per frame
        x.save();
        x.shadowColor = "rgba(216, 236, 255, 0.85)";
        x.shadowBlur = 8 * u * (c.width / size);
        x.fill();
        x.restore();
      }
      x.fill();
      x.lineWidth = (sel ? 3 : 1.5) * u;
      x.strokeStyle = sel ? "#fff" : lit ? "#d8ecff" : square ? "#c9a46a" : "#ece4d2";
      x.globalAlpha = lit ? 1 : 0.8;
      x.stroke();
      if (page && (lit || sel)) {
        x.globalAlpha = .9; x.lineWidth = .85; x.strokeStyle = "#ffe1a6";
        x.beginPath(); x.arc(0,0,R + 3,0,Math.PI*2); x.stroke();
        if (R >= 6) {
          x.globalAlpha = .55; x.setLineDash([1,2.6]);
          x.beginPath(); x.arc(0,0,R+6,0,Math.PI*2); x.stroke();
          x.fillStyle = "#ffe1a6"; x.globalAlpha = 1;
          for (let j=0;j<4;j++) {
            x.rotate(Math.PI/2); x.beginPath();
            x.moveTo(R+1,0); x.lineTo(R+4,1.6); x.lineTo(R+8,0); x.lineTo(R+4,-1.6); x.fill();
          }
        }
      }
      s = { c, half };
      sprites.set(key, s);
      return s;
    }
    // a soft round glow, drawn at any size: the viewpoint halo and the infusion's flash
    function glowSprite(color, a0) {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const x = c.getContext("2d");
      const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, `rgba(${color}, ${a0})`);
      gr.addColorStop(1, `rgba(${color}, 0)`);
      x.fillStyle = gr;
      x.fillRect(0, 0, 128, 128);
      return c;
    }
    const HALO = glowSprite("216, 236, 255", 0.55), FLASH = glowSprite("216, 236, 255", 1);
    // end markers: a second cue beside colour (arrow = command, dot = support, bar = hostility).
    // On the page they're drawn larger: for red-green colour-blind readers the shape is the cue.
    const markerSize = page ? 6.5 : 4.5;
    const marked = (l) => l.type === "command" || l.type === "support" || l.type === "hostile";

    let S = 1;   // how much larger than drawn spheres and lines are, at this zoom
    // a tie's line, in layout units: start, the curve's control point (or null) and end
    function geom(l) {
      const s = l.source, t = l.target;
      if (l.chord && cast()) {   // a chord in The Cast: bowed in toward the ring's centre, no end marker
        const c = l.chord, mx = (s.x + t.x) / 2, my = (s.y + t.y) / 2;
        let qx = mx + (c.x - mx) * RIPPLE.pull, qy = my + (c.y - my) * RIPPLE.pull;
        // two names nearly opposite: bowed in, the chord would run through the picked sphere, so
        // it bends off it instead, its curve clearing the sphere where it passes
        const dd = Math.hypot(t.x - s.x, t.y - s.y) || 1, ux = (t.x - s.x) / dd, uy = (t.y - s.y) / dd;
        const f = ((c.x - s.x) * ux + (c.y - s.y) * uy) / dd, dC = (c.x - mx) * -uy + (c.y - my) * ux;
        const R = c.r * S + 8 * S, bow = (q) => 2 * f * (1 - f) * q, inQ = dC * RIPPLE.pull;
        if (f > 0 && f < 1 && Math.abs(dC - bow(inQ)) < R) {
          const q = (dC - (dC >= 0 ? 1 : -1) * R) / (2 * Math.max(0.15, f) * (1 - Math.min(0.85, f)));
          qx = mx - uy * q; qy = my + ux * q;
        }
        const sr = s.r * ringScale(s) * S + 2, tr = t.r * ringScale(t) * S + 2;
        const sd = Math.hypot(qx - s.x, qy - s.y) || 1, td = Math.hypot(qx - t.x, qy - t.y) || 1;
        return [s.x + ((qx - s.x) / sd) * sr, s.y + ((qy - s.y) / sd) * sr, qx, qy, t.x + ((qx - t.x) / td) * tr, t.y + ((qy - t.y) / td) * tr];
      }
      const dx = t.x - s.x, dy = t.y - s.y, dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist, uy = dy / dist;
      let off = (l.idx - (l.total - 1) / 2) * 20 * S;
      if (page && !off && !l.chord && !state.path) off = Math.min(dist * .105, 55 * S);
      if (s.id > t.id) off = -off; // offsets relative to the pair's canonical direction
      if (l.chord) {   // a chord in Everything keeps its own curve, but bends off the picked sphere it would cross
        const c = l.chord, R = c.r * S + 8 * S, mx = (s.x + t.x) / 2, my = (s.y + t.y) / 2;
        const along = (c.x - s.x) * ux + (c.y - s.y) * uy, dC = (c.x - mx) * -uy + (c.y - my) * ux;
        if (along > 0 && along < dist && Math.abs(off / 2 - dC) < R) off = 2 * (dC - (dC >= 0 ? 1 : -1) * R);
      }
      const sr = s.r * ringScale(s), tr = t.r * ringScale(t);
      const sx = s.x + ux * (sr * S + 2), sy = s.y + uy * (sr * S + 2);
      const end = (l.type === "family" || l.type === "other" ? 2 : 7) * S;
      const tx = t.x - ux * (tr * S + end), ty = t.y - uy * (tr * S + end);
      if (!off) return [sx, sy, null, null, tx, ty];
      return [sx, sy, (sx + tx) / 2 - uy * off, (sy + ty) / 2 + ux * off, tx, ty];
    }

    // Everything: one line per tie, parallel ties curving apart
    // The Cast: one line per pair. It takes the colour, direction and dash of the pair's
    // highest-priority tie on show; family ties that only follow from others are drawn only
    // where a pair has no stated tie at all. Member ties aren't drawn: the territory says it.
    const castPairs = [];
    if (page) {
      const byKey = new Map();
      links.forEach((l) => {
        let p = byKey.get(l.key);
        if (!p) {
          const [a, b] = l.key.split("|");
          byKey.set(l.key, p = { key: l.key, a, b, ties: [], idx: 0, total: 1, on: Infinity });
          castPairs.push(p);
        }
        p.ties.push(l);
      });
      castPairs.forEach((p) => {
        const best = p.ties.slice().sort((x, y) => (faint(x) - faint(y)) || PRIO_RANK[x.type] - PRIO_RANK[y.type])[0];
        Object.assign(p, { type: best.type, basis: best.basis, from: best.from, to: best.to, label: best.label, source: best.source, target: best.target, maxOff: 55 });
        p.on = Math.min(...p.ties.map((l) => l.on));
        p.op = null; p.fl = null; p.hot = false; p.vis = false; p.chord = null; p.wd = false;
      });
    }
    // each name's lines in either view: its pairs, and its ties
    const pairsOf = new Map(nodes.map((n) => [n.id, []]));
    const castPairOf = new Map(castPairs.map((p) => [p.key, p]));
    castPairs.forEach((p) => { pairsOf.get(p.a).push(p); if (p.b !== p.a) pairsOf.get(p.b).push(p); });
    let link = cast() ? castPairs : links;
    // a traced path: its own ties, one straight line per step, drawn over the rest with labels
    let pathTies = [];
    // the tie a pair's line stands for right now, or null if the pair has no line
    function pairTie(p) {
      const on = p.ties.filter(shown);
      const stated = on.filter((l) => !faint(l));
      const pick = (ls) => ls.slice().sort((x, y) => PRIO_RANK[x.type] - PRIO_RANK[y.type])[0];
      const drawn = stated.filter((l) => !l.member);
      if (drawn.length) return pick(drawn);
      const sel = state.selected;
      if (stated.length && sel && (p.a === sel.id || p.b === sel.id)) return pick(stated);   // a picked member's ties
      if (!p.ties.some((l) => !faint(l) && l.on <= state.h) && on.length) return on[0];      // implied, and nothing stated
      return null;
    }
    // the tie a pair's line stands for at rest, with `on` saying which ties are on show: its top
    // stated tie that isn't a membership, else an implied one when nothing stated joins them
    function lineTie(p, on) {
      const ls = p.ties.filter(on), stated = ls.filter((l) => !faint(l) && !l.member);
      if (stated.length) return stated.slice().sort((x, y) => PRIO_RANK[x.type] - PRIO_RANK[y.type])[0];
      if (!p.ties.some((l) => !faint(l) && l.on <= state.h) && ls.length) return ls[0];
      return null;
    }
    // A pair's line hangs on what's shown and on who is picked, and only a picked member's own
    // pairs hang on the pick: so when only the pick changes, only the old and new pick's pairs
    // are worked out again.
    let styled = null;   // { key, sel }: what the pairs were last worked out for
    function restyleCast() {
      calls.restyleCast += 1;
      const key = stateKey(), sel = state.selected;
      const restyle = (p) => {
        const t = pairTie(p);
        p.tie = t;
        if (t) Object.assign(p, { type: t.type, basis: t.basis, from: t.from, to: t.to, label: t.label, source: t.source, target: t.target });
      };
      if (styled && styled.key === key) {
        if (styled.sel !== sel) [styled.sel, sel].forEach((n) => n && pairsOf.get(n.id).forEach(restyle));
      } else castPairs.forEach(restyle);
      styled = { key, sel };
    }

    const major = (n) => P.isPov(n.id, lim) || n.degree >= 3;
    const displayFont = '400 19px "Fell", Georgia, serif';
    const named = opts.labels !== "none";
    const plain = (n) => n.plain;
    let namesReady = !document.fonts;   // names are drawn once the web font is in
    let fontGen = 1;
    const capCharW = new Map();
    const captionCache = new Map();
    // measure each name lazily on first read (and invalidate when the web font arrives)
    function measure() {
      fontGen += 1;
      capCharW.clear();
      captionCache.clear();
    }
    function twOf(n) {
      if (n.twGen === fontGen) return n.tw;
      ctx.save();
      ctx.font = font(LABEL_PX);
      n.tw = ctx.measureText(n.plain).width;
      ctx.restore();
      n.twGen = fontGen;
      return n.tw;
    }
    function displayWOf(n) {
      if (n.dwGen === fontGen) return n.displayW;
      ctx.save();
      ctx.font = displayFont;
      n.displayW = ctx.measureText(n.plain).width + 2;
      ctx.restore();
      n.dwGen = fontGen;
      return n.displayW;
    }

    // ------------------------------------------------------------ territories (The Cast)
    // A group (a house, a crew, an order; never a whole people) with two or more marked
    // members on the map gets a soft region around them, drawn instead of their lines.
    const memberRowsByGroup = new Map();
    if (page) {
      for (let i = 0; i < links.length; i++) {
        const l = links[i];
        if (!l.member) continue;
        let arr = memberRowsByGroup.get(l.target.id);
        if (!arr) memberRowsByGroup.set(l.target.id, arr = []);
        arr.push(l);
      }
    }
    const terrs = !page ? [] : nodes.filter((n) => n.e.kind === "group").map((g) => ({
      g, rows: memberRowsByGroup.get(g.id) || [], op: ramp(1, 300), name: g.plain,
    })).filter((t) => t.rows.length >= 2);
    // a territory's name, in small capitals spaced apart: each letter, its size and its advance
    function smallCaps(t) {
      if (t.caps) return t.caps;
      let saved = false, curPx = 0, tw = 0;
      const lower = t.name.toLowerCase();
      const caps = [];
      for (const ch of lower) {
        const up = ch.toUpperCase(), small = up !== ch, px = small ? TERR_PX * 0.7 : TERR_PX;
        const ck = `${up}|${small ? 1 : 0}`;
        let w = capCharW.get(ck);
        if (w === undefined) {
          if (!saved) { ctx.save(); saved = true; }
          if (curPx !== px) { ctx.font = font(px, 700); curPx = px; }
          w = ctx.measureText(up).width + TERR_PX * 0.16;
          capCharW.set(ck, w);
        }
        caps.push({ ch: up, px, w });
        tw += w;
      }
      if (saved) ctx.restore();
      t.caps = caps;
      t.tw = tw;
      return caps;
    }
    terrs.forEach(smallCaps);
    const terrOf = new Set();   // groups whose territory is on the map right now
    function terrMembers(t) {
      return t.rows.filter((l) => l.on <= state.h).map((l) => l.source);
    }
    // A region hugs its members and routes around everyone else. It's the zero contour of a
    // field that is positive near the members and along their member rows to the group's square
    // (smoothly joined), and negative near every other name drawn, so it never takes in someone
    // who isn't marked as one of them. Where a non-member stands in the way, the region parts:
    // a gap is better than a false member. Sizes are on-screen px, divided by the zoom.
    const smin = (a, b, w) => { const h = Math.max(w - Math.abs(a - b), 0) / w; return Math.min(a, b) - h * h * w * 0.25; };
    const dist = (dx, dy) => Math.sqrt(dx * dx + dy * dy);
    const segDist = (px, py, ax, ay, bx, by) => {
      const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
      const u = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
      return dist(px - ax - u * dx, py - ay - u * dy);
    };
    const curve = d3.line().curve(d3.curveCatmullRomClosed.alpha(0.7));
    // Only regions on screen are traced, and a region is traced again only when something it's
    // drawn from has changed: the zoom, the detail, or where its members and neighbours stand.
    function trace(t, k, coarse) {
      const pad = 13 / k, bar = 6 / k, blend = 16 / k, clear = 7 / k, cell = (coarse ? 10 : 4) / k;
      const m = blend + 2 * cell;
      const tg = t.g, rows = t.rows, curh = state.h;
      const tgR = tg.r * S + pad;
      let x0 = tg.x - tgR, x1 = tg.x + tgR, y0 = tg.y - tgR, y1 = tg.y + tgR;
      for (let i = 0; i < rows.length; i++) {
        const l = rows[i];
        if (l.on > curh) continue;
        const n = l.source;
        if (!n.drawn) continue;
        const nx_ = n.x, ny_ = n.y, R = n.r * S + pad;
        if (nx_ - R < x0) x0 = nx_ - R;
        if (nx_ + R > x1) x1 = nx_ + R;
        if (ny_ - R < y0) y0 = ny_ - R;
        if (ny_ + R > y1) y1 = ny_ + R;
      }
      x0 -= m; x1 += m; y0 -= m; y1 += m;
      const [cw, ch] = stageSize();
      if (T.applyX(x1) < 0 || T.applyX(x0) > cw || T.applyY(y1) < 0 || T.applyY(y0) > ch) {
        t.key = null; t.path = null; t.rings = []; t.pts = []; t.area = 0;
        return;
      }
      const mine = [];
      const ids = new Set([tg.id]);
      for (let i = 0; i < rows.length; i++) {
        const l = rows[i];
        if (l.on > curh) continue;
        const n = l.source;
        ids.add(n.id);
        if (n.drawn) mine.push(n);
      }
      const mLen = mine.length + 1;
      const mx = new Float64Array(mLen), my = new Float64Array(mLen), mR = new Float64Array(mLen), mCore = new Float64Array(mLen);
      let maxMR = 0;
      for (let i = 0; i < mLen; i++) {
        const n = i === 0 ? tg : mine[i - 1];
        const R = n.r * S + pad, core = n.r * S + 2 / k;
        mx[i] = n.x; my[i] = n.y; mR[i] = R; mCore[i] = core;
        if (R > maxMR) maxMR = R;
        if (core > maxMR) maxMR = core;
      }
      const others = [];
      const invK = 1 / k;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!n.drawn || ids.has(n.id)) continue;
        const R = n.r * S + clear;
        if (n.x + R > x0 && n.x - R < x1 && n.y + R > y0 && n.y - R < y1) {
          others.push(n.x, n.y, R, n.r * S + invK);
        }
      }
      const oLen = others.length >> 2;
      const keyParts = [k, coarse ? 1 : 0];
      for (let i = 0; i < mLen; i++) keyParts.push(mx[i], my[i], mR[i]);
      keyParts.push("|");
      for (let i = 0; i < others.length; i += 4) keyParts.push(others[i], others[i + 1], others[i + 2]);
      const key = keyParts.join(",");
      if (key === t.key) return;
      t.key = key;
      calls.trace += 1;
      const nx = Math.ceil((x1 - x0) / cell), ny = Math.ceil((y1 - y0) / cell);
      const reach = blend * 1.001;
      const bLen = mine.length;
      const bax = new Float64Array(bLen), bay = new Float64Array(bLen), bbx = new Float64Array(bLen), bby = new Float64Array(bLen);
      const bdx = new Float64Array(bLen), bdy = new Float64Array(bLen), bL = new Float64Array(bLen);
      const bx0 = new Float64Array(bLen), bx1 = new Float64Array(bLen), by0 = new Float64Array(bLen), by1 = new Float64Array(bLen);
      const gx = t.g.x, gy = t.g.y;
      for (let i = 0; i < bLen; i++) {
        const ax = mine[i].x, ay = mine[i].y;
        bax[i] = ax; bay[i] = ay; bbx[i] = gx; bby[i] = gy;
        const dx = gx - ax, dy = gy - ay;
        bdx[i] = dx; bdy[i] = dy; bL[i] = dx * dx + dy * dy;
        bx0[i] = ax < gx ? ax : gx; bx1[i] = ax > gx ? ax : gx;
        by0[i] = ay < gy ? ay : gy; by1[i] = ay > gy ? ay : gy;
      }
      const ox = new Float64Array(oLen), oy = new Float64Array(oLen), oR = new Float64Array(oLen), oCore = new Float64Array(oLen);
      for (let i = 0, p = 0; i < oLen; i++, p += 4) {
        ox[i] = others[p]; oy[i] = others[p + 1]; oR[i] = others[p + 2]; oCore[i] = others[p + 3];
      }
      // Per-row scratch arrays (py is constant across every cell in a row).
      const mAdR = new Float64Array(mLen), mCoAd = new Float64Array(mLen), mDy2 = new Float64Array(mLen);
      const bYc1 = new Float64Array(bLen), bYc2 = new Float64Array(bLen), bPyAy = new Float64Array(bLen);
      const rowO = new Int32Array(oLen), rowODy2 = new Float64Array(oLen), rowOAdR = new Float64Array(oLen), rowOAdC = new Float64Array(oLen);
      const maxV = maxMR + blend * 0.5 + 1;
      let rowOLen = 0;
      const prepRow = (py) => {
        for (let i = 0; i < mLen; i++) {
          const dy = py - my[i], ady = dy < 0 ? -dy : dy;
          mDy2[i] = dy * dy; mAdR[i] = ady - mR[i]; mCoAd[i] = mCore[i] - ady;
        }
        for (let i = 0; i < bLen; i++) {
          bYc1[i] = by0[i] - py - bar; bYc2[i] = py - by1[i] - bar; bPyAy[i] = py - bay[i];
        }
        rowOLen = 0;
        for (let i = 0; i < oLen; i++) {
          const dy = py - oy[i], ady = dy < 0 ? -dy : dy;
          const adR = ady - oR[i];
          if (adR < maxV) {
            rowO[rowOLen] = i;
            rowODy2[rowOLen] = dy * dy;
            rowOAdR[rowOLen] = adR;
            rowOAdC[rowOLen] = ady - oCore[i];
            rowOLen++;
          }
        }
      };
      const atRow = (px) => {
        let d = Infinity;
        for (let i = 0; i < mLen; i++) {
          const dx = px - mx[i], adx = dx < 0 ? -dx : dx;
          const limD = d + reach;
          if (adx - mR[i] < limD && mAdR[i] < limD) {
            const b = Math.sqrt(dx * dx + mDy2[i]) - mR[i];
            const diff = d - b;
            const h = Math.max(blend - (diff < 0 ? -diff : diff), 0) / blend;
            d = (d < b ? d : b) - h * h * blend * 0.25;
          }
        }
        for (let i = 0; i < bLen; i++) {
          const limD = d + reach;
          if (bx0[i] - px - bar < limD && px - bx1[i] - bar < limD && bYc1[i] < limD && bYc2[i] < limD) {
            const L = bL[i], pxAx = px - bax[i], pyAy = bPyAy[i];
            let u = L ? (pxAx * bdx[i] + pyAy * bdy[i]) / L : 0;
            if (u < 0) u = 0; else if (u > 1) u = 1;
            const sx = pxAx - u * bdx[i], sy = pyAy - u * bdy[i];
            const b = Math.sqrt(sx * sx + sy * sy) - bar;
            const diff = d - b;
            const h = Math.max(blend - (diff < 0 ? -diff : diff), 0) / blend;
            d = (d < b ? d : b) - h * h * blend * 0.25;
          }
        }
        if (d > 0) return -d;   // outside every member: nothing below can bring it in
        let v = -d;
        for (let i = 0; i < rowOLen; i++) {
          const p = rowO[i], dx = px - ox[p], adx = dx < 0 ? -dx : dx;
          if (adx - oR[p] < v && rowOAdR[i] < v) {
            const c = Math.sqrt(dx * dx + rowODy2[i]) - oR[p];
            if (c < v) v = c;
          }
        }
        for (let i = 0; i < mLen; i++) {   // a member's own sphere is always in
          const dx = px - mx[i], adx = dx < 0 ? -dx : dx;
          if (mCore[i] - adx > v && mCoAd[i] > v) {
            const c = mCore[i] - Math.sqrt(dx * dx + mDy2[i]);
            if (c > v) v = c;
          }
        }
        for (let i = 0; i < rowOLen; i++) {   // anyone else's never is
          const p = rowO[i], dx = px - ox[p], adx = dx < 0 ? -dx : dx;
          if (adx - oCore[p] < v && rowOAdC[i] < v) {
            const c = Math.sqrt(dx * dx + rowODy2[i]) - oCore[p];
            if (c < v) v = c;
          }
        }
        return v;
      };
      // The field changes by at most one unit per unit of distance, so it's first read every 4th
      // cell. A cell whose reading is further from zero than its distance from that reading plus
      // one cell lies on the same side of the edge and isn't beside it: its value only matters for
      // its sign, and the contour only runs between cells within a cell of the edge. Only cells
      // near the edge are worked out exactly, and a cell that is a reading keeps it.
      const C = 4, cx = Math.ceil(nx / C) + 1, cy = Math.ceil(ny / C) + 1;
      const rough = new Float64Array(cx * cy);
      for (let J = 0; J < cy; J++) {
        prepRow(y0 + (J * C + 0.5) * cell);
        const rowOff = J * cx;
        for (let I = 0; I < cx; I++) rough[rowOff + I] = atRow(x0 + (I * C + 0.5) * cell);
      }
      const f = new Float64Array(nx * ny);
      const Is = new Int32Array(nx);
      for (let i = 0; i < nx; i++) Is[i] = Math.min(cx - 1, Math.round(i / C));
      for (let j = 0; j < ny; j++) {
        const J = Math.min(cy - 1, Math.round(j / C)), dj = j - J * C, djRow = (dj + 2) * 5;
        const rOff = J * cx, fOff = j * nx;
        let rowReady = false;
        for (let i = 0; i < nx; i++) {
          const I = Is[i], di = i - I * C, c = rough[rOff + I];
          const far = FAR_SQRT[djRow + (di + 2)] * cell * 1.01;
          if (c > far || c < -far || (!di && !dj)) f[fOff + i] = c;
          else {
            if (!rowReady) { prepRow(y0 + (j + 0.5) * cell); rowReady = true; }
            f[fOff + i] = atRow(x0 + (i + 0.5) * cell);
          }
        }
      }
      // grid value i sits at contour coordinate i + 0.5, which is x0 + (i + 0.5) × cell
      const polys = d3.contours().size([nx, ny]).thresholds([0])(f)[0].coordinates;
      t.pts = []; t.area = 0; t.rings = [];
      const path = new Path2D();
      polys.forEach((rings) => rings.forEach((ring, r) => {
        const pts = ring.slice(0, -1).map(([X, Y]) => [x0 + X * cell, y0 + Y * cell]);
        if (!r) t.pts.push(...pts);
        t.area += (r ? -1 : 1) * Math.abs(d3.polygonArea(pts));
        t.rings.push(pts);
        curve.context(path)(pts);
      }));
      t.path = t.rings.length ? path : null;
    }
    let tracedK = null;   // the zoom the regions were last traced at
    let terrOrder = [];
    let needTrace = false, traceFine = false, settle = 0;
    // When anything moves, regions are traced coarsely at once, so they keep up, and finely once
    // everything has been still for 180 ms. Mid-zoom they keep their shape until it settles.
    // Asking only marks them: they're traced once, just before the next frame is drawn.
    function renderTerrs(o = {}) {
      if (!page || !terrs.length) return;
      if (!o.zooming || tracedK === null) { needTrace = true; invalidate(); }
      traceSoon();
    }
    function traceSoon() {
      clearTimeout(settle);
      settle = setTimeout(() => { needTrace = true; traceFine = true; invalidate(); }, 180);
    }
    function doTrace() {
      tracedK = T.k;
      terrs.forEach((t) => {
        if (cast() && terrOf.has(t.g.id)) trace(t, T.k, !traceFine);
        else { t.key = null; t.path = null; t.rings = []; }
      });
      terrOrder = terrs.filter((t) => t.path).sort((a, b) => (b.area || 0) - (a.area || 0));   // the largest first, so small ones sit on top
      needTrace = false; traceFine = false;
      if (!focus && !state.path) needPlace = true;   // a territory's name follows its region (not drawn while focused or on a path)
    }

    function render() {
      renderTerrs();
      invalidate();
    }

    // ------------------------------------------------------------ name placement
    let T = d3.zoomIdentity, userMoved = false;
    const margins = () => typeof opts.pad === "function" ? opts.pad() : opts.pad;
    const pad = { top: 24, right: 24, bottom: 24, left: 24, ...margins() };
    let curH = lim, pinned = new Set(), drawn = new Set(nodes.map((n) => n.id));
    let soft = new Set();     // Ripples' second ring: named before anyone else, where there's room
    let ringOrder = [], preview = null;
    let guideCamera = null, ringExtent = null;
    const subs = new Map();   // in focus: the single tie the ring shows for each neighbour
    // the names a lens or a traced path lights, among those drawn; null when nothing is lit
    // that way, or when someone is picked (their ring sits above the lens)
    function lightSet() {
      if (state.selected) return null;
      if (state.path) return new Set([...state.path.ids].filter((id) => byId[id].h <= state.h));
      if (!state.lens) return null;
      const s = new Set([...state.lens.ids].filter((id) => drawn.has(id) && byId[id].h <= state.h));
      if (state.lens.word) links.forEach((l) => { if (wordTie(l)) { s.add(l.source.id); s.add(l.target.id); } });
      if (state.lens.since !== null) links.forEach((l) => { if (sinceTie(l)) { s.add(l.source.id); s.add(l.target.id); } });
      return s;
    }
    // According to whom: a tie the word lens lights is said, on the chosen speaker's word (or
    // anyone's, "*"), on show, with both ends drawn in this view. The Cast's line for a pair is lit
    // when any of its ties is.
    const wordTie = (l) => l.basis === "said" && (state.lens.word === "*" || l.said_by === state.lens.word)
      && shown(l) && drawn.has(l.source.id) && drawn.has(l.target.id) && l.source.h <= state.h && l.target.h <= state.h;
    const wordLine = (l) => (l.ties ? l.ties.some(wordTie) : wordTie(l));
    // New since: a tie or member mark (never one that follows from family lines) that goes on the
    // map after the chosen unit, on show, with both ends drawn in this view. The Cast's line for a
    // pair is new when any of its ties is.
    const newTie = (l, from) => l.on > from && !faint(l) && shown(l) && drawn.has(l.source.id) && drawn.has(l.target.id);
    const sinceTie = (l) => newTie(l, state.lens.since);
    const sinceLine = (l) => (l.ties ? l.ties.some(sinceTie) : sinceTie(l));
    // with someone picked: the names their new ties join them to (the rest of the ring fades, as
    // This chapter fades who the chapter doesn't show); null when the lens isn't New since
    const sinceWith = (n) => {
      if (!n || !state.lens || state.lens.since === null) return null;
      const s = new Set();
      adj.get(n.id).forEach((l) => { if (sinceTie(l)) s.add(l.source.id === n.id ? l.target.id : l.source.id); });
      return s;
    };
    // Greedy, in rank order. Everything: whoever is picked and everyone tied to them, then
    // tonight's viewpoints, then other viewpoints, then the best-tied. The Cast: whoever is picked
    // and their ring, then viewpoints, then whoever is on the page in the chapter shown, then score.
    const nowPov = () => new Set((P.units[curH] || { pov: [] }).pov);
    const fixedName = n => pinned.has(n.id) && (!page || focus || treeLaid() || state.path || state.pair);
    const rankEvery = (n, now) => (fixedName(n) ? 1e6 : 0) + (now.has(n.id) ? 1e5 : 0) + (P.isPov(n.id, curH) ? 1e4 : 0) + n.degree;
    const rankCast = (n) => (fixedName(n) ? 1e6 : 0) + (soft.has(n.id) ? 5e5 : 0) + (P.isPov(n.id, curH) ? 1e5 : 0) + (P.onPage(n.e, curH) ? 1e4 : 0) - (n.srank ?? 9999);
    const boxHits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    const circleHits = (b, cx, cy, r) => {
      const dx = cx - Math.max(b[0], Math.min(cx, b[2])), dy = cy - Math.max(b[1], Math.min(cy, b[3]));
      return dx * dx + dy * dy < r * r;
    };
    // A grid of 64 px cells: each item sits in every cell its box touches, and a question about
    // a box asks only the items in its own cells (each once).
    function grid() {
      const cells = new Map();
      let stamp = 0;
      const each = (b, fn) => {
        const i0 = Math.floor(b[0] / CELL), i1 = Math.floor(b[2] / CELL), j0 = Math.floor(b[1] / CELL), j1 = Math.floor(b[3] / CELL);
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (fn(i * 1048576 + j)) return true;
        return false;
      };
      return {
        add(item, b) { each(b, (key) => { const c = cells.get(key); if (c) c.push(item); else cells.set(key, [item]); }); },
        // fn(item) for each item near box b, until it returns true
        near(b, fn) {
          stamp += 1;
          return each(b, (key) => {
            const c = cells.get(key);
            if (!c) return false;
            for (const it of c) { if (it.s === stamp) continue; it.s = stamp; if (fn(it)) return true; }
            return false;
          });
        },
      };
    }
    // the boxes names keep clear of: a grid, plus the plain list for counting
    function boxes() {
      const gr = grid();
      return { add(b) { gr.add(b, b); }, hits: (b) => gr.near(b, (p) => boxHits(b, p)), count(b) { let c = 0; gr.near(b, (p) => { if (boxHits(b, p)) c += 1; return false; }); return c; } };
    }
    // Map-style names: a budget that grows with the zoom, filled in priority order
    function budget(cw, ch) {
      const kFit = fitTransform(true).k;
      const scale = Math.max(1, T.k / kFit);
      return Math.max(6, Math.round((cw * ch / (cw < 600 ? 37000 : 28000)) * Math.min(2.4, Math.pow(scale, .95))));
    }
    // the page's own buttons and readout, as boxes in the map's screen space: names keep off them
    // (ring: also what a phone's ring keeps off, the band above the tabs' foot and the card)
    function avoidBoxes(ring) {
      if (!opts.avoid) return [];
      const b = canvas.getBoundingClientRect();
      const rs = ring ? (opts.avoidRing ? opts.avoidRing() : []) : opts.avoid();
      return rs.map((r) => [r.left - b.left - 2, r.top - b.top - 2, r.right - b.left + 2, r.bottom - b.top + 2]);
    }
    let placedAt = 0, needPlace = false;   // when names were last placed; whether they're due again
    // The frame that opens a ring places the ring's names (and one more step's) only; everyone
    // else's are placed, by the same full pass, in the frame after (focus-speed S.3).
    let ringFirst = false, placeMore = false;
    // and keeps the territories' last outlines, traced again in the frame after (one frame at most)
    let traceAfter = false;
    // Asking only marks the names: they're placed once, just before the next frame is drawn.
    function layoutLabels() { needPlace = true; invalidate(); }
    // Reserve the whole caption, including the second line. A long or
    // qualified tie belongs in the guide, where it can be read in full.
    function caption(tie, room) {
      if (!tie || (tie.basis && tie.basis !== "seen")) return null;
      const key = `${tie.label}\0${room}`;
      let hit = captionCache.get(key);
      if (hit === undefined) {
        ctx.save();
        ctx.font = font(CAPTION_PX, 700);
        const lines = [];
        for (const word of tie.label.split(/\s+/)) {
          const i = lines.length - 1;
          if (i < 0 || ctx.measureText(lines[i] + " " + word).width > room) lines.push(word);
          else lines[i] += " " + word;
        }
        const w = Math.max(...lines.map((line) => ctx.measureText(line).width));
        ctx.restore();
        hit = lines.length <= 2 && w <= room ? { lines, w } : null;
        captionCache.set(key, hit);
      }
      return hit ? { lines: hit.lines, w: hit.w, color: TINT[tie.type] } : null;
    }
    // A ring label and its leader are one placement. Run from the rim to
    // the nearest edge of the text block, leaving a little air before the ink.
    function ringLeader(n, sx, sy, c, w, h, placed, spheres, spokes) {
      const dx = Math.max(c.x0 - sx, Math.min(0, c.x0 + w - sx));
      const dy = Math.max(c.y0 - sy, Math.min(0, c.y0 + h - sy));
      const len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      const radius = n.r * S * T.k * ringScale(n);
      const rim = n.square ? radius / Math.max(Math.abs(ux), Math.abs(uy)) : radius;
      if (len < rim + 9) return null;
      // A leader that leaves along the name's own spoke reads as a doubled
      // line. Compare with the direction each tie to the picked name leaves.
      if (spokes) {
        for (let i = 0; i < spokes.length; i += 2) {
          if (spokes[i] * ux + spokes[i + 1] * uy > .9) return null;
        }
      }
      const x = sx + ux * rim, y = sy + uy * rim;
      const ex = sx + ux * (len - 3), ey = sy + uy * (len - 3);
      const bounds = [Math.min(x, ex) - 2, Math.min(y, ey) - 2, Math.max(x, ex) + 2, Math.max(y, ey) + 2];
      if (placed.hits(bounds) || spheres.near(bounds, s => {
        if (s.n === n) return false;
        const t = Math.max(0, Math.min(len - rim - 3, (s.cx - x) * ux + (s.cy - y) * uy));
        return Math.hypot(x + ux * t - s.cx, y + uy * t - s.cy) < s.cr;
      })) return null;
      return { bounds, points: [x - sx, y - sy, ex - sx, ey - sy] };
    }
    function leaderPoints(n, lab) {
      const [x, y, ex, ey] = lab.leader, sx = T.applyX(n.x), sy = T.applyY(n.y);
      return [sx + x, sy + y, sx + ex, sy + ey];
    }
    function placeNames() {
      calls.placeNames += 1;
      placedAt = performance.now();
      needPlace = false;
      if (!named) return;
      const k = T.k, [cw, ch] = stageSize();
      const shownN = [];
      const anchored = page && !!focus;
      const spheres = grid();
      const tk = T.k, tx = T.x, ty = T.y, sk = S * k;
      const cullM = page ? 500 : Infinity;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.h > curH || !n.drawn) continue;
        shownN.push(n);
        const cx = n.x * tk + tx, cy = n.y * tk + ty;
        const cr = n.r * sk * ringScale(n) * (anchored && n.square ? Math.SQRT2 : 1) + 3;
        if (!page || (cx + cr >= -cullM && cx - cr <= cw + cullM && cy + cr >= -cullM && cy - cr <= ch + cullM)) {
          spheres.add({ cx, cy, cr, n }, [cx - cr, cy - cr, cx + cr, cy + cr]);
        }
      }
      const gap = anchored ? 10 : page ? 8 : 4, vertical = anchored ? gap : page ? 7 : 1;
      const placed = boxes();
      avoidBoxes().forEach(b => placed.add(b));
      if (focus && cw <= 760) avoidBoxes(true).forEach(b => placed.add(b));
      const sphereCost = (b, self) => {
        let hits = 0;
        const pov = spheres.near(b, (s) => {
          if (s.n === self || !circleHits(b, s.cx, s.cy, s.cr)) return false;
          if (P.isPov(s.n.id, curH) || (page && s.n.lab)) return true;
          hits += 1;
          return false;
        });
        return pov ? Infinity : hits;
      };
      placePathLabels(placed);
      nodes.forEach((n) => { n.lab = null; });
      const now = nowPov();
      const castNow = cast();
      const lit = lightSet();   // under a lens, the budget fills from lit names only
      // Sort only the visible candidates. While focused the ring is the only
      // layer with lettering. The rest of the sky remains available to pick.
      const order = page ? shownN.filter(n => {
        if (guideCamera && n.id !== preview) return false;
        if (focus && !pinned.has(n.id) && !soft.has(n.id)) return false;
        return T.applyX(n.x) >= 0 && T.applyX(n.x) <= cw && T.applyY(n.y) >= 0 && T.applyY(n.y) <= ch;
      }) : shownN.slice();
      for (const n of order) {
        n.priority = (castNow ? rankCast(n) : rankEvery(n, now)) +
          (page && now.has(n.id) ? 2e5 : 0) + (state.selected === n ? 4e6 : 0) +
          (page && focus && nAlpha(n) === 1 ? 2e6 : 0);
      }
      order.sort((a,b) => b.priority - a.priority);
      const B = page && !focus ? Math.max(lit ? 12 : 0, budget(cw, ch)) : Infinity;
      const capacity = ch < 490 ? 10 : cw < 600 ? (soft.size ? 9 : 19) : cw < 1040 ? 20 : 37;
      const captionLimit = soft.size || ch < 490 ? 0 : cw < 600 ? 4 : cw < 1040 ? 5 : 9;
      let captions = 0;
      const ringBudget = focus && page ? Math.round(capacity * Math.max(1, T.k)) : Infinity;
      // Share the ink across the chart. At rest, several nearby names
      // make room for the next cluster. On a ring, use equal arcs so one
      // crowded sector cannot take the entire budget.
      const namedSpots = [], sectors = new Map();
      const interactions = meets(focus);
      const sectorSize = Math.max(1, Math.floor((ringBudget - 1) / 8));
      if (focus && page && !soft.size && !state.pair && !state.lens && ringOrder.length > ringBudget) {
        ringOrder.forEach(({ id }, i) => sectors.set(id, Math.floor(i * 8 / ringOrder.length)));
      }
      const used = Array(8).fill(0);
      let count = 0;
      // a family tree (F.2): each member's name centred under its sphere, always; nobody else's
      // name lands on the tree's box
      const tl = treeLaid() ? tree.at : null;
      const tbox = tl ? (({ cx, cy, res }) => [T.applyX(cx - res.w / 2), T.applyY(cy - res.h / 2), T.applyX(cx + res.w / 2), T.applyY(cy + res.h / 2)])(tree.a) : null;
      let tboxIn = false;
      const spokeDirs = new Map();
      const spokesOf = (n) => {
        if (!focus || n === focus) return null;
        let dirs = spokeDirs.get(n);
        if (dirs !== undefined) return dirs;
        const list = (castNow ? pairsOf.get(n.id) : adj.get(n.id)) || [];
        dirs = [];
        for (let i = 0; i < list.length; i++) {
          const l = list[i];
          if (!l.vis || (l.source !== focus && l.target !== focus)) continue;
          const G = geom(l), atS = l.source === n;
          const ox = atS ? G[0] : G[4], oy = atS ? G[1] : G[5];
          const px = G[2] ?? (atS ? G[4] : G[0]), py = G[3] ?? (atS ? G[5] : G[1]);
          const d = Math.hypot(px - ox, py - oy) || 1;
          dirs.push((px - ox) / d, (py - oy) / d);
        }
        if (!dirs.length) dirs = null;
        spokeDirs.set(n, dirs);
        return dirs;
      };
      for (const n of order) {
        if (count >= ringBudget) break;
        const tm = !!tl && tl.has(n.id);
        if (tbox && !tm && !tboxIn) { placed.add(tbox); tboxIn = true; }
        const forced = fixedName(n) || tm;
        if (ringFirst && !forced && !soft.has(n.id)) { placeMore = true; break; }
        if (!forced && !soft.has(n.id) && count >= B) break;
        if (lit && !forced && !lit.has(n.id)) continue;
        // the territory carries the group's name (not while it's picked, or one of an open pair)
        if (castNow && !focus && terrOf.has(n.id) && !tl && state.selected !== n && !(state.pair && (state.pair.a === n.id || state.pair.b === n.id))) continue;
        const want = forced || castNow || (opts.labels === "pov" ? P.isPov(n.id, curH) : opts.labels === "major" ? major(n) : true);
        if (!want) continue;
        const sx = T.applyX(n.x), sy = T.applyY(n.y), r = n.r * S * k * ringScale(n) + (page && n.lit ? 4 : 0);
        // An obscured sphere cannot anchor a readable label.
        if (page && !focus && !forced && placed.hits([sx - 1, sy - 1, sx + 1, sy + 1])) continue;
        const sector = sectors.get(n.id);
        if (sector !== undefined && !n.lit && used[sector] >= sectorSize) continue;
        if (page && castNow && !forced && !lit && !focus && !n.lit && n.srank >= B) {
          const local = namedSpots.filter(([x, y]) => Math.hypot(x - sx, y - sy) < 120);
          if (local.length >= 2) continue;
        }
        // Never promote a quiet spoke or substitute an older tie for a
        // missing interaction under This chapter.
        const full = focus && !guideCamera && nAlpha(n) === 1 && captions < captionLimit
          ? caption((interactions || subs).get(n.id), cw < 600 ? 113 : 150) : null;
        const featured = page && !tl && (focus ? n === focus : n.lit);
        const prominent = page && !focus && castNow && n.srank < 2 * B;
        const important = prominent || forced || now.has(n.id) || P.isPov(n.id, curH) || n.degree >= 4;
        // the spots around the sphere for a box w × hh, in preference order
        const spots = (st, only) => {
          const w = Math.max((featured ? displayWOf(n) : twOf(n)) || n.e.name.length * LABEL_PX * 0.55, st ? st.w : 0);
          const hh = (featured ? 21 : LABEL_PX) * 1.15 + (st ? LEADING * st.lines.length : 0);
          const mid = sy - (featured ? 21 : LABEL_PX) * 0.575;   // the name's line sits level with the sphere
          const d = r * 0.72 + (anchored ? 9 : page ? 5 : 0);   // the diagonal spots tuck in at the sphere's shoulders
          const cands = {
            r: { k: "r", x0: sx + r + gap, y0: mid },
            l: { k: "l", x0: sx - r - gap - w, y0: mid },
            b: { k: "b", x0: sx - w / 2, y0: sy + r + vertical },
            t: { k: "t", x0: sx - w / 2, y0: sy - r - vertical - hh },
            tr: { k: "tr", x0: sx + d + 1, y0: sy - d - hh + 2 },
            tl: { k: "tl", x0: sx - d - 1 - w, y0: sy - d - hh + 2 },
            br: { k: "br", x0: sx + d + 1, y0: sy + d - 2 },
            bl: { k: "bl", x0: sx - d - 1 - w, y0: sy + d - 2 },
          };
          const base = n.flip ? ["l", "r", "tl", "tr", "b", "t", "bl", "br"] : ["r", "l", "tr", "tl", "b", "t", "br", "bl"];
          const pref = n.pref || (page && n.lit ? "b" : null);
          const ord = pref ? [pref, ...base.filter((x) => x !== pref)] : base;
          // in The Cast (and a phone's crowded ring) a ring name may also stand a little further
          // out, its own side first; on a phone, so may one more step's
          if ((castNow || focus) && (forced || (soft.has(n.id) && cw < 560))) {
            const far = { r: [16, 0], l: [-16, 0], t: [0, -14], b: [0, 14] };
            const sides = n.pref && far[n.pref] ? [n.pref, ...Object.keys(far).filter((x) => x !== n.pref)] : Object.keys(far);
            sides.forEach((x) => { cands[`${x}2`] = { k: x, x0: cands[x].x0 + far[x][0], y0: cands[x].y0 + far[x][1] }; ord.push(`${x}2`); });
          }
          // how many spheres a spot would cover (Infinity if it's off screen, over a name, or over a lit sphere)
          const cost = (c) => {
            const b = [c.x0 - 1, c.y0, c.x0 + w + 1, c.y0 + hh];
            if (sector !== undefined && w > cw * .18 && !st && c.k !== n.pref) return Infinity;
            if (b[0] < 2 || b[2] > cw - 2 || placed.hits(b)) return Infinity;
            if (page && (b[1] < 2 || b[3] > ch - 2)) return Infinity;
            // The picked name needs no leader while no other sphere is as
            // near its label as its own. On a crowded phone ring it keeps one.
            const near = (cx, cy) => Math.hypot(Math.max(b[0] - cx, 0, cx - b[2]), Math.max(b[1] - cy, 0, cy - b[3]));
            const mid = (cx, cy) => Math.hypot((b[0] + b[2]) / 2 - cx, (b[1] + b[3]) / 2 - cy);
            const ownR = n.r * S * T.k * ringScale(n), own = near(sx, sy), ownMid = mid(sx, sy);
            const alone = n === focus && !spheres.near([b[0] - own - 4, b[1] - own - 4, b[2] + own + 4, b[3] + own + 4], m =>
              m.n !== n && (near(m.cx, m.cy) < own + 4 || near(m.cx, m.cy) - (m.cr - 3) < own - ownR + 4 || mid(m.cx, m.cy) < ownMid + 4));
            if (anchored && !alone) {
              c.leader = ringLeader(n, sx, sy, c, w, hh, placed, spheres, spokesOf(n));
              if (!c.leader) return Infinity;
            }
            // A caption must not sit beside another sphere, where it could
            // be read as that name's tie. Keep a clear margin around it.
            if (anchored && st) {
              const e = [b[0] - 10, b[1] - 10, b[2] + 10, b[3] + 10];
              if (spheres.near(e, m => m.n !== n && circleHits(e, m.cx, m.cy, m.cr))) return Infinity;
            }
            return sphereCost(b, n);
          };
          if (only) ord.splice(0, ord.length, ...ord.filter((o) => only.includes(o)));
          let best = Infinity, at = null;
          for (const o of ord) {
            const v = cost(cands[o]);
            if (v < best) { best = v; at = cands[o]; }
            if (best === 0) break;
          }
          // Let major names cover a few unlabelled dots only at rest.
          const allowance = !page ? 2 : focus ? 0 : n.lit ? 5 : prominent ? 3 : 1;
          const pick = best <= (important ? allowance : 0) ? at : null;
          return { pick, w, hh, st, cands, ord };
        };
        // Prefer the outer edge and a second line for a tie. Drop that
        // line before the name, and keep the selected name visible.
        const ringLike = castNow || focus;
        const own = ringLike && forced && n.pref ? [n.pref, `${n.pref}2`] : null;
        let s = tm ? spots(null, ["b"]) : own ? spots(full, own) : spots(full);
        if (tm && !s.pick) s.pick = s.cands.b;
        // Captions sit outside the spokes. Give them either shoulder of
        // their preferred edge before trying the bare name.
        if (own && full && !s.pick) {
          const shoulder = { r: ["tr", "br"], l: ["tl", "bl"], t: ["tl", "tr"], b: ["bl", "br"] };
          s = spots(full, shoulder[n.pref]);
          if (!s.pick) s = spots(null, own);
        }
        if (own && !s.pick) s = spots(null);
        // Crowded rings must never stamp one name on another. Keep the sphere
        // and its whole record accessible even when there isn't space for the ink.
        if (anchored && (n !== focus || !s.pick) && !s.pick?.leader) continue;
        if (page && forced && !s.pick && !tm) {
          if (state.selected !== n && !state.path) continue;
        }
        if (!s.pick && forced && ringLike) {
          const bare = full ? spots(null) : null;
          if (bare) s = bare;
          if (!s.pick) {
            const worse = (c) => {
              const b = [c.x0 - 1, c.y0, c.x0 + s.w + 1, c.y0 + s.hh];
              const off = Math.max(0, 2 - b[0]) + Math.max(0, b[2] - (cw - 2)) + Math.max(0, -b[1]) + Math.max(0, b[3] - ch);
              return off * 100 + placed.count(b) * 40 + Math.min(sphereCost(b, n), 20);
            };
            const ws = s.ord.map((o) => worse(s.cands[o]));
            s.pick = s.cands[s.ord[ws.indexOf(Math.min(...ws))]];
          }
        }
        if (!s.pick && forced) s.pick = s.cands[s.ord[0]];
        if (!s.pick) continue;
        const { pick, w, hh } = s;
        const a = /r$/.test(pick.k) ? "start" : /l$/.test(pick.k) ? "end" : "middle";
        const xs = a === "start" ? pick.x0 : a === "end" ? pick.x0 + w : pick.x0 + w / 2;
        // kept as offsets from the sphere on screen, so the name rides along while the map moves
        n.lab = { a, dx: xs - sx, dy: pick.y0 + (featured ? 17 : LABEL_PX * 0.86) - sy, st: s.st, box: [pick.x0 - sx, pick.y0 - sy, w, hh] };
        if (pick.leader) {
          n.lab.leader = pick.leader.points;
          placed.add(pick.leader.bounds);
        }
        namedSpots.push([sx, sy]);
        if (sector !== undefined && !n.lit) used[sector]++;
        if (s.st) captions++;
        const air = !page ? 0 : focus ? 5 : tl || state.path ? 3 : 9;
        placed.add([pick.x0 - 2 - air, pick.y0 - air, pick.x0 + w + 2 + air, pick.y0 + hh + air]);
        count += 1;
      }
      if (!focus && !state.path) placeTerrNames(placed, spheres, cw); else for (let i = 0; i < terrs.length; i++) terrs[i].lab = null;
      const nowT = P.reducedMotion ? 0 : performance.now();
      let laChanged = false;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i], to = n.lab ? 1 : 0;
        if (n.lab) n.shownLab = n.lab;
        if (n.la.to !== to) { n.la.setAt(to, nowT); laChanged = true; }
      }
      if (laChanged) invalidate();
    }
    // A traced path's ties carry their labels at their midpoints; names keep clear of them.
    function placePathLabels(placed) {
      pathLabels().forEach(([l, sx, sy]) => {
        const w = l.label.length * SUB_PX * 0.56, hh = SUB_PX * 1.3;
        placed.add([sx - w / 2 - 2, sy - hh / 2, sx + w / 2 + 2, sy + hh / 2]);
      });
    }
    // A territory's name tries above its region, then below, then left and right, a little
    // further out each round, and takes the first spot that covers no sphere and no name.
    function placeTerrNames(placed, spheres, cw) {
      if (!page) return;
      const hh = TERR_PX * 1.25;
      const order = terrs.filter((t) => t.path && t.op.to > .3).sort((a, b) => (a.area || 0) - (b.area || 0));
      terrs.forEach((t) => { t.lab = null; });
      for (const t of order) {
        if (!t.caps) smallCaps(t);
        const sp = t.pts.map(([x, y]) => [T.applyX(x), T.applyY(y)]);
        const xs = sp.map((p) => p[0]), ys = sp.map((p) => p[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        const top = sp[ys.indexOf(y0)], bot = sp[ys.indexOf(y1)];
        const w = t.tw + 4;
        let pick = null;
        for (let step = 0; step < 4 && !pick; step++) {
          const o = step * 10;
          const cands = [
            [top[0] - w / 2, y0 - hh - 2 - o], [bot[0] - w / 2, y1 + 2 + o],
            [x0 - w - 4 - o, (y0 + y1) / 2 - hh / 2], [x1 + 4 + o, (y0 + y1) / 2 - hh / 2],
          ];
          for (const [bx, by] of cands) {
            const b = [bx, by, bx + w, by + hh];
            if (b[0] < 2 || b[2] > cw - 2 || b[1] < 2 || b[3] > stageSize()[1] - 2 || placed.hits(b)) continue;
            if (!spheres.near(b, (s) => circleHits(b, s.cx, s.cy, s.cr))) { pick = b; break; }
          }
        }
        if (!pick) continue;   // nowhere clear: better no name than one over a sphere
        // kept in layout units, so the name stays with its region while the map moves
        t.lab = [T.invertX((pick[0] + pick[2]) / 2), T.invertY(pick[1] + TERR_PX * 0.95)];
        placed.add(pick);
      }
    }

    // ------------------------------------------------------------ zoom: spreads, never inflates
    const sizeFor = (k) => (k < BOOST_AT ? Math.min(BOOST_MAX, BOOST_AT / k) : k > CAP ? CAP / k : 1);
    // Names can ride along between placements during a gesture. A picked
    // ring needs fresh leaders as soon as the screen radii change.
    function applyZoom(t, gesture) {
      T = t;
      // Keep the rim in proportion when the guide briefly shrinks the chart.
      const s = guideCamera ? 1 : sizeFor(t.k);
      if (Math.abs(s - S) / S > 0.01) S = s;
      renderTerrs({ zooming: true });
      if (focus || !gesture || performance.now() - placedAt >= REPLACE_MS) layoutLabels();
      else invalidate();
    }
    // Fit everyone in the view: on Everything, everyone; in The Cast, everyone its layers hold.
    // { base: true } fits the resting map, ignoring a focus ring.
    function fitTransform(base) {
      const [cw, ch] = stageSize();
      const ns = page ? nodes.filter(n => n.h <= state.h && drawn.has(n.id)) : nodes;
      if (!ns.length) return d3.zoomIdentity;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const n of ns) {
        const x = base ? n.bx : n.x, y = base ? n.by : n.y;
        x0 = Math.min(x0, x - 30); x1 = Math.max(x1, x + 30);
        y0 = Math.min(y0, y - 22); y1 = Math.max(y1, y + 22);
      }
      const k = Math.min((cw - pad.left - pad.right) / (x1 - x0), (ch - pad.top - pad.bottom) / (y1 - y0), 2.2);
      const tx = pad.left + (cw - pad.left - pad.right - (x1 - x0) * k) / 2 - x0 * k;
      const ty = pad.top + (ch - pad.top - pad.bottom - (y1 - y0) * k) / 2 - y0 * k;
      return d3.zoomIdentity.translate(tx, ty).scale(k);
    }
    // Fit a few names (a lens's lit names, a path) where they sit at rest: inside the page's
    // margins and the focus box, with 60 px more on the right for their names.
    function fitNodes(ns) {
      const [cw, ch] = stageSize(), fb = box();
      const L = Math.max(pad.left, fb.x), Tp = Math.max(pad.top, fb.y);
      const R = Math.min(cw - pad.right, fb.x + fb.w) - (cw < 600 ? 16 : 60);
      const Bt = Math.min(ch - pad.bottom, fb.y + fb.h - (state.path ? 28 : 0));
      const xs = ns.map((n) => n.bx), ys = ns.map((n) => n.by);
      const x0 = Math.min(...xs) - 24, x1 = Math.max(...xs) + 24, y0 = Math.min(...ys) - 22, y1 = Math.max(...ys) + 36;
      const k = Math.max(0.05, Math.min((R - L) / (x1 - x0), (Bt - Tp) / (y1 - y0), 1.8));
      return d3.zoomIdentity.translate(L + (R - L - (x1 - x0) * k) / 2 - x0 * k, Tp + (Bt - Tp - (y1 - y0) * k) / 2 - y0 * k).scale(k);
    }
    function fitLit(ms) {
      const lit = lightSet();
      const ns = lit ? [...lit].map((id) => byId[id]) : [];
      if (!ns.length || !zoom) return false;
      userMoved = false;
      setT(fitNodes(ns), ms);
      return true;
    }
    const sel$ = d3.select(canvas);
    let zoom = null;
    if (opts.zoom) {
      zoom = d3.zoom().extent(() => [[0, 0], stageSize()]).scaleExtent([page ? 0.05 : 0.25, 6]).on("zoom", (ev) => {
        applyZoom(ev.transform, true);
        if (ev.sourceEvent) { sel$.interrupt("cam"); userMoved = true; hideTip(); }
      }).on("end", () => layoutLabels());
      sel$.call(zoom).on("dblclick.zoom", null);
    }
    function setT(t, ms = 0) {
      if (zoom) {
        sel$.interrupt("cam");
        const sel = ms && !P.reducedMotion ? sel$.transition("cam").duration(ms).ease(d3.easeCubicInOut) : sel$;
        sel.call(zoom.transform, t);
      } else applyZoom(t);
    }
    // On a small screen the whole web at once is too small to read, so it can open closer in,
    // centred on the names given (the chapter's viewpoints); the fit button shows everything.
    function startTransform() {
      const fit = fitTransform(true), ini = typeof opts.initial === "function" ? opts.initial() : opts.initial;
      if (!ini || fit.k >= ini.k) return fit;
      const focusOnly = (ini.focus || []).map((id) => byId[id]).filter((n) => n && n.h <= state.h && drawn.has(n.id));
      if (!focusOnly.length) return fit;
      const [bw, bh] = stageSize();
      const fx = focusOnly.reduce((a, n) => a + n.bx, 0) / focusOnly.length, fy = focusOnly.reduce((a, n) => a + n.by, 0) / focusOnly.length;
      return d3.zoomIdentity.translate(bw / 2 - fx * ini.k, (ini.cy || 0.5) * bh - fy * ini.k).scale(ini.k);
    }

    // ------------------------------------------------------------ moving spheres
    let mover = null;
    function moveTo(target, ms) {
      if (mover) mover.stop();
      if (P.reducedMotion || !ms) {
        if (allMoved) {
          for (let i = 0; i < nodes.length; i++) { const n = nodes[i]; n.x = n.bx; n.y = n.by; }
          allMoved = false; movedNodes.length = 0;
        } else if (movedNodes.length) {
          for (let i = 0; i < movedNodes.length; i++) { const n = movedNodes[i]; n.x = n.bx; n.y = n.by; }
          movedNodes.length = 0;
        }
        target.forEach((p, id) => {
          const n = byId[id];
          if (n) { n.x = p[0]; n.y = p[1]; movedNodes.push(n); }
        });
        render(); layoutLabels();
        return;
      }
      allMoved = true;
      const from = nodes.map((n) => [n.x, n.y]);
      const to = nodes.map((n) => target.get(n.id) || [n.bx, n.by]);
      mover = d3.timer((el) => {
        const t = Math.min(1, el / ms), e = d3.easeCubicInOut(t);
        nodes.forEach((n, i) => { n.x = from[i][0] + (to[i][0] - from[i][0]) * e; n.y = from[i][1] + (to[i][1] - from[i][1]) * e; });
        if (t === 1) nodes.forEach((n, i) => { [n.x, n.y] = to[i]; });   // home exactly, not a rounding away
        render(t < 1);
        layoutLabels();
        if (t === 1) { mover.stop(); mover = null; }
      });
    }
    // spheres grow and shrink with the chapter shown (The Cast) or switch to ties (Everything)
    let grower = null;
    function resize(ms) {
      if (!page) return;
      if (grower) grower.stop();
      const from = nodes.map((n) => n.r);
      const to = nodes.map((n) => (cast() ? castR(n, state.h) : n.rE));
      const done = () => { render(); layoutLabels(); };
      if (P.reducedMotion || !ms) { nodes.forEach((n, i) => { n.r = to[i]; }); done(); return; }
      grower = d3.timer((el) => {
        const t = Math.min(1, el / ms), e = d3.easeCubicOut(t);
        nodes.forEach((n, i) => { n.r = from[i] + (to[i] - from[i]) * e; });
        if (t === 1) { grower.stop(); grower = null; done(); } else render(true);
      });
    }

    // ------------------------------------------------------------ focus: a ring around whoever is picked
    let focus = null, before = null;
    const box = () => {
      const [bw, bh] = stageSize();
      const f = opts.focusBox ? opts.focusBox() : null;
      return f || { x: pad.left, y: pad.top, w: bw - pad.left - pad.right, h: bh - pad.top - pad.bottom };
    };
    // ---- Ripples (The Cast): people and groups in a ring grouped by kind of tie, and one more step
    let ring2 = new Map();   // second-ring id -> the first-ring people who connect them
    let ring2Count = 0;      // how many one more step would add, on or off
    let ring2Rest = [];      // on a phone, those one more step adds that its ring has no room for
    const stepOn = () => state.step ?? false;
    // the pair's top tie on show, as a place in the merge priority (stated before implied)
    function topTie(n, m) {
      let best = Infinity;
      adj.get(n.id).forEach((l) => {
        if (!shown(l) || !((l.source === n && l.target === m) || (l.source === m && l.target === n))) return;
        best = Math.min(best, PRIO_RANK[l.type] + (faint(l) ? PRIORITY.length : 0));
      });
      return best;
    }
    // drawn at rest: met by the chapter, in the view and in the tier on Show
    const atRest = (m) => m.h <= state.h && inView(m) && (!tierSet || tierSet.has(m.id));
    // kept for the pick and everything it's worked out from (the chapter, the view, Show, the layers)
    let ring2Kept = null;
    function secondRing(n, ring1) {
      const key = `${n.id}|${stateKey()}`;
      if (ring2Kept && ring2Kept.key === key) return ring2Kept.out;
      calls.secondRing += 1;
      const out = new Map();
      ring2Kept = { key, out };
      ring1.forEach((id) => {
        const a = byId[id];
        adj.get(id).forEach((l) => {
          if (!shown(l)) return;
          const b = l.source === a ? l.target : l.source;
          if (!ring1.has(a.id) || ring1.has(b.id) || b === n || !ALWAYS.has(b.layer) || !atRest(b)) return;
          if (!out.has(b.id)) out.set(b.id, new Set());
          out.get(b.id).add(a);
        });
      });
      return out;
    }
    // outward from the ring: right half right, left half left, near the top or bottom above or below
    const outward = (c, s) => (Math.abs(c) < 0.38 ? (s < 0 ? "t" : "b") : c > 0 ? "r" : "l");
    function rippleLayout(n) {
      const fb = box();
      const near = ringOf(n).filter((m) => m !== n);
      if (cast()) {
        near.forEach(m => { m.tie = topTie(n, m); });
        near.sort((a,b) => a.tie - b.tie || (b.score ?? 0) - (a.score ?? 0) || cmpStr(a.e.name, b.e.name));
      } else {
        // Everything keeps the angular order of the resting map, clockwise from north.
        const bearing = m => (Math.atan2(m.bx - n.bx, n.by - m.by) + 2*Math.PI) % (2*Math.PI);
        near.sort((a,b) => bearing(a) - bearing(b));
      }
      ringOrder = [];
      const all = cast() ? secondRing(n, new Set(near.map(m => m.id))) : new Map();
      ring2Count = all.size;
      ring2 = stepOn() ? all : new Map();
      ring2Rest = [];
      const N = near.length;
      const inset = ring2.size ? (fb.w < 500 ? 33 : 64) : 0;
      const side = ring2.size ? (fb.w < 500 ? 55 : 112) : Math.min(160, fb.w * .18);
      const rx = Math.max(50, Math.min(fb.w / 2 - side - inset, N > 8 ? 380 : 204));
      const ry = Math.max(50, Math.min(fb.h / 2 - (ring2.size || fb.h < 360 ? 38 : 58) - inset, N > 8 ? 312 : 156));
      // On a phone the second ring holds as many as its rim gives RIPPLE.room each: the highest
      // by the Rank by rule on (counted at the chapter shown), ties broken by name. The rest stay
      // where they are, at rest, and the card lists them (Room on a phone, R.4).
      if (ring2.size && stageSize()[0] < 560) {
        const cap = Math.floor(rim(rx + RIPPLE.gap2, ry + RIPPLE.gap2) / RIPPLE.room);
        if (ring2.size > cap) {
          const ranked = [...ring2.keys()].map((id) => byId[id]).sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || cmpStr(plain(a), plain(b)) || (a.id < b.id ? -1 : 1));
          ring2Rest = ranked.slice(cap).map((m) => m.id);
          const keep = new Set(ranked.slice(0, cap).map((m) => m.id));
          ring2 = new Map([...ring2].filter(([id]) => keep.has(id)));
        }
      }
      const target = new Map([[n.id, [n.bx, n.by]]]);
      clearRingDirty();
      n.pref = "t";
      ringDirty.push(n);
      // Space neighbours by the length of rim they occupy. Equal angles
      // bunch large spheres at the narrow ends of an ellipse.
      const th = new Map(), arc = [0], da = Math.PI / 96;
      for (let i = 0; i < 192; i++) {
        const a = (i + .5) * da;
        arc.push(arc[i] + da * Math.hypot(rx * Math.cos(a), ry * Math.sin(a)));
      }
      const lengths = near.map(m => 2 * m.r * (m.square ? 1.3 : 1) + 8);
      const perimeter = arc[192], total = lengths.reduce((a,b) => a+b, 0);
      let walk = 0, i = 1;
      near.forEach((m, j) => {
        const mid = (walk + lengths[j] / 2) / total * perimeter;
        walk += lengths[j];
        while (i < 192 && arc[i] < mid) i++;
        const turns = N > 2 ? (i - (arc[i] - mid) / (arc[i] - arc[i-1])) * da : (j + .5) / N * Math.PI * 2;
        const a = -Math.PI / 2 + turns, c = Math.cos(a), s = Math.sin(a);
        m.rimScale = N > 2 ? Math.min(1, perimeter / total) : 1;
        th.set(m.id, a);
        ringOrder.push({ id: m.id, angle: Math.atan2(rx * c, -ry * s) });
        target.set(m.id, [n.bx + c * rx, n.by + s * ry]);
        m.pref = outward(c, s);
        ringDirty.push(m);
      });
      // one more step: at the circular mean of the people who connect them, nudged apart
      const two = [...ring2].map(([id, via]) => {
        let sx = 0, sy = 0;
        via.forEach((m) => { sx += Math.cos(th.get(m.id)); sy += Math.sin(th.get(m.id)); });
        return { m: byId[id], a: Math.atan2(sy, sx) };
      }).sort((p, q) => p.a - q.a || cmpStr(p.m.e.name, q.m.e.name));
      // Reserve distinct positions even when most second-degree ties point
      // in the same direction. Rotate the sequence to preserve the mean bearing.
      if (two.length > 1) {
        const step = 2 * Math.PI / two.length;
        const phase = two.reduce((sum,p,i) => sum + p.a - i * step, 0) / two.length;
        two.forEach((p,i) => { p.a = phase + i * step; });
      }
      const ringGap = fb.w < 500 ? 48 : RIPPLE.gap2;
      const RX2 = rx + ringGap, RY2 = ry + ringGap;
      ringExtent = two.length ? [RX2, RY2] : [rx, ry];
      two.forEach(({ m, a }) => {
        const c = Math.cos(a), s = Math.sin(a);
        target.set(m.id, [n.bx + c * RX2, n.by + s * RY2]);
        m.pref = outward(c, s);
        m.half = true;
        ringDirty.push(m);
      });
      soft = new Set(ring2.keys());
      // everyone else within 1.5 ring-radii drifts outward, keeping their bearing (past the
      // second ring when it's out)
      const reach = two.length ? Math.max(1.5, (Math.min(rx, ry) + RIPPLE.gap2 + 30) / Math.min(rx, ry)) : 1.5;
      const maxDx = rx * reach, maxDy = ry * reach, nbx = n.bx, nby = n.by;
      for (let idx = 0; idx < nodes.length; idx++) {
        const m = nodes[idx];
        const dx = m.bx - nbx, dy = m.by - nby;
        if (dx <= -maxDx || dx >= maxDx || dy <= -maxDy || dy >= maxDy || target.has(m.id)) continue;
        const e = Math.hypot(dx / rx, dy / ry);
        if (e >= reach || e === 0) continue;
        const f = (reach + e * 0.35) / e;
        target.set(m.id, [nbx + dx * f, nby + dy * f]);
      }
      // at k = 1 while focused, so names sit at their designed size
      const cam = d3.zoomIdentity.translate(fb.x + fb.w / 2 - n.bx, fb.y + fb.h / 2 - n.by);
      return { target, cam };
    }
    // This chapter at a swept chapter: whoever n interacts with there (id -> interaction), an
    // empty Map if nobody; null when the lens carries no interactions (today's ring)
    const meets = (n) => (n && state.lens && state.lens.with ? state.lens.with.get(n.id) || new Map() : null);
    // Chords (Ties among a ring, C.1): under This chapter at a swept chapter, the pairs on the picked
    // name's first ring (not the second) who both meet n there and also meet each other, and whose
    // line is on show in the view: pair key -> the interaction between them
    function chordsOf(n) {
      const met = n && !pairOther(n) ? meets(n) : null;
      const out = new Map();
      if (!met || met.size < 2) return out;
      const ring = new Set(ringOf(n).map((m) => m.id));
      const ids = [...met.keys()].filter((id) => id !== n.id && ring.has(id));
      const shownKey = cast() ? (k) => { const p = castPairOf.get(k); return !!p && !!lineTie(p, shown); } : (k) => links.some((l) => l.key === k && shown(l));
      ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => {
        const x = (state.lens.with.get(a) || new Map()).get(b), k = [a, b].sort().join("|");
        if (x && shownKey(k)) out.set(k, x);
      }));
      return out;
    }
    // Derive the captions and guide from the very same filtered pairs as
    // the ring. Never use a pair's cached type or label from another chapter.
    function tieSubs(n) {
      subs.clear();
      for (const p of pairsOf.get(n.id)) {
        const id = p.a === n.id ? p.b : p.a;
        const tie = (cast() && pairTie(p)) || p.ties.filter(shown)
          .sort((a, b) => faint(a) - faint(b) || PRIO_RANK[a.type] - PRIO_RANK[b.type])[0];
        if (tie && inView(byId[id])) subs.set(id, tie);
      }
    }
    let ringDirty = [];
    const halfDirty = new Set();
    function clearRingDirty() {
      for (let i = 0; i < ringDirty.length; i++) {
        const m = ringDirty[i];
        m.pref = null; m.half = false; m.rimScale = 1;
      }
      ringDirty.length = 0;
    }
    function enterFocus(n, ms = FOCUS_MS) {
      if (!focus) before = T;   // the view to come back to
      focus = n;
      guideCamera = null;
      preview = null;
      tieSubs(n);
      ring2 = new Map(); soft = new Set(); ring2Rest = [];
      const { target, cam } = rippleLayout(n);
      ringFirst = true;
      traceAfter = cast();
      treeOp.set(0, 150);   // a family tree waits behind the ring (F.2)
      refresh();
      paintHalf();
      moveTo(target, ms);
      if (zoom) setT(cam, ms);
      if (opts.onRing) opts.onRing();
    }
    function leaveFocus() {
      if (!focus) return;
      focus = null;
      ringOrder = []; preview = null; guideCamera = null;
      subs.clear();
      ring2 = new Map(); soft = new Set(); ring2Rest = [];
      clearRingDirty();
      refresh();
      paintHalf();
      if (tree) placeTree(FOCUS_MS, { cam: false });   // back to the family tree, if one is out
      else moveTo(new Map(), FOCUS_MS);
      if (before && zoom) setT(before, FOCUS_MS);
      before = null;
      if (opts.onRing) opts.onRing();
    }
    // the second ring's spheres are drawn at half size
    function ringScale(n) { return n.half ? .5 : (n.rimScale || 1); }
    function paintHalf() {
      const nowT = P.reducedMotion ? 0 : performance.now();
      let changed = false;
      halfDirty.forEach((n) => {
        const v = ringScale(n);
        if (n.hs.to !== v) { n.hs.setAt(v, nowT); changed = true; }
        if (v === 1) halfDirty.delete(n);
      });
      for (let i = 0; i < ringDirty.length; i++) {
        const n = ringDirty[i], v = ringScale(n);
        if (n.hs.to !== v) { n.hs.setAt(v, nowT); changed = true; }
        if (v !== 1) halfDirty.add(n);
      }
      if (changed) invalidate();
    }

    // ------------------------------------------------------------ family trees (Family trees, F.2)
    // A family Kin & crews lights, arranged as a small tree when the reader asks (setTree): its
    // drawn members glide to their spots from web-tree.js, centred where they sat, and the camera
    // to it at k = 1 (or the largest k down to TREE.kMin that fits the focus box); whoever stood
    // within the tree's box plus TREE.drift drifts outward, as for Ripples, then clear of every
    // sphere. Letting go glides everyone home, exactly. A pick sits above the tree: its ring opens
    // as today, and letting go of the pick comes back to the tree. Nobody else moves for it.
    let tree = null, treeBefore = null;   // { ids, rows, a: arrangement or null, at: Set, sig }
    const treeOp = ramp(0, TREE.ms, (t) => t * t * t);   // the connectors come in as the glide lands
    const treeLaid = () => !!tree && !!tree.a && !focus;
    const treeSig = (t) => `${t.ids.join(",")}|${t.rows.length}|${stateKey()}|${current}`;
    const treeR = (n) => (cast() ? castR(n, state.h) : n.rE);
    function treeArrange(t) {
      const fb = box();
      const ids = t.ids.filter((id) => byId[id] && byId[id].h <= state.h);
      const rows = t.rows.filter((r) => (r.on ?? r.h) <= state.h);
      let k = 1, res = null;
      for (let i = 0; i < 6; i++) {
        const s = sizeFor(k), kk = k;
        res = P.webLayout.tree(ids, rows, {
          first: (id) => byId[id].h, name: (id) => plain(byId[id]), drawn: (id) => drawn.has(id),
          r: (id) => treeR(byId[id]) * s, w: (id) => (twOf(byId[id]) || plain(byId[id]).length * LABEL_PX * 0.55) / kk,
          spacing: { row: TREE.row / kk, nameH: TREE.nameH / kk, bar: TREE.bar / kk },
        });
        if (!res.ok || res.ids.length < 3) return null;
        const fit = Math.min((fb.w - 2 * TREE.margin) / (res.w * k), (fb.h - 2 * TREE.margin) / (res.h * k));
        if (fit >= 0.999 || k <= TREE.kMin || i === 5) break;
        k = Math.max(TREE.kMin, k * Math.min(fit, 0.99));
      }
      const ms = res.ids.map((id) => byId[id]);
      const cx = ms.reduce((a, n) => a + n.bx, 0) / ms.length, cy = ms.reduce((a, n) => a + n.by, 0) / ms.length;
      const target = new Map();
      res.pos.forEach(([x, y], id) => target.set(id, [cx + x, cy + y]));
      // bystanders inside the box plus TREE.drift drift outward, keeping their bearing
      const hx = res.w / 2 + TREE.drift / k, hy = res.h / 2 + TREE.drift / k;
      const here = nodes.filter((n) => drawn.has(n.id) && n.h <= state.h);
      const near = [];
      here.forEach((n) => {
        if (target.has(n.id)) return;
        let dx = n.bx - cx, dy = n.by - cy;
        if (Math.abs(dx) > hx + 160 || Math.abs(dy) > hy + 160) return;
        near.push(n);
        const e0 = Math.max(Math.abs(dx) / hx, Math.abs(dy) / hy);
        if (e0 >= 1) return;
        if (e0 < 1e-6) { dx = hx * 1e-3; dy = 0; }
        const e = Math.max(Math.abs(dx) / hx, Math.abs(dy) / hy), f = (1 + 0.35 * e) / e;
        target.set(n.id, [cx + dx * f, cy + dy * f]);
      });
      // then any of them a sphere still touches steps away from it, never back into the box
      const at = (n) => target.get(n.id) || [n.bx, n.by];
      for (let pass = 0; pass < 40; pass++) {
        let any = false;
        near.forEach((n) => {
          let [x, y] = at(n);
          for (const m of here) {
            if (m === n) continue;
            const [mx, my] = at(m), need = 1.8 * (treeR(n) + treeR(m)) + 2, d = Math.hypot(x - mx, y - my);
            if (d >= need) continue;
            const ux = d > 1e-6 ? (x - mx) / d : (x - cx >= 0 ? 1 : -1), uy = d > 1e-6 ? (y - my) / d : 0;
            x += ux * (need - d + 0.5); y += uy * (need - d + 0.5);
            const e = Math.max(Math.abs(x - cx) / hx, Math.abs(y - cy) / hy);
            if (e < 1) { x = cx + (x - cx) / e * 1.01; y = cy + (y - cy) / e * 1.01; }
            target.set(n.id, [x, y]);
            any = true;
          }
        });
        if (!any) break;
      }
      const cam = d3.zoomIdentity.translate(fb.x + fb.w / 2 - cx * k, fb.y + fb.h / 2 - cy * k).scale(k);
      return { target, cam, k, res, cx, cy };
    }
    // lay the tree out again (a new chapter, view, spacing, Show or size); o.cam false leaves the
    // camera be, o.auto moves it only if the reader hasn't panned or zoomed since
    function placeTree(ms, o = {}) {
      if (!tree) return;
      tree.a = treeArrange(tree);
      tree.sig = treeSig(tree);
      tree.at = new Set(tree.a ? tree.a.res.ids : []);
      if (focus) return;   // the ring sits above it
      clearRingDirty();
      tree.at.forEach((id) => { const m = byId[id]; if (m) { m.pref = "b"; ringDirty.push(m); } });
      moveTo(tree.a ? tree.a.target : new Map(), ms);
      if (tree.a && zoom && o.cam !== false && !(o.auto && userMoved)) { userMoved = false; setT(tree.a.cam, ms); }
      treeOp.jump(0);
      treeOp.set(tree.a ? 1 : 0, P.reducedMotion ? 0 : ms);
      focusOn(state.selected);
    }
    // the tree's connectors, in family gold, over the faded lines: couple bars, elbows from the
    // parents to each child, step rows dashed, and faint arcs for stated ties nothing else shows
    function drawTree(c) {
      const a = treeOp.now();
      if (a <= 0.01) return;
      const { cx, cy, res } = tree.a;
      c.save();
      c.strokeStyle = P.TYPES.family.hex;
      c.lineCap = "round";
      res.conn.forEach((q) => {
        c.globalAlpha = a * (q.faint ? 0.5 : 1);
        c.lineWidth = (q.faint ? 1.1 : TREE.width) / T.k;
        c.setLineDash(q.dash ? TREE.dash.map((v) => v / T.k) : []);
        c.beginPath();
        c.moveTo(cx + q.d[0][0], cy + q.d[0][1]);
        if (q.curve) c.quadraticCurveTo(cx + q.curve[0], cy + q.curve[1], cx + q.d[1][0], cy + q.d[1][1]);
        else q.d.slice(1).forEach(([x, y]) => c.lineTo(cx + x, cy + y));
        c.stroke();
      });
      c.restore();
    }

    if (window.ResizeObserver) {
      let last = `${box0.width}x${box0.height}`;
      new ResizeObserver(() => {
        const b = canvas.getBoundingClientRect(), key = `${Math.round(b.width)}x${Math.round(b.height)}`;
        if (key === last || b.width < 50 || b.height < 50) return;   // a stage that has briefly collapsed is no size to fit to
        last = key;
        Object.assign(pad, margins());
        fitCanvas();
        invalidate();
        if (focus) enterFocus(focus, 0);
        else if (tree) placeTree(0, { auto: true });
        else if (!userMoved && nodes.length && !fitLit(0)) setT(startTransform());
      }).observe(canvas);
    }

    // ------------------------------------------------------------ interaction
    const tip = opts.tip;
    // everyone tied to n on the map shown: in the view, met by the chapter, through a tie on show
    const neighbours = (n) => {
      const set = new Set([n.id]);
      adj.get(n.id).forEach((l) => {
        if (!shown(l)) return;
        if (l.source.id === n.id && inView(l.target)) set.add(l.target.id);
        if (l.target.id === n.id && inView(l.source)) set.add(l.source.id);
      });
      return set;
    };
    // whoever joins n's ring: in The Cast only people and groups (the card lists the rest)
    const ringOf = (n) => [...neighbours(n)].map((id) => byId[id]).filter((m) => !cast() || ALWAYS.has(m.layer));
    // How everything is lit: a ring around n (picked, or hovered), else a lens or a path, else all.
    const activeFlows = new Set();
    function focusOn(n) {
      const near = n ? new Set(ringOf(n).map((m) => m.id)) : null;
      const tl = treeLaid() ? tree.at : null;   // a family tree's members (F.2)
      pinned = near || (state.path ? new Set(state.path.ids) : tl && !n ? new Set(tl) : new Set());
      layoutLabels();
      const lit = n ? null : lightSet();
      const isCast = cast();
      const ripples = !!n && n === focus && isCast;
      const rest = ripples ? RIPPLE.rest : 0.14;
      const hasRing2 = ripples && ring2.size > 0;
      // This chapter at a swept chapter: the ring stays put, but only the people n interacts
      // with there stay at full strength; the rest of the ring fades, one tap away
      // an opened pair that includes n works the same way, with only the other name kept
      const po = n && pairOther(n);
      const met = po ? new Set([po]) : meets(n) || sinceWith(n);
      const belongs = !n && state.lens && state.lens.ring;
      const nId = n ? n.id : null;
      nodeGen += 1;
      for (let i = 0; i < belongNodes.length; i++) belongNodes[i].belongs = false;
      belongNodes.length = 0;
      if (near) {
        bgAlpha = rest;
        bgLg = rest;
        near.forEach((did) => {
          const d = byId[did];
          if (!d) return;
          const q = !!met && did !== nId && !met.has(did);
          d.hiGen = nodeGen;
          d.alpha = q ? FADE.node : 1;
          d.lg = q ? RIPPLE.name2 : 1;
        });
        if (hasRing2) {
          ring2.forEach((_, did) => {
            const d = byId[did];
            if (!d || near.has(did)) return;
            d.hiGen = nodeGen;
            d.alpha = RIPPLE.node2;
            d.lg = RIPPLE.name2;
          });
        }
      } else if (!lit) {
        bgAlpha = 1;
        bgLg = 1;
      } else {
        bgAlpha = FADE.node;
        bgLg = 1;
        lit.forEach((did) => {
          const d = byId[did];
          if (!d) return;
          d.hiGen = nodeGen;
          d.alpha = 1;
          d.lg = 1;
          if (belongs && belongs.has(did)) { d.belongs = true; belongNodes.push(d); }
        });
      }
      // nobody picked: a line between two lit names is at full strength only if they interact
      const pairs = !n && state.lens && state.lens.pairs;
      // Who says: the ties on someone's word at full strength (The Cast draws their pair's line dashed)
      const word = !n && lit && state.lens && state.lens.word;
      // New since: the ties first shown after the chosen unit at full strength
      const since = !n && lit && state.lens && state.lens.since !== null;
      // a second-ring name's ties to the first-ring people who connect them
      const chords = n && n === focus ? chordsOf(n) : null;
      const hasChords = !!chords && chords.size > 0;
      const pathKeys = state.path ? state.path.keys : null;
      const nowT = P.reducedMotion ? 0 : performance.now();
      const bg = isCast ? castBg : everyBg;
      if (n && !tl && !hasChords && !hasRing2 && !met) {
        const prevBg = bg.op.now();
        bg.op.setAt(0.05, nowT);
        const touchList = (isCast ? pairsOf.get(nId) : adj.get(nId)) || [];
        const touched = new Set(touchList);
        bg.custom.forEach((l) => {
          if (touched.has(l)) return;
          l.chord = null; l.wd = false; l.hot = false;
          if (l.op.to !== 0.05) l.op.setAt(0.05, nowT);
          if (!l.op.ms && !bg.op.ms && l.op.to === 0.05) { l.op = null; bg.custom.delete(l); }
          if (l.fl && l.fl.to !== 0) l.fl.setAt(0, nowT);
          if (l.fl && l.fl.ms) activeFlows.add(l);
        });
        activeFlows.forEach((l) => {
          if (l.hot && !touched.has(l)) { l.hot = false; if (l.fl && l.fl.to !== 0) l.fl.setAt(0, nowT); }
        });
        for (let i = 0; i < touchList.length; i++) {
          const l = touchList[i];
          l.chord = null; l.wd = false; l.hot = true;
          if (!l.op) { l.op = new Ramp(prevBg, 300); bg.custom.add(l); }
          if (l.op.to !== 1) l.op.setAt(1, nowT);
          if (!l.fl) l.fl = new Ramp(0, 300);
          if (l.fl.to !== 1) l.fl.setAt(1, nowT);
          activeFlows.add(l);
        }
      } else if (!n && !tl && !pathKeys && !lit) {
        bg.op.setAt(1, nowT);
        bg.custom.forEach((l) => {
          l.chord = null; l.wd = false; l.hot = false;
          if (l.op.to !== 1) l.op.setAt(1, nowT);
          if (!l.op.ms && !bg.op.ms && l.op.to === 1) { l.op = null; bg.custom.delete(l); }
          if (l.fl && l.fl.to !== 0) l.fl.setAt(0, nowT);
          if (l.fl && l.fl.ms) activeFlows.add(l);
        });
        activeFlows.forEach((l) => {
          if (l.hot) { l.hot = false; if (l.fl && l.fl.to !== 0) l.fl.setAt(0, nowT); }
        });
      } else {
        const bgTarget = n ? 0.05 : lit ? FADE.none : 1;
        const prevBg = bg.op.now();
        bg.op.setAt(bgTarget, nowT);
        for (let i = 0; i < link.length; i++) {
          const l = link[i], ls = l.source, lt = l.target, lsid = ls.id, ltid = lt.id;
          const tch = n ? (ls === n || lt === n) : false;
          l.chord = hasChords && !tch && chords.has(l.key) ? n : null;
          let o;
          // a family tree: its connectors stand for the family's own lines; a member's lines to anyone else are at FADE.none
          if (tl && tl.has(lsid) && tl.has(ltid)) o = 0;
          else if (tl && !n && (tl.has(lsid) || tl.has(ltid))) o = FADE.none;
          else if (n) {
            if (tch) {
              const oid = lsid === nId ? ltid : lsid;
              o = (met && oid !== nId && !met.has(oid)) ? FADE.out : 1;
            } else if (l.chord) o = RIPPLE.chord;
            else if (hasRing2 && ((ring2.has(lsid) && ring2.get(lsid).has(lt)) || (ring2.has(ltid) && ring2.get(ltid).has(ls)))) o = RIPPLE.tie2;
            else o = 0.05;
          } else if (pathKeys && pathKeys.has(l.key)) o = 0;   // drawn by the path's own lines
          else if (!lit) o = 1;
          else {
            const ends = (lit.has(lsid) ? 1 : 0) + (lit.has(ltid) ? 1 : 0);
            o = ends === 2 ? ((word ? wordLine(l) : since ? sinceLine(l) : !pairs || pairs.has(l.key)) ? 1 : FADE.out) : ends === 1 ? FADE.out : FADE.none;
          }
          l.wd = !!word && isCast && o === 1;
          if (l.op) {
            if (l.op.to !== o) l.op.setAt(o, nowT);
            if (!l.op.ms && !bg.op.ms && o === bgTarget) { l.op = null; bg.custom.delete(l); }
          } else if (o !== bgTarget) {
            l.op = new Ramp(prevBg, 300);
            l.op.setAt(o, nowT);
            bg.custom.add(l);
          }
          const isHot = tch && (!met || (lsid === nId ? (ltid === nId || met.has(ltid)) : (lsid === nId || met.has(lsid))));
          l.hot = isHot;
          const flTo = isHot ? 1 : 0;
          if (l.fl) {
            if (l.fl.to !== flTo) l.fl.setAt(flTo, nowT);
            if (isHot || l.fl.ms) activeFlows.add(l);
          } else if (flTo) {
            l.fl = new Ramp(0, 300);
            l.fl.setAt(1, nowT);
            activeFlows.add(l);
          }
        }
      }
      const terrLit = (t) => lit.has(t.g.id) || terrMembers(t).filter((m) => m.drawn).every((m) => lit.has(m.id));
      for (let i = 0; i < terrs.length; i++) {
        const t = terrs[i];
        const to = tl ? 0 : n ? (near.has(t.g.id) ? 1 : 0.15) : lit && !terrLit(t) ? FADE.terr : 1;
        if (t.op.to !== to) t.op.setAt(to, nowT);
      }
      // Wade's diamonds: with someone picked, those that include them stay and the rest fade with
      // the map; otherwise each is as strong as the faintest of its names
      for (let i = 0; i < marks.length; i++) {
        const m = marks[i];
        let least = Infinity;
        for (let j = 0; j < m.ns.length; j++) { const a = nAlpha(m.ns[j]); if (a < least) least = a; }
        m.a = n ? (m.names.includes(nId) ? 1 : Math.min(FADE.node, least)) : least;
      }
      invalidate();
    }
    function showTip(evt, html) {
      if (!tip) return;
      const b = canvas.getBoundingClientRect();
      tip.innerHTML = html;
      const w = tip.offsetWidth || 260;
      tip.style.left = `${Math.max(8, Math.min(evt.clientX - b.left + 14, b.width - w - 8))}px`;
      const y = evt.clientY - b.top, h = tip.offsetHeight;
      tip.style.top = `${y + h + 24 > b.height ? Math.max(8,y - h - 12) : y + 16}px`;
      tip.classList.add("on");
    }
    const hideTip = () => tip && tip.classList.remove("on");
    const tieLine = (l) => {
      const u = P.unitById[l.cite], note = P.basisNote(l, { long: true });
      const who = !note || faint(l) ? "" : l.basis === "said" ? `, ${note}` : ` (${note})`;
      return `<strong>${P.esc(l.label)}</strong>${who}<br><span class="muted">${P.esc(P.TYPES[l.type].label)}, ${faint(l) ? note : P.esc(P.unitLabel(u, { short: true }))}</span>`;
    };

    // ---- what's under a point on the canvas (screen px)
    // a sphere: within its own radius, or within 22 px of its centre on a touch screen
    function nodeAt(x, y, touch) {
      const reach = touch ? 22 : 6;
      let best = null, bestD = Infinity;
      for (const n of nodes) {
        if (!drawn.has(n.id) || n.h > state.h) continue;
        const rs = n.r * S * T.k * ringScale(n), hit = Math.max(rs, reach);
        const dx = T.applyX(n.x) - x, dy = T.applyY(n.y) - y;
        if (Math.abs(dx) > hit || Math.abs(dy) > hit) continue;
        const dd = Math.hypot(dx, dy);
        if (dd <= hit && dd - rs < bestD) { best = n; bestD = dd - rs; }
      }
      return best;
    }
    // a line, for the hover tip: within 7 px of it (at this zoom), the nearest. { tap: true }
    // asks which line answers a tap or click: only one drawn at full strength (a traced path's
    // steps first, as they're drawn on top), within 7 px on screen for a mouse or 12 px for a
    // finger, and never less than the hover tip's reach
    function lineAt(x, y, o = {}) {
      const lx = T.invertX(x), ly = T.invertY(y);
      const reach = o.tap ? Math.max(7 * S, (o.touch ? TOUCH_REACH : 7) / T.k) : 7 * S;   // hover: half the old 14 px hit line
      let best = null, bestD = reach;
      const bg = cast() ? castBg : everyBg;
      (o.tap ? pathTies.concat(link) : link).forEach((l) => {
        if (!l.vis || (l.op ? l.op.to : bg.op.to) < (o.tap ? (l.chord ? RIPPLE.chord : 1) : 0.5)) return;   // a chord answers a tap too
        const [sx, sy, cx, cy, tx, ty] = geom(l);
        if (lx < Math.min(sx, tx, cx ?? sx) - reach || lx > Math.max(sx, tx, cx ?? sx) + reach || ly < Math.min(sy, ty, cy ?? sy) - reach || ly > Math.max(sy, ty, cy ?? sy) + reach) return;
        let d;
        if (cx === null) d = segDist(lx, ly, sx, sy, tx, ty);
        else {
          d = Infinity;
          let px = sx, py = sy;
          for (let i = 1; i <= 12; i++) {
            const t = i / 12, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
            const qx = a * sx + b * cx + c * tx, qy = a * sy + b * cy + c * ty;
            d = Math.min(d, segDist(lx, ly, px, py, qx, qy));
            px = qx; py = qy;
          }
        }
        if (d < bestD) { best = l; bestD = d; }
      });
      return best;
    }
    const hitCtx = document.createElement("canvas").getContext("2d");
    function terrAt(x, y) {
      if (!cast()) return null;
      const lx = T.invertX(x), ly = T.invertY(y);
      for (let i = terrOrder.length - 1; i >= 0; i--) {
        const t = terrOrder[i];
        if (t.path && t.op.to > 0.5 && hitCtx.isPointInPath(t.path, lx, ly, "evenodd")) return t;
      }
      return null;
    }
    // ---- Wade's thinking on the map (M.2). Under On Wade's mind, one diamond per set of drawn names
    // his open entries are about (P.mindMarks, at the chapter shown, among the names drawn now); the
    // one-entry lens keeps only the diamond holding its entry. A diamond isn't part of the layout:
    // it's placed afresh each time the map is drawn, from where its names are, and no name moves
    // for it. One name: on the sphere's rim, upper right, else the next of eight bearings clockwise
    // that covers no other sphere, name or diamond. Two or more: the middle of them, else slid
    // toward each name in turn (id order) until it's clear. The same rule for everyone.
    let marks = [], allMarks = [], marksKey = "", kbm = null;
    function remark() {
      const want = page && state.lens && state.lens.mind;
      allMarks = want ? P.mindMarks(state.h, new Set([...drawn].filter((id) => byId[id].h <= state.h))) : [];
      const keep = !want ? [] : state.lens.mind === "*" ? allMarks : allMarks.filter((m) => m.entries.some((x) => x.id === state.lens.mind));
      const old = new Map(marks.map((m) => [m.key, m]));
      marks = keep.map((m) => { const o = old.get(m.key); return { ...m, ns: m.names.map((id) => byId[id]), a: o ? o.a : 1, x: o ? o.x : null, y: o ? o.y : null }; });
      markList();
    }
    function placeMarks() {
      if (!marks.length) return;
      const u = S * T.k, R = MIND.size / 2 + MIND.rim / 2, [cw, ch] = stageSize();
      const spheres = grid(), labels = boxes();
      nodes.forEach((n) => {
        if (!drawn.has(n.id) || n.h > state.h) return;
        const cx = T.applyX(n.x), cy = T.applyY(n.y), cr = n.r * u * n.hs.now();
        if (cx < -60 || cx > cw + 60 || cy < -60 || cy > ch + 60) return;
        spheres.add({ cx, cy, cr, n }, [cx - cr, cy - cr, cx + cr, cy + cr]);
        const lab = n.lab;
        if (lab && lab.box && namesReady && named) labels.add([cx + lab.box[0], cy + lab.box[1], cx + lab.box[0] + lab.box[2], cy + lab.box[1] + lab.box[3]]);
      });
      if (namesReady && page && cast()) terrOrder.forEach((t) => { if (t.lab && t.op.to > 0.5) { const x = T.applyX(t.lab[0]), y = T.applyY(t.lab[1]); labels.add([x - t.tw / 2, y - TERR_PX, x + t.tw / 2, y + TERR_PX * 0.3]); } });
      avoidBoxes().forEach((b) => labels.add(b));
      const put = [];
      // clear of names (strict) and of other spheres and diamonds; own: the one name a diamond sits on
      const clear = (x, y, own, strict) => {
        const b = [x - R - MIND.gap, y - R - MIND.gap, x + R + MIND.gap, y + R + MIND.gap];
        if (strict && labels.hits(b)) return false;
        if (spheres.near(b, (sp) => sp.n !== own && Math.hypot(sp.cx - x, sp.cy - y) < sp.cr + R + MIND.gap)) return false;
        return !put.some((q) => Math.hypot(q[0] - x, q[1] - y) < 2 * R + MIND.gap);
      };
      // rings around a point, a step further out each time, from upper right, clockwise
      const around = function* (x0, y0, r0, n) {
        for (let k = 0; k < n; k++) {
          const out = r0 + k * MIND.step, m = Math.max(8, Math.round((2 * Math.PI * out) / (2 * R)));
          for (let i = 0; i < m; i++) { const t = -Math.PI / 4 + (i * 2 * Math.PI) / m; yield [x0 + Math.cos(t) * out, y0 + Math.sin(t) * out]; }
        }
      };
      for (const m of marks) {
        const pts = m.ns.map((d) => [T.applyX(d.x), T.applyY(d.y), d.r * u * d.hs.now()]);
        const own = pts.length === 1 ? m.ns[0] : null;
        const cands = [];
        if (own) {
          // on the rim (eight bearings), then further out, a ring at a time
          const [x0, y0, r0] = pts[0];
          for (let i = 0; i < 8; i++) { const t = -Math.PI / 4 + (i * Math.PI) / 4; cands.push([x0 + Math.cos(t) * (r0 + 1), y0 + Math.sin(t) * (r0 + 1)]); }
          cands.push(...around(x0, y0, r0 + R + MIND.gap + 1, 20));
        } else {
          // the middle, then slid toward each name in turn, then rings around the middle
          const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
          cands.push([mx, my]);
          pts.forEach(([tx, ty, tr]) => {
            const len = Math.hypot(tx - mx, ty - my), stop = len - tr - R;
            for (let d = MIND.step; d <= stop; d += MIND.step) cands.push([mx + ((tx - mx) * d) / len, my + ((ty - my) * d) / len]);
          });
          cands.push(...around(mx, my, MIND.step, 32));
        }
        // clear of everything (looking further out, rings beyond the first, before a diamond may touch
        // a name), else of spheres and diamonds, else of spheres alone, else the first spot
        const far = () => { const [x0, y0] = own ? pts[0] : cands[0], r1 = own ? pts[0][2] + R + MIND.gap + 1 + 20 * MIND.step : MIND.step * 33; for (const q of around(x0, y0, r1, 24)) if (clear(q[0], q[1], own, true)) return q; return null; };
        const at = cands.find(([x, y]) => clear(x, y, own, true)) || far() || cands.find(([x, y]) => clear(x, y, own, false))
          || cands.find(([x, y]) => !spheres.near([x - R, y - R, x + R, y + R], (sp) => sp.n !== own && Math.hypot(sp.cx - x, sp.cy - y) < sp.cr + R)) || cands[0];
        m.x = at[0]; m.y = at[1];
        put.push(at);
      }
    }
    // the dotted gold lines from a diamond among two or more names to each of them, under the ties
    function drawMarkLinks(c) {
      if (!marks.some((m) => m.ns.length > 1 && m.x !== null)) return;
      onScreenPx(c);
      const u = S * T.k;
      c.save();
      c.strokeStyle = MIND.gold;
      c.lineWidth = 1;
      c.setLineDash(MIND.dash);
      for (const m of marks) {
        if (m.ns.length < 2 || m.x === null || m.a <= 0) continue;
        c.globalAlpha = MIND.link * m.a;
        c.beginPath();
        m.ns.forEach((d) => {
          const x = T.applyX(d.x), y = T.applyY(d.y), r = d.r * u * d.hs.now(), len = Math.hypot(x - m.x, y - m.y);
          if (len <= r + 1) return;
          c.moveTo(m.x, m.y);
          c.lineTo(x - ((x - m.x) * r) / len, y - ((y - m.y) * r) / len);
        });
        c.stroke();
      }
      c.restore();
    }
    function drawMarks(c) {
      if (!marks.length) return;
      onScreenPx(c);
      const h = MIND.size / 2;
      c.save();
      c.lineJoin = "miter";
      for (const m of marks) {
        if (m.x === null || m.a <= 0) continue;
        c.globalAlpha = m.a;
        c.beginPath();
        c.moveTo(m.x, m.y - h); c.lineTo(m.x + h, m.y); c.lineTo(m.x, m.y + h); c.lineTo(m.x - h, m.y); c.closePath();
        c.lineWidth = MIND.rim * 2;
        c.strokeStyle = INK.halo;
        c.stroke();
        c.fillStyle = MIND.gold;
        c.fill();
        if (m === kbm) {   // the keyboard's place, as a name's button rings its sphere
          c.lineWidth = 1.2;
          c.strokeStyle = "#fff";
          c.beginPath();
          c.arc(m.x, m.y, h + 4, 0, Math.PI * 2);
          c.stroke();
        }
      }
      c.restore();
    }
    // the diamond under a point (screen px) that answers a tap: the nearest at full strength, within
    // 12 px of its centre for a finger, 7 px for a mouse
    function markAt(x, y, touch) {
      const reach = touch ? MIND.touch : MIND.mouse;
      let best = null, bestD = reach;
      marks.forEach((m) => { if (m.x === null || m.a < 0.99) return; const d = Math.hypot(m.x - x, m.y - y); if (d <= bestD) { best = m; bestD = d; } });
      return best;
    }
    // a tap's first answer: a sphere when it lands on the sphere itself, else whichever of the sphere
    // (by its finger's reach) and a diamond is nearer, so a diamond on a small sphere's rim answers
    function pickAt(x, y, touch) {
      const mk = opts.onMind ? markAt(x, y, touch) : null;
      if (page && !mk) {
        for (const n of nodes) {
          if (!n.lab || nLg(n) < .25 || !drawn.has(n.id) || n.h > state.h) continue;
          const [dx,dy,w,h] = n.lab.box;
          const ax = x - T.applyX(n.x) - dx, ay = y - T.applyY(n.y) - dy;
          if (ax >= 0 && ax <= w && ay >= 0 && ay <= h) return { n };
        }
      }
      const n = nodeAt(x, y, touch);
      if (!mk) return n ? { n } : null;
      if (!n) return { mk };
      const rs = n.r * S * T.k * ringScale(n), dd = Math.hypot(T.applyX(n.x) - x, T.applyY(n.y) - y);
      return dd <= rs || dd - rs <= Math.hypot(mk.x - x, mk.y - y) ? { n } : { mk };
    }
    const markOut = (m, id) => ({ names: m.names.slice(), entries: m.entries.map((x) => x.id), id: id || m.entries[0].id });
    // for keyboards and screen readers: under the lens, each entry with a diamond is a button after the names
    let mlist = null, mlistKey = "";
    function markList() {
      if (!list) return;
      const key = marks.map((m) => `${m.key}:${m.entries.map((x) => x.id)}`).join(";");
      if (key === mlistKey) return;
      mlistKey = key;
      if (!mlist) {
        mlist = document.createElement("div");
        mlist.setAttribute("role", "group");
        mlist.setAttribute("aria-label", "On Wade’s mind, on the map");
        list.after(mlist);
        mlist.className = "visually-hidden web-names";
      }
      mlist.replaceChildren();
      mlist.hidden = !marks.length;
      marks.flatMap((m) => m.entries.map((x) => [m, x])).sort((a, b) => (a[1].id < b[1].id ? -1 : 1)).forEach(([m, x]) => {
        const b = document.createElement("button");
        b.type = "button";
        const words = document.createElement("span");
        words.innerHTML = x.question || x.claim;   // stored as HTML; this list wants plain text
        b.textContent = `${x.id}: ${words.textContent}`;
        b.dataset.mind = x.id;
        b.addEventListener("click", () => { if (opts.onMind) opts.onMind(markOut(m, x.id)); });
        b.addEventListener("focus", () => { kbm = m; invalidate(); });
        b.addEventListener("blur", () => { if (kbm === m) { kbm = null; invalidate(); } });
        mlist.append(b);
      });
    }
    const hoverable = matchMedia("(hover: hover)").matches;
    let kb = null;   // the name whose button has the keyboard's focus
    let list = null;
    const buttons = new Map();
    if (opts.interactive) {
      let hoverN = null, hoverL = null, hoverM = null, touch = false;
      canvas.addEventListener("pointerdown", (ev) => { touch = ev.pointerType !== "mouse"; });
      if (hoverable) {
        canvas.addEventListener("pointermove", (ev) => {
          if (ev.pointerType !== "mouse" || ev.buttons) return;
          const pk = pickAt(ev.offsetX, ev.offsetY, false), n = pk && pk.n ? pk.n : null, mk = pk && pk.mk ? pk.mk : null;
          const l = n || mk ? null : lineAt(ev.offsetX, ev.offsetY);
          if (n !== hoverN) {
            if (hoverN) { if (!focus) focusOn(state.selected); hideTip(); }
            hoverN = n;
            if (n) {
              if (!focus) focusOn(n);
              const summary = P.summaryOf(n.e, state.h).replace(/<[^>]+>/g, "");
              showTip(ev, `<strong>${P.esc(n.e.name)}</strong>${summary ? `<br><span class="muted">${P.esc(summary)}</span>` : ""}`);
            }
          }
          if (mk !== hoverM) {
            hoverM = mk;
            if (mk) showTip(ev, `<strong>On Wade’s mind</strong><br><span class="muted">${mk.entries.map((x) => P.esc(x.id)).join(" · ")}</span>`);
            else if (!n && !l) hideTip();
          }
          if (l !== hoverL) {
            hoverL = l;
            // a chord says first what passed between the two in this chapter
            const x = l && l.chord ? chordsOf(focus).get(l.key) : null;
            const said = x ? `${P.esc(P.entName(x.from))} → ${P.esc(P.entName(x.to))}: ${P.esc(x.label)}<br>` : "";
            if (!l) { if (!n) hideTip(); }
            else if (cast()) {   // a pair's line lists every tie between them
              const ties = l.ties.filter((x) => x.on <= state.h);
              showTip(ev, `${said}${P.esc(byId[l.a].e.name)} · ${P.esc(byId[l.b].e.name)}<br>${ties.map(tieLine).join("<br>")}`);
            } else showTip(ev, `${said}${P.esc(l.source.e.name)} → ${P.esc(l.target.e.name)}<br>${tieLine(l)}`);
          }
          canvas.style.cursor = n || mk || (opts.onPair && lineAt(ev.offsetX, ev.offsetY, { tap: true })) || terrAt(ev.offsetX, ev.offsetY) ? "pointer" : "";
        });
        canvas.addEventListener("pointerleave", () => {
          if (hoverN && !focus) focusOn(state.selected);
          hoverN = null; hoverL = null; hoverM = null; hideTip();
        });
      }
      canvas.addEventListener("click", (ev) => {
        const pk = pickAt(ev.offsetX, ev.offsetY, touch);
        if (pk && pk.n) { api.select(pk.n.id); return; }
        // then a diamond of Wade's (On Wade's mind): the page opens its first entry
        if (pk && pk.mk) { opts.onMind(markOut(pk.mk)); return; }
        // then a line drawn at full strength: the page opens the pair it joins (a faded one doesn't answer)
        if (opts.onPair) {
          const l = lineAt(ev.offsetX, ev.offsetY, { tap: true, touch });
          if (l) { opts.onPair(l.source.id, l.target.id); return; }
        } else if (lineAt(ev.offsetX, ev.offsetY)) return;
        // a tap inside a territory, off any sphere, picks the group
        const t = terrAt(ev.offsetX, ev.offsetY);
        if (t) { api.select(t.g.id); return; }
        api.select(null);
      });
      // a button for each name drawn, A to Z, for keyboards and screen readers
      list = document.createElement("div");
      list.className = "visually-hidden web-names";
      list.setAttribute("role", "group");
      list.setAttribute("aria-label", "Names on the map, A to Z");
      const sortedNodes = nodes.slice().sort((a, b) => cmpStr(plain(a), plain(b)));
      const parts = new Array(sortedNodes.length);
      for (let i = 0; i < sortedNodes.length; i++) {
        const n = sortedNodes[i];
        parts[i] = `<button type="button" data-id="${n.id}" aria-pressed="false">${P.esc(n.e.name)}</button>`;
      }
      list.innerHTML = parts.join("");
      const ch = list.children;
      for (let i = 0; i < sortedNodes.length; i++) {
        const b = ch[i];
        b.pressed = false;
        buttons.set(sortedNodes[i].id, b);
      }
      list.addEventListener("click", (ev) => { const b = ev.target.closest("button[data-id]"); if (b) api.select(b.dataset.id); });
      list.addEventListener("focusin", (ev) => { const b = ev.target.closest("button[data-id]"); if (b && byId[b.dataset.id]) { kb = byId[b.dataset.id]; invalidate(); } });
      list.addEventListener("focusout", (ev) => { const b = ev.target.closest("button[data-id]"); if (b && kb === byId[b.dataset.id]) { kb = null; invalidate(); } });
      if (!canvas.getAttribute("role")) canvas.setAttribute("role", "img");
    }

    // ------------------------------------------------------------ Show and Rank by
    // Score at the chapter shown: how often the book has named them (the default), or their
    // stated ties in this view. Ranked by score, then who we met first, then name. The tiers
    // are fixed shares of everyone on the map, the same for all.
    let tierSet = null;
    // Rank by ties: stated, non-member ties met by the chapter shown, to someone in view. The Cast
    // draws one line per pair, so it counts the people and groups at their other ends, once
    // each; Everything draws a curve per tie, so it counts every tie.
    function tieScore(n) {
      const people = cast() ? new Set() : null;
      let s = 0;
      adj.get(n.id).forEach((l) => {
        if (faint(l) || l.member || l.on > state.h) return;
        const o = l.source === n ? l.target : l.source;
        if (!inView(o)) return;
        if (!people) s += 1;
        else if (ALWAYS.has(o.layer)) people.add(o.id);
      });
      return people ? people.size : s;
    }
    function rankAll() {
      const list = nodes.filter((n) => n.h <= state.h && inView(n));
      list.forEach((n) => { n.score = state.rankBy === "ties" ? tieScore(n) : P.mentionsAt(n.e, state.h); });
      list.sort((a, b) => b.score - a.score || a.h - b.h || cmpStr(a.e.name, b.e.name));
      nodes.forEach((n) => { n.srank = undefined; });
      list.forEach((n, i) => { n.srank = i; });
      if (state.tier === "all") { tierSet = null; return; }
      const N = list.length;
      const lead = Math.max(5, Math.ceil(N * 0.1));
      const top = state.tier === "leading" ? lead : lead + Math.ceil(N * 0.3);
      tierSet = new Set(list.slice(0, top).map((n) => n.id));
      list.forEach((n) => { if (P.isPov(n.id, state.h)) tierSet.add(n.id); });
    }

    // ------------------------------------------------------------ what's drawn
    // On the map: met by the chapter shown, in the view, in the tier on Show. Whoever is picked
    // and everyone tied to them are always drawn, whatever the tier.
    let lastCast = null, lastBtnH = null, lastBtnSel = null, buttonsInit = false;
    function refresh() {
      calls.refresh += 1;
      const sel = state.selected;
      const ring = sel ? new Set(ringOf(sel).map((m) => m.id)) : state.path ? state.path.ids : null;
      let drawnChanged = !buttonsInit;
      drawn = new Set();
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const isD = atRest(n) || (!!ring && ring.has(n.id) && n.h <= state.h);
        if (n.drawn !== isD) { n.drawn = isD; drawnChanged = true; }
        if (isD) drawn.add(n.id);
      }
      const isCast = cast();
      terrOf.clear();
      if (page && isCast) {
        for (let i = 0; i < terrs.length; i++) {
          const t = terrs[i];
          if (t.g.h <= state.h && t.g.drawn && terrMembers(t).length >= 2) terrOf.add(t.g.id);
        }
      }
      if (page) {
        if (isCast) {
          restyleCast();
          for (let i = 0; i < castPairs.length; i++) { const p = castPairs[i]; p.vis = !!p.tie && p.source.drawn && p.target.drawn; }
          if (lastCast !== true) for (let i = 0; i < links.length; i++) links[i].vis = false;
        } else {
          for (let i = 0; i < links.length; i++) { const l = links[i]; l.vis = shown(l) && l.source.drawn && l.target.drawn; }
          if (lastCast !== false) for (let i = 0; i < castPairs.length; i++) castPairs[i].vis = false;
        }
        lastCast = isCast;
      } else {
        for (let i = 0; i < links.length; i++) links[i].vis = shown(links[i]);
      }
      if (buttons.size) {
        if (!buttonsInit || drawnChanged || lastBtnH !== state.h) {
          buttonsInit = true;
          lastBtnH = state.h;
          buttons.forEach((b, id) => {   // touched only where they change, so the page isn't restyled for nothing
            const n = byId[id], hide = !n.drawn || n.h > state.h, on = sel === n;
            if (b.hidden !== hide) b.hidden = hide;
            if (b.pressed !== on) { b.pressed = on; b.setAttribute("aria-pressed", String(on)); }
          });
        } else if (lastBtnSel !== sel) {
          if (lastBtnSel) {
            const ob = buttons.get(lastBtnSel.id);
            if (ob && ob.pressed) { ob.pressed = false; ob.setAttribute("aria-pressed", "false"); }
          }
          if (sel) {
            const nb = buttons.get(sel.id);
            if (nb && !nb.pressed) { nb.pressed = true; nb.setAttribute("aria-pressed", "true"); }
          }
        }
        lastBtnSel = sel;
      }
      remark();
      render();
    }
    function apply(prevH, sweepMs) {
      curH = state.h;
      rankAll();
      nodes.forEach((n) => { n.lit = P.isPov(n.id, state.h); });
      if (state.selected && state.selected.h > state.h) { state.selected = null; if (state.pair && state.pair.ring) state.pair = null; if (opts.onSelect) opts.onSelect(null); if (focus) leaveFocus(); }
      refresh();
      if (prevH !== undefined) resize(prevH === state.h ? 0 : GROW_MS);
      if (prevH !== undefined && prevH < state.h && !P.reducedMotion) {
        const cw = stageSize()[0], t0 = performance.now();
        const delay = (n) => (sweepMs ? Math.max(0, Math.min(1, T.applyX(n.x) / cw)) * sweepMs * 0.9 : 0);
        nodes.forEach((n) => { if (n.h > prevH && n.h <= state.h) n.inf = t0 + delay(n); });
        link.forEach((l) => { if (l.on > prevH && l.on <= state.h) l.drawT = t0 + Math.max(delay(l.source), delay(l.target)) + 250; });
      }
      if (focus && opts.focusMode) enterFocus(focus, 400);   // the ring follows the chapter
      // a family tree follows Show, the kinds of tie and the layers (a new chapter: the page sets it again)
      if (tree && !focus && prevH === undefined && tree.sig !== treeSig(tree)) placeTree(GLIDE_MS, { auto: true });
      focusOn(state.selected);
    }
    // ------------------------------------------------------------ trace a path
    // Every tie at the chapter shown counts, hidden layers and member rows included. Stated ties
    // first; implied family ties only when nothing stated joins the two. Breadth-first, visiting
    // neighbours in alphabetical order, so path 1 is always the same one.
    const plainName = (id) => plain(byId[id]);
    const byName = (a, b) => cmpStr(plainName(a), plainName(b)) || (a < b ? -1 : 1);
    function tracePaths(a, b, max = 20) {
      const run = (withImplied) => {
        const adjT = new Map();
        const add = (x, y, l) => {
          if (!adjT.has(x)) adjT.set(x, new Map());
          const m = adjT.get(x);
          if (!m.has(y)) m.set(y, []);
          m.get(y).push(l);
        };
        links.forEach((l) => {
          if (l.on > state.h || (faint(l) && !withImplied)) return;
          add(l.source.id, l.target.id, l); add(l.target.id, l.source.id, l);
        });
        const nbrs = new Map([...adjT].map(([x, m]) => [x, [...m.keys()].sort(byName)]));
        const bfs = (s) => {
          const d = new Map([[s, 0]]), q = [s];
          for (let i = 0; i < q.length; i++) for (const v of nbrs.get(q[i]) || []) if (!d.has(v)) { d.set(v, d.get(q[i]) + 1); q.push(v); }
          return [d, q];
        };
        const [da, order] = bfs(a);
        if (!da.has(b)) return null;
        const [db] = bfs(b);
        const D = da.get(b);
        const onShortest = (v) => da.has(v) && db.has(v) && da.get(v) + db.get(v) === D;
        // how many shortest paths there are, counted layer by layer
        const cnt = new Map([[a, 1]]);
        order.forEach((u) => (nbrs.get(u) || []).forEach((v) => { if (da.get(v) === da.get(u) + 1) cnt.set(v, (cnt.get(v) || 0) + cnt.get(u)); }));
        // the first few, in alphabetical order step by step
        const paths = [];
        const walk = (u, acc) => {
          if (paths.length >= max) return;
          if (u === b) { paths.push(acc.slice()); return; }
          for (const v of nbrs.get(u) || []) if (da.get(v) === da.get(u) + 1 && onShortest(v)) { acc.push(v); walk(v, acc); acc.pop(); }
        };
        walk(a, [a]);
        // each step's tie: stated before implied, then the merge priority
        const tieOf = (x, y) => adjT.get(x).get(y).slice().sort((p, q) => (faint(p) - faint(q)) || PRIO_RANK[p.type] - PRIO_RANK[q.type])[0];
        return { count: cnt.get(b), implied: withImplied, paths: paths.map((ids) => ({ ids, ties: ids.slice(1).map((y, i) => tieOf(ids[i], y)) })) };
      };
      if (!byId[a] || !byId[b] || a === b) return null;
      return run(false) || (opts.implied ? run(true) : null);
    }
    // { curves: true } keeps each tie's own curve (an opened pair in Everything)
    function showPath(p, o = {}) {
      if (!page) return;
      state.pair = null;
      state.path = p ? { ids: new Set(p.ids), ties: p.ties, keys: new Set(p.ties.map((l) => l.key)) } : null;
      pathTies = p ? p.ties.map((l) => ({ ...l, idx: o.curves ? l.idx : 0, total: o.curves ? l.total : 1, drawT: undefined })) : [];
      pathTies.forEach((l) => { tieLooks(l); l.hot = true; l.vis = true; l.fl.jump(1); });
      refresh();
      focusOn(null);
    }
    // ------------------------------------------------------------ an opened pair (Between two names)
    // the other name of the open pair, when n is one of the two and their ring stays out behind it
    const pairOther = (n) => {
      const p = state.pair;
      return p && p.ring && (p.a === n.id || p.b === n.id) ? (p.a === n.id ? p.b : p.a) : null;
    };
    // what a pair shows as a path of one step: The Cast, its one line (the top tie on show, member
    // marks included, implied only when nothing stated is on show); Everything, every tie on show
    function pairTies(a, b) {
      const key = [a, b].sort().join("|");
      const on = links.filter((l) => l.key === key && shown(l));
      if (!cast()) return on;
      const top = on.slice().sort((x, y) => (faint(x) - faint(y)) || PRIO_RANK[x.type] - PRIO_RANK[y.type])[0];
      return top ? [top] : [];
    }
    // off the stage: outside the room the page leaves the map (beside or above the card)
    const offStage = (n) => {
      const fb = box(), x = T.applyX(n.x), y = T.applyY(n.y);
      return x < fb.x || x > fb.x + fb.w || y < fb.y || y > fb.y + fb.h;
    };
    // the labels of a traced path's ties, at the middle of each step; a pair's several ties
    // (Everything) stack there, one row each
    function pathLabels() {
      const n = new Map(), j = new Map();
      pathTies.forEach((l) => n.set(l.key, (n.get(l.key) || 0) + 1));
      return pathTies.map((l) => {
        const i = j.get(l.key) || 0;
        j.set(l.key, i + 1);
        return [l, T.applyX((l.source.x + l.target.x) / 2), T.applyY((l.source.y + l.target.y) / 2) + (i - (n.get(l.key) - 1) / 2) * SUB_PX * 1.3];
      });
    }

    // a new view or spacing: everyone glides to their place on the map it uses
    function reshape(o = {}) {
      const name = layoutName();
      if (name !== current) {
        setBase(name);
        if (focus) enterFocus(focus, GLIDE_MS);
        else if (tree) placeTree(GLIDE_MS);   // a family tree is laid out again where its family now sits
        else moveTo(new Map(), GLIDE_MS);
      } else if (tree && !focus && o.refit) placeTree(GLIDE_MS);   // a new view: new sphere sizes
      // the camera follows only if the reader hasn't moved it and nobody is picked
      if (o.refit && !focus && !tree && zoom && !userMoved && !fitLit(GLIDE_MS)) setT(startTransform(), GLIDE_MS);
    }

    // ------------------------------------------------------------ drawing
    // Each frame draws the territories and lines (layer A), the glows that pulse (halos, the
    // picked name's turning ring, the light running along their ties), then the spheres and
    // names (layer B). When only the glows move, A and B are kept as pictures and reused.
    let raf = 0, dirty = false, layersStale = true, pulsing = false, onScreen = true;
    let layerA = null, layerB = null;
    function invalidate() { dirty = true; schedule(); }
    function schedule() { if (!raf) raf = requestAnimationFrame(frame); }
    function frame() {
      raf = 0;
      clock = performance.now();
      busy = false;
      if (needTrace && !traceAfter) doTrace();
      if (needPlace) { placeNames(); ringFirst = false; }
      if (dirty) {
        dirty = false;
        layersStale = true;
        clear(ctx);
        drawA(ctx);
        drawGlows(ctx);
        drawB(ctx);
      } else if (pulsing && onScreen) {
        if (layersStale) {
          layerA = layerA || document.createElement("canvas");
          layerB = layerB || document.createElement("canvas");
          [layerA, layerB].forEach((c) => { c.width = canvas.width; c.height = canvas.height; });
          const a = layerA.getContext("2d"), b = layerB.getContext("2d");
          drawA(a); drawB(b);
          layersStale = false;
        }
        clear(ctx);
        ctx.drawImage(layerA, 0, 0);
        drawGlows(ctx);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(layerB, 0, 0);
      }
      if (placeMore) { placeMore = false; needPlace = true; dirty = true; }   // the rest of the names
      if (traceAfter) { traceAfter = false; if (needTrace) dirty = true; }    // and the outlines
      if (busy) dirty = true;
      if (busy || dirty || (pulsing && onScreen)) schedule();
    }
    function clear(c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); }
    const inLayout = (c) => c.setTransform(dpr * T.k, 0, 0, dpr * T.k, dpr * T.x, dpr * T.y);
    const onScreenPx = (c) => c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const basisOf = (l) => (l.wd ? "said" : l.basis);   // a Cast line the word lens lights is drawn as said
    const dashOf = (l) => { const d = (P.BASES[basisOf(l)] || {}).dash; return d ? d.split(" ").map(Number) : []; };
    // a tie's own fade-in, when it first goes on the map
    function drawIn(l) {
      if (l.drawT === undefined) return 1;
      const t = (clock - l.drawT) / 1000;
      if (t >= 1) { l.drawT = undefined; return 1; }
      busy = true;
      return t <= 0 ? 0 : EASE_OUT(t);
    }
    function trace2(c, l, G) {
      const [sx, sy, cx, cy, tx, ty] = G;
      c.moveTo(sx, sy);
      if (cx === null) c.lineTo(tx, ty); else c.quadraticCurveTo(cx, cy, tx, ty);
    }
    // end markers, added to the batch's paths: chevrons and bars stroked, dots filled
    function addMarker(strokes, dots, l, G) {
      const [sx, sy, cx, cy, tx, ty] = G;
      const ang = cx === null ? Math.atan2(ty - sy, tx - sx) : Math.atan2(ty - cy, tx - cx);
      const m = (markerSize * width(l) * S) / 12, co = Math.cos(ang) * m, si = Math.sin(ang) * m;
      const at = (x, y) => [tx + x * co - y * si, ty + x * si + y * co];
      if (l.type === "support") { const [x, y] = at(0, 0); dots.moveTo(x + 3 * m, y); dots.arc(x, y, 3 * m, 0, Math.PI * 2); return; }
      const pts = l.type === "command" ? [at(-4, -4), at(3, 0), at(-4, 4)] : [at(0, -5), at(0, 5)];
      strokes.moveTo(...pts[0]);
      pts.slice(1).forEach((q) => strokes.lineTo(...q));
    }
    // lines, batched by look: colour, dash, strength and glow; those wholly off screen are skipped
    function drawLines(c, list) {
      const batches = new Map();
      const [cw, ch] = stageSize(), mg = 40 / T.k;
      const vx0 = T.invertX(0) - mg, vx1 = T.invertX(cw) + mg, vy0 = T.invertY(0) - mg, vy1 = T.invertY(ch) + mg;
      const isCast = cast();
      const bg = list === castPairs ? castBg : list === links ? everyBg : null;
      const bgNow = bg ? bg.op.now() : 1;
      for (let i = 0; i < list.length; i++) {
        const l = list[i];
        if (!l.vis) continue;
        if (!l.chord) {
          const s = l.source, t = l.target;
          const pad = ((l.maxOff || 55) + (s.r > t.r ? s.r : t.r) + 8) * S + 4;
          const sx = s.x, tx = t.x, sy = s.y, ty = t.y;
          if ((sx > tx ? sx : tx) + pad < vx0 || (sx < tx ? sx : tx) - pad > vx1 || (sy > ty ? sy : ty) + pad < vy0 || (sy < ty ? sy : ty) - pad > vy1) continue;
        }
        const G = geom(l), xa = G[2] === null ? G[0] : G[2], ya = G[3] === null ? G[1] : G[3];
        if (Math.max(G[0], G[4], xa) < vx0 || Math.min(G[0], G[4], xa) > vx1 || Math.max(G[1], G[5], ya) < vy0 || Math.min(G[1], G[5], ya) > vy1) continue;
        const dim = preview && l.source.id !== preview && l.target.id !== preview;
        const a = Math.round((l.op ? l.op.now() : bgNow) * drawIn(l) * (dim ? 10 : 50)) / 50;
        if (a <= 0) continue;
        const bow = l.chord && isCast ? 1 : 0;   // a Cast chord: no end marker
        const key = `${l.type}|${basisOf(l)}|${a}|${l.hot ? 1 : 0}|${bow}`;
        let b = batches.get(key);
        if (!b) batches.set(key, b = { l, a, items: [], geoms: [] });
        b.items.push(l);
        b.geoms.push(G);
      }
      for (const b of batches.values()) {
        const l = b.l, hex = page ? STROKE[l.type] : P.TYPES[l.type].hex;
        const strength = !page ? 1 : l.hot ? .94 : state.path || state.lens ? .86 : Math.min(.77, .24 + T.k * .29);
        c.save();
        c.strokeStyle = c.fillStyle = hex;
        if (l.hot && (!page || pinned.size < 12)) { c.shadowColor = hex; c.shadowBlur = 4 * T.k * dpr; }
        c.globalAlpha = strength * b.a * (faint(l) ? 0.5 : 1);
        c.lineWidth = width(l) * S * (!page ? 1 : l.hot ? .92 : .65);
        c.lineCap = "round";
        c.setLineDash(dashOf(l));
        c.beginPath();
        b.items.forEach((x, i) => trace2(c, x, b.geoms[i]));
        c.stroke();
        if (marked(l) && !(l.chord && cast())) {
          const m = (markerSize * width(l) * S) / 12;
          const strokes = new Path2D(), dots = new Path2D();
          b.items.forEach((x, i) => addMarker(strokes, dots, x, b.geoms[i]));
          c.globalAlpha = b.a * strength;
          c.setLineDash([]);
          c.lineCap = "butt";
          if (l.type === "support") c.fill(dots);
          else { c.lineWidth = (l.type === "command" ? 2 : 2.5) * m; c.stroke(strokes); }
        }
        c.restore();
      }
    }
    // the light that runs along the picked name's ties (and a traced path's)
    function drawFlows(c) {
      if (!activeFlows.size && !pathTies.length) return;
      const off = P.reducedMotion ? 0 : -40 * ((clock / 1400) % 1);
      inLayout(c);
      c.save();
      c.strokeStyle = "#fff";
      c.lineCap = "round";
      c.setLineDash([1, 22]);
      c.lineDashOffset = off;
      const bg = cast() ? castBg : everyBg, bgNow = bg.op.now();
      const drawOne = (l, fromActive) => {
        if (fromActive && (!l.fl || (l.fl.to === 0 && !l.fl.ms))) { activeFlows.delete(l); return; }
        if (!l.vis) return;
        if (preview && l.source.id !== preview && l.target.id !== preview) return;
        const a = (l.fl ? l.fl.now() : 0) * (l.op ? l.op.now() : bgNow);
        if (a <= 0.01) return;
        if (!P.reducedMotion) pulsing = true;
        c.globalAlpha = a * (page ? .3 : .55);
        c.lineWidth = flowWidth(l) * S;
        c.beginPath();
        trace2(c, l, geom(l));
        c.stroke();
      };
      activeFlows.forEach((l) => drawOne(l, true));
      for (let i = 0; i < pathTies.length; i++) drawOne(pathTies[i], false);
      c.restore();
    }
    function drawA(c) {
      inLayout(c);
      // territories, the largest first
      if (page && cast()) {
        for (const t of terrOrder) {
          const a = t.op.now();
          if (!t.path || a <= 0) continue;
          c.globalAlpha = focus ? a * .15 : a;
          c.fillStyle = "rgba(217, 183, 126, 0.035)";
          c.fill(t.path, "evenodd");
          c.setLineDash([3 / T.k, 4 / T.k]);
          c.lineWidth = 1.1 / T.k;
          c.strokeStyle = "rgba(217, 183, 126, 0.32)";
          c.stroke(t.path);
        }
        c.setLineDash([]);
        c.globalAlpha = 1;
        if (namesReady) {
          onScreenPx(c);
          c.lineJoin = "round";
          c.strokeStyle = INK.halo;
          c.fillStyle = INK.terr;
          c.lineWidth = 3;
          for (const t of terrOrder) {
            const a = t.op.now();
            if (!t.lab || a <= 0) continue;
            c.globalAlpha = a;
            const caps = t.caps;
            let x = T.applyX(t.lab[0]) - t.tw / 2;
            const y = T.applyY(t.lab[1]);
            for (const pass of ["stroke", "fill"]) {
              let cx = x;
              caps.forEach((ch) => { c.font = font(ch.px, 700); if (pass === "stroke") c.strokeText(ch.ch, cx, y); else c.fillText(ch.ch, cx, y); cx += ch.w; });
            }
          }
          c.globalAlpha = 1;
          inLayout(c);
        }
      }
      if (marks.length) { placeMarks(); drawMarkLinks(c); inLayout(c); }
      drawLines(c, link);
      if (pathTies.length) drawLines(c, pathTies);
      if (treeLaid()) drawTree(c);
    }
    // halos that breathe on the viewpoints, and the picked name's ring (or a lens's gold ring)
    function drawGlows(c) {
      pulsing = false;
      onScreenPx(c);
      const u = S * T.k, sec = clock / 1000, tk = T.k, tx = T.x, ty = T.y;
      const [cw, ch] = stageSize();
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const alpha = nAlpha(n);
        if (!n.drawn || n.h > state.h || alpha <= 0) continue;
        if (!n.lit && n !== state.selected && !n.belongs) continue;
        const sx = n.x * tk + tx, sy = n.y * tk + ty, far = n.r * 2.6 * BOOST_MAX * u;
        if (sx < -far || sx > cw + far || sy < -far || sy > ch + far) continue;
        if (n.lit && !n.half) {
          let o = 1, sc = 1;
          if (!P.reducedMotion) {
            pulsing = true;
            const p = ((sec + ((n.i * 0.37) % 4.6)) % 4.6) / 4.6;
            const e = EASE_IN_OUT(p < 0.5 ? p * 2 : 2 - p * 2);
            o = 0.35 + 0.4 * e; sc = 0.85 + 0.27 * e;
          }
          const R = n.r * (page ? 3.9 : 2.6) * u * sc * ringScale(n);
          c.globalAlpha = alpha * o;
          c.drawImage(HALO, sx - R, sy - R, R * 2, R * 2);
        }
        const sel = n === state.selected;
        if (sel || n.belongs) {
          c.save();
          c.globalAlpha = alpha * (sel ? 1 : 0.9);
          c.strokeStyle = sel ? "#fff" : INK.terr;
          c.lineWidth = (sel ? 1.2 : 1) * u;
          c.setLineDash(sel ? [3 * u, 4 * u] : []);
          const turn = sel && !P.reducedMotion ? (sec / 12) * Math.PI * 2 : 0;
          if (sel && !P.reducedMotion) pulsing = true;
          c.beginPath();
          c.arc(sx, sy, (n.r + 6) * u, turn, turn + Math.PI * 2);
          c.stroke();
          c.restore();
        }
      }
      c.globalAlpha = 1;
      drawFlows(c);
    }
    function drawB(c) {
      onScreenPx(c);
      const u = S * T.k, uq = Math.max(0.1, Math.round(u * 10) / 10), [cw, ch] = stageSize();
      const tk = T.k, tx = T.x, ty = T.y, canQuiet = page && !focus && !state.path && !state.lens && !treeLaid();
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const alpha = nAlpha(n);
        if (!n.drawn || n.h > state.h || alpha <= 0) continue;
        const sx = n.x * tk + tx, sy = n.y * tk + ty;
        const far = (n.r + 16) * u * 1.5;
        if (sx < -far || sx > cw + far || sy < -far || sy > ch + far) continue;
        let sc = n.hs.now(), flash = 0;
        if (n.inf !== undefined) {   // infusing: grows past its size in a flash of light, then settles
          const t = (clock - n.inf) / 1300;
          if (t >= 1) n.inf = undefined;
          else {
            busy = true;
            if (t <= 0) continue;
            if (t < 0.4) { const e = EASE_SPRING(t / 0.4); sc *= 1.45 * e; flash = e; }
            else { const e = EASE_SPRING((t - 0.4) / 0.6); sc *= 1.45 - 0.45 * e; flash = 1 - e; }
          }
        }
        const quiet = canQuiet && !n.lit && !n.lab && n !== kb;
        const rs = n.r * u * sc * (quiet ? .74 : 1);
        if (rs <= 0.05) continue;
        c.globalAlpha = alpha * (quiet ? .67 : 1);
        if (preview === n.id) {
          c.save();
          c.globalAlpha = 1;
          c.strokeStyle = "#ffde98";
          c.lineWidth = 2;
          c.beginPath();
          c.arc(sx, sy, rs + 6, 0, 2 * Math.PI);
          c.stroke();
          c.restore();
        }
        if (flash > 0) {
          const R = rs + 16 * u;
          c.globalAlpha = alpha * flash;
          c.drawImage(FLASH, sx - R, sy - R, R * 2, R * 2);
          c.globalAlpha = alpha;
        }
        const sel = n === state.selected || n === kb || n.id === preview;
        const rb = Math.max(1, Math.round(rs));
        const sp = sprite(`${n.lit ? "lit" : "dull"}${sel ? "-sel" : ""}`, n.square, rb, uq);
        const f = rs / rb, half = sp.half * f;
        c.drawImage(sp.c, sx - half, sy - half, half * 2, half * 2);
      }
      c.globalAlpha = 1;
      drawMarks(c);
      if (named && namesReady) drawNames(c);
    }
    function drawNames(c) {
      const [cw, ch] = stageSize(), tk = T.k, tx = T.x, ty = T.y;
      c.lineJoin = "round";
      c.strokeStyle = INK.halo;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!n.drawn || n.h > state.h) continue;
        // Never fade a previous ring's lettering across a new set of spheres.
        const lab = n.lab || (focus || n.shownLab?.leader ? null : n.shownLab);
        if (!lab) continue;
        const a = guideCamera ? 1 : n.la.now() * nLg(n);
        if (a <= 0.004) continue;
        const x = n.x * tk + tx + lab.dx, y = n.y * tk + ty + lab.dy;
        if (x < -300 || x > cw + 300 || y < -30 || y > ch + 30) continue;
        c.globalAlpha = a;
        if (lab.leader) {
          const [x1, y1, x2, y2] = leaderPoints(n, lab);
          c.save();
          c.beginPath();
          c.moveTo(x1, y1); c.lineTo(x2, y2);
          c.lineCap = "round";
          c.strokeStyle = "#061320"; c.lineWidth = 3.2; c.stroke();
          c.strokeStyle = "#f4d9a3"; c.lineWidth = 1.35; c.stroke();
          c.restore();
        }
        c.textAlign = lab.a === "start" ? "left" : lab.a === "end" ? "right" : "center";
        const featured = page && !treeLaid() && (focus ? n === focus : n.lit);
        c.font = featured ? displayFont : font(LABEL_PX);
        c.lineWidth = page ? 5 : 4;
        c.strokeStyle = page ? "#061320f5" : INK.halo;
        c.fillStyle = page ? (featured ? "#fff0cd" : n.lit || pinned.has(n.id) ? "#f6f1df" : "#d1deed") : major(n) ? INK.name : INK.minor;
        c.strokeText(plain(n), x, y);
        c.fillText(plain(n), x, y);
        if (lab.st) {
          c.font = font(CAPTION_PX, 700);
          c.fillStyle = lab.st.color;
          lab.st.lines.forEach((line, i) => {
            c.strokeText(line, x, y + (i + 1) * LEADING);
            c.fillText(line, x, y + (i + 1) * LEADING);
          });
        }
      }
      // a traced path's tie labels, at the middle of each step
      c.globalAlpha = 1;
      c.textAlign = "center";
      c.font = font(SUB_PX, 700);
      c.lineWidth = 3.5;
      pathLabels().forEach(([l, x, y0]) => {
        const y = y0 + SUB_PX * 0.36;
        c.fillStyle = TINT[l.type];
        c.strokeText(l.label, x, y);
        c.fillText(l.label, x, y);
      });
      c.textAlign = "left";
    }
    // the teaser rests while it's scrolled out of sight
    if (window.IntersectionObserver) new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; if (onScreen) schedule(); }).observe(canvas);

    const api = {
      nodes, links,
      adjOf: (id) => adj.get(id),
      setHorizon(h, o = {}) {
        const prev = state.h;
        state.h = h;
        apply(prev, o.sweepMs);
        if (page && h >= 0 && h !== prev && !userMoved && !focus && !tree && !state.path && !state.lens) {
          setT(startTransform(), o.jump ? GLIDE_MS : 0);
        }
      },
      setTypes(types) { state.types = new Set(types); apply(); },
      setStyles(styles) { state.styles = new Set(styles); apply(); },
      setView(v) {
        if (!page || v === state.view) return;
        state.view = v;
        link = cast() ? castPairs : links;
        if (state.selected && !inView(state.selected)) api.select(null);
        apply();
        resize(GROW_MS);
        reshape({ refit: true });
      },
      setLayers(set) { state.layers = new Set([...set].filter((x) => !ALWAYS.has(x))); apply(); if (focus) enterFocus(focus, 400); },
      setShow(tier) { state.tier = tier; apply(); },
      setRankBy(by) { state.rankBy = by; apply(); },
      setSpacing(sp) { state.spacing[state.view] = sp; reshape({ refit: true }); },
      spacing: () => state.spacing[state.view],
      // A lens: { kind, ids, ring, pairs, with, word, since } or null; word ("*" or a speaker) also lights
      // the ends of the said ties on that word (wordTie); since (a unit's h) the ends of the ties
      // and member marks first shown after it (sinceTie). It changes opacity only. Turning one on fits its lit
      // names; { auto: true } (a new chapter under the same lens) re-fits only if the reader
      // hasn't panned or zoomed since the last fit.
      setLens(l, o = {}) {
        const cleared = state.lens && !l;
        state.lens = l ? { kind: l.kind, ids: new Set(l.ids), ring: l.ring ? new Set(l.ring) : null,
          pairs: l.pairs ? new Set(l.pairs) : null, with: l.with || null, word: l.word || null, since: l.since ?? null, mind: l.mind || null } : null;
        remark();
        // The chapter lens substitutes interactions when labels are placed.
        focusOn(state.selected);
        if (state.lens && !focus && !state.path && !treeLaid() && (!o.auto || !userMoved)) fitLit(LENS_MS);
        if (cleared && !focus && !state.path && !treeLaid() && !userMoved) setT(startTransform(), LENS_MS);
      },
      // Family trees (F.2): { ids, rows } (a family's members, Kin & crews' has, and the family
      // rows among them, as in links), or null to let the tree go. The members glide into the
      // tree and the camera to it; null glides everyone home, and the camera back to the lens's
      // lit names (or where it was, with no lens). { auto: true }: the same family at a new
      // chapter, so the camera follows only if the reader hasn't moved it.
      setTree(t, o = {}) {
        if (!page) return;
        if (!t) {
          if (!tree) return;
          const was = !!tree.a;
          tree = null;
          treeOp.set(0, 150);
          if (!focus) clearRingDirty();
          if (!focus) {
            moveTo(new Map(), TREE.ms);
            // (a traced path frames itself)
            if (zoom && was && !state.path) { if (state.lens) fitLit(TREE.ms); else if (treeBefore) setT(treeBefore, TREE.ms); }
          }
          treeBefore = null;
          focusOn(state.selected);
          return;
        }
        const next = { ids: [...new Set(t.ids)].sort(), rows: t.rows.slice() };
        const same = !!tree && tree.ids.join() === next.ids.join();
        if (same && tree.sig === treeSig(next)) return;
        if (!tree) treeBefore = T;
        tree = next;
        placeTree(TREE.ms, { auto: same && !!o.auto });
      },
      // the family tree out now: its members placed and the zoom it's shown at; null when none
      tree: () => (tree && tree.a ? { ids: [...tree.at], k: tree.a.k, laid: !focus } : null),
      // New since's card: what's on the map in this view that's new after unit `from`: the names
      // first met after it, among those drawn; its ties (Everything: each tie, member marks apart;
      // The Cast: each pair's line drawn, new when any tie of the pair is), in file order
      newSince(from) {
        const names = nodes.filter((n) => drawn.has(n.id) && n.h > from && n.h <= state.h).map((n) => n.id);
        const ties = cast() ? castPairs.filter((p) => p.vis && p.ties.some((l) => newTie(l, from))).map((p) => p.ties.filter((l) => newTie(l, from))[0])
          : links.filter((l) => !l.member && newTie(l, from));
        return { names, ties: ties.map((l) => ({ from: l.from, to: l.to, type: l.type, label: l.label, basis: l.basis, said_by: l.said_by, cite: l.cite, h: l.on, member: !!l.member })) };
      },
      // Wade's thinking on the map: the set of drawn names holding entry id, with its entries in id
      // order (the card's stepper), or null when it has no name drawn
      markOf(id) {
        const m = P.mindMarks(state.h, new Set([...drawn].filter((d) => byId[d].h <= state.h))).find((k) => k.entries.some((x) => x.id === id));
        return m ? markOut(m, id) : null;
      },
      // how many names the lens (or path) lights, of those drawn
      litCount: () => { const s = lightSet(); return s ? s.size : null; },
      trace: (a, b) => tracePaths(a, b),
      // show one path from trace(), or null to let it go; the camera fits it
      showPath(p) {
        if (p && state.selected) api.select(null);
        showPath(p);
        if (p) fitLit(LENS_MS);
      },
      // open the pair a and b, or showPair(null) to let it go (the page draws its card first, so
      // the camera knows the room). With someone picked who is one of the two, their ring stays
      // out: their spoke to the other and the other name keep full strength, the rest of the ring
      // fades in place. Otherwise the pick goes, and the pair shows as a traced path of one step:
      // both names lit, everyone else faded, nobody moved; the camera glides only if either
      // name is off the stage.
      showPair(a, b) {
        if (!page) return;
        if (!a || !b) {
          const p = state.pair;
          if (!p) return;
          if (p.ring) { state.pair = null; focusOn(state.selected); } else showPath(null);
          return;
        }
        if (!byId[a] || !byId[b]) return;
        const sel = state.selected;
        if (sel && sel.id !== a && sel.id !== b) api.select(null);
        if (state.selected) { state.pair = { a, b, ring: true }; focusOn(state.selected); return; }
        showPath({ ids: [a, b], ties: pairTies(a, b) }, { curves: !cast() });
        state.pair = { a, b, ring: false };
        if (zoom && [a, b].some((id) => offStage(byId[id]))) fitLit(LENS_MS);
      },
      pair: () => (state.pair ? { ...state.pair } : null),
      // one more step (Ripples' second ring): the reader's choice lasts for the visit
      setStep(on) { state.step = !!on; if (focus && cast()) { enterFocus(focus, 450); focusOn(state.selected); } },
      step: () => stepOn(),
      // how many names one more step would add around id, in The Cast
      stepCount(id) {
        const n = byId[id];
        if (!n || !cast()) return 0;
        const r1 = ringOf(n).filter((m) => m !== n);
        return secondRing(n, new Set(r1.map((m) => m.id))).size;
      },
      view: () => state.view,
      hasRing: id => !!byId[id] && ringOf(byId[id]).some(n => n.id !== id),
      guide: () => ringOrder.map(({ id, angle }) => ({ id, angle, tie: meets(focus)?.get(id) || subs.get(id) })),
      // The phone guide borrows the camera, leaving the layout, bearing
      // angles and the reader's previous pan and zoom intact.
      frameGuide(room) {
        if (!room) {
          const restore = guideCamera;
          guideCamera = null;
          if (restore) setT(restore);
          return;
        }
        if (!focus || !ringExtent) return;
        guideCamera = T;
        const [rx, ry] = ringExtent, [cw] = stageSize();
        const margin = 27;   // clear the highlight and the sheet on both sides
        const k = Math.max(.05, Math.min(1, (cw/2 - margin) / rx, (room.h/2 - margin) / ry));
        setT(d3.zoomIdentity.translate(cw/2 - focus.bx*k, room.y + room.h/2 - focus.by*k).scale(k));
      },
      preview(id) {
        if (id === preview) return;
        preview = subs.has(id) ? id : null;
        if (guideCamera) layoutLabels();
        else invalidate();
      },
      ring: () => ({ first: ringOrder.length, ripples: !!focus && cast(), second: focus && cast() ? ring2Count : 0, on: stepOn(), rest: focus && cast() && stepOn() ? ring2Rest.slice() : [] }),
      select(id) {
        const n = id ? byId[id] : null;
        if (n && state.path) showPath(null);
        if (state.pair) { if (state.pair.ring) state.pair = null; else showPath(null); }   // a pick, or letting go, closes a pair
        state.selected = n && n.h <= state.h ? n : null;
        // a ring that opens or closes refreshes the map itself, once
        if (!(opts.focusMode && zoom && (state.selected || focus))) refresh();
        if (opts.onSelect) opts.onSelect(state.selected);   // first, so the focus can see the card's room
        if (opts.focusMode && zoom) { if (state.selected) enterFocus(state.selected); else leaveFocus(); }
        focusOn(state.selected);
      },
      // give the keyboard's focus to a name's button (it stands in for the sphere)
      focusName(id) { const b = buttons.get(id); if (b && !b.hidden) b.focus({ preventScroll: true }); },
      focused: () => focus,
      // the chords drawn under the picked name (Ties among a ring): each pair's interaction, in file order
      chords: (id) => { const n = id ? byId[id] : state.selected, c = n ? new Set(chordsOf(n).values()) : null; return c ? P.interactionsAt(state.h).filter((x) => c.has(x)) : []; },
      neighbours: (id) => (byId[id] ? [...neighbours(byId[id])].filter((x) => x !== id) : []),
      // the home teaser's chips: stated ties of a kind in the whole web
      count: (type) => links.filter((l) => !faint(l) && l.type === type && l.on <= state.h).length,
      // The key's counts (Room on a phone, R.3): the lines of each kind, and of each way of
      // knowing, on the map now, between names on the map; memberships aren't counted, as in the
      // readout. The Cast counts a pair once, under the tie its one line stands for; Everything
      // counts every tie. Each is counted as if every kind and every way of knowing were on, so
      // switching one off changes no count: it says what switching it back on would draw. With
      // everything on, the kinds add up to the readout's ties.
      keyCounts: () => {
        const types = {}, styles = {};
        Object.keys(P.TYPES).forEach((k) => { types[k] = 0; });
        Object.keys(P.STYLES).forEach((k) => { styles[k] = 0; });
        const both = (l) => drawn.has(l.source.id) && drawn.has(l.target.id);
        const met = (l) => l.on <= state.h;
        if (cast()) {
          castPairs.forEach((p) => {
            const t = both(p) && lineTie(p, met);
            if (!t) return;
            if (!faint(t)) types[t.type] += 1;
            styles[styleOf(t)] += 1;
          });
        } else {
          links.forEach((l) => {
            if (l.member || !both(l) || !met(l)) return;
            if (!faint(l)) types[l.type] += 1;
            styles[styleOf(l)] += 1;
          });
        }
        return { types, styles };
      },
      // what's drawn in the current view: names, and stated ties that aren't memberships (in
      // The Cast, the lines that stand for them, one per pair)
      visibleCounts: () => {
        if (!page) return { nodes: nodes.filter((n) => n.h <= state.h).length, links: links.filter((l) => !faint(l) && shown(l)).length };
        const both = (l) => drawn.has(l.source.id) && drawn.has(l.target.id);
        return {
          nodes: nodes.filter((n) => drawn.has(n.id) && n.h <= state.h).length,
          links: cast() ? castPairs.filter((p) => { if (!both(p)) return false; const t = lineTie(p, shown); return !!t && !faint(t); }).length
            : links.filter((l) => !faint(l) && !l.member && shown(l) && both(l)).length,
        };
      },
      // how many names each layer would add to The Cast at the chapter shown
      layerCounts: () => {
        const c = {};
        nodes.forEach((n) => { if (n.h <= state.h && !ALWAYS.has(n.layer)) c[n.layer] = (c[n.layer] || 0) + 1; });
        return c;
      },
      inView: (id) => !!byId[id] && inView(byId[id]),
      fit() { userMoved = false; setT(fitTransform(), 500); },
      zoomBy(f) { if (zoom) { userMoved = true; sel$.transition("cam").duration(P.reducedMotion ? 0 : 300).call(zoom.scaleBy, f); } },
      reframe() { if (focus) enterFocus(focus, 450); },
      has: (id) => !!byId[id],
      // on the map at rest at the chapter shown (in the view, in Show's tier), whoever is picked
      atRest: (id) => !!byId[id] && atRest(byId[id]),
      // for the checks in playbooks/unfolding.md: who is drawn where, and each territory's region
      // (a Path2D in layout units, filled even-odd) with the names marked as its members
      debug: () => {
        const bg = cast() ? castBg : everyBg;
        return {
        T, S, calls: { ...calls }, ahead: !!ahead && Object.keys(layouts).every((k) => ahead[k] && nodes.every((n) => ahead[k][n.id])),
        nodes: nodes.filter((n) => drawn.has(n.id) && n.h <= state.h).map((n) => ({ id: n.id, x: n.x, y: n.y, bx: n.bx, by: n.by, r: n.r, label: !!n.lab,
          alpha: nAlpha(n), name: nLg(n), sub: (meets(focus) || subs).get(n.id)?.label ?? null,
          caption: n.lab?.st?.lines.join(" ") ?? null, score: n.score,
          // on screen: the sphere's centre and radius, and the name's box [x, y, w, h] when it has one
          sx: T.applyX(n.x), sy: T.applyY(n.y), sr: n.r * S * T.k * ringScale(n),
          leader: n.lab?.leader ? leaderPoints(n, n.lab) : null, square: n.square,
          box: n.lab && n.lab.box ? [T.applyX(n.x) + n.lab.box[0], T.applyY(n.y) + n.lab.box[1], n.lab.box[2], n.lab.box[3]] : null })),
        // each line of the view shown, with the opacity it's heading for
        lines: link.filter((l) => l.on <= state.h).map((l) => ({ key: l.key, op: l.op ? l.op.to : bg.op.to, chord: !!l.chord, vis: !!l.vis, g: l.chord ? geom(l) : null, basis: basisOf(l), said_by: l.said_by || null })),
        pair: state.pair ? { ...state.pair } : null,
        // the family tree (F.2): its members' spots, its centre and size (map px), zoom and connectors
        tree: tree && tree.a ? { ids: [...tree.at], laid: !focus, k: tree.a.k, cx: tree.a.cx, cy: tree.a.cy, w: tree.a.res.w, h: tree.a.res.h, gen: Object.fromEntries(tree.a.res.gen),
          pos: Object.fromEntries([...tree.at].map((id) => [id, tree.a.target.get(id)])), conn: tree.a.res.conn.map((q) => ({ ...q })), op: treeOp.to } : null,
        // Wade's diamonds drawn now (screen px), and every set of names the lens could draw
        marks: marks.map((m) => ({ key: m.key, names: m.names.slice(), entries: m.entries.map((x) => x.id), x: m.x, y: m.y, a: m.a, size: MIND.size })),
        allMarks: allMarks.map((m) => ({ key: m.key, names: m.names.slice(), entries: m.entries.map((x) => x.id) })),
        // what a tap at (x, y) on the canvas would do, in the click's order: a sphere, a line that
        // answers (its pair), a territory, or nothing (let go)
        hit: (x, y, touch) => {
          const pk = pickAt(x, y, touch);
          if (pk && pk.n) return { node: pk.n.id };
          if (pk && pk.mk) return { mark: pk.mk.key, entries: pk.mk.entries.map((e) => e.id) };
          const l = opts.onPair ? lineAt(x, y, { tap: true, touch }) : null;
          if (l) return { pair: [l.source.id, l.target.id] };
          const t = terrAt(x, y);
          return t ? { terr: t.g.id } : null;
        },
        terrs: terrs.filter((t) => t.path && t.op.to > 0).map((t) => ({ id: t.g.id, path: t.path, members: [t.g.id, ...t.rows.filter((l) => l.on <= state.h).map((l) => l.source.id)] })),
        };
      },
    };
    canvas.web = api;   // so the checks in playbooks/unfolding.md can reach it from the page
    fitCanvas();
    if (page) nodes.forEach((n) => { n.r = cast() ? castR(n, lim) : n.rE; });
    apply();
    if (list) canvas.after(list);
    if (nodes.length) setT(startTransform());
    if (document.fonts) {
      Promise.all([document.fonts.load(font(LABEL_PX)), document.fonts.load(font(SUB_PX, 700)), ...(page ? [document.fonts.load(displayFont)] : [])]).catch(() => {}).then(() => {
        namesReady = true;
        measure();
        terrs.forEach((t) => { t.caps = null; });
        if (tree && !focus) placeTree(GROW_MS, { auto: true });   // a family tree's units are as wide as their names, measured now
        layoutLabels();
      });
    }
    return api;
  };
})();
