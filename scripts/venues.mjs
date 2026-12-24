// What has happened in each current stadium since 1999, worked out from the same games file as the rest of the site.
import { FRANCHISE } from '../src/lib/model.mjs';
const fr = (t) => FRANCHISE[t] ?? t; const num = (v) => (v === '' || v === 'NA' || v == null ? null : +v);
// The source gives one id to a place, so a new building on the old site needs its first season here.
const ID = { 'acrisure-stadium': 'PIT00', 'allegiant-stadium': 'VEG00', 'arrowhead-stadium': 'KAN00', 'att-stadium': 'DAL00', 'bank-of-america-stadium': 'CAR00', 'caesars-superdome': 'NOR00', 'empower-field-at-mile-high': 'DEN00', 'everbank-stadium': 'JAX00', 'ford-field': 'DET00', 'gillette-stadium': 'BOS00', 'hard-rock-stadium': 'MIA00', 'highmark-stadium': 'BUF00', 'huntington-bank-field': 'CLE00', 'lambeau-field': 'GNB00', 'levis-stadium': 'SFO01', 'lincoln-financial-field': 'PHI00', 'lucas-oil-stadium': 'IND00', 'lumen-field': 'SEA00', 'mt-bank-stadium': 'BAL00', 'mercedes-benz-stadium': 'ATL97', 'metlife-stadium': 'NYC01', 'nissan-stadium': 'NAS00', 'northwest-stadium': 'WAS00', 'paycor-stadium': 'CIN00', 'raymond-james-stadium': 'TAM00', 'reliant-stadium': 'HOU00', 'sofi-stadium': 'LAX01', 'soldier-field': 'CHI98', 'state-farm-stadium': 'PHO00', 'us-bank-stadium': 'MIN01' };
export function venues(rows, stadiums) {
  const done = rows.filter((r) => num(r.home_score) != null).map((r) => ({ y: +r.season, type: r.game_type, day: r.gameday, a: fr(r.away_team), as: +r.away_score, h: fr(r.home_team), hs: +r.home_score, n: r.location === 'Neutral', id: r.stadium_id, name: r.stadium, roof: r.roof, temp: num(r.temp), wind: num(r.wind) }));
  const avg = {}; for (const g of done) if (g.type === 'REG') { const x = (avg[g.y] ??= [0, 0]); x[0]++; x[1] += g.as + g.hs; }
  const row = (g) => g && [g.y, g.type, g.day, g.a, g.as, g.h, g.hs]; const max = (l, f) => l.reduce((b, g) => (b == null || f(g) > f(b) ? g : b), null); const out = {};
  for (const s of stadiums) {
    const all = done.filter((g) => g.id === ID[s.id] && g.y >= s.opened && !/Tottenham/.test(g.name)); if (!all.length) throw new Error(`No games found for ${s.name}`);
    const home = all.filter((g) => g.type === 'REG' && s.teams.includes(g.h) && !g.n); const post = all.filter((g) => g.type !== 'REG' && g.type !== 'SB'); const rec = {};
    for (const t of s.teams) { const r = (rec[t] = [0, 0, 0]); for (const g of home) if (g.h === t) r[g.hs > g.as ? 0 : g.hs < g.as ? 1 : 2]++; }
    const lg = home.reduce((n, g) => n + avg[g.y][1] / avg[g.y][0], 0) / home.length; const w = (f, l) => { const g = max(l, f); return g && [...row(g), g.temp, g.wind]; };
    out[s.id] = { from: Math.min(...all.map((g) => g.y)), n: home.length, rec, ppg: +(home.reduce((n, g) => n + g.hs + g.as, 0) / home.length).toFixed(1), lg: +lg.toFixed(1), post: post.map(row), high: row(max(all, (g) => g.hs + g.as)), rout: row(max(all.filter((g) => s.teams.includes(g.h) && !g.n), (g) => g.hs - g.as)),
      cold: w((g) => -g.temp, all.filter((g) => g.temp != null)), hot: w((g) => g.temp, all.filter((g) => g.temp != null)), wind: w((g) => g.wind, all.filter((g) => g.wind != null)), roof: s.roof === 'Retractable' ? [all.filter((g) => g.roof === 'open').length, all.filter((g) => g.roof === 'closed').length] : null };
  }
  return out;
}
