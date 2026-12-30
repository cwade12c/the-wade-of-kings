/* The spren we've met: one registry and one small 2D light engine, for the spren pages to come
   (playbooks/spren.md). Load after palanaeum.js. No page loads it yet. The registry (P.SPREN,
   P.sprenAt) is the source of truth; the code-drawn vignettes are superseded by painted plates
   (playbooks/spren.md → Where we are) and kept only until the painted folio replaces them.

   P.SPREN holds every specimen the page calls a spren (or wonders whether it is one), each fact
   stamped with the unit it enters the book. Nothing here is read without passing through
   P.sprenAt(h), which drops anything stamped after h or the reader's bookmark.

   A specimen's footing is worked out at h. `tier` is how the page first gives it: "seen",
   "said", "doubted" (hunted or feared) or "joke" (in the margin). `seenAt`, when set, is the
   unit it is first narrated on the page; from there on it is "seen", before it, its first tier.
   Footing is only ever raised by a later sighting, never rewritten (conventions.md).

   Book quotes are kept short (a clause or a sentence), and every `c` is a unit id that
   ./ardent check holds to the bookmark. */
(() => {
  const P = window.P;
  if (!P || !P.data) return;

  // ------------------------------------------------------------------ the registry
  // who: a codex id; note: what they do with it, in plain words. b on a quote: seen or said.
  const SPREN = [
    { id: "musicspren", name: "Musicspren", first: "wok:prologue", seenAt: "wok:prologue", tier: "seen",
      palette: ["#cdb8ff", "#f1efff", "#9f86ff"], catalyst: { ground: "sketchpad", tool: "cymatics" },
      scaleMm: null, scaleNote: "Tiny spirits", scaleCite: "wok:prologue",
      quotes: [
        { t: "Musicspren zipped through the air around them, the tiny spirits taking the form of spinning translucent ribbons.", c: "wok:prologue", b: "seen" },
        { t: "enough to draw a single musicspren, which spun for a moment in the air above him, then vanished.", c: "wok:33", b: "seen" },
      ],
      observers: [
        { who: "szeth", note: "passes them spinning around the Parshendi drummers", c: "wok:prologue" },
        { who: "dalinar", note: "sees them around women playing flutes at the feast", c: "wok:22" },
        { who: "shallan", note: "watches Kabsal's bowed plate draw a single one", c: "wok:33" },
      ] },
    { id: "flamespren", name: "Flamespren", first: "wok:prologue", seenAt: "wok:prologue", tier: "seen",
      palette: ["#ffb347", "#fff1c9", "#ff7a1a"], catalyst: { ground: "plateau", tool: "flame" },
      scaleMm: null, scaleNote: "Tiny, like insects", scaleCite: "wok:prologue",
      quotes: [{ t: "Tiny flamespren danced around them, like insects made solely of congealed light.", c: "wok:prologue", b: "seen" }],
      observers: [
        { who: "szeth", note: "sees them dance around the palace torches", c: "wok:prologue" },
        { who: "shallan", note: "watches them dance on a bookshop's hearth logs", c: "wok:8" },
      ] },
    { id: "fearspren", name: "Fearspren", first: "wok:prologue", seenAt: "wok:prologue", tier: "seen",
      palette: ["#a46bff", "#e3ccff", "#5d2fb0"], catalyst: null,
      scaleMm: null, scaleNote: "Small globs", scaleCite: "wok:prologue",
      quotes: [
        { t: "small fearspren—shaped like globs of purple goo—began to wriggle from the masonry, pointing toward the doorway.", c: "wok:prologue", b: "seen" },
        { t: "Small fearspren—like globs of purplish goo—began to climb up out of the ground and gather around his feet.", c: "wok:1", b: "seen" },
      ],
      observers: [
        { who: "szeth", note: "sees them wriggle from the masonry toward a door", c: "wok:prologue" },
        { who: "cenn", note: "sees them gather around his own feet", c: "wok:1" },
        { who: "kaladin", note: "sees them spring up through the bridge wood", c: "wok:6" },
        { who: "dalinar", note: "sees them boil up among his soldiers", c: "wok:26" },
      ] },
    { id: "painspren", name: "Painspren", first: "wok:1", seenAt: "wok:1", tier: "seen",
      palette: ["#ff9a4a", "#ffe0bd", "#e0651c"], catalyst: { ground: "plateau", tool: "surgeon" },
      scaleMm: null, scaleNote: "Small hands", scaleCite: "wok:1",
      quotes: [
        { t: "Painspren—like small orange hands with overly long fingers—were crawling around him, reacting to his agony.", c: "wok:1", b: "seen" },
        { t: "tiny orange hands stretching up from the ground.", c: "wok:17", b: "seen" },
        { t: "like small orange hands or bits of sinew, reaching up from the ground amid the blood of the fallen.", c: "wok:47", b: "seen" },
      ],
      observers: [
        { who: "cenn", note: "watches them crawl around his wounded leg", c: "wok:1" },
        { who: "shallan", note: "they crawl out of the wall near her head", c: "wok:8" },
        { who: "kaladin", note: "sees them around the wounded bridgemen", c: "wok:17" },
        { who: "kaladin", note: "sees them gather around a beaten courtesan", c: "wok:46" },
        { who: "kaladin", note: "a year ago, sees them swarm the battlefield", c: "wok:47" },
      ] },
    { id: "windspren", name: "Windspren", first: "wok:2", seenAt: "wok:2", tier: "seen",
      palette: ["#eaf6ff", "#ffffff", "#8cc8ff"], catalyst: { ground: "plateau", tool: "weather" },
      scaleMm: null, scaleNote: null, scaleCite: null,
      quotes: [
        { t: "nothing more than a ribbon of light without form.", c: "wok:2", b: "seen" },
        { t: "Were windspren attracted to gusts of wind, or were they the gusts of wind?", c: "wok:4", b: "seen" },
        { t: "thousands upon thousands of windspren zipping before it.", c: "wok:34", b: "seen" },
        { t: "A translucent white form zipped away, spinning with a carefree air.", c: "wok:47", b: "seen" },
      ],
      observers: [
        { who: "kaladin", note: "is followed by one for months", c: "wok:2" },
        { who: "rysn", note: "sees none at all in Shinovar's wind", c: "wok:i4" },
        { who: "kaladin", note: "a year ago, has his pouch stuck to his belt by one", c: "wok:47" },
        { who: "kaladin", note: "watches one flit between tents outside Amaram's warcenter", c: "wok:51" },
      ] },
    { id: "syl", name: "Syl", first: "wok:2", seenAt: "wok:2", tier: "seen",
      palette: ["#f4fbff", "#ffffff", "#a9d4ff"], catalyst: { ground: "plateau", tool: "weather" },
      scaleMm: 200, scaleNote: "Just a handspan tall", scaleCite: "wok:2",
      quotes: [
        { t: "her figure blurring into a long white ribbon of blue-white light.", c: "wok:2", b: "seen" },
        { t: "The windspren shifted to mist, floating like a tiny cloud.", c: "wok:4", b: "seen" },
      ],
      observers: [
        { who: "kaladin", note: "the one person she shows herself to, at first", c: "wok:2" },
        { who: "rock", note: "sees her, to her shock", c: "wok:21" },
        { who: "lopen", note: "she makes herself visible to him before scouting the chasms", c: "wok:49" },
      ] },
    { id: "hungerspren", name: "Hungerspren", first: "wok:2", seenAt: "wok:2", tier: "seen",
      palette: ["#9a7650", "#d4b48a", "#6b4f33"], catalyst: null,
      scaleMm: 2, scaleNote: "Almost too small to see", scaleCite: "wok:2",
      quotes: [{ t: "They looked like brown flies that flitted around the man’s head, almost too small to see.", c: "wok:2", b: "seen" }],
      observers: [{ who: "kaladin", note: "sees them around a starving slave", c: "wok:2" }] },
    { id: "rotspren", name: "Rotspren", first: "wok:2", seenAt: "wok:27", tier: "said", saidBy: "Kaladin",
      palette: ["#ff5252", "#ffb3b3", "#b81f2a"], catalyst: { ground: "plateau", tool: "surgeon" },
      scaleMm: 3, scaleNote: "Small and red, like tiny insects", scaleCite: "wok:21",
      quotes: [
        { t: "They are small and red, like tiny insects.", c: "wok:21", b: "said" },
        { t: "Some rotspren—tiny, red, translucent—scrambled across the corpses.", c: "wok:27", b: "seen" },
      ],
      observers: [
        { who: "lirin", note: "teaches that water keeps them away", c: "wok:10" },
        { who: "kaladin", note: "sees them scramble across the chasm's dead", c: "wok:27" },
      ] },
    { id: "lifespren", name: "Lifespren", first: "wok:4", seenAt: "wok:4", tier: "seen",
      palette: ["#5dff8a", "#d8ffe2", "#1fbf5a"], catalyst: { ground: "plateau", tool: "weather" },
      scaleMm: 1, scaleNote: "Small as spores", scaleCite: "wok:11",
      quotes: [
        { t: "They looked like motes of glowing green dust or swarms of tiny translucent insects.", c: "wok:4", b: "seen" },
        { t: "little green blips of light, brighter than Syl but small as spores", c: "wok:11", b: "seen" },
      ],
      observers: [
        { who: "kaladin", note: "sees them rise around the plants after a storm", c: "wok:4" },
        { who: "shallan", note: "sees a few flit between shalebark fronds", c: "wok:8" },
        { who: "rysn", note: "sees none at all in Shinovar", c: "wok:i4" },
      ] },
    { id: "anticipationspren", name: "Anticipationspren", first: "wok:6", seenAt: "wok:6", tier: "seen",
      palette: ["#ff4a5a", "#ffc2c7", "#b0162a"], catalyst: null,
      scaleMm: null, scaleNote: null, scaleCite: null,
      quotes: [
        { t: "like red streamers, growing from the ground and whipping in the wind", c: "wok:6", b: "seen" },
        { t: "streamers connected by one side to the stone, the others whipping in the air.", c: "wok:26", b: "seen" },
      ],
      observers: [
        { who: "kaladin", note: "sees them sprout among troops forming ranks", c: "wok:6" },
        { who: "dalinar", note: "sees them spring up among his soldiers", c: "wok:26" },
      ] },
    { id: "creationspren", name: "Creationspren", first: "wok:7", seenAt: "wok:7", tier: "seen",
      palette: ["#dfe8f5", "#ffffff", "#9fb2c9"], catalyst: { ground: "sketchpad", tool: "charcoal" },
      scaleMm: 75, scaleNote: "As tall as one of Shallan's fingers", scaleCite: "wok:7",
      quotes: [
        { t: "as tall as one of her fingers, and they glowed with a faint silvery light.", c: "wok:7", b: "seen" },
        { t: "A table would roll like a wheel, an urn would shatter and repair itself.", c: "wok:7", b: "seen" },
        { t: "its figure would smear like scattered sand, then reform.", c: "wok:7", b: "seen" },
      ],
      observers: [
        { who: "shallan", note: "draws two dozen to her sketch of Jasnah", c: "wok:7" },
        { who: "dalinar", note: "sees them roll across women's easels at the feast", c: "wok:22" },
      ] },
    { id: "logicspren", name: "Logicspren", first: "wok:7", seenAt: null, tier: "said", saidBy: "hearsay; Shallan has never seen one",
      palette: ["#a9b3c1", "#d8dee8", "#6f7b8c"], catalyst: null,
      scaleMm: null, scaleNote: "Tiny stormclouds", scaleCite: "wok:7",
      quotes: [{ t: "in the form of tiny stormclouds—who were attracted to great arguments", c: "wok:7", b: "said" }],
      observers: [{ who: "shallan", note: "has heard of them, never seen one", c: "wok:7" }] },
    { id: "deathspren", name: "Deathspren", first: "wok:10", seenAt: "wok:38", tier: "said", saidBy: "Lirin",
      palette: ["#ff2a2a", "#ff9a8a", "#0a0608"], catalyst: null, veiled: true,
      scaleMm: 100, scaleNote: "Fist-size", scaleCite: "wok:38",
      quotes: [
        { t: "Deathspren and rotspren hate water. It will keep them away.", c: "wok:10", b: "said" },
        { t: "They were fist-size and black, with many legs and deep red eyes that glowed, leaving trails of burning light.", c: "wok:38", b: "seen" },
        { t: "Only the dying could see deathspren.", c: "wok:38", b: "seen" },
      ],
      observers: [
        { who: "lirin", note: "teaches that they hate water", c: "wok:10" },
        { who: "kaladin", note: "sees them cluster around him in his fever", c: "wok:38" },
      ] },
    { id: "riverspren", name: "Riverspren", first: "wok:2", seenAt: "wok:i1", tier: "said", saidBy: "Kaladin",
      palette: ["#5fe0d0", "#d2fff8", "#1a9c95"], catalyst: { ground: "purelake", tool: "weather" },
      scaleMm: null, scaleNote: "One of the larger spren", scaleCite: "wok:2",
      quotes: [
        { t: "The larger ones—like windspren or riverspren—could mimic voices and expressions, but they didn’t actually think.", c: "wok:2", b: "said" },
        { t: "filled with tiny fish, colorful cremlings, and eel-like riverspren.", c: "wok:i1", b: "seen" },
      ],
      observers: [{ who: "ishikk", note: "they fill the warm shallows he fishes", c: "wok:i1" }] },
    { id: "gloryspren", name: "Gloryspren", first: "wok:12", seenAt: "wok:12", tier: "seen",
      palette: ["#ffd45e", "#fff6d6", "#e0a420"], catalyst: null,
      scaleMm: null, scaleNote: "Tiny globes of light", scaleCite: "wok:12",
      quotes: [
        { t: "Gloryspren—like tiny golden translucent globes of light—began to pop into existence around him", c: "wok:12", b: "seen" },
        { t: "gloryspren hovering above the entire army like hundreds of spheres of light.", c: "wok:26", b: "seen" },
      ],
      observers: [
        { who: "dalinar", note: "sees them pop up around the king's triumph", c: "wok:12" },
        { who: "dalinar", note: "sees hundreds over his army at the gemheart", c: "wok:26" },
      ] },
    { id: "laughterspren", name: "Laughterspren", first: "wok:14", seenAt: "wok:14", tier: "seen",
      palette: ["#e8f0ff", "#ffffff", "#a8b8d8"], catalyst: null,
      scaleMm: null, scaleNote: null, scaleCite: null,
      quotes: [{ t: "minnowlike silver spirits that darted through the air in circular patterns", c: "wok:14", b: "seen" }],
      observers: [{ who: "kaladin", note: "sees them zip about the laughing bridgemen", c: "wok:14" }] },
    { id: "greatshell-spren", codexId: null, name: "Unnamed greatshell spren", first: "wok:15", seenAt: "wok:15", tier: "seen",
      palette: ["#d9dde3", "#ffffff", "#8e96a3"], catalyst: null,
      scaleMm: null, scaleNote: "Tiny, near-invisible", scaleCite: "wok:15",
      quotes: [
        { t: "They looked like the tongues of smoke that might come off a candle after being snuffed.", c: "wok:15", b: "seen" },
        { t: "Nobody knew what kind of spren they were", c: "wok:15", b: "seen" },
      ],
      observers: [{ who: "dalinar", note: "watches them float out of the slain chasmfiend", c: "wok:15" }] },
    { id: "angerspren", name: "Angerspren", first: "wok:15", seenAt: "wok:15", tier: "seen",
      palette: ["#d01a2a", "#ff7a7a", "#6e0812"], catalyst: null,
      scaleMm: null, scaleNote: "Small pools", scaleCite: "wok:15",
      quotes: [{ t: "angerspren boiling up from the ground around him like small pools of bubbling blood.", c: "wok:15", b: "seen" }],
      observers: [{ who: "adolin", note: "sees them boil up around Vamah", c: "wok:15" }] },
    { id: "decayspren", name: "Decayspren", first: "wok:17", seenAt: null, tier: "joke", saidBy: "Syl",
      palette: ["#f0c36a"], catalyst: null, scaleMm: null, scaleNote: null, scaleCite: null,
      quotes: [{ t: "You sure he’s not decayspren wearing a man’s skin?", c: "wok:17", b: "said" }],
      observers: [{ who: "syl", note: "jokes about the old apothecary", c: "wok:17" }] },
    { id: "alespren", name: "Alespren", first: "wok:i5", seenAt: null, tier: "said", saidBy: "Axies, in a note on his own skin",
      palette: ["#c8955a", "#f3d6a8", "#7a5228"], catalyst: null,
      scaleMm: null, scaleNote: "Small brown bubbles", scaleCite: "wok:i5",
      quotes: [
        { t: "Appear as small brown bubbles clinging to objects nearby.", c: "wok:i5", b: "said" },
        { t: "Further testing may be needed to prove they were more than a drunken hallucination.", c: "wok:i5", b: "said" },
      ],
      observers: [{ who: "axies", note: "finds them noted on his arm after a night's drinking", c: "wok:i5" }] },
    { id: "captivityspren", name: "Captivityspren", first: "wok:i5", seenAt: null, tier: "doubted", saidBy: "Axies",
      palette: ["#7d8899"], catalyst: null, scaleMm: null, scaleNote: null, scaleCite: null,
      quotes: [{ t: "He was beginning to consider them mythological.", c: "wok:i5", b: "said" }],
      observers: [{ who: "axies", note: "has never found one, for all his imprisonments", c: "wok:i5" }] },
    { id: "cusicesh", name: "Cusicesh", first: "wok:i5", seenAt: "wok:i5", tier: "seen",
      palette: ["#2f7fd6", "#bfe4ff", "#0a2f6b"], catalyst: null,
      scaleMm: 30480, scaleNote: "At least a hundred feet, by the ships' masts", scaleCite: "wok:i5",
      quotes: [
        { t: "an enormous, sea-blue spren surged from the waters of the bay.", c: "wok:i5", b: "seen" },
        { t: "the spren has grown to a height of at least a hundred feet.", c: "wok:i5", b: "seen" },
        { t: "Different human faces appear on the end of its stumplike neck, one after another in blurred succession.", c: "wok:i5", b: "seen" },
      ],
      observers: [{ who: "axies", note: "watches it rise and scribes it on his leg", c: "wok:i5" }] },
    { id: "blindness-spren", codexId: null, name: "What hides in Gaz's blind eye", first: "wok:30", seenAt: null, tier: "doubted", saidBy: "Gaz",
      palette: ["#7d8899"], catalyst: null, scaleMm: null, scaleNote: null, scaleCite: null,
      quotes: [{ t: "Spren that would drain his soul from his body?", c: "wok:30", b: "said" }],
      observers: [{ who: "gaz", note: "fears something lurks where his lost eye can't see", c: "wok:30" }] },
    { id: "rainspren", name: "Rainspren", first: "wok:35", seenAt: "wok:35", tier: "seen",
      palette: ["#4f8dff", "#cfe1ff", "#1d4fb8"], catalyst: { ground: "plateau", tool: "weather" },
      scaleMm: null, scaleNote: "Like blue candles", scaleCite: "wok:35",
      quotes: [
        { t: "A few rainspren sat in puddles, like blue candles", c: "wok:35", b: "seen" },
        { t: "shaped like ankle-high melting candles with no flame.", c: "wok:44", b: "seen" },
        { t: "seeming to melt but never growing smaller, a single blue eye at their tops.", c: "wok:44", b: "seen" },
      ],
      observers: [
        { who: "kaladin", note: "splashes past them in the riddens", c: "wok:35" },
        { who: "kaladin", note: "passes them in Hearthstone's puddles during the Weeping", c: "wok:44" },
      ] },
    { id: "starspren", name: "Starspren", first: "wok:40", seenAt: "wok:40", tier: "seen",
      palette: ["#e6efff", "#ffffff", "#8fa8d8"], catalyst: null,
      scaleMm: null, scaleNote: "Tiny pinpricks of light", scaleCite: "wok:40",
      quotes: [
        { t: "the tiny pinpricks of light chasing after one another, zipping around like distant, glowing insects.", c: "wok:40", b: "seen" },
        { t: "Starspren. They were rare.", c: "wok:40", b: "seen" },
      ],
      observers: [{ who: "kaladin", note: "sees them above Bridge Four's fire, between moons", c: "wok:40" }] },
    { id: "nightspren", name: "Nightspren", first: "wok:42", seenAt: null, tier: "doubted", saidBy: "rural whispers, which Shallan was taught are superstition",
      palette: ["#7d8899"], catalyst: null, scaleMm: null, scaleNote: null, scaleCite: null,
      quotes: [{ t: "The raspings, or stormwhispers, or even the dreaded nightspren.", c: "wok:42", b: "seen" }],
      observers: [{ who: "shallan", note: "was taught such monsters of the dark are superstition", c: "wok:42" }] },
    { id: "object-spren", codexId: null, name: "Spren in everything", first: "wok:37", seenAt: null, tier: "said", saidBy: "Hesina",
      palette: ["#a9b3c1", "#d8dee8", "#6f7b8c"], catalyst: null,
      scaleMm: null, scaleNote: "Very small ones", scaleCite: "wok:37",
      quotes: [
        { t: "Spren live in everything", c: "wok:37", b: "said" },
        { t: "Each bit has a spren. Only smaller.", c: "wok:37", b: "said" },
      ],
      observers: [
        { who: "hesina", note: "teaches that rocks and roots have spren", c: "wok:37" },
        { who: "tien", note: "pinches his skin to pry them out", c: "wok:37" },
      ] },
    { id: "dungspren", name: "Dungspren", first: "wok:37", seenAt: null, tier: "joke", saidBy: "Tien",
      palette: ["#f0c36a"], catalyst: null, scaleMm: null, scaleNote: null, scaleCite: null,
      quotes: [{ t: "“Dungspren,” Tien said, then snickered.", c: "wok:37", b: "said" }],
      observers: [{ who: "tien", note: "makes the joke", c: "wok:37" }] },
    { id: "lashing-force", codexId: null, name: "Whatever holds men to the ground", first: "wok:prologue", seenAt: null, tier: "said", saidBy: "Szeth",
      palette: ["#a9b3c1", "#d8dee8", "#6f7b8c"], catalyst: null, scaleMm: null, scaleNote: null, scaleCite: null,
      quotes: [{ t: "whatever force, spren, or god it was that held men to the ground.", c: "wok:prologue", b: "said" }],
      observers: [{ who: "szeth", note: "binds it with a Basic Lashing", c: "wok:prologue" }] },
    { id: "groundspren", name: "Groundspren", first: "wok:49", seenAt: null, tier: "said", saidBy: "Kaladin",
      palette: ["#a9b3c1", "#d8dee8", "#6f7b8c"], catalyst: null, scaleMm: null, scaleNote: null, scaleCite: null,
      quotes: [{ t: "Groundspren didn’t pull her downward as they did everything else.", c: "wok:49", b: "seen" }],
      observers: [{ who: "kaladin", note: "notes they don't pull Syl downward as they do everything else", c: "wok:49" }] },
  ];
  // a codex id by default: the specimen's own id when the codex has it
  SPREN.forEach((s) => { if (s.codexId === undefined) s.codexId = P.entityById[s.id] ? s.id : null; });

  const TIERS = [
    { id: "seen", label: "Seen on the page" },
    { id: "said", label: "Said, never yet seen" },
    { id: "doubted", label: "Hunted or feared" },
    { id: "joke", label: "In the margin" },
  ];
  const TIER_RANK = { seen: 0, said: 1, doubted: 2, joke: 3 };
  // a unit's place in the reading order; a unit not in the data (past the bookmark) never shows
  const hOf = (id) => (id && P.unitById[id] ? P.unitById[id].h : Infinity);
  const byId = Object.fromEntries(SPREN.map((s) => [s.id, s]));

  // ------------------------------------------------------------------ the registry at h
  // Every specimen first met by h (and the reader's bookmark), with its footing, quotes,
  // observers and scale as of h, its presence (chapters the text names it in) and Wade's open
  // or partial questions and predictions about it. Sorted by tier, then mechanically: presence
  // descending, first met ascending, then name.
  function resolve(s, lim) {
    if (hOf(s.first) > lim) return null;
    const seen = s.seenAt && hOf(s.seenAt) <= lim;
    const e = s.codexId ? P.entityById[s.codexId] : null;
    const scaleOk = s.scaleCite && hOf(s.scaleCite) <= lim;
    const presence = e ? (e.m || []).filter(([uh, n]) => uh <= lim && n > 0).length : 1;
    const mind = s.codexId ? P.mindAt(lim).filter((x) => (x.about || []).includes(s.codexId)) : [];
    return {
      id: s.id, codexId: s.codexId, name: s.name, src: s,
      first: s.first, firstH: hOf(s.first), seenAt: seen ? s.seenAt : null,
      tier: seen ? "seen" : s.tier, saidBy: seen ? null : s.saidBy || null,
      palette: s.palette, catalyst: s.catalyst, veiled: !!s.veiled,
      scaleMm: scaleOk ? s.scaleMm : null, scaleNote: scaleOk ? s.scaleNote : null, scaleCite: scaleOk ? s.scaleCite : null,
      quotes: s.quotes.filter((q) => hOf(q.c) <= lim),
      observers: s.observers.filter((o) => hOf(o.c) <= lim && P.entityById[o.who] && P.entityById[o.who].h <= lim),
      presence, mentions: e ? P.mentionsAt(e, lim) : 0, mind,
    };
  }
  function sprenAt(h = P.limit()) {
    const lim = Math.min(h, P.limit());
    return SPREN.map((s) => resolve(s, lim)).filter(Boolean).sort((a, b) =>
      TIER_RANK[a.tier] - TIER_RANK[b.tier] || b.presence - a.presence || a.firstH - b.firstH || a.name.localeCompare(b.name));
  }
  // the specimen for a codex entry at h, or null (not a spren, or not met yet)
  function sprenForEntity(id, h = P.limit()) {
    const s = SPREN.find((x) => x.codexId === id);
    return s ? resolve(s, Math.min(h, P.limit())) : null;
  }

  // ------------------------------------------------------------------ light, cached
  // Each tint's glow is drawn once to a small offscreen canvas and composited after that, so a
  // phone never pays for shadowBlur or a gradient per particle per frame.
  const sprites = new Map();
  function glowSprite(col, hard = 0) {
    const key = col + "|" + hard;
    let c = sprites.get(key);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, hard ? "#ffffff" : col);
    gr.addColorStop(hard ? 0.12 : 0.05, col);
    gr.addColorStop(hard ? 0.3 : 0.35, hexA(col, hard ? 0.55 : 0.45));
    gr.addColorStop(1, hexA(col, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    sprites.set(key, c);
    return c;
  }
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  // a small, seeded random source, so every vignette of a specimen moves the same way
  function rng(seed) {
    let a = 0;
    for (const ch of String(seed)) a = (Math.imul(a, 31) + ch.charCodeAt(0)) | 0;
    return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const TAU = Math.PI * 2;
  const ease = (x) => x * x * (3 - 2 * x);
  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

  // The drawing kit a recipe gets: c (2D context in CSS pixels), w, h, s (the short side),
  // glow(x, y, r, colour, alpha, hard), and the specimen's palette.
  function kit(c, w, h, pal) {
    return {
      c, w, h, s: Math.min(w, h), pal,
      glow(x, y, r, col, a = 1, hard = 0) {
        if (a <= 0.003 || r <= 0) return;
        c.globalAlpha = a > 1 ? 1 : a;
        c.drawImage(glowSprite(col, hard), x - r, y - r, r * 2, r * 2);
      },
      stroke(col, a, lw) { c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = lw; c.stroke(); },
      ground(y, col = "#1a2230") {
        c.globalCompositeOperation = "source-over";
        c.globalAlpha = 1;
        const gr = c.createLinearGradient(0, y, 0, h);
        gr.addColorStop(0, col); gr.addColorStop(1, "#06090d");
        c.fillStyle = gr;
        c.fillRect(0, y, w, h - y);
        c.globalAlpha = 0.35; c.strokeStyle = "#3a4a60"; c.lineWidth = 1;
        c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(w, y + 0.5); c.stroke();
      },
    };
  }
  const add = (c) => { c.globalCompositeOperation = "lighter"; };
  const over = (c) => { c.globalCompositeOperation = "source-over"; };

  // ------------------------------------------------------------------ the recipes
  // One per seen specimen, from the book's words alone. init(S, r, o) seeds the instance's
  // particles; draw(k, t, S, o) paints frame t (seconds). o carries the vignette's options:
  // o.h (the chapter it is drawn at) and o.active (deathspren's veil lifted).
  const R = {};

  // spinning translucent ribbons in the air around music [prologue, 33]
  R.musicspren = {
    init(S, r) { S.rb = [0, 1, 2].map((i) => ({ a: 2 + i, b: 3 + (i % 2), ph: r() * TAU, sp: 0.6 + r() * 0.5, col: i })); },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k; add(c);
      const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI / 0.9)), 8);
      S.rb.forEach((q, i) => {
        const cx = w * (0.3 + 0.2 * i), cy = h * (0.5 + 0.08 * Math.sin(t * 0.7 + i)), A = s * 0.16, B = s * 0.22;
        const spin = t * (q.sp + beat * 0.5) + q.ph;
        for (let j = 0; j < 30; j++) {
          const u = spin - j * 0.07, z = Math.cos(u * q.a * 0.5);
          const x = cx + A * Math.sin(q.a * u) * (0.6 + 0.4 * z), y = cy + B * Math.sin(q.b * u + 0.6) * 0.7;
          k.glow(x, y, s * (0.035 + 0.02 * z) * (1 - j / 40), pal[(i + (j > 3 ? 0 : 1)) % 2 ? 1 : 0], (1 - j / 30) * (0.5 + 0.3 * z), j === 0);
        }
      });
    },
  };
  // insects of congealed light dancing around a flame [prologue, 8]
  R.flamespren = {
    init(S, r) { S.m = Array.from({ length: 6 }, () => ({ ph: r() * TAU, sp: 1.6 + r() * 1.4, rx: 0.12 + r() * 0.12, ry: 0.08 + r() * 0.1, j: r() * 10 })); },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k, fx = w / 2, fy = h * 0.68;
      add(c);
      for (let i = 0; i < 5; i++) {
        const fl = 0.85 + 0.15 * Math.sin(t * 9 + i * 2.1) * Math.sin(t * 5.3 + i);
        k.glow(fx + Math.sin(t * 3 + i) * s * 0.01, fy - i * s * 0.045 * fl, s * (0.16 - i * 0.022) * fl, i < 2 ? "#ff7a1a" : pal[0], 0.55 - i * 0.06);
      }
      k.glow(fx, fy, s * 0.05, pal[1], 0.9, 1);
      S.m.forEach((m) => {
        const u = t * m.sp + m.ph, x = fx + Math.sin(u) * s * m.rx * 1.6 + Math.sin(t * 13 + m.j) * s * 0.008;
        const y = fy - s * 0.18 + Math.sin(2 * u) * s * m.ry + Math.cos(t * 11 + m.j) * s * 0.008;
        k.glow(x, y, s * 0.05, pal[0], 0.55);
        k.glow(x, y, s * 0.014, pal[1], 1, 1);
      });
    },
  };
  // globs of purple goo wriggling up from stone, pointing toward the door [prologue, 1]
  R.fearspren = {
    init(S, r) { S.g = Array.from({ length: 6 }, (_, i) => ({ x: 0.12 + i * 0.15 + r() * 0.05, ph: r(), sp: 0.16 + r() * 0.08, sz: 0.8 + r() * 0.4 })); },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k, base = h * 0.8;
      k.ground(base, "#191a28");
      const tx = w * 0.95, ty = h * 0.15;
      S.g.forEach((g) => {
        const life = (t * g.sp + g.ph) % 1, rise = ease(clamp01(life / 0.45)), fade = life > 0.8 ? 1 - (life - 0.8) / 0.2 : 1;
        const x = w * g.x, y = base - rise * s * 0.12;
        const ang = Math.atan2(ty - y, tx - x), str = 1 + 0.9 * ease(clamp01((life - 0.3) / 0.4));
        const wob = Math.sin(t * 5 + g.ph * 20) * 0.12;
        over(c);
        c.save(); c.translate(x, y); c.rotate(ang + wob);
        c.globalAlpha = 0.85 * fade;
        const rr = s * 0.045 * g.sz;
        c.fillStyle = pal[2];
        c.beginPath(); c.ellipse(rr * (str - 1), 0, rr * str, rr * (1.05 - 0.2 * (str - 1)), 0, 0, TAU); c.fill();
        c.fillStyle = pal[0];
        c.beginPath(); c.ellipse(rr * (str - 1) * 1.1, -rr * 0.15, rr * str * 0.7, rr * 0.6, 0, 0, TAU); c.fill();
        c.restore();
        add(c);
        k.glow(x + Math.cos(ang) * rr * str, y + Math.sin(ang) * rr * str - rr * 0.3, rr * 0.7, pal[1], 0.5 * fade, 1);
        k.glow(x, y, rr * 3, pal[0], 0.18 * fade);
      });
    },
  };
  // small orange hands with overly long fingers, crawling toward the hurt [1, 17]
  R.painspren = {
    init(S, r) { S.h = Array.from({ length: 5 }, () => ({ a: r() * TAU, d: 0.25 + r() * 0.15, ph: r() * TAU, sp: 0.3 + r() * 0.3, sz: 0.8 + r() * 0.4 })); },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k, cx = w / 2, cy = h * 0.55;
      over(c); c.globalAlpha = 0.5; c.strokeStyle = "#3a1d12"; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(cx - s * 0.12, cy - s * 0.04); c.lineTo(cx - s * 0.02, cy + s * 0.01); c.lineTo(cx + s * 0.04, cy - s * 0.02); c.lineTo(cx + s * 0.13, cy + s * 0.03); c.stroke();
      add(c);
      k.glow(cx, cy, s * 0.2, "#ff5a1a", 0.12);
      c.lineCap = "round";
      S.h.forEach((q) => {
        const d = s * (q.d - 0.07 * (0.5 + 0.5 * Math.sin(t * q.sp + q.ph))), a = q.a + Math.sin(t * 0.2 + q.ph) * 0.2;
        const px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.7, dir = a + Math.PI, pr = s * 0.018 * q.sz;
        k.glow(px, py, pr * 2.6, pal[0], 0.4);
        for (let f = 0; f < 5; f++) {
          const thumb = f === 0, spread = (f - 2) * 0.38 + (thumb ? -0.35 : 0);
          const bx = px + Math.cos(dir + spread * 1.4) * pr, by = py + Math.sin(dir + spread * 1.4) * pr;
          const curl = Math.sin(t * 2.6 + f * 1.3 + q.ph) * 0.35, L = s * 0.075 * q.sz * (thumb ? 0.55 : f === 4 ? 0.75 : 1);
          const mx = bx + Math.cos(dir + spread) * L * 0.55, my = by + Math.sin(dir + spread) * L * 0.55;
          const ex = mx + Math.cos(dir + spread + curl) * L * 0.5, ey = my + Math.sin(dir + spread + curl) * L * 0.5;
          c.beginPath(); c.moveTo(bx, by); c.lineTo(mx, my); c.lineTo(ex, ey);
          k.stroke(pal[2], 0.3, 2.6); k.stroke(pal[0], 0.85, 0.9);
        }
        over(c); c.globalAlpha = 0.75; c.fillStyle = pal[0];
        c.beginPath(); c.ellipse(px, py, pr * 1.2, pr, dir, 0, TAU); c.fill(); add(c);
      });
      c.lineCap = "butt";
    },
  };
  // a ribbon of light without form, looping on the wind [2, 4, 34]
  function ribbon(k, t, ph, sp, yb, amp, col, core, n = 40, loopAt = 0.5) {
    const { w, h, s } = k;
    const at = (p) => {
      let x = p * w, y = h * yb + Math.sin(p * 7 + ph * 9) * amp * s;
      const lp = (p - loopAt) / 0.14;
      if (lp > 0 && lp < 1) { const th = ease(lp) * TAU; x += Math.sin(th) * s * 0.11; y -= (1 - Math.cos(th)) * s * 0.11; }
      return [x, y];
    };
    const head = ((t * sp + ph) % 1.5 + 1.5) % 1.5 - 0.15;
    for (let j = n - 1; j >= 0; j--) {
      const [x, y] = at(head - j * 0.008), f = 1 - j / n;
      k.glow(x, y, s * (0.008 + 0.02 * f), col, 0.08 + 0.5 * f * f);
    }
    const [hx, hy] = at(head);
    k.glow(hx, hy, s * 0.03, core, 0.85, 1);
  }
  R.windspren = {
    init(S, r) { S.r = [0, 1, 2].map(() => ({ ph: r(), sp: 0.16 + r() * 0.08, yb: 0.3 + r() * 0.4, amp: 0.05 + r() * 0.08, lp: 0.3 + r() * 0.5 })); },
    draw(k, t, S) { add(k.c); S.r.forEach((q, i) => ribbon(k, t, q.ph, q.sp, q.yb, q.amp, k.pal[i === 1 ? 2 : 0], k.pal[1], 40, q.lp)); },
  };
  // a white ribbon of blue-white light that settles into a tiny cloud of mist [2, 4]; from ch 11,
  // the three-pointed blackbane leaf she brings him [11]. No figure: ribbon, mist and light only.
  R.syl = {
    init(S, r) { S.mist = Array.from({ length: 22 }, () => ({ a: r() * TAU, d: r(), ph: r() * TAU })); },
    draw(k, t, S, o) {
      const { c, w, h, s, pal } = k; add(c);
      const T = 9, u = (t % T) / T, cx = w * 0.5 + Math.sin(t * 0.4) * s * 0.06, cy = h * 0.48 + Math.sin(t * 0.6) * s * 0.04;
      const cloud = u < 0.35 ? 0 : u < 0.45 ? ease((u - 0.35) / 0.1) : u < 0.85 ? 1 : 1 - ease((u - 0.85) / 0.15);
      if (cloud < 1) {
        const a = 1 - cloud;
        for (let j = 30; j >= 0; j--) {
          const v = t * 1.3 - j * 0.035, f = 1 - j / 30;
          const x = w * 0.5 + Math.sin(v * 1.1) * s * 0.34 * (1 - cloud * 0.8), y = cy + Math.sin(v * 2.3 + 1) * s * 0.18 * (1 - cloud * 0.8) + Math.sin(j * 0.5 + t * 4) * s * 0.012;
          k.glow(x, y, s * (0.012 + 0.032 * f), pal[2], (0.1 + 0.6 * f * f) * a);
          if (j === 0) k.glow(x, y, s * 0.05, pal[1], 0.95 * a, 1);
        }
      }
      if (cloud > 0) {
        S.mist.forEach((m) => {
          const r = s * 0.13 * Math.sqrt(m.d) * (0.85 + 0.15 * Math.sin(t * 0.8 + m.ph));
          const x = cx + Math.cos(m.a + t * 0.15) * r * 1.3, y = cy + Math.sin(m.a + t * 0.15) * r * 0.75;
          k.glow(x, y, s * 0.07, pal[0], 0.16 * cloud);
        });
        k.glow(cx, cy, s * 0.14, pal[2], 0.25 * cloud);
        k.glow(cx - s * 0.03, cy - s * 0.02, s * 0.05, pal[1], 0.5 * cloud, 1);
        if (o.h >= hOf("wok:11")) {
          over(c); c.globalAlpha = 0.9 * cloud; c.fillStyle = "#1f5a2e"; c.strokeStyle = "#7fd39a"; c.lineWidth = 0.6;
          const lx = cx + s * 0.1, ly = cy + s * 0.08, L = s * 0.08;
          c.beginPath(); c.moveTo(lx, ly + L);
          [-0.5, 0, 0.5].forEach((d) => { c.quadraticCurveTo(lx + Math.sin(d) * L * 0.9 - L * 0.12, ly + L * 0.3, lx + Math.sin(d) * L, ly - Math.cos(d) * L * 0.4); c.quadraticCurveTo(lx + Math.sin(d) * L * 0.9 + L * 0.12, ly + L * 0.3, lx, ly + L); });
          c.fill(); c.stroke(); add(c);
        }
      }
    },
  };
  // brown flies flitting around a hungry man's head, almost too small to see [2]
  R.hungerspren = {
    init(S, r) { S.f = Array.from({ length: 9 }, () => ({ ph: r() * TAU, sp: 2 + r() * 3, rx: 0.12 + r() * 0.14, ry: 0.06 + r() * 0.1, j: r() * 100 })); },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k, cx = w / 2, cy = h * 0.42;
      add(c); k.glow(cx, cy, s * 0.3, "#2a2018", 0.6);
      S.f.forEach((f) => {
        const u = t * f.sp + f.ph, jx = Math.sin(t * 23 + f.j) + Math.sin(t * 37 + f.j * 2), jy = Math.cos(t * 29 + f.j) + Math.sin(t * 41 + f.j);
        const x = cx + Math.cos(u) * s * f.rx + jx * s * 0.012, y = cy + Math.sin(u * 1.3) * s * f.ry + jy * s * 0.012;
        k.glow(x, y, s * 0.024, pal[0], 0.65);
        k.glow(x, y, s * 0.008, pal[1], 1, 1);
      });
    },
  };
  // tiny, red, translucent, scrambling across the dead [21, 27]
  R.rotspren = {
    init(S, r) { S.b = Array.from({ length: 16 }, () => ({ x: r() * 2 - 1, y: r() * 2 - 1, a: r() * TAU, v: 0.1 + r() * 0.2, ph: r() * 10 })); S.t = 0; },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k, cx = w / 2, cy = h * 0.62, rx = s * 0.32, ry = s * 0.12;
      over(c); c.globalAlpha = 1; c.fillStyle = "#151a20";
      c.beginPath(); c.ellipse(cx, cy, rx * 1.1, ry * 1.4, 0, 0, TAU); c.fill();
      add(c);
      S.b.forEach((b) => {
        const a = b.a + Math.sin(t * 2.2 + b.ph) * 1.4 + Math.sin(t * 5.1 + b.ph * 3) * 0.6;
        let x = b.x + Math.cos(b.a + t * b.v) * 0.5 * Math.sin(t * 0.7 + b.ph), y = b.y + Math.sin(a) * 0.3 * Math.cos(t * 0.9 + b.ph);
        const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
        const px = cx + x * rx, py = cy + y * ry;
        k.glow(px, py, s * 0.022, pal[2], 0.5);
        k.glow(px + Math.cos(a) * s * 0.006, py + Math.sin(a) * s * 0.004, s * 0.009, pal[0], 0.9, 1);
      });
    },
  };
  // green blips small as spores, brighter than Syl, rising among the fronds [4, 11]
  R.lifespren = {
    init(S, r) { S.m = Array.from({ length: 18 }, () => ({ x: r(), ph: r(), sp: 0.08 + r() * 0.1, zz: r() * TAU })); S.fr = [0.25, 0.5, 0.72].map((x) => ({ x, ben: r() * 0.4 - 0.2 })); },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k;
      over(c);
      S.fr.forEach((f) => {
        c.globalAlpha = 0.85; c.strokeStyle = "#173a26"; c.lineWidth = s * 0.02; c.lineCap = "round";
        const bx = w * f.x, sw = Math.sin(t * 0.8 + f.x * 9) * s * 0.02;
        c.beginPath(); c.moveTo(bx, h); c.quadraticCurveTo(bx + (f.ben * s) + sw, h * 0.75, bx + f.ben * s * 1.6 + sw * 1.5, h * 0.55); c.stroke();
      });
      add(c);
      S.m.forEach((m) => {
        const life = (t * m.sp + m.ph) % 1, y = h * (1.02 - life * 0.95), x = w * m.x + Math.sin(life * 24 + m.zz) * s * 0.03;
        const a = Math.sin(life * Math.PI);
        k.glow(x, y, s * 0.03, pal[2], 0.5 * a);
        k.glow(x, y, s * 0.01, pal[0], 1 * a, 1);
      });
    },
  };
  // red streamers, one side fixed to the stone, the other whipping in the air [6, 26]
  R.anticipationspren = {
    init(S, r) { S.st = Array.from({ length: 5 }, (_, i) => ({ x: 0.14 + i * 0.18 + (r() - 0.5) * 0.06, ph: r() * TAU, L: 0.45 + r() * 0.2, sp: 5 + r() * 3 })); },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k, base = h * 0.86;
      k.ground(base, "#1e1a1c");
      const gust = 0.6 + 0.4 * Math.sin(t * 0.7);
      S.st.forEach((q) => {
        const N = 14, pts = [];
        for (let i = 0; i <= N; i++) {
          const f = i / N, L = s * q.L;
          pts.push([w * q.x + f * f * L * 0.55 * gust + Math.sin(f * 7 - t * q.sp + q.ph) * s * 0.035 * f, base - f * L * (0.95 - 0.25 * gust * f)]);
        }
        add(c);
        for (let i = 0; i < N; i++) {
          c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[i + 1][0], pts[i + 1][1]);
          const f = i / N; k.stroke(pal[2], 0.6, s * 0.03 * (1 - f * 0.7)); k.stroke(pal[0], 0.7, s * 0.012 * (1 - f * 0.6));
        }
        k.glow(w * q.x, base, s * 0.03, pal[0], 0.6);
      });
    },
  };
  // silvery shapes of things they've seen, moved strangely: a table rolling like a wheel, an
  // urn shattering and repairing itself [7, 22]
  const SHAPES = {
    urn: [[-0.25, -0.5], [0.25, -0.5], [0.15, -0.38], [0.35, -0.1], [0.32, 0.25], [0.18, 0.5], [-0.18, 0.5], [-0.32, 0.25], [-0.35, -0.1], [-0.15, -0.38], [-0.25, -0.5]],
    wheel: Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * TAU) * 0.45, Math.sin(i / 12 * TAU) * 0.45]),
    table: [[-0.45, -0.1], [0.45, -0.1], [0.45, -0.02], [0.32, -0.02], [0.32, 0.45], [0.26, 0.45], [0.26, -0.02], [-0.26, -0.02], [-0.26, 0.45], [-0.32, 0.45], [-0.32, -0.02], [-0.45, -0.02], [-0.45, -0.1]],
  };
  R.creationspren = {
    init(S, r) { S.ph = r() * 3; },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k, cx = w / 2, cy = h * 0.55, sz = s * 0.5;
      const T = 12, u = ((t + S.ph) % T) / T, seg = Math.floor(u * 3), v = (u * 3) % 1;
      const name = ["table", "urn", "wheel"][seg], pts = SHAPES[name];
      let rot = 0, dx = 0, burst = 0;
      if (name === "table" || name === "wheel") { rot = (v - 0.5) * TAU * 0.9; dx = (v - 0.5) * s * 0.35; }
      if (name === "urn") burst = Math.sin(clamp01((v - 0.25) / 0.5) * Math.PI);
      const fade = Math.min(1, v * 6, (1 - v) * 6);
      add(c);
      k.glow(cx + dx, cy, sz * 0.7, pal[2], 0.12 * fade);
      for (let i = 0; i < pts.length - 1; i++) {
        const m = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2], ml = Math.hypot(m[0], m[1]) || 1;
        const ox = (m[0] / ml) * burst * 0.35, oy = (m[1] / ml) * burst * 0.35 + burst * burst * 0.1 * Math.sin(i * 2.7);
        const P2 = (p) => { const x = p[0] + ox, y = p[1] + oy; return [cx + dx + (x * Math.cos(rot) - y * Math.sin(rot)) * sz, cy + (x * Math.sin(rot) + y * Math.cos(rot)) * sz]; };
        const a = P2(pts[i]), b = P2(pts[i + 1]);
        c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
        k.stroke(pal[2], 0.25 * fade, 3); k.stroke(pal[0], 0.85 * fade, 1.1);
      }
      if (name === "wheel") for (let i = 0; i < 6; i++) {
        const a = rot + (i / 6) * TAU; c.beginPath(); c.moveTo(cx + dx, cy); c.lineTo(cx + dx + Math.cos(a) * sz * 0.45, cy + Math.sin(a) * sz * 0.45);
        k.stroke(pal[0], 0.6 * fade, 0.9);
      }
    },
  };
  // eel-like ribbons in the warm shallows of the Purelake [i1]
  R.riverspren = {
    init(S, r) { S.e = [0, 1, 2].map((i) => ({ y: 0.3 + i * 0.2 + r() * 0.05, ph: r(), sp: 0.07 + r() * 0.05, k: 9 + r() * 4 })); },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k;
      over(c);
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        for (let x = 0; x <= w; x += 6) { const y = h * (0.12 + i * 0.16) + Math.sin(x * 0.04 + t * 0.9 + i * 1.7) * s * 0.02 + Math.sin(x * 0.11 - t * 1.4 + i) * s * 0.008; x ? c.lineTo(x, y) : c.moveTo(x, y); }
        k.stroke("#2a8f9a", 0.18, 1.2);
      }
      add(c);
      S.e.forEach((e) => {
        const head = ((t * e.sp + e.ph) % 1.5) * w * 1.1 - w * 0.25;
        for (let j = 0; j < 18; j++) {
          const x = head - j * s * 0.028, y = h * e.y + Math.sin(x * e.k / w * 2 - t * 3) * s * 0.04, f = 1 - j / 18;
          k.glow(x, y, s * (0.012 + 0.025 * f), pal[2], 0.3 + 0.4 * f);
          if (j === 0) k.glow(x, y, s * 0.02, pal[1], 0.9, 1);
        }
      });
    },
  };
  // tiny golden translucent globes popping into existence around a triumph [12, 26]
  R.gloryspren = {
    init(S, r) { S.g = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * TAU + r() * 0.4, d: 0.18 + r() * 0.18, ph: r(), sp: 0.12 + r() * 0.08, sz: 0.7 + r() * 0.5 })); },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k, cx = w / 2, cy = h * 0.5;
      add(c); k.glow(cx, cy, s * 0.35, pal[2], 0.12);
      S.g.forEach((g) => {
        const life = (t * g.sp + g.ph) % 1, pop = life < 0.12 ? Math.sin((life / 0.12) * Math.PI * 0.75) / Math.sin(Math.PI * 0.75) : 1;
        const fade = life > 0.75 ? 1 - (life - 0.75) / 0.25 : 1, r = s * 0.04 * g.sz * Math.min(1.15, pop);
        const x = cx + Math.cos(g.a + t * 0.05) * s * g.d, y = cy + Math.sin(g.a + t * 0.05) * s * g.d * 0.8 - life * s * 0.06 + Math.sin(t * 2 + g.a) * s * 0.008;
        k.glow(x, y, r * 2.2, pal[0], 0.35 * fade);
        over(c); c.globalAlpha = 0.7 * fade; c.strokeStyle = pal[1]; c.lineWidth = 0.8;
        c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); add(c);
        k.glow(x - r * 0.35, y - r * 0.35, r * 0.4, pal[1], 0.9 * fade, 1);
      });
    },
  };
  // minnowlike silver spirits darting in circles [14]
  R.laughterspren = {
    init(S, r) { S.sc = [0, 1].map((i) => ({ cx: 0.36 + i * 0.28, cy: 0.45 + i * 0.1, R: 0.14 + r() * 0.06, sp: (i ? -1 : 1) * (1.6 + r() * 0.6), n: 7, ph: r() * TAU })); },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k; add(c);
      S.sc.forEach((q) => {
        for (let i = 0; i < q.n; i++) {
          const a = q.ph + t * q.sp + (i / q.n) * TAU * 0.8, rr = s * q.R * (1 + 0.15 * Math.sin(i * 1.7 + t * 2));
          const x = w * q.cx + Math.cos(a) * rr, y = h * q.cy + Math.sin(a) * rr * 0.7, dir = a + (q.sp > 0 ? Math.PI / 2 : -Math.PI / 2);
          for (let j = 0; j < 4; j++) k.glow(x - Math.cos(dir) * j * s * 0.012, y - Math.sin(dir) * j * s * 0.009, s * (0.016 - j * 0.003), pal[j ? 2 : 0], 0.7 - j * 0.15, j === 0);
        }
      });
    },
  };
  // near-invisible, like tongues of smoke off a snuffed candle, rising from a greatshell [15]
  R["greatshell-spren"] = {
    init(S, r) { S.t = Array.from({ length: 7 }, () => ({ x: 0.25 + r() * 0.5, ph: r(), sp: 0.12 + r() * 0.08, sw: r() * TAU })); },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k, base = h * 0.78;
      over(c); c.globalAlpha = 1; c.fillStyle = "#12161c";
      c.beginPath(); c.moveTo(w * 0.05, h); c.quadraticCurveTo(w * 0.5, base - s * 0.25, w * 0.95, h); c.fill();
      add(c);
      S.t.forEach((q) => {
        const life = (t * q.sp + q.ph) % 1;
        for (let j = 0; j < 14; j++) {
          const f = life - j * 0.02; if (f < 0) break;
          const y = base - s * 0.08 - f * s * 0.7, x = w * q.x + Math.sin(f * 9 + q.sw + t * 0.5) * s * 0.04 * (0.4 + f);
          k.glow(x, y, s * (0.025 + f * 0.04), pal[0], 0.22 * (1 - f) * (1 - j / 14));
        }
      });
    },
  };
  // small pools like bubbling blood, boiling up from the ground [15]
  R.angerspren = {
    init(S, r) { S.p = [0.28, 0.55, 0.78].map((x) => ({ x, rw: 0.1 + r() * 0.05, b: Array.from({ length: 4 }, () => ({ ph: r(), sp: 0.5 + r() * 0.6, ox: r() * 2 - 1 })) })); },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k, base = h * 0.72;
      k.ground(base - s * 0.02, "#1b1416");
      S.p.forEach((p) => {
        const px = w * p.x, rw = s * p.rw;
        over(c); c.globalAlpha = 0.95; c.fillStyle = pal[2];
        c.beginPath(); c.ellipse(px, base, rw, rw * 0.32, 0, 0, TAU); c.fill();
        c.fillStyle = pal[0]; c.globalAlpha = 0.85;
        c.beginPath(); c.ellipse(px, base - rw * 0.04, rw * 0.8, rw * 0.22, 0, 0, TAU); c.fill();
        add(c); k.glow(px, base, rw * 1.6, pal[0], 0.2);
        p.b.forEach((b) => {
          const life = (t * b.sp + b.ph) % 1, bx = px + b.ox * rw * 0.6, br = s * 0.028 * Math.min(1, life * 2.5);
          over(c);
          if (life < 0.85) { c.globalAlpha = 0.9; c.fillStyle = pal[0]; c.beginPath(); c.arc(bx, base - br * 0.6, br, Math.PI, TAU); c.fill(); add(c); k.glow(bx - br * 0.3, base - br, br * 0.5, pal[1], 0.7, 1); }
          else { const q = (life - 0.85) / 0.15; c.globalAlpha = 0.6 * (1 - q); c.strokeStyle = pal[1]; c.lineWidth = 0.8; c.beginPath(); c.ellipse(bx, base - br * 0.3, br * (1 + q * 1.5), br * 0.4 * (1 + q), 0, 0, TAU); c.stroke(); add(c); }
        });
      });
    },
  };
  // a sea-blue column a hundred feet tall beside the ships' masts, four arms coming down onto
  // golden pedestals [i5]. The card shows the column only; its faces are the 7:46 film's.
  R.cusicesh = {
    init() {},
    draw(k, t, S) {
      const { c, w, h, s, pal } = k, sea = h * 0.82, cx = w / 2;
      over(c);
      const sky = c.createLinearGradient(0, 0, 0, sea); sky.addColorStop(0, "#0b1422"); sky.addColorStop(1, "#13243a");
      c.globalAlpha = 1; c.fillStyle = sky; c.fillRect(0, 0, w, sea);
      c.fillStyle = "#081a2c"; c.fillRect(0, sea, w, h - sea);
      c.strokeStyle = "#05080c"; c.lineWidth = 1.2;
      [0.08, 0.15, 0.86, 0.93].forEach((x, i) => { const mx = w * x, top = sea - s * (0.28 + (i % 2) * 0.06); c.beginPath(); c.moveTo(mx, sea); c.lineTo(mx, top); c.moveTo(mx - s * 0.03, top + s * 0.05); c.lineTo(mx + s * 0.03, top + s * 0.05); c.stroke(); });
      const rise = P.reducedMotion ? 1 : ease(clamp01((t % 14) / 3)), top = sea - s * 0.68 * rise, sway = Math.sin(t * 0.6) * s * 0.02, cw = s * 0.09;
      const gr = c.createLinearGradient(cx - cw * 1.6, 0, cx + cw * 1.6, 0);
      gr.addColorStop(0, hexA(pal[1], 0)); gr.addColorStop(0.2, hexA(pal[1], 0.35)); gr.addColorStop(0.5, hexA(pal[2], 0.85)); gr.addColorStop(0.8, hexA(pal[1], 0.35)); gr.addColorStop(1, hexA(pal[1], 0));
      c.fillStyle = gr; c.globalAlpha = 0.9;
      c.beginPath(); c.moveTo(cx - cw * 1.6, sea);
      c.bezierCurveTo(cx - cw * 0.9, sea - s * 0.2, cx - cw + sway, top + s * 0.2, cx - cw * 0.7 + sway, top);
      c.quadraticCurveTo(cx + sway, top - s * 0.05, cx + cw * 0.7 + sway, top);
      c.bezierCurveTo(cx + cw + sway, top + s * 0.2, cx + cw * 0.9, sea - s * 0.2, cx + cw * 1.6, sea); c.fill();
      add(c);
      const arms = clamp01((rise - 0.6) / 0.4);
      [-0.42, -0.2, 0.2, 0.42].forEach((dx, i) => {
        const ex = cx + dx * w, ey = sea - s * 0.01;
        if (arms > 0) {
          c.beginPath(); c.moveTo(cx + sway, top + s * 0.12 + i * s * 0.02);
          c.quadraticCurveTo(cx + dx * w * 0.8 + sway, top - s * 0.04, ex, ey);
          k.stroke(pal[0], 0.35 * arms, s * 0.025); k.stroke(pal[1], 0.4 * arms, s * 0.006);
        }
        k.glow(ex, ey, s * 0.03, "#f2c14e", 0.9, 1);
      });
      for (let i = 0; i < 6; i++) k.glow(cx + Math.sin(t * 0.9 + i) * cw * 1.2, sea - s * 0.02, s * 0.06, pal[1], 0.15 * rise);
      k.glow(cx + sway, top + s * 0.06, s * 0.12, pal[1], 0.25 * rise);
    },
  };
  // blue candles sitting in puddles as the riddens drizzle [35]
  R.rainspren = {
    init(S, r) { S.p = [0.25, 0.52, 0.78].map((x) => ({ x, y: 0.62 + r() * 0.16, ph: r() * TAU })); S.d = Array.from({ length: 14 }, () => ({ x: r(), ph: r(), sp: 0.9 + r() * 0.6 })); },
    draw(k, t, S) {
      const { c, w, h, s, pal } = k;
      over(c);
      S.d.forEach((d) => {
        const f = (t * d.sp + d.ph) % 1, x = w * d.x - f * s * 0.05, y = f * h;
        c.globalAlpha = 0.3; c.strokeStyle = "#8fb2d8"; c.lineWidth = 0.7;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - s * 0.01, y + s * 0.04); c.stroke();
      });
      S.p.forEach((p) => {
        const px = w * p.x, py = h * p.y, rw = s * 0.12;
        c.globalAlpha = 0.6; c.fillStyle = "#0e1d30"; c.beginPath(); c.ellipse(px, py, rw, rw * 0.3, 0, 0, TAU); c.fill();
        for (let i = 0; i < 2; i++) {
          const q = ((t * 0.5 + p.ph + i * 0.5) % 1);
          c.globalAlpha = 0.4 * (1 - q); c.strokeStyle = "#6f9ad0"; c.lineWidth = 0.7;
          c.beginPath(); c.ellipse(px + rw * 0.4, py, rw * 0.15 + q * rw * 0.5, (rw * 0.15 + q * rw * 0.5) * 0.3, 0, 0, TAU); c.stroke();
        }
        const fh = s * 0.11 * (1 + 0.06 * Math.sin(t * 6 + p.ph)), fw = s * 0.035, lean = Math.sin(t * 2 + p.ph) * fw * 0.15;
        c.globalAlpha = 0.9; c.fillStyle = pal[2];
        c.beginPath(); c.moveTo(px, py); c.bezierCurveTo(px - fw, py - fh * 0.35, px - fw * 0.4 + lean, py - fh * 0.8, px + lean, py - fh);
        c.bezierCurveTo(px + fw * 0.4 + lean, py - fh * 0.8, px + fw, py - fh * 0.35, px, py); c.fill();
        add(c);
        k.glow(px, py - fh * 0.35, fh * 0.9, pal[0], 0.45);
        k.glow(px, py - fh * 0.3, fh * 0.25, pal[1], 0.9, 1);
        over(c);
      });
    },
  };
  // Fist-size, black, many-legged, with deep red eyes that leave trails of burning light;
  // only the dying see them [38]. Veiled at rest; o.active lifts the veil. The point of white
  // light that wards them off is the page's own figure [38], drawn as light, never a body.
  R.deathspren = {
    init(S, r, o) { S.d = Array.from({ length: 5 }, () => ({ a: r() * TAU, d: 0.24 + r() * 0.12, sp: 0.5 + r() * 0.5, ph: r() * TAU, trail: [] })); S.lift = o && o.active ? 1 : 0; S.last = null; },
    draw(k, t, S, o) {
      const { c, w, h, s, pal } = k, cx = w / 2, cy = h * 0.52;
      const dt = S.last === null ? 0 : Math.min(0.1, Math.max(0, t - S.last)); S.last = t;
      S.lift = o.active ? (P.reducedMotion ? 1 : Math.min(1, S.lift + dt * 1.2)) : (P.reducedMotion ? 0 : Math.max(0, S.lift - dt * 1.5));
      const L = S.lift;
      over(c);
      if (L < 1) {
        c.globalAlpha = 1 - L; c.fillStyle = "#151b24"; c.fillRect(0, 0, w, h);
        c.globalAlpha = 0.5 * (1 - L); c.strokeStyle = "#5a2a2e"; c.lineWidth = 1;
        c.beginPath(); c.arc(cx, cy, s * 0.12, 0, TAU); c.stroke();
        add(c); k.glow(cx - s * 0.035, cy, s * 0.02, "#7a2020", 0.6 * (1 - L)); k.glow(cx + s * 0.035, cy, s * 0.02, "#7a2020", 0.6 * (1 - L));
      }
      if (L <= 0) return;
      add(c); k.glow(cx, cy, s * 0.4, "#3a3440", 0.5 * L);
      S.d.forEach((d) => {
        const skit = P.reducedMotion ? 0 : Math.sin(t * 7 + d.ph) * 0.15 + Math.sin(t * 13 + d.ph * 2) * 0.08;
        const a = d.a + t * d.sp * 0.4 + skit, rr = s * (d.d + 0.04 * Math.sin(t * 1.3 + d.ph)), x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.75;
        const dir = a + Math.PI / 2;
        d.trail.push([x, y]); if (d.trail.length > 14) d.trail.shift();
        over(c); c.globalAlpha = L; c.fillStyle = pal[2]; c.strokeStyle = pal[2]; c.lineWidth = 1;
        for (let i = 0; i < 8; i++) {
          const side = i < 4 ? 1 : -1, la = dir + side * (0.6 + (i % 4) * 0.45) + Math.sin(t * 18 + i + d.ph) * 0.25, ll = s * 0.05;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(la) * ll, y + Math.sin(la) * ll * 0.8); c.stroke();
        }
        c.beginPath(); c.ellipse(x, y, s * 0.04, s * 0.03, dir, 0, TAU); c.fill();
        add(c);
        d.trail.forEach(([tx, ty], i) => k.glow(tx + Math.cos(dir) * s * 0.012, ty + Math.sin(dir) * s * 0.012, s * 0.02, pal[0], (i / d.trail.length) * 0.4 * L));
        [-1, 1].forEach((e) => k.glow(x + Math.cos(dir) * s * 0.022 + Math.cos(dir + Math.PI / 2) * e * s * 0.01, y + Math.sin(dir) * s * 0.022 + Math.sin(dir + Math.PI / 2) * e * s * 0.01, s * 0.016, pal[0], L, 1));
      });
      k.glow(cx, cy, s * 0.09, "#ffffff", 0.5 * L);
      k.glow(cx, cy, s * 0.025, "#ffffff", L, 1);
      over(c); c.globalAlpha = 0.9 * L; c.strokeStyle = "#ffffff"; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(cx + s * 0.01, cy - s * 0.005); c.lineTo(cx + s * 0.06, cy - s * 0.05); c.stroke();
    },
  };

  // ------------------------------------------------------------------ one shared clock
  // Every live vignette on a page shares one requestAnimationFrame loop. A vignette draws only
  // while it is on screen (IntersectionObserver) and the browser tab is showing; when nothing
  // needs a frame the loop stops, so off-screen spren cost nothing.
  const live = new Set();
  let raf = 0, io = null;
  function tick(now) {
    raf = 0;
    if (document.hidden) return;
    let any = false;
    live.forEach((v) => {
      if (!v.onScreen) return;
      any = true;
      if (now - v.last >= 1000 / v.fps - 2) { v.last = now; v.paint((now - v.t0) / 1000); }
    });
    if (any) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf && !P.reducedMotion && !document.hidden) raf = requestAnimationFrame(tick); };
  function watch(v) {
    if (!io && "IntersectionObserver" in window) {
      io = new IntersectionObserver((es) => es.forEach((e) => { const x = e.target.__spren; if (x) { x.onScreen = e.isIntersecting; if (x.onScreen) wake(); } }), { rootMargin: "64px" });
      document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
    }
    live.add(v);
    if (io) io.observe(v.canvas); else { v.onScreen = true; wake(); }
  }

  // ------------------------------------------------------------------ a vignette
  // P.sprenVignette(host, id, opts) mounts a small canvas showing one seen specimen's light and
  // motion into host. opts: size (CSS px; default the host's width, else 96) or w and height; h, the
  // chapter it is drawn at (default the reader's bookmark); fps (default 30, or 60 from 200 px);
  // bg (false for a transparent stage); active (deathspren's veil lifted); label (alt text).
  // Under reduced motion it paints one still frame and no loop. Returns { canvas, frame(t),
  // setActive(on), stop() }, or null when the specimen isn't seen by h.
  function sprenVignette(host, id, opts = {}) {
    const at = Math.min(opts.h ?? P.limit(), P.limit()), sp = byId[id], rec = R[id];
    const res = sp && resolve(sp, at);
    if (!host || !res || res.tier !== "seen" || !rec) return null;
    const W = opts.w || opts.size || host.clientWidth || 96, Hh = opts.height || opts.size || W;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const canvas = document.createElement("canvas");
    canvas.className = "sp-vignette";
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(Hh * dpr);
    canvas.style.width = W + "px"; canvas.style.height = Hh + "px";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", opts.label || `${sp.name}, as the page describes them`);
    const c = canvas.getContext("2d"), k = kit(c, W, Hh, sp.palette), S = {}, o = { h: at, active: !!opts.active };
    rec.init(S, rng(id + (opts.seed || "")), o);
    const paint = (t) => {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
      if (opts.bg === false) c.clearRect(0, 0, W, Hh);
      else { const g = c.createRadialGradient(W / 2, Hh * 0.45, 0, W / 2, Hh * 0.45, Math.max(W, Hh) * 0.75); g.addColorStop(0, "#141c28"); g.addColorStop(1, "#0a0e14"); c.fillStyle = g; c.fillRect(0, 0, W, Hh); }
      rec.draw(k, t, S, o);
      c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
    };
    const v = { canvas, paint, fps: opts.fps || (Math.max(W, Hh) >= 200 ? 60 : 30), last: -1e9, t0: performance.now(), onScreen: false };
    canvas.__spren = v;
    host.append(canvas);
    paint(2.4);
    if (!P.reducedMotion) watch(v);
    return {
      canvas,
      frame: (t) => paint(t),
      setActive(on) {
        o.active = !!on;
        if (P.reducedMotion) { S.lift = on ? 1 : 0; paint(2.4); } else wake();
      },
      stop() { live.delete(v); if (io) io.unobserve(canvas); canvas.remove(); },
    };
  }

  // ------------------------------------------------------------------ studies on paper
  // P.sprenStatic(id, opts) returns inline SVG for a specimen not seen by h, in the house's
  // line grammar: a dashed charcoal study for "said", a dotted empty plinth for "hunted or
  // feared", a warm-ink doodle on a turned corner for "in the margin". A seen specimen gets a
  // quiet orb of its own light, for places a canvas can't go. opts: size, h.
  const STUDY = {
    logicspren: `<path d="M30 58h40a12 12 0 0 0 0-24a16 16 0 0 0-30-6a12 12 0 0 0-10 30z"/><path d="M48 60l-5 10h8l-5 10"/>`,
    "object-spren": `<path d="M24 66c0-16 14-28 28-28s26 10 26 24-12 20-28 20-26-4-26-16z"/><circle cx="42" cy="58" r="2"/><circle cx="56" cy="52" r="1.6"/><circle cx="60" cy="66" r="2.2"/><circle cx="48" cy="70" r="1.4"/>`,
    "lashing-force": `<path d="M50 20v48"/><path d="M38 56l12 14 12-14"/><path d="M30 84h40"/><path d="M66 26c0-6 10-6 10 0s-5 5-5 10M71 42v1"/>`,
    alespren: `<path d="M22 70h56"/><circle cx="34" cy="64" r="5"/><circle cx="46" cy="63" r="6"/><circle cx="58" cy="65" r="4"/><circle cx="67" cy="62" r="7"/>`,
    rotspren: `<ellipse cx="50" cy="62" rx="28" ry="10"/><path d="M36 58l3 2M48 55l3 1M60 60l3-2M44 64l2 2M56 66l3 1"/>`,
    riverspren: `<path d="M18 50c10-8 18 8 28 0s18 8 28 0 12 6 12 6"/><path d="M18 64c10-8 18 8 28 0s18 8 28 0"/>`,
    deathspren: `<circle cx="50" cy="50" r="22"/><path d="M38 50q12 8 24 0"/>`,
    captivityspren: `<path d="M34 30v40M44 30v40M56 30v40M66 30v40M30 30h40"/><circle cx="50" cy="56" r="10"/>`,
    "blindness-spren": `<path d="M24 50q26-24 52 0q-26 24-52 0z"/><path d="M50 32a18 18 0 0 1 0 36"/>`,
    decayspren: `<circle cx="38" cy="44" r="7"/><circle cx="58" cy="44" r="7"/><path d="M45 44h6M31 42l-5-3M65 42l5-3M70 52v32M70 52q-6 0-6 6"/>`,
    dungspren: `<path d="M50 72c-14 0-16-10-8-12-6-6 2-12 8-10-2-8 10-8 10 0 8 0 10 8 4 12 8 4 2 10-14 10z"/><path d="M40 40c-4-6 4-8 0-14M52 38c-4-6 4-8 0-14M64 40c-4-6 4-8 0-14"/>`,
  };
  const PLINTH = `<path d="M30 84h40M34 84v-6h32v6"/>`;
  const CORNER = `<path d="M74 6v20h20" fill="none"/><path d="M74 6l20 20" stroke-opacity=".4"/>`;
  let stat = 0;
  function sprenStatic(id, opts = {}) {
    const at = Math.min(opts.h ?? P.limit(), P.limit()), sp = byId[id], res = sp && resolve(sp, at), size = opts.size || 64;
    if (!res) return "";
    const lab = P.esc(`${res.name}: ${TIERS.find((x) => x.id === res.tier).label.toLowerCase()}`);
    const open = (cls, extra = "") => `<svg class="sp-static sp-${cls}" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${lab}"${extra}>`;
    if (res.tier === "seen") {
      const [a, b] = res.palette, g = `spg-${id}-${(stat += 1)}`;
      return `${open("seen")}<defs><radialGradient id="${g}"><stop offset="0" stop-color="${b || a}"/><stop offset=".3" stop-color="${a}" stop-opacity=".8"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient></defs><rect width="100" height="100" rx="14" fill="#0c1118"/><circle cx="50" cy="50" r="34" fill="url(#${g})"/></svg>`;
    }
    const art = STUDY[id] || `<circle cx="50" cy="50" r="22"/>`;
    if (res.tier === "said") return `${open("said")}<rect width="100" height="100" rx="14" fill="#1e2937"/><g fill="none" stroke="#a9b3c1" stroke-width="2" stroke-dasharray="5 4" stroke-linecap="round" stroke-linejoin="round">${art}</g></svg>`;
    if (res.tier === "doubted") return `${open("doubted")}<rect width="100" height="100" rx="14" fill="#121922"/><g fill="none" stroke="#7d8899" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round">${art}${PLINTH}</g></svg>`;
    return `${open("joke")}<path d="M0 14a14 14 0 0 1 14-14h60l20 20 6 6v60a14 14 0 0 1-14 14H14A14 14 0 0 1 0 86z" fill="#1e2937"/><g fill="none" stroke="#f0c36a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${art}${CORNER}</g></svg>`;
  }
  Object.assign(P, { SPREN, SPREN_TIERS: TIERS, sprenAt, sprenForEntity, sprenVignette, sprenStatic, sprenRecipes: Object.keys(R), sprenGlow: glowSprite });
})();
