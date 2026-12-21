/* Reading order is the clock. Each frame starts with a fresh cut of the
   observations. A journey connects sightings, never mentions. */
P.askFirst(function atlas() {
  "use strict";
  const $ = (id) => document.getElementById(id),
    esc = P.esc,
    A = window.ATLAS,
    E = P.entityById,
    U = P.units;
  const lim = Math.min(P.limit(), A.through),
    params = new URLSearchParams(location.search);
  const names = P.entName,
    byName = (a, b) => names(a).localeCompare(names(b));
  const glyphs = {
    help: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 2.8Q12 12 12 14M12 17h.01",
    people:
      "M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M16 4a3 3 0 0 1 0 6m1 3q5 0 5 6",
    layers: "m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6",
    down: "m5 9 7 7 7-7",
    up: "m5 15 7-7 7 7",
    right: "m9 5 7 7-7 7",
    plus: "M5 12h14M12 5v14",
    minus: "M5 12h14",
    close: "M5 5l14 14M19 5 5 19",
    expand: "M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6",
    fit: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20",
    locate: "M12 1v5m0 12v5M1 12h5m12 0h5M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0",
    prev: "M5 5v14M19 5 8 12l11 7z",
    next: "M19 5v14M5 5l11 7-11 7z",
    play: "M7 4l13 8-13 8z",
    pause: "M6 5h3v14H6zm9 0h3v14h-3z",
    pin: "M19 10q0 5-7 12-7-7-7-12a7 7 0 1 1 14 0M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
    list: "M4 6h1m4 0h12M4 12h1m4 0h12M4 18h1m4 0h12",
    check: "m4 12 5 5L20 6",
    trail: "M6 5h10a4 4 0 1 1 0 8H8a3 3 0 1 0 0 6h10m-3-3 3 3-3 3",
  };
  const icon = (k) =>
    '<svg class="g" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="' +
    (["play", "pause"].includes(k) ? "currentColor" : "none") +
    '"><path d="' +
    glyphs[k] +
    '"/></svg>';
  document.querySelectorAll("[data-icon]").forEach((n) => (n.innerHTML = icon(n.dataset.icon)));
  const flourish =
    '<div class="flourish" aria-hidden="true"><svg viewBox="-30 -12 60 24" fill="none" stroke="currentColor"><path d="M-29 0Q-10 0 0-11Q10 0 29 0Q10 0 0 11Q-10 0-29 0ZM-14 0 0-5 14 0 0 5Z"/><circle r="2" fill="currentColor"/></svg></div>';
  const stamp = (n) => '<a href="journal.html#' + P.unitAnchor(U[n].id) + '">' + esc(U[n].short) + "</a>";
  const kind = {
    seen: "On the page",
    memory: "Flashback",
    earlier: "Recalled visit",
    vision: "In a vision",
    message: "By spanreed",
  };
  const panel = $("drawer"),
    results = $("results"),
    apply = $("apply"),
    filters = $("filters");
  const chart = createWorldChart(
    (id) => placeSheet(id),
    (lines) => crossings(lines)
  );
  const layers = {
    labels: true,
    routes: true,
    past: params.get("recalled") === "1",
    background: true,
    single: params.get("scope") === "chapter",
    night: false,
    follow: !P.reducedMotion,
  };
  let h = Math.min(lim, P.unitById[params.get("at")]?.h ?? lim),
    selected = new Set(),
    timer = null,
    speed = 1,
    playing = false;
  let places, stops, people, picks, view, shown, current, scene, trail, review, legs;
  const prior = (s) => s.kind === "earlier" || s.kind === "memory";
  const member = (s) => !picks.length || s.who.some((id) => picks.includes(id));
  const anchor = (id) => places[id]?.anchor || id;
  const pin = (id) => places[anchor(id)]?.xy;
  const name = (id) => places[id]?.name || "Unplaced scene";
  const meet = (s) => s.who.filter((id) => picks.includes(id));
  // Color identifies a traveller, even before a first viewpoint. Never consult
  // later chapters or the order of a selection when assigning it.
  const inks = {
    kaladin: "#5fb0ff",
    shallan: "#b993ff",
    lirin: "#ffa693",
    jasnah: "#72e7ee",
    rock: "#f69ac5",
    szeth: "#83e5b0",
    dalinar: "#a5aaff",
    navani: "#eeb5f6",
    elhokar: "#e6968b",
    bluth: "#bbdc89",
    tvlakv: "#e8acf4",
    sigzil: "#69e7d5", // clear of Adolin, who first shares a stop with him at ch 46
    unmade: "#f9b19f", // clear of the gold pin
  };
  // Everyone else takes a hue from their id alone, spaced evenly to the eye
  // (OKLCH), at one of three lightnesses, and never from the yellow-gold band
  // (OKLCH 50° to 125°) kept for the scene. A ten-colour palette gave Bridge
  // Four identical inks. The seed was chosen once, at ch 44, so that
  // travellers who share a stop differ by at least ΔE 12 and every codex entry
  // stays ΔE 20 or more from gold. Keep the seed: changing it repaints everyone.
  function color(id) {
    if (Object.hasOwn(inks, id)) return inks[id];
    const n = Array.from(id).reduce((n, ch) => (Math.imul(n, 31) + ch.charCodeAt(0)) >>> 0, 19789);
    const L = [0.73, 0.8, 0.87][(n >>> 10) % 3],
      H = (((125 + (n % 285)) % 360) * Math.PI) / 180;
    // Lower the chroma until the colour fits in sRGB.
    for (let C = 0.15; C >= 0; C -= 0.005) {
      const a = C * Math.cos(H),
        b = C * Math.sin(H);
      const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
        m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
        s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
      const rgb = [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
      ];
      if (rgb.every((v) => v >= -0.0001 && v <= 1.0001))
        return (
          "#" +
          rgb
            .map((v) =>
              Math.round(255 * Math.min(1, Math.max(0, v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : 12.92 * v)))
                .toString(16)
                .padStart(2, "0")
            )
            .join("")
        );
    }
    return "#d8ecff";
  }
  const swatch = (id) => '<span class="ink" style="--ink:' + color(id) + '"></span>';
  const unitInk = (u) => (u.pov.length ? color(u.pov[0]) : "#d8ecff");
  const portrait = (id, size = 32) => {
    const options = { h, size, color: color(id) };
    return P.portrait(E[id], options) || P.sigil(E[id], options);
  };
  const short = (n) => U[n].short.replace(/^ch /, "Ch. ");
  const typeName = (r) => (r.past ? "Recalled" : r.travel ? "Travel shown" : "Recorded stops");
  const lineSample = (r) =>
    '<span class="sample ' + (r.past ? "dotted" : r.travel ? "direct" : "") + '" style="color:' + r.color + '"></span>';
  const face = (id) =>
    '<button class="person" data-person="' +
    id +
    '" title="' +
    (picks.length === 1 && picks[0] === id ? "Stop following " : "Follow ") +
    esc(names(id)) +
    '">' +
    portrait(id) +
    esc(names(id)) +
    "</button>";
  const ordered = (arr) => [...new Set(arr)].sort(byName);
  const plural = (n, a) => n + " " + a + (n === 1 ? "" : "s");
  function read() {
    places = Object.fromEntries(
      Object.entries(A.places)
        .filter(([, p]) => p.h <= h)
        .map(([id, p]) => [id, p.at > h ? { name: p.name, h: p.h } : p])
    );
    stops = A.stops.filter((s) => s.h <= h);
    people = ordered(stops.flatMap((s) => s.who));
    picks = people.filter((id) => selected.has(id));

    trail = stops.filter(member);
    current = trail.filter((s) => s.h === h && s.kind !== "earlier");
    view =
      picks.length && !current.length
        ? (trail.filter((s) => s.h < h && s.kind !== "earlier").at(-1)?.h ?? trail.at(-1)?.h)
        : h;
    shown = trail
      .filter((s) => s.h === view)
      .sort((a, b) => Number(a.kind === "earlier") - Number(b.kind === "earlier"));
  }
  function plot() {
    const entries = new Map(),
      lines = [],
      routes = new Map();
    $("chart").classList.toggle("night", layers.night);
    // "In" limits new endpoints, while keeping the origin of an arriving
    // journey. Filtering the track up front would erase every such arrival.
    const rows = trail.filter((s) => s.kind !== "vision" && (layers.past || s.kind !== "earlier"));
    for (const s of rows) {
      if (layers.single && s.h !== h) continue;
      const id = anchor(s.place);
      if (!pin(id)) continue;
      if (!entries.has(id)) entries.set(id, []);
      entries.get(id).push(s);
    }
    // Keep ordinary scenes and flashbacks on separate tracks. A recollection
    // may relate two places without proving that anyone travelled between them.
    function link(a, b, id, past) {
      if (!a || !b || !pin(a.place) || !pin(b.place) || anchor(a.place) === anchor(b.place)) return;
      if (layers.single && b.h !== h) return;
      const travel = !past && b.travelFrom === a.h && a.kind === "seen";
      const key = [anchor(a.place), anchor(b.place), past, travel].join("/");
      if (!routes.has(key))
        routes.set(key, {
          a: pin(a.place),
          b: pin(b.place),
          past,
          ids: [],
          places: [anchor(a.place), anchor(b.place)],
          travel,
          key,
          title: name(anchor(a.place)) + (travel ? " → " : " · ") + name(anchor(b.place)),
          legs: [],
        });
      routes.get(key).legs.push({ id, from: a, to: b });
      const ids = routes.get(key).ids;
      if (!ids.includes(id)) ids.push(id);
    }
    for (const id of picks.length ? picks : people) {
      const path = rows.filter((s) => s.who.includes(id)),
        ordinary = path.filter((s) => !prior(s)),
        old = path.filter((s) => s.kind === "memory");
      ordinary.forEach((s, i) => link(ordinary[i - 1], s, id, false));
      if (!layers.past) continue;
      old.forEach((s, i) => link(old[i - 1], s, id, true));
      for (const s of path.filter((s) => s.kind === "earlier")) {
        const end = path.find((t) => t.kind !== "earlier" && t.h === s.h);
        link(s, end, id, true);
      }
    }
    for (const r of routes.values()) {
      // One stroke per connection. The badge and swatches disclose shared paths.
      r.ids.sort((a, b) => Number(P.isPov(b, h)) - Number(P.isPov(a, h)) || byName(a, b));
      const leader = r.ids[0],
        dates = [...new Set(r.legs.map((l) => l.to.h))].sort((a, b) => a - b);
      const last = dates.at(-1);
      const stamp = dates.length === 1 ? short(last) : short(dates[0]) + "–" + U[last].short.replace(/^ch /, "");
      const shared = r.ids.length > 1;
      const label = names(leader).split(" ")[0] + (shared ? " +" + (r.ids.length - 1) : "");
      r.owner = r.ids.map(names).join(", ");
      r.ink = r.ids.map(color);
      r.color = r.ink[0];
      r.fresh = last === h;
      r.caption = label + " · " + stamp;
      r.hint = typeName(r) + " · " + stamp;
      r.offset = [...routes.values()].some((t) => t !== r && t.places.join() === r.places.join())
        ? r.past
          ? -23
          : 23
        : 0;
      lines.push(r);
    }
    lines.sort(
      (a, b) => Number(b.fresh) - Number(a.fresh) || Number(a.past) - Number(b.past) || a.owner.localeCompare(b.owner)
    );
    legs = layers.routes ? lines : [];
    if (layers.single)
      for (const r of legs) {
        const id = r.places[0];
        if (!entries.has(id)) entries.set(id, []);
        const group = entries.get(id);
        for (const { from } of r.legs) if (!group.includes(from)) group.push(from);
      }
    const marks = [];
    for (const [id, p] of Object.entries(places)) {
      if (!p.xy) continue;
      const at = entries.get(id) || [],
        active = at.some((s) => s.h === h && s.kind !== "earlier"),
        on = !!at.length;
      if (!on && (!layers.background || layers.single || (picks.length && !layers.labels))) continue;
      const dots = ordered(at.flatMap(meet));
      const displayed = at.filter((s) => s.h === h),
        distinct = new Set(at.map((s) => s.h));
      const local = displayed.length === 1 ? displayed[0].place : null;
      marks.push({
        id,
        xy: p.xy,
        name: p.name,
        active,
        chapter: active
          ? U[h].pov
              .filter((id) => displayed.some((s) => s.who.includes(id) && s.kind !== "earlier"))
              .map(names)
              .join(" & ")
          : "",
        on,
        region: p.region,
        rough: !!(p.approx || at.some((s) => places[s.place]?.approx)),
        colors: dots.map(color),
        rank: active ? 1000 : on ? 100 + distinct.size : p.region ? 5 : 1,
        hint: on
          ? (local && local !== id ? name(local) + " · " : "") +
            plural(distinct.size, "chapter") +
            " · " +
            plural(new Set(at.flatMap((s) => (picks.length ? meet(s) : s.who))).size, "traveller")
          : "Named in " + U[p.h].short,
      });
    }
    marks.sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name));
    scene = {
      marks,
      lines: legs,
      labels: layers.labels,
      stamp: short(h),
      compare: picks.length > 0,
      single: layers.single,
    };
    chart.set(scene);
  }
  function focusScene() {
    if (!current.length) {
      chart.fit();
      return;
    }
    const stop = current.find((s) => pin(s.place) && s.kind !== "vision");
    if (stop) chart.find(pin(stop.place));
    else chart.fit();
  }
  function stopHtml(s) {
    const p = places[s.place],
      a = anchor(s.place),
      area = a && a !== s.place ? " · " + name(a) : "";
    const qualified = p?.approx ? " · Approximate" : p && !pin(s.place) ? " · Unplaced" : p?.region ? " · Region" : "";
    return (
      '<button class="stop" data-stop="' +
      stops.indexOf(s) +
      '"><span class="eyebrow">' +
      esc(kind[s.kind] + qualified) +
      "</span><strong>" +
      (pin(s.place) ? icon("pin") : "") +
      esc(name(s.place)) +
      '<i class="arrow">' +
      icon("right") +
      "</i></strong>" +
      '<span class="snippet">' +
      esc(s.note) +
      "</span><small>" +
      esc(U[s.h].short + area + " · " + plural(s.who.length, "person").replace("persons", "people")) +
      "</small></button>"
    );
  }
  function folio() {
    const u = U[h],
      filtered = !!picks.length;
    const ids = u.pov,
      ch = "Viewpoint";
    const time = u.when ? (u.flashback ? "Flashback · " : "") + u.when : "";
    const visits = new Set(trail.map((s) => s.h));
    const absent = filtered && !current.length;
    const list = absent ? missingScene() : shown.map(stopHtml).join("");
    const following = filtered
      ? '<div class="following"><span class="eyebrow">Following</span>' +
        travellers(picks.slice(0, 4)) +
        (picks.length > 4 ? "<button data-choose>+" + (picks.length - 4) + " more</button>" : "") +
        "</div>"
      : "";
    const earlier = trail
      .filter((s) => s.h < view && s.kind !== "earlier" && (filtered || s.who.some((id) => ids.includes(id))))
      .at(-1);
    const prev = earlier
      ? '<button class="minilink" data-visit="' +
        stops.indexOf(earlier) +
        '"><b>' +
        icon("prev") +
        " " +
        esc(name(earlier.place)) +
        "</b><small>" +
        esc(U[earlier.h].short) +
        "</small></button>"
      : "";
    const title = "This chapter";
    const from = review
      ? '<button class="minilink" data-return><b>Return to ' +
        esc(U[review.h].short) +
        "</b>" +
        icon("right") +
        "</button>"
      : "";
    return (
      '<div class="head"><button data-index><span class="eyebrow">' +
      esc(u.label) +
      " " +
      icon("down") +
      "</span><h2>" +
      esc(P.unitTitle(u)) +
      "</h2>" +
      (time ? "<small>" + esc(time) + "</small>" : "") +
      '</button><div class="pov" aria-label="' +
      ch +
      '">' +
      '<span class="role">Viewpoint</span>' +
      ids.slice(0, 4).map(face).join("") +
      (ids.length > 4 ? '<button class="person" data-choose>+' + (ids.length - 4) + "</button>" : "") +
      "</div></div>" +
      flourish +
      '<div class="logheader"><span class="eyebrow">' +
      esc(title) +
      "</span>" +
      (filtered ? "<button data-clear>Everyone</button>" : "") +
      "</div>" +
      list +
      following +
      (absent ? "" : prev) +
      '<div class="status">' +
      esc(scopeStatus()) +
      "</div>" +
      (legs.length
        ? '<button class="minilink" data-legs><b>' +
          icon("pin") +
          " Routes on the map</b><span>" +
          legs.length +
          " " +
          icon("right") +
          "</span></button>"
        : "") +
      '<button class="minilink" data-log><b>' +
      icon("trail") +
      " " +
      (filtered ? "Journey log" : "All journeys") +
      "</b><span>" +
      plural(visits.size, "chapter") +
      " " +
      icon("right") +
      "</span></button>" +
      '<button class="minilink" data-choose><b>' +
      icon("people") +
      " " +
      (filtered ? "Compare travellers" : "Choose travellers") +
      "</b>" +
      icon("right") +
      "</button>" +
      from +
      '<div class="sources"><a href="journal.html#' +
      P.unitAnchor(u.id) +
      '">' +
      P.icon("journal") +
      'Journal</a><a href="unfolding.html?at=' +
      u.id +
      '">' +
      P.icon("unfolding") +
      "The Unfolding</a></div>"
    );
  }
  function render(track = false) {
    read();
    plot();
    const u = U[h],
      lead = current[0] || shown[0],
      quick = u.pov[0],
      absent = !!picks.length && !current.length;
    refreshTools(absent);
    $("world").textContent = places.roshar?.name || "World";
    $("people").toggleAttribute("data-on", picks.length > 0);
    $("people").toggleAttribute("data-pair", picks.length === 2);
    $("people").setAttribute(
      "aria-label",
      picks.length ? "Choose travellers. Following " + picks.map(names).join(", ") : "Everyone · Choose travellers"
    );
    $("people").querySelector("span").innerHTML =
      picks.length > 2
        ? picks.length + " travellers"
        : picks.length
          ? picks.map((id) => swatch(id) + "<em>" + esc(names(id)) + "</em>").join("")
          : "Everyone";
    $("pagebody").innerHTML = folio();
    $("page").scrollTop = 0;
    const byline =
      (u.pov.map(names).join(" & ") || "Scene") +
      (absent ? "" : " · " + name(lead?.place) + (current.length > 1 ? " +" + (current.length - 1) : ""));
    const excerpt = absent ? absenceText() : lead?.note;
    const mobileStatus =
      absent || !current.length
        ? ""
        : !layers.routes
          ? "Lines hidden"
          : legs.some((l) => l.fresh)
            ? "New connection"
            : "No new route";
    $("peek").innerHTML =
      (quick ? portrait(quick, 45) : "") +
      '<span class="peekbody"><span class="eyebrow">' +
      esc(u.label + (u.flashback ? " · Flashback" : "")) +
      "</span><strong>" +
      esc(P.unitTitle(u)) +
      "</strong><small>" +
      // Keep each separator with the word before it, so no line starts with one.
      esc(byline + (mobileStatus ? " · " + mobileStatus : "")).replaceAll(" · ", "\u00a0· ") +
      '</small><span class="line">' +
      esc(excerpt) +
      "</span></span><i>" +
      icon("up") +
      "</i>";
    $("announce").textContent = P.unitLabel(u) + ". " + byline + ". " + (absent ? absenceText() : scopeStatus());
    $("locate").disabled = absent || !current.some((s) => pin(s.place) && s.kind !== "vision");
    $("chapters").querySelector("span").textContent = u.kind === "chapter" ? "Ch. " + u.n : u.short;
    $("seek").value = h;
    $("seek").setAttribute("aria-valuetext", P.unitLabel(u));
    $("prev").disabled = !h;
    $("next").disabled = h >= lim;
    $("play").disabled = lim === 0;
    playbackLabel();
    P.carry(u.h);
    document.querySelectorAll('a[href^="unfolding.html"]').forEach((a) => (a.href = "unfolding.html?at=" + u.id));
    if (layers.single) params.set("scope", "chapter");
    else params.delete("scope");
    if (layers.past) params.set("recalled", "1");
    else params.delete("recalled");
    if (h === lim) params.delete("at");
    else params.set("at", u.id);
    if (picks.length) params.set("who", picks.join(","));
    else params.delete("who");
    try {
      history.replaceState(
        null,
        "",
        location.pathname + (params.size ? "?" + params.toString().replace(/%3A/g, ":") : "")
      );
    } catch {}
    drawTime();
    litSync();
    if (track) focusScene();
    if (!panel.open) {
      stack.length = 0;
      results.replaceChildren();
      filters.replaceChildren();
      apply.replaceChildren();
      $("heading").textContent = "";
    }
  }
  // Only the reader's chapter numbers are navigable beyond the playhead.
  // Even colours, chapter titles, flashbacks and part boundaries must wait.
  function drawTime() {
    const el = $("time"),
      w = el.clientWidth,
      b = el.clientHeight,
      r = Math.min(3, devicePixelRatio || 1),
      c = el.getContext("2d");
    el.width = w * r;
    el.height = b * r;
    c.scale(r, r);
    const X = (i) => 9 + ((w - 18) * i) / Math.max(lim, 1),
      y = Math.round(b * 0.52),
      gap = X(1) - X(0);
    c.fillStyle = "#415569";
    c.fillRect(9, y - 1, w - 18, 2);
    c.fillStyle = "#d6b77b";
    c.fillRect(9, y - 1, X(h) - 9, 2);
    c.font = "12px Atkinson";
    c.textAlign = "center";
    let last = -50,
      lastPart = "",
      end = 0;
    const hs = new Set(trail.map((s) => s.h));
    for (let i = 0; i <= lim; i++) {
      const x = X(i),
        u = U[i],
        live = i <= h,
        yes = live && hs.has(i),
        big = i === h;
      const col = live ? (yes ? unitInk(u) : "#8598a5") : "#627487";
      if (live && u.part && u.part !== lastPart) {
        lastPart = u.part;
        const t = u.part.split(":")[0],
          length = c.measureText(t).width;
        if (x > end && x + length < w && !/interlude/i.test(t)) {
          c.fillStyle = "#bdcece";
          c.fillText(t, x + length / 2, 13);
          end = x + length + 12;
        }
      }
      c.save();
      c.translate(x, y);
      if (big) {
        c.shadowColor = "#f7d48f";
        c.shadowBlur = 11;
      }
      if (live && u.flashback) c.rotate(Math.PI / 4);
      c.fillStyle = big ? "#ffe1a2" : col;
      c.strokeStyle = big ? "#f7d899" : "#091722";
      c.lineWidth = big ? 1.3 : 1;
      const radius = big ? 6 : Math.max(1, Math.min(gap * 0.32, yes ? 3.8 : 2.3));
      if (big) {
        c.beginPath();
        c.arc(0, 0, 9, 0, Math.PI * 2);
        c.stroke();
      }
      c.beginPath();
      if (live && u.flashback) c.rect(-radius, -radius, 2 * radius, 2 * radius);
      else c.arc(0, 0, radius, 0, 2 * Math.PI);
      c.fill();
      if (!big && gap > 5) c.stroke();
      c.restore();
      if (
        (u.kind === "chapter" && (u.n % 5 === 0 || u.n === 1 || big) && x - last >= 27 && Math.abs(X(h) - x) > 21) ||
        (big && u.kind === "chapter")
      ) {
        c.fillStyle = big ? "#ffe2a2" : "#afbfce";
        c.fillText(u.n, x, b - 3);
        last = x;
      }
    }
  }
  const seek = $("seek");
  seek.max = lim;
  function hint(i) {
    const el = $("hint"),
      w = $("timeline").clientWidth;
    el.hidden = false;
    el.textContent = i <= h ? P.unitLabel(U[i]) : U[i].label;
    el.style.left = Math.max(0, Math.min(w - el.offsetWidth, (w * i) / Math.max(1, lim) - el.offsetWidth / 2)) + "px";
  }
  seek.onpointermove = (e) => {
    if (!e.buttons)
      hint(
        Math.max(
          0,
          Math.min(
            lim,
            Math.round((lim * (e.clientX - seek.getBoundingClientRect().left - 9)) / (seek.clientWidth - 18))
          )
        )
      );
  };
  seek.onpointerleave = seek.onchange = seek.onblur = () => ($("hint").hidden = true);
  seek.oninput = () => {
    go(+seek.value);
    hint(h);
  };
  new ResizeObserver(drawTime).observe($("timeline"));
  window.addEventListener("resize", () => refreshTools(!!picks.length && !current.length));
  function playbackLabel() {
    const label = playing
      ? "Pause"
      : (h === lim ? "Replay " : "Play ") +
        (layers.single ? "chapters" : picks.length ? "selected journeys" : "all journeys");
    $("play").title = label;
    $("play").setAttribute("aria-label", label);
  }
  function pause() {
    playing = false;
    clearTimeout(timer);
    $("play").innerHTML = icon("play");
    playbackLabel();
    litSync();
  }
  // The lit land (atlas-lit.js) follows the chapter on screen and Play.
  function litSync() {
    const lit = (window.atlasLit ||= {});
    lit.state = { h, playing, follow: layers.follow, night: layers.night, speed };
    lit.sync?.();
  }
  function go(n, fly = false) {
    pause();
    panel.close();
    $("hint").hidden = true;
    $("hint").textContent = "";
    review = null;
    h = Math.min(lim, Math.max(0, n));
    // Keep the requested comparison private while a name is outside this frame.
    render(fly);
  }
  function play(end = lim, mode = "next") {
    if (playing) {
      pause();
      return;
    }
    const units = [
      ...new Set(
        A.stops
          .filter(
            (s) =>
              s.h <= end &&
              (mode === "eyes"
                ? U[s.h].pov.some((id) => selected.has(id))
                : (mode === "next" && layers.single) || !picks.length || s.who.some((id) => selected.has(id)))
          )
          .map((s) => s.h)
      ),
    ];
    if (!units.length) return;
    let i = mode === "next" ? units.findIndex((n) => n > h) : 0;
    if (i < 0) i = 0;
    playing = true;
    review = null;
    $("play").innerHTML = icon("pause");
    $("play").title = "Pause";
    $("play").setAttribute("aria-label", "Pause");
    function next() {
      if (i === units.length) {
        pause();
        return;
      }
      h = units[i++];
      render(layers.follow);
      timer = setTimeout(next, 3300 / speed);
    }
    next();
  }
  $("play").onclick = () => play();
  $("next").onclick = () => go(h + 1, layers.follow);
  $("prev").onclick = () => go(h - 1, layers.follow);
  $("speed").onclick = () => {
    speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1;
    $("speed").textContent = speed + "×";
  };
  $("locate").onclick = () => {
    pause();
    focusScene();
  };
  $("wide").onclick = () => {
    const on = $("atlas").classList.toggle("large");
    $("wide").setAttribute("aria-pressed", String(on));
    $("wide").title = on ? "Show chapter" : "Expand map";
    $("wide").setAttribute("aria-label", $("wide").title);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  document.addEventListener("keydown", (e) => {
    if (panel.open || document.querySelector(".menu-sheet.open") || e.target.matches("button,input,select,a")) return;
    if (e.key === "Escape") {
      pause();
      chart.fit();
    }
    if (e.target !== $("surface") && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      go(h + (e.key === "ArrowLeft" ? -1 : 1), layers.follow);
    }
    if (e.code === "Space") {
      e.preventDefault();
      play();
    }
  });
  // One modal, with its own return stack so a stop can open a local index
  // and return to the same row without changing the chapter.
  const stack = [];
  function sheet(title, body, footer = "", search = null, back = false) {
    pause();
    if (panel.open && back)
      stack.push({
        title: $("heading").textContent,
        scroll: results.scrollTop,
        parts: [filters, results, apply].map((el) => [...el.childNodes]),
        active: document.activeElement,
      });
    else stack.length = 0;
    $("heading").textContent = title;
    filters.replaceChildren();
    results.innerHTML = body;
    apply.innerHTML = footer;
    results.onclick = null;
    if (search) {
      filters.innerHTML =
        '<input type="search" placeholder="' +
        esc(search.label) +
        '" aria-label="' +
        esc(search.label) +
        '" autocomplete="off">';
      const input = filters.firstChild;
      input.oninput = () => search.run(input.value.toLowerCase().trim());
      search.run("");
    }
    if (!panel.open) panel.showModal();
    results.scrollTop = 0;
    if (search && matchMedia("(pointer:fine)").matches) filters.firstChild.focus();
    else $("dismiss").focus({ preventScroll: true });
    if (stack.length) apply.insertAdjacentHTML("afterbegin", "<button data-back>‹ Back</button>");
  }
  function back() {
    const old = stack.pop();
    if (!old) {
      panel.close();
      return;
    }
    $("heading").textContent = old.title;
    [filters, results, apply].forEach((el, i) => el.replaceChildren(...old.parts[i]));
    results.scrollTop = old.scroll;
    old.active?.focus({ preventScroll: true });
  }
  panel.oncancel = (e) => {
    if (stack.length) {
      e.preventDefault();
      back();
    }
  };
  $("dismiss").onclick = () => panel.close();
  panel.onclick = (e) => {
    if (e.target !== panel) return;
    const b = panel.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) panel.close();
  };
  function choose(ids) {
    selected = new Set(ids);
    panel.close();
    pause();
    review = null;
    render();
    chart.fit();
  }
  function peopleSheet() {
    const draft = new Set(picks);
    let query = "",
      pov = false;
    function refresh() {
      const options = people.filter((id) => (!pov || P.isPov(id, h)) && names(id).toLowerCase().includes(query));
      results.innerHTML =
        options
          .map((id) => {
            const n = new Set(stops.filter((s) => s.who.includes(id)).map((s) => s.h)).size;
            return (
              '<button class="row" data-toggle="' +
              id +
              '" aria-pressed="' +
              draft.has(id) +
              '">' +
              portrait(id) +
              "<span>" +
              swatch(id) +
              esc(names(id)) +
              '<small class="sub">' +
              plural(n, "chapter") +
              (P.isPov(id, h) ? " · Viewpoint" : "") +
              "</small></span>" +
              '<span class="end">' +
              (draft.has(id) ? icon("check") : icon("plus")) +
              "</span></button>"
            );
          })
          .join("") || '<p class="summary">No matching travellers at this chapter.</p>';
      $("commit").textContent = draft.size ? "Follow " + draft.size : "Show everyone";
    }
    sheet("Travellers", "", '<button id="reset">Clear choices</button><button class="primary" id="commit"></button>', {
      label: "Find a traveller",
      run: (q) => {
        query = q;
        refresh();
      },
    });
    filters.insertAdjacentHTML(
      "beforeend",
      '<div class="split"><button id="pov" class="switch" aria-pressed="false">Viewpoints only</button><small>Choose one or more</small></div>'
    );
    $("pov").onclick = () => {
      pov = !pov;
      $("pov").setAttribute("aria-pressed", String(pov));
      refresh();
    };
    $("reset").onclick = () => {
      draft.clear();
      refresh();
    };
    $("commit").onclick = () => choose(draft);

    results.onclick = (e) => {
      const el = e.target.closest("[data-toggle]");
      if (!el) return;
      const id = el.dataset.toggle;
      if (draft.has(id)) draft.delete(id);
      else draft.add(id);
      el.setAttribute("aria-pressed", String(draft.has(id)));
      el.querySelector(".end").innerHTML = icon(draft.has(id) ? "check" : "plus");
      $("commit").textContent = draft.size ? "Follow " + draft.size : "Show everyone";
    };
  }
  function chapterSheet() {
    sheet("Chapters", "", '<button data-to="0">Beginning</button><button data-to="' + lim + '">My bookmark</button>', {
      label: "Chapter number or a title so far",
      run: (q) => {
        results.innerHTML =
          U.slice(0, lim + 1)
            .filter((u) => (u.h <= h ? u.full : u.label).toLowerCase().includes(q))
            .map(
              (u) =>
                '<button class="row" aria-current="' +
                (u.h === h) +
                '" data-to="' +
                u.h +
                '"><span>' +
                esc(u.short) +
                '</span><span class="end">' +
                (u.h <= h ? esc(P.unitTitle(u)) : "") +
                "</span>" +
                icon("right") +
                "</button>"
            )
            .join("") || '<p class="summary">No matching chapter.</p>';
      },
    });
    results.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "center" });
  }
  function placesSheet() {
    const ids = Object.keys(places)
      .filter((id) => id !== "roshar")
      .sort((a, b) => name(a).localeCompare(name(b)));
    sheet("Places", "", "<button data-allmap>Fit world</button>", {
      label: "Find a place by name",
      run: (q) => {
        results.innerHTML =
          ids
            .filter((id) => name(id).toLowerCase().includes(q))
            .map((id) => {
              const count = stops.filter((s) => s.place === id || anchor(s.place) === id).length,
                p = places[id];
              return (
                '<button class="row" data-place="' +
                id +
                '"><span>' +
                esc(name(id)) +
                '<small class="sub">First named · ' +
                esc(U[p.h].short) +
                '</small></span><span class="end">' +
                (pin(id)
                  ? p.approx
                    ? "Approximate"
                    : p.anchor
                      ? esc(name(p.anchor))
                      : count
                        ? plural(count, "stop")
                        : p.region
                          ? "Region"
                          : "City"
                  : "Unplaced") +
                "</span>" +
                icon("right") +
                "</button>"
              );
            })
            .join("") || '<p class="summary">No matching place at this chapter.</p>';
      },
    });
  }
  const travellers = (ids) => '<div class="pov">' + ordered(ids).map(face).join("") + "</div>";
  function observation(s) {
    const p = places[s.place],
      a = anchor(s.place);
    sheet(
      name(s.place),
      '<div class="summary">' +
        esc(kind[s.kind]) +
        " · " +
        stamp(s.h) +
        "</div><p>" +
        esc(s.note) +
        "</p>" +
        (p?.approx ? '<p class="summary">' + esc(p.approx) + "</p>" : "") +
        (s.place
          ? '<button class="minilink" data-place="' + a + '">' + esc("Explore " + name(a)) + icon("right") + "</button>"
          : "") +
        '<div class="summary">Select a traveller to follow their journey.</div>' +
        travellers(s.who),
      s.h !== h
        ? '<button class="primary" data-visit="' + stops.indexOf(s) + '">Go to ' + esc(U[s.h].short) + "</button>"
        : pin(s.place)
          ? '<button class="primary" data-find="' + s.place + '">Show on map</button>'
          : "",
      null,
      true
    );
  }
  function placeSheet(id) {
    const p = places[id];
    if (!p) return;
    const visits = stops.filter((s) => s.place === id || anchor(s.place) === id).reverse();
    const groups = Object.keys(places)
      .filter((key) => places[key].anchor === id)
      .sort((a, b) => name(a).localeCompare(name(b)));
    const about = pin(id)
      ? p.approx ||
        (p.anchor
          ? "Shown at " + name(p.anchor) + "."
          : p.region
            ? "The pin represents the region."
            : "Placed from the front map.")
      : "The map has no reliable position for this name yet.";
    const other = groups.length
      ? '<div class="summary">In this area</div>' +
        groups
          .map(
            (k) => '<button class="minilink" data-place="' + k + '">' + esc(name(k)) + " " + icon("right") + "</button>"
          )
          .join("")
      : "";
    sheet(
      name(id),
      '<p class="summary">First named · ' +
        stamp(p.h) +
        (p.at ? " &nbsp; Placed · " + stamp(p.at) : "") +
        "</p><p>" +
        esc(about) +
        "</p>" +
        (visits.length
          ? '<div class="logheader"><span class="eyebrow">' +
            plural(visits.length, "stop") +
            " through " +
            esc(short(h)) +
            "</span></div>" +
            visits.map(stopHtml).join("")
          : '<p class="summary">No journey recorded here so far.</p>') +
        other,
      pin(id) ? '<button class="primary" data-find="' + id + '">Show on map</button>' : "",
      null,
      true
    );
  }
  function logSheet() {
    const title = picks.length === 1 ? names(picks[0]) : picks.length ? "Shared timeline" : "All journeys";
    const label = (s) =>
      picks.length > 1
        ? meet(s).map(names).join(", ")
        : picks.length
          ? ""
          : s.who.slice(0, 3).map(names).join(", ") + (s.who.length > 3 ? " +" + (s.who.length - 3) : "");
    sheet(
      title,
      (picks.some((id) => P.isPov(id, h))
        ? '<button class="minilink" data-eyes><b>' +
          icon("play") +
          " Play viewpoint chapters only</b>" +
          icon("right") +
          "</button>"
        : "") +
        '<div class="summary">In reading order through ' +
        esc(U[h].short) +
        ". Choose a stop to go back to its chapter.</div>" +
        trail
          .map(
            (s) =>
              '<button class="row" data-visit="' +
              stops.indexOf(s) +
              '"><span style="color:' +
              (meet(s).length ? color(meet(s)[0]) : unitInk(U[s.h])) +
              '">' +
              esc(U[s.h].short) +
              "</span><span>" +
              esc(name(s.place)) +
              '<small class="sub">' +
              esc([kind[s.kind], label(s)].filter(Boolean).join(" · ")) +
              '</small></span><span class="end">' +
              icon("right") +
              "</span></button>"
          )
          .join(""),
      '<button data-choose>Travellers</button><button class="primary" data-replay>Replay journey</button>'
    );
  }
  function absenceText() {
    const subject = picks.length === 1 ? names(picks[0]) : "Travellers";
    return subject + " · " + (view < h ? "Last seen " + short(view) : "Recalled only");
  }
  function missingScene() {
    return (
      '<div class="missing"><b>No scene for this selection in ' +
      esc(short(h)) +
      "</b><p>" +
      esc(absenceText()) +
      "</p>" +
      (view < h
        ? '<button class="minilink" data-visit="' +
          stops.indexOf(shown[0]) +
          '">Go to ' +
          esc(short(view)) +
          " · " +
          esc(name(shown[0]?.place)) +
          icon("right") +
          "</button>"
        : shown.map(stopHtml).join("")) +
      "</div>"
    );
  }
  function scopeStatus() {
    if (!layers.routes) return "Lines hidden";
    if (layers.single)
      return plural(current.length, "scene") + (legs.length ? " · " + plural(legs.length, "link") : " · No new route");
    const count = legs.filter((l) => l.fresh).length;
    return count ? plural(count, "new connection") : "No new route";
  }
  function refreshTools(absent) {
    const label = short(h),
      mini = innerWidth < 380 || label.length > 7;
    $("inside").textContent = mini ? "Chapter" : "In " + label;
    $("through").textContent = mini ? "So far" : "Through " + label;
    $("inside").setAttribute("aria-label", "Show only " + label);
    $("through").setAttribute("aria-label", "Show journeys through " + label);
    $("inside").setAttribute("aria-pressed", String(layers.single));
    $("through").setAttribute("aria-pressed", String(!layers.single));
    $("routes").querySelector("b").textContent = legs.length;
    const only = legs.length === 1 ? legs[0] : null,
      context = $("routes").querySelector("small");
    context.hidden = !only;
    context.textContent = only?.caption.split(" · ")[0] || "";
    context.style.color = only?.color || "";
    $("routes").setAttribute(
      "aria-label",
      "Routes · " + legs.length + " shown. " + scopeStatus() + (only ? ". " + only.owner : "")
    );
    $("recall").setAttribute("aria-pressed", String(layers.past));
    $("recall").querySelector("strong").textContent = layers.past ? "On" : "Off";
    const empty = $("empty"),
      unplaced = !absent && !current.some((s) => pin(s.place) && s.kind !== "vision");
    empty.hidden = !absent && !unplaced;
    empty.innerHTML = empty.hidden
      ? ""
      : "<span>" +
        (absent
          ? "<b>" +
            esc(picks.length === 1 ? names(picks[0]) : "Selection") +
            " · No scene in " +
            esc(label) +
            "</b> " +
            esc(view < h ? "Last seen " + short(view) : "Recalled only")
          : "<b>" + esc(label) + "</b> No known map position") +
        "</span>" +
        (absent && view < h
          ? '<button data-visit="' +
            stops.indexOf(shown[0]) +
            '">Go to ' +
            esc(short(view)) +
            icon("right") +
            "</button>"
          : "<button data-log>Journey log" + icon("right") + "</button>");
  }
  function changeScope(single) {
    pause();
    panel.close();
    layers.single = single;
    render();
    chart.fit();
  }
  function toggleRecall() {
    pause();
    panel.close();
    layers.past = !layers.past;
    if (layers.past) layers.routes = true;
    render();
  }
  function routeRow(r) {
    const owners = r.ids.map((id) => '<span style="color:' + color(id) + '">' + esc(names(id)) + "</span>").join(", ");
    return (
      '<button class="routeRow" data-route="' +
      legs.indexOf(r) +
      '" style="--ink:' +
      r.color +
      '">' +
      "<span>" +
      lineSample(r) +
      "<b>" +
      owners +
      "</b>" +
      icon("right") +
      "</span>" +
      "<span>" +
      esc(r.title) +
      "</span><small>" +
      esc(r.hint) +
      (r.fresh ? " · This chapter" : "") +
      "</small></button>"
    );
  }
  function inspectRoute(r) {
    const byStop = new Map();
    for (const part of r.legs) {
      const key = stops.indexOf(part.from) + "/" + stops.indexOf(part.to);
      if (!byStop.has(key)) byStop.set(key, { ...part, ids: [] });
      byStop.get(key).ids.push(part.id);
    }
    const explanation = r.past
      ? "These places are linked by a recollection. The dots show no direction or confirmed journey between them."
      : r.travel
        ? "The text shows this journey. The arrow gives its direction. The path on the map is approximate."
        : "The dashed line connects two recorded stops in reading order. The text leaves the journey between them open.";
    const body =
      '<div class="routeHead" style="--ink:' +
      r.color +
      '">' +
      lineSample(r) +
      esc(typeName(r)) +
      "</div><h3>" +
      esc(r.title) +
      "</h3>" +
      '<p class="summary">' +
      explanation +
      "</p>" +
      [...byStop.values()]
        .map(
          ({ from, to, ids }) =>
            '<section class="track">' +
            travellers(ids) +
            [from, to]
              .map(
                (s) =>
                  '<button class="evidence" data-stop="' +
                  stops.indexOf(s) +
                  '"><b>' +
                  esc(name(s.place)) +
                  " · " +
                  esc(short(s.h)) +
                  "</b>" +
                  "<span>" +
                  esc(s.note) +
                  "</span></button>"
              )
              .join("") +
            (to.h !== h
              ? '<button class="minilink" data-visit="' +
                stops.indexOf(to) +
                '">Revisit ' +
                esc(short(to.h)) +
                icon("right") +
                "</button>"
              : "") +
            "</section>"
        )
        .join("") +
      '<p class="summary">Pick a name to follow that traveller.</p>';
    sheet(
      r.owner,
      body,
      '<button data-frame="' + legs.indexOf(r) + '" class="primary">Frame on map</button>',
      null,
      true
    );
  }
  function crossings(lines = legs) {
    // A direct map hit is a detail. The index stays accessible at every zoom,
    // even with no lines, so the reader can recover from a restrictive filter.
    if (lines !== legs && lines.length === 1) {
      inspectRoute(lines[0]);
      return;
    }
    const chooser = lines !== legs;
    const answer = chooser
      ? "Several paths meet here. Choose a connection."
      : !layers.routes
        ? "Route lines are turned off."
        : layers.single
          ? short(h) + " · " + scopeStatus()
          : !lines.length
            ? "No connections between mapped stops for this selection."
            : scopeStatus() + " · Through " + short(h);
    const more = !chooser
      ? '<div class="routeOptions">' +
        (!layers.routes ? "<button data-show-lines>Show lines</button>" : "") +
        (layers.single ? "<button data-through>Show journeys so far</button>" : "") +
        "<button data-recall>" +
        (layers.past ? "Hide" : "Show") +
        " recalled connections</button></div>"
      : "";
    sheet(
      chooser ? "Choose a route" : "Routes",
      '<p class="summary">' + esc(answer) + "</p>" + lines.map(routeRow).join("") + more,
      '<button data-choose>Compare travellers</button><button class="primary" data-done>Done</button>',
      null,
      true
    );
  }
  function layerSheet() {
    const items = [
      ["past", "Recalled connections"],
      ["routes", "Route lines and names"],
      ["single", "This chapter only"],
      ["labels", "Place names"],
      ["background", "Places outside these journeys"],
      ["night", "Night chart"],
      ["follow", "Follow scenes during playback"],
      ...(window.atlasLit?.available ? [["lit", "Light and weather"]] : []),
    ];
    sheet(
      "Map key & layers",
      '<div class="mapKey">' +
        '<p><b class="nowDot"></b><strong>Gold pin</strong> Scene in this chapter</p>' +
        '<p><b class="thenDot"></b><strong>Teal pin</strong> Earlier stop</p>' +
        '<p><b class="roughDot"></b><strong>Dotted ring</strong> Approximate location</p>' +
        '<p><span class="sample direct"></span><strong>Arrow</strong> Travel shown in the text</p>' +
        '<p><span class="sample"></span><strong>Dashes</strong> Two recorded stops</p>' +
        '<p><span class="sample dotted"></span><strong>Dots</strong> Recalled connection</p></div>' +
        '<p class="summary">Each line names a traveller and the chapter of its latest stop. A plus sign counts other travellers. Select a line for everyone on it and the evidence.</p>' +
        '<div class="eyebrow">Layers</div>' +
        items
          .map(
            ([k, t]) =>
              '<label class="row">' +
              t +
              '<input type="checkbox" data-layer="' +
              k +
              '" ' +
              ((k === "lit" ? window.atlasLit?.wanted : layers[k]) ? "checked" : "") +
              "></label>"
          )
          .join("") +
        flourish +
        '<p class="summary">In shows scenes and connections introduced in one chapter, including their starting points. Through collects all stops up to that chapter. A ring of colors shows which selected travellers visited a place. Nearby stops share a pin.</p>' +
        '<p class="summary">Timeline colors follow the viewpoint. Diamonds mark flashbacks. Chapter playback visits every chapter. Journey playback follows the selected travellers. Visions stay in the log.</p>' +
        '<p class="summary">Drag or pinch the map. Use + and − to zoom and Home to fit. Use the timeline arrow keys to change chapters. Routes and Places also work by keyboard.</p>' +
        '<p class="summary">Coasts, ranges and cities redrawn from the opening map · ' +
        stamp(0) +
        ". Relief and small coastal details are illustrative." +
        (window.atlasLit?.available
          ? " So are the light and the land's height. Weather comes only where a chapter's own scene shows it."
          : "") +
        "</p>",
      '<button data-allmap>Fit world</button><button class="primary" data-done>Done</button>'
    );
  }
  function visit(index) {
    const s = stops[index],
      old = review || { h, ids: [...selected] };
    go(s.h);
    if (old.h !== h) {
      review = old;
      render();
    }
    if (pin(s.place)) chart.find(pin(s.place));
    else chart.fit();
  }
  function action(e) {
    const el = e.target.closest("button");
    if (!el) return;
    const d = el.dataset;
    if ("back" in d) back();
    else if ("person" in d) choose(picks.length === 1 && picks[0] === d.person ? [] : [d.person]);
    else if ("choose" in d) peopleSheet();
    else if ("clear" in d) choose([]);
    else if ("place" in d) placeSheet(d.place);
    else if ("stop" in d) observation(stops[d.stop]);
    else if ("find" in d) {
      panel.close();
      const id = anchor(d.find);
      if (!scene.marks.some((p) => p.id === id) || !layers.labels) {
        layers.single = false;
        layers.background = true;
        layers.labels = true;
        render();
      }
      chart.find(pin(id));
    } else if ("allmap" in d) {
      panel.close();
      chart.fit();
    } else if ("to" in d) go(+d.to, layers.follow);
    else if ("index" in d) chapterSheet();
    else if ("log" in d) logSheet();
    else if ("legs" in d) crossings();
    else if ("route" in d) inspectRoute(legs[+d.route]);
    else if ("frame" in d) {
      panel.close();
      chart.frame(legs[+d.frame]);
    } else if ("through" in d) changeScope(false);
    else if ("showLines" in d) {
      panel.close();
      layers.routes = true;
      render();
    } else if ("recall" in d) toggleRecall();
    else if ("visit" in d) visit(d.visit);
    else if ("return" in d && review) {
      selected = new Set(review.ids);
      go(review.h);
      chart.fit();
    } else if ("replay" in d || "eyes" in d) {
      panel.close();
      play(h, "eyes" in d ? "eyes" : "all");
    } else if ("done" in d) panel.close();
  }
  panel.addEventListener("click", action);
  $("pagebody").addEventListener("click", action);
  panel.onchange = (e) => {
    const k = e.target.dataset.layer;
    if (k === "lit") window.atlasLit?.choose?.(e.target.checked);
    else if (k in layers) {
      layers[k] = e.target.checked;
      if (k === "routes" && !layers.routes) {
        layers.past = false;
        panel.querySelector('[data-layer="past"]').checked = false;
      }
      if (k === "past" && layers.past) {
        layers.routes = true;
        panel.querySelector('[data-layer="routes"]').checked = true;
      }
      render();
    }
  };
  $("empty").addEventListener("click", action);
  $("inside").onclick = () => changeScope(true);
  $("through").onclick = () => changeScope(false);
  $("routes").onclick = () => crossings();
  $("recall").onclick = toggleRecall;
  $("people").onclick = peopleSheet;
  $("places").onclick = placesSheet;
  $("layers").onclick = $("key").onclick = layerSheet;
  $("chapters").onclick = chapterSheet;
  $("peek").onclick = () => sheet("Chapter log", folio());
  $("surface").addEventListener("pointerdown", pause);
  $("locator").addEventListener("click", pause);
  $("surface").addEventListener("wheel", pause, { passive: true });
  document.querySelector(".site-head").addEventListener("click", pause);
  $("zoom").addEventListener("click", pause);
  // Preview a traveller without changing the comparison or the camera.
  for (const event of ["mouseover", "focusin", "mouseout", "focusout"]) {
    document.addEventListener(event, (e) => {
      const button = e.target.closest?.("[data-person],[data-route]");
      if (!button || button.contains(e.relatedTarget)) return;
      const clearing = event === "mouseout" || event === "focusout";
      chart.emphasize(clearing ? null : button.dataset.person || legs[+button.dataset.route]?.key);
    });
  }
  panel.addEventListener("close", () => chart.emphasize(null));
  read();
  selected = new Set((params.get("who") || "").split(",").filter((id) => people.includes(id)));
  render();
  document.fonts.ready.then(() => {
    plot();
    drawTime();
  });
  $("atlas").debug = () => ({ h, lim, picks, places, stops, people, shown, playing, ink: color, ...chart.debug() });
});
