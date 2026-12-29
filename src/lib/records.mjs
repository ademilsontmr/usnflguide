// Won-lost records of one team: split by kind of game this season, and year by year since 1999.
const add = (r, m) => { r[m > 0 ? 0 : m < 0 ? 1 : 2]++; return r; };
const margin = (g, id) => (g.home === id ? g.hs - g.as : g.as - g.hs);
const LOST = { WC: 'Lost in the wild card round', DIV: 'Lost in the divisional round', CON: 'Lost the conference title game', SB: 'Lost the Super Bowl' };

/** This season's regular-season games: record in one-score games, last five and current streak. */
export function splits(games, id) {
  const l = games.filter((g) => g.type === 'REG' && g.hs != null && (g.home === id || g.away === id)).map((g) => margin(g, id));
  const kind = (m) => Math.sign(m); let n = 0; while (n < l.length && kind(l[l.length - 1 - n]) === kind(l.at(-1))) n++;
  return { close: l.filter((m) => Math.abs(m) <= 8).reduce(add, [0, 0, 0]), five: l.slice(-5).reduce(add, [0, 0, 0]), streak: l.length ? { kind: kind(l.at(-1)), n } : null };
}

/** How a team's postseason ended. `post` holds [round, day, away, points, home, points]. */
export function ending(post, id) {
  const mine = post.filter((g) => g[2] === id || g[4] === id).at(-1); if (!mine) return null;
  const won = (mine[2] === id ? mine[3] - mine[5] : mine[5] - mine[3]) > 0;
  return won ? (mine[0] === 'SB' ? 'Won the Super Bowl' : null) : LOST[mine[0]];
}

/** Every finished season of a team, newest first. */
export function byYear(seasons, id) {
  return seasons.flatMap((s) => { const hit = Object.entries(s.div).find(([, l]) => l.some((r) => r[0] === id)); if (!hit) return [];
    const [div, l] = hit; const i = l.findIndex((r) => r[0] === id); const r = l[i]; return [{ y: s.y, rec: r.slice(1, 4), div, place: i + 1, in: r[6] === 1, end: r[6] === 1 ? ending(s.post, id) ?? 'Reached the playoffs' : 'Missed the playoffs' }];
  }).sort((a, b) => b.y - a.y);
}

/** Added record of a list of seasons. */
export const total = (list) => list.reduce((s, x) => s.map((v, i) => v + x.rec[i]), [0, 0, 0]);
