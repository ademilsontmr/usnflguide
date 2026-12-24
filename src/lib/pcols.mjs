// Column definitions shared by the static pages and the browser. [key, short label, full label, lowerIsBetter]
const c = (k, s, l, low) => [k, s, l, low];
export const COLS = {
  QB: [c('cmp', 'Cmp', 'Completions'), c('att', 'Att', 'Attempts'), c('py', 'Yds', 'Passing yards'), c('ptd', 'TD', 'Passing touchdowns'), c('int', 'Int', 'Interceptions', 1), c('rate', 'Rate', 'Passer rating'), c('ry', 'Rush', 'Rushing yards'), c('rtd', 'R TD', 'Rushing touchdowns')],
  RB: [c('ru', 'Car', 'Carries'), c('ry', 'Yds', 'Rushing yards'), c('ypc', 'Avg', 'Yards per carry'), c('rtd', 'TD', 'Rushing touchdowns'), c('rec', 'Rec', 'Receptions'), c('rcy', 'Rec yds', 'Receiving yards'), c('rctd', 'Rec TD', 'Receiving touchdowns')],
  WR: [c('tg', 'Tgt', 'Targets'), c('rec', 'Rec', 'Receptions'), c('rcy', 'Yds', 'Receiving yards'), c('ypr', 'Avg', 'Yards per catch'), c('rctd', 'TD', 'Receiving touchdowns')],
  DEF: [c('sk', 'Sacks', 'Sacks'), c('di', 'Int', 'Interceptions'), c('pd', 'PD', 'Passes defended'), c('ff', 'FF', 'Forced fumbles'), c('dtd', 'TD', 'Defensive touchdowns')],
  K: [c('fgm', 'FGM', 'Field goals made'), c('fga', 'FGA', 'Field goals tried'), c('fgp', 'Pct', 'Field goal percentage'), c('fgl', 'Long', 'Longest field goal'), c('xpm', 'XPM', 'Extra points made')],
}; COLS.TE = COLS.WR;
export const MAIN = { QB: 'py', RB: 'ry', WR: 'rcy', TE: 'rcy', DEF: 'sk', K: 'fgm' };
export const raw = (s, k) => (k === 'ypc' ? (s.ru ? (s.ry ?? 0) / s.ru : null) : k === 'ypr' ? (s.rec ? (s.rcy ?? 0) / s.rec : null) : k === 'fgp' ? (s.fga ? (100 * (s.fgm ?? 0)) / s.fga : null) : k === 'rate' ? s.rate ?? null : s[k] ?? 0);
export const val = (s, k) => { const v = raw(s, k); return v == null ? '–' : (['ypc', 'ypr', 'rate', 'fgp'].includes(k) ? v.toFixed(1) : v.toLocaleString('en-US')).replace('-', '−') + (k === 'fgp' ? '%' : ''); };
const od = (n) => n + (['th', 'st', 'nd', 'rd'][((n % 100) >> 3) ^ 1 && n % 10] || 'th');
export function playerTable(a, b) {
  const row = (l, x, y, d, rx, ry) => `<tr><td class="${d > 1e-9 ? 'w' : ''}">${x}${rx && rx <= 100 ? ` <small>${od(rx)}</small>` : ''}</td><th scope="row">${l}</th><td class="${d < -1e-9 ? 'w' : ''}">${y}${ry && ry <= 100 ? ` <small>${od(ry)}</small>` : ''}</td></tr>`;
  const head = (p) => `<th scope="col"><a class="tm" href="${p.u}">${p.t ? `<img src="/logos/sm/${p.t}.webp" width="40" height="40" alt="">` : ''}${p.n}</a></th>`; const C = COLS[a.g];
  const part = (h, k, gk) => `<tr class="grp"><th colspan="3" scope="colgroup">${h}</th></tr>${row('Games with stats', a[gk], b[gk], 0)}${C.map(([c, , l, low]) => { const x = raw(a[k], c), y = raw(b[k], c); return row(l, val(a[k], c), val(b[k], c), x == null || y == null ? 0 : (x - y) * (low ? -1 : 1), k === 's' ? a.rk[c] : 0, k === 's' ? b.rk[c] : 0); }).join('')}`;
  return `<table><thead><tr>${head(a)}<th scope="col">Statistic</th>${head(b)}</tr></thead><tbody>${row('Team', a.tn, b.tn, 0)}${row('Age', a.age, b.age, 0)}${part('This season', 's', 'gp')}${part('Career, regular season', 'c', 'cgp')}</tbody></table>`;
}
export function playerVerdict(a, b) { let x = 0, y = 0; for (const [k, , , low] of COLS[a.g]) { const p = raw(a.s, k), q = raw(b.s, k); if (p == null || q == null) continue; const d = (p - q) * (low ? -1 : 1); if (d > 0) x++; else if (d < 0) y++; } return x === y ? `${a.n} and ${b.n} are level this season, with ${x} categories each.` : `${x > y ? a.n : b.n} leads in ${Math.max(x, y)} of ${COLS[a.g].length} categories this season, ${x > y ? b.n : a.n} in ${Math.min(x, y)}.`; }
