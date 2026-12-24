// Every Thanksgiving game since 1999, plus the Wednesday and Friday games around it.
import { FRANCHISE } from '../src/lib/model.mjs'; import { thanksgiving, summary } from '../src/lib/holiday.mjs';
const fr = (t) => FRANCHISE[t] ?? t; const num = (v) => (v === '' || v === 'NA' || v == null ? null : +v);
/** Rows are [season, day, offset from Thursday, time ET, away, away points, home, home points, overtime]. */
const games = (rows) => rows.filter((r) => r.game_type === 'REG').map((r) => [+r.season, r.gameday, Math.round((Date.parse(r.gameday) - Date.parse(thanksgiving(+r.season))) / 864e5), r.gametime && r.gametime !== 'NA' ? r.gametime : null, fr(r.away_team), num(r.away_score), fr(r.home_team), num(r.home_score), +r.overtime || 0]).filter((g) => Math.abs(g[2]) <= 1).sort((a, b) => a[1].localeCompare(b[1]) || (a[3] ?? '').localeCompare(b[3] ?? ''));
/** Home opponents fixed by the league's rotation: the division, plus the visitors from the two divisions met three and four years earlier, with home and away swapped. One more game depends on last season's finish. */
export function rotation(rows, team, y, div) {
  const conf = (t) => div[t].slice(0, 3); const out = Object.keys(div).filter((t) => t !== team && div[t] === div[team]);
  for (const [back, same] of [[3, true], [4, false]]) { const met = rows.filter((r) => +r.season === y - back && r.game_type === 'REG').map((r) => [fr(r.away_team), fr(r.home_team)]).filter((g) => g.includes(team)); const n = {}; for (const g of met) { const o = g[0] === team ? g[1] : g[0]; if (div[o] !== div[team] && (conf(o) === conf(team)) === same) n[div[o]] = (n[div[o]] ?? 0) + 1; }
    const d = Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0]; out.push(...met.filter((g) => g[0] === team && div[g[1]] === d).map((g) => g[1])); }
  return out;
}
export function holiday(rows, div) { const g = games(rows); const y = summary(g).next.y; return { games: g, opp: { y, DET: rotation(rows, 'DET', y, div), DAL: rotation(rows, 'DAL', y, div) } }; }
