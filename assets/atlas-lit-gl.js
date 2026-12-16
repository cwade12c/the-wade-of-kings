// The Atlas, alive: the drawing (playbooks/atlas/alive.md). Shaders, the scene, the post chain and
// the cameras. What to draw comes from atlas-lit.js: the chapter's beat, its weather and the light.
// Imported only once the lit land is wanted, so the plate alone never downloads three.js.

// ---- shaders -------------------------------------------------------------------------------------
// World: x east and z south in the plate's own leaf units (the overlay's), y up. The plate covers
// x −50 to 1050 and z 75 to 675 (assets/atlas-relief.webp and atlas-terrain.webp).
const COMMON = /* glsl */ `
uniform sampler2D uNoise, uTerrain;
uniform float uTime, uWindPh, uExag, uS, uTilt;
uniform vec2 uPlace; uniform float uReach;
uniform float uFrontOn, uFront, uLen, uCloud, uStormy, uRain, uDust, uStill, uDark, uWet, uSheet;
uniform vec4 uFlash;
uniform vec3 uL, uLCol; uniform float uSun, uAmb;
const float TOP = 7.057;
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return textureLod(uNoise, (i + f + 0.5) / 256.0, 0.0).b; }
float fbm2(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * n2(p); p = p * 2.03 + vec2(17.3, -9.1); a *= 0.5; } return s / 0.9375; }
vec2 plateUv(vec2 p) { return vec2((p.x + 50.0) / 1100.0, (p.y - 75.0) / 600.0); }
float heightAt(vec2 p) { return textureLod(uTerrain, plateUv(p), 0.0).b * TOP; }
// how strongly the chapter's weather reaches a point: whole at its place, fading with distance
float reach(vec2 p) { vec2 d = (p - uPlace) * vec2(0.62, 1.0); return exp(-dot(d, d) / (uReach * uReach)); }
// the storm's leading edge, bowed and ragged, running north to south and travelling west
float frontX(float z) { float dz = z - uPlace.y; return uFront + 30.0 * (n2(vec2(z * 0.011, 3.1)) - 0.5) + 9.0 * (n2(vec2(z * 0.05, 7.7)) - 0.5) + 0.0011 * dz * dz; }
float body(vec2 p) {
  float f = frontX(p.y), back = f + uLen + 70.0 * (n2(p * 0.008 + 4.0) - 0.5);
  float b = smoothstep(f - 3.0, f + 12.0, p.x) * (1.0 - smoothstep(back - 0.45 * uLen, back, p.x));
  return mix(1.0, b, uFrontOn);
}
float cloudAt(vec2 p) {
  if (uCloud < 0.002) return 0.0;
  vec2 q = p * vec2(0.010, 0.013) + vec2(uWindPh * 0.010, 0.0);
  float d = fbm2(q) * 0.75 + 0.25 * n2(q * 3.7 + vec2(uWindPh * 0.02, 0.0));
  return clamp(uCloud * body(p) * reach(p) * (0.45 + 1.25 * (d - 0.42)) * 1.35, 0.0, 1.0);
}
float rainAt(vec2 p) { return uRain * body(p) * reach(p) * (1.0 - uStill); }
float dustAt(vec2 p) { float f = frontX(p.y); return uDust * uFrontOn * reach(p) * smoothstep(f - 80.0, f - 10.0, p.x) * (1.0 - smoothstep(f - 6.0, f + 3.0, p.x)); }
float flashAt(vec2 p) { vec2 d = p - uFlash.xy; return uFlash.z * exp(-dot(d, d) / 4200.0) + uFlash.w; }
`;

const LAND_V = /* glsl */ `
${COMMON}
out vec2 vUv; out vec3 vWp;
void main() {
  vec3 p = position;
  vUv = plateUv(p.xz);
  p.y = textureLod(uTerrain, vUv, 0.0).b * TOP * uExag;
  vWp = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const LAND_F = /* glsl */ `
