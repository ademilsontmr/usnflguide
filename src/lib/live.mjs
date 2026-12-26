// Marks the games being played and the next to start. It goes by the scheduled kickoff, because our source only sends final scores.
export const LIVE = 195 * 6e4, WAIT = 30 * 36e5, SOON = 24 * 36e5;
/** 'live' for 3 h 15 min after kickoff, then 'wait' until the final score arrives (at most 30 h), otherwise ''. */
export const phase = (start, now = Date.now()) => { const m = now - start; return !(m >= 0) || m >= WAIT ? '' : m < LIVE ? 'live' : 'wait'; };
/** The earliest kickoff still to come; every game at that time is up next. */
export const upNext = (starts, now = Date.now()) => { const s = starts.filter((d) => d > now); return s.length ? Math.min(...s) : null; };
/** The header button: 'live' while a game is on, the next kickoff when it is at most 12 hours away, otherwise null. */
export const badge = (starts, now = Date.now()) => { if (starts.some((d) => phase(d, now) === 'live')) return 'live'; const n = upNext(starts, now); return n && n - now <= 12 * 36e5 ? n : null; };
/** Card order: live, up next, waiting for a score, later games, then finals from the newest. Each item is { d: kickoff, timed, final }.
    Without a clock (now = 0, at build time) no game is live. A list with nothing left to play keeps its order. */
export function inOrder(list, now = 0) { if (list.every((x) => x.final)) return list; const open = (x) => !x.final && x.timed; const first = upNext(list.filter(open).map((x) => x.d), now);
  const rank = (x) => (x.final ? 4 : !x.timed ? 3 : { live: 0, wait: 2 }[phase(x.d, now)] ?? (x.d === first ? 1 : 3));
  return list.map((x) => [rank(x), x]).sort(([a, x], [b, y]) => a - b || (a === 4 ? y.d - x.d : x.d - y.d)).map(([, x]) => x); }
const DAY_END = 29 * 36e5; // a game without a kickoff time goes after the timed games of its day
export const cardOf = (start, timed, final) => ({ d: Date.parse(start) + (timed ? 0 : DAY_END), timed, final });
/** Puts the cards of each grid in order, touching the page only when something moved. */
function arrange(root, now) { root.querySelectorAll('.games').forEach((box) => { const old = [...box.children]; const list = inOrder(old.map((e) => { const t = e.querySelector('time'); return { e, ...(t ? cardOf(t.dateTime, 'z' in t.dataset, false) : { d: 0, timed: true, final: true }) }; }), now).map((x) => x.e);
  if (list.every((e, i) => e === old[i])) return; const f = document.activeElement; box.append(...list); if (box.contains(f)) f.focus({ preventScroll: true }); }); }
const set = (e, html) => { if (e) { e.was ??= e.innerHTML; e.innerHTML = html ?? e.was; } };
/** Updates each kickoff under root; returns true when a game is on or starts within 24 hours. */
export function markLive(root, now = Date.now()) { const T = [...root.querySelectorAll('time[data-z]')], at = (t) => Date.parse(t.dateTime); let near = false;
  const first = upNext(T.filter((t) => t.closest('.game')).map(at), now);
  T.forEach((t) => { const d = at(t), box = t.closest('.game'), p = phase(d, now) || (box && d === first ? 'next' : ''); if (p || (d > now && d - now <= SOON)) near = true;
    if (t.dataset.z === 'd' || p === (t.dataset.p ?? '')) return; t.dataset.p = p; const on = p === 'live', wait = p === 'wait';
    if (box) { const c = t.querySelector('[data-c]')?.textContent.replace(/ [^ ]*$/, '').replace(/\s/, '\u00a0'); set(t, on && c ? `Started ${c}` : null); set(box.querySelector('[data-odds]'), on || wait ? 'Final score coming soon' : null);
      box.classList.toggle('on', on); box.classList.toggle('next', p === 'next'); box.querySelector('.live')?.remove(); if (on || p === 'next') box.insertAdjacentHTML('afterbegin', `<b class="live">${on ? 'Live' : 'Up next'}</b>`); }
    else { set(t, on ? '<b class="live">Live</b>' : wait && t.dataset.z === 'c' ? 'Score soon' : null); set(t.parentNode.querySelector('[data-next]'), on ? 'Now' : wait ? 'Latest' : null); } });
  arrange(root, now); return near; }
