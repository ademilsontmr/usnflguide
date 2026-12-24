// HTML builders shared by the static build and the browser, so both always agree.
export const winp = (d) => 1 / (1 + 10 ** (-d / 400));
export const HFA = 40;
const pct = (p) => `${Math.round(p * 100)}%`;
const logo = (t, s = 40) => `<img src="/logos/sm/${t.id}.webp" width="${s}" height="${s}" alt="">`;

export function compareTable(a, b, metrics) {
  const rows = [['Record', a.rec, b.rec, a.pct - b.pct], ['Power ranking', ord(a.rank), ord(b.rank), b.rank - a.rank], ...metrics.map((m) => [m.label, a.m[m.k][0], b.m[m.k][0], b.m[m.k][1] - a.m[m.k][1], ord(a.m[m.k][1]), ord(b.m[m.k][1])]), ['Playoff odds', a.po, b.po, a.pon - b.pon], ['Super Bowl odds', a.sb, b.sb, a.sbn - b.sbn], ['NFL championships', a.ti, b.ti, a.ti - b.ti], ['Super Bowl wins', a.sbw, b.sbw, a.sbw - b.sbw], ['Quarterback', a.qb, b.qb, 0], ['Leading rusher', a.rb, b.rb, 0], ['Leading receiver', a.wr, b.wr, 0], ['Head coach', a.coach, b.coach, 0]];
  const cell = (v, r, win) => `<td class="${win ? 'w' : ''}">${v}${r ? ` <small>${r}</small>` : ''}</td>`;
  return `<table><thead><tr><th scope="col"><a class="tm" href="${a.url}">${logo(a)}${a.name}</a></th><th scope="col">Category</th><th scope="col"><a class="tm" href="${b.url}">${logo(b)}${b.name}</a></th></tr></thead><tbody>${rows.map(([l, x, y, d, rx, ry]) => `<tr>${cell(x, rx, d > 1e-9)}<th scope="row">${l}</th>${cell(y, ry, d < -1e-9)}</tr>`).join('')}</tbody></table>`;
}
export function verdict(a, b, metrics) {
  let x = 0, y = 0; for (const m of metrics) { const d = b.m[m.k][1] - a.m[m.k][1]; if (d > 0) x++; else if (d < 0) y++; }
  const [f, g, n, o] = x >= y ? [a, b, x, y] : [b, a, y, x]; const p = winp(a.elo - b.elo); const fav = p >= 0.5 ? a : b;
  return `${n === o ? `The ${a.full} and ${b.full} split the statistical categories` : `The ${f.full} rank higher in ${n} of ${metrics.length} statistical categories, the ${g.full} in ${o}`}. On a neutral field our ratings give the ${fav.name} a ${pct(Math.max(p, 1 - p))} chance.`;
}
export function h2hBlock(a, b, h) {
  if (!h) return `<p>These teams have not met since 1999.</p>`;
  const f = a.id < b.id; const wa = f ? h.a : h.b, wb = f ? h.b : h.a, pa = f ? h.pa : h.pb, pb = f ? h.pb : h.pa; const n = wa + wb + h.d;
  const lead = wa === wb ? `The series is level at ${wa}–${wb}` : `The ${wa > wb ? a.name : b.name} lead ${Math.max(wa, wb)}–${Math.min(wa, wb)}`;
  const nm = (id) => (id === a.id ? a.name : b.name);
  return `<p>${lead}${h.d ? ` with ${h.d} tie${h.d > 1 ? 's' : ''}` : ''} in ${n} meeting${n > 1 ? 's' : ''} since 1999, playoffs included. Average score: ${a.name} ${(pa / n).toFixed(1)}, ${b.name} ${(pb / n).toFixed(1)}.</p><div class="tw"><table><caption>Latest meetings</caption><tbody>${h.last.map(([d, t, aw, as, hm, hs]) => `<tr><td class="l">${new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}${t !== 'REG' ? ' (playoffs)' : ''}</td><td class="l">${as > hs ? `<b>${nm(aw)} ${as}</b>` : `${nm(aw)} ${as}`}</td><td class="l">at ${hs > as ? `<b>${nm(hm)} ${hs}</b>` : `${nm(hm)} ${hs}`}</td></tr>`).join('')}</tbody></table></div>`;
}
const ord = (n) => { const v = n % 100; return n + (v > 10 && v < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'); };

const pois = (l, r) => { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };
/** One plausible game. `home` gives which side is at home: 'a', 'b' or null. */
export function playGame(a, b, home, rand = Math.random) {
  const p = winp(a.elo - b.elo + (home === 'a' ? HFA : home === 'b' ? -HFA : 0));
  const total = (a.pf + b.pa + b.pf + a.pa) / 2; const margin = Math.max(-17, Math.min(17, 400 * Math.log10(p / (1 - p)) / 25));
  const ex = [Math.max(6, (total + margin) / 2), Math.max(6, (total - margin) / 2)]; const aWins = rand() < p;
  for (let n = 0; ; n++) {
    const q = ex.map((e) => [0, 1, 2, 3].map(() => { let s = 0; for (let i = pois(e / 21.6, rand); i--;) s += rand() < 0.6 ? 7 : 3; return s; }));
    const s = q.map((x) => x.reduce((m, v) => m + v, 0));
    if (s[0] === s[1]) { const o = rand() < 0.6 ? 3 : 6; q[0].push(aWins ? o : 0); q[1].push(aWins ? 0 : o); s[aWins ? 0 : 1] += o; }
    if (s[0] > s[1] === aWins || n > 60) return { q, s, p };
  }
}
