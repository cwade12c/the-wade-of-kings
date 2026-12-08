/* Dispatch #012 · The Field: a Rosharan studio where spren come to what you do.

   Nothing here places a spren. Every tool makes a change the book says draws one (a drawing,
   music, a fire, a wound, a fear, rain), and the spren arrive by their own rules. A kind comes
   only once the book has shown it at the reader's bookmark (P.sprenAt), and every tool and
   ground waits for the chapter it comes from. Book lines in SAY carry their units.

   Layers: a static ground (rebuilt on resize), an ink layer (charcoal, smudges, lacquer, redrawn
   from the stroke list), then live props, spren and effects on the one visible canvas. One
   requestAnimationFrame loop runs only while the tab is showing and the stage is on screen. */
(() => {
  "use strict";
  const P = window.P;
  if (!P || !P.data || !P.sprenGlow) return;
  const $ = (id) => document.getElementById(id);
  const stage = $("stage"), cv = $("cv");
  if (!stage || !cv) return;

  // ------------------------------------------------------------------ the horizon
  const LIM = P.limit();
  const hOf = (id) => (P.unitById[id] ? P.unitById[id].h : Infinity);
  const at = (id) => hOf(id) <= LIM;
  const REG = Object.fromEntries(P.sprenAt(LIM).map((r) => [r.id, r]));
  const seen = (k) => !!REG[k] && REG[k].tier === "seen";
  const RM = P.reducedMotion;

  const TAU = Math.PI * 2;
  const rnd = Math.random, R = (a, b) => a + rnd() * (b - a);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const ease = (x) => x * x * (3 - 2 * x);
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  const mix = (a, b, t) => { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); const ch = (s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; };
  function seeded(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const glow = (c, x, y, r, col, a = 1, hard = 0) => { if (a <= 0.004 || r <= 0.2) return; c.globalAlpha = a > 1 ? 1 : a; c.drawImage(P.sprenGlow(col, hard), x - r, y - r, r * 2, r * 2); };
  const add = (c) => { c.globalCompositeOperation = "lighter"; };
  const over = (c) => { c.globalCompositeOperation = "source-over"; };

  // ------------------------------------------------------------------ the book's lines
  // Shown in the whisper bar once each, only at or past their unit. Every one is checked word
  // for word against its unit by tools/shots/rig/spren-field.mjs.
  const SAY = {
    shinovar: { t: "With a start, Rysn realized she couldn’t see any spren. Not a one. No windspren, no lifespren, nothing.", c: "wok:i4" },
    shingrass: { t: "stubbornly refusing to withdraw, even at the strongest of gusts.", c: "wok:i4" },
    grass: { t: "each individual stalk withdrawing into a pinprick hole in the stone.", c: "wok:2" },
    rockbud: { t: "a rockbud hastily withdrawing its vines as he touched them.", c: "wok:6" },
    lacquer: { t: "She would have to lacquer the page with plytree sap to set the charcoal and protect it from smudges.", c: "wok:7" },
    sand: { t: "The sand hopped and bounced, like tiny insects dropped onto something hot.", c: "wok:33" },
    Kholinar: { t: "The pattern in the sand looked exactly like Kholinar.", c: "wok:33" },
    Vedenar: { t: "“Vedenar,” he said.", c: "wok:33" },
    "Thaylen City": { t: "“Thaylen City,” he said", c: "wok:33" },
    Akinah: { t: "“Akinah. Shallan, proof of the Almighty’s existence is in the very cities we live in. Look at the perfect symmetry!”", c: "wok:33" },
    elusive: { t: "Sometimes, even the most common types—flamespren, for instance—would refuse to appear.", c: "wok:i5" },
    rock: { t: "I don’t think it’s a spren, Mother. It’s the light. It makes the rock change….", c: "wok:37" },
    knobweed: { t: "Spread it on a wound that’s already infected, and it will still work.", c: "wok:23" },
    migrate: { t: "They began turning away, scurrying in other directions, seeking other wounded.", c: "wok:1" },
    sour: { t: "Elhokar’s lips tightened to a thin line, and the gloryspren faded away.", c: "wok:12" },
    prank: { t: "Windspren often played pranks like that.", c: "wok:2" },
    free: { t: "He pried at the bowl, and it eventually came free.", c: "wok:2" },
    storm34: { t: "thousands upon thousands of windspren zipping before it.", c: "wok:34" },
    storm4: { t: "The time right after a highstorm was when the land was most alive.", c: "wok:4" },
    recharge: { t: "all you had to do was leave it out in a highstorm, and it would recharge", c: "wok:17" },
  };

  // ------------------------------------------------------------------ grounds, tools, kinds
  const GROUNDS = [
    { id: "plateau", name: at("wok:6") ? "Plateau stone" : "Stone", short: "Stone", c: "wok:prelude" },
    { id: "sketchpad", name: "Shallan's sketchpad", short: "Sketchpad", c: "wok:7" },
    { id: "purelake", name: "The Purelake", short: "Purelake", c: "wok:i1" },
    { id: "shinovar", name: "Shinovar grass", short: "Shinovar", c: "wok:i4" },
  ].filter((g) => at(g.c));
  const LAMPS = [
    { id: "diamond", name: "Diamond", col: "#eef6ff", c: "wok:3" },
    { id: "garnet", name: "Garnet", col: "#c45fb8", c: "wok:5" },
    { id: "amethyst", name: "Amethyst", col: "#b993ff", c: "wok:7" },
  ].filter((l) => at(l.c));
  const GEMS = [
    { id: "diamond", name: "Diamond", col: "#eef6ff", c: "wok:3" },
    { id: "sapphire", name: "Sapphire", col: "#5fb0ff", c: "wok:prologue" },
    { id: "ruby", name: "Ruby", col: "#ff5a6e", c: "wok:3" },
    { id: "emerald", name: "Emerald", col: "#46e39c", c: "wok:3" },
    { id: "garnet", name: "Garnet", col: "#c45fb8", c: "wok:5" },
    { id: "amethyst", name: "Amethyst", col: "#b993ff", c: "wok:6" },
  ].filter((g) => at(g.c));
  const IC = {
    sketch: `<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>`,
    music: `<ellipse cx="12" cy="9" rx="7" ry="3"/><path d="M5 9v7c0 1.7 3.1 3 7 3s7-1.3 7-3V9"/><path d="M7 3l3 4M17 3l-3 4"/>`,
    flame: `<path d="M12 21c-3.3 0-6-2.4-6-5.6 0-3.6 3-5.4 3.6-9.4 2.6 1.6 3.4 4 3.2 6 1-.6 1.8-1.8 2-3 1.9 1.6 3.2 3.9 3.2 6.4 0 3.2-2.7 5.6-6 5.6z"/>`,
    surgeon: `<rect x="3.5" y="9" width="17" height="6" rx="3" transform="rotate(-45 12 12)"/><path d="M10.5 10.5l3 3M12 9l-.01.01M15 12l-.01.01M9 12l-.01.01M12 15l-.01.01"/>`,
    hearts: `<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>`,
    spheres: `<circle cx="12" cy="12" r="7.5"/><path d="M12 8l3.2 4-3.2 4-3.2-4z"/>`,
    weather: `<path d="M7 14a4 4 0 1 1 1-7.9A5.5 5.5 0 0 1 18.5 7 3.5 3.5 0 0 1 18 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>`,
  };
  // a sub-tool shows from its unit c, and only once its spren (needs) is seen
  const TOOLS = [
    { id: "sketch", name: "Sketch", subs: [
      { id: "soft", name: "Soft charcoal", c: "wok:7", hint: "Draw. Skill draws creationspren." },
      { id: "hard", name: "Hard charcoal", c: "wok:7", hint: "Fine lines. Closed shapes and curves draw them faster." },
      { id: "smudge", name: "Smudge", c: "wok:7", hint: "Rub the charcoal, or pass a hand through a creationspren." },
      { id: "lacquer", name: "Plytree lacquer", c: "wok:7", hint: "Lacquer strokes so nothing can smudge or wash them away." },
    ] },
    { id: "music", name: "Music", subs: [
      { id: "plate", name: "Kabsal's plate", c: "wok:33", needs: "musicspren", hint: "Tap to set the plate, then bow along its edge. Hold a notch for a pure note." },
      { id: "drum", name: "Drums", c: "wok:prologue", needs: "musicspren", hint: "Tap to drum. Keep a steady beat." },
      { id: "flute", name: "Flute", c: "wok:22", needs: "musicspren", hint: "Drag left and right to play." },
    ] },
    { id: "flame", name: "Flame", subs: [
      { id: "torch", name: "Torch", c: "wok:prologue", needs: "flamespren", hint: "Tap to light a torch. Tap it again to stoke it." },
      { id: "carcass", name: "Greatshell", c: "wok:15", needs: "greatshell-spren", hint: "Tap to lay down a freshly killed greatshell." },
    ] },
    { id: "surgeon", name: "Surgeon", subs: [
      { id: "wound", name: "Wound", c: "wok:1", needs: "painspren", hint: "Drag to cut a wound." },
      { id: "soap", name: "Soap and water", c: "wok:10", needs: "rotspren", hint: "Wash a wound." },
      { id: "oil", name: "Lister's oil", c: "wok:10", needs: "rotspren", hint: "Oil a wound. Stronger than soap." },
      { id: "knobweed", name: "Knobweed sap", c: "wok:23", needs: "rotspren", hint: "Even an infected wound." },
    ] },
    { id: "hearts", name: "Passions", subs: [
      { id: "spear", name: "Spear", c: "wok:prologue", needs: "fearspren", hint: "Drag a spear point toward the ground." },
      { id: "banner", name: "Before battle", c: "wok:6", needs: "anticipationspren", hint: "Press and hold, as men waiting to fight." },
      { id: "clash", name: "Anger", c: "wok:15", needs: "angerspren", hint: "Scrub back and forth, hard." },
      { id: "gemheart", name: "Gemheart", c: "wok:13", needs: "gloryspren", hint: "Tap to raise a gemheart. Tap it again for a sour thought." },
      { id: "laugh", name: "Laughter", c: "wok:14", needs: "laughterspren", hint: "Tap to laugh." },
      { id: "bowl", name: "Empty bowl", c: "wok:2", needs: "hungerspren", hint: "Tap to set down an empty bowl." },
    ] },
    { id: "spheres", name: "Spheres", subs: [
      ...GEMS.map((g) => ({ id: g.id, name: g.name, c: g.c, gem: g, hint: "Tap to set a sphere; drag to move; double-tap to drain or fill it." })),
      { id: "rock", name: "Tien's rock", c: "wok:37", hint: "Set the rock, then bring a sphere around it." },
    ] },
    { id: "weather", name: "Weather", subs: [
      { id: "gust", name: "Gust", c: "wok:2", needs: "windspren", hint: "Swipe to send a gust." },
      { id: "rain", name: at("wok:35") ? "Riddens" : "Drizzle", c: "wok:4", hint: "Drag a drizzle across the ground." },
    ] },
  ].map((t) => Object.assign(t, { subs: t.subs.filter((s) => at(s.c) && (!s.needs || seen(s.needs))) })).filter((t) => t.subs.length);
  // what draws each kind (for Axies's log): its hint, and the tools or grounds that can draw it
  const KINDS = [
    ["creationspren", "Draw with skill", ["sketch"]],
    ["musicspren", "Music; a pure bowed note", ["music"]],
    ["flamespren", "A fire", ["flame"]],
    ["greatshell-spren", "A greatshell, freshly killed", ["flame:carcass"]],
    ["painspren", "A wound", ["surgeon:wound"]],
    ["rotspren", "A wound left dirty", ["surgeon:wound"]],
    ["fearspren", "A spear pointed your way", ["hearts:spear"]],
    ["anticipationspren", "Waiting for battle", ["hearts:banner"]],
    ["angerspren", "Anger", ["hearts:clash"]],
    ["gloryspren", "A triumph", ["hearts:gemheart"]],
    ["laughterspren", "Laughter", ["hearts:laugh"]],
    ["hungerspren", "Hunger", ["hearts:bowl"]],
    ["windspren", "Wind", ["weather:gust", "storm"]],
    ["lifespren", "Rain on growing things", ["weather:rain", "storm"]],
    ["rainspren", "Puddles after rain", ["weather:rain", "storm"]],
    ["riverspren", "Slow, warm water", ["ground:purelake"]],
  ].filter(([k, , via]) => seen(k) && via.some((v) => {
    if (v === "storm") return at("wok:4");
    const [a, b] = v.split(":");
    if (a === "ground") return GROUNDS.some((g) => g.id === b);
    const t = TOOLS.find((x) => x.id === a);
    return t && (!b || t.subs.some((s) => s.id === b));
  })).map(([k, hint]) => ({ k, hint }));
  const PAL = Object.fromEntries(Object.values(REG).map((r) => [r.id, r.palette]));

  // ------------------------------------------------------------------ state
  const S = {
    W: 0, H: 0, s: 1, dpr: 1, t: 0,
    ground: GROUNDS.some((g) => g.id === "sketchpad") ? "sketchpad" : "plateau",
    lamp: LAMPS.length ? LAMPS[0].id : null,
    tool: TOOLS.length ? TOOLS[0].id : null, sub: {},
    strokes: [], props: [], agents: [], fx: [], gusts: [],
    meter: 0, lastInk: -99, storm: null, undo: [],
    logged: new Set(), told: new Set(), mute: false, active: true, onScreen: true,
    world: null, still: 0,
  };
  TOOLS.forEach((t) => { S.sub[t.id] = t.subs[0].id; });
  try { (JSON.parse(localStorage.getItem("palanaeum.spren.logged") || "[]") || []).forEach((k) => KINDS.some((x) => x.k === k) && S.logged.add(k)); } catch (e) { /* storage off */ }
  try { S.mute = localStorage.getItem("palanaeum.spren.mute") === "1"; } catch (e) { /* storage off */ }
  const toolOf = () => TOOLS.find((t) => t.id === S.tool);
  const subOf = () => { const t = toolOf(); return t && t.subs.find((s) => s.id === S.sub[t.id]); };

  // ------------------------------------------------------------------ sound
  // A sprite of short openly licensed recordings (sound.js, field.m4a; tools/score/spren.py).
  const SND = window.HC_SOUND || null;
  let actx = null, abuf = null, master = null, loading = false;
  function audioUp() {
    if (!SND || actx || loading) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    loading = true;
    actx = new AC();
    master = actx.createGain(); master.gain.value = S.mute ? 0 : 0.9; master.connect(actx.destination);
    fetch(SND.src).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => actx.decodeAudioData(b, ok, no))).then((buf) => { abuf = buf; }).catch(() => { abuf = null; });
  }
  function play(alias, o = {}) {
    if (!abuf || S.mute || !S.active) return null;
    const sp = SND.sprites[alias];
    if (!sp) return null;
    if (actx.state === "suspended") actx.resume();
    const src = actx.createBufferSource(), g = actx.createGain();
    src.buffer = abuf; src.playbackRate.value = o.rate || 1;
    g.gain.value = o.gain ?? 1;
    let node = g;
    if (actx.createStereoPanner && o.pan !== undefined) { const pn = actx.createStereoPanner(); pn.pan.value = clamp(o.pan, -1, 1); g.connect(pn); node = pn; }
    src.connect(g); node.connect(master);
    if (o.loop) { src.loop = true; src.loopStart = sp[0] + 0.05; src.loopEnd = sp[0] + sp[1] - 0.05; src.start(0, sp[0]); }
    else src.start(0, sp[0], sp[1]);
    return { src, g, set(rate, gain) { if (rate) src.playbackRate.setTargetAtTime(rate, actx.currentTime, 0.05); if (gain !== undefined) g.gain.setTargetAtTime(gain, actx.currentTime, 0.06); }, stop() { try { g.gain.setTargetAtTime(0, actx.currentTime, 0.08); src.stop(actx.currentTime + 0.4); } catch (e) { /* done */ } } };
  }
  const loops = {};
  function loopOn(alias, rate, gain) {
    if (!loops[alias]) loops[alias] = play(alias, { loop: true, rate, gain: 0 });
    if (loops[alias]) loops[alias].set(rate, gain);
  }
  function loopOff(alias) { if (loops[alias]) { loops[alias].stop(); delete loops[alias]; } }
  const allLoopsOff = () => Object.keys(loops).forEach(loopOff);

  // ------------------------------------------------------------------ whispers and toasts
  const wq = $("wq"), toastEl = $("toast");
  let wTimer = 0, tTimer = 0;
  const unitShort = (id) => (P.unitById[id] ? P.unitById[id].short : id);
  function whisper(text, c, who) {
    if (c && !at(c)) return;
    wq.classList.add("fade");
    clearTimeout(wTimer);
    wTimer = setTimeout(() => {
      const q = text.startsWith("“") ? text : `“${text}”`;
      wq.innerHTML = `<b>${P.esc(q)}</b><span class="who">${who ? P.esc(who) + " · " : ""}${c ? `<a class="cite" href="../../journal.html#${P.unitAnchor(c)}">${P.esc(unitShort(c))}</a>` : ""}</span>`;
      wq.classList.remove("fade");
    }, 260);
  }
  function say(key, who) { if (S.told.has(key)) return; const l = SAY[key]; if (!l || !at(l.c)) return; S.told.add(key); whisper(l.t, l.c, who); }
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add("on"); clearTimeout(tTimer); tTimer = setTimeout(() => toastEl.classList.remove("on"), 2200); }

  // ------------------------------------------------------------------ the log (Axies's ink)
  const logBtn = $("logbtn"), logEl = $("log");
  function logged(k) {
    if (S.logged.has(k) || !KINDS.some((x) => x.k === k)) return;
    S.logged.add(k);
    try { localStorage.setItem("palanaeum.spren.logged", JSON.stringify([...S.logged])); } catch (e) { /* storage off */ }
    drawLog();
    toast(`Noted: ${REG[k].name}`);
  }
  function drawLog() {
    const n = KINDS.filter((x) => S.logged.has(x.k)).length;
    logBtn.innerHTML = `Observed ${n} of ${KINDS.length}`;
    logBtn.hidden = !KINDS.length;
    logEl.innerHTML = `<button type="button" class="x" aria-label="Close">×</button><h3>Observed here</h3>
      <p class="k">Axies writes his spren on his skin ${at("wok:i5") ? `<a class="cite" href="../../journal.html#${P.unitAnchor("wok:i5")}">${P.esc(unitShort("wok:i5"))}</a>` : ""}. This log is kept in your browser.</p>
      <ul>${KINDS.map((x) => { const on = S.logged.has(x.k), r = REG[x.k]; return `<li class="${on ? "on" : ""}" style="--c:${r.palette[0]}"><span class="m"></span><span><b>${P.esc(r.name)}</b>${on ? ` <a href="?tab=collection#${P.esc(x.k)}" data-col="${P.esc(x.k)}">See in The Collection →</a>` : `<em>${P.esc(x.hint)}</em>`}</span></li>`; }).join("")}</ul>`;
    logEl.querySelector(".x").addEventListener("click", () => openLog(false));
    logEl.querySelectorAll("[data-col]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); openLog(false); if (window.HCTabs) window.HCTabs.pick("collection"); }));
  }
  function openLog(on) { logEl.hidden = !on; logBtn.setAttribute("aria-expanded", String(on)); }
  logBtn.addEventListener("click", () => openLog(logEl.hidden));

  // ------------------------------------------------------------------ spren
  // spawn(kind, fields): a new spren of a kind the book has shown, unless the ground forbids it.
  const CAP = 180;
  function spawn(k, f) {
    if (!seen(k) || S.ground === "shinovar") return null;
    const a = Object.assign({ k, x: 0, y: 0, vx: 0, vy: 0, t: 0, life: Infinity, a: 0, out: false, seed: rnd() * 1000 }, f);
    S.agents.push(a);
    if (S.agents.length > CAP) { const old = S.agents.find((x) => !x.out && !x.keep); if (old) old.out = true; }
    logged(k);
    if (!S.told.has("k:" + k)) {
      S.told.add("k:" + k);
      const r = REG[k], q = r.quotes.find((x) => x.b === "seen") || r.quotes[0];
      if (q) whisper(q.t, q.c);
    }
    return a;
  }
  const count = (k, f) => S.agents.reduce((n, a) => n + (a.k === k && !a.out && (!f || f(a)) ? 1 : 0), 0);
  const release = (f) => S.agents.forEach((a) => { if (!a.out && f(a)) a.out = true; });
  const nearInk = () => { const st = S.strokes.filter((s) => s.kind === "soft" || s.kind === "hard"); return st.length ? st[st.length - 1] : null; };

  // a creationspren copies a shape: a wheel or a table rolls, an urn shatters and mends, the rest hop [wok:7]
  const SHAPES = {
    wheel: Array.from({ length: 17 }, (_, i) => [Math.cos(i / 16 * TAU) * 0.5, Math.sin(i / 16 * TAU) * 0.5]),
    table: [[-0.5, -0.12], [0.5, -0.12], [0.5, -0.02], [0.36, -0.02], [0.36, 0.5], [0.28, 0.5], [0.28, -0.02], [-0.28, -0.02], [-0.28, 0.5], [-0.36, 0.5], [-0.36, -0.02], [-0.5, -0.02], [-0.5, -0.12]],
    urn: [[-0.22, -0.5], [0.22, -0.5], [0.13, -0.38], [0.33, -0.1], [0.3, 0.25], [0.16, 0.5], [-0.16, 0.5], [-0.3, 0.25], [-0.33, -0.1], [-0.13, -0.38], [-0.22, -0.5]],
    nail: [[-0.18, -0.5], [0.18, -0.5], [0.18, -0.42], [0.04, -0.42], [0.04, 0.38], [0, 0.5], [-0.04, 0.38], [-0.04, -0.42], [-0.18, -0.42], [-0.18, -0.5]],
  };
  function classify(pts) {
    if (pts.length < 3) return { mode: "hop", shape: SHAPES.nail };
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, len = 0;
    pts.forEach(([x, y], i) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (i) len += dist(x, y, pts[i - 1][0], pts[i - 1][1]); });
    const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0), gap = dist(pts[0][0], pts[0][1], pts[pts.length - 1][0], pts[pts.length - 1][1]);
    const chord = gap / Math.max(1, len), straight = dist(pts[0][0], pts[0][1], pts[pts.length - 1][0], pts[pts.length - 1][1]) / Math.max(1, len);
    if (gap < 0.22 * Math.max(w, h) && len > 2.2 * Math.max(w, h) && w / h > 0.55 && w / h < 1.8) return { mode: "roll", shape: SHAPES.wheel, kind: "wheel" };
    if (straight > 0.9 && h > 1.6 * w) return { mode: "hop", shape: SHAPES.nail, kind: "nail" };
    if (w > 1.8 * h) return { mode: "roll", shape: SHAPES.table, kind: "table" };
    if (h > 1.15 * w && chord > 0.25) return { mode: "shatter", shape: SHAPES.urn, kind: "urn" };
    // anything else: its own outline, sampled to 24 points and fitted to a unit box
    const n = Math.min(24, pts.length), m = Math.max(w, h), sample = [];
    for (let i = 0; i < n; i++) { const p = pts[Math.round(i * (pts.length - 1) / (n - 1))]; sample.push([(p[0] - (x0 + x1) / 2) / m, (p[1] - (y0 + y1) / 2) / m]); }
    return { mode: "hop", shape: sample, kind: "free" };
  }
  function creation(near, cls) {
    if (count("creationspren") >= 24) return;
    const s = S.s, x = clamp(near[0] + R(-0.16, 0.16) * s, 20, S.W - 20), y = clamp(near[1] + R(-0.12, 0.12) * s, 20, S.H - 20);
    spawn("creationspren", { x, y, x0: x, y0: y, size: s * R(0.045, 0.06), mode: cls.mode, shape: cls.shape, dir: rnd() < 0.5 ? -1 : 1, rot: 0, ph: rnd() * 3, smear: 0 });
  }
  function musicspren(x, y, o = {}) {
    return spawn("musicspren", { x, y, life: o.life || R(2.4, 3.6), rise: o.rise ?? S.s * 0.12, r: S.s * (o.r || 0.03) });
  }

  // ------------------------------------------------------------------ props
  // Placed things. Each push is an undo step; heavy things survive a highstorm.
  function addProp(p, undoable = true) {
    if (p.t === undefined) p.t = 0;
    S.props.push(p);
    if (undoable) pushUndo(() => removeProp(p));
    return p;
  }
  function removeProp(p) {
    const i = S.props.indexOf(p);
    if (i >= 0) S.props.splice(i, 1);
    release((a) => a.anchor === p);
  }
  function pushUndo(fn) { S.undo.push(fn); if (S.undo.length > 10) S.undo.shift(); syncButtons(); }
  const propAt = (x, y, types, r = 0.05) => {
    for (let i = S.props.length - 1; i >= 0; i--) { const p = S.props[i]; if (types.includes(p.type) && dist(x, y, p.x, p.y) < (p.hit || S.s * r)) return p; }
    return null;
  };
  function torch(x, y) {
    if (S.ground === "purelake") { steam(x, y); play("hiss", { gain: 0.6 }); return; }
    const p = addProp({ type: "torch", x, y, lit: true });
    stoke(p);
    play("ignite", { gain: 0.7 });
  }
  function stoke(p) {
    release((a) => a.anchor === p);
    p.elusive = at("wok:i5") && rnd() < 1 / 12;
    if (p.elusive) { say("elusive", "Axies"); return; }
    const n = 6 + Math.floor(rnd() * 9);
    for (let i = 0; i < n; i++) spawn("flamespren", { anchor: p, keep: true, x: p.x, y: p.y, ph: rnd() * TAU, sp: R(1.6, 3), rx: R(0.03, 0.07), ry: R(0.02, 0.05) });
  }
  function douse(p) { if (p.type !== "torch" || !p.lit) return; p.lit = false; release((a) => a.anchor === p); steam(p.x, p.y - S.s * 0.04); play("hiss", { gain: 0.5 }); }
  function steam(x, y) { for (let i = 0; i < 9; i++) S.fx.push({ type: "steam", x: x + R(-8, 8), y, vx: R(-10, 10), vy: R(-40, -20), life: R(1, 1.8), t: 0, r: R(6, 12) }); }

  // wounds and their spren: painspren crawl in and latch [wok:1, wok:16]; rotspren come to a dirty
  // wound [wok:21, wok:27]; washing drives them off [wok:10], knobweed even once infected [wok:23]
  function wound(pts) {
    const p = addProp({ type: "wound", x: pts[0][0], y: pts[0][1], pts, infected: false, clean: false, guard: 0 });
    const mid = pts[Math.floor(pts.length / 2)];
    // a fresh wound draws some of the pain from an older one nearby [wok:1]
    let moved = 0;
    S.agents.forEach((a) => { if (a.k === "painspren" && !a.out && a.anchor && a.anchor !== p && dist(a.anchor.x, a.anchor.y, mid[0], mid[1]) < S.s * 0.38 && rnd() < 0.5) { a.anchor = p; a.target = pts[Math.floor(rnd() * pts.length)]; a.latched = false; moved++; } });
    if (moved) say("migrate");
    const n = 3 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      const ang = rnd() * TAU, d = S.s * R(0.14, 0.24);
      const q = pts[Math.min(pts.length - 1, Math.floor((i + 0.5) / n * pts.length))];
      spawn("painspren", { anchor: p, keep: true, x: clamp(mid[0] + Math.cos(ang) * d, 0, S.W), y: clamp(mid[1] + Math.sin(ang) * d, 0, S.H), target: [q[0] + R(-3, 3), q[1] + R(-3, 3)], delay: R(0, 0.5), sz: R(0.8, 1.2), latched: false });
    }
    play("cut", { gain: 0.5 });
  }
  function infect(p) {
    p.infected = true;
    for (let i = 0; i < 10; i++) { const q = p.pts[Math.floor(rnd() * p.pts.length)]; spawn("rotspren", { anchor: p, keep: true, x: q[0] + R(-6, 6), y: q[1] + R(-6, 6), ox: R(-1, 1), oy: R(-1, 1), ph: rnd() * 10 }); }
  }
  const WASH = { soap: { r: 0.06, life: 9, col: "#cfe6ff" }, oil: { r: 0.08, life: 18, col: "#e8b85a" }, knobweed: { r: 0.1, life: 30, col: "#f4f1e6" } };

  // the sand plate [wok:33]: four notches along its edge, one for each of Kabsal's cities
  const CITIES = [["Kholinar", 0.125], ["Vedenar", 0.375], ["Thaylen City", 0.625], ["Akinah", 0.875]];
  function cityPattern(name, n) {
    const curves = [];
    const poly = (k, r, rot = 0) => Array.from({ length: k + 1 }, (_, i) => [Math.cos(rot + i / k * TAU) * r, Math.sin(rot + i / k * TAU) * r]);
    if (name === "Akinah") [0.12, 0.25, 0.38].forEach((r) => curves.push(poly(48, r)));
    else if (name === "Vedenar") { [0.14, 0.28, 0.42].forEach((r) => curves.push(poly(6, r, Math.PI / 6))); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * TAU / 6; curves.push([[Math.cos(a) * 0.14, Math.sin(a) * 0.14], [Math.cos(a) * 0.42, Math.sin(a) * 0.42]]); } }
    else if (name === "Thaylen City") [[0.44, 0.13], [0.27, 0.08]].forEach(([o, i]) => curves.push(Array.from({ length: 9 }, (_, j) => { const a = -Math.PI / 2 + j * Math.PI / 4, r = j % 2 ? i : o; return [Math.cos(a) * r, Math.sin(a) * r]; })));
    else { // Kholinar: built around the rock formation, its peaks and ridges [wok:33]
      [0.12, 0.22, 0.32, 0.42].forEach((r, k) => curves.push(Array.from({ length: 61 }, (_, i) => { const a = i / 60 * TAU, rr = r * (1 + 0.2 * Math.sin(3 * a + k) + 0.1 * Math.sin(5 * a + 2 * k)); return [Math.cos(a) * rr, Math.sin(a) * rr]; })));
      for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.3; curves.push([[Math.cos(a) * 0.05, Math.sin(a) * 0.05], [Math.cos(a + 0.2) * 0.25, Math.sin(a + 0.2) * 0.25], [Math.cos(a) * 0.45, Math.sin(a) * 0.45]]); }
    }
    const segs = []; let tot = 0;
    curves.forEach((cu) => { for (let i = 1; i < cu.length; i++) { const l = dist(cu[i - 1][0], cu[i - 1][1], cu[i][0], cu[i][1]); segs.push([cu[i - 1], cu[i], l]); tot += l; } });
    const out = [];
    for (let i = 0; i < n; i++) { let d = (i + 0.5) / n * tot, j = 0; while (j < segs.length - 1 && d > segs[j][2]) { d -= segs[j][2]; j++; } const [a, b, l] = segs[j], f = l ? d / l : 0; out.push([a[0] + (b[0] - a[0]) * f + R(-0.006, 0.006), a[1] + (b[1] - a[1]) * f + R(-0.006, 0.006)]); }
    return out;
  }
  function plate(x, y) {
    const size = S.s * 0.3, N = 1200;
    const grains = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { grains[i * 2] = R(-0.47, 0.47); grains[i * 2 + 1] = R(-0.47, 0.47); }
    const p = addProp({ type: "plate", x: clamp(x, size * 0.6, S.W - size * 0.6), y: clamp(y, size * 0.6, S.H - size * 0.6), size, hit: size * 0.6, grains, target: null, city: null, hold: 0, lock: false, bowing: 0, chorus: 0 });
    return p;
  }
  function edgeParam(p, x, y) {
    const h = p.size / 2, lx = x - p.x, ly = y - p.y, band = S.s * 0.05;
    const dx = Math.abs(lx) - h, dy = Math.abs(ly) - h;
    if (Math.max(dx, dy) > band || Math.max(dx, dy) < -band) return null;
    if (dy > dx) return ly < 0 ? (lx + h) / (8 * h) : 0.5 + (h - lx) / (8 * h);
    return lx > 0 ? 0.25 + (ly + h) / (8 * h) : 0.75 + (h - ly) / (8 * h);
  }

  // ------------------------------------------------------------------ the ground
  let groundCv = null, inkCv = null, world = null;
  function buildWorld() {
    const { W, H, s } = S, r = seeded(12);
    const w = { fissures: [], sites: [], buds: [], shale: [], tufts: [], stones: [], fish: [], crem: [], blades: [], river: [] };
    for (let i = 0; i < 5; i++) {
      let x = W * (0.15 + r() * 0.7), y = H * (0.15 + r() * 0.7), a = r() * TAU; const pts = [[x, y]];
      for (let j = 0; j < 14; j++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * s * 0.04; y += Math.sin(a) * s * 0.04; pts.push([x, y]); }
      w.fissures.push(pts);
      [4, 9].forEach((j) => w.sites.push({ x: clamp(pts[j][0], W * 0.08, W * 0.92), y: clamp(pts[j][1], H * 0.08, H * 0.92), wet: 0, rx: s * (0.05 + r() * 0.03), ry: s * (0.022 + r() * 0.013) }));
    }
    const edge = () => { for (;;) { const x = r() * W, y = r() * H; if (Math.abs(x / W - 0.5) > 0.28 || Math.abs(y / H - 0.5) > 0.28) return [x, y]; } };
    for (let i = 0; i < 7; i++) { const [x, y] = edge(); w.buds.push({ x, y, r: s * (0.03 + r() * 0.02), open: 0, want: 0, shut: 0, wet: 0, ph: r() * TAU }); }
    for (let i = 0; i < 3; i++) { const [x, y] = edge(); w.shale.push({ x, y, w: s * (0.1 + r() * 0.06), ph: r() * TAU, wet: 0 }); }
    for (let i = 0; i < 10; i++) { const [x, y] = edge(); w.tufts.push({ x, y, out: 1, ph: r() * TAU }); }
    for (let i = 0; i < 46; i++) w.stones.push({ x: r() * W, y: r() * H, rx: s * (0.02 + r() * 0.05), ry: s * (0.015 + r() * 0.035), a: r() * Math.PI, l: r() });
    for (let i = 0; i < 9; i++) w.fish.push({ x: r() * W, y: r() * H, a: r() * TAU, v: 20 + r() * 25, col: ["#d9a441", "#7fd3e8", "#e86f5a", "#c7d97a"][i % 4] });
    for (let i = 0; i < 6; i++) w.crem.push({ x: r() * W, y: r() * H, a: r() * TAU, col: ["#e05a8a", "#5ad1e0", "#e0c35a"][i % 3] });
    const nb = Math.round(W * H / 900);
    for (let i = 0; i < nb; i++) { const y = H * 0.2 + r() * H * 0.8; w.blades.push({ x: r() * W, y, h: s * (0.03 + r() * 0.05) * (0.5 + 0.7 * (y / H)), ph: r() * TAU, g: r() }); }
    w.blades.sort((a, b) => a.y - b.y);
    world = S.world = w;
  }
  function paintGround() {
    const { W, H, s, dpr } = S;
    groundCv = groundCv || document.createElement("canvas");
    groundCv.width = Math.round(W * dpr); groundCv.height = Math.round(H * dpr);
    const c = groundCv.getContext("2d"), r = seeded(7);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (S.ground === "plateau") {
      const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#18212d"); g.addColorStop(1, "#0f151d");
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 9; i++) { c.globalAlpha = 0.35; c.strokeStyle = i % 2 ? "#1d2836" : "#121a24"; c.lineWidth = s * (0.01 + r() * 0.03); c.beginPath(); const y0 = r() * H; for (let x = -10; x <= W + 10; x += 20) { const y = y0 + Math.sin(x * 0.006 + i) * s * 0.03; x < 0 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); }
      for (let i = 0; i < 2600; i++) { c.globalAlpha = 0.03 + r() * 0.08; c.fillStyle = r() < 0.5 ? "#55667c" : "#05080b"; c.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
      world.fissures.forEach((pts) => {
        c.globalAlpha = 1; c.lineJoin = "round"; c.lineCap = "round";
        c.strokeStyle = "#06090d"; c.lineWidth = s * 0.006; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
        c.globalAlpha = 0.5; c.strokeStyle = "#33435a"; c.lineWidth = 1; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x + 1.4, y + 1.4) : c.moveTo(x + 1.4, y + 1.4))); c.stroke();
      });
      world.buds.forEach((b) => {
        const sh = c.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.4, 0, b.x, b.y, b.r); sh.addColorStop(0, "#4b5463"); sh.addColorStop(1, "#1a2029");
        c.globalAlpha = 1; c.fillStyle = sh; c.beginPath(); c.ellipse(b.x, b.y, b.r, b.r * 0.8, 0, 0, TAU); c.fill();
        c.strokeStyle = "#0a0e13"; c.lineWidth = 1; c.stroke();
      });
      world.shale.forEach((q) => { for (let k = 0; k < 4; k++) { c.globalAlpha = 0.9; c.fillStyle = ["#3a2f2a", "#4a3a30", "#2f2a2a", "#55443a"][k]; c.beginPath(); c.ellipse(q.x, q.y - k * s * 0.01, q.w * (1 - k * 0.18), s * 0.016, 0, 0, TAU); c.fill(); } });
    } else if (S.ground === "sketchpad") {
      const g = c.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H / 2, Math.max(W, H) * 0.75); g.addColorStop(0, "#1a1612"); g.addColorStop(1, "#07090c");
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      const m = s * 0.05, px = m, py = m, pw = W - 2 * m, ph = H - 2 * m;
      c.globalAlpha = 0.7; c.fillStyle = "#000"; c.fillRect(px + 6, py + 8, pw, ph);
      const pg = c.createLinearGradient(px, py, px + pw, py + ph); pg.addColorStop(0, "#7c705b"); pg.addColorStop(1, "#5d5444");
      c.globalAlpha = 1; c.fillStyle = pg; c.beginPath(); c.roundRect ? c.roundRect(px, py, pw, ph, 6) : c.rect(px, py, pw, ph); c.fill();
      for (let i = 0; i < 4000; i++) { c.globalAlpha = 0.04 + r() * 0.06; c.fillStyle = r() < 0.5 ? "#2c261d" : "#a99a7e"; c.fillRect(px + r() * pw, py + r() * ph, 1, 1 + r() * 2); }
      for (let i = 0; i < 70; i++) { c.globalAlpha = 0.08; c.strokeStyle = "#3a3226"; c.lineWidth = 0.6; const x = px + r() * pw, y = py + r() * ph, a = r() * TAU, l = s * 0.03; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
      const vg = c.createRadialGradient(W / 2, H / 2, Math.min(pw, ph) * 0.3, W / 2, H / 2, Math.max(pw, ph) * 0.7); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.45)");
      c.globalAlpha = 1; c.fillStyle = vg; c.fillRect(px, py, pw, ph);
    } else if (S.ground === "purelake") {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0f3440"); g.addColorStop(1, "#0a2129");
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      world.stones.forEach((q) => { c.globalAlpha = 0.5; c.fillStyle = mix("#08181e", "#2b4a4f", q.l); c.beginPath(); c.ellipse(q.x, q.y, q.rx, q.ry, q.a, 0, TAU); c.fill(); c.globalAlpha = 0.15; c.fillStyle = "#9fe3dc"; c.beginPath(); c.ellipse(q.x - q.rx * 0.2, q.y - q.ry * 0.3, q.rx * 0.4, q.ry * 0.3, q.a, 0, TAU); c.fill(); });
      for (let i = 0; i < 1500; i++) { c.globalAlpha = 0.05; c.fillStyle = r() < 0.5 ? "#c9d6a8" : "#041014"; c.fillRect(r() * W, r() * H, 1, 1); }
    } else {
      const sky = H * 0.2, g = c.createLinearGradient(0, 0, 0, sky); g.addColorStop(0, "#1f2e3f"); g.addColorStop(1, "#3a4c5c");
      c.fillStyle = g; c.fillRect(0, 0, W, sky);
      c.fillStyle = "#cfd9e2"; c.globalAlpha = 0.55; c.beginPath(); c.moveTo(0, sky);
      for (let x = 0; x <= W; x += W / 18) c.lineTo(x, sky - s * (0.03 + r() * 0.09));
      c.lineTo(W, sky); c.fill();
      const mg = c.createLinearGradient(0, sky * 0.6, 0, sky * 1.2); mg.addColorStop(0, "rgba(220,230,240,0)"); mg.addColorStop(1, "rgba(200,215,225,.35)");
      c.globalAlpha = 1; c.fillStyle = mg; c.fillRect(0, sky * 0.6, W, sky * 0.6);
      const gg = c.createLinearGradient(0, sky, 0, H); gg.addColorStop(0, "#2a4a2c"); gg.addColorStop(1, "#11261a");
      c.fillStyle = gg; c.fillRect(0, sky, W, H - sky);
    }
    c.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ ink
  // Strokes: soft and hard charcoal, smudges and lacquer glaze, redrawn from S.strokes. Lacquered
  // strokes are drawn last, so nothing drawn after can smudge them.
  const onPaper = () => S.ground === "sketchpad";
  function inkStroke(c, st, from = 1) {
    const pts = st.pts;
    if (pts.length < 2) { if (st.kind === "soft" || st.kind === "hard") { c.globalAlpha = 0.8; c.fillStyle = onPaper() ? "#16130f" : "#05070a"; c.beginPath(); c.arc(pts[0][0], pts[0][1], st.kind === "soft" ? 2.6 : 1.2, 0, TAU); c.fill(); } return; }
    c.lineCap = "round"; c.lineJoin = "round";
    const path = (dx = 0, dy = 0) => { c.beginPath(); c.moveTo(pts[from - 1][0] + dx, pts[from - 1][1] + dy); for (let i = from; i < pts.length; i++) c.lineTo(pts[i][0] + dx, pts[i][1] + dy); };
    if (st.kind === "soft" || st.kind === "hard") {
      const soft = st.kind === "soft", ink = onPaper() ? (soft ? "#17130f" : "#2b2620") : "#05070a";
      if (!onPaper()) { over(c); c.globalAlpha = 0.6; c.strokeStyle = "#a9b6c8"; c.lineWidth = soft ? 7.5 : 3.4; path(); c.stroke(); }
      over(c);
      if (soft) { [[0, 0, 4.2, 0.55], [0.8, -0.6, 2.4, 0.5], [-0.7, 0.7, 2, 0.45]].forEach(([dx, dy, lw, a]) => { c.globalAlpha = a; c.strokeStyle = ink; c.lineWidth = lw; path(dx, dy); c.stroke(); }); }
      else { c.globalAlpha = 0.85; c.strokeStyle = ink; c.lineWidth = 1.1; path(); c.stroke(); }
      if (st.lacquered) { c.globalAlpha = 0.18; c.strokeStyle = "#f0c36a"; c.lineWidth = soft ? 7 : 4; path(); c.stroke(); }
    } else if (st.kind === "smudge") {
      c.globalCompositeOperation = "destination-out"; c.globalAlpha = 0.28; c.lineWidth = S.s * 0.035; path(); c.stroke();
      over(c); c.globalAlpha = 0.1; c.strokeStyle = onPaper() ? "#2a241c" : "#0a0d12"; c.lineWidth = S.s * 0.05; path(2, 2); c.stroke();
    } else if (st.kind === "lacquer") {
      over(c); c.globalAlpha = 0.07; c.strokeStyle = "#f0c36a"; c.lineWidth = S.s * 0.045; path(); c.stroke();
    }
  }
  function renderInk(target, strokes) {
    const { W, H, dpr } = S;
    const cvs = target || (inkCv = inkCv || document.createElement("canvas"));
    cvs.width = Math.round(W * dpr); cvs.height = Math.round(H * dpr);
    const c = cvs.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const list = strokes || S.strokes;
    list.filter((st) => !st.lacquered).forEach((st) => inkStroke(c, st));
    list.filter((st) => st.lacquered || st.kind === "lacquer").forEach((st) => { if (st.kind !== "smudge") inkStroke(c, st); });
    over(c); c.globalAlpha = 1;
    return cvs;
  }

  // ------------------------------------------------------------------ input
  let ptr = null, lastTap = { t: -9, x: 0, y: 0 };
  const pos = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  cv.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || !TOOLS.length) return;
    e.preventDefault();
    audioUp();
    cv.setPointerCapture(e.pointerId);
    hideHint();
    openLog(false);
    const [x, y] = pos(e);
    ptr = { x, y, x0: x, y0: y, t0: S.t, pts: [[x, y]], len: 0, moved: false, id: e.pointerId, tool: S.tool, sub: S.sub[S.tool], drag: null, rev: [], tug: 0 };
    down(ptr);
  });
  cv.addEventListener("pointermove", (e) => {
    const [x, y] = pos(e);
    hoverAt(x, y);
    if (!ptr || e.pointerId !== ptr.id) return;
    const lx = ptr.x, ly = ptr.y, d = dist(x, y, lx, ly);
    if (d < 1.5) return;
    ptr.len += d; ptr.moved = ptr.moved || ptr.len > 6;
    ptr.vx = (x - lx); ptr.vy = (y - ly);
    ptr.x = x; ptr.y = y; ptr.pts.push([x, y]);
    move(ptr, lx, ly);
  });
  function hoverAt(x, y) {
    const now = performance.now(), h = S.hover;
    if (h && h.ms) { const dms = Math.max(1, now - h.ms); S.hv = (S.hv || 0) * 0.8 + 0.2 * (dist(x, y, h.x, h.y) / dms * 1000); }
    S.hover = { x, y, t: S.t, ms: now };
  }
  const end = (e) => { if (!ptr || e.pointerId !== ptr.id) return; up(ptr); ptr = null; };
  cv.addEventListener("pointerup", end);
  cv.addEventListener("pointercancel", end);

  function down(p) {
    const { x, y } = p, sub = p.sub, s = S.s;
    touchGround(x, y);
    if (p.tool === "sketch") {
      if (sub === "smudge" || sub === "lacquer" || sub === "soft" || sub === "hard") { p.stroke = { kind: sub, pts: [[x, y]], lacquered: false }; S.strokes.push(p.stroke); }
      if (sub === "soft" || sub === "hard") loopOn("charcoal", sub === "hard" ? 1.25 : 1, 0);
    } else if (p.tool === "music") {
      if (sub === "drum") drum(x, y);
      else if (sub === "flute") { p.nextNote = 0; }
      else if (sub === "plate") { const pl = propAt(x, y, ["plate"], 0.2); if (pl && edgeParam(pl, x, y) !== null) p.plate = pl; else if (!pl) { plate(x, y); play("clink", { gain: 0.4, rate: 0.7 }); } else p.plate = pl; }
    } else if (p.tool === "flame") {
      if (sub === "torch") { const t = propAt(x, y, ["torch"]); if (t) { if (!t.lit && S.ground !== "purelake") { t.lit = true; } stoke(t); play("ignite", { gain: 0.5 }); } else torch(x, y); }
      else if (sub === "carcass") { addProp({ type: "carcass", x, y, size: s * R(0.16, 0.2), rot: R(-0.3, 0.3), emit: 0 }); play("thud", { gain: 0.6 }); }
    } else if (p.tool === "surgeon") {
      if (sub === "wound") p.cut = true;
      else p.wash = addProp({ type: "wash", kind: sub, x, y, pts: [[x, y]], life: WASH[sub].life }, true);
      if (sub !== "wound") play("splash", { gain: 0.4, rate: sub === "oil" ? 0.8 : 1 });
    } else if (p.tool === "hearts") {
      if (sub === "spear") { p.spear = addProp({ type: "spear", x, y, tx: x, ty: y, held: true }, false); }
      else if (sub === "banner") { p.banner = { x, y, n: 0, next: 0 }; }
      else if (sub === "gemheart") { const g = propAt(x, y, ["gemheart"]); if (g) sour(g); else gemheart(x, y); }
      else if (sub === "laugh") laugh(x, y);
      else if (sub === "bowl") { const b = propAt(x, y, ["bowl"]); if (b) p.drag = b; else bowl(x, y); }
      else if (sub === "clash") { p.rev = []; }
    } else if (p.tool === "spheres") {
      const hit = propAt(x, y, ["sphere", "rock"], 0.04);
      if (hit) {
        p.drag = hit;
        if (hit.type === "sphere" && S.t - lastTap.t < 0.35 && dist(x, y, lastTap.x, lastTap.y) < 20) { hit.charge = hit.charge > 0.5 ? 0 : 1; play("clink", { gain: 0.5, rate: hit.charge ? 1.3 : 0.8 }); }
      } else if (sub === "rock") { addProp({ type: "rock", x, y }); play("thud", { gain: 0.4, rate: 1.4 }); }
      else { const g = GEMS.find((q) => q.id === sub) || GEMS[0]; addProp({ type: "sphere", x, y, gem: g.id, col: g.col, charge: 1, stuck: 0 }); play("clink", { gain: 0.6, rate: R(0.95, 1.15) }); }
      lastTap = { t: S.t, x, y };
    } else if (p.tool === "weather") {
      if (sub === "gust") { p.gust = { pts: [[x, y]], t: 0, life: 4, spawned: 0, acc: 0 }; S.gusts.push(p.gust); loopOn("wind", 1, 0.5); }
      else if (sub === "rain") { p.rain = true; loopOn("rain", 1, 0.6); }
    }
  }
  function move(p, lx, ly) {
    const { x, y } = p, sub = p.sub, s = S.s, d = dist(x, y, lx, ly);
    touchGround(x, y);
    if (p.drag) {
      const o = p.drag;
      if (o.stuck) { p.tug += d; if (p.tug > s * 0.08) { p.tug = 0; o.stuck--; o.wiggle = 0.3; if (!o.stuck) { say("free"); toast("It came free"); } } return; }
      o.x = clamp(o.x + (x - lx), 8, S.W - 8); o.y = clamp(o.y + (y - ly), 8, S.H - 8); return;
    }
    if (p.stroke) {
      p.stroke.pts.push([x, y]);
      if (inkCv) inkStroke(inkCv.getContext("2d"), p.stroke, p.stroke.pts.length - 1);
      if (p.stroke.kind === "soft" || p.stroke.kind === "hard") {
        // skill: length, and how much it turns, over the last few seconds [wok:7]
        const n = p.stroke.pts.length;
        let turn = 0; if (n > 2) { const a = p.stroke.pts[n - 3], b = p.stroke.pts[n - 2], c2 = p.stroke.pts[n - 1]; turn = Math.abs(Math.atan2(c2[1] - b[1], c2[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])); if (turn > Math.PI) turn = TAU - turn; }
        S.meter += d * (1 + turn * 3) / s; S.lastInk = S.t;
        loopOn("charcoal", sub === "hard" ? 1.25 : 1, clamp(Math.hypot(p.vx || 0, p.vy || 0) / 14, 0.1, 0.8));
      }
      if (p.stroke.kind === "smudge") S.agents.forEach((a) => { if (a.k === "creationspren" && dist(a.x, a.y, x, y) < a.size * 1.2) a.smear = 0.8; });
      if (p.stroke.kind === "lacquer") S.strokes.forEach((st) => { if ((st.kind === "soft" || st.kind === "hard") && !st.lacquered && st.pts.some((q) => dist(q[0], q[1], x, y) < s * 0.03)) { st.lacquered = true; (p.lacq = p.lacq || []).push(st); } });
      return;
    }
    if (p.tool === "music" && sub === "flute") {
      const deg = Math.round(clamp(x / S.W, 0, 1) * 10), PENT = [0, 2, 4, 7, 9], semi = PENT[deg % 5] + 12 * Math.floor(deg / 5) - 7;
      loopOn("flute", Math.pow(2, semi / 12), 0.5);
      if (S.t > p.nextNote) { p.nextNote = S.t + 0.45; musicspren(x, y - s * 0.03, { life: R(2, 3) }); }
    } else if (p.plate) bow(p, lx, ly);
    else if (p.cut) { /* the wound is laid on release */ }
    else if (p.wash) { p.wash.pts.push([x, y]); }
    else if (p.spear) { p.spear.tx = x; p.spear.ty = y; }
    else if (p.banner) { p.banner.x = x; p.banner.y = y; }
    else if (p.tool === "hearts" && sub === "clash") {
      const ax = Math.sign(x - lx), ay = Math.sign(y - ly);
      if (p.lax !== undefined && ((ax && p.lax && ax !== p.lax) || (ay && p.lay && ay !== p.lay))) p.rev.push([S.t, x, y]);
      if (ax) p.lax = ax; if (ay) p.lay = ay;
      p.rev = p.rev.filter((r) => S.t - r[0] < 1.2);
      if (p.rev.length >= 5 && (!p.nextPool || S.t > p.nextPool) && count("angerspren") < 6) {
        const cx = p.rev.reduce((m, r) => m + r[1], 0) / p.rev.length, cy = p.rev.reduce((m, r) => m + r[2], 0) / p.rev.length;
        spawn("angerspren", { x: cx, y: cy, life: 7, rw: s * R(0.04, 0.06), bub: Array.from({ length: 4 }, () => ({ ph: rnd(), sp: R(0.6, 1.2), ox: R(-1, 1) })) });
        play("bubble", { gain: 0.5, rate: R(0.9, 1.1) });
        p.nextPool = S.t + 0.5; p.rev = [];
      }
    } else if (p.gust) {
      p.gust.pts.push([x, y]); p.gust.acc += d;
      if (p.gust.acc > s * 0.16 && p.gust.spawned < 6 && count("windspren") < 24) { p.gust.acc = 0; p.gust.spawned++; spawn("windspren", { x, y, gust: p.gust, gi: Math.max(0, p.gust.pts.length - 8), trail: [], life: R(5, 7), wander: rnd() * TAU }); }
      loopOn("wind", 1, clamp(Math.hypot(p.vx, p.vy) / 20, 0.2, 0.9));
    } else if (p.rain) rainAt(x, y);
    if (S.ground === "purelake") ripple(x, y, 0.4);
  }
  function up(p) {
    const s = S.s;
    if (p.stroke) {
      const st = p.stroke;
      if ((st.kind === "soft" || st.kind === "hard")) {
        loopOff("charcoal");
        renderInk();
        const cls = classify(st.pts);
        while (S.meter > 0.45) { S.meter -= 0.45; creation(st.pts[Math.floor(rnd() * st.pts.length)], cls); }
        pushUndo(() => { const i = S.strokes.indexOf(st); if (i >= 0) S.strokes.splice(i, 1); renderInk(); });
      } else if (st.kind === "lacquer") {
        const marked = p.lacq || [];
        if (marked.length) say("lacquer");
        play("brush", { gain: 0.4 });
        pushUndo(() => { marked.forEach((m) => { m.lacquered = false; }); const i = S.strokes.indexOf(st); if (i >= 0) S.strokes.splice(i, 1); renderInk(); });
        renderInk();
      } else { renderInk(); pushUndo(() => { const i = S.strokes.indexOf(st); if (i >= 0) S.strokes.splice(i, 1); renderInk(); }); play("rub", { gain: 0.3 }); }
    }
    if (p.cut && p.pts.length > 1 && p.len > s * 0.03) wound(simplify(p.pts, 3));
    if (p.plate) { p.plate.bowing = 0; loopOff("plate"); loopOff("sand"); }
    if (p.tool === "music" && p.sub === "flute") loopOff("flute");
    if (p.spear) { p.spear.held = false; p.spear.gone = 0; }
    if (p.banner) { S.agents.forEach((a) => { if (a.k === "anticipationspren" && a.banner === p.banner) a.life = a.t + 3; }); }
    if (p.gust) loopOff("wind");
    if (p.rain) loopOff("rain");
  }
  const simplify = (pts, step) => pts.filter((q, i) => i === 0 || i === pts.length - 1 || i % step === 0);

  // ground touches: rockbuds pull in their vines [wok:6], grass pulls back into the stone [wok:2]
  function touchGround(x, y) {
    if (S.ground !== "plateau" || !world) return;
    world.buds.forEach((b) => { if (dist(x, y, b.x, b.y) < b.r * 1.6) { if (b.open > 0.3 && !b.shut) say("rockbud"); b.shut = 4; } });
    world.tufts.forEach((q) => { if (dist(x, y, q.x, q.y) < S.s * 0.09) { if (q.out > 0.5) say("grass"); q.hide = 3; } });
  }
  function drum(x, y) {
    S.fx.push({ type: "ring", x, y, t: 0, life: 0.6, col: "#cdb8ff" });
    play("drum", { gain: 0.8, rate: R(0.96, 1.04), pan: (x / S.W) * 2 - 1 });
    const ts = (S.beats = (S.beats || []).filter((b) => S.t - b < 3)); ts.push(S.t);
    let steady = false;
    if (ts.length >= 4) { const d = ts.slice(1).map((b, i) => b - ts[i]).slice(-3), m = d.reduce((a, b) => a + b, 0) / d.length; steady = d.every((q) => Math.abs(q - m) < m * 0.25); }
    musicspren(x, y - S.s * 0.04);
    if (steady) musicspren(x + R(-20, 20), y - S.s * 0.06);
  }
  function bow(p, lx, ly) {
    const pl = p.plate, e = edgeParam(pl, p.x, p.y), sp = dist(p.x, p.y, lx, ly);
    if (e === null || sp < 0.5) { pl.bowing = Math.max(0, pl.bowing - 0.2); return; }
    pl.bowing = 1; pl.edge = e;
    const near = CITIES.find(([, q]) => Math.abs(e - q) < 0.035);
    if (near) {
      if (pl.city !== near[0]) { pl.city = near[0]; pl.hold = 0; pl.lock = false; }
    } else { pl.city = null; pl.hold = 0; pl.lock = false; }
    const semi = near ? [0, 3, 7, 10][CITIES.indexOf(near)] : Math.round(e * 14) % 12 + 0.4;
    loopOn("plate", Math.pow(2, (semi - 5) / 12), near ? 0.7 : 0.4);
    if (!near) { loopOn("sand", 1, 0.35); say("sand"); } else loopOff("sand");
  }
  function gemheart(x, y) {
    const g = addProp({ type: "gemheart", x, y, sour: false });
    bloom(g);
    play("twinkle", { gain: 0.6 });
  }
  function bloom(g) { const n = 7 + Math.floor(rnd() * 4); for (let i = 0; i < n; i++) spawn("gloryspren", { anchor: g, keep: true, x: g.x, y: g.y, ang: rnd() * TAU, d: R(0.06, 0.13), ph: rnd(), sp: R(0.15, 0.25), sz: R(0.7, 1.2), born: S.t + i * 0.12 }); }
  function sour(g) {
    g.sour = !g.sour;
    if (g.sour) { release((a) => a.anchor === g); say("sour"); }
    else { bloom(g); play("twinkle", { gain: 0.5 }); }
  }
  function laugh(x, y) {
    play("laugh", { gain: 0.7, rate: R(0.95, 1.08), pan: (x / S.W) * 2 - 1 });
    const n = 8, R0 = S.s * R(0.06, 0.09), dir = rnd() < 0.5 ? 1 : -1;
    for (let i = 0; i < n; i++) spawn("laughterspren", { cx: x, cy: y, x, y, R: R0 * R(0.85, 1.15), ang: (i / n) * TAU * 0.85, sp: dir * R(2.4, 3.2), life: 6 + rnd() });
  }
  function bowl(x, y) {
    const b = addProp({ type: "bowl", x, y, stuck: 0 });
    const n = 5 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) spawn("hungerspren", { anchor: b, keep: true, x, y, ph: rnd() * TAU, sp: R(2, 4.5), rx: R(0.03, 0.06), ry: R(0.02, 0.045), j: rnd() * 100 });
    play("bowl", { gain: 0.5 });
  }

  // rain: drops and ripples, puddles in the fissures, torches out, the land opens [wok:4, wok:11]
  function rainAt(x, y) {
    const s = S.s, rr = s * 0.12;
    for (let i = 0; i < 3; i++) { const a = rnd() * TAU, d = rnd() * rr; S.fx.push({ type: "drop", x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, t: 0, life: 0.5 }); }
    S.props.forEach((p) => { if (p.type === "torch" && p.lit && dist(p.x, p.y, x, y) < rr * 1.2) douse(p); if (p.type === "rock" && dist(p.x, p.y, x, y) < rr) p.wet = 1; });
    wet(x, y, rr, 0.02);
  }
  function wet(x, y, rr, amt) {
    if (!world) return;
    if (S.ground === "plateau") {
      world.sites.forEach((q) => { if (dist(q.x, q.y, x, y) < rr * 1.5) q.wet = Math.min(1, q.wet + amt); });
      world.buds.forEach((b) => { if (dist(b.x, b.y, x, y) < rr * 1.6) b.wet = Math.min(1, b.wet + amt * 2); });
      world.shale.forEach((b) => { if (dist(b.x, b.y, x, y) < rr * 1.8) b.wet = Math.min(1, b.wet + amt * 2); });
    } else if (S.ground === "sketchpad" || S.ground === "shinovar") {
      const q = (S.puddles = S.puddles || []).find((p) => dist(p.x, p.y, x, y) < rr);
      if (q) q.wet = Math.min(1, q.wet + amt); else if (S.puddles.length < 6) S.puddles.push({ x, y, rx: S.s * R(0.05, 0.08), ry: S.s * R(0.02, 0.03), wet: amt });
    }
  }
  function ripple(x, y, a) { if (rnd() < 0.25) S.fx.push({ type: "ripple", x, y, t: 0, life: 1.2, a }); }

  // ------------------------------------------------------------------ the highstorm
  // The wall comes from the east [wok:34], with a few windspren before it, or thousands from
  // ch 34; it washes away what isn't lacquered or heavy, refills dun spheres [wok:17], and
  // leaves puddles, open rockbuds and lifespren [wok:4], and rainspren from ch 35.
  function callStorm() {
    if (S.storm || !at("wok:4")) return;
    audioUp();
    hideHint();
    const kept = S.strokes.filter((st) => st.lacquered || st.kind === "lacquer");
    S.storm = { t: 0, x: S.W + 1, after: renderInk(document.createElement("canvas"), kept), kept, hit: new Set(), done: false };
    play("thunder", { gain: 0.9 }); loopOn("storm", 1, 0.9);
    say(at("wok:34") ? "storm34" : "storm4");
  }
  function stormHit(o) {
    if (o.type === "torch") douse(o);
    if (["torch", "wound", "wash", "bowl", "plate", "spear"].includes(o.type)) removeProp(o);
    if (o.type === "sphere" && at("wok:17")) { if (o.charge < 0.99) say("recharge"); o.charge = 1; o.flash = 1; }
  }
  function stormStep(dt) {
    const st = S.storm, D = RM ? 1.6 : 3.4;
    st.t += dt;
    const sweep = RM ? (st.t > 0.6 ? 1 : 0) : clamp((st.t - 0.7) / 1.5, 0, 1);
    st.x = S.W + S.s * 0.3 - sweep * (S.W + S.s * 0.6);
    S.props.slice().forEach((o) => { if (!st.hit.has(o) && o.x > st.x) { st.hit.add(o); stormHit(o); } });
    if (!st.done) S.agents.forEach((a) => { if (!a.out && a.x > st.x && a.k !== "windspren" && !a.after) { a.out = true; a.vx = (a.vx || 0) - 300; } });
    if (world && S.ground === "plateau") world.tufts.forEach((q) => { if (q.x > st.x) q.hide = 2; });
    if (!st.done && sweep >= 1) {
      st.done = true;
      S.strokes = st.kept; renderInk();
      S.undo = []; syncButtons();
      riddens();
    }
    if (st.t > D) { S.storm = null; loopOff("storm"); }
  }
  function riddens() {
    const s = S.s;
    if (S.ground === "plateau" && world) {
      world.sites.forEach((q, i) => { q.wet = i % 3 === 0 ? 1 : 0.6; });
      world.buds.forEach((b) => { b.wet = 1; b.shut = 0; });
      world.shale.forEach((b) => { b.wet = 1; });
    } else if (S.ground !== "purelake") {
      S.puddles = [0.3, 0.55, 0.78].map((u, i) => ({ x: S.W * u, y: S.H * (0.55 + 0.12 * Math.sin(i * 2)), rx: s * 0.07, ry: s * 0.026, wet: 1 }));
    }
    if (S.ground !== "shinovar") for (let i = 0; i < 5; i++) spawn("windspren", { x: R(0, S.W), y: R(0, S.H * 0.5), trail: [], life: R(4, 6), wander: rnd() * TAU, after: true });
  }

  // ------------------------------------------------------------------ simulation
  function windAt(x, y) {
    let wx = 0, wy = 0;
    S.gusts.forEach((g) => { const f = 1 - g.t / g.life; for (let i = 1; i < g.pts.length; i += 2) { const a = g.pts[i - 1], b = g.pts[i], d = dist(x, y, b[0], b[1]); if (d < S.s * 0.2) { const k = f * (1 - d / (S.s * 0.2)); wx += (b[0] - a[0]) * k; wy += (b[1] - a[1]) * k; } } });
    if (S.storm && !RM) wx -= 60;
    return [clamp(wx, -60, 60), clamp(wy, -60, 60)];
  }
  function update(dt) {
    S.t += dt;
    const s = S.s;
    if (S.storm) stormStep(dt);
    S.gusts.forEach((g) => { g.t += dt; }); S.gusts = S.gusts.filter((g) => g.t < g.life);
    // creationspren fade when the drawing stops [wok:7]
    if (S.t - S.lastInk > 12) release((a) => a.k === "creationspren");
    if (S.t - S.lastInk > 6) S.meter = Math.max(0, S.meter - dt * 0.05);
    // the ground
    if (world) {
      world.buds.forEach((b) => { b.shut = Math.max(0, b.shut - dt); b.wet = Math.max(0, b.wet - dt / 25); const want = b.shut > 0 ? 0 : b.wet > 0.15 ? 1 : 0.15; b.open += (want - b.open) * Math.min(1, dt * (want < b.open ? 6 : 1.2)); if (S.ground === "plateau" && b.open > 0.6 && b.wet > 0.15 && rnd() < dt * 1.5) lifeMote(b.x, b.y - b.r * 0.5); });
      world.shale.forEach((b) => { b.wet = Math.max(0, b.wet - dt / 25); if (S.ground === "plateau" && b.wet > 0.2 && rnd() < dt * 1.2) lifeMote(b.x + R(-0.5, 0.5) * b.w, b.y - s * 0.03); });
      if (S.ground === "plateau") world.tufts.forEach((q) => { q.hide = Math.max(0, (q.hide || 0) - dt); const [wx, wy] = windAt(q.x, q.y); if (Math.hypot(wx, wy) > 8) { if (q.out > 0.5) say("grass"); q.hide = Math.max(q.hide, 1.5); } q.out += ((q.hide > 0 ? 0 : 1) - q.out) * Math.min(1, dt * (q.hide > 0 ? 8 : 0.8)); });
      world.sites.forEach((q) => { q.wet = Math.max(0, q.wet - dt / 60); if (S.ground === "plateau") puddleSpren(q, dt); });
      if (S.ground === "purelake") pureLife(dt);
    }
    (S.puddles || []).forEach((q) => { q.wet = Math.max(0, q.wet - dt / 60); puddleSpren(q, dt); });
    if (S.puddles) S.puddles = S.puddles.filter((q) => q.wet > 0.02);
    // props
    S.props.forEach((p) => {
      p.t += dt;
      if (p.type === "sphere") { if (p.charge > 0) p.charge = Math.max(0, p.charge - dt / 90); p.flash = Math.max(0, (p.flash || 0) - dt); p.wiggle = Math.max(0, (p.wiggle || 0) - dt); }
      if (p.type === "bowl") p.wiggle = Math.max(0, (p.wiggle || 0) - dt);
      if (p.type === "carcass") { p.emit += dt; const rate = Math.max(0.6, 3.2 - p.t / 25); if (p.emit > 1 / rate && p.t < 90) { p.emit = 0; spawn("greatshell-spren", { x: p.x + R(-0.5, 0.5) * p.size, y: p.y + R(-0.2, 0.1) * p.size, life: R(2.6, 3.6), sw: rnd() * TAU }); } }
      if (p.type === "wound") {
        const guarded = S.props.some((w) => w.type === "wash" && w.t < w.life && w.pts.some((q) => p.pts.some((r) => dist(q[0], q[1], r[0], r[1]) < s * WASH[w.kind].r)));
        if (guarded) p.guard = 0.5; else p.guard = Math.max(0, p.guard - dt);
        if (!p.clean && !p.infected && p.guard <= 0 && p.t > 3.5 && seen("rotspren")) infect(p);
        if (p.infected && p.guard <= 0 && count("rotspren", (a) => a.anchor === p) === 0 && !p.clean && p.t > 3.5) infect(p);
      }
      if (p.type === "wash") {
        if (p.t < p.life) S.agents.forEach((a) => { if (a.k === "rotspren" && !a.out && p.pts.some((q) => dist(q[0], q[1], a.x, a.y) < s * WASH[p.kind].r * 1.3)) { a.out = true; a.flee = true; const q = p.pts[0]; const ang = Math.atan2(a.y - q[1], a.x - q[0]); a.vx = Math.cos(ang) * 80; a.vy = Math.sin(ang) * 80; } });
        if (p.kind === "knobweed" && p.t < p.life) S.props.forEach((w) => { if (w.type === "wound" && !w.clean && p.pts.some((q) => w.pts.some((r) => dist(q[0], q[1], r[0], r[1]) < s * WASH.knobweed.r))) { if (w.infected) say("knobweed", "Kaladin"); w.clean = true; w.infected = false; release((a) => a.k === "rotspren" && a.anchor === w); } });
      }
      if (p.type === "spear" && !p.held) { p.gone += dt; if (p.gone > 1.5) removeProp(p); }
    });
    // spear points draw fear out of the stone, pointing at the tip [prologue, wok:1]
    S.props.forEach((p) => {
      if (p.type !== "spear" || !p.held) return;
      if (dist(p.x, p.y, p.tx, p.ty) > s * 0.06 && count("fearspren", (a) => a.anchor === p) < 7 && rnd() < dt * 5) {
        const ang = rnd() * TAU, d = s * R(0.08, 0.16);
        spawn("fearspren", { anchor: p, x: clamp(p.tx + Math.cos(ang) * d, 0, S.W), y: clamp(p.ty + Math.sin(ang) * d, 0, S.H), sz: R(0.8, 1.3), born: S.t, ph: rnd() * 10 });
      }
    });
    S.agents.forEach((a) => { if (a.k === "fearspren" && a.anchor && !S.props.includes(a.anchor)) { a.out = true; } });
    // holding, as before a battle: streamers sprout and whip harder the longer it lasts [wok:6, wok:26]
    if (ptr && ptr.banner) {
      const b = ptr.banner, held = S.t - ptr.t0;
      if (S.t > b.next && b.n < 9) { b.next = S.t + 0.35; b.n++; const ang = rnd() * TAU, d = S.s * R(0.02, 0.05 + b.n * 0.012); spawn("anticipationspren", { banner: b, x: b.x + Math.cos(ang) * d, y: b.y + Math.sin(ang) * d * 0.6, L: S.s * R(0.08, 0.13), ph: rnd() * TAU, born: S.t }); }
      S.agents.forEach((a) => { if (a.banner === b) a.whip = 1 + Math.min(2.5, held * 0.4); });
    }
    // spren
    S.agents.forEach((a) => { a.t += dt; stepAgent(a, dt); });
    S.agents = S.agents.filter((a) => !(a.out && a.a <= 0.01));
    S.fx.forEach((f) => { f.t += dt; if (f.vx !== undefined) { f.x += f.vx * dt; f.y += f.vy * dt; } });
    S.fx = S.fx.filter((f) => f.t < f.life);
    // sand on the plates
    S.props.forEach((p) => { if (p.type === "plate") plateStep(p, dt); });
    if (S.ground === "shinovar") release(() => true);
  }
  function lifeMote(x, y) { if (count("lifespren") < 40) spawn("lifespren", { x, y, life: R(4, 7), zz: rnd() * TAU, vx: R(-6, 6), vy: R(-26, -14) }); }
  function puddleSpren(q, dt) {
    if (!seen("rainspren")) return;
    if (q.wet > 0.55 && count("rainspren", (a) => a.puddle === q) < 2 && rnd() < dt * 0.8) spawn("rainspren", { puddle: q, x: q.x + R(-0.5, 0.5) * q.rx, y: q.y + R(-0.2, 0.2) * q.ry, ph: rnd() * TAU });
    if (q.wet < 0.3) release((a) => a.k === "rainspren" && a.puddle === q);
  }
  // the Purelake: fish and cremlings keep away; riverspren come to slow, gentle movement [wok:i1]
  function pureLife(dt) {
    const h = S.hover, near = h && S.t - h.t < 0.4 ? h : null;
    world.fish.forEach((f) => {
      if (near && dist(f.x, f.y, near.x, near.y) < S.s * 0.15) f.a = Math.atan2(f.y - near.y, f.x - near.x);
      else f.a += (rnd() - 0.5) * dt * 2;
      f.x += Math.cos(f.a) * f.v * dt; f.y += Math.sin(f.a) * f.v * dt;
      if (f.x < 0 || f.x > S.W) f.a = Math.PI - f.a; if (f.y < 0 || f.y > S.H) f.a = -f.a;
      f.x = clamp(f.x, 0, S.W); f.y = clamp(f.y, 0, S.H);
    });
    world.crem.forEach((c) => { if (near && dist(c.x, c.y, near.x, near.y) < S.s * 0.1) { c.a = Math.atan2(c.y - near.y, c.x - near.x); c.x += Math.cos(c.a) * 60 * dt; c.y += Math.sin(c.a) * 60 * dt; } else if (rnd() < dt * 0.5) { c.a += R(-1, 1); c.x += Math.cos(c.a) * 6; c.y += Math.sin(c.a) * 6; } c.x = clamp(c.x, 4, S.W - 4); c.y = clamp(c.y, 4, S.H - 4); });
    const sp = S.gentle || 0, v = S.hv || 0;
    S.gentle = near && v > 10 && v < S.s * 1.2 ? sp + dt : Math.max(0, sp - dt);
    const rv = count("riverspren");
    if (S.gentle > 0.8 && rv < 3 && (rv === 0 || rnd() < dt * 1.5)) { const fromLeft = rnd() < 0.5; spawn("riverspren", { x: fromLeft ? -20 : S.W + 20, y: R(0.15, 0.85) * S.H, trail: [], life: R(10, 14), ph: rnd() * TAU }); }
  }
  function plateStep(p, dt) {
    const N = p.grains.length / 2, g = p.grains;
    if (p.bowing && p.city) {
      p.hold += dt;
      if (p.hold > 0.9 && !p.lock) {
        p.lock = true; p.target = cityPattern(p.city, N);
        say(p.city);
        toast(p.city);
        musicspren(p.x, p.y - p.size * 0.55, { life: 2.2, rise: S.s * 0.08, r: 0.035 });
        p.chorus = S.t + 2.5;
      }
      if (p.lock && S.t > p.chorus) { p.chorus = S.t + 2.5; musicspren(p.x + R(-0.3, 0.3) * p.size, p.y - p.size * 0.55); }
    }
    if (p.lock && p.target) {
      const k = Math.min(1, dt * 3);
      for (let i = 0; i < N; i++) { g[i * 2] += (p.target[i][0] - g[i * 2]) * k; g[i * 2 + 1] += (p.target[i][1] - g[i * 2 + 1]) * k; }
    } else if (p.bowing) {
      for (let i = 0; i < N; i++) { if (rnd() < 0.3) { g[i * 2] = clamp(g[i * 2] + R(-0.012, 0.012), -0.48, 0.48); g[i * 2 + 1] = clamp(g[i * 2 + 1] + R(-0.012, 0.012), -0.48, 0.48); } }
    }
    if (!p.bowing && p.lock) { /* the pattern stays until the plate is bowed off a notch */ }
    if (p.bowing && !p.city && p.lock) { p.lock = false; p.target = null; }
  }

  function stepAgent(a, dt) {
    const s = S.s;
    if (a.t > a.life) a.out = true;
    a.a = a.out ? Math.max(0, a.a - dt * (a.flee ? 1.6 : S.ground === "shinovar" ? 2.2 : 1.2)) : Math.min(1, a.a + dt * 2.5);
    switch (a.k) {
      case "creationspren": {
        if (a.smear > 0) a.smear -= dt;
        if (a.mode === "roll") { a.x += a.dir * s * 0.12 * dt; a.rot += a.dir * (s * 0.12 * dt) / (a.size * 0.5); if (a.x < a.size || a.x > S.W - a.size) a.dir *= -1; }
        else if (a.mode === "hop") { const ph = (a.t + a.ph) % 1.1; a.hopY = -Math.sin(Math.min(1, ph / 0.6) * Math.PI) * a.size * 0.8; if (ph < 0.6) { a.x += a.dir * s * 0.05 * dt; a.rot += a.dir * dt * 4; } if (a.x < a.size || a.x > S.W - a.size) a.dir *= -1; }
        break;
      }
      case "musicspren": a.y -= (a.rise / a.life) * dt; break;
      case "flamespren": { const p = a.anchor; if (p) { const u = a.t * a.sp + a.ph; a.x = p.x + Math.sin(u) * s * a.rx + Math.sin(a.t * 13 + a.seed) * 1.5; a.y = p.y - s * 0.07 + Math.sin(2 * u) * s * a.ry + Math.cos(a.t * 11 + a.seed) * 1.5; if (!p.lit) a.out = true; } break; }
      case "painspren": {
        if (a.t < a.delay) break;
        const tg = a.target; if (!tg) break;
        const d = dist(a.x, a.y, tg[0], tg[1]);
        if (d > 3) { const v = Math.min(d, s * 0.25 * dt); a.x += (tg[0] - a.x) / d * v; a.y += (tg[1] - a.y) / d * v; a.dir = Math.atan2(tg[1] - a.y, tg[0] - a.x); }
        else a.latched = true;
        if (a.anchor && !S.props.includes(a.anchor)) a.out = true;
        if (a.anchor && a.anchor.clean && a.t > 6) a.life = Math.min(a.life, a.t + 4);
        if (a.t > 30) a.out = true;
        break;
      }
      case "rotspren": {
        if (a.flee) { a.x += a.vx * dt; a.y += a.vy * dt; break; }
        const p = a.anchor; if (!p || !S.props.includes(p)) { a.out = true; break; }
        const q = p.pts[Math.floor((a.seed * 7 + a.t * 0.6) % p.pts.length)];
        a.x += (q[0] + Math.sin(a.t * 5 + a.ph) * 6 - a.x) * Math.min(1, dt * 3); a.y += (q[1] + Math.cos(a.t * 4.3 + a.ph) * 5 - a.y) * Math.min(1, dt * 3);
        break;
      }
      case "fearspren": { const p = a.anchor; if (p) { a.tx = p.tx; a.ty = p.ty; } break; }
      case "anticipationspren": if (a.t > (a.banner && ptr && ptr.banner === a.banner ? Infinity : 6)) a.out = true; break;
      case "angerspren": break;
      case "gloryspren": { const p = a.anchor; if (p && !S.props.includes(p)) a.out = true; break; }
      case "hungerspren": { const p = a.anchor; if (p) { const u = a.t * a.sp + a.ph; a.x = p.x + Math.cos(u) * s * a.rx + (Math.sin(a.t * 23 + a.j) + Math.sin(a.t * 37 + a.j)) * 2.5; a.y = p.y - s * 0.02 + Math.sin(u * 1.3) * s * a.ry + (Math.cos(a.t * 29 + a.j) + Math.sin(a.t * 41 + a.j)) * 2.5; if (!S.props.includes(p)) a.out = true; } break; }
      case "laughterspren": a.ang += a.sp * dt; a.x = a.cx + Math.cos(a.ang) * a.R; a.y = a.cy + Math.sin(a.ang) * a.R * 0.7; break;
      case "windspren": {
        const g = a.gust;
        if (g && a.gi < g.pts.length - 1) { const q = g.pts[a.gi + 1]; const d = dist(a.x, a.y, q[0], q[1]); const v = s * 1.4 * dt; if (d < v) a.gi++; else { a.x += (q[0] - a.x) / d * v; a.y += (q[1] - a.y) / d * v; } }
        else { a.wander += Math.sin(a.t * 1.7 + a.seed) * dt * 3; const v = s * 0.5; a.x += Math.cos(a.wander) * v * dt; a.y += Math.sin(a.wander) * v * dt * 0.6; if (a.x < 0 || a.x > S.W) a.wander = Math.PI - a.wander; if (a.y < 0 || a.y > S.H) a.wander = -a.wander; }
        a.trail.push([a.x, a.y]); if (a.trail.length > 22) a.trail.shift();
        // a prankster, now and then: sticks a sphere or a bowl down [wok:2, wok:14]
        if (!a.pranked && rnd() < dt * 0.6) { const o = S.props.find((p) => (p.type === "bowl" || p.type === "sphere") && !p.stuck && dist(p.x, p.y, a.x, a.y) < s * 0.06); if (o) { a.pranked = true; o.stuck = 3; o.wiggle = 0.4; say("prank"); toast("A windspren stuck it down. Tug it free."); } }
        break;
      }
      case "lifespren": a.x += (a.vx + Math.sin(a.t * 8 + a.zz) * 18) * dt; a.y += a.vy * dt; break;
      case "rainspren": if (a.puddle && a.puddle.wet < 0.3) a.out = true; break;
      case "riverspren": {
        const h = S.hover && S.t - S.hover.t < 1.5 ? S.hover : null;
        const sph = S.props.find((p) => p.type === "sphere" && p.charge > 0.1);
        let tx, ty;
        if (sph) { const u = a.t * 1.6 + a.ph; tx = sph.x + Math.cos(u) * s * 0.07; ty = sph.y + Math.sin(u) * s * 0.05; }
        else if (h) { tx = h.x + Math.cos(a.t + a.ph) * s * 0.05; ty = h.y + Math.sin(a.t * 1.3 + a.ph) * s * 0.04; }
        else { tx = a.x + Math.cos(a.ph + a.t * 0.3) * 40; ty = a.y + Math.sin(a.ph + a.t * 0.4) * 30; }
        const d = dist(a.x, a.y, tx, ty) || 1, v = Math.min(d, s * 0.35 * dt);
        a.x += (tx - a.x) / d * v; a.y += (ty - a.y) / d * v;
        a.trail.push([a.x, a.y]); if (a.trail.length > 26) a.trail.shift();
        if (S.ground !== "purelake") a.out = true;
        break;
      }
      case "greatshell-spren": a.y -= s * 0.09 * dt; a.x += Math.sin(a.t * 2 + a.sw) * s * 0.02 * dt; break;
      default: break;
    }
    if (a.vx && a.out && !a.flee) a.x += a.vx * dt;
  }

  // ------------------------------------------------------------------ drawing
  function draw(c, scale = 1) {
    const { W, H, s } = S, t = S.t;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    over(c); c.globalAlpha = 1;
    const skip = S.skip || {};
    if (groundCv) c.drawImage(groundCv, 0, 0, W, H);
    if (!skip.live) drawGroundLive(c, t);
    // ink: during a storm, the washed page east of the wall
    if (S.storm && inkCv) {
      const st = S.storm;
      c.save(); c.beginPath(); c.rect(0, 0, Math.max(0, st.x), H); c.clip(); c.drawImage(inkCv, 0, 0, W, H); c.restore();
      c.save(); c.beginPath(); c.rect(Math.max(0, st.x), 0, W, H); c.clip(); c.drawImage(st.after, 0, 0, W, H); c.restore();
    } else if (inkCv) c.drawImage(inkCv, 0, 0, W, H);
    // light: lamps on the page, spheres everywhere
    add(c);
    if (!skip.light) {
    if (S.ground === "sketchpad" && S.lamp) { const l = LAMPS.find((q) => q.id === S.lamp); glow(c, W * 0.12, H * 0.08, Math.max(W, H) * 0.9, l.col, 0.13); }
    S.props.forEach((p) => { if (p.type === "sphere" && p.charge > 0.02) glow(c, p.x, p.y, s * (0.12 + 0.2 * p.charge), p.col, 0.16 * p.charge + 0.3 * (p.flash || 0)); if (p.type === "torch" && p.lit) glow(c, p.x, p.y - s * 0.05, s * 0.24, "#ff8a2a", 0.24 + 0.04 * Math.sin(t * 9 + p.x)); if (p.type === "gemheart" && !p.sour) glow(c, p.x, p.y, s * 0.2, "#46e39c", 0.18); });
    }
    over(c);
    if (!skip.props) S.props.forEach((p) => drawProp(c, p, t));
    add(c);
    if (!skip.agents) S.agents.forEach((a) => drawAgent(c, a, t));
    over(c);
    drawFx(c, t);
    if (S.storm) drawStorm(c, t);
    c.globalAlpha = 1; over(c);
  }
  function drawGroundLive(c, t) {
    const { W, H, s } = S, w = world;
    if (!w) return;
    if (S.ground === "plateau") {
      w.sites.forEach((q) => { if (q.wet < 0.03) return; over(c); c.globalAlpha = 0.8 * q.wet; c.fillStyle = "#0b1a2a"; c.beginPath(); c.ellipse(q.x, q.y, q.rx * q.wet, q.ry * q.wet, 0.2, 0, TAU); c.fill(); c.globalAlpha = 0.35 * q.wet; c.strokeStyle = "#4a6f99"; c.lineWidth = 0.8; c.stroke(); add(c); glow(c, q.x - q.rx * 0.3, q.y - q.ry * 0.3, q.rx * 0.5 * q.wet, "#8fb8e8", 0.12 * q.wet); });
      over(c);
      w.tufts.forEach((q) => { if (q.out < 0.05) return; const [wx] = windAt(q.x, q.y); c.globalAlpha = 0.85; c.strokeStyle = "#5f7a3a"; c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 7; i++) { const bx = q.x + (i - 3) * 2.4, hgt = s * 0.03 * q.out * (0.7 + 0.3 * Math.sin(i * 2.1)); c.moveTo(bx, q.y); c.quadraticCurveTo(bx + wx * 0.1, q.y - hgt * 0.6, bx + wx * 0.25 + Math.sin(t * 2 + q.ph + i) * 1.5, q.y - hgt); } c.stroke(); c.globalAlpha = 0.6; c.fillStyle = "#05080b"; c.fillRect(q.x - 9, q.y - 0.5, 18, 1.5); });
      w.shale.forEach((q) => { c.globalAlpha = 0.75; c.lineWidth = 1.2; for (let i = 0; i < 7; i++) { const bx = q.x + (i - 3) / 3 * q.w * 0.8, sw = Math.sin(t * 1.4 + q.ph + i * 0.7) * s * 0.012; c.strokeStyle = ["#c45a4a", "#7fb06a", "#d9a441"][i % 3]; c.beginPath(); c.moveTo(bx, q.y - s * 0.03); c.quadraticCurveTo(bx + sw, q.y - s * 0.05, bx + sw * 2, q.y - s * (0.06 + 0.02 * q.wet)); c.stroke(); } });
      w.buds.forEach((b) => {
        over(c); c.globalAlpha = 1;
        if (b.open > 0.05) {
          c.strokeStyle = "#0a0e13"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(b.x - b.r * 0.7, b.y - b.r * 0.1); c.lineTo(b.x + b.r * 0.7, b.y + b.r * 0.1); c.stroke();
          c.lineWidth = 1.3;
          for (let i = 0; i < 6; i++) { const ang = -Math.PI / 2 + (i - 2.5) * 0.45, L = b.r * (0.6 + 1.3 * b.open) * (0.8 + 0.3 * Math.sin(i * 1.7)), sw = Math.sin(t * 1.5 + b.ph + i) * 0.15; c.strokeStyle = i % 2 ? "#6fae5a" : "#a6c46a"; c.globalAlpha = b.open; c.beginPath(); c.moveTo(b.x, b.y); c.quadraticCurveTo(b.x + Math.cos(ang + sw) * L * 0.6, b.y + Math.sin(ang + sw) * L * 0.6 - 4, b.x + Math.cos(ang + sw * 2) * L, b.y + Math.sin(ang + sw * 2) * L); c.stroke(); }
        }
      });
    } else if (S.ground === "purelake") {
      add(c);
      for (let i = 0; i < 7; i++) { c.beginPath(); for (let x = 0; x <= W; x += 10) { const y = H * (0.08 + i * 0.14) + Math.sin(x * 0.013 + t * 0.7 + i * 1.9) * s * 0.025 + Math.sin(x * 0.04 - t * 1.1 + i) * s * 0.006; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.globalAlpha = 0.07; c.strokeStyle = "#8fe8df"; c.lineWidth = 2.2; c.stroke(); }
      over(c);
      w.fish.forEach((f) => { c.save(); c.translate(f.x, f.y); c.rotate(f.a); c.globalAlpha = 0.8; c.fillStyle = f.col; c.beginPath(); c.ellipse(0, 0, 5, 2, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-4, 0); c.lineTo(-8, -2.5); c.lineTo(-8, 2.5); c.fill(); c.restore(); });
      w.crem.forEach((q) => { c.globalAlpha = 0.85; c.fillStyle = q.col; c.beginPath(); c.ellipse(q.x, q.y, 2.6, 1.8, q.a, 0, TAU); c.fill(); });
    } else if (S.ground === "shinovar") {
      // grass that never pulls back, whatever the wind [wok:i4]
      over(c); c.lineWidth = 1.1; c.globalAlpha = 0.9;
      const cols = ["#4f8a46", "#6aa456", "#3b7038"];
      cols.forEach((col, ci) => {
        c.strokeStyle = col; c.beginPath();
        for (const b of w.blades) { if (Math.floor(b.g * 3) !== ci) continue; const [wx] = windAt(b.x, b.y); const bend = Math.sin(t * 1.3 + b.ph + b.x * 0.01) * b.h * 0.2 + wx * b.h * 0.012; c.moveTo(b.x, b.y); c.quadraticCurveTo(b.x + bend * 0.4, b.y - b.h * 0.6, b.x + bend, b.y - b.h); }
        c.stroke();
      });
    }
    (S.puddles || []).forEach((q) => { over(c); c.globalAlpha = 0.6 * q.wet; c.fillStyle = S.ground === "sketchpad" ? "#3a3326" : "#123a2a"; c.beginPath(); c.ellipse(q.x, q.y, q.rx, q.ry, 0, 0, TAU); c.fill(); add(c); glow(c, q.x, q.y, q.rx * 0.6, "#8fb8e8", 0.1 * q.wet); });
  }
  function drawProp(c, p, t) {
    const s = S.s;
    over(c); c.globalAlpha = 1;
    switch (p.type) {
      case "torch": {
        c.strokeStyle = "#3a2618"; c.lineWidth = s * 0.012; c.lineCap = "round"; c.beginPath(); c.moveTo(p.x, p.y + s * 0.03); c.lineTo(p.x, p.y - s * 0.04); c.stroke();
        c.fillStyle = "#1c120b"; c.beginPath(); c.ellipse(p.x, p.y - s * 0.045, s * 0.012, s * 0.008, 0, 0, TAU); c.fill();
        if (p.lit) { add(c); const [wx] = windAt(p.x, p.y); for (let i = 0; i < 5; i++) { const fl = 0.85 + 0.15 * Math.sin(t * 9 + i * 2.1 + p.x) * Math.sin(t * 5.3 + i); glow(c, p.x + wx * 0.05 * i, p.y - s * 0.05 - i * s * 0.012 * fl, s * (0.045 - i * 0.006) * fl, i < 2 ? "#ff7a1a" : "#ffb347", 0.6 - i * 0.07); } glow(c, p.x, p.y - s * 0.05, s * 0.014, "#fff1c9", 0.9, 1); }
        break;
      }
      case "carcass": {
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
        const z = p.size;
        c.fillStyle = "#1a1714"; c.strokeStyle = "#3e3328"; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(-z * 0.5, z * 0.1); c.quadraticCurveTo(-z * 0.45, -z * 0.35, 0, -z * 0.38); c.quadraticCurveTo(z * 0.45, -z * 0.35, z * 0.5, z * 0.1); c.quadraticCurveTo(0, z * 0.22, -z * 0.5, z * 0.1); c.fill(); c.stroke();
        c.strokeStyle = "#4a3d30"; c.lineWidth = 1; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * z * 0.16, -z * 0.34); c.lineTo(i * z * 0.2, z * 0.12); c.stroke(); }
        c.strokeStyle = "#5a2a3a"; c.beginPath(); c.moveTo(-z * 0.1, -z * 0.1); c.lineTo(z * 0.05, z * 0.05); c.lineTo(z * 0.15, -z * 0.05); c.stroke();
        c.restore(); break;
      }
      case "wound": {
        c.lineCap = "round"; c.lineJoin = "round";
        const col = p.clean ? "#8a5a5a" : p.infected ? "#7a2a2a" : "#b0212e";
        c.globalAlpha = p.clean ? 0.5 : 0.9; c.strokeStyle = col; c.lineWidth = s * 0.008; c.beginPath(); p.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
        c.globalAlpha = p.clean ? 0.15 : 0.3; c.lineWidth = s * 0.02; c.strokeStyle = p.infected ? "#5a3a1a" : "#7a1a22"; c.stroke();
        break;
      }
      case "wash": {
        if (p.t > p.life + 1) break;
        const w = WASH[p.kind], f = 1 - clamp((p.t - p.life + 2) / 3, 0, 1);
        c.lineCap = "round"; c.lineJoin = "round"; c.globalAlpha = 0.14 * f; c.strokeStyle = w.col; c.lineWidth = s * w.r * 1.4; c.beginPath(); p.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (p.pts.length === 1) c.lineTo(p.x + 0.1, p.y); c.stroke();
        break;
      }
      case "spear": {
        const f = p.held ? 1 : 1 - p.gone / 1.5, ang = Math.atan2(p.ty - p.y, p.tx - p.x);
        if (dist(p.x, p.y, p.tx, p.ty) < 4) break;
        c.globalAlpha = f; c.strokeStyle = "#6a4a2a"; c.lineWidth = s * 0.008; c.lineCap = "round"; c.beginPath(); c.moveTo(p.x - Math.cos(ang) * s * 0.15, p.y - Math.sin(ang) * s * 0.15); c.lineTo(p.tx, p.ty); c.stroke();
        c.fillStyle = "#c9d2dc"; c.beginPath(); c.moveTo(p.tx + Math.cos(ang) * s * 0.035, p.ty + Math.sin(ang) * s * 0.035); c.lineTo(p.tx + Math.cos(ang + 2.6) * s * 0.014, p.ty + Math.sin(ang + 2.6) * s * 0.014); c.lineTo(p.tx + Math.cos(ang - 2.6) * s * 0.014, p.ty + Math.sin(ang - 2.6) * s * 0.014); c.fill();
        break;
      }
      case "bowl": {
        const wg = (p.wiggle || 0) > 0 ? Math.sin(t * 60) * 1.5 : 0;
        c.fillStyle = "#4a3426"; c.beginPath(); c.ellipse(p.x + wg, p.y, s * 0.04, s * 0.022, 0, 0, Math.PI); c.fill();
        c.fillStyle = "#2a1c14"; c.beginPath(); c.ellipse(p.x + wg, p.y, s * 0.04, s * 0.012, 0, 0, TAU); c.fill();
        c.strokeStyle = "#6a4a36"; c.lineWidth = 1; c.stroke();
        if (p.stuck) { add(c); glow(c, p.x, p.y, s * 0.05, "#eaf6ff", 0.15 + 0.08 * Math.sin(t * 5)); }
        break;
      }
      case "gemheart": {
        c.save(); c.translate(p.x, p.y); c.rotate(0.3);
        const z = s * 0.03, col = p.sour ? "#2c6a4c" : "#46e39c";
        c.fillStyle = col; c.globalAlpha = p.sour ? 0.6 : 0.95; c.beginPath(); c.moveTo(0, -z); c.lineTo(z * 0.8, -z * 0.2); c.lineTo(z * 0.5, z); c.lineTo(-z * 0.6, z * 0.8); c.lineTo(-z * 0.9, -z * 0.1); c.closePath(); c.fill();
        c.strokeStyle = "#0b2a1c"; c.lineWidth = 1; c.stroke();
        c.restore();
        if (!p.sour) { add(c); glow(c, p.x - s * 0.008, p.y - s * 0.01, s * 0.016, "#d8ffe2", 0.9, 1); }
        break;
      }
      case "sphere": {
        const z = s * 0.018, wg = (p.wiggle || 0) > 0 ? Math.sin(t * 60) * 1.2 : 0, x = p.x + wg;
        c.fillStyle = "rgba(200,220,240,.12)"; c.beginPath(); c.arc(x, p.y, z * 1.25, 0, TAU); c.fill();
        c.strokeStyle = "rgba(220,235,250,.45)"; c.lineWidth = 1; c.stroke();
        c.fillStyle = p.charge > 0.02 ? p.col : "#3a3f48"; c.globalAlpha = 0.4 + 0.6 * Math.max(p.charge, 0.2); c.beginPath(); c.arc(x, p.y, z * 0.62, 0, TAU); c.fill();
        add(c); if (p.charge > 0.02) glow(c, x, p.y, z * 2.2, p.col, 0.7 * p.charge, 1);
        glow(c, x - z * 0.45, p.y - z * 0.5, z * 0.35, "#ffffff", 0.5);
        if (p.stuck) glow(c, x, p.y, s * 0.04, "#eaf6ff", 0.12 + 0.08 * Math.sin(t * 5));
        break;
      }
      case "rock": {
        // red from one side, green from the other, as the light moves round it [wok:37]
        let tone = null, amt = 0;
        S.props.forEach((q) => { if (q.type !== "sphere" || q.charge < 0.05) return; const d = dist(p.x, p.y, q.x, q.y); const k = q.charge * clamp(1 - d / (s * 0.45), 0, 1); if (k > amt) { amt = k; tone = (Math.cos(Math.atan2(q.y - p.y, q.x - p.x)) + 1) / 2; } });
        const base = "#5b5048", col = tone === null ? base : mix(base, mix("#b8324a", "#3f9a5a", tone), Math.min(1, amt * 1.5));
        if (amt > 0.2) say("rock", "Tien");
        const z = s * 0.032;
        c.fillStyle = col; c.beginPath(); c.moveTo(p.x - z, p.y + z * 0.3); c.quadraticCurveTo(p.x - z * 0.9, p.y - z * 0.7, p.x - z * 0.1, p.y - z * 0.75); c.quadraticCurveTo(p.x + z * 0.9, p.y - z * 0.6, p.x + z, p.y + z * 0.2); c.quadraticCurveTo(p.x, p.y + z * 0.7, p.x - z, p.y + z * 0.3); c.fill();
        c.strokeStyle = "#1d1814"; c.lineWidth = 1; c.stroke();
        if (amt > 0.05) { add(c); glow(c, p.x - z * 0.3, p.y - z * 0.3, z * 0.6, tone > 0.5 ? "#7fe0a0" : "#ff7a8a", 0.5 * amt, 1); }
        break;
      }
      case "plate": {
        const h = p.size / 2;
        c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(p.x - h + 6, p.y - h + 8, p.size, p.size);
        const g = c.createLinearGradient(p.x - h, p.y - h, p.x + h, p.y + h); g.addColorStop(0, "#b8913f"); g.addColorStop(0.5, "#8a6a2a"); g.addColorStop(1, "#5e461b");
        c.fillStyle = g; c.fillRect(p.x - h, p.y - h, p.size, p.size);
        c.strokeStyle = "#d9b866"; c.lineWidth = 1; c.strokeRect(p.x - h + 0.5, p.y - h + 0.5, p.size - 1, p.size - 1);
        c.fillStyle = "#3b2a10"; c.globalAlpha = 0.9;
        CITIES.forEach(([, q]) => { const [ex, ey] = edgePoint(p, q); c.beginPath(); c.arc(ex, ey, 2.2, 0, TAU); c.fill(); });
        c.globalAlpha = 0.9; c.fillStyle = "#f2ece0";
        const g2 = p.grains, n = g2.length / 2;
        for (let i = 0; i < n; i++) c.fillRect(p.x + g2[i * 2] * p.size - 0.6, p.y + g2[i * 2 + 1] * p.size - 0.6, 1.3, 1.3);
        if (p.bowing && p.edge !== undefined) { const [ex, ey] = edgePoint(p, p.edge); add(c); glow(c, ex, ey, s * 0.03, p.city ? "#cdb8ff" : "#f2d27a", 0.6); }
        break;
      }
      default: break;
    }
  }
  function edgePoint(p, q) {
    const h = p.size / 2, u = (q % 0.25) / 0.25;
    if (q < 0.25) return [p.x - h + u * p.size, p.y - h];
    if (q < 0.5) return [p.x + h, p.y - h + u * p.size];
    if (q < 0.75) return [p.x + h - u * p.size, p.y + h];
    return [p.x - h, p.y + h - u * p.size];
  }
  function drawAgent(c, a, t) {
    const s = S.s, pal = PAL[a.k] || ["#ffffff", "#ffffff", "#ffffff"], A = a.a;
    if (A <= 0.01) return;
    switch (a.k) {
      case "creationspren": {
        const sz = a.size, cx = a.x, cy = a.y + (a.hopY || 0);
        let burst = 0;
        if (a.mode === "shatter") { const u = ((a.t + a.ph) % 3.4) / 3.4; burst = u < 0.2 ? ease(u / 0.2) : u < 0.4 ? 1 : u < 0.65 ? 1 - ease((u - 0.4) / 0.25) : 0; }
        const smear = a.smear > 0 ? Math.sin((a.smear / 0.8) * Math.PI) : 0;
        glow(c, cx, cy, sz * 0.9, pal[2], 0.14 * A);
        const pts = a.shape, cr = Math.cos(a.rot), sr = Math.sin(a.rot);
        const P2 = (q, i) => { let x = q[0], y = q[1]; if (burst) { const l = Math.hypot(x, y) || 1; x += (x / l) * burst * 0.35; y += (y / l) * burst * 0.35 + burst * burst * 0.08 * Math.sin(i * 2.7); } if (smear) { x += Math.sin(i * 12.9 + a.seed) * smear * 0.6; y += Math.cos(i * 7.3 + a.seed) * smear * 0.6; } return [cx + (x * cr - y * sr) * sz, cy + (x * sr + y * cr) * sz]; };
        if (smear > 0.3) { for (let i = 0; i < pts.length; i++) { const [x, y] = P2(pts[i], i); glow(c, x, y, 1.6, pal[0], A * 0.9, 1); } break; }
        c.lineWidth = 1.1; c.lineCap = "round";
        for (let i = 1; i < pts.length; i++) { if (burst > 0.05 && i % 2 === 0) continue; const p0 = P2(pts[i - 1], i), p1 = P2(pts[i], i); c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.globalAlpha = 0.25 * A; c.strokeStyle = pal[2]; c.lineWidth = 3; c.stroke(); c.globalAlpha = 0.9 * A; c.strokeStyle = pal[0]; c.lineWidth = 1.1; c.stroke(); }
        if (a.shape === SHAPES.wheel) for (let i = 0; i < 6; i++) { const ang = a.rot + i / 6 * TAU; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ang) * sz * 0.5, cy + Math.sin(ang) * sz * 0.5); c.globalAlpha = 0.6 * A; c.strokeStyle = pal[0]; c.lineWidth = 0.9; c.stroke(); }
        break;
      }
      case "musicspren": {
        const f = Math.min(1, a.t / 0.3, (a.life - a.t) / 0.6) * A;
        for (let j = 0; j < 18; j++) { const u = a.t * 5 - j * 0.12, z = Math.cos(u * 1.3); glow(c, a.x + Math.sin(u * 2) * a.r * (0.6 + 0.4 * z), a.y + Math.sin(u * 3 + 0.6) * a.r * 0.7 + j * 0.6, s * (0.011 + 0.007 * z) * (1 - j / 24), j < 2 ? pal[1] : pal[0], (1 - j / 18) * (0.45 + 0.3 * z) * f, j === 0); }
        break;
      }
      case "flamespren": glow(c, a.x, a.y, s * 0.016, pal[0], 0.55 * A); glow(c, a.x, a.y, s * 0.005, pal[1], A, 1); break;
      case "painspren": {
        const dir = (a.dir ?? 0) + (a.latched ? Math.sin(t * 2 + a.seed) * 0.1 : 0), pr = s * 0.007 * a.sz;
        glow(c, a.x, a.y, pr * 3, pal[0], 0.35 * A);
        c.lineCap = "round";
        for (let f = 0; f < 5; f++) {
          const thumb = f === 0, spread = (f - 2) * 0.38 + (thumb ? -0.35 : 0), curl = Math.sin(t * (a.latched ? 1.5 : 6) + f * 1.3 + a.seed) * 0.3, L = s * 0.026 * a.sz * (thumb ? 0.55 : f === 4 ? 0.75 : 1);
          const bx = a.x + Math.cos(dir + spread * 1.4) * pr, by = a.y + Math.sin(dir + spread * 1.4) * pr, mx = bx + Math.cos(dir + spread) * L * 0.55, my = by + Math.sin(dir + spread) * L * 0.55;
          c.beginPath(); c.moveTo(bx, by); c.lineTo(mx, my); c.lineTo(mx + Math.cos(dir + spread + curl) * L * 0.5, my + Math.sin(dir + spread + curl) * L * 0.5);
          c.globalAlpha = 0.3 * A; c.strokeStyle = pal[2]; c.lineWidth = 2.4; c.stroke(); c.globalAlpha = 0.85 * A; c.strokeStyle = pal[0]; c.lineWidth = 0.9; c.stroke();
        }
        break;
      }
      case "rotspren": glow(c, a.x, a.y, s * 0.008, pal[2], 0.55 * A); glow(c, a.x, a.y, s * 0.0035, pal[0], 0.9 * A, 1); break;
      case "fearspren": {
        const rise = ease(clamp((t - a.born) / 0.8, 0, 1)), ang = Math.atan2((a.ty ?? a.y) - a.y, (a.tx ?? a.x) - a.x), str = 1 + 0.8 * rise, rr = s * 0.014 * a.sz, wob = Math.sin(t * 5 + a.ph) * 0.12;
        over(c); c.save(); c.translate(a.x, a.y); c.rotate(ang + wob); c.globalAlpha = 0.85 * A * rise;
        c.fillStyle = pal[2]; c.beginPath(); c.ellipse(rr * (str - 1), 0, rr * str, rr * 0.95, 0, 0, TAU); c.fill();
        c.fillStyle = pal[0]; c.beginPath(); c.ellipse(rr * (str - 1) * 1.1, -rr * 0.15, rr * str * 0.7, rr * 0.55, 0, 0, TAU); c.fill(); c.restore(); add(c);
        glow(c, a.x + Math.cos(ang) * rr * str, a.y + Math.sin(ang) * rr * str, rr * 0.6, pal[1], 0.5 * A * rise, 1);
        break;
      }
      case "anticipationspren": {
        const grow = ease(clamp((t - a.born) / 0.5, 0, 1)), [wx] = windAt(a.x, a.y), N = 10, whip = a.whip || 1;
        let px = a.x, py = a.y;
        for (let i = 1; i <= N; i++) { const f = i / N, L = a.L * grow; const x = a.x + f * f * L * (0.35 + wx * 0.01) + Math.sin(f * 7 - t * 6 * whip + a.ph) * s * 0.012 * f * whip, y = a.y - f * L * 0.9; c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.globalAlpha = 0.55 * A; c.strokeStyle = pal[2]; c.lineWidth = s * 0.01 * (1 - f * 0.7); c.stroke(); c.globalAlpha = 0.75 * A; c.strokeStyle = pal[0]; c.lineWidth = s * 0.004 * (1 - f * 0.6); c.stroke(); px = x; py = y; }
        glow(c, a.x, a.y, s * 0.012, pal[0], 0.6 * A);
        break;
      }
      case "angerspren": {
        const rw = a.rw * Math.min(1, a.t * 2);
        over(c); c.globalAlpha = 0.95 * A; c.fillStyle = pal[2]; c.beginPath(); c.ellipse(a.x, a.y, rw, rw * 0.35, 0, 0, TAU); c.fill();
        c.globalAlpha = 0.85 * A; c.fillStyle = pal[0]; c.beginPath(); c.ellipse(a.x, a.y - rw * 0.04, rw * 0.78, rw * 0.24, 0, 0, TAU); c.fill();
        a.bub.forEach((b) => { const life = (t * b.sp + b.ph) % 1, bx = a.x + b.ox * rw * 0.55, br = s * 0.008 * Math.min(1, life * 2.5); if (life < 0.85) { c.globalAlpha = 0.9 * A; c.fillStyle = pal[0]; c.beginPath(); c.arc(bx, a.y - br * 0.4, br, Math.PI, TAU); c.fill(); } else { const q = (life - 0.85) / 0.15; c.globalAlpha = 0.6 * (1 - q) * A; c.strokeStyle = pal[1]; c.lineWidth = 0.8; c.beginPath(); c.ellipse(bx, a.y - br * 0.2, br * (1 + q * 1.5), br * 0.4 * (1 + q), 0, 0, TAU); c.stroke(); } });
        add(c); glow(c, a.x, a.y, rw * 1.5, pal[0], 0.2 * A);
        break;
      }
      case "gloryspren": {
        if (t < a.born) break;
        const p = a.anchor || a, life = ((t - a.born) * a.sp + a.ph) % 1, pop = Math.min(1, (t - a.born) / 0.25), r = s * 0.012 * a.sz * pop;
        const x = p.x + Math.cos(a.ang + t * 0.08) * s * a.d, y = p.y - s * 0.05 + Math.sin(a.ang + t * 0.08) * s * a.d * 0.7 - life * s * 0.02;
        a.x = x; a.y = y;
        glow(c, x, y, r * 2.4, pal[0], 0.35 * A);
        over(c); c.globalAlpha = 0.7 * A; c.strokeStyle = pal[1]; c.lineWidth = 0.8; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); add(c);
        glow(c, x - r * 0.35, y - r * 0.35, r * 0.4, pal[1], 0.9 * A, 1);
        break;
      }
      case "hungerspren": glow(c, a.x, a.y, s * 0.007, pal[0], 0.6 * A); glow(c, a.x, a.y, s * 0.0025, pal[1], A, 1); break;
      case "laughterspren": { const dir = a.ang + (a.sp > 0 ? Math.PI / 2 : -Math.PI / 2); for (let j = 0; j < 4; j++) glow(c, a.x - Math.cos(dir) * j * s * 0.006, a.y - Math.sin(dir) * j * s * 0.0045, s * (0.008 - j * 0.0015), pal[j ? 2 : 0], (0.75 - j * 0.15) * A, j === 0); break; }
      case "windspren": { const tr = a.trail, n = tr.length; for (let j = 0; j < n; j++) { const f = j / n; glow(c, tr[j][0], tr[j][1], s * (0.004 + 0.012 * f), pal[2], (0.06 + 0.5 * f * f) * A); } glow(c, a.x, a.y, s * 0.014, pal[1], 0.85 * A, 1); break; }
      case "lifespren": glow(c, a.x, a.y, s * 0.012, pal[2], 0.45 * A * Math.min(1, (a.life - a.t))); glow(c, a.x, a.y, s * 0.004, pal[0], A * Math.min(1, (a.life - a.t)), 1); break;
      case "rainspren": {
        const fh = s * 0.04 * (1 + 0.06 * Math.sin(t * 6 + a.ph)), fw = s * 0.012, lean = Math.sin(t * 2 + a.ph) * fw * 0.15;
        over(c); c.globalAlpha = 0.9 * A; c.fillStyle = pal[2];
        c.beginPath(); c.moveTo(a.x, a.y); c.bezierCurveTo(a.x - fw, a.y - fh * 0.35, a.x - fw * 0.4 + lean, a.y - fh * 0.8, a.x + lean, a.y - fh); c.bezierCurveTo(a.x + fw * 0.4 + lean, a.y - fh * 0.8, a.x + fw, a.y - fh * 0.35, a.x, a.y); c.fill();
        add(c); glow(c, a.x, a.y - fh * 0.35, fh * 0.9, pal[0], 0.45 * A); glow(c, a.x, a.y - fh * 0.3, fh * 0.25, pal[1], 0.9 * A, 1);
        break;
      }
      case "riverspren": { const tr = a.trail, n = tr.length; for (let j = 0; j < n; j++) { const f = j / n; glow(c, tr[j][0], tr[j][1], s * (0.005 + 0.012 * f), pal[2], (0.25 + 0.45 * f) * A); } glow(c, a.x, a.y, s * 0.01, pal[1], 0.9 * A, 1); break; }
      case "greatshell-spren": { const f = a.t / a.life; for (let j = 0; j < 8; j++) { const ff = Math.max(0, f - j * 0.025); glow(c, a.x + Math.sin(ff * 9 + a.sw) * s * 0.012, a.y + j * s * 0.008, s * (0.01 + ff * 0.02), pal[0], 0.2 * (1 - ff) * (1 - j / 8) * A); } break; }
      default: glow(c, a.x, a.y, s * 0.02, pal[0], A);
    }
  }
  function drawFx(c, t) {
    const s = S.s;
    S.fx.forEach((f) => {
      const u = f.t / f.life;
      if (f.type === "ring") { c.globalAlpha = 0.5 * (1 - u); c.strokeStyle = f.col; c.lineWidth = 1.5; c.beginPath(); c.ellipse(f.x, f.y, s * (0.02 + u * 0.08), s * (0.012 + u * 0.05), 0, 0, TAU); c.stroke(); }
      else if (f.type === "steam") { add(c); glow(c, f.x, f.y, f.r * (1 + u * 2), "#d9e2ea", 0.25 * (1 - u)); over(c); }
      else if (f.type === "drop") { c.globalAlpha = 0.5 * (1 - u); c.strokeStyle = "#a8c8ec"; c.lineWidth = 0.8; c.beginPath(); c.ellipse(f.x, f.y, 1 + u * 6, (1 + u * 6) * 0.45, 0, 0, TAU); c.stroke(); }
      else if (f.type === "ripple") { c.globalAlpha = 0.35 * (1 - u) * f.a; c.strokeStyle = "#a8f0e8"; c.lineWidth = 1; c.beginPath(); c.ellipse(f.x, f.y, 3 + u * s * 0.06, (3 + u * s * 0.06) * 0.6, 0, 0, TAU); c.stroke(); }
    });
    // the rain cloud over a drizzle
    if (ptr && ptr.rain) { add(c); for (let i = 0; i < 5; i++) glow(c, ptr.x + (i - 2) * s * 0.04, ptr.y - s * 0.09 + Math.sin(i * 2 + t) * 3, s * 0.07, "#8a9ab0", 0.18); over(c); c.globalAlpha = 0.35; c.strokeStyle = "#9fb8d8"; c.lineWidth = 0.8; c.beginPath(); for (let i = 0; i < 14; i++) { const x = ptr.x + R(-1, 1) * s * 0.11, y = ptr.y - s * 0.07 + rnd() * s * 0.12; c.moveTo(x, y); c.lineTo(x - 2, y + 7); } c.stroke(); }
  }
  function drawStorm(c, t) {
    const { W, H, s } = S, st = S.storm;
    if (RM) { const k = st.t < 0.6 ? st.t / 0.6 : Math.max(0, 1 - (st.t - 0.6) / 1.0); c.globalAlpha = 0.85 * k; c.fillStyle = "#0a0f17"; c.fillRect(0, 0, W, H); return; }
    // before the wall: windspren streaking west, thousands from ch 34 [wok:34]
    const pre = clamp(st.t / 0.7, 0, 1), many = at("wok:34");
    const n = many ? 1400 : 36, alpha = (many ? 0.28 : 0.6) * Math.min(1, st.t * 3) * (1 - clamp((st.t - 2.6) / 0.8, 0, 1));
    c.globalAlpha = alpha; c.strokeStyle = "#eaf6ff"; c.lineWidth = many ? 0.8 : 1.4; c.beginPath();
    for (let i = 0; i < n; i++) { const sp = 0.9 + ((i * 37) % 13) / 13, off = ((i * 73) % 101) / 101, y = ((i * 131) % 997) / 997 * H, x = W + 60 - (((t * sp + off) % 1.2) / 1.2) * (W + 200); const l = many ? 18 : 30; c.moveTo(x, y + Math.sin(x * 0.02 + i) * 3); c.lineTo(x + l, y); }
    c.stroke();
    // the wall: a curtain of rain and grit sweeping east to west, the storm behind it
    const x = st.x, band = s * 0.3, after = 1 - clamp((st.t - 2.3) / 1.1, 0, 1), on = Math.min(1, pre * 1.5);
    const back = c.createLinearGradient(x, 0, Math.min(W, x + band * 3), 0);
    back.addColorStop(0, "rgba(6,9,14,.88)"); back.addColorStop(1, `rgba(10,15,22,${0.62 * after})`);
    c.globalAlpha = on; c.fillStyle = back; c.fillRect(Math.max(0, x), 0, W, H);
    const front = c.createLinearGradient(x - band, 0, x + band * 0.7, 0);
    front.addColorStop(0, "rgba(150,170,195,0)"); front.addColorStop(0.45, "rgba(160,178,200,.22)"); front.addColorStop(0.6, "rgba(190,205,225,.42)"); front.addColorStop(1, "rgba(150,170,195,0)");
    c.fillStyle = front; c.fillRect(x - band, 0, band * 1.7, H);
    // rain, driven hard to the west
    c.globalAlpha = 0.55 * on * Math.max(after, 0.35); c.strokeStyle = "#c8d6e8"; c.lineWidth = 1.1; c.beginPath();
    const span = Math.max(0, W - x + band);
    for (let i = 0; i < 420; i++) { const rx = x - band * 0.4 + ((i * 53) % 211) / 211 * span, ry = ((i * 97 + t * 1400) % (H + 60)) - 30; c.moveTo(rx, ry); c.lineTo(rx - 16, ry + 26); }
    c.stroke();
    // grit along the front
    add(c); for (let i = 0; i < 26; i++) glow(c, x + Math.sin(i * 7.1 + t * 3) * band * 0.15, ((i * 61) % 101) / 101 * H, s * 0.05, "#9fb4cc", 0.12 * on); over(c);
    if (st.t > 0.8 && st.t < 2.4 && Math.sin(t * 19) > 0.985) { c.globalAlpha = 0.3; c.fillStyle = "#e6eeff"; c.fillRect(0, 0, W, H); }
  }

  // ------------------------------------------------------------------ UI
  const railEl = $("rail"), subsEl = $("subs"), groundsEl = $("grounds"), hintEl = $("hint");
  function drawRail() {
    railEl.innerHTML = TOOLS.map((t) => `<button type="button" class="hc-tool" data-tool="${t.id}" aria-pressed="${t.id === S.tool}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[t.id]}</svg>${P.esc(t.name)}</button>`).join("");
    railEl.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { S.tool = b.dataset.tool; drawRail(); drawSubs(); showSubHint(); }));
  }
  function drawSubs() {
    const t = toolOf();
    if (!t) { subsEl.innerHTML = ""; return; }
    subsEl.innerHTML = t.subs.map((s) => `<button type="button" class="hc-chip" role="radio" data-v="${s.id}" aria-checked="${S.sub[t.id] === s.id}">${s.gem ? `<i style="color:${s.gem.col};background:${s.gem.col}"></i>` : ""}${P.esc(s.name)}</button>`).join("");
    P.seg(subsEl, (v) => { S.sub[t.id] = v; showSubHint(); });
  }
  function drawGrounds() {
    groundsEl.innerHTML = GROUNDS.map((g) => `<button type="button" class="hc-chip" role="radio" data-v="${g.id}" aria-checked="${S.ground === g.id}"><span class="long">${P.esc(g.name)}</span><span class="short">${P.esc(g.short)}</span></button>`).join("")
      + (S.ground === "sketchpad" && LAMPS.length > 1 ? (() => { const l = LAMPS.find((q) => q.id === S.lamp); return `<button type="button" class="hc-chip lamp" id="lamp" title="${P.esc(l.name)} lamp over the page: tap for another gem" aria-label="${P.esc(l.name)} lamp"><i style="width:.6rem;height:.6rem;border-radius:50%;background:${l.col};box-shadow:0 0 8px ${l.col}"></i><span class="lbl">${P.esc(l.name)} lamp</span></button>`; })() : "");
    const lampBtn = groundsEl.querySelector("#lamp");
    if (lampBtn) lampBtn.addEventListener("click", () => { const i = LAMPS.findIndex((q) => q.id === S.lamp); S.lamp = LAMPS[(i + 1) % LAMPS.length].id; drawGrounds(); });
    P.seg({ querySelectorAll: () => groundsEl.querySelectorAll("[role=radio]") }, (v) => setGround(v));
  }
  function setGround(id) {
    if (S.ground === id) return;
    S.ground = id;
    if (id === "shinovar") { say("shinovar", "Rysn"); }
    S.puddles = [];
    S.agents.forEach((a) => { if (a.k === "riverspren" || id === "shinovar") a.out = true; });
    S.props.forEach((p) => { if (id === "purelake" && p.type === "torch") douse(p); });
    paintGround(); renderInk(); drawGrounds();
  }
  function showSubHint() { const s = subOf(); if (s) { hintEl.innerHTML = `<b>${P.esc(s.name)}</b>${P.esc(s.hint)}`; hintEl.classList.remove("off"); clearTimeout(S.hintT); S.hintT = setTimeout(hideHint, 3200); } }
  function hideHint() { hintEl.classList.add("off"); }
  function syncButtons() { $("undo").disabled = !S.undo.length; $("storm").hidden = !at("wok:4"); }
  $("undo").addEventListener("click", () => { const f = S.undo.pop(); if (f) f(); syncButtons(); });
  $("clear").addEventListener("click", () => { S.strokes = []; S.props = []; S.agents = []; S.fx = []; S.gusts = []; S.puddles = []; S.undo = []; S.meter = 0; if (world) { world.sites.forEach((q) => { q.wet = 0; }); world.buds.forEach((b) => { b.wet = 0; }); world.shale.forEach((b) => { b.wet = 0; }); } renderInk(); syncButtons(); allLoopsOff(); });
  $("storm").addEventListener("click", callStorm);
  const soundBtn = $("sound");
  function syncSound() { soundBtn.setAttribute("aria-pressed", String(!S.mute)); soundBtn.querySelector(".w").toggleAttribute("hidden", S.mute); soundBtn.querySelector(".m").toggleAttribute("hidden", !S.mute); soundBtn.title = S.mute ? "Sound off" : "Sound on"; if (master) master.gain.value = S.mute ? 0 : 0.9; }
  soundBtn.addEventListener("click", () => { S.mute = !S.mute; try { localStorage.setItem("palanaeum.spren.mute", S.mute ? "1" : "0"); } catch (e) { /* storage off */ } audioUp(); if (S.mute) allLoopsOff(); syncSound(); });
  soundBtn.hidden = !SND;
  const wordsBtn = $("words");
  wordsBtn.addEventListener("click", () => { const on = wordsBtn.getAttribute("aria-pressed") !== "true"; wordsBtn.setAttribute("aria-pressed", String(on)); $("whisper").classList.toggle("nowords", !on); });

  // Lacquer and save: the whole stage at twice the size, with a stamp
  $("save").addEventListener("click", () => {
    const k = 2, out = document.createElement("canvas");
    out.width = Math.round(S.W * k); out.height = Math.round(S.H * k);
    const c = out.getContext("2d");
    draw(c, k);
    c.setTransform(k, 0, 0, k, 0, 0);
    const u = P.units[LIM], label = `The Wade of Kings · Dispatch #012 · safe through ${u ? u.short : ""}`;
    c.font = `500 ${Math.max(10, S.s * 0.022)}px Georgia, serif`;
    const tw = c.measureText(label).width, pad = 8, x = S.W - tw - pad * 3, y = S.H - pad * 3 - 14;
    c.globalAlpha = 0.85; c.fillStyle = "#ece4d2"; c.fillRect(x, y, tw + pad * 2, 22);
    c.globalAlpha = 1; c.fillStyle = "#3a2f22"; c.fillText(label, x + pad, y + 15);
    const done = (url) => { const a = document.createElement("a"); a.href = url; a.download = `the-field-${u ? u.id.replace(":", "-") : "wok"}.png`; document.body.append(a); a.click(); a.remove(); };
    if (out.toBlob) out.toBlob((b) => { const url = URL.createObjectURL(b); done(url); setTimeout(() => URL.revokeObjectURL(url), 4000); }, "image/png");
    else done(out.toDataURL("image/png"));
    play("brush", { gain: 0.4 });
  });

  // ------------------------------------------------------------------ size and the loop
  function resize() {
    const b = stage.getBoundingClientRect();
    if (b.width < 20 || b.height < 20) return;   // the tab is hidden: keep everything as it is
    const W = Math.round(b.width), H = Math.round(b.height);
    if (W === S.W && H === S.H) return;
    const fx = S.W ? W / S.W : 1, fy = S.H ? H / S.H : 1;
    if (S.W) {
      const sc = (o) => { o.x *= fx; o.y *= fy; };
      S.strokes.forEach((st) => st.pts.forEach((q) => { q[0] *= fx; q[1] *= fy; }));
      S.props.forEach((p) => { sc(p); if (p.pts) p.pts.forEach((q) => { q[0] *= fx; q[1] *= fy; }); if (p.tx !== undefined) { p.tx *= fx; p.ty *= fy; } });
      S.agents.forEach((a) => { sc(a); if (a.trail) a.trail.length = 0; if (a.cx !== undefined) { a.cx *= fx; a.cy *= fy; } if (a.target) a.target = [a.target[0] * fx, a.target[1] * fy]; });
      (S.puddles || []).forEach(sc);
    }
    S.W = W; S.H = H; S.s = Math.min(W, H); S.dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * S.dpr); cv.height = Math.round(H * S.dpr);
    buildWorld(); paintGround(); renderInk();
  }
  const ctx = cv.getContext("2d");
  let raf = 0, last = 0;
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    update(dt);
    draw(ctx, S.dpr);
    if (S.active && S.onScreen && !document.hidden) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  const wake = () => { if (!raf && S.active && S.onScreen && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };
  if ("ResizeObserver" in window) new ResizeObserver(() => { resize(); draw(ctx, S.dpr); }).observe(stage);
  window.addEventListener("resize", resize);
  if ("IntersectionObserver" in window) new IntersectionObserver((es) => { S.onScreen = es[0].isIntersecting; wake(); }).observe(stage);
  document.addEventListener("visibilitychange", () => { if (document.hidden) allLoopsOff(); wake(); });

  // ------------------------------------------------------------------ start
  resize();
  drawRail(); drawSubs(); drawGrounds(); drawLog(); syncButtons(); syncSound();
  if (!TOOLS.length || !KINDS.length) {
    stage.insertAdjacentHTML("beforeend", `<div class="hc-empty"><div><strong>No spren yet</strong><p>At your bookmark the book hasn't shown a spren. Read on, then come back.</p></div></div>`);
  } else {
    const s0 = subOf();
    hintEl.innerHTML = `<b>The Field</b>Spren come to what you do. ${s0 ? P.esc(s0.hint) : ""}`;
  }
  draw(ctx, S.dpr);
  wake();

  // the tabs pause and resume this; the rig drives it through __FIELD_DEBUG
  window.HCField = { active(on) { S.active = on; if (!on) { allLoopsOff(); openLog(false); } wake(); } };
  window.__FIELD_DEBUG = {
    S, TOOLS, GROUNDS, KINDS, SAY, CAP,
    counts() { const o = {}; S.agents.forEach((a) => { if (!a.out) o[a.k] = (o[a.k] || 0) + 1; }); return o; },
    step(sec, dt = 1 / 60) { for (let t = 0; t < sec; t += dt) update(dt); draw(ctx, S.dpr); },
    pick(tool, sub) { S.tool = tool; if (sub) S.sub[tool] = sub; drawRail(); drawSubs(); },
    ground: setGround,
    // a pointer path in stage pixels: [[x, y], ...]; hold keeps the pointer down that many seconds
    path(pts, o = {}) {
      const p = { x: pts[0][0], y: pts[0][1], x0: pts[0][0], y0: pts[0][1], t0: S.t, pts: [pts[0].slice()], len: 0, moved: false, id: -1, tool: S.tool, sub: S.sub[S.tool], drag: null, rev: [], tug: 0 };
      ptr = p; down(p);
      for (let i = 1; i < pts.length; i++) { const [x, y] = pts[i], lx = p.x, ly = p.y; p.len += dist(x, y, lx, ly); p.vx = x - lx; p.vy = y - ly; p.x = x; p.y = y; p.pts.push([x, y]); S.hover = { x, y, t: S.t }; S.hv = dist(x, y, lx, ly) / (o.dt || 1 / 60); move(p, lx, ly); update(o.dt || 1 / 60); }
      if (o.hold) for (let t = 0; t < o.hold; t += 1 / 60) update(1 / 60);
      up(p); ptr = null;
    },
    storm: callStorm,
    draw: () => draw(ctx, S.dpr),
    tick(dt = 1 / 60) { update(dt); draw(ctx, S.dpr); },
    say: (k) => SAY[k],
  };
})();
