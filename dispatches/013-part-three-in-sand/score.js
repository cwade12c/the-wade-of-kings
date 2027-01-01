// Part Three, in Sand · the running order. Everything on the page, and the sound, is timed from this list.
// modes: [spokes, how tightly packed, how strong]. move: how the sand finds the picture. at: where on the plate the picture's light is.
export const LINES = { sh: ['Shallan', '#b993ff'], ka: ['Kaladin', '#5fb0ff'], past: ['Kaladin, years before', '#9bdcff'], int: ['Interlude', '#6fd6c4'] };
const L = (id, line, words, modes, move, at, hold = 2.15, read = 0) => ({ id, line, words, modes, move, at, hold, read });
export const STOPS = [
  L('wok:29', 'sh', 'She had drawn something standing in the doorway behind the king.', [[2, 6.2, 1]], 'rise', [0, -.45], 2.5),
  L('wok:30', 'ka', '“…run straight forward, carrying the bridge on its side…”', [[3, 7.4, 1]], 'across', [-.5, -.3]),
  L('wok:31', 'past', '…a shadowed silhouette that seemed to hold the sun itself in its fingers.', [[4, 7.6, 1], [0, 7, .35]], 'burst', [.09, -.56]),
  L('wok:32', 'ka', 'He felt as if something were buzzing within him, mixing with his blood.', [[3, 9.6, 1], [0, 8, .5]], 'across', [-.8, -.2]),
  L('wok:33', 'sh', 'The sand hopped and bounced, like tiny insects dropped onto something hot.', [[4, 10.5, 1], [0, 9, .55]], 'rise', [0, 0], 3.2),
  L('wok:34', 'ka', '“Tell them I’ll open my eyes and look back at them, and they’ll know that I survived.”', [[5, 10.5, 1], [0, 10, .4]], 'wall', [.1, -.2], 3),
  L('wok:35', 'ka', 'As if she were trying to hold back the storm…', [[2, 11.6, 1], [0, 9, .7]], 'burst', [0, -.45]),
  L('wok:36', 'sh', 'The figure of flames was strangely beautiful.', [[6, 11.6, 1], [0, 8.6, .4]], 'rise', [-.4, .1], 2.5),
  L('wok:37', 'past', '“It changes colors when you look at it from different sides.”', [[4, 11, 1], [8, 13, .7]], 'turn', [.02, .15]),
  L('wok:38', 'ka', 'She stood guard on his chest, holding a sword made of light.', [[3, 12, 1], [6, 12, .6]], 'burst', [.02, -.4]),
  L('wok:39', 'sh', 'Those deaths were burned into her.', [[7, 13, 1], [0, 11.6, .5]], 'gather', [.18, -.1]),
  L('wok:40', 'ka', '“This razor belongs not to me, but to us all.”', [[5, 12.6, 1], [0, 12, .6]], 'rise', [0, .55]),
  L('wok:41', 'past', 'Lirin’s normally steady hand quivered.', [[2, 13, 1], [4, 14, .8]], 'gather', [-.05, .15]),
  L('wok:42', 'sh', '…the colors and contours of the rock rippling like a disturbed pond.', [[0, 17, 1], [6, 13, .45]], 'turn', [.1, -.4]),
  L('wok:43', 'ka', 'Death comes to all. But life comes first. Cherish it.', [[6, 14.5, 1], [0, 12, .5]], 'fall', [0, .7], 2.5),
  L('wok:44', 'past', '“In four years, I will bring him home safely,” Kaladin said.', [[4, 13.6, 1], [0, 14, .8]], 'fall', [-.1, -.2], 2.6),
  L('wok:45', 'sh', '…an entire ocean of tiny glass spheres.', [[8, 15.5, 1], [0, 14.6, .8]], 'turn', [0, -.75], 2.6),
  L('wok:46', 'ka', '…the aged face as wide as the sky, its eyes full of stars.', [[5, 15, 1], [10, 18, .7]], 'wall', [0, -.3], 2.9),
  L('wok:47', 'past', 'Like a god carrying a majestic blade that should have been too big to use.', [[6, 16, 1], [0, 15, .6]], 'rise', [-.1, -.6], 2.7),
  L('wok:48', 'sh', '“It smells terrible! This is jam?”', [[3, 16, 1], [9, 18, .8]], 'gather', [.1, .4]),
  L('wok:49', 'ka', '“The first thing you need to learn is that it’s all right to care.”', [[8, 17, 1], [0, 15, .6]], 'burst', [0, -.1]),
  L('wok:50', 'sh', '“I hate being wrong.”', [[2, 17, 1], [6, 18, .8]], 'across', [.5, -.3], 2.7),
  L('wok:51', 'past', 'The branding iron fell, searing Kaladin’s fate into his skin.', [[9, 18.5, 1], [0, 16, .7]], 'gather', [0, -.47], 3),
  L('wok:i7', 'int', '“Perhaps I should get myself a Shardblade,” she said absently…', [[5, 18, 1], [0, 17, .9]], 'across', [.45, -.1], 2.3),
  L('wok:i8', 'int', '“It’s as if it knows, somehow, that it has been measured.”', [[12, 20, 1], [0, 13, .6]], 'rise', [-.33, -.05], 2.6),
  L('wok:i9', 'int', 'He was the storm. He was destruction.', [[7, 20, 1], [14, 23, .7]], 'lash', [0, -.3], 3.4),
];
export const BOTH = [[1, 9.5, 1], [3, 13, .8], [5, 17, .7]];   // odd in every part, so the still line down the middle divides it in two
const OPEN = 7.4, GO = 1.05, FLOW = { across: .78, burst: .78, rise: 1.15, wall: 1.3, turn: 1.65, gather: 1.6, fall: 1.7, lash: 2.1 };   // FLOW: how long the sand is on its way
let t = OPEN;
STOPS.forEach((s, i) => { const n = s.words.split(/\s+/).length; s.i = i; s.t0 = t; s.stay = s.read || Math.max(2.35, 1.15 + n / 4.1); s.t1 = s.t0 + s.stay; t = s.t1 + (s.move === 'lash' ? 2.1 : GO) + s.hold; if (s.stay > 3.2) s.t1 -= .35; s.t2 = s.t1 + FLOW[s.move]; s.hold = t - s.t2; });
export const END = { t0: t, t1: t + 4.6, t2: t + 6.2, over: t + 12.2 };
export const DUR = t + 16;
export const LAST = { words: 'They both take courageous steps in their own ways, but end Part Three as opposites…', from: 'Wade, at Chapter 51' };
