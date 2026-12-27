import season from '../data/generated/season.json';
import players from '../data/generated/players.json';
import h2h from '../data/generated/h2h.json';
import backtest from '../data/generated/backtest.json';
import raw from '../data/teams.json';
import history from '../data/champions.json';
import stadiums from '../data/stadiums.json';
import { winProb, ELO, DIVS, movement } from './model.mjs';
import { inOrder, cardOf } from './live.mjs';

export { season, players, h2h, backtest, stadiums, winProb, ELO, DIVS };
export const { meta } = season;
export const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const teams = Object.fromEntries(Object.entries(raw).map(([id, t]) => {
  const full = `${t.city} ${t.name}`; const slug = slugify(full);
  return [id, { id, full, slug, url: `/teams/${slug}/`, division: `${t.conf} ${t.div}`, ...t, ...season.rec[id], elo: season.elo[id], odds: season.odds[id], stats: season.stats[id] }];
}));
export const teamList = Object.values(teams).sort((a, b) => a.full.localeCompare(b.full));
export const byElo = Object.values(teams).sort((a, b) => a.elo.rank - b.elo.rank);
export const stadiumOf = (t) => stadiums.find((s) => s.id === t.stadium);

/** Places won or lost since the end of week `since`, by team: `div` in the division, `seed` in the conference. */
export const moves = movement(season.games, raw);
export const record = (t) => `${t.w}-${t.l}${t.d ? `-${t.d}` : ''}`;
export const rec3 = (w, l, d) => `${w}-${l}${d ? `-${d}` : ''}`;
export const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 >> 3) ^ 1 && n % 10] || 'th');
export const pctOdds = (p) => (p >= 0.995 ? '>99%' : p <= 0 ? '<1%' : p < 0.01 ? '<1%' : `${Math.round(p * 100)}%`);
export const fmt = (n, d = 0) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
/** White or navy, whichever reads better on a team colour. */
export const inkOn = (hex) => { const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0); const l = lum(hex), white = 1.05 / (l + 0.05), navy = (l + 0.05) / (lum("#12284c") + 0.05); return white >= 3 || white >= navy ? "#ffffff" : "#12284c"; };
export const date = (d, o = { month: 'short', day: 'numeric' }) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
export const longDate = (d) => date(d, { month: 'long', day: 'numeric', year: 'numeric' });
export const updatedText = `${new Date(meta.updated).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })} ET`;

/** Kickoff in ISO 8601 with the correct Eastern offset for that date. */
export function kickoff(g) {
  if (!g.time) return g.day;
  const probe = new Date(`${g.day}T17:00:00Z`);
  const est = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'short' }).format(probe).includes('EST');
  return `${g.day}T${g.time}:00${est ? '-05:00' : '-04:00'}`;
}
/** Games to play first, then finals from the newest. The browser moves live games to the front. */
export const cards = (games) => inOrder(games.map((g) => ({ g, ...cardOf(kickoff(g), Boolean(g.time), g.hs != null) }))).map((x) => x.g);
export const clock = (g) => { if (!g.time) return 'TBD'; const [h, m] = g.time.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'} ET`; };
export const ROUND = { WC: 'Wild Card', DIV: 'Divisional Round', CON: 'Conference Championships', SB: 'Super Bowl' };
export const weekName = (g) => (g.type === 'REG' ? `Week ${g.week}` : ROUND[g.type]);

const upcoming = season.games.filter((g) => g.hs == null);
export const nextWeek = upcoming.length ? upcoming[0].week : null;
export const currentWeek = nextWeek ?? season.games.at(-1).week;
export const gamesOf = (id) => season.games.filter((g) => g.home === id || g.away === id);
export const homeProb = (g) => winProb(teams[g.home].elo.r - teams[g.away].elo.r + (g.neutral ? 0 : ELO.hfa));

/** Ranks 1-32 for a per-team metric. */
export function rankBy(f, asc = false) { const s = Object.values(teams).map((t) => [t.id, f(t)]).sort((a, b) => (asc ? a[1] - b[1] : b[1] - a[1])); const o = {}; s.forEach(([id, v], i) => { o[id] = i && s[i - 1][1] === v ? o[s[i - 1][0]] : i + 1; }); return o; }
export const METRICS = [
  { k: 'ppg', label: 'Points per game', f: (t) => t.pf / t.stats.g, d: 1 },
  { k: 'papg', label: 'Points allowed per game', f: (t) => t.pa / t.stats.g, d: 1, asc: true },
  { k: 'ypg', label: 'Total yards per game', f: (t) => (t.stats.pass + t.stats.rush) / t.stats.gp, d: 1 },
  { k: 'passg', label: 'Net passing yards per game', f: (t) => t.stats.pass / t.stats.gp, d: 1 },
  { k: 'rushg', label: 'Rushing yards per game', f: (t) => t.stats.rush / t.stats.gp, d: 1 },
  { k: 'yag', label: 'Yards allowed per game', f: (t) => (t.stats.apass + t.stats.arush) / t.stats.gp, d: 1, asc: true },
  { k: 'to', label: 'Turnover margin', f: (t) => t.stats.tint + t.stats.tfr - t.stats.int - t.stats.fl, d: 0, sign: true },
  { k: 'sk', label: 'Sacks', f: (t) => t.stats.sk, d: 0 },
  { k: 'pen', label: 'Penalty yards per game', f: (t) => t.stats.peny / t.stats.gp, d: 1, asc: true },
];
export const ranks = Object.fromEntries(METRICS.map((m) => [m.k, rankBy(m.f, m.asc)]));
export const show = (m, v) => (m.sign && v > 0 ? '+' : '') + fmt(v, m.d).replace('-', '−');

// Champions: static history plus any Super Bowl the data feed has recorded since.
const R = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'], X = ['', 'X', 'XX', 'XXX', 'XL', 'L', 'LX', 'LXX', 'LXXX', 'XC'];
export const roman = (n) => (n === 50 ? '50' : X[Math.floor(n / 10)] + R[n % 10]);
export const superBowls = [...history.superBowls];
for (const s of season.sbs) if (!superBowls.some((x) => x.season === s.season)) {
  const w = s.hs > s.as ? 'home' : 'away', l = w === 'home' ? 'away' : 'home', sc = { home: s.hs, away: s.as };
  superBowls.push({ no: s.season - 1965, season: s.season, date: s.day, w: s[w], l: s[l], wn: teams[s[w]].full, ln: teams[s[l]].full, ws: sc[w], ls: sc[l], venue: s.stadium, city: '', mvp: null });
}
superBowls.sort((a, b) => b.no - a.no);
export const preSB = history.preSuperBowl; export const afl = history.afl;
export const titles = Object.values(teams).map((t) => {
  const won = superBowls.filter((s) => s.w === t.id), lost = superBowls.filter((s) => s.l === t.id); const nfl = preSB[t.id] ?? [];
  return { t, sb: won.length, lost: lost.length, won: won.map((s) => s.season).sort(), nfl, total: won.length + nfl.length, last: Math.max(0, ...won.map((s) => s.season), ...nfl), afl: afl[t.id] ?? [] };
}).sort((a, b) => b.total - a.total || b.sb - a.sb || b.lost - a.lost || a.t.full.localeCompare(b.t.full));
export const titlesOf = (id) => titles.find((x) => x.t.id === id);
export const champion = superBowls[0];
export const key = (a, b) => [a, b].sort().join('-');
