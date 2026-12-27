// Chooses the articles shown at the end of an article by how close their subjects are. Nothing unrelated is used to fill the list.
const DAY = 864e5; const COMMON = new Set('a an and are as at by can each every for from how in is it its need needs of on or the their this to two three four five up vs what when where who why win wins with without nfl football game games week score scores scored scoring recap stats quarter player players means mean next result matters remaining schedule before after changed takeaway takeaways bottom line watch common questions season team teams date dates 2025 2026 2027 2028'.split(' '));
const memo = (f) => { const M = new WeakMap(); return (k, x) => { if (!M.has(k)) M.set(k, f(k, x)); return M.get(k); }; }; // each article is read once, however many there are
const namesOf = memo((T) => new Set(Object.values(T).flatMap((t) => `${t.city} ${t.name}`.toLowerCase().split(/[^a-z]+/))));
const words = memo((a, names) => new Set([a.keyword, a.h1, ...a.secondary, ...(a.headings ?? []).map((h) => h.text)].join(' ').toLowerCase().replace(/[’']s?\b/g, '').split(/[^a-z]+/).filter((w) => w.length > 2 && !COMMON.has(w) && !names.has(w))));
const time = (a) => Date.parse(a.at ?? `${a.published}T12:00:00Z`);
/** Points of `b` as the next reading after `a`. `T` holds the teams (conf, div, city, name). */
export function affinity(a, b, T) {
  const names = namesOf(T); const A = new Set(a.teams), shared = b.teams.filter((t) => A.has(t)).length;
  const div = (x) => new Set(x.teams.map((t) => `${T[t].conf} ${T[t].div}`)), conf = (x) => new Set(x.teams.map((t) => T[t].conf)); const meet = (p, q) => [...p].some((v) => q.has(v));
  let s = shared ? 3 + (4 * shared) / Math.sqrt(a.teams.length * b.teams.length) : 0; // the same teams, more when they are the center of both
  if (a.links?.includes(b.url) || b.links?.includes(a.url)) s += 4; // one of them already cites the other
  if (meet(div(a), div(b))) s += 1.5; else if (meet(conf(a), conf(b))) s += 0.5; // rivals in the same race
  if (a.game && b.game && a.game.slice(0, 7) === b.game.slice(0, 7) && meet(conf(a), conf(b))) s += 1; // games of the same week that move the same standings
  const W = words(b, names); s += Math.min(3, [...words(a, names)].filter((w) => W.has(w)).length); // the same subject: wild card, playoff, tiebreakers, a player
  return s - Math.min(2, Math.abs(time(a) - time(b)) / DAY / 15); // records of long ago interest less
}
/** Up to `n` related articles, the closest first. Articles published more than three days later are left out: after that
    an old page never changes again, so updates upload and announce only what is new. */
export const readNext = (list, a, T, n = 3) => list.filter((b) => b !== a && time(b) - time(a) < 3 * DAY).map((b) => [affinity(a, b, T), b]).filter(([s]) => s >= 2).sort((x, y) => y[0] - x[0] || time(y[1]) - time(x[1]) || x[1].slug.localeCompare(y[1].slug)).slice(0, n).map(([, b]) => b);
