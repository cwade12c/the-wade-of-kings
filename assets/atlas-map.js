/* A screen-space overlay on the surveyed plate. Its only inputs are already
   dated by the reader. No saved shape, label or bearing survives a rewind. */
window.createWorldChart = function (visit, cross) {
  "use strict";
  const $ = (id) => document.getElementById(id),
    plate = $("land"),
    host = $("surface"),
    canvas = $("survey"),
    c = canvas.getContext("2d"),
    tip = $("tip");
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(v, b)),
    tau = Math.PI * 2;
  let strokes = [],
    w,
    h,
    scale,
    scene,
    hits = [],
    blocks = [],
    focus,
    tween,
    scheduled;
  let cam = { x: 497, y: 371, k: 1 },
    drag,
    pointers = new Map();
  const screen = ([x, y]) => [w / 2 + (x - cam.x) * scale * cam.k, h / 2 + (y - cam.y) * scale * cam.k];
  function path(points, ink, width = 1) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.lineWidth = width;
    c.strokeStyle = ink;
    c.stroke();
  }
  function circle(x, y, r, ink, fill = false, width = 1) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    if (fill) {
      c.fillStyle = ink;
      c.fill();
    } else {
      c.lineWidth = width;
      c.strokeStyle = ink;
      c.stroke();
    }
  }
  function glow(x, y, r, col) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, "transparent");
    circle(x, y, r, g, true);
  }
  function free(a) {
    return (
      a[0] > 5 &&
      a[1] > 5 &&
      a[2] < w - 5 &&
      a[3] < h - 5 &&
      !blocks.some((b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1])
    );
  }
  function trim() {
    const rect = host.getBoundingClientRect();
    for (const el of [
      $("wordmark"),
      document.querySelector("#tools .choices"),
      $("ribbon"),
      $("empty"),
      $("zoom"),
      $("legend"),
      $("locate"),
      $("locator"),
    ]) {
      const b = el.getBoundingClientRect();
      if (b.width)
        blocks.push([b.left - rect.left - 6, b.top - rect.top - 5, b.right - rect.left + 6, b.bottom - rect.top + 5]);
    }
  }
  function stipple() {
    c.save();
    let seed = 8837;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    for (let i = 0; i < w * h * 0.00145; i++) {
      const x = rand() * w,
        y = rand() * h,
        a = rand(),
        r = rand();
      const [u, v] = screen([497, 371]);
      if (Math.hypot((x - u) / 480, (y - v) / 253) < scale * cam.k) continue;
      c.fillStyle = "rgba(206,230,225," + (0.12 + 0.44 * a) + ")";
      c.fillRect(x, y, r * 1.7, r * 1.7);
      if (a > 0.92 && r > 0.7) {
        glow(x, y, 6, "#71e3ff5e");
        path(
          [
            [x - 2.6, y],
            [x + 3, y],
          ],
          "#f9d89b9e",
          0.65
        );
        path(
          [
            [x, y - 3],
            [x, y + 3],
          ],
          "#f9d89b9e",
          0.65
        );
      }
    }
    c.restore();
  }
  function bearings() {
    // The graticule and compass are furniture, independent of the book's place list.
    c.save();
    const mid = screen([497, 371]),
      pitch = scale * cam.k * 84;
    for (let z = -12; z <= 12; z++) {
      c.beginPath();
      c.moveTo(mid[0] + z * pitch, -1);
      c.quadraticCurveTo(mid[0] + z * pitch * 1.02, h * 0.5, mid[0] + z * pitch * 0.96, h);
      c.strokeStyle = "#b5e4df12";
      c.lineWidth = 0.7;
      c.stroke();
      c.beginPath();
      c.moveTo(0, mid[1] + z * pitch);
      c.quadraticCurveTo(w * 0.5, mid[1] + z * pitch - 26, w, mid[1] + z * pitch);
      c.stroke();
    }
    const narrow = w <= 740,
      R = narrow ? 26 : clamp(w * 0.05, 32, 69);
    const X = narrow ? w / 2 : R + 46,
      Y = narrow ? h - 151 : h - R - 91;
    if (cam.k > 1.04 || (narrow && (screen([496, 623])[1] > Y - R - 13 || h < 430)) || (!narrow && h < 470)) {
      c.restore();
      return;
    }
    c.translate(X, Y);
    for (let i = 0; i < 16; i++) {
      c.rotate(tau / 16);
      path(
        [
          [0, -R],
          [0, -Math.hypot(w, h)],
        ],
        "#eec98920",
        0.65
      );
    }
    glow(0, 0, R * 1.65, "#081524");
    for (const [r, ink, thick] of [
      [1.3, "#dec28b30", 0.6],
      [1, "#e1b974b0", 0.8],
      [0.92, "#eddaa786", 0.65],
      [0.63, "#eec88899", 0.7],
      [0.4, "#e6d09b6b", 0.8],
    ])
      circle(0, 0, R * r, ink, false, thick);
    for (let i = 0; i < 64; i++) {
      c.rotate(tau / 64);
      path(
        [
          [0, -R * 0.94],
          [0, -R * (i % 4 ? 0.88 : 0.8)],
        ],
        "#f2d99ea6",
        i % 4 ? 0.65 : 1.25
      );
    }
    for (let i = 0; i < 16; i++) {
      const a = i % 2 ? 0.55 : i % 4 ? 0.85 : 1.19,
        d = R * a,
        b = R * (a > 0.6 ? 0.095 : 0.06);
      c.rotate(tau / 16);
      c.fillStyle = i % 2 ? "#d3b482" : "#f5d497";
      c.beginPath();
      c.moveTo(0, -d);
      c.lineTo(-b, -0.17 * R);
      c.lineTo(0, 0);
      c.fill();
      path(
        [
          [0, 0],
          [b, -0.17 * R],
          [0, -d],
        ],
        "#f6d79e",
        0.75
      );
    }
    circle(0, 0, R * 0.16, "#092536", true);
    circle(0, 0, R * 0.16, "#e2c58d");
    circle(0, 0, R * 0.05, "#fad99b", true);
    c.textAlign = "center";
    c.font = (narrow ? 12 : 16) + "px Fell, serif";
    c.fillStyle = "#f4da9c";
    c.fillText("N", 0, -R * 1.33);
    blocks.push([X - R * 1.1, Y - R * 1.6, X + R * 1.1, Y + R * 1.3]);
    c.restore();
  }
  let badges = [],
    highlighted = null,
    locked = null;
  function matches(l) {
    const active = highlighted || locked;
    return !active || active === l.key || l.ids.includes(active);
  }
  function thread(line, offset, marks) {
    const [x, y] = screen(line.a),
      [u, v] = screen(line.b);
    const d = Math.hypot(u - x, v - y);
    if (d < 7) return;
    const lift = Math.min(96, d * 0.26) + offset;
    const mx = (x + u) / 2 + ((v - y) * lift) / d,
      my = (v + y) / 2 - ((u - x) * lift) / d;
    const at = (t) => [
      x * (1 - t) ** 2 + 2 * mx * t * (1 - t) + u * t * t,
      y * (1 - t) ** 2 + 2 * my * t * (1 - t) + v * t * t,
    ];
    const points = [];
    for (let i = 0; i <= d; i += 4) {
      const pt = at(i / d);
      if (pt[0] >= 0 && pt[0] <= w && pt[1] >= 0 && pt[1] <= h) points.push(pt);
    }
    if (!points.length) return;
    const stroke = { line, points, at };
    strokes.push(stroke);
    c.save();
    const lit = matches(line),
      strong = lit && (highlighted || locked || line.fresh || (scene.compare && !scene.lines.some((r) => r.fresh)));
    c.globalAlpha = lit ? (strong ? 1 : scene.lines.some((r) => r.fresh) ? 0.57 : 0.86) : 0.21;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(mx, my, u, v);
    c.strokeStyle = "#03111ed9";
    c.lineWidth = strong ? 6 : 5;
    c.stroke();
    c.lineWidth = strong ? 3 : 2.35;
    const cycle = line.past ? 7 : line.travel ? 9 : 12;
    // Shared paths carry the inks of all participants, in repeating segments.
    const inks = line.ink.slice(0, 6);
    inks.forEach((ink, i) => {
      const segment = line.past ? 0.7 : line.travel ? 9 : 6;
      c.setLineDash(inks.length === 1 && line.travel ? [] : [segment, inks.length * cycle - segment]);
      c.lineDashOffset = -i * cycle;
      c.strokeStyle = ink;
      if (strong) {
        c.shadowColor = ink;
        c.shadowBlur = 5;
      }
      c.stroke();
    });
    c.setLineDash([]);
    c.shadowBlur = 0;
    if (line.travel && d > 30) {
      for (const t of [0.57, 0.48, 0.66, 0.39, 0.74, 0.31]) {
        const [a, b] = at(t),
          [e, f] = at(t + 0.015);
        const box = [a - 9, b - 9, a + 9, b + 9];
        if (!free(box) || marks.some((m) => Math.hypot(m.x - a, m.y - b) < (m.active ? 19 : 12))) continue;
        stroke.arrow = [a, b];
        blocks.push(box);
        c.translate(a, b);
        c.rotate(Math.atan2(f - b, e - a));
        const chevron = [
          [-4.5, -5],
          [2.5, 0],
          [-4.5, 5],
        ];
        path(chevron, "#071826", 5);
        path(chevron, line.color, 2.7);
        break;
      }
    }
    c.restore();
  }
  // Reserve the pin, scene label and direction first. Anchor names to an actual
  // point of the visible curve. A route without space still has its index row.
  function badge(stroke, marks) {
    const { line, at, points } = stroke,
      small = w < 600;
    const text = line.caption;
    c.save();
    c.font = "bold " + (small ? 12 : 13) + "px Atkinson, sans-serif";
    const swatch = Math.min(3, line.ink.length) * 5 + 4;
    const a = (c.measureText(text).width + swatch + 19) / 2,
      b = small ? 11 : 13;
    let best = null;
    const candidates = [0.5, 0.36, 0.67, 0.24, 0.78, 0.15, 0.87].map(at);
    if (stroke.arrow) candidates.push(stroke.arrow);
    if (cam.k > 1.1) candidates.push(...[0.25, 0.5, 0.75].map((t) => points[Math.floor(t * points.length)]));
    for (const [x, y] of candidates) {
      if (
        x < 5 ||
        x > w - 5 ||
        y < 5 ||
        y > h - 5 ||
        marks.some((m) => Math.hypot(m.x - x, m.y - y) < (m.active ? 17 : 10))
      )
        continue;
      const arrow = stroke.arrow && x === stroke.arrow[0] && y === stroke.arrow[1];
      if (!arrow && stroke.arrow && Math.hypot(stroke.arrow[0] - x, stroke.arrow[1] - y) < 9) continue;
      const crowded = strokes.some((s) => s !== stroke && s.points.some(([px, py]) => Math.hypot(px - x, py - y) < 9));
      for (const dist of [10, 25, 43, 64, 87, 115, 142]) {
        if (best && dist > best.score + 10) break;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, -1],
          [0, 1],
          [1, -1],
          [-1, -1],
          [1, 1],
          [-1, 1],
          [-0.55, 1],
          [-0.55, -1],
          [0.55, -1],
          [0.55, 1],
        ]) {
          const X = clamp(x + dx * (a + dist), a + 9, w - a - 9),
            Y = y + dy * (b + dist);
          const box = [X - a - 3, Y - b - 3, X + a + 3, Y + b + 3];
          if (!free(box)) continue;
          const ex = clamp(x, X - a + 3, X + a - 3),
            ey = clamp(y, Y - b + 3, Y + b - 3);
          const len = Math.hypot(ex - x, ey - y);
          if (len < 8 || len > 152) continue;
          let score = len + Math.hypot(x - at(0.5)[0], y - at(0.5)[1]) * 0.25;
          // Try to point into a distinct stretch of ink, away from crossings.
          if (crowded) score += 65;
          if (best && score >= best.score) continue;
          const guides = [];
          for (let t = arrow ? 15 : 4; t < len - 3; t += 4) {
            const mx = x + ((ex - x) * t) / len,
              my = y + ((ey - y) * t) / len;
            guides.push([mx - 1.6, my - 1.6, mx + 1.6, my + 1.6]);
          }
          if (!guides.every(free)) continue;
          for (const s of strokes)
            for (const [px, py] of s.points) if (Math.abs(px - X) < a + 4 && Math.abs(py - Y) < b + 4) score += 8;
          if (!best || score < best.score) best = { x, y, X, Y, ex, ey, box, guides, score, arrow };
        }
      }
    }
    if (best) {
      const { x, y, X, Y, ex, ey, box, guides, arrow } = best;
      blocks.push(box, ...guides, [x - 3, y - 3, x + 3, y + 3]);
      badges.push({ line, box, target: [x, y] });
      c.globalAlpha = !matches(line)
        ? 0.42
        : !highlighted && !locked && !line.fresh && scene.lines.some((r) => r.fresh)
          ? 0.8
          : 1;
      const f = arrow ? 7 / Math.hypot(ex - x, ey - y) : 0;
      const guide = [
        [x + (ex - x) * f, y + (ey - y) * f],
        [ex, ey],
      ];
      path(guide, "#041525", 3.3);
      path(guide, line.color, 1.2);
      if (!arrow) {
        circle(x, y, 3.6, "#071827", true);
        circle(x, y, 2.1, line.color, true);
      }
      c.beginPath();
      c.roundRect(X - a, Y - b, 2 * a, 2 * b, 7);
      c.fillStyle = "#071624fa";
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = line.color;
      c.stroke();
      line.ink.slice(0, 3).forEach((ink, i) => circle(X - a + 9 + 5 * i, Y, 3, ink, true));
      c.fillStyle = line.ids.length > 1 ? "#eff6fe" : line.color;
      c.textAlign = "left";
      c.textBaseline = "middle";
      c.fillText(text, X - a + swatch + 8, Y + 0.7);
    }
    c.restore();
  }
  function pin(p) {
    const { x, y, active, on, rough, colors } = p;
    c.save();
    if (rough) {
      c.setLineDash([2, 3]);
      circle(x, y, active ? 21 : 13, "#fff1c3cf", false, 1.35);
      c.setLineDash([]);
    }
    if (active) {
      glow(x, y, 39, "#fac053f2");
      circle(x, y, 15, "#ffe5a2", false, 1.2);
      for (let i = 0; i < 4; i++) {
        const a = (i * tau) / 4;
        path(
          [
            [x + 16 * Math.cos(a), y + 16 * Math.sin(a)],
            [x + 21 * Math.cos(a), y + 21 * Math.sin(a)],
          ],
          "#ffe6b0",
          1.35
        );
      }
    }
    const radius = active ? 9 : on ? (w < 600 ? 4.5 : 6) : 2.8;
    if (on) glow(x, y, radius * 2.7, active ? "#ffdf96" : "#80f7ff99");
    circle(x, y, radius + 1.5, "#061928", true);
    circle(x, y, radius, active ? "#ffe5ad" : on ? "#a1fff1" : "#eed7a4", false, on ? 1.55 : 1);
    circle(x, y, radius * 0.54, active ? "#fff1b6" : on ? "#8aede5" : "#fee4ac", true);
    if (colors?.length)
      colors.forEach((col, i) => {
        c.beginPath();
        c.arc(x, y, radius + 3, (tau * i) / colors.length + 0.04, (tau * (i + 1)) / colors.length - 0.04);
        c.strokeStyle = col;
        c.lineWidth = 2.2;
        c.stroke();
      });
    c.restore();
    blocks.push([x - radius - 5, y - radius - 5, x + radius + 5, y + radius + 5]);
    hits.push({ p, box: [x - 13, y - 13, x + 13, y + 13] });
  }
  function label(p, compact = false) {
    const { x, y, on, active } = p,
      small = w < 600;
    const region = p.region && !on;
    const size = active
      ? compact
        ? 14
        : small
          ? 16
          : 20
      : on
        ? small
          ? 13
          : 16
        : region
          ? small
            ? 10
            : 13
          : small
            ? 12
            : 14;
    const text = region ? p.name.toUpperCase() : p.name;
    c.font = region ? "bold " + size + "px Atkinson, sans-serif" : size + "px Fell, Georgia, serif";
    c.letterSpacing = region ? "1.25px" : "0px";
    const subtitle =
      active && p.chapter
        ? p.chapter
            .split(" & ")
            .map((s) => s.split(" ")[0])
            .join(" & ") +
          " · " +
          scene.stamp
        : "";
    const titleWidth = c.measureText(text).width;
    c.save();
    c.font = "bold " + (small ? 11 : 12) + "px Atkinson, sans-serif";
    const subWidth = c.measureText(subtitle).width;
    c.restore();
    const a = Math.max(titleWidth, subWidth) / 2 + (on ? 8 : 4),
      b = size * 0.5 + (on ? 5 : 3) + (subtitle ? 8 : 0);
    const gap = active ? (compact ? 18 : 23) : on ? 14 : 10;
    const options = region
      ? [[0, 0]]
      : [
          [0, -1],
          [0, 1],
          [1, 0],
          [-1, 0],
          [1, -1],
          [-1, -1],
          [1, 1],
          [-1, 1],
        ];
    const positions = options.map(([i, j]) => [i, j, 0]);
    if (active) for (const j of [-1, 1]) for (const i of [-0.5, 0.5, -0.8, 0.8]) options.push([i, j]);
    if (on) for (const extra of [10, 21, 34, 52, 75]) for (const [i, j] of options) positions.push([i, j, extra]);
    // Keep as much of the journey visible as possible, especially its direction.
    const penalty = ([i, j, d]) => {
      const xx = x + i * (a + gap + d * 0.38),
        yy = y + j * (b + gap + d);
      let cost = d / 6;
      for (const s of strokes)
        for (const [sx, sy] of s.points) if (Math.abs(sx - xx) < a + 3 && Math.abs(sy - yy) < b + 3) cost += 1.5;
      return cost;
    };
    if (on) {
      for (const row of positions) row.push(penalty(row));
      positions.sort((l, r) => l[3] - r[3]);
    }
    // In a tight cluster the only clear spot can be partway between the
    // usual eight bearings. Try an off-axis leader before losing the scene.
    if (active)
      for (const distance of [0, 16, 32, 56, 82, 110])
        for (const side of [-1, 1])
          for (const rise of [-0.25, 0.25, -0.55, 0.55, -0.85, 0.85]) positions.push([side, rise, distance]);
    for (const [i, j, extra] of positions) {
      let X = x + i * (a + gap + extra * 0.38),
        Y = y + j * (b + gap + extra);
      if (!i || active) X = clamp(X, a + 8, w - a - 8);
      const box = [X - a - 2, Y - b - 2, X + a + 2, Y + b + 2];
      if (active && Math.hypot(Math.max(0, Math.abs(x - X) - a), Math.max(0, Math.abs(y - Y) - b)) < 17) continue;
      if (!free(box) || (!on && penalty([i, j, extra]) > 1.5)) continue;
      if (on && (extra || (i && j) || Math.abs(x - X) > a + gap)) {
        // Keep leaders out of nearby dots, ink, instruments and previous leaders.
        const e = clamp(x, X - a + 4, X + a - 4),
          f = clamp(y, Y - b + 3, Y + b - 3);
        const len = Math.hypot(e - x, f - y),
          vx = (e - x) / len,
          vy = (f - y) / len;
        const start = active ? 18 : 11;
        const guide = [];
        for (let d = start + 3; d < len - 2; d += 3) {
          const ax = x + d * vx,
            ay = y + d * vy;
          guide.push([ax - 1.5, ay - 1.5, ax + 1.5, ay + 1.5]);
        }
        if (!guide.every(free)) continue;
        blocks.push(...guide);
        path(
          [
            [x + start * vx, y + start * vy],
            [e, f],
          ],
          "#001724c9",
          2.6
        );
        path(
          [
            [x + start * vx, y + start * vy],
            [e, f],
          ],
          active ? "#ffe097" : "#a4f5ec",
          1.1
        );
      }
      if (on) {
        c.beginPath();
        c.roundRect(X - a, Y - b, 2 * a, 2 * b, 5);
        c.fillStyle = active ? "#ffe1a5" : "#061627e8";
        c.fill();
        c.lineWidth = 0.9;
        c.strokeStyle = active ? "#fff0c9" : "#71babb99";
        c.stroke();
      }
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      if (!on) {
        c.strokeStyle = "#07192add";
        c.lineWidth = 3.2;
        c.strokeText(text, X, Y + 1);
      }
      c.fillStyle = active ? "#172332" : on ? "#f5fffa" : region ? "#ffe7bc" : "#fff3d8";
      c.fillText(text, X, Y + 1 - (subtitle ? 7 : 0));
      if (subtitle) {
        c.font = "bold " + (small ? 11 : 12) + "px Atkinson, sans-serif";
        c.fillStyle = "#35404a";
        c.fillText(subtitle, X, Y + size * 0.5 + 2);
      }
      blocks.push(box);
      hits.push({ p, box, label: true });
      c.letterSpacing = "0px";
      return true;
    }
    c.letterSpacing = "0px";
    if (active && !compact) return label(p, true);
    return false;
  }
  function locator() {
    const inset = $("locator");
    if (cam.k < 1.45 || h < 380 || w < 345) {
      inset.hidden = true;
      return;
    }
    inset.hidden = false;
    const view = inset.firstElementChild;
    const plane = scale * cam.k;
    const left = clamp((cam.x + 50 - w / 2 / plane) / 1100),
      top = clamp((cam.y - 75 - h / 2 / plane) / 600);
    const right = clamp((cam.x + 50 + w / 2 / plane) / 1100),
      bottom = clamp((cam.y - 75 + h / 2 / plane) / 600);
    view.style.cssText =
      "left:" +
      left * 100 +
      "%;top:" +
      top * 100 +
      "%;width:" +
      (right - left) * 100 +
      "%;height:" +
      (bottom - top) * 100 +
      "%";
  }
  function draw() {
    scheduled = 0;
    if (!scene || !w || !h) return;
    const [x, y] = screen([-50, 75]);
    plate.style.transform = "translate(" + x + "px," + y + "px) scale(" + scale * cam.k + ")";
    plate.style.width = "1100px";
    plate.style.height = "600px";
    // The lit land (atlas-lit.js), when it's running, draws in step with this frame.
    window.atlasLit?.view?.();
    c.clearRect(0, 0, w, h);
    c.lineCap = "round";
    c.lineJoin = "round";
    hits = [];
    blocks = [];
    strokes = [];
    locator();
    trim();
    stipple();
    bearings();
    badges = [];
    const marks = scene.marks
      .map((p) => {
        const [x, y] = screen(p.xy);
        return { ...p, x, y };
      })
      .filter((p) => p.x > 0 && p.x < w && p.y > 0 && p.y < h);
    scene.lines
      .slice()
      .reverse()
      .forEach((l) =>
        thread(
          l,
          l.offset,
          marks.filter((m) => m.on)
        )
      );
    // Suppress colliding dots before labels. A merged town stays in the index.
    const visible = [];
    for (const p of marks.filter((p) => p.on)) {
      if (visible.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < (q.active ? 26 : 16))) continue;
      visible.push(p);
    }
    const cramped = w < 385;
    if (cramped) {
      // On a small screen use the scene callout before spending room on
      // historical stops. Those stops remain available at the next zoom.
      for (const p of visible.filter((p) => p.active)) pin(p);
      if (scene.labels) for (const p of visible.filter((p) => p.active)) label(p);
      for (let i = visible.length - 1; i >= 0; i--) {
        const p = visible[i];
        if (p.active) continue;
        if (free([p.x - 6, p.y - 6, p.x + 6, p.y + 6])) pin(p);
        else visible.splice(i, 1);
      }
    } else for (const p of visible) pin(p);
    const beacon = $("beacon"),
      active = visible.find((p) => p.active);
    beacon.hidden = !active;
    if (active) beacon.style.transform = "translate(" + active.x + "px," + active.y + "px)";
    if (!cramped && scene.labels) visible.filter((p) => p.active).forEach((p) => label(p));
    const destinations = new Set(scene.lines.flatMap((l) => l.places));
    // At world scale on a phone there may only be room for two names.
    // Lead with the selected line, then fresh evidence and the layer the reader
    // explicitly turned on. Prefer connections to the scene over distant ones.
    const priority = ({ line }) =>
      (line.key === locked ? 100 : 0) +
      (line.fresh ? 40 : 0) +
      (line.past ? 20 : 0) +
      (line.places.includes(active?.id) ? 10 : 0) +
      (line.travel ? 5 : 0) +
      (line.past && line.ids.length === 1 ? 2 : 0);
    const top = [...strokes]
      .reverse()
      .sort((a, b) => priority(b) - priority(a) || a.line.legs[0].to.h - b.line.legs[0].to.h);
    const cap = w < 600 && cam.k < 1.3 ? (w < 370 || h < 440 ? 2 : 3) : Infinity;
    // Routes need a named landmark to read as journeys. After the chosen and
    // this chapter's routes, name the route end with the most chapters of stops
    // (marks arrive by rank), then badge the rest. Only phones at world scale
    // need this; wider charts name every end anyway.
    const named = new Set(),
      ends = visible.filter((p) => p.on);
    const urgent = (t) => t.line.fresh || t.line.key === locked;
    for (const t of top) if (urgent(t) && badges.length < cap) badge(t, ends);
    const hub = scene.labels && cap < Infinity && visible.find((p) => !p.active && destinations.has(p.id));
    if (hub) {
      named.add(hub.id);
      label(hub);
    }
    for (const t of top) if (!urgent(t) && badges.length < cap) badge(t, ends);
    // Contextual names yield to scene labels and to route hit areas.
    for (const p of marks.filter((p) => !p.on)) {
      if (!p.region) {
        if (!free([p.x - 7, p.y - 7, p.x + 7, p.y + 7])) continue;
        pin(p);
      }
      visible.push(p);
    }
    if (scene.labels)
      visible
        .filter((p) => !p.active && !named.has(p.id))
        .sort((a, b) => Number(destinations.has(b.id)) - Number(destinations.has(a.id)))
        .forEach((p) => label(p));
    $("out").disabled = cam.k <= 1.001;
    $("in").disabled = cam.k >= 9.99;
  }
  function redraw() {
    if (!scheduled) scheduled = requestAnimationFrame(draw);
  }
  function resize() {
    w = host.clientWidth;
    h = host.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    scale = Math.max(0.1, Math.min((w - (w < 740 ? 8 : 44)) / 965, (h - (h < 410 ? 80 : 136)) / 500));
    redraw();
  }
  function limit(o) {
    o.k = clamp(o.k, 1, 10);
    for (const [axis, mid, half, len] of [
      ["x", 497, 495, w],
      ["y", 371, 267, h],
    ]) {
      const slack = Math.max(0, half - (len * 0.32) / (scale * o.k));
      o[axis] = clamp(o[axis], mid - slack, mid + slack);
    }
    return o;
  }
  function move(goal, smooth = true) {
    tip.hidden = true;
    focus = null;
    cancelAnimationFrame(tween);
    locked = null;
    limit(goal);
    if (!smooth || P.reducedMotion) {
      cam = goal;
      redraw();
      return;
    }
    const from = cam,
      start = performance.now();
    if (Math.hypot(goal.x - from.x, goal.y - from.y) < 0.01 && Math.abs(goal.k - from.k) < 0.001) return redraw();
    const frame = (now) => {
      const t = clamp((now - start) / 550, 0, 1),
        a = t * t * (3 - 2 * t);
      cam = {};
      for (const k of ["x", "y", "k"]) cam[k] = from[k] + (goal[k] - from[k]) * a;
      redraw();
      if (t < 1) tween = requestAnimationFrame(frame);
    };
    tween = requestAnimationFrame(frame);
  }
  $("locator").onclick = () => fit();
  const fit = () => move({ x: 497, y: 371, k: 1 });
  function find(xy) {
    if (xy) move({ x: xy[0], y: xy[1], k: clamp(2.45 / scale, 2.1, 5) });
  }
  function zoom(k, x = w / 2, y = h / 2, smooth = true) {
    const d = (1 / cam.k - 1 / clamp(k, 1, 10)) / scale;
    if (k <= 1) return move({ x: 497, y: 371, k: 1 }, smooth);
    move({ x: cam.x + (x - w / 2) * d, y: cam.y + (y - h / 2) * d, k }, smooth);
  }
  function point(e) {
    const b = host.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  }
  function pick([x, y], touch = false) {
    const inside = ({ box: [l, t, r, b] }) => x >= l && x <= r && y >= t && y <= b;
    const label = hits.find((hit) => hit.label && inside(hit));
    if (label) return label.p;
    const tag = badges.find(inside);
    const arrow = strokes.find((s) => s.arrow && Math.hypot(s.arrow[0] - x, s.arrow[1] - y) < 9);
    const joint = badges.find((b) => Math.hypot(x - b.target[0], y - b.target[1]) < 6);
    const direct = tag?.line || arrow?.line || joint?.line;
    if (direct) return routeHit([direct]);
    const near = hits
      .filter((t) => !t.label)
      .map(({ p }) => [p, Math.hypot(p.x - x, p.y - y)])
      .sort((a, b) => a[1] - b[1])[0];
    if (near && near[1] < (near[0].on ? (touch ? 13 : 10) : 6)) return near[0];
    const paths = strokes.filter((s) => s.points.some(([a, b]) => Math.hypot(x - a, y - b) < (touch ? 15 : 8)));
    if (paths.length) return routeHit(paths.map((s) => s.line));
    if (near && near[1] < (touch ? 21 : 15)) return near[0];
    return null;
  }
  function routeHit(lines) {
    return {
      lines,
      name: lines.length === 1 ? lines[0].owner : lines.length + " connections",
      hint: lines.length === 1 ? lines[0].hint + " · " + lines[0].title : lines.map((l) => l.owner).join(" / "),
    };
  }
  function emphasize(key) {
    if (highlighted === key) return;
    highlighted = key;
    redraw();
  }
  function frame(line) {
    const [a, b] = line.a,
      [x, y] = line.b;
    const k = clamp(
      Math.min(
        (w - 112) / (Math.max(40, Math.abs(x - a)) * scale),
        (h - 230) / (Math.max(40, Math.abs(y - b)) * scale)
      ),
      1.15,
      6
    );
    move({ x: (a + x) / 2, y: (b + y) / 2, k });
    locked = line.key;
    redraw();
  }
  function pair() {
    const [[x, y], [u, v] = [x, y]] = [...pointers.values()];
    return [(x + u) / 2, (y + v) / 2, Math.hypot(x - u, y - v)];
  }
  host.onpointerdown = (e) => {
    if (e.button !== 0) return;
    host.setPointerCapture(e.pointerId);
    pending = null;
    pointers.set(e.pointerId, point(e));
    drag = { start: pair(), cam, shifted: pointers.size > 1 };
    tip.hidden = true;
    cancelAnimationFrame(tween);
    host.classList.add("drag");
  };
  host.onpointermove = (e) => {
    const pt = point(e);
    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, pt);
      const [x, y, d] = pair(),
        [u, v, D] = drag.start,
        o = drag.cam;
      if (Math.hypot(x - u, y - v) > 4) drag.shifted = true;
      if (!drag.shifted) return;
      const k = clamp(o.k * (D ? d / D : 1), 1, 10);
      move(
        {
          k,
          x: o.x + ((u - w / 2) / o.k - (x - w / 2) / k) / scale,
          y: o.y + ((v - h / 2) / o.k - (y - h / 2) / k) / scale,
        },
        false
      );
      return;
    }
    if (e.pointerType === "touch") return;
    focus = pick(pt);
    emphasize(focus?.lines?.length === 1 ? focus.lines[0].key : null);
    host.style.cursor = focus ? "pointer" : "";
    tip.hidden = !focus;
    if (focus) {
      tip.innerHTML = P.esc(focus.name) + "<small>" + P.esc(focus.hint) + "</small>";
      tip.style.left = clamp(pt[0] + 15, 6, w - tip.offsetWidth - 5) + "px";
      tip.style.top = clamp(pt[1] + 17, 6, h - tip.offsetHeight - 6) + "px";
    }
  };
  host.onpointerleave = () => {
    emphasize(null);
    tip.hidden = true;
  };
  // Open on the completed click. Opening on pointerup lets a touchscreen's
  // subsequent click hit the new dialog or its backdrop a second time.
  let pending = null;
  host.onclick = () => {
    const p = pending;
    pending = null;
    if (p?.lines) cross(p.lines);
    else if (p) visit(p.id);
  };
  host.onlostpointercapture =
    host.onpointercancel =
    host.onpointerup =
      (e) => {
        if (!pointers.delete(e.pointerId)) return;
        const p = e.type === "pointerup" && !drag.shifted && pick(point(e), e.pointerType !== "mouse");
        if (pointers.size) {
          drag = { cam, start: pair(), shifted: true };
          return;
        }
        host.classList.remove("drag");
        drag = null;
        pending = p;
      };
  host.ondblclick = (e) => {
    if (!pick(point(e))) zoom(cam.k * 1.7, ...point(e));
  };
  host.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoom(cam.k * Math.exp(-clamp(Math.abs(e.deltaY) * 0.002, 0, 0.37) * Math.sign(e.deltaY)), ...point(e), false);
    },
    { passive: false }
  );
  host.onkeydown = (e) => {
    const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft"),
      dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
    if (dx || dy) move({ x: cam.x + (dx * 55) / scale / cam.k, y: cam.y + (dy * 55) / scale / cam.k, k: cam.k }, false);
    else if (e.key === "Home") fit();
    else if (["+", "=", "-"].includes(e.key)) zoom(cam.k * (e.key === "-" ? 0.68 : 1.5));
    else return;
    e.preventDefault();
  };
  $("in").onclick = () => zoom(cam.k * 1.55);
  $("out").onclick = () => zoom(cam.k / 1.55);
  $("fit").onclick = fit;
  new ResizeObserver(resize).observe(host);
  resize();
  // What the lit land (atlas-lit.js) reads: this view, this scene, and whether a draw is due.
  const lit = (window.atlasLit ||= {});
  lit.chart = {
    view: () => ({ x: cam.x, y: cam.y, k: cam.k, scale, w, h }),
    scene: () => scene,
    pending: () => !!scheduled,
  };
  lit.onchart?.();
  return {
    fit,
    find,
    frame,
    emphasize,
    set(data) {
      pending = highlighted = locked = null;
      scene = data;
      window.atlasLit?.scene?.();
      tip.hidden = true;
      tip.textContent = "";
      redraw();
    },
    debug: () => ({
      width: w,
      height: h,
      cam,
      hits,
      blocks,
      scene,
      badges,
      hit: (x, y, touch) => pick([x, y], touch),
      arrows: strokes.filter((s) => s.arrow).map((s) => ({ key: s.line.key, xy: s.arrow })),
      locked,
    }),
  };
};
