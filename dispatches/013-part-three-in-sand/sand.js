// Part Three, in Sand · the picture. Every frame depends only on the film's time, so it can be stopped, moved and repeated exactly.
import { STOPS, END, DUR, LINES, BOTH } from './score.js';
const TW = 512, TH = 256, N = TW * TH, F = 256, P = 640, TAU = Math.PI * 2, COUNT = STOPS.length;
export const angle = (i) => -Math.PI / 2 + (i + .5) / COUNT * TAU;
const L_SCATTER = 0, L_TITLE = 1, fig = (i) => 2 + i * 2, pic = (i) => 3 + i * 2, L_BOTH = 2 + COUNT * 2, L_END = L_BOTH + 1, LAYERS = L_END + 1;
const SPREN = STOPS.find((s) => s.id === 'wok:33').t1 + .35;
const MOVES = { rise: 0, across: 1, burst: 2, wall: 3, gather: 4, turn: 5, fall: 6, lash: 7 };
const hex = (h) => [1, 3, 5].map((k) => Math.pow(parseInt(h.slice(k, k + 2), 16) / 255, 2.2));
const GRAIN = `#version 300 es
precision highp float; precision highp int; precision highp usampler2DArray; precision highp sampler2DArray;
uniform usampler2DArray uAt; uniform sampler2DArray uWave; uniform int uA, uB, uW, uMove; uniform float uGo, uShake, uT, uSize, uSeed; uniform vec2 uView, uBow, uSpot; uniform vec3 uPlate;
out vec4 vC;
float h1(uint n) { n = (n << 13U) ^ n; n = n * (n * n * 15731U + 789221U) + 1376312589U; return float(n & 0x7fffffffU) / 2147483647.; }
vec2 h2(uint n) { return vec2(h1(n), h1(n ^ 0x5bd1e995U)) * 2. - 1.; }
vec2 get(int l) { return vec2(texelFetch(uAt, ivec3(gl_VertexID % ${TW}, gl_VertexID / ${TW}, l), 0).xy) / 65535. * 2. - 1.; }
float ease(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
void main() {
  uint id = uint(gl_VertexID) * 2654435761U; float r = h1(id), r2 = h1(id + 7U); vec2 a = get(uA), b = get(uB), p = b; float air = 0., w = 1.;
  if (uGo < 1.) {
    vec2 d = b - a; float len = length(d), late = r * .35, span = .55, arc = 0.; vec2 side = vec2(-d.y, d.x);
    if (uMove == 8) { late = clamp(length(a - uBow) * .16 + r * .5, 0., .62); span = .36; }                 // the note spreads from the bow
    else if (uMove == 0) late = (.5 + b.y * .5) * .3 + r * .16;
    else if (uMove == 1) late = (.5 + b.x * .5) * .36 + r * .1;
    else if (uMove == 2) { late = min(length(b - uSpot) * .26, .36) + r * .09; }
    else if (uMove == 3) { late = (.5 - b.x * .5) * .4 + r * .05; span = .5; arc = .25; }
    else if (uMove == 4) { late = max(.38 - length(b - uSpot) * .24, 0.) + r * .1; }
    else if (uMove == 5) { late = r * .2; span = .74; arc = .55; }
    else if (uMove == 6) { late = (.5 - b.y * .5) * .34 + r * .1; }
    float s = ease((uGo - late) / span), hump = sin(3.14159 * s);
    p = mix(a, b, s) + side * arc * hump * .5;
    p += hump * .07 * vec2(sin(a.y * 7. + uSeed + r * 1.4), cos(a.x * 6. - uSeed + r2 * 1.4)) * min(1., len * 3.);
    p += hump * h2(id + 5U) * (.012 + .05 * min(1., len * 2.2)) * (.4 + r2);                                // no two grains take quite the same way
    if (uMove == 2) p += normalize(b - uSpot + 1e-4) * hump * .05 * r;
    if (uMove == 7) {                                                                                       // down is where he says it is: first the left edge, then the top, then the picture
      float y1 = a.y * .9, x2 = clamp(-.1 + (h1(id + 21U) + h1(id + 22U) - 1.) * .95, -.93, .93); vec2 e1 = vec2(-sqrt(max(0., .945 - y1 * y1)) + r2 * .34 * (1. - y1 * y1), y1), e2 = vec2(x2, -sqrt(max(0., .945 - x2 * x2)) + r2 * .3 * (1. - x2 * x2));
      float k1 = clamp((uGo - r * .05) / (.13 + .17 * length(e1 - a)), 0., 1.), k2 = clamp((uGo - .36 - r * .15) / .25, 0., 1.), g = ease((uGo - .70 - r * .07) / .23);
      p = mix(mix(a, e1, k1 * k1), e2, k2 * k2); p += (1. - abs(2. * k2 - 1.)) * vec2(-.10, 0.) * (1. - length(p)); p = mix(p, b, g) + sin(3.14159 * g) * .09 * h2(id + 3U); hump = max(step(.001, k1) * (1. - step(1., k1)), max(step(.001, k2) * (1. - step(1., k2)), sin(3.14159 * g))); }
    air = hump * (.25 + .75 * r2);
  }
  float amp = uShake; if (amp > 0.) {
    float u = abs(texture(uWave, vec3(p * .5 + .5, float(uW))).r * 2. - 1.), f = 13. + r * 9., c = uT * f + r2 * 40., k = floor(c), x = c - k, go = amp * (.12 + u) ; vec2 q = mix(h2(id + uint(k)), h2(id + uint(k) + 1U), x);
    p += q * go * .05; air = max(air, 4. * x * (1. - x) * go); }
  float l = length(p); w *= 1. - smoothstep(.985, 1.06, l);                                                       // what the picture has no use for goes over the edge
  vec2 s = (uPlate.xy + p * uPlate.z * (1. + air * .012)) / uView * 2. - 1.; gl_Position = vec4(s.x, -s.y, 0., 1.);
  float big = .72 + .62 * r2 * r2; gl_PointSize = max(1., uSize * big * (1. + air * .5)); float k = gl_PointSize / uSize;
  vC = vec4(w * min(1., uSize * big) * (1. - air * .35), h1(id + 99U), air, k);
}`;
const GRAIN_F = `#version 300 es
precision highp float; in vec4 vC; out vec4 o;
void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = 1. - dot(q, q); if (d <= 0.) discard; float c = min(1., d * 1.7) * vC.x; o = vec4(c, c * vC.y, c * vC.z, 1.); }`;
const FULL = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const LOOK = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
uniform sampler2D uAcc; uniform sampler2DArray uPic, uWave; uniform vec2 uView; uniform vec3 uPlate, uTint, uGlow; uniform int uP0, uP1, uW; uniform float uD0, uD1, uT, uRing, uLamp, uGain, uWarm, uDim; uniform vec2 uSpot; uniform vec3 uL;
out vec4 o;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float sand(vec2 uv) { return texture(uAcc, uv).r; }
void main() {
  vec2 f = vec2(gl_FragCoord.x, uView.y - gl_FragCoord.y), p = (f - uPlate.xy) / uPlate.z, px = 1. / uView; vec2 uv = gl_FragCoord.xy * px; float r = length(p), e = 1.5 / uPlate.z;
  vec3 tint = mix(vec3(1.), uTint * 1.5, .5), c = vec3(.0006, .0007, .0011); vec2 ld = uL.xy - p; float far = length(ld);
  c += uTint * uLamp * .03 / (1. + pow(far * 3.6, 2.6)) * step(1., r);                                     // what the lit sphere throws on the table
  float on = smoothstep(1. + e, 1. - e, r);
  if (on > 0.) {
    vec4 a = texture(uAcc, uv); float stat = h(floor(f)), stat2 = h(floor(f) + 71.);
    float dust = 0.; if (uD0 > 0.) dust += uD0 * pow(texture(uPic, vec3(p * .5 + .5, float(uP0))).r, 1.9); if (uD1 > 0.) dust += uD1 * pow(texture(uPic, vec3(p * .5 + .5, float(uP1))).r, 1.9);
    dust *= smoothstep(.97, .955, r); float fine = dust * (.55 + .9 * stat);                               // the finest of the sand, too small to draw one by one
    float q = px.x * 1.6, s0 = sand(uv + vec2(q, 0.)) - sand(uv - vec2(q, 0.)), s1 = sand(uv + vec2(0., q)) - sand(uv - vec2(0., q)); vec2 wide = vec2(textureLod(uAcc, uv + vec2(q * 4., 0.), 2.).r - textureLod(uAcc, uv - vec2(q * 4., 0.), 2.).r, textureLod(uAcc, uv + vec2(0., q * 4.), 2.).r - textureLod(uAcc, uv - vec2(0., q * 4.), 2.).r);
    vec2 slope = vec2(s0, -s1) * .34 + vec2(wide.x, -wide.y) * .5; vec3 n = normalize(vec3(-slope, 1.)), l = normalize(vec3(ld, .42));
    float ray = max(0., dot(n, l)) , fall = 1. / (.55 + far * far * .62), heap = a.r * uGain + fine * 1.5, cover = 1. - exp(-heap);
    vec3 sandc = vec3(.98, .895, .765) * mix(.86, 1.14, clamp(a.r > .01 ? a.g / a.r : stat2, 0., 1.)), lit = vec3(.60, .605, .62) + tint * ray * fall * 1.25 * uLamp; 
    float under = exp(-textureLod(uAcc, uv + ld / max(far, .01) * px * 3., 1.).r * .9);                     // a grain shades the metal beside it
    vec2 nr = p / max(r, 1e-3), nl = ld / max(far, 1e-3); float cross2 = nr.x * uL.y - nr.y * uL.x, fan = exp(-cross2 * cross2 * 7.) * (.35 + .65 * step(0., dot(nr, uL.xy))), turn = .8 + .2 * h(vec2(floor(r * uPlate.z * .7), 3.));
    vec3 metal = vec3(.0016, .0018, .0024) + tint * fan * turn * .016 * uLamp * smoothstep(0., .3, r) + tint * .0065 * fall * uLamp;
    if (uRing > 0.) { float u = texture(uWave, vec3(p * .5 + .5, float(uW))).r * 2. - 1.; metal += tint * uRing * .03 * abs(u) * (.55 + .45 * sin(uT * 52. + u * 9.)); }
    metal *= mix(.45, 1., under);
    float tone = mix(1., .60 + .46 * texture(uPic, vec3(p * .5 + .5, float(uP1))).r, uD1); c = mix(metal, sandc * lit * tone, cover);          // keeps the folds in the brightest cloth
    float spark = step(.9965, stat) * smoothstep(.1, .8, heap) * pow(.5 + .5 * sin(uT * (1.5 + stat2 * 3.) + stat2 * 40.), 6.); c += tint * spark * .55 * uLamp;
    if (uWarm > 0.) { float d2 = length(p - uSpot); c *= mix(vec3(1.), vec3(1.25, .62, .30), uWarm * exp(-d2 * d2 * 9.) * .9); c += vec3(1., .26, .05) * uWarm * (exp(-d2 * d2 * 260.) * .9 + exp(-d2 * d2 * 22.) * .10); }
    c *= on; }
  float rim = smoothstep(.008, .0, abs(r - .996)); c += (vec3(.05) + uTint * uLamp * .9 / (1. + far * far * 9.)) * rim * .55;
  c *= uDim; c = c * 1.18 / (1. + c * .18); c = pow(max(c, 0.), vec3(1. / 2.2)); o = vec4(c + (h(f + fract(uT) * 91.) - .5) / 255. * 1.6, 1.);
}`;
const BEAD = `#version 300 es
precision highp float; uniform vec2 uView; uniform vec3 uPlate; uniform float uOn[${COUNT}], uNow[${COUNT}]; uniform vec3 uCol[${COUNT}]; uniform float uHollow[${COUNT}]; uniform float uBig; out vec3 vC; out vec3 vK; out float vPx;
void main() { int i = gl_VertexID; float a = ${(-Math.PI / 2).toFixed(6)} + (float(i) + .5) / ${COUNT}. * ${TAU.toFixed(6)}; vec2 s = (uPlate.xy + vec2(cos(a), sin(a)) * uPlate.z * 1.072) / uView * 2. - 1.; gl_Position = vec4(s.x, -s.y, 0., 1.); gl_PointSize = uBig * 7.; vPx = uBig * 7.; vC = uCol[i]; vK = vec3(uOn[i], uNow[i], uHollow[i]); }`;
const BEAD_F = `#version 300 es
precision highp float; in vec3 vC; in vec3 vK; in float vPx; out vec4 o; uniform float uDim;
void main() { vec2 q = (gl_PointCoord * 2. - 1.) * 7.; float d = length(q), on = vK.x, now = vK.y, e = 14. / vPx; float ball = smoothstep(1. + e, 1. - e, d), z = sqrt(max(0., 1. - d * d));
  vec3 glass = vec3(.045, .052, .066) * (.35 + .9 * pow(1. - z, 2.)) + vec3(.5) * exp(-dot(q - vec2(-.38, -.42), q - vec2(-.38, -.42)) * 26.) * .5;
  vec3 fire = vC * (.5 + 1.1 * z * z) + vec3(1.) * pow(z, 7.) * (.55 + .5 * now); if (vK.z > .5) fire = mix(vC * 1.15, vec3(.006, .008, .012), smoothstep(.72 + e, .72 - e, d)) + vC * .9 * exp(-d * d * 9.) * now;
  vec3 c = mix(glass, fire, on) * ball; c += vC * on * (.05 + .42 * now) * exp(-d * d * .34) * (1. - ball * .6) ; c += vC * now * .09 / (1. + d * d * .7) * smoothstep(7., 3., d);
  o = vec4(pow(max(c * uDim, 0.), vec3(1. / 2.2)), ball); }`;
// the one musicspren the note draws in Chapter 33: a spinning translucent ribbon, there for a moment and gone
const RIBBON = `#version 300 es
precision highp float; uniform vec2 uView; uniform vec3 uPlate; uniform float uAge; out vec3 vR;
vec2 way(float q) { return vec2(cos(q * 5.2), sin(q * 5.2) * .8) * (.30 + .09 * sin(q * 2.3)) + vec2(.05 * q, -.10 * q + .05); }
void main() { float s = float(gl_VertexID >> 1) / 63., side = float(gl_VertexID & 1) * 2. - 1., q = uAge - s * .62; vec2 a = way(q), d = normalize(way(q + .01) - a), n = vec2(-d.y, d.x); float turn = cos(q * 8. + 1.); vec2 p = a + n * side * (.010 + .042 * abs(turn)) * sin(3.14159 * s);
  vec2 v = (uPlate.xy + p * uPlate.z * 1.06) / uView * 2. - 1.; gl_Position = vec4(v.x, -v.y, 0., 1.); vR = vec3(side, sin(3.14159 * pow(s, .6)) * step(0., q), turn); }`;
const RIBBON_F = `#version 300 es
precision highp float; in vec3 vR; out vec4 o; uniform float uLife; void main() { float e = pow(abs(vR.x), 3.); vec3 c = mix(vec3(.74, .62, 1.), vec3(1., .93, .78), .5 + .5 * vR.z); o = vec4(c * (.5 + 1.2 * e + .5 * abs(vR.z)) * vR.y * uLife, 0.); }`;
let pR, gl, pG, pL, pB, tAt, tWave, tPic, acc, fbo, W = 2, H = 2, plate = [1, 1, 1], have = new Uint8Array(LAYERS), havePic = new Uint8Array(COUNT + 1), wide = true;
const prog = (v, f) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
const arr = (fmt, w, h, n, filter) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, fmt, w, h, n); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, filter); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.CLAMP_TO_EDGE); return t; };
const grey = (src) => { const c = new OffscreenCanvas(P, P), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, P, P); const d = x.getImageData(0, 0, P, P).data, g = new Uint8Array(P * P); for (let i = 0; i < g.length; i++) g[i] = d[i * 4]; return g; };
function titleGrey() { const c = new OffscreenCanvas(P, P), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, P, P); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `italic 46px Fell, serif`; x.fillText('Part Three', P / 2, P * .36); x.font = `172px Fell, serif`; x.fillText('Dying', P / 2, P * .58); x.fillRect(P * .36, P * .70, P * .28, 2.4); return grey(c); }
export async function boot(canvas, { base, family, onStep }) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw Error('It needs WebGL 2.');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('This graphics chip can’t add up the sand.'); gl.getExtension('EXT_float_blend');
  pG = prog(GRAIN, GRAIN_F); pL = prog(FULL, LOOK); pB = prog(BEAD, BEAD_F); pR = prog(RIBBON, RIBBON_F); gl.bindVertexArray(gl.createVertexArray()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  tAt = arr(gl.RG16UI, TW, TH, LAYERS, gl.NEAREST); tWave = arr(gl.R8, F, F, COUNT + 1, gl.LINEAR); tPic = arr(gl.R8, P, P, COUNT + 1, gl.LINEAR); acc = gl.createTexture(); fbo = gl.createFramebuffer();
  const jobs = []; const scatter = new Uint8Array(P * P).map((_, i) => 26 + 20 * Math.sin(i % P * .021 + 1.3) * Math.sin((i / P | 0) * .017)); jobs.push(async () => ({ layer: L_SCATTER, grey: scatter })); jobs.push(async () => ({ layer: L_TITLE, grey: titleGrey(), per: 2.2 }));
  const image = (name, slot, layer) => async () => { const b = await createImageBitmap(await (await fetch(base + `plates/${name}.webp`)).blob()); const g = grey(b); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tPic); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, slot, P, P, 1, gl.RED, gl.UNSIGNED_BYTE, g); havePic[slot] = 1; return { layer, grey: g }; };
  STOPS.forEach((s, i) => { jobs.push(async () => ({ layer: fig(i), modes: s.modes, turn: angle(i), slot: i })); jobs.push(s.id === 'wok:33' ? async () => ({ layer: pic(i), modes: [[6, 13.4, 1], [12, 17, .8], [0, 10, .4]], turn: angle(i) }) : image(s.id.slice(4), i, pic(i))); });
  jobs.push(async () => ({ layer: L_BOTH, modes: BOTH, turn: 0, slot: COUNT })); jobs.push(image('end', COUNT, L_END));
  let next = 0, done = 0, fail; const need = 14; await new Promise((ok, no) => {
    const hands = Math.min(4, Math.max(2, (navigator.hardwareConcurrency || 4) - 2)); for (let k = 0; k < hands; k++) { const w = new Worker(new URL('worker.js', import.meta.url)); const give = async () => { if (next >= jobs.length) { w.terminate(); return; } try { const q = await jobs[next++](); w.postMessage(q, q.grey ? [] : []); } catch (e) { no(e); } };
      w.onmessage = ({ data: m }) => { gl.bindTexture(gl.TEXTURE_2D_ARRAY, tAt); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, m.layer, TW, TH, 1, gl.RG_INTEGER, gl.UNSIGNED_SHORT, m.p); if (m.f && m.slot !== undefined) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, tWave); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, m.slot, F, F, 1, gl.RED, gl.UNSIGNED_BYTE, m.f); } have[m.layer] = 1; done++; onStep && onStep(done, jobs.length); if (done === (family === 'all' ? jobs.length : need)) ok(); give(); }; w.onerror = (e) => no(Error(e.message)); give(); } });
  return { grains: N, renderer: (() => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; })() };
}
export function size(w, h) { W = gl.canvas.width = w; H = gl.canvas.height = h; wide = w > h; gl.bindTexture(gl.TEXTURE_2D, acc); const lv = Math.floor(Math.log2(Math.max(w, h))) + 1; gl.deleteTexture(acc); acc = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, acc); gl.texStorage2D(gl.TEXTURE_2D, Math.min(4, lv), gl.RGBA16F, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, acc, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
// where the plate lies, in parts of the frame: wide screens keep the words beside it, tall ones beneath
export const layout = (w, h) => w > h ? { x: w * .625, y: h * .5, r: Math.min(h * .44, w * .27) } : { x: w * .5, y: h / w > 1.6 ? h * .415 : Math.min(w * .435, h * .31) * 1.15, r: Math.min(w * .435, h * .31) };
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const ready = (t) => { const s = state(t); return have[s.a] && have[s.b]; };
function state(t) {
  const s = { a: L_SCATTER, b: L_SCATTER, go: 1, move: 8, shake: 0, wave: 0, ring: 0, bow: 0, spot: [0, 0], lamp: 1, tint: LINES.sh[1], d0: 0, d1: 0, p0: 0, p1: 0, warm: 0, zoom: 0, now: -1, pulse: 0, dim: sm(0, 1.6, t), lit: 0, gone: 0 };
  if (t < STOPS[0].t0) { s.b = L_TITLE; s.go = (t - 1.5) / 2.1; s.wave = 0; s.shake = .5 * sm(1.3, 1.7, t) * (1 - sm(2.6, 3.9, t)); s.lamp = .15 + .85 * sm(.3, 3, t); s.ring = s.shake; s.tint = '#ffe3b0'; s.bow = -Math.PI / 2; s.zoom = sm(3, 7.4, t); if (s.go <= 0) s.b = L_SCATTER; return s; }
  if (t >= END.t0) { const u = t - END.t0; s.lit = COUNT; s.tint = '#dcd6ff'; s.bow = -Math.PI / 2; s.wave = COUNT;
    if (t < END.t1) { s.a = pic(COUNT - 1); s.b = L_BOTH; s.go = u / 1.35; s.shake = Math.exp(-u * 1.5) * sm(0, .1, u) * 1.1; s.ring = Math.exp(-u * .7); s.p0 = COUNT - 1; s.d0 = 1 - sm(0, .5, u); s.pulse = Math.exp(-u * .8); }
    else { s.a = L_BOTH; s.b = L_END; s.go = (t - END.t1) / (END.t2 - END.t1); s.move = 5; s.p1 = COUNT; s.d1 = sm(END.t1 + .9, END.t2 + .5, t); s.zoom = sm(END.t1, DUR, t); s.pulse = .25; s.gone = sm(END.over + .6, END.over + 1.9, t); s.dim = 1 - .999 * sm(DUR - 1.1, DUR - .1, t); } return s; }
  let i = 0; while (i < COUNT - 1 && t >= STOPS[i + 1].t0) i++; const q = STOPS[i], u = t - q.t0, blank = (k) => STOPS[k].id === 'wok:33'; s.now = i; s.lit = i + 1; s.tint = LINES[q.line][1]; s.bow = angle(i); s.wave = i; s.spot = q.at; s.pulse = Math.exp(-u * .9) * .8 + .2;
  const note = sm(0, .08, u) * Math.exp(-u * (q.line === 'sh' ? .62 : .5)); s.ring = note;
  if (t < q.t1) { s.a = i ? pic(i - 1) : L_TITLE; s.b = fig(i); s.go = u / 1.25; const mid = s.again = (q.t1 - q.t0) * .56; s.shake = Math.max(sm(0, .12, u) * (1 - sm(.55, 1.7, u)) * .95, note * .1, q.t1 - q.t0 > 3 ? .3 * sm(mid, mid + .1, u) * Math.exp(-(u - mid) * 2.6) : 0); s.ring = Math.max(note, q.t1 - q.t0 > 3 ? .6 * sm(mid, mid + .1, u) * Math.exp(-(u - mid) * 1.8) : 0); if (q.id === 'wok:i8') { s.shake = u < 2.1 ? .55 : 0; } if (i && !blank(i - 1)) { s.p0 = i - 1; s.d0 = 1 - sm(0, .42, u); } s.zoom = 1 - sm(0, .9, u); if (!i) s.zoom = 1 - sm(0, .9, u); }
  else { const v = (t - q.t1) / (q.t2 - q.t1); s.a = fig(i); s.b = pic(i); s.go = q.move === 'lash' ? (t - q.t1) / 2.1 : v; s.move = MOVES[q.move]; s.shake = .03 * note; if (!blank(i)) { s.p1 = i; s.d1 = q.move === 'lash' ? sm(1.75, 2.4, t - q.t1) : sm(.62, 1.5, v); } s.zoom = sm(q.t1, q.t2 + q.hold, t) ; if (q.id === 'wok:51') s.warm = sm(q.t1 + .7, q.t1 + 1.15, t) * (.75 + .25 * Math.exp(-(t - q.t1 - 1.1) * 2)); if (blank(i)) s.shake = .7 * sm(0, .15, v) * (1 - sm(.7, 1.6, v)); }
  return s;
}
const COL = new Float32Array(STOPS.flatMap((s) => hex(LINES[s.line][1]))), HOL = new Float32Array(STOPS.map((s) => +(s.line === 'past')));
export function draw(t) {
  const s = state(t); if (!have[s.b]) s.b = s.a; const L = layout(W, H), r = L.r * (1 + .018 * s.zoom), tint = hex(s.tint), ang = s.bow + (s.b !== s.a && s.go >= 1 ? 0 : 0), lx = Math.cos(ang) * 1.07, ly = Math.sin(ang) * 1.07;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(pG.p); const u = pG.u, grain = Math.max(1.15, r * .0043);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tAt); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tWave); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tPic); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.uniform1i(u.uAt, 0); gl.uniform1i(u.uWave, 1); gl.uniform1i(u.uA, s.a); gl.uniform1i(u.uB, s.b); gl.uniform1i(u.uW, s.wave); gl.uniform1i(u.uMove, s.move); gl.uniform1f(u.uGo, Math.max(0, s.go)); gl.uniform1f(u.uShake, s.shake); gl.uniform1f(u.uT, t); gl.uniform1f(u.uSize, grain); gl.uniform1f(u.uSeed, s.now * 1.7); gl.uniform2f(u.uView, W, H); gl.uniform2f(u.uBow, lx, ly); gl.uniform2f(u.uSpot, s.spot[0], s.spot[1]); gl.uniform3f(u.uPlate, L.x, L.y, r); gl.drawArrays(gl.POINTS, 0, N);
  gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, acc); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(pL.p); const v = pL.u;
  gl.uniform1i(v.uAcc, 3); gl.uniform1i(v.uPic, 2); gl.uniform1i(v.uWave, 1); gl.uniform2f(v.uView, W, H); gl.uniform3f(v.uPlate, L.x, L.y, r); gl.uniform3fv(v.uTint, tint); gl.uniform1i(v.uP0, s.p0); gl.uniform1i(v.uP1, s.p1); gl.uniform1f(v.uD0, s.d0); gl.uniform1f(v.uD1, s.d1); gl.uniform1i(v.uW, s.wave); gl.uniform1f(v.uT, t); gl.uniform1f(v.uRing, s.ring); gl.uniform1f(v.uLamp, s.lamp); gl.uniform1f(v.uGain, 1.05); gl.uniform1f(v.uWarm, s.warm); gl.uniform1f(v.uDim, s.dim * (1 - s.gone)); gl.uniform2f(v.uSpot, s.spot[0], s.spot[1]); gl.uniform3f(v.uL, lx, ly, .4); gl.drawArrays(gl.TRIANGLES, 0, 3);
  const on = new Float32Array(COUNT), now = new Float32Array(COUNT); for (let i = 0; i < COUNT; i++) { on[i] = i < s.lit - 1 ? .8 : i === s.now ? sm(0, .1, t - STOPS[i].t0) : s.lit === COUNT ? .9 : 0; now[i] = i === s.now ? s.pulse * sm(0, .06, t - STOPS[i].t0) : 0; if (t >= END.t0) now[i] = .25 * Math.exp(-(t - END.t0) * .7) + .8 * Math.exp(-Math.pow((t - END.over - .1 - i * .055) * 3, 2)); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pB.p); const b = pB.u; gl.uniform2f(b.uView, W, H); gl.uniform3f(b.uPlate, L.x, L.y, L.r); gl.uniform1fv(b.uOn, on); gl.uniform1fv(b.uNow, now); gl.uniform3fv(b.uCol, COL); gl.uniform1fv(b.uHollow, HOL); gl.uniform1f(b.uBig, L.r * .044); gl.uniform1f(b.uDim, s.dim * (.15 + .85 * sm(.4, 3, t))); gl.drawArrays(gl.POINTS, 0, COUNT);
  const m = t - SPREN, life = sm(0, .35, m) * (1 - sm(1.9, 2.6, m)); if (life > 0) { gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(pR.p); gl.uniform2f(pR.u.uView, W, H); gl.uniform3f(pR.u.uPlate, L.x, L.y, r); gl.uniform1f(pR.u.uAge, m); gl.uniform1f(pR.u.uLife, life); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 128); } gl.disable(gl.BLEND);
}
export const finish = () => { const p = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); };
