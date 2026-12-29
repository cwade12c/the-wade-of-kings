/* Ideas · a map of what Wade thinks about (playbooks/ideas.md).
   Reads window.PALANAEUM through IdeasModel (ideas-model.js). The map at the chapter on screen
   holds only what Wade had written by then: each idea is sized by how many of his paragraphs name
   it, two are tied where one paragraph names both, and the tie is bright where he named both in
   one breath. A reader's bookmark caps everything, and this page keeps its own chapter on screen
   in its dock, as the two other maps do. */
P.askFirst(function ideasPage() {
  "use strict";
  const M = window.IdeasModel, D = P.data, esc = P.esc, units = P.units;
  const $ = (id) => document.getElementById(id);
  const RM = P.reducedMotion, TAU = Math.PI * 2;
  const X = M.index(D);
  const CAP = P.limit();
  // a portrait screen gets the map drawn tall; each is worked out once, from data up to the bookmark
  const layouts = {};
  const layoutFor = (tall) => layouts[tall] || (layouts[tall] = M.layoutFromCache(X, CAP, tall));
  let tall = false, L = null;
  const steps = X.steps.filter((s) => s <= CAP);
  const q = new URLSearchParams(location.search);
  const atU = P.unitById[(q.get("at") || "").toLowerCase()];
  let h = atU ? Math.min(atU.h, CAP) : CAP;
  let S = null;
  const shown = new Set(["wade", "page", "thinker"]);
  let sel = null, hover = null, tab = "wade", sheetOpen = false, playing = null;

  const KIND = {
    wade: { key: "Wade's<span class=\"lbl-long\"> ideas</span>", one: "Wade's idea", tab: "Wade's" },
    page: { key: "The page's<span class=\"lbl-long\"> ideas</span>", one: "On the page", tab: "The page's" },
    thinker: { key: "Thinkers<span class=\"lbl-long\"> and terms</span>", one: "Wade brings in", tab: "Thinkers and terms" },
  };
  const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
  const short = (hh) => units[hh].short;
  const sw = (kind) => `<i class="sw ${kind}" aria-hidden="true"></i>`;

  // ------------------------------------------------------------ the head
  const kickAt = (hh) => `As of ${P.unitLabel(units[hh])}`;
  const LEDE = "What Wade thinks about: each idea his own words name, beside the ideas the page names and the thinkers he brings in. Every thread is a paragraph of his.";
  $("mast").innerHTML = P.mast("ideas", "Ideas", LEDE, { kick: kickAt(h) });
  const mastKick = document.querySelector(".mast-kick");

  // ------------------------------------------------------------ the canvas
  const map = $("map"), sky = $("sky"), ctx = sky.getContext("2d");
  let W = 0, H = 0, dpr = 1;
  let skyRect = { left: 0, top: 0, width: 1, height: 1 };
  let isPhone = false, keyTop = 54, peekH = 54, cardH = 300, btnCache = [], chromeReady = false;
  const cam = { x: 0, y: 0, k: 1 }, camFrom = { x: 0, y: 0, k: 1 }, camTo = { x: 0, y: 0, k: 1 };
  let camT = 1, camStart = 0, userMoved = false;
  // what's drawn: each idea's place, size and fade, eased between chapters
  const disp = new Map();             // id -> {x, y, s, a}
  let from = new Map(), to = new Map(), tweenStart = 0, tweenT = 1, drawIn = 1, drawStart = 0;
  let dispDirty = true, topoDirty = true;

  // cached glows, one per colour, drawn scaled (wade and thinker share the same warm gold)
  const glowOf = (rgb) => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, `rgba(${rgb},0.55)`); gr.addColorStop(0.35, `rgba(${rgb},0.2)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return c;
  };
  const goldGlow = glowOf("240,195,106");
  const GLOW = { wade: goldGlow, page: glowOf("159,208,255"), thinker: goldGlow, new: null };
  const newGlow = () => GLOW.new || (GLOW.new = glowOf("216,236,255"));

  // cached text widths at 100px (cleared when web fonts finish loading)
  const widths = new Map();

  const phoneMQ = matchMedia("(max-width: 900px)");
  const phone = () => phoneMQ.matches;
  const isTouch = matchMedia("(pointer: coarse)").matches;
  const zoomEls = ["z-in", "z-out", "z-fit", "help"].map((id) => $(id).closest(".id-zoom, .id-help"))
    .filter((el, i, a) => el && a.indexOf(el) === i);

  function updateSkyRect() {
    const r = sky.getBoundingClientRect();
    skyRect = { left: r.left, top: r.top, width: r.width, height: r.height };
  }
  function measureChrome() {
    const m = map.getBoundingClientRect();
    skyRect = { left: m.left, top: m.top, width: m.width, height: m.height };
    isPhone = phone();
    const kr = $("key").getBoundingClientRect();
    keyTop = kr.bottom - m.top + 6;
    peekH = $("peek").offsetHeight || 54;
    cardH = $("card").offsetHeight || Math.min(H * 0.6, 560);
    btnCache = zoomEls.map((el) => {
      const r = el.getBoundingClientRect();
      return { x0: r.left - m.left - 4, x1: r.right - m.left + 4, y0: r.top - m.top - 4, y1: r.bottom - m.top + 4 };
    });
    chromeReady = true;
  }

  function resize(forceFit = false) {
    const r = map.getBoundingClientRect();
    const ndpr = Math.min(2, window.devicePixelRatio || 1);
    const nW = Math.max(1, r.width), nH = Math.max(1, r.height);
    const pxW = Math.round(nW * ndpr), pxH = Math.round(nH * ndpr);
    const sizeChanged = nW !== W || nH !== H || ndpr !== dpr || sky.width !== pxW || sky.height !== pxH;
    dpr = ndpr; W = nW; H = nH;
    if (sky.width !== pxW || sky.height !== pxH) { sky.width = pxW; sky.height = pxH; layerAStale = layerBStale = true; }
    measureChrome();
    const t = H > W * 1.15;
    const tallChanged = !L || t !== tall;
    if (tallChanged) {
      tall = t; L = layoutFor(tall);
      geomCache.clear();
      if (S) {
        to = new Map([...M.posAt(L, h)].filter(([id]) => S.byId.has(id)));
        from = new Map(to); tweenT = 1; dispDirty = true; topoDirty = true;
      }
    }
    if (!sizeChanged && !tallChanged && !forceFit) return;
    if (S && !userMoved) fit(false);
    kick();
  }
  // the room the map has: below the key, above the sheet's edge, and clear of the corner buttons
  const cardTop = () => Math.max(0, H - (sheetOpen ? cardH : peekH));
  const room = () => {
    if (!chromeReady) measureChrome();
    const bottom = isPhone ? cardTop() - 8 : H - 8;
    return { l: 8, r: W - 8, t: keyTop, b: Math.max(keyTop + 120, bottom) };
  };
  const toScreen = (x, y) => [(x - cam.x) * cam.k + W / 2, (y - cam.y) * cam.k + H / 2];
  const buttons = () => { if (!chromeReady) measureChrome(); return btnCache; };

  // the camera that shows every visible idea's box (its sphere and its name) as large as the room
  // allows, centred in it; then smaller, a step at a time, until no box sits under a corner button
  function fitTarget(pos, ids) {
    const R = room(), want = new Set(ids);
    const bs = M.boxes(S, pos, tall).filter((b) => want.has(b.id));
    if (!bs.length) return { x: 0, y: 0, k: 1 };
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i];
      if (b.x0 < x0) x0 = b.x0; if (b.x1 > x1) x1 = b.x1;
      if (b.y0 < y0) y0 = b.y0; if (b.y1 > y1) y1 = b.y1;
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, mx = (R.l + R.r) / 2, my = (R.t + R.b) / 2;
    let k = Math.min(KMAX, (R.r - R.l) / Math.max(40, x1 - x0), (R.b - R.t) / Math.max(40, y1 - y0));
    const under = buttons();
    for (let i = 0; i < 24; i++) {
      let hit = false;
      for (let bi = 0; bi < bs.length && !hit; bi++) {
        const b = bs[bi];
        const bx0 = (b.x0 - cx) * k + mx, bx1 = (b.x1 - cx) * k + mx;
        const by0 = (b.y0 - cy) * k + my, by1 = (b.y1 - cy) * k + my;
        for (let ui = 0; ui < under.length; ui++) {
          const u = under[ui];
          if (bx0 < u.x1 && u.x0 < bx1 && by0 < u.y1 && u.y0 < by1) { hit = true; break; }
        }
      }
      if (!hit) break;
      k *= 0.96;
    }
    return { x: cx - (mx - W / 2) / k, y: cy - (my - H / 2) / k, k };
  }
  const KMAX = 1.5;
  let fitK = 1;
  const visibleIds = () => S.nodes.filter((n) => shown.has(n.kind)).map((n) => n.id);
  function fit(animate = true) {
    const t = fitTarget(to.size ? to : M.posAt(L, h), visibleIds());
    fitK = t.k;
    moveCam(t, animate);
  }
  function moveCam(t, animate) {
    camFrom.x = cam.x; camFrom.y = cam.y; camFrom.k = cam.k;
    camTo.x = t.x; camTo.y = t.y; camTo.k = t.k;
    if (!animate || RM) { cam.x = t.x; cam.y = t.y; cam.k = t.k; camT = 1; } else { camT = 0; camStart = performance.now(); }
    kick();
  }

  // ------------------------------------------------------------ drawing
  // A frame draws the threads and halos (layer A), the breath of what's new here (its glow and
  // ripple), then the ideas and their names (layer B). When only the breath moves, A and B are
  // kept as pictures and reused, as on The Unfolding; nothing is drawn while the map is off screen.
  let raf = 0, timer = 0, dirty = true, layerAStale = true, layerBStale = true, onScreen = true, last = null;
  let layerA = null, ctxA = null, layerB = null, ctxB = null;
  let lastInteract = 0, pulsingFlag = false;
  let namesReady = !document.fonts;
  function kick() { dirty = true; schedule(); }
  function schedule() { if (!raf) raf = requestAnimationFrame(frame); }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const moving = () => camT < 1 || tweenT < 1 || drawIn < 1;

  function prepLayer(cv, c) {
    if (!cv) { cv = document.createElement("canvas"); c = cv.getContext("2d"); }
    if (cv.width !== sky.width || cv.height !== sky.height) { cv.width = sky.width; cv.height = sky.height; }
    else clear(c);
    return [cv, c];
  }

  function frame(now) {
    raf = 0;
    if (moving()) dirty = true;
    if (camT < 1) {
      camT = Math.min(1, (now - camStart) / 750); const e = ease(camT);
      cam.x = camFrom.x + (camTo.x - camFrom.x) * e; cam.y = camFrom.y + (camTo.y - camFrom.y) * e;
      cam.k = camFrom.k * Math.pow(camTo.k / camFrom.k, e);
    }
    if (tweenT < 1) { tweenT = Math.min(1, (now - tweenStart) / 800); dispDirty = true; }
    if (drawIn < 1) drawIn = Math.min(1, Math.max(0, (now - drawStart) / 1300));
    const pulsing = !RM && !document.hidden && pulsingFlag;
    if (dirty || !last) {
      dirty = false; layerAStale = layerBStale = true;
      if (dispDirty) { settle(ease(tweenT)); dispDirty = tweenT < 1; }
      last = scene();
      clear(ctx); drawA(ctx, last); breath(ctx, last, now); drawB(ctx, last);
    } else if (pulsing && onScreen) {
      // Never allocate or bake offscreen layers mid-gesture (drag/pinch/wheel): wait until still,
      // then split baking layerA and layerB across two idle frames so no single frame spikes.
      if (ptrs.size > 0 || now - lastInteract < 220) {
        clear(ctx); drawA(ctx, last); breath(ctx, last, now); drawB(ctx, last);
      } else if (layerAStale) {
        [layerA, ctxA] = prepLayer(layerA, ctxA);
        drawA(ctxA, last); layerAStale = false;
        clear(ctx); ctx.drawImage(layerA, 0, 0); breath(ctx, last, now); drawB(ctx, last);
      } else if (layerBStale) {
        [layerB, ctxB] = prepLayer(layerB, ctxB);
        drawB(ctxB, last); layerBStale = false;
        clear(ctx); ctx.drawImage(layerA, 0, 0); breath(ctx, last, now);
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layerB, 0, 0);
      } else {
        clear(ctx); ctx.drawImage(layerA, 0, 0); breath(ctx, last, now);
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layerB, 0, 0);
      }
    }
    if (moving()) kick();
    else if (pulsing && onScreen) {
      clearTimeout(timer);
      timer = setTimeout(schedule, ptrs.size > 0 || now - lastInteract < 220 ? 120 : 40);
    }
  }
  function clear(c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, sky.width, sky.height); }
  function settle(e) {
    for (const [id, b] of to) {
      const a = from.get(id);
      let d = disp.get(id);
      if (!d) disp.set(id, (d = { x: 0, y: 0, s: 1, a: 1 }));
      if (a) { d.x = a.x + (b.x - a.x) * e; d.y = a.y + (b.y - a.y) * e; d.s = 1; d.a = 1; }
      else { d.x = b.x; d.y = b.y; d.s = e; d.a = e; }               // new at this chapter: it grows in
    }
    for (const [id, a] of from) {
      if (to.has(id)) continue;
      let d = disp.get(id);
      if (!d) disp.set(id, (d = { x: 0, y: 0, s: 1, a: 1 }));
      d.x = a.x; d.y = a.y; d.s = 1 - e; d.a = 1 - e;               // gone, going back in time
    }
    for (const id of disp.keys()) if (!to.has(id) && !from.has(id)) disp.delete(id);
  }

  // Per-(S, tall) caches: node geometry, tie bend signs, and sorted scene topology
  const cmpName = typeof Intl !== "undefined" && Intl.Collator ? new Intl.Collator().compare : (a, b) => a.localeCompare(b);
  const geomCache = new Map();
  let bendCache = new Map();
  let sceneVis = [], sceneLines = [], sceneNewVis = [], sceneLoose = [], sceneNear = new Set(), sceneFocus = null;
  let placed = [];        // what the last frame drew, for hit tests: {id, kind, x, y, r, a}

  function updatePulsingFlag() {
    pulsingFlag = !!S && S.nodes.some((n) => (n.isNew || n.added) && shown.has(n.kind));
  }

  function rebuildTopology() {
    const focus = sel || hover;
    sceneFocus = focus;
    sceneNear.clear();
    if (focus) {
      const ties = S.ties;
      for (let i = 0; i < ties.length; i++) {
        const t = ties[i];
        if (t.a === focus) sceneNear.add(t.b);
        if (t.b === focus) sceneNear.add(t.a);
      }
    }
    const vis = [];
    const newVis = [];
    const loose = [];
    const at = new Map();
    const nodes = S.nodes;
    for (let i = 0; i < nodes.length; i++) {
      const nd = nodes[i];
      if (!shown.has(nd.kind)) continue;
      const d = disp.get(nd.id);
      if (!d) continue;
      let g = geomCache.get(nd.id);
      if (!g) { g = M.geom(nd, tall); geomCache.set(nd.id, g); }
      const lit = !focus || nd.id === focus || sceneNear.has(nd.id);
      const item = { nd, g, d, lit, x: 0, y: 0, r: 0, a: 0 };
      vis.push(item);
      if (nd.isNew || nd.added > 0) newVis.push(item);
      if (!g.named) loose.push(item);
      at.set(nd.id, item);
    }
    if (loose.length > 1) loose.sort((a, b) => b.nd.n - a.nd.n || cmpName(a.nd.name, b.nd.name));
    const lines = [];
    const ties = S.ties;
    for (let i = 0; i < ties.length; i++) {
      const t = ties[i];
      const a = at.get(t.a), b = at.get(t.b);
      if (!a || !b) continue;
      const lit = !!(focus && (t.a === focus || t.b === focus));
      let sign = bendCache.get(t.key);
      if (sign === undefined) { sign = M.hash(t.key) > 0.5 ? 1 : -1; bendCache.set(t.key, sign); }
      lines.push({ t, a, b, lit, sign });
    }
    lines.sort((p, q2) => (p.lit - q2.lit) || (p.t.close - q2.t.close));
    sceneVis = vis;
    sceneLines = lines;
    sceneNewVis = newVis;
    sceneLoose = loose;
    topoDirty = false;
  }

  // what's on screen and where: the ideas, their threads, and what's in focus
  function scene() {
    const needSort = topoDirty || tweenT < 1;
    if (topoDirty) rebuildTopology();
    const k = cam.k, cx = cam.x, cy = cam.y, hw = W / 2, hh = H / 2;
    const focus = sceneFocus;
    const vis = sceneVis;
    for (let i = 0; i < vis.length; i++) {
      const v = vis[i], d = v.d;
      v.x = (d.x - cx) * k + hw;
      v.y = (d.y - cy) * k + hh;
      const rk = v.g.r * k;
      v.r = (rk > 1.5 ? rk : 1.5) * d.s;                // exactly the map's scale: the box it reserved
      v.a = d.a * (v.lit ? 1 : 0.26);
    }
    if (needSort) {
      // ideas: the small under the large; what's in focus on top
      vis.sort((p, q2) => ((p.nd.id === focus) - (q2.nd.id === focus)) || p.r - q2.r);
    }
    if (placed.length !== vis.length) placed = new Array(vis.length);
    for (let i = 0; i < vis.length; i++) {
      const v = vis[i], p = placed[i];
      if (p) { p.id = v.nd.id; p.kind = v.nd.kind; p.x = v.x; p.y = v.y; p.r = v.r; p.a = v.a; }
      else placed[i] = { id: v.nd.id, kind: v.nd.kind, x: v.x, y: v.y, r: v.r, a: v.a };
    }
    return { vis, lines: sceneLines, newVis: sceneNewVis, focus, near: sceneNear };
  }

  // layer A: threads, faint first and lit last, then each idea's halo
  function drawA(c, { vis, lines, focus }) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.lineCap = "round";
    let dashed = false, curStroke = "", curWidth = -1, curAlpha = -1;
    const padX = W + 64, padY = H + 64;
    for (let i = 0; i < lines.length; i++) {
      const { t, a, b, lit, sign } = lines[i];
      const ax = a.x, ay = a.y, bx = b.x, by = b.y;
      if ((ax > bx ? ax : bx) < -64 || (ax < bx ? ax : bx) > padX || (ay > by ? ay : by) < -64 || (ay < by ? ay : by) > padY) continue;
      const dx = bx - ax, dy = by - ay, len = Math.sqrt(dx * dx + dy * dy);
      if (len < 1) continue;
      const bend = sign * (len * 0.1 < 60 ? len * 0.1 : 60);
      const invLen = bend / len;
      const mx = (ax + bx) * 0.5 - dy * invLen, my = (ay + by) * 0.5 + dx * invLen;
      if (Math.max(ax, bx, mx) < -4 || Math.min(ax, bx, mx) > W + 4 || Math.max(ay, by, my) < -4 || Math.min(ay, by, my) > H + 4) continue;
      let alpha = t.close ? 0.42 : 0.07 + 0.035 * (t.n < 4 ? t.n : 4);
      if (focus) alpha = lit ? (t.close ? 0.95 : 0.6) : alpha * 0.16;
      const minA = a.a < b.a ? a.a : b.a;
      alpha *= minA / (focus && !lit ? 0.26 : 1);
      if (alpha <= 0.004) continue;
      const ga = alpha < 1 ? alpha : 1;
      if (ga !== curAlpha) { c.globalAlpha = ga; curAlpha = ga; }
      const st = t.close ? "#f7d89c" : "#e9bd6a";
      if (st !== curStroke) { c.strokeStyle = st; curStroke = st; }
      const lw = (t.close ? 1.5 : 0.9) + (lit ? 0.5 : 0) + Math.min(1.2, (t.n - 1) * 0.35);
      if (lw !== curWidth) { c.lineWidth = lw; curWidth = lw; }
      if (t.isNew && drawIn < 1) {
        const L2 = len * 1.08;
        c.setLineDash([L2 * drawIn, L2]);
        dashed = true;
      } else if (dashed) {
        c.setLineDash([]);
        dashed = false;
      }
      c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(mx, my, bx, by); c.stroke();
    }
    if (dashed) c.setLineDash([]);
    curAlpha = -1;
    for (let i = 0; i < vis.length; i++) {
      const v = vis[i];
      const isT = v.nd.kind === "thinker";
      const g = v.r * (isT ? 3 : 3.2);
      if (v.x + g < 0 || v.x - g > W || v.y + g < 0 || v.y - g > H) continue;
      const ga = v.a * (isT ? 0.45 : 0.85);
      if (ga !== curAlpha) { c.globalAlpha = ga; curAlpha = ga; }
      c.drawImage(GLOW[v.nd.kind], v.x - g, v.y - g, g * 2, g * 2);
    }
    c.globalAlpha = 1;
  }
  // the most-even breath for what's new here, every idea alike: a cool glow and a ripple
  function breath(c, { newVis }, now) {
    if (RM || !newVis.length) return;                   // under reduced motion: a steady ring, in layer B
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const phase = (now % 2600) / 2600, bVal = 0.55 + 0.45 * Math.sin(phase * TAU);
    const glow = newGlow();
    for (let i = 0; i < newVis.length; i++) {
      const v = newVis[i], { nd, x, y, r } = v;
      const g = r * (nd.isNew ? 5.2 : 3.8);
      if (x + g >= 0 && x - g <= W && y + g >= 0 && y - g <= H) {
        c.globalAlpha = v.a * (nd.isNew ? 0.9 : 0.5) * bVal;
        c.drawImage(glow, x - g, y - g, g * 2, g * 2);
      }
      if (nd.isNew) {
        const rr = r + 4 + phase * r * 1.6;
        if (x + rr + 2 >= 0 && x - rr - 2 <= W && y + rr + 2 >= 0 && y - rr - 2 <= H) {
          c.globalAlpha = v.a * 0.8 * (1 - phase); c.strokeStyle = "#e6f3ff"; c.lineWidth = 1.3;
          c.beginPath(); c.arc(x, y, rr, 0, TAU); c.stroke();
        }
      }
    }
    c.globalAlpha = 1;
  }

  // layer B: the ideas themselves, then their names
  function drawB(c, { vis, focus, near }) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.lineJoin = "round";
    for (let i = 0; i < vis.length; i++) {
      const v = vis[i], { nd, x, y, r } = v;
      const pad = r * 1.3 + 8;
      if (x + pad < 0 || x - pad > W || y + pad < 0 || y - pad > H) continue;
      c.globalAlpha = v.a;
      if (nd.kind === "wade") sphere(c, x, y, r);
      else if (nd.kind === "page") diamond(c, x, y, r);
      else ring(c, x, y, r);
      if (RM && (nd.isNew || nd.added > 0)) { c.globalAlpha = v.a * 0.75; c.strokeStyle = "#d8ecff"; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, r + 6, 0, TAU); c.stroke(); }
      if (nd.id === sel) {
        c.strokeStyle = "#f5d292"; c.lineWidth = 2; c.globalAlpha = v.a;
        c.beginPath(); c.arc(x, y, r * (nd.kind === "page" ? 1.25 : 1) + 4, 0, TAU); c.stroke();
      }
    }
    c.globalAlpha = 1;
    if (namesReady) labels(c, vis, focus, near);
  }
  function sphere(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x - r * 0.34, y - r * 0.4, r * 0.04, x, y + r * 0.08, r * 1.04);
    g.addColorStop(0, "#fffaf0"); g.addColorStop(0.16, "#ffe9b4"); g.addColorStop(0.48, "#f0c36a"); g.addColorStop(0.84, "#8d5f1d"); g.addColorStop(1, "#33220a");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(255,236,196,0.38)"; ctx.lineWidth = 0.8; ctx.stroke();
  }
  function diamond(ctx, x, y, r) {
    const s = r * 1.18;
    const g = ctx.createLinearGradient(x - s, y - s, x + s, y + s);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.26, "#d7ecff"); g.addColorStop(0.58, "#8ec2ef"); g.addColorStop(1, "#244b72");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(240,248,255,0.75)"; ctx.lineWidth = 0.9; ctx.stroke();
    // a facet: the codex's cut-gem sigil
    const f = s * 0.46;
    ctx.globalAlpha *= 0.5; ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x - f, y - f * 0.1); ctx.lineTo(x, y + s); ctx.moveTo(x - s, y); ctx.lineTo(x + f, y - f * 0.1); ctx.stroke();
    ctx.globalAlpha /= 0.5;
  }
  function ring(ctx, x, y, r) {
    ctx.fillStyle = "rgba(240,195,106,0.16)"; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = "#f0c36a"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#f8dfaa"; ctx.beginPath(); ctx.arc(x, y, Math.max(1, r * 0.24), 0, TAU); ctx.fill();
  }

  const fontStr = (italic, fs) => `${italic ? "italic " : ""}400 ${fs}px Fell, Georgia, serif`;

  // Reusable flat scratch buffers for portrait loose-thinker collision checks
  let colCap = 128;
  let colRx0 = new Float64Array(colCap), colRx1 = new Float64Array(colCap), colRy0 = new Float64Array(colCap), colRy1 = new Float64Array(colCap);
  let colCx = new Float64Array(colCap), colCy = new Float64Array(colCap), colCr = new Float64Array(colCap), colCid = new Array(colCap);
  function ensureCol(n) {
    if (n <= colCap) return;
    colCap = Math.max(n, colCap * 2);
    colRx0 = new Float64Array(colCap); colRx1 = new Float64Array(colCap);
    colRy0 = new Float64Array(colCap); colRy1 = new Float64Array(colCap);
    colCx = new Float64Array(colCap); colCy = new Float64Array(colCap);
    colCr = new Float64Array(colCap); colCid = new Array(colCap);
  }

  // Names. Each name the layout reserved a box for is drawn in that box, under its sphere, at the
  // map's scale (never larger than 1.2 times its size), so no two ever overlap; one too small to
  // read when zoomed far out (under 7.5 px) waits for a closer look. On a portrait map a thinker's
  // small italic name has no box: it takes the first free spot of four (below, above, right, left),
  // the thinkers taken by paragraph count, then name, and gives way where there's none. Hover and
  // tap still name it.
  let drawn = [];
  function labels(ctx, vis, focus, near) {
    const k = cam.k, kCap = k < 1.2 ? k : 1.2, rects = [];
    const hasLoose = sceneLoose.length > 0;
    if (hasLoose) ensureCol(vis.length + sceneLoose.length);
    let rn = 0;
    let curFont = "", curAlign = "", curFill = "", curLw = -1, curAlpha = -1;
    // a name's width, measured once at 100 px and scaled (type scales evenly), so an easing camera
    // never measures text frame by frame
    const widthOf = (nd, g, fs) => {
      let w100 = widths.get(nd.id);
      if (w100 === undefined) {
        const mf = fontStr(g.italic, 100);
        if (mf !== curFont) { ctx.font = mf; curFont = mf; }
        w100 = ctx.measureText(nd.name).width;
        widths.set(nd.id, w100);
      }
      return w100 * fs / 100;
    };
    const put = (v, fs, tx, base, al) => {
      const nd = v.nd, g = v.g;
      const lit = !focus || nd.id === focus || near.has(nd.id);
      const f = fontStr(g.italic, fs);
      if (f !== curFont) { ctx.font = f; curFont = f; }
      if (al !== curAlign) { ctx.textAlign = al; curAlign = al; }
      const alpha = Math.min(1, v.a * (lit ? 1 : 2.2)) * (lit ? 1 : 0.5);
      if (alpha !== curAlpha) { ctx.globalAlpha = alpha; curAlpha = alpha; }
      const lw = Math.min(3.4, fs * 0.28);
      if (lw !== curLw) { ctx.lineWidth = lw; curLw = lw; }
      ctx.strokeText(nd.name, tx, base);
      let fill = nd.kind === "page" ? "#e3f1ff" : nd.kind === "thinker" ? "#f2d9a2" : "#f8eedb";
      if (nd.id === focus) fill = nd.kind === "page" ? "#ffffff" : "#ffe7b0";
      if (fill !== curFill) { ctx.fillStyle = fill; curFill = fill; }
      ctx.fillText(nd.name, tx, base);
    };
    ctx.textBaseline = "alphabetic"; ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(5,11,19,0.92)";
    // the reserved names
    for (let i = 0; i < vis.length; i++) {
      const v = vis[i], g = v.g;
      if (!g.named || v.a < 0.08) continue;
      // half-pixel steps, rounded down: a moving camera reuses a few sizes (the browser keeps their
      // glyphs), and a name never outgrows its box
      let fs = Math.floor(g.fs * kCap * 2) / 2;
      if (fs < 7.5) continue;
      let w = widthOf(v.nd, g, fs);
      const room_ = g.lw * k - 2;
      if (w > room_) { fs = Math.floor(fs * room_ / w * 2) / 2; w = widthOf(v.nd, g, fs); }
      const top = v.y + (g.r + g.gap) * k;
      const x0 = v.x - w / 2, x1 = v.x + w / 2, y1 = top + fs * (g.italic ? 1.15 : 1);
      rects.push({ id: v.nd.id, x0, x1, y0: top, y1 });
      if (hasLoose && x1 >= 0 && x0 <= W && y1 >= 0 && top <= H) {
        colRx0[rn] = x0; colRx1[rn] = x1; colRy0[rn] = top; colRy1[rn] = y1; rn++;
      }
      if (x1 < -4 || x0 > W + 4 || y1 < -4 || top > H + 4) continue;
      put(v, fs, v.x, top + fs * (g.italic ? 0.82 : 0.74), "center");
    }
    // a portrait map's thinkers: where there's room
    if (hasLoose) {
      let cn = 0;
      for (let i = 0; i < vis.length; i++) {
        const v = vis[i];
        if (v.a <= 0.08) continue;
        const cr = v.r + 1;
        if (v.x + cr < 0 || v.x - cr > W || v.y + cr < 0 || v.y - cr > H) continue;
        colCx[cn] = v.x; colCy[cn] = v.y; colCr[cn] = cr; colCid[cn] = v.nd.id; cn++;
      }
      const isClear = (id, x0, x1, y0, y1) => {
        if (x0 < 0 || x1 > W || y0 < 0 || y1 > H) return false;
        for (let j = 0; j < rn; j++) {
          if (x0 < colRx1[j] && colRx0[j] < x1 && y0 < colRy1[j] && colRy0[j] < y1) return false;
        }
        for (let j = 0; j < cn; j++) {
          if (colCid[j] === id) continue;
          const cr = colCr[j];
          if (colCx[j] + cr > x0 && colCx[j] - cr < x1 && colCy[j] + cr > y0 && colCy[j] - cr < y1) return false;
        }
        return true;
      };
      for (let i = 0; i < sceneLoose.length; i++) {
        const v = sceneLoose[i];
        if (v.a <= 0.08) continue;
        const g = v.g, fs = Math.floor(g.fs * kCap * 2) / 2;
        if (fs < 7.5) continue;
        const w = widthOf(v.nd, g, fs), hh = fs * 1.15, gap = 3, id = v.nd.id;
        // Quick reject if node is completely off-screen
        if (v.x + v.r + gap + 1 + w < 0 || v.x - v.r - gap - 1 - w > W || v.y + v.r + gap + hh < 0 || v.y - v.r - gap - hh > H) continue;
        let rx0 = 0, ry0 = 0, tx = 0, al = null;
        // 1. below
        let x0 = v.x - w / 2, y0 = v.y + v.r + gap;
        if (isClear(id, x0, x0 + w, y0, y0 + hh)) { rx0 = x0; ry0 = y0; tx = v.x; al = "center"; }
        // 2. above
        else if (isClear(id, x0, x0 + w, (y0 = v.y - v.r - gap - hh), y0 + hh)) { rx0 = x0; ry0 = y0; tx = v.x; al = "center"; }
        // 3. right
        else if (isClear(id, (x0 = v.x + v.r + gap + 1), x0 + w, (y0 = v.y - hh / 2), y0 + hh)) { rx0 = x0; ry0 = y0; tx = x0; al = "left"; }
        // 4. left
        else if (isClear(id, (x0 = v.x - v.r - gap - 1 - w), x0 + w, (y0 = v.y - hh / 2), y0 + hh)) { rx0 = x0; ry0 = y0; tx = v.x - v.r - gap - 1; al = "right"; }
        if (!al) continue;
        const rx1 = rx0 + w, ry1 = ry0 + hh;
        rects.push({ id, x0: rx0, x1: rx1, y0: ry0, y1: ry1 });
        colRx0[rn] = rx0; colRx1[rn] = rx1; colRy0[rn] = ry0; colRy1[rn] = ry1; rn++;
        put(v, fs, tx, ry0 + fs * 0.82, al);
      }
    }
    ctx.globalAlpha = 1;
    drawn = rects;
  }

  // ------------------------------------------------------------ pointing, dragging, pinching
  const tip = $("tip");
  function hitAt(x, y) {
    let best = null, bd = Infinity;
    const extra = isTouch ? 14 : 6;
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      if (p.a < 0.2) continue;
      const dx = p.x - x, dy = p.y - y, reach = p.r + extra;
      if (dx > reach || dx < -reach || dy > reach || dy < -reach) continue;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < reach && d - p.r < bd) { bd = d - p.r; best = p; }
    }
    return best;
  }
  const local = (e) => [e.clientX - skyRect.left, e.clientY - skyRect.top];
  const ptrs = new Map();
  let drag = null, pinch = null, moved = false, overState = false;
  // Each time a finger lands or lifts, the fingers still down take hold of the map where it is now:
  // one finger drags, two pinch. (A finger left over from a pinch must not drag from where it first
  // landed, with the camera it had before the pinch: the map would leap away.)
  function grip() {
    const pts = [...ptrs.values()];
    drag = pinch = null;
    if (pts.length === 1) drag = { x: pts[0][0], y: pts[0][1], cx: cam.x, cy: cam.y };
    else if (pts.length >= 2) {
      const [a, b] = pts;
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: cam.k, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, cx: cam.x, cy: cam.y };
    }
  }
  sky.addEventListener("pointerdown", (e) => {
    updateSkyRect();
    lastInteract = performance.now();
    ptrs.set(e.pointerId, local(e));
    try { sky.setPointerCapture(e.pointerId); } catch (_) { /* a pointer that's gone */ }
    if (camT < 1) { camT = 1; camTo.x = cam.x; camTo.y = cam.y; camTo.k = cam.k; }     // a hand on the map stops the camera's glide
    if (ptrs.size === 1) moved = false;
    if (ptrs.size >= 2) moved = true;
    grip();
  });
  sky.addEventListener("pointermove", (e) => {
    const [x, y] = local(e);
    if (ptrs.has(e.pointerId)) {
      lastInteract = performance.now();
      ptrs.set(e.pointerId, [x, y]);
      if (pinch && ptrs.size >= 2) {
        const it = ptrs.values();
        const a = it.next().value, b = it.next().value;
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        const k = Math.max(fitK * 0.5, Math.min(3, pinch.k * d / Math.max(1, pinch.d)));
        const wx = (pinch.mx - W / 2) / pinch.k + pinch.cx, wy = (pinch.my - H / 2) / pinch.k + pinch.cy;
        cam.k = k; cam.x = wx - (mx - W / 2) / k; cam.y = wy - (my - H / 2) / k;
        camT = 1; userMoved = true; hideTip(); kick();
        return;
      }
      if (drag) {
        const dx = x - drag.x, dy = y - drag.y;
        if (!moved && dx * dx + dy * dy > 25) { moved = true; sky.classList.add("dragging"); hideTip(); }
        if (moved) { cam.x = drag.cx - dx / cam.k; cam.y = drag.cy - dy / cam.k; camT = 1; userMoved = true; kick(); }
        return;
      }
    }
    if (e.pointerType === "mouse") {
      const p = hitAt(x, y);
      const id = p ? p.id : null;
      const isOver = !!id;
      if (isOver !== overState) { overState = isOver; sky.classList.toggle("over", isOver); }
      if (id !== hover) { hover = id; topoDirty = true; lastInteract = performance.now(); kick(); }
      if (p) showTip(p); else hideTip();
    }
  });
  const end = (e) => {
    const wasTap = ptrs.size === 1 && !moved && e.type === "pointerup";
    if (!ptrs.delete(e.pointerId)) return;
    lastInteract = performance.now();
    grip();
    if (!ptrs.size) sky.classList.remove("dragging");
    if (wasTap) {
      const [x, y] = local(e), p = hitAt(x, y);
      if (p) select(p.id === sel && !isPhone ? null : p.id, { from: "map" });
      else if (sel) select(null);
    }
  };
  // Safari's own pinch and scroll stay off the map (touch-action: none in ideas.css does it elsewhere)
  sky.addEventListener("touchmove", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  for (const t of ["gesturestart", "gesturechange"]) sky.addEventListener(t, (e) => e.preventDefault());
  sky.addEventListener("pointerup", end);
  sky.addEventListener("pointercancel", end);
  sky.addEventListener("pointerleave", () => {
    if (overState) { overState = false; sky.classList.remove("over"); }
    if (hover) { hover = null; topoDirty = true; kick(); }
    hideTip();
  });
  sky.addEventListener("wheel", (e) => {
    if (!e.ctrlKey && !e.metaKey) return;          // a plain wheel scrolls the page; a pinch or ctrl zooms
    e.preventDefault();
    updateSkyRect();
    const [x, y] = local(e);
    zoomAt(Math.exp(-e.deltaY * 0.01), x, y);
  }, { passive: false });
  function zoomAt(f, x = W / 2, y = H / 2) {
    lastInteract = performance.now();
    const k = Math.max(fitK * 0.5, Math.min(3, cam.k * f));
    const wx = (x - W / 2) / cam.k + cam.x, wy = (y - H / 2) / cam.k + cam.y;
    cam.k = k; cam.x = wx - (x - W / 2) / k; cam.y = wy - (y - H / 2) / k;
    camT = 1; userMoved = true; kick();
  }
  $("z-in").addEventListener("click", () => zoomAt(1.35));
  $("z-out").addEventListener("click", () => zoomAt(1 / 1.35));
  $("z-fit").addEventListener("click", () => { userMoved = false; fit(true); });

  let tipId = null, tipH = -1, tipX = NaN, tipY = NaN, tipW = 0, tipH_ = 0;
  function showTip(p) {
    const nd = S.byId.get(p.id);
    if (!nd) return hideTip();
    const sameContent = tipId === nd.id && tipH === h;
    if (sameContent && !tip.hidden && p.x === tipX && p.y === tipY) return;
    if (!sameContent) {
      const list = X.byIdea.get(nd.id);
      let first = null;
      if (list) for (let i = 0; i < list.length; i++) if (list[i].h <= h) { first = list[i]; break; }
      const para = first && X.paras.get(first.p);
      const on = para && (para.item.on || [para.u.id])[0];
      tip.innerHTML = `<span class="k ${nd.kind}">${esc(nd.kind === "page" ? `On the page · ${P.unitById[nd.cite].short}` : KIND[nd.kind].one)}</span>
        <strong>${esc(nd.name)}</strong>${esc(plural(nd.n, "paragraph"))} of his · first after ${esc(short(nd.first))}${nd.added ? ` · <b>${nd.added} new here</b>` : ""}
        ${first ? `<q>${esc(first.w)}</q><small>Wade, after ${esc(short(first.h))}${on ? ` · on ${esc(P.unitById[on].short)}` : ""}</small>` : ""}`;
      tipId = nd.id; tipH = h;
      tip.hidden = false;
      tipW = tip.offsetWidth; tipH_ = tip.offsetHeight;
    } else if (tip.hidden) {
      tip.hidden = false;
    }
    tipX = p.x; tipY = p.y;
    let x = p.x + p.r + 14, y = p.y - tipH_ / 2;
    if (x + tipW > W - 10) x = p.x - p.r - 14 - tipW;
    y = Math.max(54, Math.min(H - tipH_ - 60, y));
    tip.style.left = `${Math.max(8, x)}px`; tip.style.top = `${y}px`;
  }
  function hideTip() { if (!tip.hidden) tip.hidden = true; }

  // ------------------------------------------------------------ the key
  const key = $("key");
  const keyCountEls = {};
  const keyLast = { wade: -1, page: -1, thinker: -1 };
  key.innerHTML = ["wade", "page", "thinker"].map((k) => `<button type="button" class="id-kind" data-k="${k}" aria-pressed="${shown.has(k)}">${sw(k)}<span>${KIND[k].key}</span> <b data-roll="0">0</b></button>`).join("");
  key.querySelectorAll(".id-kind").forEach((b) => { keyCountEls[b.dataset.k] = b.querySelector("b"); });
  function drawKey() {
    const n = { wade: 0, page: 0, thinker: 0 };
    const nodes = S.nodes;
    for (let i = 0; i < nodes.length; i++) n[nodes[i].kind] += 1;
    for (const k of ["wade", "page", "thinker"]) {
      if (keyLast[k] !== n[k]) {
        keyLast[k] = n[k];
        const b = keyCountEls[k];
        b.textContent = String(n[k]);
        b.dataset.roll = String(n[k]);
      }
    }
  }
  key.addEventListener("click", (e) => {
    const b = e.target.closest(".id-kind"); if (!b) return;
    const k = b.dataset.k;
    if (shown.has(k) && shown.size === 1) return;      // one kind always stays
    if (shown.has(k)) shown.delete(k); else shown.add(k);
    b.setAttribute("aria-pressed", String(shown.has(k)));
    topoDirty = true; updatePulsingFlag();
    if (sel && !shown.has(S.byId.get(sel).kind)) select(null);
    if (!userMoved) fit(true);
    renderCard(); kick();
  });

  // ------------------------------------------------------------ how to read it
  $("howto").innerHTML = `<h2>How to read the map</h2><p class="lede">${esc(LEDE)}</p><ul>
    <li><i class="sw wade"></i><span><b>Wade's ideas</b>, in his ink: each one his own words name.</span></li>
    <li><i class="sw page"></i><span><b>The page's ideas</b>: a code, a philosophy or a line the book states, shown once his words point to it.</span></li>
    <li><i class="sw thinker"></i><span><b>Thinkers and terms</b> he brings in from philosophy.</span></li>
    <li><i class="ln faint"></i><span>A thread: one of his paragraphs names both. The more paragraphs, the stronger.</span></li>
    <li><i class="ln"></i><span>A bright thread: he named both in one breath, in one sentence or clause.</span></li>
    <li><i class="glow"></i><span>A glow: new at the chapter on screen.</span></li></ul>
    <p>Size is how many of his paragraphs name an idea. Nothing on this map comes from anywhere but his notes, and each link points to his own words.</p>`;
  $("help").addEventListener("click", () => {
    const open = $("howto").hidden;
    $("howto").hidden = !open; $("help").setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("click", (e) => {
    if (!$("howto").hidden && !e.target.closest("#howto, #help")) { $("howto").hidden = true; $("help").setAttribute("aria-expanded", "false"); }
  });

  // ------------------------------------------------------------ the card
  const card = $("card"), body = $("cardbody"), peek = $("peek");
  const noteCovers = new Set();
  for (const n of (D.notes || [])) if (n.h <= CAP) for (const c of n.covers) noteCovers.add(c);
  // the journal's own way to a paragraph: Read Along at the chapter after which he wrote it
  const paraUrl = (p) => (noteCovers.has(p.u.id) || p.u.h === p.h ? `journal.html?mode=read&at=${units[p.h].id}#${p.id}` : `journal.html?at=${units[p.h].id}#${p.id}`);
  const chip = (nd, extra = "", cls = "") => `<button type="button" class="id-chip ${cls}" data-id="${nd.id}">${sw(nd.kind)}${esc(nd.name)}${extra}</button>`;
  const codexOf = (nd) => { const e = nd.codex && P.entityById[nd.codex]; return e && e.h <= h ? e : null; };

  let cardTab = "words";
  let clampRaf = 0, restRaf = 0, restTimer = 0, cardGen = 0;
  function cancelCardWork() {
    cardGen += 1;
    if (clampRaf) { cancelAnimationFrame(clampRaf); clampRaf = 0; }
    if (restRaf) { cancelAnimationFrame(restRaf); restRaf = 0; }
    if (restTimer) { clearTimeout(restTimer); restTimer = 0; }
  }
  function renderCard(skipCarry = false) {
    cancelCardWork();
    if (sel && S.byId.get(sel)) ideaCard(S.byId.get(sel), skipCarry);
    else listCard();
    drawPeek();
  }
  function drawPeek() {
    const nd = sel && S.byId.get(sel);
    const caret = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 15l6-6 6 6"/></svg>`;
    peek.innerHTML = nd ? `${sw(nd.kind)}<b>${esc(nd.name)}</b><span>${esc(plural(nd.n, "paragraph"))}</span><span class="go">${sheetOpen ? "Close" : "Open"}${caret}</span>`
      : `<b>${esc(plural(S.nodes.length, "idea"))}</b><span>as of ${esc(short(h))}</span><span class="go">${sheetOpen ? "Close" : "Browse"}${caret}</span>`;
    peek.setAttribute("aria-expanded", String(sheetOpen));
  }
  function listCard() {
    const byKind = (k) => S.nodes.filter((n) => n.kind === k);
    const counts = { wade: byKind("wade").length, page: byKind("page").length, thinker: byKind("thinker").length };
    if (!counts[tab]) tab = ["wade", "page", "thinker"].find((k) => counts[k]) || "wade";
    const fresh = S.nodes.filter((n) => n.isNew && shown.has(n.kind));
    const grew = S.nodes.filter((n) => !n.isNew && n.added && shown.has(n.kind));
    const step = S.step;
    body.innerHTML = `<p class="id-kick">${esc(kickAt(h))}</p>
      <h2>${S.nodes.length ? esc(plural(S.nodes.length, "idea")) : "No ideas yet"}</h2>
      <p class="id-intro">${S.nodes.length ? `From ${esc(plural(S.paraCount, "paragraph"))} of Wade's notes. Choose one to read what he wrote.` : "Wade's ideas start with his notes."}</p>
      ${step === h && (fresh.length || grew.length) ? `<section class="id-sec"><h3>His note after ${esc(short(h))}</h3>
        ${fresh.length ? `<div class="id-chips">${fresh.map((n) => chip(n, "", "new")).join("")}</div>` : ""}
        ${grew.length ? `<p class="id-intro" style="margin-top:10px">He came back to ${grew.length === 1 ? "one more" : grew.length}:</p><div class="id-chips" style="margin-top:6px">${grew.map((n) => chip(n, `<small>+${n.added}</small>`)).join("")}</div>` : ""}</section>` : ""}
      ${S.nodes.length ? `<div class="id-tabs" role="tablist" aria-label="Kinds of idea">${["wade", "page", "thinker"].map((k) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${tab === k}"${counts[k] ? "" : " disabled"}>${esc(KIND[k].tab)} ${counts[k]}</button>`).join("")}</div>
      <ul class="id-list" role="tabpanel">${byKind(tab).map((n) => `<li class="${n.isNew ? "new" : ""}"><button type="button" data-id="${n.id}">${sw(n.kind)}
        <span class="nm">${esc(n.name)}<small>${n.kind === "page" ? `On the page at ${esc(P.unitById[n.cite].short)} · ` : ""}first after ${esc(short(n.first))}</small></span><span class="ct" title="${esc(plural(n.n, "paragraph"))}">${n.n}</span></button></li>`).join("")}</ul>` : ""}`;
  }
  const INITIAL_PARAS = 4;
  function ideaCard(nd, skipCarry = false) {
    const gen = cardGen;
    const items = M.parasOf(X, nd.id, h);
    const meets = M.meets(S, nd.id).filter((m) => shown.has(m.node.kind));
    const group = (k) => meets.filter((m) => m.node.kind === k);
    const cx = codexOf(nd);
    const kick = nd.kind === "page" ? `On the page · ${P.unitById[nd.cite].short}` : KIND[nd.kind].one;
    const chips = (list, label) => list.length ? `<section class="id-sec"><h3>${label} <small>${list.length}</small></h3>
      <div class="id-chips">${list.map((m) => chip(m.node, `<small>${m.n}</small>`, m.close ? "close" : "")).join("")}</div></section>` : "";
    const pages = group("page");
    const pageRow = (m) => { const e = codexOf(m.node);
      return `<li>${chip(m.node, `<small>${m.n}</small>`, m.close ? "close" : "")}<p>${m.node.line}${e ? ` <a class="cx" href="codex.html#${esc(e.id)}">${esc(e.name)} in the Codex →</a>` : ""}</p></li>`; };
    if (!meets.length) cardTab = "words";
    const headItems = cardTab === "words" && items.length > INITIAL_PARAS ? items.slice(0, INITIAL_PARAS) : items;
    const tailItems = cardTab === "words" && items.length > INITIAL_PARAS ? items.slice(INITIAL_PARAS) : null;
    body.innerHTML = `<button type="button" class="id-back" data-back>${P.icon("back", "ico")}All ideas</button>
      <p class="id-kick ${nd.kind}">${esc(kick)}</p>
      <h2 class="${nd.kind}">${esc(nd.name)}</h2>
      ${nd.kind === "page" ? `<div class="id-line">${nd.line}<div class="src">What the page says${cx ? `<a href="codex.html#${esc(cx.id)}">${esc(cx.name)} in the Codex →</a>` : ""}</div></div>` : ""}
      <ul class="id-stats">
        <li><b data-roll="${nd.n}">${nd.n}</b><span>${nd.n === 1 ? "paragraph of his" : "paragraphs of his"}</span></li>
        <li><b>${esc(short(nd.first))}</b><span>first came up</span></li>
        ${nd.last !== nd.first ? `<li><b>${esc(short(nd.last))}</b><span>latest${nd.added ? ` · ${nd.added} new here` : ""}</span></li>` : ""}
      </ul>
      <div class="id-tabs" role="tablist" aria-label="About ${esc(nd.name)}">
        <button type="button" role="tab" data-ctab="words" aria-selected="${cardTab === "words"}">In his words ${items.length}</button>
        <button type="button" role="tab" data-ctab="meets" aria-selected="${cardTab === "meets"}"${meets.length ? "" : " disabled"}>What it meets ${meets.length}</button>
      </div>
      <div role="tabpanel">${cardTab === "words" ? `<div class="id-paras">${headItems.map((x) => paraBlock(x)).join("")}</div>`
        : `${pages.length ? `<section class="id-sec"><h3>The page's ideas <small>${pages.length}</small></h3><ul class="id-pages">
            ${pages.slice(0, 5).map(pageRow).join("")}</ul>${pages.length > 5 ? `<button type="button" class="id-more" data-pages>Show all ${pages.length}</button>` : ""}</section>` : ""}
          ${chips(group("wade"), "Wade's ideas")}${chips(group("thinker"), "Thinkers and terms")}
          <p class="id-intro">Each shares at least one of his paragraphs with ${esc(nd.name)}; the number is how many. A gold edge: he named the two in one breath.</p>`}</div>`;
    if (cardTab === "words") {
      body.querySelectorAll(".id-para").forEach((el) => markPointer(el, el.dataset.w));
      clampParas();
      if (tailItems) {
        // Append below-the-fold paragraphs after the selection frame paints so tapping a big
        // idea responds immediately without laying out dozens of off-screen paragraphs in frame 1.
        const curH = h;
        restRaf = requestAnimationFrame(() => {
          restRaf = requestAnimationFrame(() => {
            restRaf = 0;
            if (gen !== cardGen) return;
            const host = body.querySelector(".id-paras");
            if (!host) return;
            const tpl = document.createElement("template");
            tpl.innerHTML = tailItems.map((x) => paraBlock(x)).join("");
            tpl.content.querySelectorAll(".id-para").forEach((el) => markPointer(el, el.dataset.w));
            P.carry(curH, tpl.content);
            const newClamps = [...tpl.content.querySelectorAll(".jr-clamp")];
            host.appendChild(tpl.content);
            clampList(newClamps);
          });
        });
      }
    }
    body.querySelector("[data-pages]")?.addEventListener("click", (e) => {
      e.currentTarget.previousElementSibling.innerHTML = pages.map(pageRow).join("");
      e.currentTarget.remove(); P.carry(h, body);
    });
    if (!skipCarry) P.carry(h, body);
  }
  function paraBlock({ link, para, also }) {
    const it = para.item;
    const on = (it.on || [para.u.id]).map((u) => P.unitById[u]).filter(Boolean);
    const others = also.map((o) => S.byId.get(o.i)).filter((n) => n && shown.has(n.kind)).sort(M.order);
    return `<article class="id-para" data-w="${esc(link.w)}">
      <p class="pk"><span>Wade · after ${esc(short(para.h))}</span><span class="on">on ${esc(on.map((u) => u.short).join(", "))}</span>${para.h === h ? '<span class="nw">New</span>' : ""}<a href="${esc(paraUrl(para))}">Read along →</a></p>
      <div class="jr-clamp">${it.html.replace(/ id="[^"]*"/, "")}</div>
      ${others.length ? `<p class="also">Also: ${others.map((n) => chip(n)).join("")}</p>` : ""}</article>`;
  }
  // light the words that name it, inside his own words (never the book's line)
  const fold = (s) => s.replace(/[‘’]/g, "'").replace(/[“”„]/g, '"').toLowerCase();
  function markPointer(el, w) {
    const quote = el.querySelector("blockquote");
    const scope = quote.querySelector(".wv") || quote;
    const nodes = [], walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    let text = "";
    while (walker.nextNode()) { nodes.push([walker.currentNode, text.length]); text += walker.currentNode.nodeValue; }
    // the same folding as the build: spaces collapsed, quotes straightened, case ignored
    const folded = fold(text);
    const useFast = folded.length === text.length;
    const src = useFast ? folded : text;
    const len = src.length;
    const map = new Int32Array(len);
    const chars = [];
    let outLen = 0, lastSpace = true;
    for (let i = 0; i < len; i++) {
      const cc = src.charCodeAt(i);
      const isSp = cc <= 32 || cc === 160 || (cc >= 8192 && cc <= 8202) || cc === 8232 || cc === 8233 || cc === 12288;
      if (isSp) {
        if (!lastSpace) { chars.push(" "); map[outLen++] = i; lastSpace = true; }
      } else {
        chars.push(useFast ? src[i] : fold(src[i]));
        map[outLen++] = i;
        lastSpace = false;
      }
    }
    const flat = chars.join("");
    const needle = fold(w.replace(/\s+/g, " ").trim());
    const at0 = flat.indexOf(needle);
    if (at0 < 0) return;
    const s = map[at0], e = map[at0 + needle.length - 1] + 1;
    const pos = (n) => { for (let i = nodes.length - 1; i >= 0; i--) if (nodes[i][1] <= n) return [nodes[i][0], n - nodes[i][1]]; return [nodes[0][0], 0]; };
    const range = document.createRange();
    range.setStart(...pos(s)); range.setEnd(...pos(e));
    const mark = document.createElement("mark");
    try { mark.append(range.extractContents()); range.insertNode(mark); } catch (_) { /* leave it unmarked */ }
  }
  // 3-pass batch: reads, then scrollTop writes (while layout is still clean), then DOM/class writes,
  // collapsing N paragraph layouts into 1
  function clampList(els) {
    if (!els || !els.length) return;
    const plan = new Array(els.length);
    // Pass 1: reads only (1 layout)
    for (let i = 0; i < els.length; i++) {
      const c = els[i], ch = c.clientHeight, fits = c.scrollHeight <= ch + 40;
      if (fits) { plan[i] = { c, fits: true, scrollTop: -1 }; continue; }
      const mark = c.querySelector("mark");
      let scrollTop = -1;
      if (mark) {
        const top = mark.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop;
        if (top + mark.offsetHeight > ch - 60) scrollTop = Math.max(0, top - ch * 0.38);
      }
      plan[i] = { c, fits: false, mark, scrollTop };
    }
    // Pass 2: scrollTop writes only (layout still clean -> 0 forced layouts)
    for (let i = 0; i < plan.length; i++) {
      const p = plan[i];
      if (p.scrollTop >= 0) p.c.scrollTop = p.scrollTop;
    }
    // Pass 3: classList + button insertions only (0 forced layouts)
    for (let i = 0; i < plan.length; i++) {
      const p = plan[i], c = p.c;
      if (p.fits) { c.classList.add("fits"); continue; }
      if (p.scrollTop >= 0) c.classList.add("mid");
      const mark = p.mark;
      const window_ = () => {
        if (!mark) return;
        const top = mark.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop;
        if (top + mark.offsetHeight > c.clientHeight - 60) { c.scrollTop = Math.max(0, top - c.clientHeight * 0.38); c.classList.add("mid"); }
      };
      const b = document.createElement("button");
      b.type = "button"; b.className = "jr-more"; b.textContent = "Keep reading"; b.setAttribute("aria-expanded", "false");
      b.addEventListener("click", () => {
        const open = !c.classList.contains("open");
        c.classList.toggle("open", open); b.textContent = open ? "Show less" : "Keep reading"; b.setAttribute("aria-expanded", String(open));
        if (open) { c.classList.remove("mid"); c.scrollTop = 0; } else window_();
      });
      c.after(b);
    }
  }
  function clampParas() {
    if (clampRaf) cancelAnimationFrame(clampRaf);
    clampRaf = requestAnimationFrame(() => {
      clampRaf = 0;
      clampList(body.querySelectorAll(".id-para .jr-clamp"));
    });
  }
  body.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest("[data-back]")) { select(null); return; }
    const ct = t.closest("[data-ctab]");
    if (ct) { cardTab = ct.dataset.ctab; renderCard(); body.querySelector(`[data-ctab="${cardTab}"]`)?.focus(); return; }
    const tb = t.closest("[data-tab]");
    if (tb) { tab = tb.dataset.tab; listCard(); body.querySelector(`[data-tab="${tab}"]`)?.focus(); return; }
    const more = t.closest("[data-more]");
    if (more) { more.previousElementSibling.classList.remove("clamped"); more.remove(); return; }
    const b = t.closest("[data-id]");
    if (b) select(b.dataset.id, { from: "card" });
  });
  peek.addEventListener("click", () => setSheet(!sheetOpen));
  function setSheet(open, refocus = true) {
    sheetOpen = open && isPhone;
    card.classList.toggle("open", sheetOpen);
    drawPeek();
    if (refocus && sel) focusNode(sel);
  }

  function select(id, opts = {}) {
    const next = id && S.byId.get(id) && shown.has(S.byId.get(id).kind) ? id : null;
    if (next !== sel) cardTab = "words";
    sel = next;
    hover = null; hideTip();
    topoDirty = true;
    // Reset scroll position BEFORE writing new card HTML so scrollTop = 0 doesn't force a layout
    // of the newly inserted paragraphs synchronously inside select()
    if (body.scrollTop) body.scrollTop = 0;
    renderCard();
    if (isPhone) { if (sel) setSheet(true, false); else if (opts.from !== "map") setSheet(sheetOpen, false); else drawPeek(); }
    if (sel) focusNode(sel);
    address();
    kick();
  }
  // bring an idea into the open part of the map (on a phone, above the sheet)
  function focusNode(id) {
    const p = (to.size ? to : M.posAt(L, h)).get(id); if (!p) return;
    const R = room();
    const [sx, sy] = toScreen(p.x, p.y);
    const inside = sx > R.l + 40 && sx < R.r - 40 && sy > R.t + 20 && sy < R.b - 30;
    if (inside) return;
    const cxT = p.x - ((R.l + R.r) / 2 - W / 2) / cam.k, cyT = p.y - ((R.t + R.b) / 2 - H / 2) / cam.k;
    moveCam({ x: cxT, y: cyT, k: cam.k }, true);
  }

  // ------------------------------------------------------------ the dock
  const orbs = $("orbs");
  const stepSet = new Set(steps);
  const partStart = new Set(units.slice(1, CAP + 1).filter((u, i) => u.part && u.part !== units[i].part).map((u) => u.h));
  orbs.innerHTML = units.slice(0, CAP + 1).map((u) => {
    const lbl = P.unitLabel(u), has = stepSet.has(u.h);
    return `<button type="button" class="id-tick${partStart.has(u.h) ? " part" : ""}" data-h="${u.h}" aria-pressed="false" tabindex="-1" aria-label="${esc(has ? `${lbl}, a note from Wade` : lbl)}">${has ? '<span class="notch" aria-hidden="true"></span>' : ""}
      <span class="orb${u.kind === "interlude" ? " il" : ""}" style="--c:${P.unitColor(u)}"></span><small>${esc(u.kind === "chapter" ? String(u.n) : u.kind === "interlude" ? u.short : u.label.slice(0, 3))}</small></button>`;
  }).join("");
  const tickEls = new Array(CAP + 1);
  orbs.querySelectorAll(".id-tick").forEach((b) => { tickEls[Number(b.dataset.h)] = b; });
  let activeTickH = -1, dockScrollRaf = 0;

  orbs.addEventListener("click", (e) => { const b = e.target.closest(".id-tick"); if (b) { stop(); go(Number(b.dataset.h)); } });
  orbs.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault(); stop();
    go(Math.max(0, Math.min(CAP, h + (e.key === "ArrowRight" ? 1 : -1))));
    tickEls[h]?.focus();
  });
  const prevStep = () => { for (let i = steps.length - 1; i >= 0; i--) if (steps[i] < h) return steps[i]; };
  const nextStep = () => { for (let i = 0; i < steps.length; i++) if (steps[i] > h) return steps[i]; };
  $("prev").addEventListener("click", () => { stop(); const s = prevStep(); go(s ?? 0); });
  $("next").addEventListener("click", () => { stop(); const s = nextStep(); go(s ?? CAP); });
  const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
  $("play").innerHTML = PLAY;
  $("play").addEventListener("click", () => (playing ? stop() : play()));
  function play() {
    if (!steps.length) return;
    const start = h >= steps[steps.length - 1] || h < steps[0] ? steps[0] : nextStep() ?? steps[0];
    playing = true; $("play").innerHTML = PAUSE; $("play").setAttribute("aria-label", "Pause");
    select(null);
    go(start);
    const tickPlay = () => {
      if (!playing) return;
      const s = nextStep();
      if (s === undefined) { stop(); return; }
      go(s);
      playing = setTimeout(tickPlay, RM ? 1600 : 2400);
    };
    playing = setTimeout(tickPlay, RM ? 1600 : 2400);
  }
  function stop() {
    if (playing && playing !== true) clearTimeout(playing);
    playing = null; $("play").innerHTML = PLAY; $("play").setAttribute("aria-label", "Play the notes in order");
  }

  function drawDock() {
    const u = units[h];
    const word = u.kind !== "chapter";
    $("at").innerHTML = `<span class="numeral${word ? " word" : ""}" style="--c:${P.unitColor(u)}">${esc(word ? u.short : String(u.n))}</span>
      <span class="t"><b>${esc(P.unitTitle(u))}</b><span>${esc(u.label)}${u.pov.length ? ` · ${esc(u.pov.map(P.entName).join(" & "))}` : ""}</span></span>`;
    let fresh = 0, touched = 0;
    const nodes = S.nodes;
    for (let i = 0; i < nodes.length; i++) { if (nodes[i].isNew) fresh++; if (nodes[i].added) touched++; }
    $("cap").innerHTML = !nodes.length ? (steps.length ? "Before Wade's first notes" : "No notes from Wade yet")
      : S.step === h ? `<span class="cap-long">Wade's note · </span>${esc(plural(touched, "idea"))}${fresh ? `, ${fresh} new` : ""}`
      : `No note here · as of ${esc(short(S.step))}`;
    if (activeTickH !== h) {
      const prevEl = tickEls[activeTickH];
      if (prevEl) { prevEl.setAttribute("aria-pressed", "false"); prevEl.tabIndex = -1; }
      const nextEl = tickEls[h];
      if (nextEl) { nextEl.setAttribute("aria-pressed", "true"); nextEl.tabIndex = 0; }
      activeTickH = h;
    }
    const t = tickEls[h];
    if (t) {
      if (dockScrollRaf) cancelAnimationFrame(dockScrollRaf);
      dockScrollRaf = requestAnimationFrame(() => {
        dockScrollRaf = 0;
        const r = t.offsetLeft - orbs.clientWidth / 2 + t.offsetWidth / 2;
        orbs.scrollTo({ left: r, behavior: RM ? "auto" : "smooth" });
      });
    }
    $("prev").disabled = h <= 0; $("next").disabled = h >= CAP;
    $("play").disabled = !steps.length;
  }
  function drawEmpty() {
    const e = $("empty");
    if (S.nodes.length) { e.hidden = true; return; }
    const first = steps[0];
    e.hidden = false;
    e.innerHTML = first !== undefined
      ? `<strong>Not yet</strong>Wade's ideas begin with his first notes, written after ${esc(P.unitLabel(units[first]))}.<br><button type="button" class="cta" id="to-first">Go to ${esc(short(first))}</button>`
      : `<strong>Not yet</strong>Wade's ideas begin with his notes, and none come before your bookmark.`;
    $("to-first")?.addEventListener("click", () => go(first));
  }

  // ------------------------------------------------------------ the chapter on screen
  let lastCarriedH = null;
  function address() {
    const p = new URLSearchParams(location.search);
    if (h < CAP) p.set("at", units[h].id); else p.delete("at");
    const s = p.toString().replace(/%3A/gi, ":");
    history.replaceState(history.state, "", `${location.pathname}${s ? `?${s}` : ""}${sel ? `#${sel}` : ""}`);
    const carryH = h < CAP ? h : CAP;
    if (carryH !== lastCarriedH) {
      lastCarriedH = carryH;
      P.carry(carryH);
    }
  }
  function go(nh, first = false) {
    nh = Math.max(0, Math.min(CAP, nh));
    const was = h;
    h = nh;
    S = M.at(X, h);
    geomCache.clear();
    // eased from what's on screen to where this chapter has everyone
    from = new Map();
    for (const [id, d] of disp) if (d.a > 0.5) from.set(id, { x: d.x, y: d.y });
    const rawTo = M.posAt(L, h);
    to = new Map();
    for (const [id, p] of rawTo) if (S.byId.has(id)) to.set(id, p);
    if (first || RM) { from = new Map(to); tweenT = 1; } else { tweenT = 0; tweenStart = performance.now(); }
    dispDirty = true; topoDirty = true;
    drawIn = first || RM ? 1 : 0; drawStart = performance.now() + 250;
    if (sel && !S.byId.has(sel)) sel = null;
    updatePulsingFlag();
    mastKick.textContent = kickAt(h);
    sky.setAttribute("aria-label", S.nodes.length ? `A map of ${plural(S.nodes.length, "idea")} from Wade's notes, ${kickAt(h).toLowerCase()}. The list beside it names them all.` : "The map of ideas, empty at this chapter");
    drawKey();
    if (first) measureChrome();
    const willCarryAll = (h < CAP ? h : CAP) !== lastCarriedH;
    renderCard(willCarryAll);
    drawDock(); drawEmpty();
    userMoved = false;
    fit(!first && was !== nh);
    address();
    kick();
  }

  addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!$("howto").hidden) { $("howto").hidden = true; $("help").setAttribute("aria-expanded", "false"); return; }
    if (sel) select(null); else if (sheetOpen) setSheet(false);
  });
  addEventListener("scroll", updateSkyRect, { passive: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) kick(); else clearTimeout(timer); });
  new ResizeObserver(() => resize()).observe(map);
  if (window.IntersectionObserver) new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; if (onScreen) schedule(); else clearTimeout(timer); }).observe(sky);

  const ready = document.fonts
    ? Promise.all([document.fonts.load("400 16px Fell"), document.fonts.load("italic 400 16px Fell"), document.fonts.ready])
    : Promise.resolve();
  const wanted = decodeURIComponent(location.hash.slice(1));
  resize();
  go(h, true);
  if (wanted && S.byId.has(wanted)) select(wanted);
  if (!namesReady) {
    const onFonts = () => { if (namesReady) return; namesReady = true; widths.clear(); kick(); };
    ready.then(onFonts, onFonts);
    setTimeout(onFonts, 400);
  }
  // for the checks in tools/shots/rig/ideas.mjs
  sky.ideas = { state: () => ({ h, sel, shown: [...shown], tall, nodes: S.nodes.map((n) => n.id), placed, labels: drawn, buttons: buttons(), cam: { ...cam } }), go, select };
});
