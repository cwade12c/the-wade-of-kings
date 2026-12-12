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
    for (const key of ["tools", "zoom", "key", "locate", "locator"]) {
      const b = $(key).getBoundingClientRect();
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
      Y = narrow ? h - 107 : h - R - 91;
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
  function thread(line, offset) {
    let [x, y] = screen(line.a),
      [u, v] = screen(line.b);
    const d = Math.hypot(u - x, v - y);
    if (d < 7) return;
    const lift = Math.min(92, d * 0.25) + offset,
      mx = (x + u) / 2 + ((v - y) * lift) / d,
      my = (v + y) / 2 - ((u - x) * lift) / d;
    const X = (t) => x * (1 - t) ** 2 + 2 * mx * (1 - t) * t + u * t * t;
    const Y = (t) => y * (1 - t) ** 2 + 2 * my * (1 - t) * t + v * t * t;
    const points = [];
    for (let i = 0; i <= d; i += 5) {
      const x = X(i / d),
        y = Y(i / d);
      if (x >= 0 && x <= w && y >= 0 && y <= h) points.push([x, y]);
    }
    strokes.push({ line, points });
    c.save();
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(mx, my, u, v);
    c.strokeStyle = "#0613209c";
    c.lineWidth = 4.5;
    c.stroke();
    c.strokeStyle = line.color;
    c.lineWidth = 2;
    c.shadowColor = line.color;
    c.shadowBlur = 5;
    c.setLineDash(line.past ? [2, 5] : [6, 4]);
    c.stroke();
    c.setLineDash([]);
    if (d > 48) {
      c.translate(X(0.57), Y(0.57));
      c.rotate(Math.atan2(Y(0.59) - Y(0.55), X(0.59) - X(0.55)));
      path(
        [
          [-4, -4],
          [2, 0],
          [-4, 4],
        ],
        "#142533",
        4
      );
      path(
        [
          [-4, -4],
          [2, 0],
          [-4, 4],
        ],
        line.color,
        2
      );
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
  function label(p) {
    const { x, y, on, active } = p,
      small = w < 600;
    const region = p.region && !on;
    const size = active ? (small ? 16 : 20) : on ? (small ? 13 : 16) : region ? (small ? 10 : 13) : small ? 12 : 14;
    const text = region ? p.name.toUpperCase() : p.name;
    c.font = region ? "bold " + size + "px Atkinson, sans-serif" : size + "px Fell, Georgia, serif";
    c.letterSpacing = region ? "1.25px" : "0px";
    const a = c.measureText(text).width / 2 + (on ? 7 : 4),
      b = size * 0.5 + (on ? 5 : 3);
    const gap = active ? 23 : on ? 14 : 10;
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
    if (on) for (const extra of [18, 34, 52, 75]) for (const [i, j] of options) positions.push([i, j, extra]);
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
    for (const [i, j, extra] of positions) {
      let X = x + i * (a + gap + extra * 0.38),
        Y = y + j * (b + gap + extra);
      if (!i) X = clamp(X, a + 8, w - a - 8);
      const box = [X - a - 2, Y - b - 2, X + a + 2, Y + b + 2];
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
      c.fillText(text, X, Y + 1);
      blocks.push(box);
      hits.push({ p, box, label: true });
      break;
    }
    c.letterSpacing = "0px";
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
    scene.lines.forEach((l) => thread(l, l.offset));
    const marks = scene.marks
      .map((p) => {
        const [x, y] = screen(p.xy);
        return { ...p, x, y };
      })
      .filter((p) => p.x > 0 && p.x < w && p.y > 0 && p.y < h);
    // Suppress colliding dots before labels. A merged town stays in the index.
    const visible = [];
    for (const p of marks) {
      if (!p.on && p.region) {
        visible.push(p);
        continue;
      }
      if (visible.some((q) => (!q.region || q.on) && Math.hypot(p.x - q.x, p.y - q.y) < (q.active ? 26 : 16))) continue;
      visible.push(p);
      pin(p);
    }
    const beacon = $("beacon"),
      active = visible.find((p) => p.active);
    beacon.hidden = !active;
    if (active) beacon.style.transform = "translate(" + active.x + "px," + active.y + "px)";
    if (scene.labels) visible.forEach(label);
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
    limit(goal);
    if (!smooth || P.reducedMotion) {
      cam = goal;
      redraw();
      return;
    }
    const from = cam,
      start = performance.now();
    if (Math.hypot(goal.x - from.x, goal.y - from.y) < 0.01 && Math.abs(goal.k - from.k) < 0.001) return;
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
  function pick([x, y]) {
    const label = hits.find(({ label, box: [l, t, r, b] }) => label && x >= l && x <= r && y >= t && y <= b);
    if (label) return label.p;
    const near = hits
      .filter((hit) => !hit.label)
      .map(({ p }) => [p, Math.hypot(p.x - x, p.y - y)])
      .sort((a, b) => a[1] - b[1]);
    if (near.length && near[0][1] < 14) return near[0][0];
    const threads = strokes.filter((s) => s.points.some(([u, v]) => Math.hypot(x - u, y - v) < 8));
    if (threads.length)
      return { lines: threads.map((t) => t.line), name: threads[0].line.title, hint: "Explore journeys" };
    return null;
  }
  function pair() {
    const [[x, y], [u, v] = [x, y]] = [...pointers.values()];
    return [(x + u) / 2, (y + v) / 2, Math.hypot(x - u, y - v)];
  }
  host.onpointerdown = (e) => {
    if (e.button !== 0) return;
    host.setPointerCapture(e.pointerId);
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
    host.style.cursor = focus ? "pointer" : "";
    tip.hidden = !focus;
    if (focus) {
      tip.innerHTML = P.esc(focus.name) + "<small>" + P.esc(focus.hint) + "</small>";
      tip.style.left = clamp(pt[0] + 15, 6, w - tip.offsetWidth - 5) + "px";
      tip.style.top = clamp(pt[1] + 17, 6, h - tip.offsetHeight - 6) + "px";
    }
  };
  host.onpointerleave = () => {
    tip.hidden = true;
  };
  host.onlostpointercapture =
    host.onpointercancel =
    host.onpointerup =
      (e) => {
        if (!pointers.delete(e.pointerId)) return;
        const p = e.type === "pointerup" && !drag.shifted && pick(point(e));
        if (pointers.size) {
          drag = { cam, start: pair(), shifted: true };
          return;
        }
        host.classList.remove("drag");
        drag = null;
        if (p?.lines) cross(p.lines);
        else if (p) visit(p.id);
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
  return {
    fit,
    find,
    set(data) {
      scene = data;
      tip.hidden = true;
      tip.textContent = "";
      redraw();
    },
    debug: () => ({ width: w, height: h, cam, hits, blocks, scene }),
  };
};
