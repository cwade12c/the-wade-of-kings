// Part Three, in Sand · a plate's card: the picture large, its line, and what Wade wrote, asked and called around that chapter
import { STOPS, LINES } from './score.js';
const P = window.P, D = P.data, esc = P.esc, base = new URL('.', import.meta.url).href, J = '../../journal.html', T = '../../ledger.html';
const key = (s) => s.id.slice(4), num = (s) => key(s).replace('i', 'I-'), name = (s) => (key(s)[0] === 'i' ? `Interlude ${num(s)}` : `Chapter ${num(s)}`);
const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html; d.querySelectorAll('.cite,.book-line').forEach((n) => n.remove()); return d.textContent.replace(/\s+/g, ' ').trim(); };
const cites = (x) => new Set((JSON.stringify(x.sections).match(/#wok-[a-z0-9]+/g) || []).map((c) => c.slice(1).replace('-', ':')));
const notes = D.units.flatMap((u) => u.sections.flatMap((s) => s.items)).filter((i) => i.kind === 'quote' && i.on && i.id);
const steps = D.checkpoints.reduce((a, c) => { if (!a.length || a[a.length - 1].h !== c.h) a.push(c); return a; }, []);   // each time Wade's bookmark moved
// His first note on a chapter, and the reading it belongs to: some notes cover several chapters at once
const noteAt = (id) => { const u = P.unitById[id], own = notes.filter((n) => n.on.includes(id) && n.h >= u.h && P.visible(n.h)); return own.length ? Math.min(...own.map((n) => n.h)) : u.h; };
function around(id) {
  const u = P.unitById[id], N = noteAt(id), range = D.units.filter((x) => x.h >= u.h - 12 && x.h <= N && noteAt(x.id) === N).map((x) => x.id), from = Math.min(...range.map((x) => P.unitById[x].h));
  // filed in that reading, and citing this chapter; one that cites none of the reading's chapters sits with the last of them
  const filed = (l) => l.filter((x) => x.h >= from && x.h <= N && P.visible(x.h)).filter((x) => { const c = cites(x); return c.has(id) || (u.h === N && !range.some((r) => c.has(r))); });
  const a = steps.find((c) => c.h >= u.h), z = steps.find((c) => c.h > N), pieces = D.dispatches.filter((d) => d.id !== '013' && a && d.date >= a.date && (!z || d.date < z.date) && P.visible(d.opens)).sort((x, y) => (x.id < y.id ? -1 : 1));
  const ended = [...D.predictions.filter((p) => p.rh === u.h).map((p) => [p, P.predictionStatus(p)]), ...D.questions.filter((q) => q.ah === u.h).map((q) => [q, 'answered'])].filter(([x, s]) => s !== 'open' && P.visible(u.h) && x.h <= u.h);
  return { N, notes: notes.filter((n) => n.h === N && n.on.includes(id)), asked: filed(D.questions), called: filed(D.predictions), ended, pieces };
}
const row = (href, text, side = '') => `<li><a href="${href}"><span>${text}</span>${side ? `<small>${side}</small>` : ''}</a></li>`;
const group = (title, rows) => (rows.length ? `<section><h3>${title}</h3><ul>${rows.join('')}</ul></section>` : '');
const chance = (p) => `${(p.confidence.filter((c) => c.h <= p.h).pop() || p.confidence[0]).p}%`;
const VERDICT = { called: 'Called here', missed: 'Missed here', moot: 'Moot here', answered: 'Answered here' };
function html(i) {
  const s = STOPS[i], u = P.unitById[s.id], a = around(s.id), at = P.units[a.N], link = (x) => `${T}#${x.id}`, n = STOPS.length;
  const later = a.N > u.h ? ` <em>after ${esc(at.short)}</em>` : '';
  return `<article class="pcard" style="--c:${LINES[s.line][1]}"><button type="button" class="pc-plate" aria-label="See the plate full screen"><img src="${base}large/${key(s)}.webp" width="1254" height="1254" alt="The plate for ${name(s)}, drawn in sand"></button>
    <div class="pc-text"><header><p class="pc-k">${name(s)}${s.line === 'int' ? '' : ` · ${esc(LINES[s.line][0])}`}</p><h2>${esc(u.title)}</h2></header>
      <blockquote>${esc(s.words)}</blockquote>
      <p class="pc-go"><a class="cite" href="${J}#${P.unitAnchor(s.id)}">${esc(u.short)}</a><button type="button" class="pc-play"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15L19.5 12z"/></svg>Play it in the film</button></p>
      ${group(`Wade’s journal${later}`, a.notes.slice(0, 4).map((x) => row(`${J}#${x.id}`, `“${esc(P.clip(plain(x.html), 120).replace(/[,;:.\s]+…$/, '…'))}”`)).concat(a.notes.length > 4 ? [row(`${J}#${P.unitAnchor(at.id)}`, `${a.notes.length - 4} more in that entry`)] : []))}
      ${group(`Questions Wade asked${later}`, a.asked.map((q) => row(link(q), plain(q.question), q.id)))}
      ${group(`Predictions Wade made${later}`, a.called.map((p) => row(link(p), p.claim, `${p.id} · ${chance(p)}`)))}
      ${group('Settled by this chapter', a.ended.map(([x, st]) => row(link(x), plain(x.claim || x.question), `${x.id} · ${VERDICT[st] || 'Settled here'}`)))}
      ${group('Dispatches made around then', a.pieces.map((d) => row(`../../${d.url}`, esc(d.title), `#${d.id}`)))}
    </div></article>
    <nav class="pc-nav" aria-label="Plates"><button type="button" data-d="-1" aria-label="Previous plate">‹<span>${esc(num(STOPS[(i + n - 1) % n]))}</span></button><p>${i + 1} of ${n}</p><button type="button" data-d="1" aria-label="Next plate"><span>${esc(num(STOPS[(i + 1) % n]))}</span>›</button></nav>`;
}
let el = null, now = 0;
export const isOpen = () => !!el;
const mark = (h) => history.replaceState(history.state, '', location.pathname + location.search + h);
export function openCard(i, { onPlay } = {}) {
  now = i; if (el) return turn(0);
  el = P.sheet('', { cls: 'pc-sheet', label: 'A plate from Part Three', onClose: () => { el = null; mark(''); } });
  const box = el.querySelector('.sheet-body');
  box.addEventListener('click', (e) => { const step = e.target.closest('[data-d]'); if (step) return turn(+step.dataset.d, true); if (e.target.closest('.pc-plate')) { const im = box.querySelector('img'); P.lightbox(im.src, im.alt); } else if (e.target.closest('.pc-play')) { const k = now; el.close(); onPlay(k); } });
  let x = null, y = 0; box.addEventListener('touchstart', (e) => { x = e.touches.length === 1 ? e.touches[0].clientX : null; y = e.touches[0].clientY; }, { passive: true });
  box.addEventListener('touchend', (e) => { if (x === null) return; const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y; x = null; if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) turn(dx < 0 ? 1 : -1); }, { passive: true });
  turn(0);
}
function turn(d, focus) {
  now = (now + d + STOPS.length) % STOPS.length; const box = el.querySelector('.sheet-body'); box.innerHTML = html(now); box.scrollTop = 0; mark(`#plate-${key(STOPS[now])}`); P.carry(P.limit(), box);
  if (focus) box.querySelector(`[data-d="${d}"]`).focus({ preventScroll: true });
  [1, STOPS.length - 1].forEach((k) => { new Image().src = `${base}large/${key(STOPS[(now + k) % STOPS.length])}.webp`; });   // the plates on either side, ready for a swipe
}
addEventListener('keydown', (e) => { if (el && !document.querySelector('.lightbox') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); turn(e.key === 'ArrowRight' ? 1 : -1); } });
export const fromHash = () => STOPS.findIndex((s) => `#plate-${key(s)}` === location.hash);
