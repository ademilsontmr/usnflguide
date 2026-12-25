// Marks the games being played and the next to start. It goes by the scheduled kickoff, because our source only sends final scores.
export const LIVE = 195 * 6e4, WAIT = 30 * 36e5, SOON = 24 * 36e5;
/** 'live' for 3 h 15 min after kickoff, then 'wait' until the final score arrives (at most 30 h), otherwise ''. */
export const phase = (start, now = Date.now()) => { const m = now - start; return !(m >= 0) || m >= WAIT ? '' : m < LIVE ? 'live' : 'wait'; };
/** The earliest kickoff within 24 hours; every game at that time is up next. */
export const upNext = (starts, now = Date.now()) => { const s = starts.filter((d) => d > now && d - now <= SOON); return s.length ? Math.min(...s) : null; };
const set = (e, html) => { if (e) { e.was ??= e.innerHTML; e.innerHTML = html ?? e.was; } };
/** Updates each kickoff under root; returns true when a game is on or starts within 24 hours. */
export function markLive(root, now = Date.now()) { const T = [...root.querySelectorAll('time[data-z]')], at = (t) => Date.parse(t.dateTime); let near = false;
  const first = upNext(T.filter((t) => t.closest('.game')).map(at), now);
  T.forEach((t) => { const d = at(t), box = t.closest('.game'), p = phase(d, now) || (box && d === first ? 'next' : ''); if (p || (d > now && d - now <= SOON)) near = true;
    if (t.dataset.z === 'd' || p === (t.dataset.p ?? '')) return; t.dataset.p = p; const on = p === 'live', wait = p === 'wait';
    if (box) { const c = t.querySelector('[data-c]')?.textContent.replace(/ [^ ]*$/, '').replace(/\s/, '\u00a0'); set(t, on && c ? `Started ${c}` : null); set(box.querySelector('[data-odds]'), on || wait ? 'Final score coming soon' : null);
      box.classList.toggle('on', on); box.classList.toggle('next', p === 'next'); box.querySelector('.live')?.remove(); if (on || p === 'next') box.insertAdjacentHTML('afterbegin', `<b class="live">${on ? 'Live' : 'Up next'}</b>`); }
    else { set(t, on ? '<b class="live">Live</b>' : wait && t.dataset.z === 'c' ? 'Score soon' : null); set(t.parentNode.querySelector('[data-next]'), on ? 'Now' : wait ? 'Latest' : null); } });
  return near; }
