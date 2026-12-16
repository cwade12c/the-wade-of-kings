// The Atlas, alive (playbooks/atlas/alive.md). The engraved plate becomes a lit land: raking light
// crosses it, the weather a chapter's own page shows comes over that chapter's place, journeys are
// drawn in light, and Play tilts into a camera that follows each chapter's stops.
//
// The engraved plate shows first and stays the fallback: without WebGL 2, on a software renderer,
// when the context is lost or frames stay too slow, the page keeps today's plate and says nothing.
// Everything here reads only what the Atlas already shows for the chapter on screen: its scene
// (marks and lines), its chapter number, and that chapter's own weather row. Every frame is a
// function of the clock and the chapter's beat; nothing is drawn from another chapter.

const lit = (window.atlasLit ||= {});
const Q = new URLSearchParams(location.search);
const KEY = "palanaeum.land";
const remember = (v) => {
  try {
    v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY);
  } catch (e) {
    /* storage off: the choice lasts the visit */
  }
};
const recall = () => {
  try {
    return localStorage.getItem(KEY);
  } catch (e) {
    return null;
  }
};
const REDUCED = !!(window.P?.reducedMotion ?? matchMedia("(prefers-reduced-motion: reduce)").matches);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  lerp = (a, b, t) => a + (b - a) * t,
  sm = (a, b, x) => {
    const u = clamp((x - a) / (b - a));
    return u * u * (3 - 2 * u);
  },
  rad = (d) => (d * Math.PI) / 180;

