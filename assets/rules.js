/* The rules of a magic, on its own Codex entry (codex.html#lashings). Data: codex/rules.toml.
   Three shelves: what the page shows, what has been worked out, and what isn't known yet. Every
   rule carries the book's own words, and nothing past the chapter on screen is drawn or counted. */
window.RULES = (function () {
  "use strict";
  const TITLE = { lashings: "The Rules of Lashing" };
  const SHELVES = [
    ["page", "On the page", "What the book states or shows."],
    ["worked", "Worked out", "Deductions, signed by whoever made them, with the lines they rest on."],
    ["unknown", "Not known yet", "What the book hasn't told us."],
  ];
  // one small moving picture per group, drawn in a 64-wide box
  const GLYPH = {
    basic: `<rect x="8" y="8" width="48" height="48" rx="3" class="g-faint"/><g class="g-turn"><path d="M32 22 V46 M25 39 L32 47 L39 39" class="g-line"/><circle cx="32" cy="16" r="4" class="g-dot"/></g>`,
    full: `<path d="M8 20 H56 V29 H8 Z M8 35 H56 V44 H8 Z" class="g-faint"/><path d="M10 32 H54" class="g-seam"/><path d="M18 29 V35 M27 29 V35 M37 29 V35 M46 29 V35" class="g-line g-stitch"/>`,
    reverse: `<path d="M50 8 V56" class="g-faint" stroke-width="5"/><circle cx="50" cy="32" r="5" class="g-dot"/><path d="M6 14 Q30 14 44 29" class="g-line g-run"/><path d="M6 32 H43" class="g-line g-run r2"/><path d="M6 50 Q30 50 44 35" class="g-line g-run r3"/>`,
    light: `<circle cx="32" cy="42" r="14" class="g-faint"/><circle cx="32" cy="42" r="10" class="g-dot g-breathe"/><path d="M26 25 Q20 18 26 11 M32 23 Q38 15 32 7 M39 25 Q45 18 39 12" class="g-line g-wisp"/>`,
    plate: `<path d="M32 7 L53 15 V32 Q53 48 32 57 Q11 48 11 32 V15 Z" class="g-faint"/><path d="M34 16 L28 27 L36 34 L29 47" class="g-line g-crack"/>`,
  };
  const glyph = (id) => (GLYPH[id] ? `<svg class="rl-g g-${id}" viewBox="0 0 64 64" aria-hidden="true">${GLYPH[id]}</svg>` : "");
  const at = { shelf: "page", group: "" };

  function lines(seen, h) {
    const esc = P.esc;
    return seen.filter((s) => s.h <= h).map((s) => {
      const u = P.unitById[s.cite], who = s.who.filter((w) => P.visibleAt(P.entityById[w].h, h)).map((w) => esc(P.entName(w))).join(", ");
      return `<blockquote class="rl-q"><p>“${/^[a-z]/.test(s.q) ? "…" : ""}${s.q}”</p><footer>${who ? `<span>${who}</span>` : ""}<a class="cite" href="journal.html#${P.unitAnchor(s.cite)}" title="${esc(u.full)}">${esc(u.short)}</a></footer></blockquote>`;
    }).join("");
  }
  const STATUS = { open: "Open", called: "Called", partial: "Partly called", missed: "Missed", moot: "Moot", answered: "Answered", reframed: "Reframed" };
  function wades(x, h) {
    const p = P.data.predictions.find((d) => d.id === x.from), q = P.data.questions.find((d) => d.id === x.from), d = p || q;
    const conf = p ? p.confidence.filter((c) => c.h <= h).pop() : null;
    const st = p ? P.predictionStatus(p, h) : P.questionStatus(q, h);
    return `<blockquote class="wade rl-wade">${p ? p.claim : q.question}</blockquote>
      <p class="rl-from">After ${P.esc(P.units[d.h].short)} · <a href="ledger.html#${d.id}">${d.id}</a>${conf ? ` · ${conf.p}% sure` : ""} · ${p && st === "partial" ? "Partly called" : q && st === "partial" ? "Partly answered" : STATUS[st] || "Open"}</p>`;
  }
  function item(x, h) {
    // what the page showed only after Wade made his deduction never counts as what it rested on
    const q = lines(x.from ? x.seen.filter((s) => s.h <= x.h) : x.seen, h), after = x.from ? lines(x.seen.filter((s) => s.h > x.h), h) : "";
    const rests = x.shelf === "worked" && q ? `<p class="rl-rests">It rests on</p>` : "";
    const head = x.from ? wades(x, h) : `<p class="rl-rule">${x.rule}</p>${x.shelf === "worked" ? `<p class="rl-from"><b>The ardent</b></p>` : ""}`;
    return `<li class="rl-item${x.from ? " by-wade" : ""}">${head}${rests}${q ? `<div class="rl-lines">${q}</div>` : ""}${after ? `<p class="rl-rests">What the page showed later</p><div class="rl-lines">${after}</div>` : ""}</li>`;
  }

  // who has been seen doing which, read off the lines themselves
  function doers(rows, groups, h) {
    const by = new Map();
    rows.filter((x) => x.shelf === "page").forEach((x) => x.seen.filter((s) => s.h <= h).forEach((s) => s.who.forEach((w) => {
      if (!P.visibleAt(P.entityById[w].h, h)) return;
      if (!by.has(w)) by.set(w, new Set());
      by.get(w).add(x.group);
    })));
    const cols = groups.filter((g) => g.id !== "plate");
    return by.size ? `<section class="rl-who"><h3>Who we've seen do it</h3><table><thead><tr><th><span class="visually-hidden">Name</span></th>${cols.map((g) => `<th scope="col">${P.esc(g.short)}</th>`).join("")}</tr></thead>
      <tbody>${[...by].map(([w, s]) => `<tr><th scope="row"><a href="#${w}">${P.esc(P.entName(w))}</a></th>${cols.map((g) => `<td>${s.has(g.id) ? `<i class="on"></i><span class="visually-hidden">seen</span>` : `<i></i><span class="visually-hidden">not seen</span>`}</td>`).join("")}</tr>`).join("")}</tbody></table></section>` : "";
  }

  const rowsOf = (id, h) => (P.data.rules || []).filter((x) => x.system === id && x.h <= h);
  function html(e, h) {
    const rows = rowsOf(e.id, h);
    if (!rows.length) return "";
    return `<section class="pf-sec rl" id="rules" data-system="${e.id}"><h2>${TITLE[e.id] || "The rules"}</h2><div class="rl-body"></div></section>`;
  }
  function bind(root, h) {
    const sec = root.querySelector(".rl");
    if (!sec) return;
    const id = sec.dataset.system, rows = rowsOf(id, h), body = sec.querySelector(".rl-body");
    const groups = (P.data.rule_groups || []).filter((g) => g.system === id && rows.some((x) => x.group === g.id));
    const shelves = SHELVES.filter(([k]) => rows.some((x) => x.shelf === k));
    const draw = (focus) => {
      if (!shelves.some(([k]) => k === at.shelf)) at.shelf = shelves[0][0];
      if (!groups.some((g) => g.id === at.group)) at.group = groups[0] ? groups[0].id : "";
      const shelf = shelves.find(([k]) => k === at.shelf), g = groups.find((x) => x.id === at.group);
      const list = rows.filter((x) => x.shelf === at.shelf && (at.shelf !== "page" || x.group === at.group));
      body.innerHTML = `<div class="rl-tabs" role="tablist" aria-label="Shelves">${shelves.map(([k, t]) => `<button type="button" role="tab" id="rl-t-${k}" data-shelf="${k}" aria-selected="${k === at.shelf}" aria-controls="rl-panel" tabindex="${k === at.shelf ? 0 : -1}">${t}<span>${rows.filter((x) => x.shelf === k).length}</span></button>`).join("")}</div>
        <div class="rl-panel" id="rl-panel" role="tabpanel" aria-labelledby="rl-t-${at.shelf}">
          ${at.shelf === "page" ? `<div class="rl-groups" role="group" aria-label="Kinds of rule">${groups.map((x) => `<button type="button" data-group="${x.id}" aria-pressed="${x.id === at.group}">${glyph(x.id)}<span>${P.esc(x.short)}</span></button>`).join("")}</div>
          <header class="rl-head"><h3>${P.esc(g.name)}</h3><p>${P.esc(g.line)}</p></header>` : `<header class="rl-head"><p>${shelf[2]}</p></header>`}
          <ul class="rl-list">${list.map((x) => item(x, h)).join("")}</ul>
        </div>${doers(rows, groups, h)}`;
      P.carry(h, body);
      if (focus) { const f = body.querySelector(focus); if (f) f.focus({ preventScroll: true }); }
    };
    body.addEventListener("click", (ev) => {
      const t = ev.target.closest("[data-shelf]"), b = ev.target.closest("[data-group]");
      if (t) { at.shelf = t.dataset.shelf; draw(`[data-shelf="${at.shelf}"]`); }
      if (b) { at.group = b.dataset.group; draw(`[data-group="${at.group}"]`); }
    });
    body.addEventListener("keydown", (ev) => {
      if (!ev.target.matches("[role=tab]") || !["ArrowLeft", "ArrowRight"].includes(ev.key)) return;
      ev.preventDefault();
      const i = shelves.findIndex(([k]) => k === at.shelf), d = ev.key === "ArrowRight" ? 1 : -1;
      at.shelf = shelves[(i + d + shelves.length) % shelves.length][0];
      draw(`[data-shelf="${at.shelf}"]`);
    });
    draw();
  }
  return { html, bind };
})();
