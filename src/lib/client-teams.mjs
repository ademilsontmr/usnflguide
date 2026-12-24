// Compact per-team object used by the interactive pages.
import { teams, METRICS, ranks, show, record, pctOdds, players, titlesOf, gamesOf } from './data.mjs';
const L = players.byTeam;
export const CT = Object.fromEntries(Object.values(teams).map((t) => { const g = gamesOf(t.id).filter((x) => x.hs != null).at(-1); const ti = titlesOf(t.id); return [t.id, { id: t.id, name: t.name, full: t.full, city: t.city, url: t.url, c: t.color, rec: record(t), pct: t.pct, rank: t.elo.rank, elo: t.elo.r, pf: +(t.pf / t.stats.g).toFixed(1), pa: +(t.pa / t.stats.g).toFixed(1), po: pctOdds(t.odds.po), pon: t.odds.po, sb: pctOdds(t.odds.sb), sbn: t.odds.sb, ti: ti.total, sbw: ti.sb, qb: L[t.id].pass.n, rb: L[t.id].rush.n, wr: L[t.id].rec.n, coach: g.home === t.id ? g.hc : g.ac, m: Object.fromEntries(METRICS.map((m) => [m.k, [show(m, m.f(t)), ranks[m.k][t.id]]])) }]; }));
export const M = METRICS.map(({ k, label }) => ({ k, label }));