// ---- who gets the lit land ---------------------------------------------------------------------
// WebGL 2 at all (the reader may then choose it), and a hardware one (it's on unless they've said
// no). One small context, made once, after the page has loaded, so the plate never waits for it.
let probed = null;
function probe() {
  if (probed) return probed;
  probed = { gl2: false, strong: false };
  try {
    const c = document.createElement("canvas"),
      gl = c.getContext("webgl2", { antialias: false, depth: false });
    if (gl) {
      const info = gl.getExtension("WEBGL_debug_renderer_info"),
        name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      probed = { gl2: true, strong: !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name), name };
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch (e) {
    /* no WebGL: the plate */
  }
  return probed;
}
const visit = (Q.get("land") || "").toLowerCase(); // ?land=plate or ?land=lit: this visit only
const wants = () =>
  probe().gl2 &&
  (visit === "plate" ? false : visit === "lit" ? true : recall() === "plate" ? false : recall() === "lit" || probe().strong);
let wanted = null;
Object.defineProperty(lit, "available", { get: () => probe().gl2, configurable: true });
Object.defineProperty(lit, "wanted", {
  get: () => (wanted ??= wants()),
  set: (v) => (wanted = v),
  configurable: true,
});
lit.on = false;
lit.failed = null;
lit.choose = (on) => {
  remember(on ? "lit" : "plate");
  if (on) lit.failed = null;
  lit.wanted = !!on && lit.available;
  if (lit.wanted) start();
  else stop();
};
// The overlay and the page call these; they do nothing until the land is running.
lit.view = () => run?.view();
lit.scene = () => run?.scene();
lit.sync = () => run?.sync();

const chartReady = new Promise((done) => {
  if (lit.chart) done(lit.chart);
  else lit.onchart = () => done(lit.chart);
});
let run = null,
  starting = false;
async function start() {
  if (run || starting || !lit.wanted || lit.failed) return;
  starting = true;
  try {
    const chart = await chartReady;
    if (!lit.wanted) return;
    const [THREE, GL] = await Promise.all([import("three"), import("./atlas-lit-gl.js?v=edition-3")]);
    if (!lit.wanted) return;
    run = await GL.build(THREE, chart, { lit, Q, REDUCED, clamp, lerp, sm, rad, mulberry, beatFor, weatherAt, lightAt, dirOf, REF, STATIC_PER_SHARE, stop });
    lit.on = true;
  } catch (e) {
    lit.failed = lit.failed || "error";
    stop();
    if (Q.has("litdebug")) console.warn("atlas-lit:", e);
  } finally {
    starting = false;
  }
}
function stop() {
  const r = run;
  run = null;
  lit.on = false;
  if (r) r.dispose();
  const chart = document.getElementById("chart");
  chart?.classList.remove("lit-on", "lit-tilt", "lit-ready");
  document.getElementById("lit")?.remove();
}
lit.debug = () => ({ ...(run?.debug() ?? { on: false, failed: lit.failed, available: lit.available, wanted: lit.wanted }), gpu: probed?.name });
lit.hold = (o) => run?.hold(o);
lit.parts = () => run?.parts;
lit.project = (x, z) => run?.project(x, z);
// the weather's rules, for the rig's sweep (tools/shots/rig/atlas-lit.mjs runs them in Node)
lit.rules = () => ({ PART, beatFor, weatherAt, lightAt, env, FLASH_GAP, STATIC_PER_SHARE });
lit.bench = (n) => run?.bench(n);
if (document.readyState === "complete") start();
else addEventListener("load", () => start(), { once: true });

// ---- the beat: what a chapter's weather does over its time on screen -----------------------------
// Each part of the weather takes a share of the chapter's beat. A front's place is measured from
// the chapter's place along x (east positive); storms come in from the east and go west [wok:27].
const PART = {
  //        share, front from → to, cloud, onyx, rain, dark, dust, wind, wet, sheet, strikes per share
  lull:    { w: 1.0, f: [300, 175], cloud: [0.0, 0.7], storm: 1, rain: 0, dark: [0.0, 0.3], dust: 0, wind: 0.08, wet: 0, sheet: [0, 0.3], hits: 0.6 },
  wall:    { w: 1.1, f: [175, -8], cloud: [0.78, 0.95], storm: 1, rain: 1, dark: [0.3, 0.62], dust: 1, wind: 1.1, wet: [0, 0.4], sheet: [0.5, 1], hits: 3 },
  storm:   { w: 1.4, f: [-8, -105], cloud: [1, 1], storm: 1, rain: 1, dark: [0.78, 0.74], dust: 0, wind: 1.7, wet: 1, sheet: [1, 0.7], hits: 5 },
  still:   { w: 0.45, f: [-105, -118], cloud: [1, 1], storm: 1, rain: 1, dark: [0.86, 0.86], dust: 0, wind: 0.02, wet: 1, sheet: [0.6, 0.6], hits: 0, still: 1 },
  tail:    { w: 1.0, f: [-118, -235], cloud: [0.9, 0.7], storm: 1, rain: [0.85, 0.6], dark: [0.55, 0.35], dust: 0, wind: 1.0, wet: 1, sheet: [0.6, 0.3], hits: 2.5 },
  riddens: { w: 1.0, f: [-235, -360], cloud: [0.62, 0.42], storm: [0.85, 0.6], rain: [0.45, 0.22], dark: [0.32, 0.14], dust: 0, wind: 0.5, wet: 1, sheet: [0.3, 0], hits: 0.7 },
  after:   { w: 0.9, f: [-360, -520], cloud: [0.3, 0.0], storm: 0.5, rain: 0, dark: [0.1, 0.0], dust: 0, wind: 0.3, wet: [1, 0.85], sheet: 0, hits: 0.2 },
  rain:    { w: 1.2, front: false, cloud: [0.35, 0.58], storm: 0, rain: [0.3, 0.55], dark: [0.08, 0.2], dust: 0, wind: 0.4, wet: [0.2, 0.8], sheet: 0, hits: 0 },
  weeping: { w: 1.0, front: false, cloud: [0.66, 0.66], storm: 0, rain: [0.45, 0.45], dark: [0.24, 0.24], dust: 0, wind: 0.25, wet: 1, sheet: 0, hits: 0, steady: 1 },
};
const STATIC_PER_SHARE = 6.5; // seconds a share lasts when the reader stays on the chapter
const span = (v, u) => (Array.isArray(v) ? lerp(v[0], v[1], u) : v);
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// A chapter's beat: its parts laid end to end, the front continuous across them, and its strokes of
// lightning placed by a seed from the chapter's number alone.
function beatFor(row, xy) {
  if (!row) return null;
  const parts = [];
  let at = 0,
    front = null;
  for (const name of row.show) {
    const P = PART[name];
    const f0 = P.f ? (front ?? P.f[0]) : null,
      f1 = P.f ? f0 + (P.f[1] - P.f[0]) : null;
    parts.push({ name, P, from: at, to: at + P.w, f0, f1 });
    at += P.w;
    if (P.f) front = f1;
  }
  const rnd = mulberry(9001 + row.h * 7919),
    strikes = [];
  for (const part of parts) {
    const n = Math.round(part.P.hits * part.P.w);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.2 + 0.6 * rnd()) / n;
      const first = part.name === "storm" && i === 0;
      strikes.push({
        at: part.from + (first ? 0.04 : u) * part.P.w,
        // in the wall, the strokes light the cloud behind the front; in the storm, around the place
        dx: part.name === "storm" || part.name === "still" ? (rnd() - 0.5) * 110 : 25 + rnd() * 90,
        dz: (rnd() - 0.5) * 150,
        k: first ? 1.6 : 0.55 + 0.7 * rnd(),
        all: first ? 1 : part.name === "storm" && rnd() < 0.3 ? 0.45 : 0,
        bolt: Math.floor(rnd() * 6),
        part,
      });
    }
    if (part.name === "still") strikes.push({ at: part.to - 0.02, dx: 0, dz: 0, k: 1.4, all: 0.6, bolt: 2, part });
  }
  strikes.sort((a, b) => a.at - b.at);
  return { h: row.h, xy, parts, total: at, strikes, steady: parts.length === 1 && !!parts[0].P.steady };
}
// One soft pulse per stroke, and strokes at least FLASH_GAP seconds apart however fast Play runs:
// never more than three flashes in a second (WCAG 2.3.1), and none under reduced motion.
const FLASH_GAP = 0.4;
const env = (d) => (d < 0 || d > 0.6 ? 0 : sm(0, 0.03, d) * Math.exp(-Math.max(0, d - 0.03) / 0.11));
// The weather at beat time b (shares since the chapter came on screen), with sec the seconds a share
// lasts now (for the lightning's own speed, which never compresses).
function weatherAt(beat, b, sec) {
  const W = { front: 0, frontOn: 0, cloud: 0, storm: 0, rain: 0, dark: 0, dust: 0, wind: 0.15, wet: 0, sheet: 0, still: 0, flash: [0, 0, 0, 0], bolt: null };
  if (!beat) return W;
  const end = beat.total;
  let bb = beat.steady ? b % end : Math.min(b, end - 1e-4);
  const part = beat.parts.find((p) => bb >= p.from && bb < p.to) || beat.parts.at(-1);
  const u = clamp((bb - part.from) / part.P.w),
    P = part.P;
  W.frontOn = P.front === false ? 0 : 1;
  W.front = beat.xy[0] + (part.f0 != null ? lerp(part.f0, part.f1, u) : 0);
  W.cloud = span(P.cloud, u);
  W.storm = span(P.storm, u);
  W.rain = span(P.rain, u);
  W.dark = span(P.dark, u);
  W.dust = span(P.dust, u) * (part.name === "wall" ? sm(0, 0.25, u) * (1 - sm(0.85, 1, u)) : 1);
  W.wind = span(P.wind, u);
  W.wet = span(P.wet, u);
  W.sheet = span(P.sheet, u);
  W.still = P.still ? sm(0, 0.12, u) * (1 - sm(0.9, 1, u)) : 0;
  // ease between parts so nothing jumps where one part hands to the next
  const i = beat.parts.indexOf(part),
    next = beat.parts[i + 1];
  if (next && u > 0.85) {
    const k = sm(0.85, 1, u),
      N = next.P;
    W.cloud = lerp(W.cloud, span(N.cloud, 0), k);
    W.rain = lerp(W.rain, span(N.rain, 0), k);
    W.dark = lerp(W.dark, span(N.dark, 0), k);
    W.storm = lerp(W.storm, span(N.storm, 0), k);
    W.wind = lerp(W.wind, span(N.wind, 0), k);
    W.sheet = lerp(W.sheet, span(N.sheet, 0), k);
    if (N.front === false && P.front !== false) W.frontOn = 1 - k;
    else if (P.front === false && N.front !== false) W.frontOn = k;
  }
  // after a beat ends on the storm itself, the storm holds, a little calmer
  if (!beat.steady && b > end) W.cloud *= 0.9;
  // lightning: the latest stroke still alive
  let best = 0,
    kept = -Infinity;
  const hold = b > end && !beat.steady ? Math.floor((b - end) / 0.9) : -1;
  for (const s of beat.strikes) {
    let at = s.at;
    if (beat.steady) at += Math.floor(b / end) * end;
    if (at > b) break;
    if ((at - kept) * sec < FLASH_GAP) continue;
    kept = at;
    const e = env((b - at) * sec) * s.k;
    if (e > best) {
      best = e;
      W.flash = [beat.xy[0] + (s.part.name === "storm" || s.part.name === "still" ? s.dx : W.front - beat.xy[0] + s.dx), beat.xy[1] + s.dz, e, e * s.all * 0.4];
      W.bolt = s.bolt;
    }
  }
  // a storm that holds keeps flashing, at a calmer pace, from strokes laid by the same seed
  if (hold >= 0 && part.name === "storm") {
    const r = mulberry(beat.h * 131 + hold);
    const at = end + hold * 0.9 + 0.2 * r(),
      e = env((b - at) * sec) * (0.5 + 0.6 * r());
    if (e > best && (at - kept) * sec >= FLASH_GAP) {
      W.flash = [beat.xy[0] + (r() - 0.5) * 110, beat.xy[1] + (r() - 0.5) * 150, e, 0];
      W.bolt = Math.floor(r() * 6);
    }
  }
  if (REDUCED) {
    W.flash = [0, 0, 0, 0];
    W.bolt = null;
  }
  return W;
}

// ---- the light: a raking lamp crossing the plate ---------------------------------------------------
// The plate's own relief is lit from about 143° (south-east), so the light passes through that pose
// at midday and the plate reads as itself. The cycle is slow (150 s) and never goes dark.
const REF = { az: 143, el: 35 };
function lightAt(t) {
  if (REDUCED) return { az: REF.az, el: REF.el, k: 1 };
  const u = (t % 150) / 150;
  if (u < 0.86) {
    const d = u / 0.86;
    return { az: 70 + 145 * d, el: 9 + 37 * Math.sin(Math.PI * d), k: 1 };
  }
  const d = (u - 0.86) / 0.14;
  return { az: 215 - 145 * sm(0, 1, d), el: 9, k: 1 - 0.72 * Math.sin(Math.PI * d) };
}
const dirOf = (az, el, out) =>
  out.set(Math.sin(rad(az)) * Math.cos(rad(el)), Math.sin(rad(el)), -Math.cos(rad(az)) * Math.cos(rad(el)));

