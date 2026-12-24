/** Thanksgiving is the fourth Thursday of November. */
export const thanksgiving = (y) => { const d = new Date(Date.UTC(y, 10, 1)); return `${y}-11-${22 + ((11 - d.getUTCDay()) % 7)}`; };
/** Records, extremes and the next date, from the rows written by scripts/holiday.mjs. */
export function summary(rows) {
  const all = rows.filter((g) => g[2] === 0), done = all.filter((g) => g[5] != null); const T = {}; const pick = (f) => done.reduce((b, g) => (b == null || f(g) >= f(b) ? g : b), null);
  for (const g of done) for (const [t, p, q, h] of [[g[4], g[5], g[7], 0], [g[6], g[7], g[5], 1]]) { const x = (T[t] ??= { id: t, w: 0, l: 0, d: 0, pf: 0, pa: 0, last: 0 }); x[p > q ? 'w' : p < q ? 'l' : 'd']++; x.pf += p; x.pa += q; x.last = g[0]; }
  const table = Object.values(T).map((x) => { const n = x.w + x.l + x.d; return { ...x, n, pct: (x.w + x.d / 2) / n }; }).sort((a, b) => b.n - a.n || b.pct - a.pct || (b.pf - b.pa) / b.n - (a.pf - a.pa) / a.n);
  const y = done.at(-1)[0]; const open = all.filter((g) => g[5] == null); const nextYear = open[0]?.[0] ?? y + 1;
  return { all, done, table, y, latest: rows.filter((g) => g[0] === y && g[5] != null), next: { y: nextYear, day: thanksgiving(nextYear), games: rows.filter((g) => g[0] === nextYear && g[5] == null) }, high: pick((g) => g[5] + g[7]), low: pick((g) => -(g[5] + g[7])), rout: pick((g) => Math.abs(g[5] - g[7])), most: pick((g) => Math.max(g[5], g[7])), close: done.filter((g) => Math.abs(g[5] - g[7]) <= 3).length, ot: done.filter((g) => g[8]).length, ppg: done.reduce((n, g) => n + g[5] + g[7], 0) / done.length, homeWins: done.filter((g) => g[7] > g[5]).length };
}
