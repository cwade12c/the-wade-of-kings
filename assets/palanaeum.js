/* The Wade of Kings — shared page code.
   Reads window.PALANAEUM (written by ./ardent build), draws the header, menu and footer,
   runs friend mode (a visitor's own bookmark hides everything stamped later), marks anything
   new since the visitor's last look, and renders the pieces several pages share: viewpoint
   colours, Wade's voice, sigils and the profile of a codex entry. */
(function () {
  "use strict";
  const DATA = window.PALANAEUM;
  const root = document.body.dataset.root || "";

  // Line icons for the nav, drawn on a 24-unit grid.
  const ICON = {
    home: '<circle cx="12" cy="12" r="5.2"/><circle cx="10.2" cy="10.2" r="1.3" fill="currentColor" stroke="none"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2"/>',
    unfolding: '<circle cx="6" cy="7" r="2.2"/><circle cx="18" cy="6" r="2.2"/><circle cx="12" cy="17" r="2.6"/><path d="M8 8.2l2.6 6.6M16.4 7.6l-2.9 7.3M8.2 6.8l7.6-.6"/>',
    atlas: '<circle cx="12" cy="12" r="9"/><path d="M16.5 7.5l-3 6-6 3 3-6zM12 1v3m0 16v3"/>',
    ideas: '<circle cx="10" cy="13" r="4.2"/><circle cx="18.5" cy="6.5" r="2"/><circle cx="18" cy="18" r="1.6"/><circle cx="4.2" cy="5" r="1.4"/><path d="M13.4 10.4l3.6-2.6M13.9 15l2.7 1.9M7.2 9.8L5.3 6.4"/>',
    dispatches: '<path d="M4 5.5l5-2 6 2 5-2v15l-5 2-6-2-5 2z"/><path d="M9 3.5v15M15 5.5v15"/>',
    codex: '<path d="M5 4.5h10.5a3 3 0 013 3V20H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h10.5"/><path d="M9 8h6"/>',
    journal: '<path d="M19.5 4.5c-6 .5-10.5 5-12 12l-1.5 3"/><path d="M7.5 16.5c3-.5 6.5-2.5 8.5-6"/><path d="M4 20.5h9"/>',
    theories: '<path d="M4.5 16a7.5 7.5 0 1115 0"/><path d="M12 16l4-5"/><circle cx="12" cy="16" r="1.4" fill="currentColor" stroke="none"/>',
    chronicle: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 9.5h16M8.5 3v4M15.5 3v4"/><circle cx="12" cy="14.5" r="1.6" fill="currentColor" stroke="none"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
    expand: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
    bookmark: '<path d="M7 3.5h10v17l-5-4-5 4z"/>',
  };
  const icon = (name, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;

  // [href, label, icon, line, group]. Pages in a group sit together: between faint rules in the
  // bar, and as one row of tiles under the group's heading in the phone menu.
  const NAV = [
    ["index.html", "Home", "home", "The bookmark, and what's new"],
    ["unfolding.html", "The Unfolding", "unfolding", "Who's tied to whom, and whose eyes tell each chapter", "maps"],
    ["atlas.html", "Atlas", "atlas", "Follow journeys across the map, one chapter at a time", "maps"],
    ["ideas.html", "Ideas", "ideas", "What Wade thinks about, beside the ideas the page names", "maps"],
    ["dispatches.html", "Dispatches", "dispatches", "Maps, posters and illustrated guides"],
    ["codex.html", "Codex", "codex", "Everyone and everything met so far"],
    ["journal.html", "Journal", "journal", "Every chapter, and what Wade made of it"],
    ["ledger.html", "Theories", "theories", "Predictions, questions and The Deep End"],
    ["chronicle.html", "Chronicle", "chronicle", "The read itself, day by day"],
  ];
  // a group's heading in the phone menu, and the quiet line beside it
  const GROUPS = { maps: ["The maps", "One chapter, three ways"] };
  const FOLDERS = {
    people: "People", peoples: "Peoples and groups", places: "Places", things: "Things",
    systems: "Systems and customs", fieldguide: "Field guide", lore: "Lore",
  };
  // Sigil colours for entries that aren't viewpoint characters: one quiet tone per codex folder.
  const FOLDER_COLOR = {
    people: "#c9d6e8", peoples: "#d9b77e", places: "#83cbb0", things: "#d7a6e6",
    systems: "#e7c98f", fieldguide: "#9fd1e6", lore: "#e6a7a7",
  };
  const TYPES = {
    family: { label: "Family", color: "var(--family)", hex: "#c98500" },
    command: { label: "Command", color: "var(--command)", hex: "#3987e5" },
    support: { label: "Support", color: "var(--support)", hex: "#199e70" },
    hostile: { label: "Hostility", color: "var(--hostile)", hex: "#ea5f6f" },
    other: { label: "Other ties", color: "var(--other)", hex: "#8a95a5" },
  };
  // How we know a tie, and how it's drawn: one entry per basis. The Unfolding's legend toggles
  // one row per style. "follows" is never written by hand: the build derives those family ties.
  const BASES = {
    seen: { style: "seen", dash: null },
    said: { style: "said", dash: "7 5" },
    inferred: { style: "reading", dash: "1.5 5", note: "Wade's reading" },
    guess: { style: "reading", dash: "1.5 5", note: "a guess" },
    follows: { style: "follows", dash: null, faint: true },
  };
  const STYLES = {
    seen: "Shown on the page",
    said: "A character says so",
    reading: "Wade's reading or a guess, not yet confirmed",
    follows: "Follows from other family lines",
  };
  const FRIEND_KEY = "palanaeum.friend";
  const SEEN_KEY = "palanaeum.seen";
  // Your chapter (playbooks/unfolding/your-chapter.md): the question is asked once per browser
  // (ASKED_KEY, kept once answered); the bookmark a reader had before moving it forward
  // (PREV_KEY, New since's "my last bookmark"); and, in the tab's session storage, a link's
  // earlier chapter held for this visit (HOLD_KEY) and a later link's chapter, offered (OFFER_KEY).
  const ASKED_KEY = "palanaeum.asked";
  const PREV_KEY = "palanaeum.friend.prev";
  const HOLD_KEY = "palanaeum.hold";
  const OFFER_KEY = "palanaeum.offer";
  // New since: the reader's latest chapter, stored by every page (VISIT_KEY), and the one an
  // earlier visit stored, copied on this visit's first page into the tab's session storage
  const VISIT_KEY = "palanaeum.visit";
  const LAST_VISIT_KEY = "palanaeum.visit.last";

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const units = DATA ? DATA.units : [];
  const unitById = Object.fromEntries(units.map((u) => [u.id, u]));
  const entities = DATA ? DATA.entities : [];
  const entityById = Object.fromEntries(entities.map((e) => [e.id, e]));
  const H = DATA ? DATA.meta.horizon.h : 0;
  // Viewpoint status is earned chapter by chapter, so friends never see who gets a POV later.
  const povFirst = {};
  units.forEach((u) => u.pov.forEach((id) => { if (!(id in povFirst)) povFirst[id] = u.h; }));

  const store = {
    get: (k, s = localStorage) => { try { return s.getItem(k); } catch (e) { return null; } },
    set: (k, v, s = localStorage) => { try { s.setItem(k, v); } catch (e) { /* storage off: the visit still works */ } },
    del: (k, s = localStorage) => { try { s.removeItem(k); } catch (e) { /* as above */ } },
  };
  const ses = (() => { try { return sessionStorage; } catch (e) { return localStorage; } })();
  // a unit's place from a stored string: a whole number from 0; for a bookmark, below Wade's
  const asH = (v, below = Infinity) => { if (v === null) return null; const n = Number(v); return Number.isInteger(n) && n >= 0 && n < below ? n : null; };
  // what's stored as the reader's own bookmark (a unit at or past Wade's is "everything")
  const storedH = () => asH(store.get(FRIEND_KEY));
  const ownH = () => asH(store.get(FRIEND_KEY), H);
  const holdH = () => asH(store.get(HOLD_KEY, ses), H);
  const offerH = () => asH(store.get(OFFER_KEY, ses), H + 1);

  // A link like ?upto=wok:8 never moves a bookmark forward: the page shows the earlier of the
  // link's unit and the reader's own bookmark, and storage changes only when the reader chooses.
  // A browser with nothing stored that hasn't been asked takes the link's unit as its bookmark
  // (a link at Wade's bookmark stores that unit, so the reader stays there once he reads on). A
  // link before the reader's bookmark is held for this visit (the tab's session storage); one
  // after it is offered. A unit the data doesn't hold is ignored.
  (function fromLink() {
    const upto = new URLSearchParams(location.search).get("upto");
    if (!upto || !DATA) return;
    const u = DATA.units.find((x) => x.id === upto.toLowerCase());
    if (!u) return;
    store.del(HOLD_KEY, ses);
    store.del(OFFER_KEY, ses);
    const own = storedH();
    if (own === null && store.get(ASKED_KEY) === null) { store.set(FRIEND_KEY, String(u.h)); return; }
    const mine = own === null ? H : Math.min(own, H);
    if (u.h < mine) store.set(HOLD_KEY, String(u.h), ses);
    else if (u.h > mine) store.set(OFFER_KEY, String(u.h), ses);
  })();

  // The bookmark the page shows: the reader's own, or a link's earlier one held for this visit,
  // whichever is earlier; null is everything up to Wade's.
  function friendH() {
    const own = ownH(), hold = holdH();
    return hold === null ? own : own === null ? hold : Math.min(own, hold);
  }
  // The reading edition: the reader's bookmark (the ceiling) and the chapter a page is showing are
  // two things. ?at=<unit> on any page but the two maps (and ?chapter= on a dispatch, whose films
  // keep a numeric ?at for seconds) shows the site as of an earlier chapter; the bookmark never
  // moves. A chapter past the bookmark is never shown: the page stays at the bookmark.
  const ceiling = () => friendH() ?? H;
  const page = document.body.dataset.page;
  const isMap = page === "atlas" || page === "unfolding" || page === "ideas";
  const atParam = (() => {
    const q = new URLSearchParams(location.search);
    const id = (page === "dispatch" ? q.get("chapter") : q.get("at")) || "";
    return isMap ? undefined : unitById[id.toLowerCase()];
  })();
  const limit = () => (atParam ? Math.min(atParam.h, ceiling()) : ceiling());
  // what the page is showing, if that's earlier than the bookmark (null when it's the bookmark)
  const viewing = () => (atParam && atParam.h < ceiling() ? atParam.h : null);
  // P.carry(h): the chapter on screen rides along on links to the other pages, so the next page
  // opens at it. Nothing rides when it's the bookmark itself, or on a link marked data-free.
  let carried = viewing();
  const CARRIES = /^(?:\.\.\/\.\.\/)?(?:(?:index|atlas|unfolding|ideas|codex|journal|ledger|chronicle|dispatches)\.html|dispatches\/[^?#]+\.html)(?:[?#]|$)/;
  function carryLink(a) {
    if (carried === null || a.hasAttribute("data-free")) return;
    const raw = a.getAttribute("href");
    if (!raw || !CARRIES.test(raw)) return;
    const url = new URL(raw, location.href);
    const key = /dispatches\/[^?#]+\.html/.test(raw) ? "chapter" : "at";
    if (url.searchParams.has(key) && !a.hasAttribute("data-carried")) return;
    if (carried >= ceiling()) url.searchParams.delete(key);
    else url.searchParams.set(key, units[carried].id);
    a.setAttribute("data-carried", "");
    const s = url.searchParams.toString().replace(/%3A/gi, ":");
    a.setAttribute("href", raw.split(/[?#]/)[0] + (s ? "?" + s : "") + url.hash);
  }
  function carry(h, box = document) {
    carried = h;
    box.querySelectorAll("a[href]").forEach(carryLink);
  }
  ["pointerdown", "focusin", "click", "contextmenu"].forEach((ev) => document.addEventListener(ev, (e) => {
    const a = e.target.closest && e.target.closest("a[href]");
    if (a) carryLink(a);
  }, true));
  // A page restored from the back cache, or open in another tab, follows a bookmark changed since.
  let shownAt = null;
  addEventListener("pagehide", () => { shownAt = ceiling(); });
  addEventListener("pageshow", (e) => { if (e.persisted && shownAt !== null && shownAt !== ceiling()) location.reload(); });
  addEventListener("storage", (e) => { if (e.key === FRIEND_KEY) location.reload(); });
  // The one way a reader's choice is stored (h null: everything up to Wade's). A bookmark that
  // moves forward leaves the one it had as PREV_KEY. Any choice answers the question for good,
  // and ends what a link held or offered this visit.
  function setBookmark(h) {
    const was = ownH(), to = h === null ? H : h;
    if (was !== null && to > was) store.set(PREV_KEY, String(was));
    if (h === null) store.del(FRIEND_KEY); else store.set(FRIEND_KEY, String(h));
    store.set(ASKED_KEY, "1");
    store.set(VISIT_KEY, String(Math.min(to, H)));   // New since: the reader's latest chapter
    store.del(HOLD_KEY, ses);
    store.del(OFFER_KEY, ses);
  }
  // the address without its upto, so a reload doesn't bring the link's choice back
  function dropUpto() {
    const q = new URLSearchParams(location.search);
    if (!q.has("upto")) return;
    q.delete("upto");
    const s = q.toString().replace(/%3A/gi, ":");
    history.replaceState(history.state, "", `${location.pathname}${s ? `?${s}` : ""}${location.hash}`);
  }
  // This page's address at the bookmark shown (everything: Wade's current unit, so the link
  // holds its place after he reads on), with everything else in it kept.
  function linkHere() {
    const q = new URLSearchParams(location.search);
    q.delete("upto");
    q.append("upto", units[limit()].id);
    return `${location.origin === "null" ? location.protocol + "//" : location.origin}${location.pathname}?${q.toString().replace(/%3A/gi, ":")}${location.hash}`;
  }
  // a page asks once per browser: never after an answer, never with a bookmark stored (one set
  // before the question existed included), and never when a link has just set one
  let asking = false;
  const needsAsk = () => !!DATA && store.get(ASKED_KEY) === null && store.get(FRIEND_KEY) === null;
  const isPov = (id, h = limit()) => povFirst[id] !== undefined && povFirst[id] <= h;
  const summaryOf = (e, h = limit()) => (e.sh === undefined || e.sh <= h ? e.summary : "");
  const visible = (h) => h === null || h === undefined || h <= limit();
  const visibleAt = (h, at) => h === null || h === undefined || h <= at;
  // A partial answer remains unresolved. Show its state only once its evidence is read.
  const questionStatus = (q, h = limit()) => {
    if ((q.status === "answered" || q.status === "reframed") && q.ah != null && q.ah <= h) return "answered";
    if (q.ph != null && q.ph <= h) return "partial";
    return "open";
  };
  // A prediction's verdict at h: called, missed or moot once its resolution is read; partly called
  // from its partial_at (a partial stays open to a later verdict, and on Wade's mind); else open.
  const predictionStatus = (p, h = limit()) => {
    if (["called", "missed", "moot"].includes(p.status) && p.rh != null && p.rh <= h) return p.status;
    if (p.ph != null && p.ph <= h) return "partial";
    return "open";
  };
  // On Wade's mind at h: his open questions and predictions, in id order, every one alike (The
  // Unfolding's lens and Theories' "See on the map" share it). The Deep End has no "about".
  const openAt = (x, h, done) => x.h !== null && x.h <= h && !(x.status !== "open" && x[done] !== null && x[done] <= h);
  const onMind = (h = limit()) => !DATA ? [] : [...DATA.predictions.filter((x) => openAt(x, h, "rh")), ...DATA.questions.filter((x) => openAt(x, h, "ah"))]
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  // Wade's thinking on the map (M.1). An entry belongs to (is pinned at) the unit it was recalled
  // from, where the ledger has one, else the unit it was filed at. It shows, as on Wade's mind, only
  // to a reader who has reached its filing, while it's open or partial at the earlier of h and the
  // reader's bookmark, every one alike. Nothing here says where an entry was settled.
  const pinOf = (x) => { const u = unitById[String(x.recalled_from || x.asked_at || x.made_at || "").split("@")[0]]; return u ? u.h : x.h; };
  const mindAt = (h = limit()) => (h < 0 ? [] : onMind(Math.min(h, limit())).map((x) => Object.assign(x, { pin: pinOf(x) })));
  // one mark per set of names an entry is about that are drawn (ids in id order); its entries in
  // id order; an entry with no name drawn gets none. Marks come in the order of their first entry.
  function mindMarks(h, drawn) {
    const on = drawn instanceof Set ? drawn : new Set(drawn || []), by = new Map();
    const lim = Math.min(h, limit());
    mindAt(h).forEach((x) => {
      const names = [...new Set(x.about || [])].filter((id) => on.has(id) && entityById[id] && entityById[id].h <= lim).sort();
      if (!names.length) return;
      const k = names.join("|");
      if (!by.has(k)) by.set(k, { key: k, names, entries: [] });
      by.get(k).entries.push(x);
    });
    return [...by.values()];
  }
  // the units with an entry pinned to them at h, in reading order (the dock's notches)
  const mindPins = (h = limit()) => [...new Set(mindAt(h).map((x) => x.pin))].sort((a, b) => a - b);
  // How often the text names an entry, summed over the chapters up to h (the build ships one
  // [chapter, count] pair per chapter that names it), and whether the chapter at h names it.
  const mentionsAt = (e, h = limit()) => (e.m || []).reduce((a, [uh, n]) => (uh <= h ? a + n : a), 0);
  const onPage = (e, h = limit()) => (e.m || []).some(([uh]) => uh === h);
  // The Unfolding's layers, from the codex folder: people and groups are The Cast; the rest
  // can be switched on.
  const LAYER_OF = { people: "cast", peoples: "groups", things: "things", places: "places", fieldguide: "fieldguide", systems: "lore", lore: "lore" };
  const layerOf = (e) => LAYER_OF[e.folder] || "lore";

  // "New since last visit": anything stamped after the horizon the visitor last saw.
  // (The reader's own last visit, so a friend behind Wade is never moved on to Wade's chapter.)
  const isNew = (h) => { const v = lastVisit(); return v !== null && h > v && visible(h); };

  // New since (playbooks/unfolding/new-since.md, N.1). The reader's latest chapter is their own
  // bookmark, or Wade's when they read up to his (a link held for the visit doesn't change it).
  // Every page stores it as VISIT_KEY. A visit's first page (the tab's session storage has no
  // LAST_VISIT_KEY yet) first copies what an earlier visit stored into LAST_VISIT_KEY, and only
  // then writes this visit's, so the visit under way is never its own last visit; every later page
  // of the visit reads the copy. A browser from before this key reads the old SEEN_KEY stamp
  // instead, only when it reads up to Wade: for a friend that stamp is Wade's bookmark, not theirs.
  // Nothing is written while the question is up; setBookmark stores the answer.
  const latestH = () => ownH() ?? H;
  if (DATA && store.get(LAST_VISIT_KEY, ses) === null) {
    const old = store.get(VISIT_KEY) ?? (ownH() === null ? store.get(SEEN_KEY) : null);
    store.set(LAST_VISIT_KEY, old ?? "", ses);
  }
  if (DATA && !needsAsk()) store.set(VISIT_KEY, String(latestH()));
  // the unit the reader had reached when their last visit ended; null on a first visit, or when
  // it's their latest chapter (or later: a bookmark moved back)
  function lastVisit() {
    const v = asH(store.get(LAST_VISIT_KEY, ses) || null);
    return v === null || v >= latestH() ? null : v;
  }
  // the bookmark a reader had before it last moved forward (setBookmark keeps it); null if none,
  // or if it isn't before their latest chapter
  function lastBookmark() {
    const v = asH(store.get(PREV_KEY), H);
    return v === null || v >= latestH() ? null : v;
  }

  function unitLabel(u, opts = {}) {
    if (!u) return "";
    const title = u.title && u.title.toLowerCase() !== u.label.toLowerCase() ? u.title : "";
    if (opts.short) return u.short;
    return title ? `${u.label}: ${title}` : u.label;
  }
  const unitTitle = (u) => (u.title && u.title.toLowerCase() !== u.label.toLowerCase() ? u.title : u.label);
  // The big numeral for a unit: "12", "I-2", or the word for the prelude and prologue.
  const unitNumeral = (u) => (u.kind === "chapter" ? String(u.n) : u.kind === "interlude" ? u.short : u.label);
  const unitAnchor = (id) => id.replace(":", "-");
  const entName = (id) => (entityById[id] ? entityById[id].name : id);
  const entLink = (id) => entityById[id] && visible(entityById[id].h)
    ? `<a class="ent" href="${root}codex.html#${id}">${esc(entName(id))}</a>` : esc(entName(id));

  // ------------------------------------------------------------ viewpoint colours
  // The three Part One lanes keep the colours of the Part One poster; interludes are teal.
  // Everyone else draws from a neutral palette in order of their first viewpoint chapter,
  // so a colour is never chosen with hindsight. A colour is worked out at a horizon h (the
  // visitor's bookmark by default): a viewpoint seen only in interludes by h stays teal, and
  // takes their palette colour at their first other unit at or before h, so a friend reading
  // behind never learns that a chapter through those eyes is coming.
  const POV_FIXED = { cenn: "#e3a94a", kaladin: "#5fb0ff", shallan: "#b993ff" };
  const POV_PALETTE = ["#f08f86", "#86d39b", "#f2d27a", "#8fa8ff", "#f5a3cf", "#c8a77e", "#7fd8e0", "#d4e27a"];
  const INTERLUDE = "#6fd6c4";
  const povLane = {};   // id -> [palette colour, the first unit not an interlude through their eyes]
  (function () {
    let i = 0;
    units.filter((u) => u.kind !== "interlude").forEach((u) => u.pov.forEach((id) => {
      if (povLane[id]) return;
      povLane[id] = [POV_FIXED[id] || POV_PALETTE[i++ % POV_PALETTE.length], u.h];
    }));
  })();
  const povColor = (id, h = limit()) => (povLane[id] && povLane[id][1] <= h ? povLane[id][0] : isPov(id, h) ? INTERLUDE : "#d8ecff");
  const unitColor = (u) => (u.kind === "interlude" ? INTERLUDE : u.pov.length ? povColor(u.pov[0], u.h) : "#d8ecff");
  const entColor = (e, h = limit()) => (isPov(e.id, h) ? povColor(e.id, h) : FOLDER_COLOR[e.folder] || "#c9d6e8");
  // what the page says of a unit's time, with "(flashback)" when it's marked as one
  const whenOf = (u) => (u.when ? `${u.when}${u.flashback ? " (flashback)" : ""}` : "");
  // the first of Wade's quotes in a unit's journal entry, as plain text; and a clip at a word
  // (a chapter Wade wrote about only inside a note on several chapters, or came back to later,
  // borrows the sentence of his that's about it)
  const firstQuote = (u) => {
    for (const s of u.sections) for (const it of s.items)
      if (visible(it.h) && it.kind === "quote") return it.html.replace(/<[^>]+>/g, "").trim();
    const ref = (u.refs || []).find((r) => visible(r.h));
    return ref ? ref.text : "";
  };
  const clip = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n)) + "…");

  // ------------------------------------------------------------ rendered notes
  function renderSections(sections, opts = {}) {
    const at = opts.h ?? limit();
    let html = "";
    for (const s of sections || []) {
      const items = s.items.filter((it) => visibleAt(it.h, at));
      if (!items.length) continue;
      if (s.title && !opts.skipTitles) html += `<h3>${esc(s.title)}</h3>`;
      let list = false;
      for (const it of items) {
        const isLi = it.kind === "li";
        if (isLi && !list) { html += "<ul>"; list = true; }
        if (!isLi && list) { html += "</ul>"; list = false; }
        html += it.html.replace(/^<(li|p|blockquote)/, `<$1${isNew(it.h) ? ' data-new="1"' : ""}`);
      }
      if (list) html += "</ul>";
    }
    return html;
  }
  const sectionCount = (s, h = limit()) => (s ? s.items.filter((it) => visibleAt(it.h, h)).length : 0);

  // ------------------------------------------------------------ chrome
  // While the question is up nobody has said how far they've read, so the chrome names units
  // without their titles.
  const plainLabel = (u) => (asking ? u.label : unitLabel(u));
  function bookmarkLine() {
    const hz = DATA.meta.horizon, u = unitById[hz.id], f = friendH();
    if (f !== null) return `You're at <b>${esc(unitLabel(units[f]))}</b>. Wade is at ${esc(u.label)}.`;
    return `Wade is at <b>${esc(plainLabel(u))}</b>${hz.reading ? `, ${hz.reading.pct}% into the next` : ""}.`;
  }

  function friendSelect(id) {
    // a friend sees titles only up to their own bookmark; past it, just the chapter label
    const f = friendH();
    const options = units.slice(0, -1).map((u) =>
      `<option value="${u.h}"${f === u.h ? " selected" : ""}>${esc((f === null && !asking) || (f !== null && u.h <= f) ? unitLabel(u) : u.label)}</option>`).join("");
    return `<select id="${id}" class="friend-select" aria-label="Your bookmark">
      <option value="">Caught up with Wade</option>${options}</select>`;
  }
  function wireFriend(sel) {
    sel.addEventListener("change", (e) => {
      setBookmark(e.target.value === "" ? null : Number(e.target.value));
      dropUpto();
      location.reload();
    });
  }
  // Copy a link at this bookmark: "Copied" for two seconds, or, where the browser won't copy,
  // the link in a field, selected.
  const copyBtn = () => `<button type="button" class="bp-copy">Copy a link at this bookmark</button><input class="bp-link" type="text" readonly hidden aria-label="A link at this bookmark">`;
  function wireCopy(box) {
    const b = box.querySelector(".bp-copy"), field = box.querySelector(".bp-link");
    const show = (url) => { field.value = url; field.hidden = false; field.focus(); field.select(); };
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const url = linkHere();
      const done = () => { b.textContent = "Copied"; clearTimeout(b.t); b.t = setTimeout(() => { b.textContent = "Copy a link at this bookmark"; }, 2000); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(done, () => show(url));
      else show(url);
    });
  }

  // the banner: the reader's own bookmark, a link's earlier chapter held for this visit, or a
  // later link's chapter offered. Units are named by number, not title.
  function banner() {
    const f = friendH(), own = ownH(), hold = holdH(), offer = offerH();
    const rows = [];
    // looking back: the page as of an earlier chapter, the bookmark where it was
    const v = viewing();
    if (v !== null) {
      const q = new URLSearchParams(location.search);
      q.delete(page === "dispatch" ? "chapter" : "at");
      const s = q.toString().replace(/%3A/gi, ":");
      rows.push(`<div class="wrap fb-view"><span>As of <b>${esc(units[v].label)}</b> · your bookmark is unchanged</span>
        <span class="fb-btns"><a data-free href="${esc(location.pathname.split("/").pop() + (s ? "?" + s : "") + location.hash)}">Return to ${esc(units[ceiling()].short)} →</a></span></div>`);
    }
    if (hold !== null && hold === f) {
      rows.push(`<div class="wrap"><span>Showing this link's chapter, <b>${esc(units[hold].label)}</b>.${own !== null ? ` Your bookmark is ${esc(units[own].label)}.` : ""}</span>
        <span class="fb-btns"><button type="button" data-act="back">${own !== null ? "Back to mine" : "Back to everything"}</button></span></div>`);
    } else if (f !== null) {
      rows.push(`<div class="wrap"><span>Your bookmark · <b>${esc(unitLabel(units[f]))}</b>. Nothing past it shows.</span>
        <span class="fb-btns"><button type="button" data-act="all">Catch up to Wade</button></span></div>`);
    }
    if (offer !== null && own !== null && offer > own) {
      rows.push(`<div class="wrap fb-offer"><span>This link was made at ${esc(units[offer].label)}. Your bookmark is ${esc(units[own].label)}.</span>
        <span class="fb-btns"><button type="button" data-act="keep">Keep mine</button><button type="button" data-act="move">Move to ${esc(units[offer].label)}</button></span></div>`);
    }
    if (!rows.length) return null;
    const b = document.createElement("div");
    b.className = "friend-banner";
    b.innerHTML = rows.join("");
    b.addEventListener("click", (ev) => {
      const act = ev.target.closest("[data-act]");
      if (!act) return;
      const a = act.dataset.act;
      if (a === "all") { setBookmark(null); dropUpto(); location.reload(); }
      if (a === "back") { store.del(HOLD_KEY, ses); dropUpto(); location.reload(); }
      if (a === "move") { setBookmark(offer); dropUpto(); location.reload(); }
      if (a === "keep") {
        store.del(OFFER_KEY, ses);
        dropUpto();
        act.closest(".fb-offer").remove();
        if (!b.children.length) b.remove();
      }
    });
    return b;
  }

  function header() {
    const here = document.body.dataset.page === "dispatch" ? "dispatches.html" : (location.pathname.split("/").pop() || "index.html");
    const hereNav = NAV.find(([href]) => href === here);
    const cur = (href) => (href === here ? ' aria-current="page"' : "");
    const nav = NAV.map(([href, label, , , group], i) =>
      (i && group !== NAV[i - 1][4] ? '<span class="nav-rule" aria-hidden="true"></span>' : "") +
      `<a href="${root}${href}"${cur(href)}>${label}</a>`).join("");
    const hz = DATA.meta.horizon, f = friendH();
    const at = f !== null ? units[f] : unitById[hz.id];
    const el = document.createElement("header");
    el.className = "site-head";
    el.innerHTML = `<div class="wrap head-row">
      <a class="masthead" href="${root}index.html"><span class="sigil-mark" aria-hidden="true"></span><span>${esc(DATA.meta.title)}</span></a>
      <nav class="nav" aria-label="Pages">${nav}</nav>
      <div class="head-tools">
        <button type="button" class="bookmark-btn" aria-haspopup="dialog" aria-expanded="false" title="Reading along?">
          ${icon("bookmark")}<span class="bm-at">${esc(at.short)}</span>${f !== null ? '<span class="bm-you">you</span>' : ""}</button>
        <button type="button" class="menu-btn" aria-label="Open the menu" aria-expanded="false">
          <span class="menu-here">${hereNav ? esc(hereNav[1]) : ""}</span>${icon("menu")}</button>
      </div></div>
      <div class="bookmark-pop" role="dialog" aria-label="Your bookmark" hidden>
        <p class="bp-line">${bookmarkLine()}</p>
        <label class="bp-label" for="friend-select">Reading along? Set your own bookmark and everything past it stays hidden.</label>
        ${friendSelect("friend-select")}${copyBtn()}
      </div>`;
    document.body.prepend(el);
    wireFriend(el.querySelector("#friend-select"));
    wireCopy(el.querySelector(".bookmark-pop"));

    const pop = el.querySelector(".bookmark-pop"), bmb = el.querySelector(".bookmark-btn");
    const closePop = () => { pop.hidden = true; bmb.setAttribute("aria-expanded", "false"); };
    bmb.addEventListener("click", (ev) => {
      ev.stopPropagation();
      pop.hidden = !pop.hidden;
      bmb.setAttribute("aria-expanded", String(!pop.hidden));
      if (!pop.hidden) pop.querySelector("select").focus();
    });
    document.addEventListener("click", (ev) => { if (!pop.hidden && !pop.contains(ev.target)) closePop(); });
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") closePop(); });

    // The phone menu: every page as a large row with a line of what it holds, except a group,
    // which is one row of tiles under its own heading.
    let rows = "";
    for (let i = 0; i < NAV.length;) {
      const [href, label, ic, desc, group] = NAV[i];
      if (!group) {
        rows += `<a href="${root}${href}"${cur(href)} style="--i:${i}">
          <span class="menu-ico">${icon(ic)}</span><span class="menu-txt"><b>${label}</b><span>${desc}</span></span></a>`;
        i++;
        continue;
      }
      let j = i;
      while (j < NAV.length && NAV[j][4] === group) j++;
      rows += `<div class="menu-group" role="group" aria-label="${GROUPS[group][0]}">
        <p class="menu-group-head" aria-hidden="true" style="--i:${i}"><span>${GROUPS[group][0]}</span><span>${GROUPS[group][1]}</span></p>
        <div class="menu-tiles">${NAV.slice(i, j).map(([h, l, c], k) =>
          `<a class="menu-tile" href="${root}${h}"${cur(h)} style="--i:${i + k}">
            <span class="menu-ico">${icon(c)}</span><b>${l}</b></a>`).join("")}</div></div>`;
      i = j;
    }
    const menu = document.createElement("div");
    menu.className = "menu-sheet";
    menu.hidden = true;
    menu.setAttribute("role", "dialog");
    menu.setAttribute("aria-modal", "true");
    menu.setAttribute("aria-label", "Pages");
    menu.innerHTML = `<div class="menu-inner">
      <div class="menu-top"><span class="masthead"><span class="sigil-mark" aria-hidden="true"></span>${esc(DATA.meta.title)}</span>
        <button type="button" class="icon-btn menu-close" aria-label="Close the menu">${icon("close")}</button></div>
      <nav class="menu-list" aria-label="Pages">${rows}</nav>
      <div class="menu-bookmark"><p class="bp-line">${bookmarkLine()}</p>
        <label class="bp-label" for="friend-select-m">Reading along? Set your bookmark:</label>${friendSelect("friend-select-m")}${copyBtn()}</div>
    </div>`;
    document.body.append(menu);
    wireFriend(menu.querySelector("#friend-select-m"));
    wireCopy(menu.querySelector(".menu-bookmark"));
    const mb = el.querySelector(".menu-btn");
    const openMenu = () => {
      menu.hidden = false; document.documentElement.classList.add("locked");
      requestAnimationFrame(() => menu.classList.add("open"));
      mb.setAttribute("aria-expanded", "true");
      menu.querySelector(".menu-close").focus();
    };
    const closeMenu = () => {
      menu.classList.remove("open"); document.documentElement.classList.remove("locked");
      mb.setAttribute("aria-expanded", "false");
      setTimeout(() => { menu.hidden = true; }, reducedMotion ? 0 : 260);
    };
    mb.addEventListener("click", openMenu);
    menu.querySelector(".menu-close").addEventListener("click", closeMenu);
    menu.addEventListener("click", (ev) => { if (ev.target === menu) closeMenu(); });
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !menu.hidden && menu.isConnected) closeMenu(); });

    const b = banner();
    if (b) el.after(b);
  }

  function footer() {
    const hz = DATA.meta.horizon;
    const el = document.createElement("footer");
    el.className = "site-foot";
    el.innerHTML = `<div class="wrap">
      <div class="meta"><nav class="foot-nav" aria-label="Pages">${NAV.map(([href, label]) => `<a href="${root}${href}">${label}</a>`).join("")}</nav>
        Spoilers through ${esc(hz.book)}, ${esc(friendH() === null && !asking ? unitLabel(unitById[hz.id]) : unitById[hz.id].label)}.<br>
        Kept by Wade's ardent in the Palanaeum. <a href="${root}feed.xml">Follow the feed</a></div></div>`;
    document.body.append(el);
  }
  // the header, the menu, the banner and the footer, drawn again for a new answer
  function chrome() {
    document.querySelectorAll("body > .site-head, body > .friend-banner, body > .menu-sheet, body > .site-foot").forEach((n) => n.remove());
    header();
    footer();
  }

  // ------------------------------------------------------------ the question
  // P.askFirst(draw): a page that turns the question on calls this before it draws anything.
  // When the browser hasn't been asked (and holds no bookmark), the page shows its header and a
  // dialog, "How far have you read?", and draws only once it's answered, with no reload. It
  // closes only on one of its two answers; focus stays inside it. opts.host: the element it's
  // centred on (the page's stage), else the window. The call is all a page needs to turn the
  // question on; data-ask on its body also keeps titles out of the chrome before the call.
  function askFirst(draw, opts = {}) {
    if (!needsAsk()) { draw(); return; }
    if (!asking) { asking = true; document.body.classList.add("asking"); chrome(); }
    const hz = unitById[DATA.meta.horizon.id];
    const el = document.createElement("div");
    // opts.inline: the question sits in the page (Home's opening) instead of over it
    const inline = opts.inline || null;
    el.className = inline ? "ask ask-inline" : "ask";
    el.setAttribute("role", inline ? "region" : "dialog");
    if (!inline) el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "ask-h");
    el.setAttribute("aria-describedby", "ask-p");
    el.innerHTML = `<div class="ask-box"><div class="ask-panel">
      <h2 id="ask-h">How far have you read?</h2>
      <p id="ask-p">This site follows Wade's first read of ${esc(DATA.meta.horizon.book)}, now at ${esc(hz.label)}. Set your own bookmark and nothing past it shows, on any page.</p>
      <label class="bp-label" for="ask-sel">Your bookmark</label>
      <select id="ask-sel" class="friend-select"><option value="" selected disabled>Choose a chapter</option>${units.slice(0, -1).map((u) => `<option value="${u.h}">${esc(u.label)}</option>`).join("")}</select>
      <div class="ask-btns"><button type="button" class="cta ghost" id="ask-set">Set my bookmark</button>
        <button type="button" class="cta" id="ask-all">Show everything up to ${esc(hz.label)}</button></div>
    </div></div>`;
    const place = () => {
      if (!opts.host) return;
      const r = opts.host.getBoundingClientRect();
      el.style.setProperty("--ask-top", `${Math.max(0, r.top)}px`);
      el.style.setProperty("--ask-h", `${Math.min(innerHeight, r.bottom) - Math.max(0, r.top)}px`);
    };
    const others = inline ? [] : [...document.body.children];
    others.forEach((n) => { n.inert = true; });
    if (inline) inline.append(el); else document.body.append(el);
    place();
    addEventListener("resize", place);
    const sel = el.querySelector("#ask-sel"), set = el.querySelector("#ask-set"), all = el.querySelector("#ask-all");
    const stops = [sel, set, all];
    const onKey = (ev) => {
      if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); return; }
      if (ev.key !== "Tab") return;
      const i = stops.indexOf(document.activeElement);
      ev.preventDefault();
      stops[(i + (ev.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
    };
    const hold = (ev) => { if (!el.contains(ev.target)) all.focus(); };
    if (!inline) {
      document.addEventListener("keydown", onKey, true);
      document.addEventListener("focusin", hold);
    }
    sel.addEventListener("change", () => sel.classList.remove("want"));
    const answer = (h) => {
      setBookmark(h);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", hold);
      removeEventListener("resize", place);
      el.remove();
      others.forEach((n) => { n.inert = false; });
      asking = false;
      document.body.classList.remove("asking");
      chrome();
      draw();
    };
    set.addEventListener("click", () => {
      if (sel.value === "") { sel.classList.add("want"); sel.focus(); return; }
      answer(Number(sel.value));
    });
    all.addEventListener("click", () => answer(null));
    if (!inline) all.focus({ preventScroll: true });
  }

  function markNew() {
    document.querySelectorAll("[data-new]").forEach((n) => n.classList.add("is-new"));
  }

  // ------------------------------------------------------------ sigils
  // A glass sphere with the entry's initials: round for people and creatures, cut square for
  // groups and peoples, a lozenge for places and everything else. Lit if a viewpoint.
  let sid = 0;
  function sigil(e, opts = {}) {
    const size = opts.size || 64, h = opts.h ?? limit();
    const c = opts.color || entColor(e, h), lit = isPov(e.id, h), id = `sg${(sid += 1)}`;
    const words = e.name.replace(/^The /, "").split(/[\s-]+/).filter(Boolean);
    const ini = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0][0]).toUpperCase();
    const shape = ["person", "spren", "creature"].includes(e.kind) ? "c" : ["group", "people"].includes(e.kind) ? "s" : "d";
    const body = shape === "c" ? `<circle r="40"/>` : shape === "s" ? `<rect x="-36" y="-36" width="72" height="72" rx="14"/>` : `<rect x="-33" y="-33" width="66" height="66" rx="10" transform="rotate(45)"/>`;
    return `<svg class="sigil${lit ? " lit" : ""}" viewBox="-50 -50 100 100" width="${size}" height="${size}" aria-hidden="true">
      <defs><radialGradient id="${id}" cx="36%" cy="30%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity="${lit ? 0.95 : 0.5}"/>
        <stop offset=".32" stop-color="${c}" stop-opacity="${lit ? 0.95 : 0.55}"/><stop offset="1" stop-color="#0b1017" stop-opacity=".9"/></radialGradient></defs>
      ${lit ? `<circle class="sigil-halo" r="48" fill="${c}" opacity=".22"/>` : ""}
      <g fill="url(#${id})" stroke="${c}" stroke-opacity=".75" stroke-width="1.5">${body}</g>
      <text y="${ini.length > 1 ? 9 : 10}" text-anchor="middle" font-size="${ini.length > 1 ? 27 : 32}">${esc(ini)}</text></svg>`;
  }

  // ------------------------------------------------------------ faces from the page (V.4)
  // A person's portrait at chapter h: their latest painted one due at or before the earlier of h
  // and the reader's bookmark, or null before their first. `painted` (the due units with a file
  // in assets/faces/) is in the data only while site.toml's `portraits` is on, so with it off
  // this is always null and no page ever asks for a portrait.
  // The reader's own switch (opt-in, 2026-12-04): the portraits are guesses where the book is
  // silent, so each reader turns them on in the sheet's Show tab, and the choice is kept in this
  // browser. ?portraits=1 turns them on for the visit only; a link never changes the stored choice.
  // While a reader's switch is off, faceAt is null for them and no portrait is fetched.
  const FACES_KEY = "palanaeum.portraits";
  let facesVisit = new URLSearchParams(location.search).get("portraits") === "1";
  const facesOn = () => !!(DATA && DATA.meta.portraits) && (facesVisit || store.get(FACES_KEY) === "1");
  function setFaces(on) { facesVisit = false; if (on) store.set(FACES_KEY, "1"); else store.del(FACES_KEY); }
  function faceAt(id, h) {
    const e = entityById[id], hs = facesOn() && e && e.painted;
    if (!hs) return null;
    const lim = Math.min(h, limit());
    let at = null;
    for (const x of hs) if (x <= lim) at = x;
    return at === null ? null : { h: at, src: `${root}assets/faces/${id}-${units[at].id.replace(/:/g, "-")}.webp` };
  }
  // a round portrait (a card's head), or "" when there's none, so the caller keeps its sigil
  function portrait(e, opts = {}) {
    const h = opts.h ?? limit(), f = faceAt(e.id, h);
    if (!f) return "";
    const size = opts.size || 64;
    return `<img class="face${isPov(e.id, h) ? " lit" : ""}" src="${esc(f.src)}" width="${size}" height="${size}" alt="" decoding="async" style="--c:${opts.color || entColor(e, h)}">`;
  }

  // segmented switches (Off · On and the like): a .uf-seg of radio buttons; arrow keys move along.
  // seg(el, on) wires el's buttons and calls on(v) on a choice; it returns set(v), which shows v
  // without calling on.
  function seg(el, on) {
    const btns = [...el.querySelectorAll("button")];
    const set = (v) => btns.forEach((b) => { const yes = b.dataset.v === v; b.setAttribute("aria-checked", String(yes)); b.tabIndex = yes ? 0 : -1; });
    set((btns.find((b) => b.getAttribute("aria-checked") === "true") || btns[0]).dataset.v);
    btns.forEach((b, i) => {
      b.addEventListener("click", (ev) => { ev.stopPropagation(); set(b.dataset.v); on(b.dataset.v); });
      b.addEventListener("keydown", (ev) => {
        const d = ev.key === "ArrowRight" || ev.key === "ArrowDown" ? 1 : ev.key === "ArrowLeft" || ev.key === "ArrowUp" ? -1 : 0;
        if (!d) return;
        ev.preventDefault();
        ev.stopPropagation();
        const nb = btns[(i + d + btns.length) % btns.length];
        nb.focus();
        nb.click();
      });
    });
    return set;
  }
  // Faces from the pages: Off · On, the reader's one switch, drawn into host on any page that
  // shows portraits (The Unfolding's Show tab, the Codex's controls); a tap on any copy is the
  // same stored choice. Shown only while the portraits are published, else host stays hidden.
  // opts.id names its parts (<id>-h, <id>-sw), opts.tag is the heading's element, opts.cls the
  // switch's extra class; opts.onChange(on) runs after the choice is stored.
  function facesSwitch(host, opts = {}) {
    if (!host || !(DATA && DATA.meta.portraits)) { if (host) host.hidden = true; return null; }
    const id = opts.id || "faces", tag = opts.tag || "h2";
    host.innerHTML = `<${tag} id="${id}-h">Faces from the pages</${tag}>
          <div class="uf-seg${opts.cls ? ` ${opts.cls}` : ""}" id="${id}-sw" role="radiogroup" aria-labelledby="${id}-h">
            <button type="button" role="radio" data-v="off" aria-checked="true">Off</button><button type="button" role="radio" data-v="on" aria-checked="false">On</button></div>`;
    host.hidden = false;
    const set = seg(host.querySelector(".uf-seg"), (v) => { setFaces(v === "on"); if (opts.onChange) opts.onChange(v === "on"); });
    set(facesOn() ? "on" : "off");
    return set;
  }
  // the portraits' credit, from site.toml, with where this page's switch is; "" while unpublished
  const facesCredit = (where) => (DATA && DATA.meta.portraits && DATA.meta.portraits.credit
    ? `${DATA.meta.portraits.credit} They're off until you turn on Faces from the pages, ${where}.` : "");

  // ------------------------------------------------------------ the profile of a codex entry
  // Lazy per-DATA indexes built per collection on first use so tiesOf/pairOf/storyOf/interactionsAt/
  // placesAt/onStageAt/wordOf run in O(degree) without paying upfront index costs for unused tables.
  let _idxData = null, _relByEnt = null, _impByEnt = null, _relIdx = null;
  let _ixByH = null, _ixByEnt = null, _ixByPlace = null, _povByEnt = null, _unitsByPlace = null, _saidIdx = null;
  function checkIdx() {
    if (_idxData !== DATA) {
      _idxData = DATA;
      _relByEnt = _impByEnt = _relIdx = _ixByH = _ixByEnt = _ixByPlace = _povByEnt = _unitsByPlace = _saidIdx = null;
    }
  }
  function getRelByEnt() {
    checkIdx();
    if (_relByEnt) return _relByEnt;
    const tbl = _relByEnt = Object.create(null);
    const rels = DATA ? DATA.relations || [] : [];
    for (let i = 0; i < rels.length; i++) {
      const r = rels[i], a = r.from, b = r.to;
      if (entityById[a] && entityById[b]) {
        (tbl[a] || (tbl[a] = [])).push(r);
        if (b !== a) (tbl[b] || (tbl[b] = [])).push(r);
      }
    }
    return tbl;
  }
  function getImpByEnt() {
    checkIdx();
    if (_impByEnt) return _impByEnt;
    const tbl = _impByEnt = Object.create(null);
    const imps = DATA ? DATA.implied || [] : [];
    for (let i = 0; i < imps.length; i++) {
      const r = imps[i], a = r.from, b = r.to;
      if (entityById[a] && entityById[b]) {
        (tbl[a] || (tbl[a] = [])).push(r);
        if (b !== a) (tbl[b] || (tbl[b] = [])).push(r);
      }
    }
    return tbl;
  }
  function getRelIdx() {
    checkIdx();
    if (_relIdx) return _relIdx;
    _relIdx = new Map();
    const rels = DATA ? DATA.relations || [] : [];
    for (let i = 0; i < rels.length; i++) _relIdx.set(rels[i], i);
    return _relIdx;
  }
  function getIxByH() {
    checkIdx();
    if (_ixByH) return _ixByH;
    const tbl = _ixByH = [];
    const ixs = DATA ? DATA.interactions || [] : [];
    for (let i = 0; i < ixs.length; i++) {
      const x = ixs[i];
      if (entityById[x.from] && entityById[x.to]) (tbl[x.h] || (tbl[x.h] = [])).push(x);
    }
    return tbl;
  }
  function getIxByEnt() {
    checkIdx();
    if (_ixByEnt) return _ixByEnt;
    const tbl = _ixByEnt = Object.create(null);
    const ixs = DATA ? DATA.interactions || [] : [];
    for (let i = 0; i < ixs.length; i++) {
      const x = ixs[i], a = x.from, b = x.to;
      if (entityById[a] && entityById[b]) {
        (tbl[a] || (tbl[a] = [])).push(x);
        if (b !== a) (tbl[b] || (tbl[b] = [])).push(x);
      }
    }
    return tbl;
  }
  function getIxByPlace() {
    checkIdx();
    if (_ixByPlace) return _ixByPlace;
    const tbl = _ixByPlace = Object.create(null);
    const ixs = DATA ? DATA.interactions || [] : [];
    for (let i = 0; i < ixs.length; i++) {
      const x = ixs[i];
      if (x.place && entityById[x.from] && entityById[x.to]) (tbl[x.place] || (tbl[x.place] = [])).push(x);
    }
    return tbl;
  }
  function getPovByEnt() {
    checkIdx();
    if (_povByEnt) return _povByEnt;
    const tbl = _povByEnt = Object.create(null);
    for (let i = 0; i < units.length; i++) {
      const u = units[i], pv = u.pov || [];
      for (let j = 0; j < pv.length; j++) (tbl[pv[j]] || (tbl[pv[j]] = [])).push(u.h);
    }
    return tbl;
  }
  function getUnitsByPlace() {
    checkIdx();
    if (_unitsByPlace) return _unitsByPlace;
    const tbl = _unitsByPlace = Object.create(null);
    for (let i = 0; i < units.length; i++) {
      const u = units[i], st = u.setting || [];
      for (let j = 0; j < st.length; j++) (tbl[st[j]] || (tbl[st[j]] = [])).push(u);
    }
    return tbl;
  }
  function getSaidIdx() {
    checkIdx();
    if (_saidIdx) return _saidIdx;
    const bySpeaker = Object.create(null), rows = [];
    const rels = DATA ? DATA.relations || [] : [];
    for (let i = 0; i < rels.length; i++) {
      const r = rels[i];
      if (r.basis === "said" && r.said_by) {
        rows.push(r);
        (bySpeaker[r.said_by] || (bySpeaker[r.said_by] = [])).push([r, i]);
      }
    }
    _saidIdx = { bySpeaker, rows };
    return _saidIdx;
  }

  // Stated ties first; with { implied: true }, then the family ties that follow from them.
  function tiesOf(id, h, opts = {}) {
    const out = [];
    const rs = getRelByEnt()[id];
    if (rs) {
      for (let i = 0; i < rs.length; i++) {
        const r = rs[i];
        if (r.h <= h && entityById[r.from].h <= h && entityById[r.to].h <= h) out.push(r);
      }
    }
    if (opts.implied && DATA && DATA.implied && DATA.implied.length) {
      const im = getImpByEnt()[id];
      if (im) {
        for (let i = 0; i < im.length; i++) {
          const r = im[i];
          if (r.h <= h && entityById[r.from].h <= h && entityById[r.to].h <= h) out.push(r);
        }
      }
    }
    return out;
  }
  const stated = (ties) => ties.filter((r) => r.basis !== "follows").length;
  // who interacts with whom on the page in unit h, in file order (codex/interactions.toml);
  // only units whose sweep is done have any
  const interactionsAt = (h) => (getIxByH()[h] || []).slice();
  // Between two names at h (never past limit()): null if either isn't met by then; else
  // { ties }, every stated row between them, member marks included, in the order web.js merges a
  // pair's ties (family, hostile, command, support, other), then file order; { implied }, the
  // family ties that follow from those, only where no stated family tie joins them; and
  // { meets }, what has passed between them on the page: [{ h, rows }] by unit in book order,
  // each unit's rows in file order. Worked out on the page, so a friend's comes from their own h.
  const PAIR_ORDER = ["family", "hostile", "command", "support", "other"];
  const PAIR_RANK = Object.fromEntries(PAIR_ORDER.map((k, i) => [k, i]));
  function pairOf(a, b, h) {
    h = Math.min(h, limit());
    const ea = entityById[a], eb = entityById[b];
    if (!ea || !eb || a === b || ea.h > h || eb.h > h) return null;
    const between = (r) => (r.from === a && r.to === b) || (r.from === b && r.to === a);
    const relIdx = getRelIdx();
    const rawTies = (getRelByEnt()[a] || []).filter((r) => r.h <= h && between(r));
    const ties = rawTies
      .sort((x, y) => (PAIR_RANK[x.type] ?? -1) - (PAIR_RANK[y.type] ?? -1) || relIdx.get(x) - relIdx.get(y));
    const implied = ties.some((r) => r.type === "family") || !(DATA && DATA.implied && DATA.implied.length)
      ? [] : (getImpByEnt()[a] || []).filter((r) => r.h <= h && between(r));
    const meets = [];
    const byH = new Map();
    const ixs = getIxByEnt()[a] || [];
    for (let i = 0; i < ixs.length; i++) {
      const x = ixs[i];
      if (x.h > h || !between(x)) continue;
      let m = byH.get(x.h);
      if (!m) { m = { h: x.h, rows: [] }; byH.set(x.h, m); meets.push(m); }
      m.rows.push(x);
    }
    meets.sort((x, y) => x.h - y.h);
    return { a, b, ties, implied, meets };
  }
  // whether anything joins a pair: a tie, stated or implied, or a meeting on the page
  const joined = (p) => !!p && (p.ties.length + p.implied.length + p.meets.length) > 0;

  // According to whom (playbooks/unfolding/according-to-whom.md, W.2). A said tie's said_by is a
  // codex id or a voice (playbooks/conventions.md → Voices). speakersAt(h): everyone with a said
  // tie cited at or before h (never past limit()), as { id, name, voice }: codex names first,
  // by name, then voices, by name; never ranked or counted. wordOf(s, h): that speaker's said
  // ties up to h, in the order cited (file order within a unit).
  const said = (h) => { const lim = Math.min(h, limit()); return getSaidIdx().rows.filter((r) => r.h <= lim); };
  function speakersAt(h) {
    const ids = [...new Set(said(h).map((r) => r.said_by))];
    const byName = (a, b) => a.name.localeCompare(b.name);
    const all = ids.map((s) => ({ id: s, name: entName(s), voice: !entityById[s] }));
    return all.filter((s) => !s.voice).sort(byName).concat(all.filter((s) => s.voice).sort(byName));
  }
  function wordOf(s, h) {
    const lim = Math.min(h, limit());
    const rows = getSaidIdx().bySpeaker[s];
    if (!rows) return [];
    return rows.filter(([r]) => r.h <= lim).sort((x, y) => x[0].h - y[0].h || x[1] - y[1]).map((x) => x[0]);
  }

  // Places (playbooks/unfolding/places.md, P.1). A unit's setting is where its journal files it,
  // not where everyone in it is; an interaction's place is its row's own, or its unit's one
  // setting (the build fills it in). placesAt(h): the places with a unit set there at or before h
  // (never past limit()), as { id, name, first } (first: the first unit set there), by name.
  // onStageAt(id, h): the units set there up to h, their viewpoints, the interactions placed there,
  // and names: everyone in those interactions, then the viewpoints, by name. Nothing here says
  // where anyone is now.
  const sortName = (n) => n.replace(/^the /i, "");
  const byPlaceName = (a, b) => sortName(entName(a)).localeCompare(sortName(entName(b)));
  function placesAt(h) {
    h = Math.min(h, limit());
    const first = new Map(), tbl = getUnitsByPlace();
    for (const id in tbl) {
      const e = entityById[id];
      if (!e || e.h > h) continue;
      const us = tbl[id];
      if (us[0].h <= h) first.set(id, us[0]);
    }
    return [...first.keys()].sort(byPlaceName).map((id) => ({ id, name: entName(id), first: first.get(id) }));
  }
  function onStageAt(id, h) {
    h = Math.min(h, limit());
    const e = entityById[id];
    if (!e || e.h > h) return null;
    const allSet = getUnitsByPlace()[id];
    if (!allSet) return null;
    const set = allSet.filter((u) => u.h <= h);
    if (!set.length) return null;
    const ok = (x) => entityById[x] && entityById[x].h <= h;
    const povs = [...new Set(set.flatMap((u) => u.pov || []))].filter(ok).sort(byPlaceName);
    const meets = (getIxByPlace()[id] || []).filter((x) => x.h <= h && ok(x.from) && ok(x.to));
    const met = [...new Set(meets.flatMap((x) => [x.from, x.to]))].sort(byPlaceName);
    const names = met.concat(povs.filter((p) => !met.includes(p)));
    return { id, units: set, povs, interactions: meets, names };
  }

  // The parts reached by h (never past limit()), in book order, as { name, first, last }: the
  // units' own part, or "Before Part One" for the units before any part, as POV Lines words it;
  // first and last are the first and the last unit read in it (parts-on-the-dock.md, D.1).
  function partsAt(h) {
    h = Math.min(h, limit());
    const out = [];
    units.forEach((u) => {
      if (u.h > h) return;
      const name = u.part || "Before Part One", p = out[out.length - 1];
      if (p && p.name === name) p.last = u;
      else out.push({ name, first: u, last: u });
    });
    return out;
  }
  // New since (playbooks/unfolding/new-since.md, N.1): what's first on record after unit h0, up to
  // h (never past limit()); null when h0 isn't before h. New means first: a name at the unit it's
  // first met in (names: { id, h }), a tie at the unit it goes on the map, its cite or its later
  // end's first unit (ties, then member marks apart, as the rows themselves). raised: pairs whose
  // best footing at h0 was said, or followed from family lines, and is seen at h, as { a, b, was,
  // tie } (tie: the first seen row). touched: ids met by h0 with a new tie or member mark. Lists
  // are by unit, then by name; ties in file order within a unit.
  const FOOTING = { seen: 3, said: 2, follows: 1 };
  function sinceAt(h0, h) {
    h = Math.min(h, limit());
    if (!DATA || !(h0 >= 0) || h0 >= h) return null;
    const on = (r) => { const a = entityById[r.from], b = entityById[r.to]; return a && b ? Math.max(r.h, a.h, b.h) : Infinity; };
    const byName = (a, b) => a.h - b.h || entName(a.id).localeCompare(entName(b.id));
    const names = entities.filter((e) => e.h > h0 && e.h <= h).map((e) => ({ id: e.id, h: e.h })).sort(byName);
    const fresh = DATA.relations.map((r, i) => [r, i]).filter(([r]) => { const t = on(r); return t > h0 && t <= h; })
      .sort((x, y) => on(x[0]) - on(y[0]) || x[1] - y[1]).map((x) => x[0]);
    const ties = fresh.filter((r) => !r.member), members = fresh.filter((r) => r.member);
    const touched = [...new Set(fresh.flatMap((r) => [r.from, r.to]))].filter((id) => entityById[id].h <= h0)
      .map((id) => ({ id, h: entityById[id].h })).sort(byName).map((x) => x.id);
    // a pair's best footing at a unit, from its stated rows and the family ties that follow
    const best = (at) => {
      const m = new Map();
      DATA.relations.concat(DATA.implied || []).forEach((r) => {
        const f = FOOTING[r.basis];
        if (!f || on(r) > at) return;
        const k = [r.from, r.to].sort().join("|"), was = m.get(k);
        if (!was || f > was.f) m.set(k, { f, r });
      });
      return m;
    };
    const then = best(h0), now = best(h), raised = [];
    then.forEach((x, k) => {
      const y = now.get(k);
      if (x.f < FOOTING.seen && y && y.f === FOOTING.seen) { const [a, b] = k.split("|"); raised.push({ a, b, was: x.r.basis, tie: y.r }); }
    });
    return { from: h0, to: h, names, ties, members, raised, touched };
  }

  // A name's story so far (playbooks/unfolding/story-so-far.md, H.1): one row per unit, up to h
  // (never past limit()), in book order, for every unit the record holds anything about them in:
  // the unit they're first met in, the units the text names them in (the presence list), told
  // through their eyes, holding an interaction with them, where a tie of theirs is first cited
  // (member marks left out), or a dossier line is filed from ("Wade's read" left out). Each row
  // is { unit, mark: "eyes" | "page" | "named", met, ties, lines, stop }: the strongest mark
  // that's true (never a count), the interactions in file order, the ties in file order, the
  // lines in the dossier's order, and whether Follow stops there (a mark stronger than named,
  // or a tie or a line). Read from the page's data as built; nothing new is filed.
  function storyOf(id, h) {
    h = Math.min(h, limit());
    const e = entityById[id];
    if (!e || e.h > h) return [];
    const povByEnt = getPovByEnt(), ixByEnt = getIxByEnt();
    const rows = new Map();
    const row = (uh) => {
      if (!rows.has(uh)) rows.set(uh, { unit: units[uh], mark: "named", met: [], ties: [], lines: [], stop: false });
      return rows.get(uh);
    };
    row(e.h);
    const eUnits = e.units || [];
    for (let i = 0; i < eUnits.length; i++) { const u = unitById[eUnits[i]]; if (u && u.h <= h) row(u.h); }
    const eyes = new Set();
    const povs = povByEnt[id];
    if (povs) {
      for (let i = 0; i < povs.length; i++) {
        if (povs[i] > h) break;
        eyes.add(povs[i]);
        row(povs[i]);
      }
    }
    const ixs = ixByEnt[id];
    if (ixs) {
      for (let i = 0; i < ixs.length; i++) {
        const x = ixs[i];
        if (x.h <= h) row(x.h).met.push(x);
      }
    }
    const ts = tiesOf(id, h);
    for (let i = 0; i < ts.length; i++) { const r = ts[i]; if (!r.member) row(r.h).ties.push(r); }
    const secs = e.sections || [];
    for (let i = 0; i < secs.length; i++) {
      const s = secs[i];
      if (s.title === "Wade's read") continue;
      for (let j = 0; j < s.items.length; j++) { const it = s.items[j]; if (it.h !== null && it.h !== undefined && it.h <= h) row(it.h).lines.push(it); }
    }
    return [...rows.keys()].sort((a, b) => a - b).map((uh) => {
      const r = rows.get(uh);
      r.mark = eyes.has(uh) ? "eyes" : r.met.length ? "page" : "named";
      r.stop = r.mark !== "named" || r.ties.length > 0 || r.lines.length > 0;
      return r;
    });
  }
  // Exact O(1)-amortised short-circuit equivalents of storyOf(id, h).length >= 2 and
  // storyOf(id, h).filter(r => r.stop).length >= 2, avoiding building getIxByEnt() unless needed.
  function hasStoryAt(id, h) {
    h = Math.min(h, limit());
    const e = entityById[id];
    if (!e || e.h > h) return false;
    const firstH = e.h;
    const eUnits = e.units || [];
    for (let i = 0; i < eUnits.length; i++) { const u = unitById[eUnits[i]]; if (u && u.h <= h && u.h !== firstH) return true; }
    const povs = getPovByEnt()[id];
    if (povs) for (let i = 0; i < povs.length; i++) { if (povs[i] > h) break; if (povs[i] !== firstH) return true; }
    const rs = getRelByEnt()[id];
    if (rs) for (let i = 0; i < rs.length; i++) {
      const r = rs[i];
      if (!r.member && r.h <= h && r.h !== firstH && entityById[r.from].h <= h && entityById[r.to].h <= h) return true;
    }
    const secs = e.sections || [];
    for (let i = 0; i < secs.length; i++) {
      const s = secs[i];
      if (s.title === "Wade's read") continue;
      for (let j = 0; j < s.items.length; j++) { const it = s.items[j]; if (it.h !== null && it.h !== undefined && it.h <= h && it.h !== firstH) return true; }
    }
    const ixs = getIxByEnt()[id];
    if (ixs) for (let i = 0; i < ixs.length; i++) if (ixs[i].h <= h && ixs[i].h !== firstH) return true;
    return false;
  }
  function hasTwoStopsAt(id, h) {
    h = Math.min(h, limit());
    const e = entityById[id];
    if (!e || e.h > h) return false;
    let s1 = -1;
    const povs = getPovByEnt()[id];
    if (povs) for (let i = 0; i < povs.length; i++) {
      const uh = povs[i];
      if (uh > h) break;
      if (s1 === -1) s1 = uh; else if (uh !== s1) return true;
    }
    const rs = getRelByEnt()[id];
    if (rs) for (let i = 0; i < rs.length; i++) {
      const r = rs[i];
      if (!r.member && r.h <= h && entityById[r.from].h <= h && entityById[r.to].h <= h) {
        if (s1 === -1) s1 = r.h; else if (r.h !== s1) return true;
      }
    }
    const secs = e.sections || [];
    for (let i = 0; i < secs.length; i++) {
      const s = secs[i];
      if (s.title === "Wade's read") continue;
      for (let j = 0; j < s.items.length; j++) {
        const it = s.items[j];
        if (it.h !== null && it.h !== undefined && it.h <= h) {
          if (s1 === -1) s1 = it.h; else if (it.h !== s1) return true;
        }
      }
    }
    const ixs = getIxByEnt()[id];
    if (ixs) for (let i = 0; i < ixs.length; i++) {
      const uh = ixs[i].h;
      if (uh <= h) { if (s1 === -1) s1 = uh; else if (uh !== s1) return true; }
    }
    return false;
  }

  // The few words on how a tie is known: "says Adolin", "Wade's reading", "through Gavilar".
  // { long: true } spells out the lines a derived tie follows from, with their chapters.
  function basisNote(r, opts = {}) {
    // said_by is a codex id, shown by its name, or a voice from the conventions, shown as it is
    if (r.basis === "said") return r.said_by ? `says ${esc(entName(r.said_by))}` : "";
    if (r.basis !== "follows") return esc((BASES[r.basis] || {}).note || "");
    if (opts.long) {
      return `follows from ${r.via.map((v) => `${esc(entName(v.from))} &amp; ${esc(entName(v.to))}, ${esc(v.label)} (${esc(unitLabel(unitById[v.cite], { short: true }))})`).join("; ")}`;
    }
    const between = [...new Set(r.via.flatMap((v) => [v.from, v.to]))].filter((x) => x !== r.from && x !== r.to);
    return `through ${between.map((x) => esc(entName(x))).join(" and ")}`;
  }

  // Everyone this entry is tied to, around it in a ring, grouped by kind of tie.
  function egoWeb(e, h, opts = {}) {
    const ties = tiesOf(e.id, h, { implied: true });
    if (!ties.length) return "";
    const order = Object.keys(TYPES);
    const others = [];
    ties.slice().sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type)).forEach((r) => {
      const o = r.from === e.id ? r.to : r.from;
      if (opts.only && !opts.only.has(o)) return;
      let slot = others.find((x) => x.id === o);
      if (!slot) others.push(slot = { id: o, rels: [] });
      slot.rels.push(r);
    });
    const n = others.length, R = n > 12 ? 148 : 128, W = 520, HH = 420;
    let lines = "", dots = "";
    others.forEach((o, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * R * 1.25, y = Math.sin(a) * R;
      o.rels.forEach((r, k) => {
        const off = (k - (o.rels.length - 1) / 2) * 14;
        const mx = x / 2 - Math.sin(a) * off, my = y / 2 + Math.cos(a) * off;
        const b = BASES[r.basis] || BASES.seen;
        lines += `<path d="M0,0Q${mx.toFixed(1)},${my.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}" stroke="${TYPES[r.type].hex}" stroke-dasharray="${b.dash || ""}"${b.faint ? ' stroke-width="1.2" stroke-opacity=".55"' : ""}><title>${esc(entName(o.id))}: ${esc(r.label)}</title></path>`;
      });
      const oe = entityById[o.id], c = entColor(oe, h);
      const right = Math.cos(a) >= -0.01, anchor = Math.abs(Math.cos(a)) < 0.2 ? "middle" : right ? "start" : "end";
      const tx = anchor === "middle" ? x : x + (right ? 13 : -13), ty = anchor === "middle" ? y + (y > 0 ? 24 : -15) : y + 4;
      const href = opts.link ? opts.link(o.id) : `${root}codex.html#${o.id}`;
      dots += `<a href="${href}" class="ego-node" data-id="${o.id}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${isPov(o.id, h) ? 8 : 6}" fill="${c}" ${isPov(o.id, h) ? 'class="lit"' : ""}/>
        <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anchor}">${esc(oe.name.replace(/^The /, ""))}</text></a>`;
    });
    return `<svg class="ego" viewBox="${-W / 2} ${-HH / 2} ${W} ${HH}" role="img" aria-label="${esc(e.name)} and everyone tied to them">
      <g class="ego-lines" fill="none" stroke-width="2" stroke-linecap="round">${lines}</g>
      <circle r="30" class="ego-core" fill="${entColor(e, h)}" opacity=".16"/>
      <g transform="translate(-26,-26)">${sigil(e, { size: 52, h }).replace("<svg ", '<svg x="0" y="0" ')}</g>
      <g class="ego-dots">${dots}</g></svg>`;
  }

  // One sphere per chapter read: lit where this entry is on the page, ringed where it's a viewpoint.
  function presence(e, h) {
    const shown = units.filter((u) => u.h <= h);
    const on = new Set(e.units || []);
    return `<div class="presence" role="list">${shown.map((u) => {
      const here = on.has(u.id), pov = u.pov.includes(e.id);
      return `<a role="listitem" href="${root}journal.html#${unitAnchor(u.id)}" class="pr${here ? " on" : ""}${pov ? " pov" : ""}${u.kind === "interlude" ? " il" : ""}"
        style="--c:${unitColor(u)}" title="${esc(unitLabel(u))}${pov ? ", through their eyes" : here ? "" : ", not on the page"}"><span>${esc(unitNumeral(u).replace(/^Prelude$/, "Pre").replace(/^Prologue$/, "Pro"))}</span></a>`;
    }).join("")}</div>`;
  }

  function profile(e, opts = {}) {
    const h = opts.h ?? limit();
    const first = unitById[e.first_seen.split("@")[0]];
    const ties = tiesOf(e.id, h, { implied: true });
    const drawn = stated(ties), more = ties.length - drawn;
    const onstage = (e.units || []).map((u) => unitById[u]).filter((u) => u && u.h <= h);
    const povN = units.filter((u) => u.h <= h && u.pov.includes(e.id)).length;
    const link = opts.link || ((id) => `${root}codex.html#${id}`);
    const sections = (e.sections || []).map((s) => {
      const body = renderSections([s], { h, skipTitles: true });
      if (!body) return "";
      const wade = /wade/i.test(s.title);
      return `<section class="pf-sec${wade ? " pf-wade" : ""}"><h2>${esc(s.title)}</h2><div class="prose">${body}</div></section>`;
    }).join("");
    const tieRows = ties.map((r) => {
      const other = r.from === e.id ? r.to : r.from;
      const who = basisNote(r);
      const u = unitById[r.cite];
      return `<li style="--c:${TYPES[r.type].hex}"${r.basis === "follows" ? ` title="${basisNote(r, { long: true })}"` : ""}><span class="tie-swatch ${r.basis}" title="${TYPES[r.type].label}"></span>
        <a class="tie-who" href="${link(other)}" data-id="${other}">${esc(entName(other))}</a>
        <span class="tie-what">${esc(r.label)}${who ? ` <span class="muted small">· ${who}</span>` : ""}</span>
        <a class="cite" href="${root}journal.html#${unitAnchor(r.cite)}">${esc(unitLabel(u, { short: true }))}</a></li>`;
    }).join("");
    const summary = summaryOf(e, h);
    // opts.face (the Codex): their portrait as of h in place of the sigil, when they have one
    const face = opts.face ? faceAt(e.id, h) : null;
    return `<div class="pf" style="--pc:${entColor(e, h)}">
      <header class="pf-hero">
        ${face ? `<figure class="pf-sigil pf-face" title="from the pages, as of ${esc(units[face.h].short)}">${portrait(e, { size: 96, h })}<figcaption>from the pages,<br>as of ${esc(units[face.h].short)}</figcaption></figure>`
          : `<div class="pf-sigil">${sigil(e, { size: 112, h })}</div>`}
        <div class="pf-id">
          <p class="pf-kind">${esc(FOLDERS[e.folder] || "")}${isPov(e.id, h) ? ' · <span class="pf-pov">a viewpoint</span>' : ""}${e.dossier ? "" : " · glossary entry"}</p>
          <h1 class="pf-name">${esc(e.name)}</h1>
          ${e.aka.length && friendH() === null ? `<p class="pf-aka">also ${e.aka.map(esc).join(", ")}</p>` : ""}
        </div>
      </header>
      ${summary ? `<p class="pf-summary">${summary}</p>` : ""}
      <div class="pf-stats">
        <div><b>${esc(first ? unitNumeral(first) : "")}</b><span>first met${first ? `, <a href="${root}journal.html#${unitAnchor(first.id)}">${esc(unitTitle(first))}</a>` : ""}</span></div>
        <div><b>${onstage.length}</b><span>chapter${onstage.length === 1 ? "" : "s"} on the page</span></div>
        <div><b>${drawn}</b><span>tie${drawn === 1 ? "" : "s"} drawn${more ? `, ${more} more implied` : ""}</span></div>
        <div><b>${povN}</b><span>through their eyes</span></div>
      </div>
      <section class="pf-sec"><h2>On the page</h2>${presence(e, h)}
        <p class="muted small">${DATA.meta.presence === "text" ? "Lit spheres are chapters whose text names this entry; ringed ones are told through their eyes." : "Lit spheres are chapters whose summary names this entry."}</p></section>
      ${ties.length ? `<section class="pf-sec pf-ties"><h2>Ties</h2><div class="pf-ties-grid">${egoWeb(e, h, { link })}<ul class="ties">${tieRows}</ul></div></section>` : ""}
      ${sections}
    </div>`;
  }

  // ------------------------------------------------------------ sheets (full-screen panels)
  function sheet(html, opts = {}) {
    const el = document.createElement("div");
    el.className = `sheet ${opts.cls || ""}`;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    if (opts.label) el.setAttribute("aria-label", opts.label);
    el.innerHTML = `<div class="sheet-panel"><div class="sheet-bar">${opts.bar || ""}<button type="button" class="icon-btn sheet-close" aria-label="Close">${icon("close")}</button></div>
      <div class="sheet-body">${html}</div></div>`;
    const prev = document.activeElement;
    const close = () => {
      el.classList.remove("open");
      document.documentElement.classList.remove("locked");
      document.removeEventListener("keydown", onKey);
      setTimeout(() => el.remove(), reducedMotion ? 0 : 280);
      if (prev && prev.focus) prev.focus({ preventScroll: true });
      if (opts.onClose) opts.onClose();
    };
    const onKey = (ev) => { if (ev.key === "Escape") close(); };
    el.addEventListener("click", (ev) => { if (ev.target === el) close(); });
    el.querySelector(".sheet-close").addEventListener("click", close);
    document.addEventListener("keydown", onKey);
    document.body.append(el);
    document.documentElement.classList.add("locked");
    requestAnimationFrame(() => el.classList.add("open"));
    el.querySelector(".sheet-close").focus({ preventScroll: true });
    el.close = close;
    return el;
  }

  function openProfile(id, opts = {}) {
    const e = entityById[id];
    if (!e) return null;
    const s = sheet(profile(e, opts), {
      cls: "sheet-profile", label: e.name,
      bar: `<a class="sheet-link" href="${root}codex.html#${id}">${icon("codex")}Open in the codex</a>`,
    });
    s.querySelector(".sheet-body").addEventListener("click", (ev) => {
      const a = ev.target.closest("[data-id]");
      if (!a || !opts.onPick) return;
      ev.preventDefault();
      s.close();
      opts.onPick(a.dataset.id);
    });
    return s;
  }

  function lightbox(src, alt) {
    const box = document.createElement("div");
    box.className = "lightbox";
    box.innerHTML = `<img src="${esc(src)}" alt="${esc(alt)}">`;
    box.addEventListener("click", () => box.remove());
    document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { box.remove(); document.removeEventListener("keydown", k); } });
    document.body.append(box);
  }

  // Confidence as a ring of light.
  function gauge(p, size = 96) {
    const r = 40, c = 2 * Math.PI * r;
    return `<svg class="gauge-ring" viewBox="-50 -50 100 100" width="${size}" height="${size}" role="img" aria-label="${p}% confident">
      <circle r="${r}" class="g-track"/><circle r="${r}" class="g-fill" stroke-dasharray="${(c * p / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90)"/>
      <text y="7" text-anchor="middle" class="g-num">${p}<tspan class="g-pct" dy="-9" font-size="12">%</tspan></text></svg>`;
  }

  // ------------------------------------------------------------ the reading edition's engravings
  // P.seal(kind, centre): a gold medallion, a ring of ticks and stars that turns very slowly (never
  // under reduced motion), with an engraved motif for its section at the centre, or `centre` (HTML,
  // such as Home's chapter numeral) in its place.
  const MOTIFS = {
    codex: "M-58 -34 Q-23 -44 0 -22 Q22 -44 58 -34 V41 Q25 32 0 54 Q-22 32 -58 41Z M0 -22V54 M-50 -44Q-21 -52 0 -29 Q21 -52 50 -44 M-47 -15 Q-26 -19 -11 -8 M-47 0Q-26 -4 -11 7 M-47 15Q-26 11 -11 22 M33 -18L38 -2L49 3L38 7L33 24L28 7L17 3L28 -2Z",
    journal: "M-49 55 Q-16 -5 56 -59 Q54 -5 24 10 L11 11 L15 16 Q1 32 -33 31 Q-34 -18 4 -38 L0 -21 L14 -43 Q39 -57 56 -59 M-31 29 Q19 6 56 -59 M-40 48 Q5 42 34 34 Q62 27 47 42 Q28 57 2 55",
    ledger: "M-65 0 Q0 -76 65 0 Q0 76 -65 0Z M-23 0A23 23 0 1 0 23 0 A23 23 0 1 0 -23 0 M0 -23 L5 -5 L19 0 L5 5 L0 23 L-5 5 L-19 0 L-5 -5Z M0 -68 V-46 M-35 -58L-22 -41 M35 -58L22 -41 M0 68 V46 M-35 58L-22 41 M35 58L22 41",
    chronicle: "M-43 -53H43 M-43 53H43 M-34 -48 C-34 14 34 -14 34 48H-34 C-34 -14 34 14 34 -48Z M-26 -29H26 M-26 42 Q0 16 26 42Z M0 7V25",
    dispatches: "M0 -62 L48 -12 L34 35 L0 62 L-34 35 L-48 -12Z M0 -62 L24 -11L0 62 L-24 -11Z M-48 -12 L0 -5 L48 -12 M-34 35 L0 -5 L34 35 M0 -62 V-5",
    ideas: "M-14 6A20 20 0 1 0 26 6A20 20 0 1 0 -14 6Z M-3 -2Q2 -10 11 -9 M-46 -40A9 9 0 1 0 -28 -40A9 9 0 1 0 -46 -40Z M38 -46A7 7 0 1 0 52 -46A7 7 0 1 0 38 -46Z M-50 44A6 6 0 1 0 -38 44A6 6 0 1 0 -50 44Z M34 48A10 10 0 1 0 54 48A10 10 0 1 0 34 48Z M-12 -6L-30 -33 M20 -10L39 -40 M-11 19L-38 40 M23 20L36 39 M-28 -42Q4 -58 38 -47 M-45 -2L-45 -18 M-53 -10L-37 -10",
    home: "M0 -38 A38 38 0 1 0 0.01 -38 Z M-20 -16 A24 24 0 0 1 2 -28 M0 -62 V-50 M0 50 V62 M-62 0 H-50 M50 0 H62 M-44 -44 L-36 -36 M44 44 L36 36 M44 -44 L36 -36 M-44 44 L-36 36",
  };
  function seal(kind, centre = "") {
    const ticks = Array.from({ length: 72 }, (_, i) => i);
    const ring = ticks.map((i) => `<path opacity="${i % 3 ? 0.4 : 1}" transform="rotate(${i * 5})" d="M0 -120v${i % 3 ? 4 : 10}"/>`).join("") +
      [77, 82, 105, 123, 145].map((r) => `<circle r="${r}" opacity=".56" stroke-width=".7"/>`).join("") +
      ticks.slice(0, 12).map((i) => `<g transform="rotate(${30 * i})"><path d="M0 -82L24 -103 L0 -91L-24 -103Z" opacity=".52"/><path fill="currentColor" d="M0 -${i % 3 ? 139 : 163} Q1 -126 6 -124 Q1 -123 0 -112Q-1 -123 -6 -124 Q-1 -126 0 -${i % 3 ? 139 : 163}"/><circle r="2" cx="35" cy="-132" fill="currentColor"/></g>`).join("");
    return `<div class="seal" aria-hidden="true"><svg viewBox="-170 -170 340 340" fill="none" stroke="currentColor"><g class="orbit">${ring}</g>
      <g opacity=".52" stroke-width=".7"><ellipse rx="166" ry="83" transform="rotate(-32)"/><ellipse rx="166" ry="83" transform="rotate(32)"/></g>
      ${centre ? "" : `<path d="${MOTIFS[kind] || MOTIFS.journal}" stroke-width="2" stroke-linejoin="round"/>`}</svg>${centre}</div>`;
  }
  // P.mast(kind, title, sub, opts): a page's head on the long horizon, its section's medallion
  // beside it. opts.kick (above the title; "As of <chapter>" by default), opts.extra (HTML after).
  function mast(kind, title, sub, opts = {}) {
    const kick = opts.kick ?? `As of ${unitLabel(units[limit()])}`;
    return `<header class="vista" data-kind="${kind}"><div class="wrap mast"><div class="mast-copy">
      <p class="mast-kick">${esc(kick)}</p><h1>${esc(title)}</h1>${sub ? `<p class="mast-sub">${esc(sub)}</p>` : ""}${opts.extra || ""}</div>
      ${seal(kind)}</div></header>`;
  }
  // P.emblem(id): each living guide's own engraving, moving in its own way (still under reduced
  // motion). Each is drawn from what its guide already shows on its card and cover, nothing more.
  const EMBLEMS = {
    // Spherelight: a gem cut inside a sphere; a glint crosses its facets and its light breathes
    "001": `<circle r="52" class="e-line"/><circle r="44" class="e-faint"/><g class="e-breathe"><circle r="30" class="e-glow"/></g>
      <path class="e-line" d="M0 -30 L26 -8 L16 24 L-16 24 L-26 -8 Z M-26 -8 L26 -8 M0 -30 L-10 -8 L0 24 L10 -8 Z M-16 24 L-10 -8 M16 24 L10 -8"/>
      <clipPath id="e001c{{K}}"><path d="M0 -30 L26 -8 L16 24 L-16 24 L-26 -8 Z"/></clipPath><g clip-path="url(#e001c{{K}})"><g class="e-glint"><path d="M-40 -60 L-28 -60 L40 60 L28 60 Z" class="e-shine"/></g></g>`,
    // The colour of rank: an eye whose iris turns from light to dark and back, and blinks now and then
    "002": `<g class="e-blink"><path class="e-line" d="M-58 0 Q0 -46 58 0 Q0 46 -58 0 Z"/>
      <circle r="22" class="e-iris e-iris-a"/><circle r="22" class="e-iris e-iris-b"/>
      ${Array.from({ length: 16 }, (_, i) => `<path class="e-faint" transform="rotate(${i * 22.5})" d="M0 -10 V-21"/>`).join("")}
      <circle r="8" class="e-pupil"/></g><path class="e-faint" d="M-44 -22 Q0 -58 44 -22 M-44 22 Q0 58 44 22"/>`,
    // Hearthstone: a stone hearth, its fire flickering, a ring of the town's people around it
    "007": `${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<circle class="e-dot" cx="${(Math.cos(a) * 54).toFixed(1)}" cy="${(Math.sin(a) * 54).toFixed(1)}" r="3.4" style="--d:${i}"/>`; }).join("")}
      <path class="e-line" d="M-26 26 V-6 Q-26 -30 0 -30 Q26 -30 26 -6 V26 Z M-34 26 H34 M-26 4 H-16 M16 4 H26 M-26 -14 H-20 M20 -14 H26"/>
      <g class="e-flame"><path class="e-fire" d="M0 22 C-14 14 -10 2 -4 -6 C-3 2 2 2 2 -2 C6 -10 4 -16 2 -20 C14 -10 16 8 0 22 Z"/></g>`,
    // The City of Bells: a bell that swings, its ring spreading outward
    "010": `<g class="e-ring"><path class="e-faint" d="M-46 -6 Q-56 14 -46 34 M46 -6 Q56 14 46 34"/></g><g class="e-ring e-ring2"><path class="e-faint" d="M-58 -12 Q-72 14 -58 40 M58 -12 Q72 14 58 40"/></g>
      <g class="e-swing"><path class="e-line" d="M0 -48 V-38 M-6 -48 H6 M-26 22 Q-26 -36 0 -38 Q26 -36 26 22 Q32 26 34 30 H-34 Q-32 26 -26 22 Z M-24 10 H24"/><circle cx="0" cy="36" r="5" class="e-line"/></g>`,
    // The Heralds: nine swords in a ring around the spire, and the tenth place empty; a gleam goes round
    "011": `<circle r="10" class="e-line"/><path class="e-faint" d="M0 -10 L4 0 L0 10 L-4 0 Z"/>${Array.from({ length: 10 }, (_, i) => i === 9
      ? `<g transform="rotate(${i * 36})"><circle cy="-44" r="3" class="e-empty"/></g>`
      : `<g transform="rotate(${i * 36})" class="e-sword" style="--d:${i}"><path class="e-line" d="M0 -24 L-3 -30 V-56 L0 -60 L3 -56 V-30 Z M-7 -30 H7"/></g>`).join("")}
      <circle r="66" class="e-faint"/>`,
  };
  let emblemN = 0;
  const emblem = (id) => (EMBLEMS[id] ? `<svg class="emblem e${id}" viewBox="-75 -75 150 150" aria-hidden="true">${EMBLEMS[id].replace(/\{\{K\}\}/g, String((emblemN += 1)))}</svg>` : "");

  // P.dispatchCard(d, opts): one dispatch as a card, the same on Home and the Dispatches page. Its
  // kind shows at a glance: a film carries a play mark and its running time, a living guide its own
  // moving emblem, a print stays still. A reader before a living guide's latest change sees its
  // emblem in place of the cover, and a line that holds at any chapter. opts.feature: the wide card.
  const DKIND = {
    film: ["Film", "Watch the film"], guide: ["Living guide", "Explore the guide"],
    poster: ["Poster", "Open the poster"], chart: ["Chart", "See the chart"],
  };
  const dispatchKind = (d) => (d.runtime ? "film" : d.living ? "guide" : d.kind === "image" ? "chart" : "poster");
  function dispatchCard(d, opts = {}) {
    const h = opts.h ?? limit(), kind = dispatchKind(d), [label, go] = DKIND[kind];
    const full = h >= d.changed;
    const [title, ...rest] = d.title.split(/:\s*/);
    const cover = full && d.preview
      ? `<img src="${esc(root + d.preview)}" alt="" loading="${opts.feature ? "eager" : "lazy"}" decoding="async"><img class="dp-fill" src="${esc(root + d.preview)}" alt="" aria-hidden="true" loading="lazy">`
      : `<span class="dp-plate">${d.living ? emblem(d.id) : seal("dispatches")}</span>`;
    const mark = kind === "film" ? `<span class="dp-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8.5 5.8v12.4L18.6 12z" fill="currentColor"/></svg></span>`
      : kind === "guide" && full ? `<span class="dp-badge" aria-hidden="true">${emblem(d.id)}</span>` : "";
    const meta = kind === "film" ? `${esc(d.runtime)} · with sound` : kind === "guide" ? "Grows as Wade reads" : kind === "chart" ? "Drawn by Wade" : "Made for print";
    const caption = full ? d.caption : "A living guide to what the book has told us, kept to your chapter.";
    return `<a class="dp-card2 dp-${kind}${opts.feature ? " dp-wide" : ""}" href="${esc(root + d.url)}"${isNew(d.changed) ? ' data-new="1"' : ""}>
      <span class="dp-cover">${cover}${mark}</span>
      <span class="dp-copy"><span class="dp-kick">№ ${esc(d.id)} · ${label}${opts.feature ? " · the latest" : ""}</span>
        <span class="dp-title">${esc(title)}${rest.length ? `<small>${esc(rest.join(": "))}</small>` : ""}</span>
        <span class="dp-meta">${meta}</span>
        ${opts.feature || opts.wall ? `<span class="dp-cap">${caption}</span>` : ""}
        <span class="dp-go">${go} →</span></span></a>`;
  }

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  window.P = {
    data: DATA, esc, units, unitById, entities, entityById, H, TYPES, FOLDERS, FOLDER_COLOR, NAV, icon,
    friendH, limit, ceiling, viewing, carry, store, seal, mast, emblem, dispatchCard, dispatchKind, setBookmark, askFirst, linkHere, visible, visibleAt, questionStatus, predictionStatus, onMind, isNew, isPov, summaryOf, unitLabel, unitTitle, unitNumeral, unitAnchor,
    entName, entLink, renderSections, sectionCount, markNew, lightbox, sheet, gauge,
    povColor, unitColor, entColor, whenOf, firstQuote, clip, INTERLUDE, sigil, faceAt, portrait, facesOn, setFaces, facesVisit: () => facesVisit, facesSwitch, facesCredit, seg, egoWeb, presence, profile, openProfile, tiesOf, interactionsAt,
    BASES, STYLES, basisNote, stated, reducedMotion, mentionsAt, onPage, layerOf, pairOf, joined, storyOf, hasStoryAt, hasTwoStopsAt, speakersAt, wordOf, partsAt, sinceAt, lastVisit, lastBookmark, placesAt, onStageAt, mindAt, mindMarks, mindPins, pinOf,
  };

  if (!DATA) {
    document.body.insertAdjacentHTML("afterbegin", "<p class='wrap'>The site's data is missing; run <code>./ardent build</code>.</p>");
    return;
  }
  // a page that asks (data-ask on its body, and P.askFirst before it draws) has its chrome drawn
  // without titles from the start, so nothing flashes before the question
  if (document.body.dataset.ask !== undefined && needsAsk()) { asking = true; document.body.classList.add("asking"); }
  header();
  footer();
  document.addEventListener("DOMContentLoaded", markNew);
})();
