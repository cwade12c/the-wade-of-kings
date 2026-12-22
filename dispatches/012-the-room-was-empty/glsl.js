// The Room Was Empty · shaders. One glass, one sky and one sea, shared by every pass.
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
float ss(float a, float b, float x) { x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }
`;
export const CAM = `
uniform vec3 uEye, uR, uU, uF; uniform vec2 uK; uniform float uT;
const float NEAR = .02, FAR = 400.;
float zdepth(float z) { return clamp((1./NEAR - 1./max(z, NEAR)) / (1./NEAR - 1./FAR), 0., 1.); }
`;
export const HASH = `
float h11(float p) { p = fract(p * .1031); p *= p + 33.33; return fract(p * (p + p)); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h32(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
vec3 h31(float p) { return h32(vec2(p, p * 1.37 + 11.7)); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
`;
// Black sky, a small white sun too far away, and the flames as the glass sees them.
export const WORLD = `
uniform vec3 uSun; uniform vec4 uFl[8]; uniform float uDay; uniform vec4 uWb; uniform vec4 uFlare; uniform vec4 uTube; float gD = 1.;   // uWb: the warm bead and its strength. uFlare: how far the burst has run, its strength. uTube: how closed the tunnel is, and which way it opens.
// gD: how much of a bead's inner detail this pixel can hold
vec3 sky(vec3 d) {
  float a = acos(clamp(dot(d, uSun), -1., 1.));
  vec3 c = vec3(.0010, .0013, .0024) * (1. + 5. * exp(-abs(d.y) * 9.));
  c += vec3(1., .985, .955) * (46. * ss(.0215, .0185, a) + .42 * exp(-a * 24.) + .034 * exp(-a * 4.6));
  return c * uDay;
}
// the sun as a small ball of glass gathers it: a hard star, not a pinprick
vec3 skyIn(vec3 d) { float a = acos(clamp(dot(d, uSun), -1., 1.)); return (vec3(.0135, .0180, .0310) * exp(-abs(d.y) * 2.4) + vec3(1., .985, .955) * (26. * exp(-a * a * 900.) + 1.1 * exp(-a * 21.) + .030 * exp(-a * 5.))) * uDay; }
vec3 flamesSeen(vec3 d) { vec3 c = vec3(0); for (int i = 0; i < 8; i++) { float k = max(dot(d, uFl[i].xyz), 0.); c += vec3(1., .47, .13) * uFl[i].w * (pow(k, 300.) * 4.5 * gD + pow(k, 60.) * .09); } return c * uDay; }
// what lies under a bead is more beads: one more bounce, cheaply
vec3 below(vec3 P, vec3 d) {
  vec2 q = (P.xz + d.xz / max(-d.y, .10) * .06) / .05; vec2 c = floor(q), l = fract(q) - .5 + (h32(c).xy - .5) * .3; float r = dot(l, l) * 4.4;
  vec3 n = normalize(vec3(l * 2.1, sqrt(max(1. - r, .02))).xzy); vec3 rr = reflect(d, n);
  return mix(vec3(.0016, .0020, .0032) * uDay, (min(skyIn(rr), vec3(3.)) * .16 + vec3(.0006, .0008, .0014) * uDay) * ss(1.1, .5, r), gD);
}
vec3 warmth(vec3 P, vec3 d) { vec3 l = uWb.xyz - P; float q = dot(l, l) + .004, k = max(dot(d, l) / sqrt(q), 0.); return vec3(1., .50, .17) * uWb.w * .03 * (pow(k, 90.) * 1.6 * gD + pow(k, 10.) * .10) / (.02 + q); }
vec3 envOpen(vec3 P, vec3 d) { return d.y > .0 ? skyIn(d) + flamesSeen(d) : mix(below(P, d), skyIn(d * vec3(1, -1, 1)) * .10, ss(-.07, .0, d.y)); }
vec3 env(vec3 P, vec3 d) {
  vec3 c = warmth(P, d); if (uTube.x < .01) return c + envOpen(P, d);
  float k = dot(d, uTube.yzw), open = ss(.60, .97, k); vec3 wall = (vec3(.0040, .0052, .0085) + vec3(.10, .11, .125) * pow(max(k, 0.), 5.)) * uDay;      // light running down the tunnel's walls
  return c + mix(envOpen(P, d), mix(wall, skyIn(d) * 1.5 + flamesSeen(d), open) + flamesSeen(d) * .6, uTube.x);
}
// a bead of dark glass: reflected at the skin, bent twice on the way through, so it holds the world upside down
vec3 glass(vec3 P, vec3 n, vec3 d, vec3 tint, float occ, vec3 N) {   // N: which way is out of the pile (zero for a loose bead)
  float c = clamp(-dot(d, n), 0., 1.), F = .045 + .955 * pow(1. - c, 5.);
  vec3 rf = reflect(d, n), t1 = refract(d, n, 1. / 1.52); float L = 2. * max(-dot(t1, n), 0.);
  vec3 q = n + t1 * L, t2 = refract(t1, -q, 1.52); if (dot(t2, t2) < .01) t2 = reflect(t1, -q);
  vec3 ab = exp(-(1. - tint) * L * .95); float bed = dot(N, N), oR = occ * mix(1., ss(-.55, .45, dot(n, N)), bed), oT = occ * mix(1., ss(-.75, .15, dot(normalize(q), N)), bed);
  vec3 o = env(P, rf) * F * mix(.12, 1., oR) + env(P, t2) * (1. - F) * ab * mix(.08, 1., oT) * 1.25;
  float hot = pow(max(dot(q, uSun), 0.), 26.) ; o += vec3(1., .98, .94) * hot * .12 * oT * uDay;   // the sun, gathered on the far wall
  float fr = distance(P, uWb.xyz), run = uFlare.x - fr; if (uFlare.y > 0. && run > 0.) { float g = uFlare.y * (exp(-run * .75) * 2.4 + .62 * (1. + .75 * sin(tint.x * 900. + tint.y * 500. + uT * 5.))) * ss(0., .22, run) / (1. + fr * .030); o += (mix(vec3(1., .34, .05), vec3(1., .78, .40), exp(-run * 1.1)) * (.02 + .9 * pow(c, 4.)) + vec3(1., .86, .58) * 3.4 * pow(c, 26.)) * g * mix(.25, 1., occ); }
  return o + tint * vec3(.0010, .0013, .0022) * (1.2 + n.y) * oR * uDay;
}
vec3 beadTint(vec3 r) { return mix(mix(vec3(.30, .40, .58), vec3(.52, .46, .64), r.x), vec3(.62, .64, .66), r.y * r.y * .7); }
`;
export const SEA = `
uniform float uA, uLvl; uniform vec2 uFlow;
float sea(vec2 p) {
  float a = .50 * sin(dot(p, vec2(.21, .36)) - uT * .8) + .33 * sin(dot(p, vec2(-.42, .31)) + uT * .95 + 1.3);
  float w = sin(dot(p, vec2(.10, .74)) - uT * 1.25 + .6 * sin(p.x * .33 + uT * .3)); a += .46 * (1. - sqrt(sqrt(w * w + .0006) + .012));
  return (a + .10 * sin(dot(p, vec2(1.3, .9)) - uT * 1.9) + .05 * sin(dot(p, vec2(-2.1, 2.6)) + uT * 2.4)) * uA + uLvl;
}
`;
const SWELL = `
vec3 M(vec3 p) { return vec3(p.xz, p.y - sea(p.xz)); }
float LIP(vec3 p) { return .50; }  float TOP() { return uLvl + 1.35 * uA + .05; }
`;
// The breaking wave. A ridge runs beside her toward the sun; the water ahead of its crest is turned about an axis, hardest at the middle,
// so the crest is thrown over and comes down on the far side. Turning keeps every volume, so the beads stay beads.
const WAVE = `
uniform vec4 uRg, uCu, uBd; uniform vec2 uEnd;   // ridge: height, crest offset, front and back widths. curl: axis across, axis up, turn, reach. bend: tunnel line across, its slope, its curve, where it has closed
float ridge(float u, float h) { float s = u - uRg.y, k = s > 0. ? s / uRg.z : s / uRg.w; return h * exp(-k * k); }
vec3 M(vec3 p) {
  float z = p.z - uEye.z; vec2 q = vec2(p.x - uBd.x - uBd.y * z - uBd.z * z * z, p.y - uLvl);
  float w = .22 * sin(p.z * .55 + uT * .7) + .12 * sin(p.z * 1.3 - uT * 1.1); q += vec2(w, .10 * sin(p.z * .9 + uT)); float mouth = ss(uEnd.x, uEnd.x + 15., z), shut = ss(uEnd.y, uEnd.y + 7., z), H = uRg.x * (1. - .86 * ss(uEnd.x + 3., uEnd.x + 26., z)); vec2 C = uCu.xy + shut * vec2(-2.3, -1.3); vec2 d = q - C; float r = length(d) / uCu.w, turn = (uCu.z * (1. - mouth) + 2.2 * shut) * (1. + .08 * sin(p.z * .31 + 1.)) * exp(-r * r * 1.15), c = cos(turn), s = sin(turn);
  q = C + vec2(c * d.x - s * d.y, s * d.x + c * d.y); float R = ridge(q.x, H), g = q.x - uRg.y;
  float n = .10 * sin(q.x * 2.3 + p.z * 1.7 + uT * 2.) + .05 * sin(q.x * 4.9 - p.z * 3.1 + uT * 2.7);
  return vec3(p.z, q.x + (g > 0. ? H - R : R - H), q.y - R - n * min(1., .25 + H * .2) - (sea(p.xz) - uLvl) * exp(-H * .5));
}
float LIP(vec3 p) { vec2 q = vec2(p.x - uBd.x - uBd.y * (p.z - uEye.z), p.y - uLvl) - uCu.xy; return mix(.42, .20, exp(-dot(q, q) / (uCu.w * uCu.w * 2.2)) * min(1., abs(uCu.z))); }
float TOP() { return uLvl + uRg.x * 1.5 + 2.; }
`;
export const FULL = HEAD + `in vec2 p; out vec2 vP; void main() { vP = p; gl_Position = vec4(p, 0, 1); }`;

// ---------------------------------------------------------------- the sea. No bead is stored: each is found where a ray meets it.
const seaFS = (shape, steps, tube) => HEAD + CAM + HASH + WORLD + SEA + shape + `
in vec2 vP; out vec4 o; uniform sampler2D uPre;
const float S = .050, RAD = .0272; ${tube ? 'float shell(float t) { return .012; }' : 'float shell(float t) { return mix(.050, .012, ss(4.5, 5.5, t)); }   // up close, stop at the tops of the beads'}
void main() {
  vec3 d = normalize(uF + uR * vP.x * uK.x + uU * vP.y * uK.y); float top = TOP(), t = .03;
  if (uEye.y > top) t = d.y < -.0005 ? (top - uEye.y) / d.y : 1e9;
  t = max(t, texelFetch(uPre, ivec2(gl_FragCoord.xy) / 8, 0).r); float hit = -1., pt = t; vec3 c; float dist = 400.;
  for (int go = 0; go < ${tube ? 3 : 6}; go++) { hit = -1.;   // a look that skims a crest and slips between its beads goes on to whatever's behind
  if (t < 260.) for (int i = 0; i < ${steps}; i++) {
    vec3 P = uEye + d * t; float g = M(P).z - shell(t)${tube ? '' : ' + .005 * float(go)'};
    if (g < .0012 * t) { hit = t; break; }
    pt = t; t += max(.012 + .0035 * t, g * LIP(P)); if (t > 260. || (P.y > top && d.y > 0.)) break;
  }
  ${tube ? '' : 'if (hit < 0. && t < 200. && uEye.y + d.y * t < top) hit = t;   // out of steps, but not out of the sea'}
  if (hit > 0.) {
    float a = pt, b = hit; for (int i = 0; i < 5; i++) { float m = .5 * (a + b); if (M(uEye + d * m).z - shell(m) < 0.) b = m; else a = m; } hit = b;
    vec3 P = uEye + d * hit; float e = .02 + hit * .004; vec3 m0 = M(P), mx = (M(P + vec3(e, 0, 0)) - m0) / e, my = (M(P + vec3(0, e, 0)) - m0) / e, mz = (M(P + vec3(0, 0, e)) - m0) / e;
    vec3 N = normalize(vec3(mx.z, my.z, mz.z)), T1 = normalize(cross(N, abs(N.z) < .9 ? vec3(0, 0, 1) : vec3(1, 0, 0))), T2 = cross(N, T1); dist = hit;
    vec3 ga = vec3(mx.x, my.x, mz.x), gb = vec3(mx.y, my.y, mz.y); mat2 G = inverse(mat2(dot(ga, T1), dot(gb, T1), dot(ga, T2), dot(gb, T2)));   // surface co-ordinates back to the world
    float px = hit * uK.y * .0016, fade = ss(RAD * .38, RAD * 1.0, px), thin = 0., gap = 1.; gD = ss(.26, .07, px / RAD);
    ${tube ? `for (int i = 0; i < 3; i++) { float w = i == 0 ? .35 : i == 1 ? .9 : 1.9; thin = max(thin, ss(.0, .5, M(P + (uSun + vec3(0, .25, 0)) * w).z) * exp(-w * .8)); }`
      : `{ vec2 sd = normalize(uSun.xz); float drop = max((P.y - sea(P.xz + sd * .55)) / .55, (P.y - sea(P.xz + sd * 1.7)) / 1.7); thin = ss(-.10, .75, drop) * ss(.02, -.42, dot(N, uSun)); }`}
    c = vec3(0);
    if (fade < 1.) {
      float best = 1e9; vec3 bn = vec3(0, 1, 0), bp = P; vec3 br = vec3(.5); float bl = 0.; float dn = abs(dot(d, N)), tA = max(0., hit - min(.066 / max(dn, .16), .30)), reach = .047 + .024 * dn; int deep = px > RAD * .30 ? 2 : 3; vec3 A = uEye + d * tA; vec2 ab = m0.xy; bool near = ${tube ? 'false' : 'hit < 5.5'}, lost = false; float tE = hit;
      ${tube ? '' : `if (near) { vec2 wb = vec2(0); for (int i = 0; i < 18; i++) {   // each bead sits on the true surface, so a crest is a row of beads and not an edge
        float ti = hit - .012 + float(i) * .031; if (best < ti - .075) break; vec3 q = uEye + d * ti; float h0 = sea(q.xz); vec2 gr = vec2(sea(q.xz + vec2(.012, 0)) - h0, sea(q.xz + vec2(0, .012)) - h0) / .012; vec3 nn = normalize(vec3(-gr.x, 1, -gr.y)); float up = (q.y - h0 - .012) * nn.y - .004; tE = ti; if (up > .075) break; if (up < -.16) { lost = true; break; }
        vec2 uv = q.xz - nn.xz * up;
        for (int l = 0; l < 2; l++) {
          float fl = float(l); if (abs(up + fl * .040 * nn.y) > .066) continue; vec2 off = uFlow * (1. - .42 * fl) + vec2(.5, .27) * fl * S, cf = (uv - off) / S, c0 = floor(cf);
          for (int k = 0; k < 4; k++) {
            vec2 cc = c0 + vec2(k & 1, k >> 1) - step(fract(cf), vec2(.5)); vec3 r = h32(cc + fl * 17.); vec2 w = (cc + .5 + (r.xy - .5) * .40 + .10 * sin(uT * (1.4 + r.z * 2.) + r.xy * 6.3)) * S + off;
            vec3 ce = vec3(w.x, sea(w) + .016 + (r.z - .5) * .026 - fl * .040, w.y); float rr = RAD * (.84 + .24 * r.y);
            vec3 oc = uEye - ce; float bb = dot(oc, d), dd = bb * bb - dot(oc, oc) + rr * rr; if (dd < 0.) continue; float tt = -bb - sqrt(dd);
            if (tt > 0. && tt < best) { best = tt; bp = uEye + d * tt; bn = normalize(bp - ce); br = r; bl = fl; wb = w; }
          }
        }
      }
      if (best < 1e8) { float hb = sea(wb); N = normalize(vec3(hb - sea(wb + vec2(.05, 0)), .05, hb - sea(wb + vec2(0, .05)))); } }`}
      if (!near) for (int i = 0; i < 13; i++) {
        vec3 q = A + d * float(i) * S * .86; if (best < 1e8 && best < dot(q - uEye, d) - S * 1.3) break; vec3 dq = q - P; float up = dot(dq, N) - .004; vec2 uv = ab + vec2(dot(dq, ga - N * dot(ga, N)), dot(dq, gb - N * dot(gb, N)));
        for (int l = 0; l < deep; l++) {
          float fl = float(l); if (abs(up + fl * .036) > reach) continue; vec2 off = uFlow * (1. - .42 * fl) + vec2(.5, .27) * fl * S, cf = (uv - off) / S, c0 = floor(cf);
          for (int k = 0; k < 4; k++) {
            vec2 cc = c0 + vec2(k & 1, k >> 1) - step(fract(cf), vec2(.5)); vec3 r = h32(cc + fl * 17.);
            vec2 w = G * ((cc + .5 + (r.xy - .5) * ${tube ? '.60' : '.40'} + .10 * sin(uT * (1.4 + r.z * 2.) + r.xy * 6.3)) * S + off - ab);
            vec3 ce = P + T1 * w.x + T2 * w.y + N * ((r.z - .5) * .026 - fl * .036 + .004); float rr = RAD * (.84 + .24 * r.y);
            vec3 oc = A - ce; float bb = dot(oc, d), dd = bb * bb - dot(oc, oc) + rr * rr; if (dd < 0.) continue; float tt = -bb - sqrt(dd) + tA;
            if (tt > 0. && tt < best) { best = tt; bp = A + d * (tt - tA); bn = normalize(bp - ce); br = r; bl = fl; }
          }
        }
      }
      if (best < 1e8) { dist = best; float occ = bl > 1.5 ? .12 : bl > .5 ? .42 : 1.; c = glass(bp, bn, d, beadTint(br), occ, N); ${tube ? 'c += beadTint(br) * vec3(.050, .056, .070) * pow(ss(-.35, .9, dot(N, normalize(vec3(.62, .25, .74)))), 1.6) * ss(-.3, .9, dot(bn, normalize(vec3(.35, .55, .75)))) * occ * uDay * (1. - .45 * uTube.x) + (vec3(.12, .14, .19) + beadTint(br) * vec3(.62, .70, .92)) * pow(1. - abs(dot(d, N)), 4.5) * .085 * ss(1.5, 5., hit) * (1. - uTube.x) * uDay * occ;' : ''} c += beadTint(br) * thin * (.10 + 1.1 * pow(max(dot(bn, normalize(N + vec3(uSun.x, 0, uSun.z) * .8)), 0.), 2.5)) * (.25 + .75 * ss(1.5, 7., hit)) * (.055 + 1.0 * pow(max(dot(d, uSun), 0.), 10.)) * uDay * occ; } else { if (near ? go < 5 && !lost : go < 2 && dn < .34) { t = near ? tE + .02 : hit + .10 + .10 * float(go); pt = t; continue; } fade = 1.; gap = lost || !near ? .16 : .7; }
    }
    if (fade > 0.) {
      vec3 a = vec3(0); vec3 rs = reflect(d, N); float gl = max(dot(normalize(vec3(rs.x, abs(rs.y) * .5, rs.z)), uSun), 0.); a += vec3(.9, .95, 1.) * (.26 * pow(gl, 60.) + .07 * pow(gl, 9.));
      float cs = S * 1.6 * exp2(floor(log2(max(1., hit * .011 / (S * 1.6))))); for (int k = 0; k < 2; k++) { vec2 gc = m0.xy / cs * vec2(1., .55) + float(k) * 7.3; vec3 j = h32(floor(gc) + float(k) * 31.); vec2 lc = fract(gc) - .5 - (j.xy - .5) * .5; float tw = pow(.5 + .5 * sin(uT * (2. + 5. * j.z) + j.x * 40.), 14.); a += vec3(1., .98, .94) * tw * ss(.16, .03, length(lc)) * step(.55, j.y) * (.25 + 5. * pow(gl, 14.)) * 5.; }
      vec3 f = (a * .10 + vec3(.0020, .0025, .0040) * (1. + N.y) + vec3(.40, .45, .58) * thin * (.060 + 1.1 * pow(max(dot(d, uSun), 0.), 10.))) * uDay; ${tube ? 'f += (vec3(.10, .11, .125) * pow(max(dot(rs, uTube.yzw), 0.), 6.) * .35 * uTube.x + vec3(.042, .050, .070) * pow(ss(-.35, .9, dot(N, normalize(vec3(.62, .25, .74)))), 1.6) * (1. - .45 * uTube.x) + vec3(.26, .30, .40) * pow(1. - abs(dot(d, N)), 4.5) * .13 * ss(1.5, 5., hit) * (1. - uTube.x)) * uDay;' : ''}
      vec2 gc = (m0.xy - uFlow) / (S * exp2(floor(log2(max(1., px / RAD * 1.3))))); vec3 j = h32(floor(gc)); vec2 gl2 = fract(gc) - .5 - (j.xy - .5) * .3; float sp = ss(.46, .04, length(gl2)) * (.35 + j.z);
      ${tube ? 'f = f * (.46 + 1.6 * sp) + vec3(1., .97, .90) * ss(.17, .02, length(gl2 + vec2(.08, -.10))) * (.05 + .55 * pow(max(dot(rs, uTube.yzw) * .5 + .5, 0.), 3.) * j.z) * (.5 + .5 * sin(j.x * 50. + uT * 4.)) * uDay * uTube.x;' : ''} f *= fade < 1. ? .35 : gap;
      float run = uFlare.x - distance(P, uWb.xyz); if (uFlare.y > 0. && run > 0.) f += mix(vec3(1., .36, .07), vec3(1., .72, .34), exp(-run * .6)) * uFlare.y * (exp(-run * .75) * (.5 + 3.4 * sp) + .42 * sp * (1. + .8 * sin(j.x * 40. + uT * 5.)) + .05) / (1. + .012 * run); c = mix(c, f, fade);
    }
    float hz = exp(-acos(clamp(dot(normalize(d * vec3(1, 0, 1)), normalize(uSun * vec3(1, 0, 1))), 0., 1.)) * 6.);
    c = mix(c, (vec3(.0014, .0018, .0032) + .045 * hz) * uDay, 1. - exp(-dist * .011));
  } else { c = sky(d); dist = 400.; }
  break; }
  gl_FragDepth = zdepth(dist * dot(d, uF)); o = vec4(c, 1);
}`;
// First, once for every 8 by 8 block: how far the whole block can go before any of it could touch the sea.
const preFS = (shape, steps) => HEAD + CAM + SEA + shape + `
uniform vec3 uBlk; out vec4 o;   // one block in screen units, and how fast a block widens with distance
void main() {
  vec2 v = gl_FragCoord.xy * uBlk.xy - 1.; vec3 d = normalize(uF + uR * v.x * uK.x + uU * v.y * uK.y); float top = TOP(), t = .03;
  if (uEye.y > top) { float dn = d.y - uBlk.z; t = dn < -.0005 ? (top - uEye.y) / dn : 0.; if (t <= 0.) { o = vec4(0); return; } }
  for (int i = 0; i < ${steps}; i++) { vec3 P = uEye + d * t; float g = (M(P).z - ${steps < 80 ? '.050' : '.012'}) * LIP(P) - uBlk.z * t; if (g < .002 + .001 * t || t > 200. || P.y > top + uBlk.z * t) break; t += g; }
  o = vec4(t * .996 - .002, 0, 0, 1);
}`;
export const SEA_PRE = preFS(SWELL, 70), WAVE_PRE = preFS(WAVE, 90);
export const SEA_FS = seaFS(SWELL, 92, false), WAVE_FS = seaFS(WAVE, 110, true);

// ---------------------------------------------------------------- the room she can see, and the sheet she's drawing on
const BOXES = `
const vec3 RLO = vec3(-1.35, 0, 0), RHI = vec3(1.35, 2.45, 3.3);
const vec3 BLO[6] = vec3[6](vec3(-.55, 0, 0), vec3(-1.28, 0, .75), vec3(.72, .70, 2.25), vec3(.76, 0, 2.29), vec3(.76, 0, 3.02), vec3(-1.30, 0, 2.42));
const vec3 BHI[6] = vec3[6](vec3(.62, .50, 1.95), vec3(-.78, .60, 1.22), vec3(1.35, .76, 3.12), vec3(.82, .70, 2.35), vec3(.82, .70, 3.08), vec3(-.62, .46, 2.95));
float room(vec3 e, vec3 d) {
  vec3 a = (RLO - e) / d, b = (RHI - e) / d, f = max(a, b); float t = min(f.x, min(f.y, f.z));
  for (int i = 0; i < 6; i++) { a = (BLO[i] - e) / d; b = (BHI[i] - e) / d; vec3 n = min(a, b); f = max(a, b); float tn = max(n.x, max(n.y, n.z)), tf = min(f.x, min(f.y, f.z)); if (tn < tf && tn > .001 && tn < t) t = tn; }
  return t;
}`;
export const PLATE = `
uniform sampler2D uRoom; const vec3 PE = vec3(.04, 1.27, .12);
vec3 plate(vec3 p, float lod) {
  vec3 f = normalize(vec3(.02, 1.13, 3.3) - PE), r = normalize(cross(vec3(0, 1, 0), f)), u = cross(f, r), q = p - PE; float z = max(dot(q, f), .12);
  vec2 uv = vec2(dot(q, r), dot(q, u)) / z / .93252 * .5 + .5; vec3 c = pow(textureLod(uRoom, clamp(uv, .004, .996), lod).rgb, vec3(2.2)); vec2 e = min(uv, 1. - uv); return c * ss(.0, .09, min(e.x + .03, e.y));
}`;
export const ROOM_FS = HEAD + CAM + HASH + BOXES + PLATE + `
uniform sampler2D uSheet, uFigs, uMaps, uLines, uSym, uHand; uniform vec4 uHa, uHb;   // her hand: where the point is, its turn, whether it's there; its size, its lift, how fast it moves
 uniform vec3 uPc, uPr, uPu; uniform vec4 uRv; uniform vec4 uLook; uniform vec3 uPop; uniform vec2 uPx;
in vec2 vP; out vec4 o;
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 sheet(vec2 uv, float lod) {
  vec2 q = uv * vec2(1024, 1536); float tooth = vn(q * .62) * .5 + vn(q * 1.7 + 9.) * .32 + vn(q * 3.9 + 3.) * .18; vec2 te = vec2(.45, 0); float rel = (vn((q + te) * .62) - vn((q - te) * .62)) * .6 + (vn((q + te) * 1.7 + 9.) - vn((q - te) * 1.7 + 9.)) * .5; vec4 m = texture(uMaps, uv), l = texture(uLines, uv);
  vec3 pap = lin(vec3(.925, .795, .625)) * (.90 + .20 * tooth - .30 * rel * uLook.w) * (.93 + .12 * vn(q * .011)) * (.97 + .06 * vn(q * vec2(.05, .6))), full = lin(textureLod(uSheet, uv, lod).rgb);
  float k = ss(.0, .013, uRv.x - m.r + (tooth - .5) * .014); vec3 c = mix(pap, full, k);
  float gr = vn(q * vec2(2.3, 3.1)) * .55 + vn(q * 6.7 + 4.) * .45, on = ss(-.0006, .0022, uRv.x - l.r); c *= 1. - on * (.90 * ss(gr * .80, gr * .80 + .22, l.g * 1.15) + .16 * ss(.0, .5, l.g));
  float soft = mix(.17, .012, step(.12, m.b)); float g = ss(-soft, soft, uRv.y - soft * .6 - m.g + (tooth - .5) * .02); c = mix(c, lin(textureLod(uFigs, uv, lod).rgb), g * step(.001, uRv.y));
  float s = texture(uSym, uv).r; c *= 1. - clamp(s * mix(.75, 1.25, tooth), 0., .965);
  return c * vec3(.86, 1., 1.24);
}
vec4 her(vec2 q, float lod) { float cs = cos(-uHa.z), sn = sin(-uHa.z); q = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y) / uHb.x; vec2 u = vec2(.009855, .021533) + vec2(q.x, -q.y); if (u.y > .985) { u.x -= (u.y - .985) * .775; u.y = .985; } return u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1. ? vec4(0) : textureLod(uHand, u, lod); }
void main() {
  vec3 d = normalize(uF + uR * vP.x * uK.x + uU * vP.y * uK.y); vec3 c; float z = 50.;
  vec3 pn = normalize(cross(uPr, uPu)); float den = dot(d, pn), t = dot(uPc - uEye, pn) / den; vec3 P = uEye + d * t - uPc; vec2 uv = vec2(dot(P, uPr) / dot(uPr, uPr), dot(P, uPu) / dot(uPu, uPu)) * .5 + .5;
  vec2 ed = min(uv, 1. - uv) * vec2(1., 1.5); bool pad = t > 0. && ed.x > -.012 && ed.y > -.012 && uLook.w > .5;
  float rt = room(uEye, d); vec3 w = uEye + d * rt;
  if (pad) {
    if (min(ed.x, ed.y) < 0.) c = vec3(.012, .011, .010); else {
      c = sheet(vec2(uv.x, 1. - uv.y), uLook.y);
      float lit = mix(1.22, .36, ss(0., 1., uv.x)) * mix(.80, 1.06, uv.y); c *= lit * uRv.z; c *= .62 + .38 * ss(0., .02, min(ed.x, ed.y)); }
    z = t * dot(d, uF);
  } else {
    float dg = distance(w, vec3(-1., .86, .98)); if (uPop.x > 0. && uPop.x > dg * uPop.y + .02) discard;
    c = vec3(0); float B = uLook.x; if (B > .01) { float a = h21(gl_FragCoord.xy) * 6.28, n = 0.; for (int i = 0; i < 10; i++) { float rr = sqrt((float(i) + .5) / 10.) * B, an = a + float(i) * 2.399; vec3 dd = normalize(d + (uR * cos(an) + uU * sin(an)) * rr * .045); c += plate(uEye + dd * room(uEye, dd), log2(1. + B * 7.)); n += 1.; } c /= n; } else c = plate(w, 0.);
    c *= uLook.z; if (uPop.x > 0.) c += vec3(.86, .93, 1.) * (1.3 * exp(-abs(uPop.x - dg * uPop.y) * 150.) + .035 * exp(-abs(uPop.x - dg * uPop.y) * 16.));
    z = rt * dot(d, uF);
  }
  if (uHa.w > .5 && t > 0. && uLook.w > .5) {   // her hand, over the page and past its edges
    vec2 m = vec2(dot(P, normalize(uPr)), dot(P, normalize(uPu))) - uHa.xy; float lod = max(0., log2(1536. / uHb.x * t * 2. * uK.y * uPx.y)); vec2 v = uHb.zw * .0075; vec4 h = vec4(0); float sh = 0.;
    for (int i = 0; i < 9; i++) { vec2 e = v * (float(i) / 8. - .5); vec4 x = her(m - e, lod); h += vec4(lin(x.rgb) * x.a, x.a); }
    h /= 9.; for (int i = 0; i < 6; i++) { float a = float(i) * 2.4, rr = .003 + .0022 * float(i) + .006 * uHb.y; sh += her(m - vec2(.007 + .012 * uHb.y, -.006 - .007 * uHb.y) + vec2(cos(a), sin(a)) * rr, 3.2).a; }
    c *= 1. - .62 * sh / 6. * (pad ? 1. : .0) * (1. - .35 * uHb.y);
    float lx = clamp((m.x + uHa.x) / .26 + .5, 0., 1.); c = mix(c, h.rgb / max(h.a, 1e-3) * vec3(.88, 1., 1.16) * mix(1.12, .55, lx) * uRv.z * .92, h.a); if (h.a > .5) z = t * dot(d, uF);
  }
  gl_FragDepth = zdepth(z); o = vec4(c, 1);
}`;

// ---------------------------------------------------------------- beads that have somewhere to be: the room coming apart, spray, the splash
export const BEAD_VS = HEAD + CAM + HASH + PLATE + SEA + `
in vec2 q; in vec3 a0; in vec3 a1; uniform float uRad, uPopT, uRel, uG, uMode, uStorm, uHit; uniform vec2 uGo; uniform vec4 uTun, uWb;   // uTun: the tunnel's middle across and up, its radius, how fast it rushes
flat out float vWarm;
out vec2 vQ; flat out vec3 vC, vCol, vRnd; flat out float vCarry, vOcc;
void main() {
  float id = float(gl_InstanceID); vec3 r = h31(id * .731 + 3.1), r2 = h31(id * 1.93 + 71.7); vec3 c = a0; float R = uRad; vCarry = 0.; vCol = vec3(0); vOcc = 1.; vWarm = 0.;
  if (uMode < .5) {
    float a = uT - uPopT - distance(a0, vec3(-1., .86, .98)) * uGo.x - r.x * .05; float s = a < 0. ? 0. : 1. - exp(-a * 11.) * cos(a * 19.);
    R *= s * (.86 + .24 * r.y); float hold = max(a, 0.); c += a1 * (.045 * (1. - exp(-hold * 5.)) + .010 * sin(hold * 5. + r.z * 6.3));
    float b = max(0., uT - uRel - r2.x * r2.x * .55 - .10 * a0.y); vec3 v = a1 * (.35 + 1.1 * r.x) + (r2 - .5) * vec3(1.5, 1.1, 1.5) + vec3(0, .5 * r.z, .2);
    float sw = b * (.5 + r.y); c += v * b * (1. - .10 * min(b, 3.)); c.xz += vec2(sin(sw * 3. + r.z * 6.), cos(sw * 2.6 + r.x * 6.)) * .06 * min(b, 1.5); c.y -= .5 * uG * b * b;
    vCarry = exp(-max(a - .12, 0.) * 1.7); vCol = plate(a0, 1.5);
  } else if (uMode > 2.5) { c = uWb.xyz; vWarm = 1.; R = uRad;
  } else if (uMode > 1.5) {
    // inside the wave: beads shed from the lip, falling across the tunnel and streaming past
    float life = 1.3 + r.x * 1.2, ph = uT / life + r.y, n = floor(ph), k = fract(ph) * life; vec3 s = h31(id * 3.17 + n * 13.7); float an = 2.0 - 2.3 * s.x, rr = uTun.z * (.78 + .20 * s.z), z = -1.5 + 30. * s.y * sqrt(s.y);
    c = vec3(uEye.x + uTun.x, uTun.y, uEye.z + z) + vec3(cos(an), sin(an), 0.) * rr + vec3(sin(an) * 2.6 - 1.2 * r2.x, -cos(an) * 1.2 - .5, -uTun.w * (.7 + .6 * r2.y)) * k; c.y -= 3.2 * k * k; R *= (.7 + .7 * r.z * r.z) * ss(0., .12, k) * step(s.z, uStorm);
  } else {
    // spray torn off the crests, and the crown thrown up when she lands
    float life = 1.1 + r.x * .9, ph = uT / life + r.y, n = floor(ph), k = fract(ph) * life; vec3 s = h31(id * 3.17 + n * 13.7); vec2 xz = uEye.xz + vec2((s.x - .5) * 13., 1.2 + s.y * s.y * 15.);
    float h = sea(xz); c = vec3(xz.x, h, xz.y) + vec3((s.z - .5) * 1.4, 1.6 + 3.6 * r2.x, -1.2 - 2.6 * r2.y) * uStorm * k; c.y -= 4.6 * k * k; R *= step(.35, uStorm * (.5 + s.z)) * (.8 + .5 * r.z);
    float sp = uT - uHit; if (sp > 0. && sp < 2.6 && r2.z > .35) { float an = r.x * 6.283, q0 = .15 + .9 * sqrt(r.y); vec3 o = vec3(cos(an) * q0, 0, sin(an) * q0 + .3); c = vec3(uEye.x, uLvl, uEye.z) + o + vec3(cos(an) * (.5 + 1.8 * r2.x), 2.2 + 5.2 * r2.y * (1.2 - q0 * .5), sin(an) * (.5 + 1.8 * r2.x)) * sp; c.y -= 4.9 * sp * sp; R = uRad * (.8 + .5 * r.z); }
  }
  vec3 e = c - uEye; float le = length(e), mn = uMode < .5 ? .30 + .35 * r2.y : .55; if (uT > uRel && le < mn && uMode < 2.5) { c = uEye + e / max(le, 1e-3) * mn; e = c - uEye; } float z = dot(e, uF); vC = c; vQ = q; vRnd = r; if (z < .03 || R <= 0.) { gl_Position = vec4(2, 2, 2, 1); return; }
  float pz = max(R, z * uK.y * .0011); vOcc *= min(1., R * R / (pz * pz)); vec2 xy = vec2(dot(e, uR), dot(e, uU)) + q * pz * 1.04; gl_Position = vec4(xy / uK, (2. * zdepth(z) - 1.) * z, z);
}`;
export const BEAD_FS = HEAD + CAM + HASH + WORLD + `
in vec2 vQ; flat in vec3 vC, vCol, vRnd; flat in float vCarry, vOcc, vWarm; uniform float uRoomLit; out vec4 o;
void main() {
  vec2 q = vQ * 1.04; float r = dot(q, q); if (r > 1.) discard; vec3 V = normalize(vC - uEye), X = normalize(cross(vec3(0, 1, 0), V) + 1e-5), Y = cross(V, X); vec3 n = normalize(X * q.x + Y * q.y - V * sqrt(1. - r));
  vec3 c = glass(vC, n, V, beadTint(vRnd), 1., vec3(0)); float lim = 1. - r; vec3 L = normalize(vec3(-1., .86, .98) - vC); vec3 h = reflect(V, n);
  c += vCol * vCarry * (.55 + 1.1 * max(dot(n, L), 0.)) * 2.8 + vec3(.9, .95, 1.) * pow(max(dot(h, L), 0.), 60.) * 2.4 * vCarry * uRoomLit + vCol * (1. - lim) * .25 * vCarry;
  if (vWarm > .5) { float p = lim * lim; float sw = vn(q * 3.2 + vec2(uT * .5, -uT * .8)) * .6 + vn(q * 7. - uT * .7) * .4; c += (vec3(1., .33, .06) * (.05 + .75 * p * sw) + vec3(1., .66, .28) * pow(lim, 5.) * sw * 1.5 + vec3(1., .88, .62) * pow(lim, 22.) * 2.6) * uWb.w * 1.5 + vec3(1., .45, .14) * pow(1. - lim, 4.) * uWb.w * .55; }
  o = vec4(c * vOcc * ss(1., .90, r), 1);
}`;

// ---------------------------------------------------------------- flames, like the tips of candles, moving in the wind
export const FLAME_VS = HEAD + CAM + HASH + `
in vec2 q; in vec4 a0; uniform float uWind; out vec2 vQ; out float vS;
void main() { float id = float(gl_InstanceID); vec3 r = h31(id * 2.3 + 5.), c = a0.xyz; c += vec3(sin(uT * .9 + r.x * 6.3), sin(uT * .7 + r.y * 6.3) * .6, cos(uT * .8 + r.z * 6.3)) * (.12 + .5 * uWind) ; vS = r.x * 50.;
  vec3 e = c - uEye; float z = dot(e, uF); vQ = q * vec2(5., 5.); if (z < .1) { gl_Position = vec4(2, 2, 2, 1); return; } gl_Position = vec4((vec2(dot(e, uR), dot(e, uU)) + q * a0.w * 5.) / uK, (2. * zdepth(z) - 1.) * z, z); }`;
export const FLAME_FS = HEAD + HASH + `
in vec2 vQ; in float vS; uniform float uT, uDay, uWind, uCold; out vec4 o;
void main() {
  vec2 q = vQ; float y = (q.y + 1.) / 3.2; float sway = (vn(vec2(vS, uT * 2.2 - q.y * .5)) - .5) * (1.1 + 2.6 * uWind) + uWind * .5; q.x -= sway * max(y, 0.) * max(y, 0.) * 1.3; y += (vn(vec2(vS + 9., uT * 5.)) - .5) * .10;
  float w = y < 0. || y > 1. ? 0. : .62 * pow(y, .52) * pow(1. - y, .80) * 2.05; float b = w > 0. ? ss(w, w * .25, abs(q.x)) : 0.;
  vec3 c = mix(vec3(1., .34, .06), vec3(1., .80, .42), ss(.0, .75, b * (1.15 - y))) * b * 5.5; c += vec3(.12, .25, 1.) * ss(.30, .0, y) * b * .5;
  float g = length(vec2(q.x, (q.y - .25) * .82)); c += vec3(1., .44, .12) * (.30 * exp(-g * 1.9) + .045 * exp(-g * .75)) * ss(5., 2.5, length(vQ)); float lu = dot(c, vec3(.4, .5, .3)); c = mix(c, lu * vec3(.22, .42, 1.) * .62, uCold * .92); o = vec4(c * uDay, 1);
}`;

// Her hand, painted, where a hand would be.
export const CARD_VS = HEAD + `
in vec2 p; uniform vec3 uPos; uniform vec2 uAn, uSize, uK; out vec2 vU, vN;
void main() { vec2 o = vec2(p.x - uAn.x, uAn.y - p.y) * uSize.x; float c = cos(uSize.y), s = sin(uSize.y); vec2 q = uPos.xy + vec2(c * o.x - s * o.y, s * o.x + c * o.y); vU = p; vN = q / uPos.z / uK; gl_Position = vec4(vN, 0, 1); }`;
export const CARD_FS = HEAD + `
in vec2 vU, vN; uniform sampler2D uTex, uTex2; uniform float uMix, uFade, uPxl; uniform vec2 uVel, uClip, uSize; uniform vec3 uCool, uWarm, uPos; out vec4 o;
void main() {
  float lod = max(0., log2(1024. / uSize.x * uPos.z * uPxl)), c = cos(uSize.y), s = sin(uSize.y); vec2 v = vec2(c * uVel.x + s * uVel.y, s * uVel.x - c * uVel.y) / uSize.x; vec4 a = vec4(0);
  for (int i = 0; i < 9; i++) { vec2 u = vU - v * (float(i) / 8. - .5); if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) continue; vec4 x = mix(textureLod(uTex, u, lod), textureLod(uTex2, u, lod), uMix); a += vec4(pow(x.rgb, vec3(2.2)) * x.a, x.a); }
  a /= 9.; float g = dot(a.rgb, vec3(.3, .5, .2)), k = uFade * (uClip.y > .5 ? ss(uClip.x, uClip.x + .006, vN.x) : 1.); vec3 col = uWarm.r > 0. ? mix(vec3(g), a.rgb, .35) * uCool * 2.2 + a.rgb * uWarm : a.rgb * uCool; o = vec4(col, a.a) * k;
}`;

export const DOWN_FS = HEAD + `in vec2 vP; uniform sampler2D uA; uniform vec2 uPx; uniform float uFirst; out vec4 o;
vec3 s(vec2 u) { vec3 c = min(texture(uA, u).rgb, vec3(24.)); if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c *= ss(.55, 1.8, l) / (1. + l * .10); } return c; }
void main() { vec2 u = vP * .5 + .5; o = vec4((s(u) * 2. + s(u + uPx * vec2(1.4, 1.4)) + s(u + uPx * vec2(-1.4, 1.4)) + s(u + uPx * vec2(1.4, -1.4)) + s(u + uPx * vec2(-1.4, -1.4))) / 6., 1); }`;
export const UP_FS = HEAD + `in vec2 vP; uniform sampler2D uA, uB; uniform vec2 uPx; uniform float uMix; out vec4 o;
void main() { vec2 u = vP * .5 + .5; vec3 c = texture(uA, u).rgb * 2.; for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472; c += texture(uA, u + vec2(cos(a), sin(a)) * uPx * 1.6).rgb; } o = vec4(texture(uB, u).rgb + c / 8. * uMix, 1); }`;
export const POST_FS = HEAD + HASH + `in vec2 vP; uniform sampler2D uA, uB; uniform float uFade, uT, uCA, uBloom, uExpo, uWhite; uniform vec2 uRes, uWhip; out vec4 o;
void main() { vec2 u = vP * .5 + .5, v = vP * uCA; vec3 c = vec3(texture(uA, u - v).r, texture(uA, u).g, texture(uA, u + v).b); if (dot(uWhip, uWhip) > 1e-7) { c = vec3(0); for (int i = 0; i < 15; i++) c += texture(uA, u + uWhip * (float(i) / 14. - .5)).rgb; c /= 15.; } c += texture(uB, u).rgb * uBloom; c *= uExpo; c += uWhite;
  c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.); c = pow(c, vec3(1. / 2.2)); c *= 1. - .30 * dot(vP * .72, vP * .72); c += (h21(gl_FragCoord.xy + fract(uT) * 91.) - .5) * .026; o = vec4(c * uFade, 1); }`;

// The one shot made beforehand: laid over the whole picture, with the same grain and edges as the rest.
export const CLIP_FS = HEAD + HASH + `in vec2 vP; uniform sampler2D uA; uniform vec2 uFit; uniform float uFade, uT; out vec4 o;
void main() { vec2 u = vP * uFit * .5 + .5, v = vP * .0007; u.y = 1. - u.y; vec3 c = vec3(texture(uA, u - v).r, texture(uA, u).g, texture(uA, u + v).b); c *= 1. - .16 * dot(vP * .72, vP * .72); c += (h21(gl_FragCoord.xy + fract(uT) * 91.) - .5) * .026; o = vec4(c * uFade, 1); }`;

// ---------------------------------------------------------------- a second painted view, thrown onto the same boxes
const VIEW = BOXES + `
uniform sampler2D uView; uniform vec3 uVe, uVr, uVu, uVf; uniform float uVk, uLod;
vec3 view(vec3 p, float lod) { vec3 q = p - uVe; float z = max(dot(q, uVf), .05); vec2 uv = vec2(dot(q, uVr), dot(q, uVu)) / z / uVk * .5 + .5; vec2 e = min(uv, 1. - uv); return pow(textureLod(uView, clamp(uv, .004, .996), lod).rgb, vec3(2.2)) * ss(-.02, .07, min(e.x, e.y)); }
`;
// The goblet: real glass, bent light and all. Then the glass turns, sags, and is blood.
export const STAND_FS = HEAD + CAM + HASH + VIEW + `
uniform vec4 uMelt, uJug; uniform vec3 uSp0, uSp1, uSp2, uLight; uniform float uGem;   // uMelt: how far it has sunk, how high the red has climbed, the pool's reach, how far it has run down the sides
in vec2 vP; out vec4 o; const vec3 G0 = vec3(-1.02, .60, .975), J0 = vec3(-.905, .60, 1.105); const float TOP = .60;
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float whole(vec3 p) {   // the goblet before it turns: the same shape, without the melting
  p -= G0; float r = length(p.xz), y = p.y; vec2 b = vec2(r, y - .185) / vec2(.080, .100); float bowl = abs((length(b) - 1.) * .080) - .0034;
  if (bowl < .004 && y > .11 && y < .22) bowl -= .0009 * abs(sin(atan(p.z, p.x) * 9.)) * ss(.21, .15, y) * ss(.122, .158, y); bowl = max(bowl, y - .262);
  float stem = max(r - .0085 - .0075 * exp(-pow((y - .048) / .013, 2.)) - .010 * exp(-(y - .004) * 90.), abs(y - .048) - .046), foot = max(r - .057, abs(y - .0042) - .0034) - .0012;
  return smin(smin(bowl, stem, .020), foot, .014) * .86;
}
float goblet(vec3 p) {
  if (uMelt.x <= 0.) return whole(p);
  float k = uMelt.x; if (k > .94) return .2; float wd = 1. + .42 * k * k; p -= G0; float an0 = atan(p.z, p.x), mk = ss(0., .25, k) * (1. - ss(.62, .90, k)); p.xz += .0045 * mk * vec2(sin(p.y * 31. + uT * 1.4), cos(p.y * 26. + 1.)); vec3 q = vec3(p.x / wd, p.y + .298 * pow(k, 1.35) + .009 * mk * (sin(an0 * 2. + 1.) + .5 * sin(an0 * 5. + 2.)), p.z / wd); float r = length(q.xz) + .0012 * mk * sin(an0 * 5. + p.y * 30. + uT), an = atan(q.z, q.x);
  float th = .0034 + .0040 * k, cut = .0009 * (1. - ss(0., .3, k)) * abs(sin(an * 9.)) * ss(.21, .15, q.y) * ss(.122, .158, q.y);
  vec2 b = vec2(r, q.y - .185) / vec2(.080, .100); float bowl = abs((length(b) - 1.) * .080) - th - cut; bowl = max(bowl, q.y - .262 + .010 * k * (1. - .85 * ss(.60, .88, k)) * (1. + sin(an * 5. + 2.) + .6 * sin(an * 11.)));
  float stem = max(r - .0085 - .0075 * exp(-pow((q.y - .048) / .013, 2.)) - .010 * exp(-(q.y - .004) * 90.), abs(q.y - .048) - .046), foot = max(r - .057, abs(q.y - .0042) - .0034) - .0012;
  return smin(smin(bowl, stem, .020), foot, .014) * mix(.86, .55, mk);
}
mat3 jr() { float a = uJug.x; return mat3(cos(a), sin(a), 0, -sin(a), cos(a), 0, 0, 0, 1); }
float jug(vec3 p) {
  vec3 q = p - J0 - uJug.yzw; vec3 pv = vec3(.052, 0, 0); q = jr() * (q - pv) + pv; if (q.y < -.05 || q.y > .30 || dot(q.xz, q.xz) > .02) return max(.02, length(q - vec3(0, .12, 0)) - .19);
  float r = length(q.xz), prof = .054 + .020 * sin(clamp((q.y - .01) / .17, 0., 1.) * 3.1416) - .016 * ss(.13, .19, q.y) + .010 * ss(.19, .235, q.y); float body = max(abs(r - prof) - .0028, max(-q.y, q.y - .228)); body = min(body, max(r - prof, abs(q.y - .005) - .005));
  vec3 h = q - vec3(-.070, .135, 0); h.x *= 1.25; float hd = length(vec2(length(h.xy) - .052, h.z)) - .0062; hd = max(hd, q.x + .040); hd = max(hd, prof - .0012 - r); return min(body, hd) * .80;
}
// blood lying on the table and running down it: the box itself, grown by the depth of the liquid
float depth(vec3 p) {
  vec2 c = p.xz - G0.xz; float an = atan(c.y, c.x), n = vn(vec2(an * 2.2 + 7., 3.)) * .5 + vn(vec2(an * 5. + 3., 9.)) * .25; float top = ss(0., .030, uMelt.z * (.72 + .6 * n) - length(c)) * ss(.02, .0, TOP - p.y - .004);
  float e = abs(p.x + .78) < abs(p.z - .75) ? p.z : p.x; float s = e * 21. + .22 * sin(p.y * 21. + e * 9.) + 3., id = floor(s), f = fract(s) - .5, run = uMelt.w * (.30 + .95 * h11(id + 4.)) * step(.30, h11(id * 1.7 + 2.)), y = TOP - p.y, w = (.24 + .14 * h11(id + 9.)) * (1. + .9 * exp(-y * 40.)); 
  float side = ss(w, .0, abs(f)) * ss(0., .012, run - y) * step(.001, y) * (1. + 1.3 * exp(-pow((y - run + .014) / .012, 2.))); return .0058 * max(top, side);
}
float table(vec3 p) { vec3 c = (BLO[1] + BHI[1]) * .5, h = (BHI[1] - BLO[1]) * .5, q = abs(p - c) - h + .008; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - .008; }
float liquid(vec3 p) { float t = table(p); if (uMelt.z < .001 || t > .03) return max(t, .012); return (t - depth(p)) * .55; }
float glassD(vec3 p) { return min(goblet(p), jug(p)); }
float map(vec3 p) { float g = goblet(p), l = liquid(p); return min(uMelt.z > .001 ? smin(g, l, .034 * ss(.05, .35, uMelt.x) + 1e-4) : g, jug(p)); }
vec3 nor(vec3 p) { vec2 e = vec2(.0007, -.0007); return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)); }
vec3 spill(vec3 w) { vec3 c = vec3(0); c += 1. / (.02 + dot(w - uSp0, w - uSp0)); c += 1. / (.02 + dot(w - uSp1, w - uSp1)); c += 1. / (.02 + dot(w - uSp2, w - uSp2)); return c / 60.; }
vec3 back(vec3 e, vec3 d, float lod) {
  float t = room(e, d); vec3 w = e + d * t, c = view(w, lod) * uLight * 1.5; if (w.y > TOP - .002 && w.y < TOP + .004) { vec2 v = w.xz - G0.xz; float r = length(v), a = atan(v.y, v.x), q = pow(.5 + .5 * sin(a * 9. + 2.4 * sin(r * 46. + 1.)), 7.) * exp(-pow((r - .105) / .045, 2.)) + .7 * pow(.5 + .5 * sin(a * 18. - r * 70.), 9.) * exp(-pow((r - .155) / .035, 2.)); c *= 1. + 2.6 * q * (1. - ss(0., .35, uMelt.x)); c *= mix(.45, 1., ss(.030, .075, r)); }
  return c;
}
// A sphere: a glass bead not much bigger than a thumbnail, and at its heart a small cut diamond, holding the light.
const float GR = .0135, G2 = GR * GR;
vec4 facet(int i) {   // the stone's flat faces: table, crown, star, and the point below. Normal, and how far out it lies
  if (i == 0) return vec4(0, 1, 0, .22); int k = (i - 1) / 8; float a = (float(i - 1 - k * 8) + (k == 1 || k == 3 ? .5 : 0.)) * .7854; vec3 q = k == 0 ? vec3(.574, .819, .270) : k == 1 ? vec3(.788, .616, .326) : k == 2 ? vec3(.656, -.755, .262) : vec3(.690, -.724, .280); return vec4(cos(a) * q.x, q.y, sin(a) * q.x, q.z);
}
bool stone(vec3 o, vec3 d, bool inside, out float t, out vec3 n) {
  float a = -1e9, b = 1e9; vec3 na = vec3(0, 1, 0), nb = na; for (int i = 0; i < 33; i++) { vec4 f = facet(i); float v = dot(f.xyz, d), h = f.w - dot(f.xyz, o); if (abs(v) < 1e-5) { if (h < 0.) return false; continue; } h /= v; if (v < 0.) { if (h > a) { a = h; na = f.xyz; } } else if (h < b) { b = h; nb = f.xyz; } }
  t = inside ? b : a; n = inside ? nb : na; return inside || (a < b && a > 0.);
}
vec3 gem(vec3 p, vec3 c, vec3 d, float id) {
  vec3 n = (p - c) / GR; float f = max(-dot(d, n), 0.), F = .04 + .96 * pow(1. - f, 5.); vec3 q = refract(d, n, 1. / 1.5), o = n, W = vec3(.86, .93, 1.) * uLight * uGem;
  vec3 x = o - q * 2. * dot(o, q), out_ = refract(q, -x, 1.5); if (dot(out_, out_) < .01) out_ = reflect(q, -x); vec3 col = back(c + x * GR * 1.01, out_, uLod) * vec3(.88, .95, .98);
  float h = length(o - q * dot(o, q)); col += W * (2.4 * exp(-h * 9.5) + .13 * exp(-h * 3.0) + .05 * pow(h, 10.) * (1. - F)) * (.86 + .28 * vn(x.xy * 3. + uT * .5 + id * 7.));   // the light hanging in the glass
  float a = id * 2.1 + .4, b = .55 + .35 * sin(id * 5.); mat3 M = mat3(cos(a), 0, -sin(a), 0, 1, 0, sin(a), 0, cos(a)) * mat3(1, 0, 0, 0, cos(b), sin(b), 0, -sin(b), cos(b)); o = o * M / .72; q = q * M; float t; vec3 m;
  if (stone(o, q, false, t, m)) {
    o += q * t; float fr = pow(1. - max(-dot(q, m), 0.), 3.); vec3 k = refract(q, m, 1.5 / 2.4), g = vec3(0); float w = 1.;
    for (int i = 0; i < 4; i++) { stone(o + k * 1e-3, k, true, t, m); o += k * t; g += w * (vec3(.10, .13, .18) * t + vec3(9., 9.6, 10.2) * pow(.5 + .5 * sin(dot(k, vec3(5.1, 8.3, 6.7)) + id * 2. + uT * .25), 7.)); vec3 e = refract(k, -m, 2.4 / 1.5); if (dot(e, e) > .01) g += w * .35 * vec3(.8, .92, 1.1) * pow(max(dot(e, normalize(vec3(.3, .8, -.5) * M)), 0.), 8.) * 6.; k = reflect(k, -m); w *= .62; }
    col = W * (g * 1.9 + 1.2 * fr + vec3(1.5, 1.75, 2.1));
  }
  return mix(col, back(p + n * .001, reflect(d, n), 1.5) * 1.8 + W * .03, F);
}
// nearly black in depth, red only where it's thin or lit from inside; what you see is what it mirrors
vec3 blood(vec3 p, vec3 n, vec3 d) {
  n = normalize(n + vec3(vn(p.xz * 38. + uT * .35) - .5, 0., vn(p.zx * 38. - uT * .3 + 9.) - .5) * .07 * step(.7, n.y));
  vec3 r = reflect(d, n); float F = .055 + .945 * pow(1. - max(-dot(d, n), 0.), 4.); vec3 e = p + n * .003, m = back(e, r, 1.5) * 2.2;
  for (int i = 0; i < 3; i++) { vec3 s = i == 0 ? uSp0 : i == 1 ? uSp1 : uSp2, o = e - s; float B = dot(o, r), D = B * B - dot(o, o) + G2; if (D > 0. && -B > 0.) m = vec3(.86, .92, 1.) * uGem * 2.4 * (.4 + .6 * D / G2); else if (-B > 0.) m += vec3(1., .70, .66) * uGem * .30 * exp(-(-D) * 900.); }
  vec3 c = vec3(.0075, .0002, .0003) * (.7 + n.y) + m * F; if (n.y < .6) c += vec3(.16, .020, .016) * uLight.r * pow(max(dot(normalize(vec3(.35, .62, -.70)), n), 0.), 5.) + vec3(.55, .16, .14) * uLight.r * pow(max(dot(r, normalize(vec3(-.55, .60, .25))), 0.), 30.);
  for (int i = 0; i < 3; i++) { vec3 s = i == 0 ? uSp0 : i == 1 ? uSp1 : uSp2, l = s - p; float q = length(l); l /= q; c += uGem * (vec3(1., .030, .018) * exp(-max(q - .021, 0.) * 62.) * 1.1 + vec3(.15, .0030, .0024) * exp(-q * 15.) * (.4 + .6 * max(dot(n, l), 0.)) + vec3(1., .78, .74) * pow(max(dot(r, l), 0.), 260.) * .8 / (.4 + q * 6.)); }
  return c;
}
void main() {
  vec3 d = normalize(uF + uR * vP.x * uK.x + uU * vP.y * uK.y), e = uEye, c = vec3(0), th = vec3(1); float side = 1.; bool done = false;
  for (int b = 0; b < 9 && !done; b++) {
    float lim = min(room(e, d) + .002, 1.6), t = 0., hit = 0.; if (b == 0) { vec3 m = e - vec3(-.98, .60, 1.02); float B = dot(m, d), D = B * B - dot(m, m) + .30 * .30; if (D > 0.) t = max(0., -B - sqrt(D)); else if (uMelt.z < .001) t = 9.; }
    if (uMelt.z < .001 && b > 0 && side > 0.) { vec3 m = e - vec3(-.98, .60, 1.02); float B = dot(m, d); lim = min(lim, -B + sqrt(max(B * B - dot(m, m) + .09, 0.))); } float ts = 1e9, sid = 0.; vec3 sc = uSp0; for (int i = 0; i < 3; i++) { vec3 s = i == 0 ? uSp0 : i == 1 ? uSp1 : uSp2, m = e - s; float B = dot(m, d), D = B * B - dot(m, m) + G2; if (D > 0.) { float q = -B - sqrt(D); if (q > .0005 && q < ts) { ts = q; sc = s; sid = float(i); } } } lim = min(lim, ts);
    for (int i = 0; i < 64; i++) { if (t > lim) break; float h = map(e + d * t) * side; if (h < .00035) { hit = 1.; break; } t += max(h, .0006); if (i == 63 && t < min(lim, .5)) hit = 1.; }
    if (hit < .5) { vec3 a = side < 0. ? exp(-vec3(1.2, .7, .5) * 4. * min(t, .1)) : vec3(1); c += th * a * (ts < lim + 1e-4 ? gem(e + d * ts, sc, d, sid) : back(e, d, uLod)); done = true; break; }
    t += map(e + d * t) * side; t += map(e + d * t) * side; vec3 p = e + d * t, n = nor(p) * side; float isJug = step(jug(p), .0012), red = (1. - isJug) * ss(-.012, .030, uMelt.y - (p.y - TOP)), gone = max(red * max(ss(.42, .86, uMelt.x) * .9, ss(.030, .010, p.y - TOP) * ss(.015, .10, uMelt.x)), (1. - isJug) * step(.0007, uMelt.z) * ss(.004, .0, abs(liquid(p))) * step(.0009, depth(p)));
    if (liquid(p) < .0009 && depth(p) < .0009 && goblet(p) > .004 && isJug < .5) { c += th * back(e, d, uLod); done = true; break; }
    c += th * gone * blood(p, n, d); th *= 1. - gone; if (gone > .985) { done = true; break; }
    if (max(th.r, max(th.g, th.b)) < .012) { done = true; break; } if (side > 0.) { float F = .042 + .958 * pow(1. - max(-dot(d, n), 0.), 5.); vec3 r = reflect(d, n); vec3 l0 = normalize(uSp0 - p); c += th * F * (back(p + n * .002, r, 2.5) * 1.6 + uLight * uGem * pow(max(dot(r, l0), 0.), 24.) * .9); th *= 1. - F; d = refract(d, n, 1. / 1.5); side = -1.; }
    else { th *= exp(-mix(vec3(1.3, .7, .5) * 3., mix(vec3(5., 150., 185.), vec3(22., 420., 520.), ss(.2, .8, uMelt.x)), red) * t); c += th * red * vec3(1., .012, .008) * spill(p).x * .010 * uGem; vec3 r = refract(d, n, 1.5); if (dot(r, r) < .01) d = reflect(d, n); else { d = r; side = 1.; } }
    e = p + d * .0016;
  }
  if (!done) c += th * back(e, d, 2.); d = normalize(uF + uR * vP.x * uK.x + uU * vP.y * uK.y); for (int i = 0; i < 3; i++) { vec3 m = (i == 0 ? uSp0 : i == 1 ? uSp1 : uSp2) - uEye; float h = length(m - d * dot(m, d)) / GR; c += vec3(.62, .80, 1.) * mix(vec3(1), vec3(1., .10, .07), ss(.12, .22, uMelt.y)) * uGem * uLight.r * (.17 * exp(-h * 1.25) + .017 * exp(-h * .36)); } o = vec4(c, 1);
}`;
// Along the floor to the door.
export const FLOOR_FS = HEAD + CAM + HASH + VIEW + `
uniform vec4 uRun, uKn; uniform vec2 uSt; uniform vec3 uLight; in vec2 vP; out vec4 o;   // uRun: how far it has crept, the light under the door, where the shadow stands, how dark it is. uKn: seconds since each blow on the door. uSt: the latest footsteps.
float jar(float a, float g) { return a < 0. ? 0. : g * exp(-a * 11.) * sin(a * 118.); }
float shake() { return .0200 * (jar(uKn.x, .85) + jar(uKn.y, 1.) + jar(uKn.z, .55)); }   // the door jumps in its frame
float ringAt(float q, float a, float g, float w) { if (a < 0.) return 0.; float f = a * .62 - q; return g * sin(f * w) * ss(0., .05, f) * exp(-f * 3.2) * exp(-a * 1.1) / (1. + q * 3.); }
float rings(vec2 p) { float q = length(vec2(p.x - .04, 3.32 - p.y)); return .00210 * (ringAt(q, uKn.x, .85, 88.) + ringAt(q, uKn.y, 1., 92.) + ringAt(q, uKn.z, .6, 88.)) + .00060 * (ringAt(q, uSt.x, 1., 74.) + ringAt(q, uSt.y, 1., 74.)); }   // and the blood takes it
float mask(vec2 p) {
  float zf = uRun.x, z = p.y, xc = mix(-.62, .07, ss(1.55, 3.05, z)) + .045 * sin(z * 6.) + .02 * sin(z * 15.), w = .155 * sqrt(clamp((zf - z) / .34, 0., 1.)) * (1. + .22 * sin(z * 9. + 1.)) + .42 * ss(2.35, 1.6, z) * ss(1.5, 2.2, zf);
  return w - abs(p.x - xc) + (vn(p * 9.) - .5) * .055 + (vn(p * 24.) - .5) * .018 - .012;
}
float ht(vec2 p) { float m = mask(p); return .0042 * ss(-.002, .030, m) + rings(p) * ss(.0, .03, m); }
vec2 line(float x) { float in_ = ss(-.415, -.37, x) * ss(.495, .45, x), sh = uRun.w * ss(.115, .07, abs(x - uRun.z)) ; return vec2(in_, 1. - sh); }
vec3 lamp(float x, float blur) { float v = 0.; for (int i = -2; i <= 2; i++) { vec2 l = line(x + float(i) * blur); v += l.x * l.y; } return vec3(1., .74, .44) * uRun.y * v / 5.; }
vec3 scene(vec3 e, vec3 d, float lod) { float t = room(e, d); vec3 w = e + d * t; float sk = shake(); bool dr = w.z > 3.29 && w.x > -.41 && w.x < .49; vec3 c = view(dr ? w + vec3(sk, abs(sk) * .5, 0.) : w, lod) * uLight; if (w.z > 3.29) c += lamp(w.x, .002) * (1. + abs(sk) * 90.) * (2.6 / (1. + .9 * lod) * ss(.0125 * (1. + 1.6 * lod), .004, w.y - sk * .8 + .006 * vn(vec2(w.x * 34., 2.)) - .004) + .035 * exp(-w.y * 22.)); if (w.z > 3.26) { float hit = clamp(abs(jar(uKn.x + .010, 1.)) * .0 + (uKn.x > 0. ? .85 * exp(-uKn.x * 9.) : 0.) + (uKn.y > 0. ? exp(-uKn.y * 9.) : 0.) + (uKn.z > 0. ? .6 * exp(-uKn.z * 9.) : 0.), 0., 1.2); float e = abs(w.x - .484); c += vec3(1., .74, .44) * uRun.y * hit * (1.9 / (1. + 3. * lod) * ss(.0016 + .0050 * hit + .016 * lod, .0006, e) + .16 * exp(-e * 16.)) * exp(-w.y * .45); } if (w.y < .002) c += lamp(w.x, .02 + (3.3 - w.z) * .10) * .22 * exp(-(3.3 - w.z) * 5.5) * (.25 + 2.5 * view(w, 1.).g * 6.); return c; }
void main() {
  vec3 d = normalize(uF + uR * vP.x * uK.x + uU * vP.y * uK.y), c = scene(uEye, d, uLod); float t = -uEye.y / d.y; vec3 w = uEye + d * t;
  if (d.y < 0. && w.z < 3.3 && w.x > -1.35 && w.x < 1.35 && t < room(uEye, d) + .01) {
    float m = mask(w.xz); if (m > -.002) {
      vec2 e = vec2(.0025, 0); float h = ht(w.xz); vec3 n = normalize(vec3(h - ht(w.xz + e.xy), e.x, h - ht(w.xz + e.yx)) + vec3((vn(w.xz * vec2(26., 60.) + uT * .3) - .5) * .00016, 0, (vn(w.zx * 40. - uT * .2) - .5) * .00010)); vec3 r = reflect(d, n); r.y = abs(r.y); float F = .05 + .95 * pow(1. - max(-dot(d, n), 0.), 4.);
      vec3 rh = w + r * (3.3 - w.z) / max(r.z, .05); float deep = ss(.01, .16, m); vec3 b = vec3(.0050, .00012, .00018) * uLight.r * mix(1., .35, deep) + scene(w + vec3(0, .001, 0), r, 2.) * vec3(1., .36, .30) * F * mix(3.2, 2.2, deep) + lamp(rh.x, .03) * vec3(1., .15, .08) * F * (1.6 * exp(-rh.y * 24.) + .30 * exp(-rh.y * 5.)) + vec3(.30, .012, .008) * exp(-abs(m - .004) * 260.) * .10 * uLight.r + vec3(.9, .012, .008) * exp(-max(m, 0.) * 85.) * (.012 * uLight.r + .10 * lamp(w.x, .06).r * exp(-(3.3 - w.z) * 4.));
      vec3 pl = view(w, 0.); float glint_ = ss(.030, .085, dot(pl, vec3(.3, .4, .3)) - .8 * dot(view(w, 5.), vec3(.3, .4, .3))) * ss(2.95, 2.7, w.z); b = mix(b, c * vec3(1., .80, .82), glint_ * .92);   // the shards stand up out of it
      c = mix(c * mix(vec3(1), vec3(.45, .08, .08), ss(-.002, .003, m)), b, ss(.0, .005, m)); }
  }
  for (int i = 0; i < 18; i++) {   // dust, shaken out of the frame, falling through the light
    float fi = float(i), a = (i % 3 == 2 ? uKn.z : i % 2 == 0 ? uKn.x : uKn.y) - h11(fi * 3.1) * .10; if (a < 0.) continue; vec3 p = vec3(mix(-.40, .48, h11(fi * 7.3)), .62 + .5 * h11(fi * 1.7) - .30 * a - .55 * a * a, 3.27 - .05 * h11(fi * 5.)); p.x += .02 * sin(a * 5. + fi); if (p.y < .0) continue;
    vec3 q = p - uEye; float z = dot(q, uF); vec2 s = (vec2(dot(q, uR), dot(q, uU)) / z / uK - vP) * uK * z; float r = length(s); c += vec3(1., .80, .56) * exp(-r * r / 6e-6) * (.05 + .5 * uRun.y * exp(-p.y * 5.)) * exp(-a * .9);
  }
  gl_FragDepth = .5; o = vec4(c, 1);
}`;
