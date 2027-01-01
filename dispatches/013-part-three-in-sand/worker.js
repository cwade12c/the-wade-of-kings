// Part Three, in Sand · where every grain goes. Runs off the page's own thread.
// A picture is cut in half by weight, across, then down, seventeen times; each last sliver holds one grain.
// Every picture is cut in the same order, so a grain's place in one picture is near its place in the next.
const G = 640, DEPTH = 17, N = 1 << DEPTH, F = 256;
const S = new Float64Array((G + 1) * (G + 1)), W = G + 1;
let seed = 1; const rnd = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
function sat(d) { S.fill(0); for (let y = 0; y < G; y++) { let row = 0; for (let x = 0; x < G; x++) { row += d[y * G + x]; S[(y + 1) * W + x + 1] = S[y * W + x + 1] + row; } } }
function colAt(x, ya, fa, yb, fb) { const i = x | 0, f = x - i, j = i < G ? 1 : 0; const c = (k) => (S[yb * W + k] * (1 - fb) + S[(yb < G ? yb + 1 : yb) * W + k] * fb) - (S[ya * W + k] * (1 - fa) + S[(ya < G ? ya + 1 : ya) * W + k] * fa); return f ? c(i) * (1 - f) + c(i + j) * f : c(i); }
function rowAt(y, xa, fa, xb, fb) { const i = y | 0, f = y - i, j = i < G ? 1 : 0; const c = (k) => (S[k * W + xb] * (1 - fb) + S[k * W + (xb < G ? xb + 1 : xb)] * fb) - (S[k * W + xa] * (1 - fa) + S[k * W + (xa < G ? xa + 1 : xa)] * fa); return f ? c(i) * (1 - f) + c(i + j) * f : c(i); }
function place(d) {
  sat(d); const out = new Uint16Array(N * 2); seed = 77;
  const go = (x0, x1, y0, y1, id, depth) => {
    if (depth === DEPTH) { const x = (x0 + x1) / 2 + (x1 - x0) * (rnd() - .5) * .8, y = (y0 + y1) / 2 + (y1 - y0) * (rnd() - .5) * .8; out[id * 2] = x / G * 65535; out[id * 2 + 1] = y / G * 65535; return; }
    const across = !(depth & 1), at = across ? colAt : rowAt, p0 = across ? y0 : x0, p1 = across ? y1 : x1; let a = across ? x0 : y0, b = across ? x1 : y1;
    const ia = p0 | 0, fa = p0 - ia, ib = p1 | 0, fb = p1 - ib, lo = at(a, ia, fa, ib, fb), hi = at(b, ia, fa, ib, fb), want = (lo + hi) / 2; let va = lo, vb = hi;
    for (let k = 0; k < 24 && b - a > .01; k++) { let m = (a + b) / 2; if (k & 1 && vb > va) m = a + (b - a) * Math.min(.95, Math.max(.05, (want - va) / (vb - va))); const v = at(m, ia, fa, ib, fb); if (v < want) { a = m; va = v; } else { b = m; vb = v; } }
    const m = (a + b) / 2; if (across) { go(x0, m, y0, y1, id, depth + 1); go(m, x1, y0, y1, id | (1 << (DEPTH - 1 - depth)), depth + 1); } else { go(x0, x1, y0, m, id, depth + 1); go(x0, x1, m, y1, id | (1 << (DEPTH - 1 - depth)), depth + 1); }
  }; go(0, G, 0, G, 0, 0); return out;
}
// sand that the picture doesn't need is thrown to the edge, as it is on a real plate
function spare(d, per) {
  let sum = 0, rim = 0; const want = N / per, at = [], off = []; for (let i = 0; i < G * G; i++) sum += d[i];
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const r = Math.hypot(x - G / 2 + .5, y - G / 2 + .5) / (G / 2); if (r > .965 && r < .985) { at.push(y * G + x); rim++; } else if (r > 1.07) off.push(y * G + x); }
  if (sum < want) { const e = Math.min(.34, (want - sum) / rim), o = (want - sum - e * rim) / off.length; for (const i of at) d[i] += e * (.3 + 1.4 * rnd()); for (const i of off) d[i] = o; } return d;
}
const bessel = (n, x) => { let s = 0; for (let k = 0; k < 96; k++) { const a = Math.PI * (k + .5) / 96; s += Math.cos(n * a - x * Math.sin(a)); } return s / 96; };
// how a round plate moves when it is bowed at one point on its edge
function wave(m, turn) {
  const R = 1024, tab = m.map(([n, k, a]) => { const t = new Float64Array(R + 2); let top = 0; for (let i = 0; i < R + 2; i++) { t[i] = bessel(n, k * i / R); top = Math.max(top, Math.abs(t[i])); } return t.map((v) => v / top * a); });
  return (x, y) => { const r = Math.hypot(x, y), q = Math.min(R, r * R), i = q | 0, f = q - i, th = Math.atan2(y, x) - turn; let u = 0; for (let j = 0; j < m.length; j++) u += (tab[j][i] * (1 - f) + tab[j][i + 1] * f) * Math.cos(m[j][0] * th); return u; };
}
function figure(m, turn) {
  const u = wave(m, turn), d = new Float32Array(G * G), v = new Float32Array(G * G), f = new Uint8Array(F * F);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) v[y * G + x] = u((x + .5) / G * 2 - 1, (y + .5) / G * 2 - 1);
  for (let y = 1; y < G - 1; y++) for (let x = 1; x < G - 1; x++) { const r = Math.hypot((x + .5) / G * 2 - 1, (y + .5) / G * 2 - 1); if (r > .955) continue; const i = y * G + x, g = Math.hypot(v[i + 1] - v[i - 1], v[i + G] - v[i - G]) * G / 4, w = Math.abs(v[i]) / (g + .9) / .0125; d[i] = Math.exp(-w * w) + .05 * Math.exp(-w * .5); }
  for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) f[y * F + x] = 127.5 + 127 * Math.max(-1, Math.min(1, u((x + .5) / F * 2 - 1, (y + .5) / F * 2 - 1)));
  return [d, f];
}
onmessage = ({ data: q }) => {
  let d, f = null;
  if (q.modes) [d, f] = figure(q.modes, q.turn);
  else { d = new Float32Array(G * G); const g = q.grey; for (let i = 0; i < G * G; i++) { const x = i % G, y = i / G | 0, r = Math.hypot(x - G / 2 + .5, y - G / 2 + .5) / (G / 2); if (r < .958) { const l = Math.max(0, g[i] / 255 - .05) / .95; d[i] = Math.pow(l, 1.45) + 1e-5; } } spare(d, q.per || 1.7); }
  const p = place(d); postMessage({ layer: q.layer, p, f, slot: q.slot }, f ? [p.buffer, f.buffer] : [p.buffer]);
};