precision highp float;
${COMMON}
uniform sampler2D uAlbedo;
uniform vec3 uLRef; uniform float uShadowK, uDetail, uNight;
uniform vec3 uPin; uniform float uPinR;
in vec2 vUv; in vec3 vWp; out vec4 frag;
vec2 slopeAt(vec2 uv) { return (texture(uTerrain, uv).rg * 255.0 - 128.0) / 127.0 * 1.6; }
float shadowAt(vec2 p, float h0) {
  float hl = length(uL.xz);
  if (hl < 1e-3 || uShadowK < 0.01) return 1.0;
  vec2 d = uL.xz / hl; float rise = uL.y / hl, s = 1.0;
  for (int i = 1; i <= SHADOW_STEPS; i++) {
    float t = float(i) * SHADOW_STEP;
    float over = heightAt(p + d * t) * uExag - (h0 + t * rise);
    s = min(s, 1.0 - smoothstep(-0.3, 0.6 + 0.05 * t, over));
  }
  return mix(1.0, s, uShadowK);
}
// a fractured face: each cell of broken rock leans its own way
vec3 facet(vec2 p) {
  vec2 i = floor(p), f = fract(p), id = i; float best = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), o = textureLod(uNoise, (i + g + 0.5) / 256.0, 0.0).rg, r = g + o - f;
    float d = dot(r, r); if (d < best) { best = d; id = i + g; }
  }
  vec2 t = textureLod(uNoise, (id + 0.5) / 256.0, 0.0).ba * 2.0 - 1.0;
  return vec3(t.x, 0.0, t.y);
}
void main() {
  vec2 p = vWp.xz;
  vec4 tr = texture(uTerrain, vUv);
  float land = step(0.5 / 255.0, tr.b), h0 = tr.b * TOP * uExag;
  vec3 base = texture(uAlbedo, vUv).rgb;
  vec2 g = (tr.rg * 255.0 - 128.0) / 127.0 * 1.6;
  vec3 N = normalize(vec3(-g.x * 1.25, 1.0, -g.y * 1.25));
  float steep = length(g), rock = smoothstep(0.32, 0.9, steep) * land;
  vec3 col = base;
  float wetHere = uWet * reach(p);
  if (land > 0.5) {
    if (rock * uDetail > 0.01) {
      N = normalize(N + facet(p * 0.42) * 0.55 * rock * uDetail);
      // sediment: bands of stone laid down level, cut by the slope
      float band = sin(h0 * 3.1 + 2.6 * fbm2(p * 0.07)) * 0.5 + 0.5;
      col *= 1.0 + (band - 0.5) * 0.22 * rock * uDetail;
    }
    float ndl = max(dot(N, uL), 0.0), ref = max(dot(N, uLRef), 0.0);
    float sh = shadowAt(p, h0);
    float flat0 = (uAmb + uSun * max(uL.y, 0.0)) / (uAmb + uSun * uLRef.y);
    float F = (uAmb + uSun * ndl * sh) / (uAmb + uSun * ref) / mix(1.0, flat0, 0.7);
    col *= clamp(F, 0.32, 1.9) * uLCol;
    // wet ground darkens and holds the sky in its hollows
    col *= 1.0 - 0.24 * wetHere;
    float pud = smoothstep(0.6, 0.7, fbm2(p * 0.55 + 3.0)) * (1.0 - rock) * wetHere;
    col = mix(col, vec3(0.42, 0.5, 0.56) * (uAmb + uSun * 0.7) * uLCol, pud * 0.6);
    col += vec3(0.9, 0.95, 1.0) * pow(n2(p * 2.3 + uTime * 0.7), 14.0) * pud * 2.0 * uSun;
  } else {
    // the sea keeps the plate's rings; the light moves slowly over it in broad swells
    float sw = fbm2(p * 0.018 + vec2(uTime * 0.012, -uTime * 0.007)) - 0.5;
    col *= 1.0 + 0.16 * sw * uSun * (1.0 - cloudAt(p));
  }
  // the scene's gold pin is a warm lamp on the land
  vec2 dp = p - uPin.xy;
  float pin = uPin.z * exp(-dot(dp, dp) / (uPinR * uPinR));
  col += base * vec3(1.0, 0.74, 0.38) * pin * 0.95 + vec3(1.0, 0.78, 0.45) * pin * 0.05;
  // weather: cloud shade, the storm's dark, rain haze and lightning
  vec2 lift = uL.xz / max(uL.y, 0.35) * 28.0;
  float cs = cloudAt(p + lift);
  col *= (1.0 - 0.66 * cs * mix(0.6, 1.0, uStormy)) * (1.0 - uDark * (0.42 + 0.4 * reach(p)));
  float r = rainAt(p);
  col = mix(col, vec3(0.16, 0.2, 0.24) * (uAmb + uSun * 0.5), r * 0.32);
  // a stroke lights the cloud and the land beneath it; the whole land answers the biggest, the deep sea barely
  vec2 df = p - uFlash.xy;
  float near = uFlash.z * exp(-dot(df, df) / 4200.0), wide = uFlash.w * mix(0.03, 1.0, land);
  col += base * vec3(0.75, 0.84, 1.0) * (near + wide) * 2.4 + vec3(0.6, 0.7, 0.9) * near * 0.04;
  // the night chart: the land under a cool, low light
  float lum = dot(col, vec3(0.3, 0.59, 0.11));
  col = mix(col, lum * vec3(0.32, 0.72, 0.86) * 0.62, uNight * 0.85);
  // the plate's own edge fade (atlas.css's mask on #land)
  vec2 e = min(vUv, 1.0 - vUv) / vec2(0.05, 0.07);
  float a = clamp(e.x, 0.0, 1.0) * clamp(e.y, 0.0, 1.0);
  frag = vec4(col * a, a);
}`;

const CLOUD_V = /* glsl */ `
${COMMON}
out vec3 vWp;
void main() { vWp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const CLOUD_F = /* glsl */ `
precision highp float;
${COMMON}
in vec3 vWp; out vec4 frag;
void main() {
  vec2 p = vWp.xz;
  float d = cloudAt(p), f = frontX(p.y);
  float fl = flashAt(p);
  vec3 onyx = vec3(0.016, 0.02, 0.028), grey = vec3(0.3, 0.33, 0.36) * (uAmb + uSun * 0.6) * uLCol;
  // the deck is darkest where it's thickest, its thinner edges greyer
  vec3 c = mix(grey, onyx * (1.0 + 2.2 * (1.0 - d)), uStormy) + vec3(0.72, 0.8, 1.0) * fl * (1.2 + 2.6 * fbm2(p * 0.05 + uTime * 3.0));
  float a = d * mix(0.6, 0.84, uStormy);
  // the sheet of rain where the wall stands: silvery grey
  // a sharp face at the front, the rain thinning behind it, streaked along the wind, ragged along its length
  float rag = fbm2(vec2(p.y * 0.045, uWindPh * 0.05));
  float face = smoothstep(f - 2.5, f + 2.5, p.x) * exp(-max(p.x - f, 0.0) / (10.0 + 22.0 * rag));
  float streak = 0.45 + 0.75 * fbm2(vec2(p.x * 0.06 + uWindPh * 0.35, p.y * 0.42));
  float band = uSheet * uFrontOn * reach(p) * face * streak;
  vec3 silver = vec3(0.56, 0.6, 0.66) * (0.55 + uSun * 0.5) + vec3(0.7, 0.8, 1.0) * fl;
  c = mix(c, silver, clamp(band, 0.0, 1.0)); a = 1.0 - (1.0 - a) * (1.0 - band * 0.6);
  // dust and leaves blown ahead of it
  float dust = dustAt(p) * 0.46 * (0.55 + 0.9 * fbm2(p * vec2(0.035, 0.08) + vec2(uWindPh * 0.09, 0.0)));
  vec3 ochre = vec3(0.5, 0.39, 0.26) * (uAmb + uSun * 0.7);
  c = mix(c, ochre, dust / max(a + dust, 1e-3)); a = 1.0 - (1.0 - a) * (1.0 - dust);
  frag = vec4(c * a, a);
}`;

// the wall seen from the side, once the camera tilts: a curtain of rain along the front
const CURTAIN_V = /* glsl */ `
${COMMON}
out vec3 vWp;
in float aLayer; out float vLayer;
void main() { vec3 p = position; p.x = frontX(p.z) + 6.0 + 16.0 * aLayer; vWp = p; vLayer = aLayer; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const CURTAIN_F = /* glsl */ `
precision highp float;
${COMMON}
in vec3 vWp; in float vLayer; out vec4 frag;
void main() {
  vec2 p = vWp.xz; float y = vWp.y, k = vLayer * 7.3;
  // streaks fall: fine along the wall, long down it
  float st = n2(vec2(p.y * 0.9 + k, y * 0.06 - uTime * 3.2)) * 0.55 + n2(vec2(p.y * 0.23 + k, y * 0.03 - uTime * 1.9)) * 0.45;
  float gust = fbm2(vec2(p.y * 0.02 + k, uWindPh * 0.04));
  float top = 1.0 - smoothstep(14.0 + 14.0 * gust, 40.0, y);
  float a = uSheet * uFrontOn * reach(p) * uTilt * smoothstep(0.35, 0.85, st) * top * (0.22 + 0.3 * gust) * mix(1.0, 0.6, vLayer);
  vec3 c = vec3(0.5, 0.54, 0.6) * (0.45 + 0.6 * st) * (0.5 + uSun * 0.6) + vec3(0.72, 0.82, 1.0) * flashAt(p) * 1.5;
  c = mix(c, vec3(0.48, 0.37, 0.25) * (0.5 + uSun * 0.6), exp(-y / 4.0) * 0.6);   // dust torn up at its foot
  frag = vec4(c * a, a);
}`;

// rain, and the dust and leaves ahead of the wall: streaks in a box around what the camera sees
const DROPS_V = /* glsl */ `
${COMMON}
uniform vec3 uBoxC, uBoxS, uCamPos; uniform vec2 uRes; uniform float uGust;
in vec4 aSeed;
out float vA; out float vV; out float vK;
void main() {
  float dust = step(0.84, aSeed.w);
  float fall = mix(70.0, 7.0, dust), windK = mix(1.0, 2.6, dust);
  vec3 lo = uBoxC - 0.5 * uBoxS;
  vec3 p0 = aSeed.xyz * uBoxS + vec3(-uWindPh * 22.0 * windK, -uTime * fall, uWindPh * 3.0 * (aSeed.w - 0.5));
  vec3 p = mod(p0 - lo, uBoxS) + lo;
  if (dust > 0.5) p.y = heightAt(p.xz) * uExag + 0.3 + 5.0 * fract(aSeed.y * 7.3);
  vec3 vel = vec3(-22.0 * windK * (0.5 + uGust), -fall, 3.0 * (aSeed.w - 0.5));
  vec4 c0 = projectionMatrix * viewMatrix * vec4(p, 1.0), c1 = projectionMatrix * viewMatrix * vec4(p - vel * 0.045, 1.0);
  vec2 s0 = c0.xy / c0.w, s1 = c1.xy / c1.w, dv = (s1 - s0) * uRes * 0.5;
  float len = length(dv), want = mix(13.0, 4.0, dust) * uRes.y / 900.0;
  vec2 dir = len > 0.01 ? dv / len : vec2(-0.94, -0.34);
  dir = normalize(mix(dir, vec2(-0.94, -0.34), (1.0 - uTilt) * 0.65));
  len = max(len, want);
  vec2 side = vec2(-dir.y, dir.x) * mix(1.1, 2.2, dust) * uRes.y / 900.0;
  vec2 q = s0 * uRes * 0.5 + dir * len * position.y + side * position.x;
  float on = dust > 0.5 ? dustAt(p.xz) : rainAt(p.xz);
  vA = on * (0.45 + 0.55 * aSeed.y); vV = position.x; vK = dust;
  gl_Position = vec4(q / (uRes * 0.5) * c0.w, c0.z, c0.w);
  if (vA < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const DROPS_F = /* glsl */ `
precision highp float;
${COMMON}
in float vA; in float vV; in float vK; out vec4 frag;
void main() {
  float a = vA * (1.0 - vV * vV);
  vec3 rain = vec3(0.62, 0.68, 0.76) * (0.35 + uSun * 0.5) + vec3(0.7, 0.8, 1.0) * uFlash.w * 2.0;
  vec3 dust = vec3(0.16, 0.12, 0.08);
  if (vK > 0.5) frag = vec4(dust * a * 0.9, a * 0.9);
  else frag = vec4(rain * a * 0.5, a * 0.22);
}`;

// lightning: a branching ribbon from the cloud to the ground, alive only while its stroke is
const BOLT_V = /* glsl */ `
uniform vec3 uCamPos; uniform vec3 uAt; uniform float uS;
in vec3 aNext; in vec2 aSide; out float vS; out float vW;
void main() {
  vec3 p0 = position + uAt, n = aNext + uAt;
  vec3 dir = normalize(n - p0), toCam = normalize(uCamPos - p0), side = cross(dir, toCam);
  side = length(side) < 1e-3 ? vec3(1.0, 0.0, 0.0) : normalize(side);
  vec3 p = p0 + side * aSide.x * aSide.y * 1.6 / max(uS, 0.2);
  vS = aSide.x; vW = aSide.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const BOLT_F = /* glsl */ `
precision highp float;
uniform float uOn; in float vS; in float vW; out vec4 frag;
void main() { float k = 1.0 - abs(vS); vec3 c = vec3(0.78, 0.86, 1.0) * (k * k * 22.0 + k * 3.0) * uOn * min(vW, 1.0); frag = vec4(c, min(1.0, k * uOn)); }`;

// journeys of light: the overlay's own curves (the same quadratic, the same lift), on the land
const RIBBON_V = /* glsl */ `
${COMMON}
uniform float uSCurve, uDraw;
in vec4 aAB; in vec4 aInfo; in vec3 aCol; in vec2 aTS;   // aInfo: offset px, fresh, kind (0 stops, 1 travel, 2 recalled), lit
out vec3 vCol; out vec2 vTS; out vec4 vInfo; out float vLen;
void main() {
  vec2 a = aAB.xy, b = aAB.zw, ab = b - a; float d = max(length(ab), 1e-3);
  float lift = min(96.0 / uSCurve, d * 0.26) + aInfo.x / uSCurve;
  vec2 m = (a + b) * 0.5 + vec2(ab.y, -ab.x) * lift / d;
  float t = aTS.x, u = 1.0 - t;
  vec2 pt = a * u * u + 2.0 * m * t * u + b * t * t, tan2 = normalize(2.0 * u * (m - a) + 2.0 * t * (b - m) + 1e-5);
  float w = mix(6.0, 10.0, aInfo.y) / uSCurve;
  pt += vec2(-tan2.y, tan2.x) * aTS.y * w;
  float y = heightAt(pt) * uExag + 0.7 + uTilt * sin(3.14159 * t) * min(d * 0.07, 14.0);
  vCol = aCol; vTS = aTS; vInfo = aInfo; vLen = d;
  gl_Position = projectionMatrix * viewMatrix * vec4(pt.x, y, pt.y, 1.0);
}`;
const RIBBON_F = /* glsl */ `
precision highp float;
uniform float uTime, uTilt, uDraw, uCore;
in vec3 vCol; in vec2 vTS; in vec4 vInfo; in float vLen; out vec4 frag;
void main() {
  float across = vTS.y, t = vTS.x;
  float halo = exp(-across * across * 3.2), core = exp(-across * across * 26.0);
  float fresh = vInfo.y, travel = step(0.5, vInfo.z) * step(vInfo.z, 1.5), past = step(1.5, vInfo.z);
  float draw = fresh > 0.5 ? smoothstep(uDraw, uDraw - 0.04, t) : 1.0;
  float flow = travel * pow(0.5 + 0.5 * sin((t * vLen / 26.0 - uTime * 0.85) * 6.2832), 3.0);
  float k = mix(0.3, 1.0, fresh) * mix(1.0, 0.45, past) * vInfo.w;
  vec3 c = vCol * (halo * 0.32 + core * uCore * 1.4 + flow * core * 1.6 * fresh) * k * draw;
  frag = vec4(c, (halo * 0.12 + core * 0.3) * k * draw);
}`;

// the scene's gold pin: a warm glow, and a column of light once the camera tilts
const BEACON_V = /* glsl */ `
uniform vec3 uAt; uniform float uSize, uBeam;
in vec2 aQ; out vec2 vQ; out float vBeam;
void main() {
  vQ = aQ; vBeam = uBeam;
  vec4 c = viewMatrix * vec4(uAt, 1.0);
  vec2 q = aQ * uSize;
  if (uBeam > 0.5) { c = viewMatrix * vec4(uAt + vec3(0.0, (aQ.y * 0.5 + 0.5) * 34.0, 0.0), 1.0); q = vec2(aQ.x * 2.2, 0.0); }
  gl_Position = projectionMatrix * (c + vec4(q, 0.0, 0.0));
}`;
const BEACON_F = /* glsl */ `
precision highp float;
uniform float uOn, uTime;
in vec2 vQ; in float vBeam; out vec4 frag;
void main() {
  vec3 gold = vec3(1.0, 0.8, 0.46);
  float a;
  if (vBeam > 0.5) a = exp(-vQ.x * vQ.x * 4.0) * pow(clamp(0.5 - 0.5 * vQ.y, 0.0, 1.0), 1.6) * 0.55;
  else { float r = length(vQ); a = exp(-r * r * 9.0) * 1.3 + exp(-r * r * 2.2) * 0.25; }
  a *= uOn * (0.85 + 0.15 * sin(uTime * 1.9));
  frag = vec4(gold * a * 1.6, a * 0.35);
}`;

// the picture after the scene: bloom from a mip chain, a grade, premultiplied for the page's ocean
const POST_V = /* glsl */ `out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const DOWN = /* glsl */ `precision highp float; uniform sampler2D tSrc; uniform vec2 uPx; uniform float uFirst, uKnee; in vec2 vUv; out vec4 frag;
vec3 pre(vec3 c) { if (uFirst < 0.5) return c; if (any(isnan(c))) return vec3(0.0); return max(min(c, vec3(40.0)) - uKnee, 0.0); }
void main() {
  vec3 a = pre(texture(tSrc, vUv + uPx * vec2(-1.0, -1.0)).rgb), b = pre(texture(tSrc, vUv + uPx * vec2(1.0, -1.0)).rgb);
  vec3 c = pre(texture(tSrc, vUv + uPx * vec2(-1.0, 1.0)).rgb), d = pre(texture(tSrc, vUv + uPx * vec2(1.0, 1.0)).rgb);
  frag = vec4((a + b + c + d) * 0.2 + pre(texture(tSrc, vUv).rgb) * 0.2, 1.0);
}`;
const UP = /* glsl */ `precision highp float; uniform sampler2D tSrc, tAdd; uniform vec2 uPx; uniform float uK; in vec2 vUv; out vec4 frag;
void main() {
  vec3 s = texture(tSrc, vUv + uPx * vec2(-1.0, -1.0)).rgb + texture(tSrc, vUv + uPx * vec2(1.0, -1.0)).rgb + texture(tSrc, vUv + uPx * vec2(-1.0, 1.0)).rgb + texture(tSrc, vUv + uPx * vec2(1.0, 1.0)).rgb;
  frag = vec4(mix(texture(tAdd, vUv).rgb, s * 0.125 + texture(tSrc, vUv).rgb * 0.5, uK), 1.0);
}`;
const FINAL = /* glsl */ `precision highp float; uniform sampler2D tScene, tBloom; uniform float uBloom, uFlashG, uSat, uTime; uniform vec3 uTint; in vec2 vUv; out vec4 frag;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 shoulder(vec3 x) { return mix(x, 0.92 + 0.08 * (1.0 - exp(-(x - 0.92) / 0.08)), step(0.92, x)); }
vec3 srgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() {
  vec4 s = texture(tScene, vUv); vec3 b = texture(tBloom, vUv).rgb * uBloom;
  if (any(isnan(s))) s = vec4(0.0); if (any(isnan(b))) b = vec3(0.0);
  float a = clamp(s.a + dot(b, vec3(0.3, 0.59, 0.11)) * 0.9, 0.0, 1.0);
  vec3 c = (s.rgb + b) / max(a, 1e-4);
  c += vec3(0.75, 0.84, 1.0) * uFlashG * 0.25 * smoothstep(0.6, 1.0, s.a);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat) * uTint;
  c = srgb(shoulder(c)) + (h21(gl_FragCoord.xy + fract(uTime) * 91.7) - 0.5) / 255.0;
  frag = vec4(c * a, a);
}`;

// ---- build -------------------------------------------------------------------------------------
export async function build(THREE, chart, K) {
  const { lit, Q, REDUCED, clamp, lerp, sm, rad, mulberry, beatFor, weatherAt, lightAt, dirOf, REF, STATIC_PER_SHARE, stop } = K;
  const host = document.getElementById("surface"),
    plate = document.getElementById("land"),
    chartEl = document.getElementById("chart"),
    A = window.ATLAS;
  const COARSE = matchMedia("(pointer: coarse)").matches;
  const tier = Q.has("tier") ? +Q.get("tier") : COARSE && Math.max(screen.width, screen.height) < 1400 ? 1 : 0; // 1: phone
  const canvas = document.createElement("canvas");
  canvas.id = "lit";
  canvas.setAttribute("aria-hidden", "true");
  plate.after(canvas);
  const R = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: true,
    premultipliedAlpha: true,
    depth: true,
    stencil: false,
    powerPreference: "high-performance",
  });
  R.setClearColor(0x000000, 0);
  R.autoClear = true;
  const gl = R.getContext();
  let lost = false;
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
    lit.failed = "lost";
    queueMicrotask(stop);
  });

  // textures: the plate itself as the land's colour, and the terrain beside it
  const load = (src) =>
    new Promise((ok, no) => {
      const im = new Image();
      im.decoding = "async";
      im.onload = () => ok(im);
      im.onerror = no;
      im.src = src;
    });
  const [relief, terrainImg] = await Promise.all([load(plate.currentSrc || plate.src), load("assets/atlas-terrain.webp")]);
  if (!lit.wanted) throw new Error("withdrawn");
  let albedoSrc = relief;
  if (tier) {
    // a phone's land: 3300 × 1800, three quarters of the plate's own pixels
    const c = document.createElement("canvas");
    c.width = 3300;
    c.height = 1800;
    const x = c.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.drawImage(relief, 0, 0, c.width, c.height);
    albedoSrc = c;
  }
  const albedo = new THREE.Texture(albedoSrc);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.flipY = false;
  albedo.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy());
  albedo.minFilter = THREE.LinearMipmapLinearFilter;
  albedo.needsUpdate = true;
  if (albedoSrc !== relief)
    albedo.onUpdate = () => {
      albedoSrc.width = albedoSrc.height = 1;
    };
  const terrain = new THREE.Texture(terrainImg);
  terrain.colorSpace = THREE.NoColorSpace;
  terrain.flipY = false;
  terrain.generateMipmaps = false;
  terrain.minFilter = terrain.magFilter = THREE.LinearFilter;
  terrain.needsUpdate = true;
  const noise = (() => {
    const N = 256,
      d = new Uint8Array(N * N * 4),
      r = mulberry(20261215),
      base = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) base[i] = r() * 256;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const i = (y * N + x) * 4;
        d[i] = base[y * N + x];
        d[i + 1] = base[((y - 17 + N) % N) * N + ((x - 37 + N) % N)];
        d[i + 2] = r() * 256;
        d[i + 3] = r() * 256;
      }
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  })();

  const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const U = {
    uNoise: { value: noise },
    uTerrain: { value: terrain },
    uAlbedo: { value: albedo },
    uTime: { value: 0 },
    uWindPh: { value: 0 },
    uExag: { value: 2.1 },
    uS: { value: 1 },
    uTilt: { value: 0 },
    uPlace: { value: new THREE.Vector2(497, 371) },
    uReach: { value: 230 },
    uFrontOn: { value: 0 },
    uFront: { value: 2000 },
    uLen: { value: 300 },
    uCloud: { value: 0 },
    uStormy: { value: 0 },
    uRain: { value: 0 },
    uDust: { value: 0 },
    uStill: { value: 0 },
    uDark: { value: 0 },
    uWet: { value: 0 },
    uSheet: { value: 0 },
    uFlash: { value: new THREE.Vector4() },
    uL: { value: v3(0, 1, 0) },
    uLRef: { value: dirOf(REF.az, REF.el, v3()) },
    uLCol: { value: v3(1, 1, 1) },
    uSun: { value: 0.78 },
    uAmb: { value: 0.42 },
    uShadowK: { value: 1 },
    uDetail: { value: 0 },
    uNight: { value: 0 },
    uPin: { value: v3() },
    uPinR: { value: 20 },
  };
  const defines = { SHADOW_STEPS: tier ? 8 : 12, SHADOW_STEP: tier ? "8.0" : "5.5" };
  const mat = (vs, fs, extra = {}, opt = {}) =>
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: vs,
      fragmentShader: fs,
      uniforms: { ...U, ...extra },
      defines,
      ...opt,
    });
  const premult = {
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  };
  const additive = {
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor,
  };
  const scene = new THREE.Scene();

  // the land: a grid draped over the terrain (its height only shows once the camera tilts)
  const SX = tier ? 330 : 440,
    SZ = tier ? 180 : 240;
  const landGeo = new THREE.PlaneGeometry(1100, 600, SX, SZ);
  landGeo.rotateX(-Math.PI / 2);
  landGeo.translate(500, 0, 375);
  const land = new THREE.Mesh(landGeo, mat(LAND_V, LAND_F, {}, { transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  land.frustumCulled = false;
  scene.add(land);

  // the cloud deck above it
  const cloudGeo = new THREE.PlaneGeometry(1500, 1000, 1, 1);
  cloudGeo.rotateX(-Math.PI / 2);
  cloudGeo.translate(500, 34, 375);
  const clouds = new THREE.Mesh(cloudGeo, mat(CLOUD_V, CLOUD_F, {}, premult));
  clouds.renderOrder = 20;
  clouds.frustumCulled = false;
  scene.add(clouds);

  // the curtain (only once tilted)
  const curtainGeo = new THREE.BufferGeometry();
  {
    const N = 96,
      pos = [],
      idx = [];
    for (let i = 0; i <= N; i++) {
      const z = 75 + (600 * i) / N;
      pos.push(0, 0, z, 0, 46, z);
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    // two sheets, the second a little behind the first
    const n = pos.length / 3;
    curtainGeo.setAttribute("position", new THREE.Float32BufferAttribute([...pos, ...pos], 3));
    curtainGeo.setAttribute("aLayer", new THREE.Float32BufferAttribute([...new Array(n).fill(0), ...new Array(n).fill(1)], 1));
    curtainGeo.setIndex([...idx, ...idx.map((i) => i + n)]);
  }
  const curtain = new THREE.Mesh(curtainGeo, mat(CURTAIN_V, CURTAIN_F, {}, { ...premult, side: THREE.DoubleSide }));
  curtain.renderOrder = 18;
  curtain.frustumCulled = false;
  scene.add(curtain);

  // rain and dust
  const NR = tier ? 2600 : 6000,
    dropGeo = new THREE.InstancedBufferGeometry();
  dropGeo.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
  dropGeo.setIndex([0, 1, 2, 1, 3, 2]);
  {
    const r = mulberry(77),
      s = new Float32Array(NR * 4);
    for (let i = 0; i < NR * 4; i++) s[i] = r();
    dropGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(s, 4));
  }
  dropGeo.instanceCount = NR;
  const dropU = { uBoxC: { value: v3() }, uBoxS: { value: v3(400, 40, 300) }, uCamPos: { value: v3() }, uRes: { value: new THREE.Vector2(1, 1) }, uGust: { value: 0 } };
  const drops = new THREE.Mesh(dropGeo, mat(DROPS_V, DROPS_F, dropU, premult));
  drops.frustumCulled = false;
  drops.renderOrder = 22;
  scene.add(drops);

  // lightning: six bolts, each a fixed shape, moved to its stroke
  const bolts = [];
  for (let k = 0; k < 6; k++) {
    const r = mulberry(900 + k),
      P = [],
      NX = [],
      SD = [],
      I = [];
    const seg = (a, b, w) => {
      const base = P.length / 3;
      for (const [pt, nx] of [
        [a, b],
        [b, b.clone().add(b).sub(a)],
      ])
        for (const s of [-1, 1]) {
          P.push(pt.x, pt.y, pt.z);
          NX.push(nx.x, nx.y, nx.z);
          SD.push(s, w);
        }
      I.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    };
    const path = (a, b, w, depth) => {
      let pts = [a, b];
      for (let it = 0; it < 5; it++) {
        const out = [pts[0]];
        for (let i = 0; i < pts.length - 1; i++) {
          const m = pts[i].clone().lerp(pts[i + 1], 0.5),
            d = pts[i].distanceTo(pts[i + 1]) * 0.2;
          m.x += (r() - 0.5) * d * 2;
          m.z += (r() - 0.5) * d * 2;
          m.y += (r() - 0.5) * d * 0.5;
          out.push(m, pts[i + 1]);
        }
        pts = out;
      }
      for (let i = 0; i < pts.length - 1; i++) {
        seg(pts[i], pts[i + 1], w);
        if (depth < 2 && r() < 0.1 && i > 3 && i < pts.length - 6) {
          const len = a.distanceTo(b) * (0.2 + 0.25 * r()),
            e = pts[i].clone().add(v3((r() - 0.5) * 1.6, -0.8 - 0.5 * r(), (r() - 0.5) * 1.6).normalize().multiplyScalar(len));
          path(pts[i], e, w * 0.5, depth + 1);
        }
      }
    };
    path(v3((r() - 0.5) * 10, 34, (r() - 0.5) * 10), v3(0, 0, 0), 1, 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("aNext", new THREE.Float32BufferAttribute(NX, 3));
    g.setAttribute("aSide", new THREE.Float32BufferAttribute(SD, 2));
    g.setIndex(I);
    const m = new THREE.Mesh(g, mat(BOLT_V, BOLT_F, { uAt: { value: v3() }, uOn: { value: 0 }, uCamPos: dropU.uCamPos }, additive));
    m.frustumCulled = false;
    m.visible = false;
    m.renderOrder = 24;
    scene.add(m);
    bolts.push(m);
  }

  // the gold pin's glow and beam
  const quad = new THREE.BufferGeometry();
  quad.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  quad.setAttribute("aQ", new THREE.Float32BufferAttribute([-1, -1, 1, -1, -1, 1, 1, 1], 2));
  quad.setIndex([0, 1, 2, 1, 3, 2]);
  const beaconU = { uAt: { value: v3() }, uSize: { value: 10 }, uBeam: { value: 0 }, uOn: { value: 0 } };
  const glow = new THREE.Mesh(quad, mat(BEACON_V, BEACON_F, beaconU, { ...additive, depthTest: false }));
  glow.frustumCulled = false;
  glow.renderOrder = 30;
  scene.add(glow);
  const beamU = { ...beaconU, uBeam: { value: 1 } };
  const beam = new THREE.Mesh(quad, mat(BEACON_V, BEACON_F, beamU, additive));
  beam.frustumCulled = false;
  beam.renderOrder = 29;
  scene.add(beam);

  // journeys of light, rebuilt from the overlay's scene whenever it changes
  const ribbonU = { uSCurve: { value: 1 }, uDraw: { value: 1 }, uCore: { value: 0.25 } };
  const ribbonMat = mat(RIBBON_V, RIBBON_F, ribbonU, additive);
  let ribbons = null,
    sceneKey = "";
  const linear = (hex) => {
    const c = new THREE.Color(hex);
    return [c.r, c.g, c.b]; // THREE.Color converts sRGB hex to linear
  };
  function setRibbons(data) {
    const lines = data?.lines || [];
    const key = lines.map((l) => l.key + (l.fresh ? "!" : "") + l.offset + l.ink.join()).join("|");
    if (key === sceneKey) return;
    sceneKey = key;
    if (ribbons) {
      scene.remove(ribbons);
      ribbons.geometry.dispose();
      ribbons = null;
    }
    if (!lines.length) return;
    const SEG = 40,
      AB = [],
      INFO = [],
      COL = [],
      TS = [],
      I = [];
    let n = 0;
    for (const l of lines) {
      const col = linear(l.color),
        info = [l.offset || 0, l.fresh ? 1 : 0, l.past ? 2 : l.travel ? 1 : 0, 1];
      for (let i = 0; i <= SEG; i++)
        for (const side of [-1, 1]) {
          AB.push(l.a[0], l.a[1], l.b[0], l.b[1]);
          INFO.push(...info);
          COL.push(...col);
          TS.push(i / SEG, side);
        }
      for (let i = 0; i < SEG; i++) {
        const b = n + i * 2;
        I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
      n += (SEG + 1) * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aAB", new THREE.Float32BufferAttribute(AB, 4));
    g.setAttribute("aInfo", new THREE.Float32BufferAttribute(INFO, 4));
    g.setAttribute("aCol", new THREE.Float32BufferAttribute(COL, 3));
    g.setAttribute("aTS", new THREE.Float32BufferAttribute(TS, 2));
    g.setIndex(I);
    ribbons = new THREE.Mesh(g, ribbonMat);
    ribbons.frustumCulled = false;
    ribbons.renderOrder = 26;
    scene.add(ribbons);
  }

  // post
  const tri = new THREE.BufferGeometry();
  tri.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const pmat = (fs, u) =>
    new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: POST_V, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const Post = {
    cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    quad: new THREE.Mesh(tri),
    down: pmat(DOWN, { tSrc: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 }, uKnee: { value: 0.82 } }),
    up: pmat(UP, { tSrc: { value: null }, tAdd: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 0.62 } }),
    final: pmat(FINAL, { tScene: { value: null }, tBloom: { value: null }, uBloom: { value: 0.5 }, uFlashG: { value: 0 }, uSat: { value: 1 }, uTime: { value: 0 }, uTint: { value: v3(1, 1, 1) } }),
    W: 0,
    H: 0,
    N: 5,
    rt: null,
    mips: [],
    ups: [],
    size(w, h, samples) {
      if (w === this.W && h === this.H && samples === this.samples) return;
      this.samples = samples;
      this.W = w;
      this.H = h;
      const opt = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
      this.rt?.dispose();
      this.mips.forEach((m) => m.dispose());
      this.ups.forEach((m) => m.dispose());
      this.rt = new THREE.WebGLRenderTarget(w, h, { ...opt, depthBuffer: true, samples });
      this.mips = [];
      this.ups = [];
      let mw = w,
        mh = h;
      for (let i = 0; i < this.N; i++) {
        mw = Math.max(2, mw >> 1);
        mh = Math.max(2, mh >> 1);
        this.mips.push(new THREE.WebGLRenderTarget(mw, mh, opt));
        this.ups.push(new THREE.WebGLRenderTarget(mw, mh, opt));
      }
    },
    pass(m, target) {
      this.quad.material = m;
      R.setRenderTarget(target);
      R.render(this.quad, this.cam);
    },
    render(camera, t, g) {
      R.setRenderTarget(this.rt);
      R.clear();
      R.render(scene, camera);
      let src = this.rt.texture,
        sw = this.W,
        sh = this.H;
      for (let i = 0; i < this.N; i++) {
        const u = this.down.uniforms;
        u.tSrc.value = src;
        u.uPx.value.set(1 / sw, 1 / sh);
        u.uFirst.value = i === 0 ? 1 : 0;
        this.pass(this.down, this.mips[i]);
        src = this.mips[i].texture;
        sw = this.mips[i].width;
        sh = this.mips[i].height;
      }
      let acc = this.mips[this.N - 1];
      for (let i = this.N - 2; i >= 0; i--) {
        const u = this.up.uniforms;
        u.tSrc.value = acc.texture;
        u.tAdd.value = this.mips[i].texture;
        u.uPx.value.set(1 / acc.width, 1 / acc.height);
        this.pass(this.up, this.ups[i]);
        acc = this.ups[i];
      }
      const f = this.final.uniforms;
      f.tScene.value = this.rt.texture;
      f.tBloom.value = acc.texture;
      f.uTime.value = t;
      f.uFlashG.value = g.flash;
      f.uSat.value = g.sat;
      f.uTint.value.copy(g.tint);
      f.uBloom.value = g.bloom;
      this.pass(this.final, null);
    },
  };
  Post.quad.frustumCulled = false;

  // ---- cameras: the overlay's own top-down view, and the tilted follow camera ----
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  const persp = new THREE.PerspectiveCamera(30, 1, 1, 20000);
  let w = 0,
    h = 0,
    quality = 1,
    pr = 1;
  function resize(W, H) {
    if (!W || !H) return;
    const cap = Math.sqrt((tier ? 1.7e6 : 3.6e6) / (W * H));
    const next = Math.min(devicePixelRatio || 1, 2, cap) * quality;
    if (W === w && H === h && Math.abs(next - pr) < 1e-3) return;
    w = W;
    h = H;
    pr = next;
    R.setPixelRatio(pr);
    R.setSize(w, h, false);
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    const b = R.getDrawingBufferSize(new THREE.Vector2());
    // multisampling only where the picture isn't already drawn at two pixels or more per CSS pixel
    Post.size(b.x, b.y, tier || pr >= 1.75 ? 0 : 4);
    dropU.uRes.value.set(b.x, b.y);
  }

  // ---- the chapter on screen ------------------------------------------------------------------
  let state = { h: -1, playing: false, follow: false, night: false, speed: 1 },
    beat = null,
    beatB = 0, // beat clock, in shares
    chapterAt = 0, // when the chapter came on screen (seconds)
    sceneData = null,
    weatherRow = null;
  const rows = new Map((A?.weather || []).map((r) => [r.h, r]));
  const pinOf = (id) => {
    const p = A?.places?.[id];
    return p?.xy || A?.places?.[p?.anchor]?.xy || null;
  };
  // the director: during Play, a pose per chapter framed from that chapter's stops and new routes
  let pose = null,
    poseFrom = null,
    poseAt = 0,
    tilt = 0,
    tiltGoal = 0;
  const clock = { t: 0, last: performance.now(), held: null };
  function chapterPose(data) {
    const marks = (data?.marks || []).filter((m) => m.active).map((m) => m.xy);
    const fresh = (data?.lines || []).filter((l) => l.fresh);
    const pts = [...marks, ...fresh.flatMap((l) => [l.a, l.b])];
    if (!pts.length) return null;
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (const [x, z] of pts) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    // follow a journey only when the chapter has one or two new journeys; more are framed together,
    // so no traveller's route is favoured over another's
    const follow = fresh.filter((l) => l.travel || Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) > 40);
    return {
      c: [(x0 + x1) / 2, (z0 + z1) / 2],
      ext: clamp(Math.max((x1 - x0) * 0.75, z1 - z0) * 1.35, 180, 520),
      follow: follow.length && follow.length <= 2 ? follow.map((l) => ({ a: l.a, b: l.b, off: l.offset || 0 })) : [],
    };
  }
  function curveAt(l, t, s) {
    const [ax, az] = l.a,
      [bx, bz] = l.b,
      dx = bx - ax,
      dz = bz - az,
      d = Math.max(Math.hypot(dx, dz), 1e-3);
    const lift = Math.min(96 / s, d * 0.26) + l.off / s;
    const mx = (ax + bx) / 2 + (dz * lift) / d,
      mz = (az + bz) / 2 - (dx * lift) / d,
      u = 1 - t;
    return [ax * u * u + 2 * mx * t * u + bx * t * t, az * u * u + 2 * mz * t * u + bz * t * t];
  }
  // where the follow camera looks at chapter time c (0..1 of the chapter's dwell)
  function followPose(P, c, s, t) {
    if (!P) return null;
    let target = P.c,
      ext = P.ext;
    if (P.follow.length) {
      const n = P.follow.length,
        u = clamp((c - 0.1) / 0.75) * n,
        i = Math.min(n - 1, Math.floor(u)),
        l = P.follow[i];
      target = curveAt(l, sm(0, 1, u - i), s);
      ext = clamp(Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) * 1.1, 170, 420);
    }
    return { x: target[0], z: target[1], ext, pitch: 50 + 4 * Math.sin(t * 0.21), yaw: 4 * Math.sin(t * 0.13), fov: 34 };
  }
  const mixPose = (a, b, k) =>
    a && b ? { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), ext: Math.exp(lerp(Math.log(a.ext), Math.log(b.ext), k)), pitch: lerp(a.pitch, b.pitch, k), yaw: lerp(a.yaw, b.yaw, k), fov: lerp(a.fov, b.fov, k) } : b || a;

  function sync() {
    const s = lit.state || {};
    const changed = s.h !== state.h;
    const wasPlaying = state.playing;
    state = { h: s.h ?? -1, playing: !!s.playing, follow: !!s.follow, night: !!s.night, speed: s.speed || 1 };
    if (changed) {
      chapterAt = clock.t;
      beatB = 0;
      weatherRow = rows.get(state.h) || null;
      const xy = weatherRow && pinOf(weatherRow.place);
      beat = xy ? beatFor(weatherRow, xy) : null;
    }
    tiltGoal = state.playing && state.follow && !REDUCED ? 1 : 0;
    if (wasPlaying !== state.playing) poseAt = clock.t;
    kick();
  }
  function readScene() {
    // the overlay sets the new chapter's scene before the page reports the chapter: blend from
    // wherever the follow camera was looking under the old one
    const before = pose ? currentPose(clock.t) : null;
    sceneData = chart.scene?.() || null;
    setRibbons(sceneData);
    pose = chapterPose(sceneData);
    poseFrom = before;
    poseAt = clock.t;
    kick();
  }
  function currentPose(t) {
    const dwell = 3.3 / state.speed,
      c = clamp((t - chapterAt) / dwell);
    const s = viewNow().s;
    const p = followPose(pose, c, s, t);
    if (!poseFrom) return p;
    return mixPose(poseFrom, p, sm(0, 1, (t - poseAt) / Math.min(0.9, dwell * 0.3)));
  }
  const viewNow = () => {
    const v = chart.view();
    return { ...v, s: v.scale * v.k };
  };

  // ---- one frame -------------------------------------------------------------------------------
  const L = v3(),
    camPos = v3(),
    tmp = v3();
  let lastG = { flash: 0, sat: 1, tint: v3(1, 1, 1), bloom: 0.5 },
    windPh = 0,
    lastT = 0,
    first = true;
  function frame(t) {
    if (lost) return;
    const v = viewNow();
    resize(v.w, v.h);
    if (!w || !h) return;
    const dt = clamp(t - lastT, 0, 0.1);
    lastT = t;
    // the chapter's beat: compressed into Play's dwell, slower when the reader stays
    const sec = state.playing ? 3.3 / state.speed / Math.max(beat?.total || 1, 1e-3) : STATIC_PER_SHARE;
    if (clock.held?.beat != null) beatB = clock.held.beat;
    else if (REDUCED) beatB = beat ? stillBeat(beat) : 0;
    else beatB += dt / sec;
    const W = weatherAt(beat, beatB, sec);
    windPh += dt * (0.15 + W.wind);
    if (clock.held?.wind != null) windPh = clock.held.wind;
    // light
    const Lt = lightAt(t);
    dirOf(Lt.az, Lt.el, L);
    U.uL.value.copy(L);
    const warm = sm(6, 30, Lt.el);
    U.uLCol.value.set(1, lerp(0.8, 0.97, warm), lerp(0.6, 0.92, warm));
    U.uSun.value = 0.78 * Lt.k * (1 - 0.55 * W.dark);
    U.uAmb.value = 0.42 + 0.18 * (1 - Lt.k);
    U.uShadowK.value = Lt.k * (1 - W.cloud * 0.6);
    U.uNight.value = state.night ? 1 : 0;
    // weather
    if (beat) U.uPlace.value.set(beat.xy[0], beat.xy[1]);
    U.uFrontOn.value = W.frontOn;
    U.uFront.value = W.front;
    U.uCloud.value = W.cloud;
    U.uStormy.value = W.storm;
    U.uRain.value = W.rain;
    U.uDust.value = W.dust;
    U.uStill.value = W.still;
    U.uDark.value = W.dark;
    U.uWet.value = W.wet;
    U.uSheet.value = W.sheet;
    U.uFlash.value.set(...W.flash);
    U.uTime.value = t;
    U.uWindPh.value = windPh;
    dropU.uGust.value = W.wind;
    // camera: the overlay's top-down view, or the follow camera when Play tilts it
    const goal = tiltGoal;
    tilt = REDUCED ? 0 : clamp(tilt + (goal > tilt ? 1 : -1) * dt / 1.1, Math.min(tilt, goal), Math.max(tilt, goal));
    const e = sm(0, 1, tilt);
    U.uTilt.value = e;
    U.uS.value = v.s;
    ribbonU.uSCurve.value = v.s;
    ribbonU.uCore.value = lerp(0.22, 1, e);
    U.uDetail.value = Math.max(sm(2.2, 5.5, v.s), e);
    chartEl.classList.toggle("lit-tilt", e > 0.02);
    let camera;
    const top = { x: v.x, z: v.y, ext: v.h / v.s, pitch: 90, yaw: 0, fov: 2 };
    if (e < 0.002) {
      camera = ortho;
      ortho.left = -v.w / 2 / v.s;
      ortho.right = v.w / 2 / v.s;
      ortho.top = v.h / 2 / v.s;
      ortho.bottom = -v.h / 2 / v.s;
      ortho.position.set(v.x, 1500, v.y);
      ortho.up.set(0, 0, -1);
      ortho.lookAt(v.x, 0, v.y);
      ortho.updateProjectionMatrix();
      camPos.set(v.x, 3000, v.y);
      dropU.uBoxC.value.set(v.x, 20, v.y);
      dropU.uBoxS.value.set(v.w / v.s, 40, v.h / v.s);
    } else {
      const fp = currentPose(t) || top;
      const p = mixPose(top, fp, e);
      p.fov = Math.exp(lerp(Math.log(2), Math.log(fp.fov), e));
      const fov = p.fov,
        dist = p.ext / 2 / Math.tan(rad(fov) / 2);
      const ty = 0;
      persp.fov = fov;
      persp.aspect = v.w / v.h;
      persp.near = Math.max(0.5, dist * 0.05);
      persp.far = dist * 4 + 2000;
      const pc = Math.cos(rad(p.pitch)),
        ps = Math.sin(rad(p.pitch));
      // a storm's hit shakes the follow camera a little
      const shake = W.flash[3] * 1.2 * e;
      persp.position.set(p.x + Math.sin(rad(p.yaw)) * pc * dist + shake * Math.sin(t * 61), ty + ps * dist, p.z + Math.cos(rad(p.yaw)) * pc * dist + shake * Math.cos(t * 47));
      persp.up.set(-Math.sin(rad(p.yaw)), 0, -Math.cos(rad(p.yaw)));
      persp.lookAt(p.x, ty, p.z);
      persp.updateProjectionMatrix();
      camera = persp;
      camPos.copy(persp.position);
      dropU.uBoxC.value.set(p.x, 22, p.z);
      dropU.uBoxS.value.set(p.ext * 1.6, 44, p.ext * 1.6);
    }
    dropU.uCamPos.value.copy(camPos);
    // the gold pin
    const active = (sceneData?.marks || []).find((m) => m.active);
    if (active) {
      const hgt = 0;
      U.uPin.value.set(active.xy[0], active.xy[1], 1);
      U.uPinR.value = clamp(22 / v.s, 3, 40);
      beaconU.uAt.value.set(active.xy[0], hgt + 1, active.xy[1]);
      beaconU.uSize.value = lerp(15 / v.s, 7, e);
      beaconU.uOn.value = 1;
      beamU.uOn.value = e;
    } else {
      U.uPin.value.z = 0;
      beaconU.uOn.value = 0;
      beamU.uOn.value = 0;
    }
    glow.visible = !!active;
    beam.visible = !!active && e > 0.01;
    // the journeys draw themselves in during Play
    ribbonU.uDraw.value = state.playing && !REDUCED ? clamp(((t - chapterAt) / (3.3 / state.speed)) * 1.6 + 0.02, 0, 1.05) : 1.05;
    // lightning
    bolts.forEach((b) => (b.visible = false));
    if (W.bolt != null && W.flash[2] > 0.05) {
      const b = bolts[W.bolt];
      b.visible = true;
      b.material.uniforms.uAt.value.set(W.flash[0], 0, W.flash[1]);
      b.material.uniforms.uOn.value = Math.min(1.5, W.flash[2]);
    }
    clouds.visible = W.cloud > 0.002 || W.dust > 0.002 || W.sheet > 0.002;
    curtain.visible = e > 0.01 && W.sheet > 0.01 && W.frontOn > 0.01;
    drops.visible = W.rain > 0.002 || W.dust > 0.002;
    // the grade: a storm drains the colour; a hit whitens the whole land for an instant
    lastG.flash = W.flash[3];
    lastG.sat = 1 - 0.32 * W.dark * W.storm - 0.12 * W.rain;
    lastG.tint.set(1 - 0.06 * W.dark, 1 - 0.02 * W.dark, 1 + 0.05 * W.dark);
    lastG.bloom = 0.55 + 0.3 * e;
    Post.render(camera, t, lastG);
    if (first) {
      first = false;
      reveal();
    }
  }
  function stillBeat(b) {
    // under reduced motion: one still moment that shows the chapter's weather plainly, with no stroke
    const part = b.parts.find((p) => p.name === "storm") || b.parts.find((p) => p.name !== "lull") || b.parts[0];
    return part.from + part.P.w * 0.55;
  }
  function reveal() {
    chartEl.classList.add("lit-on");
    if (REDUCED) chartEl.classList.add("lit-ready");
    else requestAnimationFrame(() => chartEl.classList.add("lit-ready"));
  }

  // ---- the loop, its governor, and its fallback ------------------------------------------------
  const QL = [1, 0.86, 0.74, 0.64, 0.55];
  let level = 0,
    acc = 0,
    nfr = 0,
    slow = 0,
    good = 0,
    hopeless = 0,
    upWait = 4000,
    raf = 0,
    renderedAt = -1,
    lastStamp = -1,
    calmSkip = false;
  const stampNow = () => document.timeline?.currentTime ?? performance.now();
  const info = { ms: 0, quality: 1 };
  let calmGap = false;
  function govern(avg, spanMs) {
    info.ms = +avg.toFixed(1);
    if (avg > 26) {
      good = 0;
      if (level < QL.length - 1 && ++slow >= 2) {
        slow = 0;
        upWait = Math.min(upWait * 2, 64000);
        level++;
        quality = QL[level];
        info.quality = quality;
        w = 0; // force a resize at the new quality
      } else if (level === QL.length - 1 && avg > 70 && ++hopeless >= 3) {
        lit.failed = "slow";
        queueMicrotask(stop);
      }
      return;
    }
    slow = 0;
    hopeless = 0;
    good = avg < 18 ? good + spanMs : 0;
    if (level > 0 && good >= upWait) {
      good = 0;
      level--;
      quality = QL[level];
      info.quality = quality;
      w = 0;
    }
  }
  const busy = () => state.playing || tilt > 0 || (beat && !REDUCED) || dragging;
  let dragging = false;
  host.addEventListener("pointerdown", () => (dragging = true));
  addEventListener("pointerup", () => (dragging = false));
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (clock.held?.t == null) clock.t += clamp((now - clock.last) / 1000, 0, 0.1);
    clock.last = now;
    // a still frame needs no loop; a calm land runs at half rate
    if (REDUCED) return;
    calmSkip = !busy() && !calmSkip;
    if (calmSkip) {
      calmGap = true;
      return;
    }
    // when the overlay will draw this frame it calls view(), which renders in step with it
    if (chart.pending() && tilt === 0) return;
    render();
  }
  function render() {
    const stamp = stampNow();
    if (renderedAt === stamp) return;
    // the gap since the last frame drawn, counted only when frames run back to back
    const real = stamp - renderedAt;
    renderedAt = stamp;
    frame(clock.held?.t ?? clock.t);
    if (real > 0 && real < 250 && !REDUCED && !calmGap) {
      acc += real;
      nfr++;
      if (acc >= 750) {
        govern(acc / nfr, acc);
        acc = 0;
        nfr = 0;
      }
    } else {
      acc = 0;
      nfr = 0;
    }
    calmGap = false;
  }
  function kick() {
    if (REDUCED) requestAnimationFrame(() => frame(clock.t));
  }
  // a tap while the camera is tilted only stops Play: the overlay isn't where the land is
  let swallow = false;
  host.addEventListener("pointerdown", () => (swallow = tilt > 0.02), true);
  host.addEventListener(
    "click",
    (e) => {
      if (!swallow) return;
      swallow = false;
      e.stopImmediatePropagation();
    },
    true
  );
  readScene();
  sync();
  frame(0);
  raf = requestAnimationFrame(tick);

  return {
    view() {
      // the overlay is drawing: render now, so the land and the pins move in the same frame
      if (REDUCED) frame(clock.t);
      else if (tilt === 0) render();
    },
    scene: readScene,
    sync,
    hold(o = {}) {
      clock.held = o && (o.t != null || o.beat != null) ? { ...o } : null;
      if (o?.t != null) clock.t = o.t;
      frame(clock.held?.t ?? clock.t);
      return this.debug();
    },
    parts: Q.has("litdebug") ? { scene, glow, beam, clouds, curtain, drops, bolts, ribbons: () => ribbons, U } : null,
    // for the rig: where the land puts a leaf point on screen (CSS px), and what a frame costs
    project(x, z) {
      const cam = tilt > 0.002 ? persp : ortho,
        q = new THREE.Vector3(x, 0, z).project(cam);
      return [((q.x + 1) / 2) * w, ((1 - q.y) / 2) * h];
    },
    bench(n = 30) {
      const px = new Uint8Array(4),
        t0 = performance.now();
      for (let i = 0; i < n; i++) {
        frame(clock.t + i / 60);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      }
      return +((performance.now() - t0) / n).toFixed(2);
    },
    debug() {
      const W = weatherAt(beat, beatB, STATIC_PER_SHARE);
      return {
        on: true,
        tier,
        quality,
        pr,
        ms: info.ms,
        tilt,
        h: state.h,
        playing: state.playing,
        weather: weatherRow ? { h: weatherRow.h, place: weatherRow.place, show: weatherRow.show } : null,
        beat: beat ? { b: beatB, total: beat.total, parts: beat.parts.map((p) => [p.name, p.from, p.to]) } : null,
        state: W,
        ribbons: sceneData?.lines?.length || 0,
        size: [w, h, Post.W, Post.H],
        calls: R.info.render.calls,
      };
    },
    dispose() {
      cancelAnimationFrame(raf);
      try {
        R.dispose();
        R.forceContextLoss?.();
      } catch (e) {
        /* already gone */
      }
      canvas.remove();
    },
  };
}
