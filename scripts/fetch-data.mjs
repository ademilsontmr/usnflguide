// Downloads open NFL data, validates it, and writes compact JSON for the static build.
// If any source is down or looks wrong, the last good snapshot committed to the repo is used.
import { writeFile, readFile, mkdir, readdir } from 'node:fs/promises';
import { parseCsv } from '../src/lib/csv.mjs';
import { extra } from './extra-data.mjs'; import { venues } from './venues.mjs'; import { holiday } from './holiday.mjs';
import { live, guardTimes, kickoffTimes, guardGames, guardPlayers, listVersion, snapshot } from './guard.mjs'; import { kickoffs } from './kickoffs.mjs';
import { FRANCHISE, ELO, runElo, buildSeason, seedConference, simulateSeason, passerRating, winProb } from '../src/lib/model.mjs';
import { second, compareSources } from './second-source.mjs';

const OUT = new URL('../src/data/generated/', import.meta.url);
const PUB = new URL('../public/data/', import.meta.url);
const teams = JSON.parse(await readFile(new URL('../src/data/teams.json', import.meta.url), 'utf8'));
const GAMES = 'https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv';
// The daily article is a source too: the monitor sees this file change and the next data update publishes the article.
const NEWS = 'https://raw.githubusercontent.com/ademilsontmr/usnflguide/main/src/content/news/latest.json';
const REL = 'https://github.com/nflverse/nflverse-data/releases/download';
const teamUrl = (s) => `${REL}/stats_team/stats_team_week_${s}.csv`;
const playerUrl = (s) => `${REL}/stats_player/stats_player_reg_${s}.csv`;
const save = (dir, n, d) => writeFile(new URL(n, dir), JSON.stringify(d));
const num = (v) => (v === '' || v === 'NA' || v == null ? null : +v);
const fr = (t) => FRANCHISE[t] ?? t;

async function get(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return { text: await r.text(), etag: r.headers.get('etag')?.replace(/^W\//, '') ?? null };
    } catch (e) { if (i >= 2) throw new Error(`${url}: ${e.message}`); await new Promise((r) => setTimeout(r, 1500 * (i + 1))); }
  }
}

function loadGames(text) {
  const rows = parseCsv(text);
  if (rows.length < 7000) throw new Error(`games.csv has only ${rows.length} rows`);
  const g = rows.map((r) => ({
    id: r.game_id, season: +r.season, type: r.game_type, week: +r.week, day: r.gameday, time: r.gametime || null,
    away: fr(r.away_team), home: fr(r.home_team), as: num(r.away_score), hs: num(r.home_score), ot: r.overtime === '1',
    neutral: r.location === 'Neutral', stadium: r.stadium, ac: r.away_coach, hc: r.home_coach, aq: r.away_qb_name, hq: r.home_qb_name,
  }));
  const bad = g.find((x) => !teams[x.home] || !teams[x.away]);
  if (bad) throw new Error(`Unknown team in ${bad.id}`);
  return g.sort((a, b) => a.day.localeCompare(b.day) || (a.time ?? '').localeCompare(b.time ?? ''));
}

function teamStats(text) {
  const S = {}; const blank = () => ({ gp: 0, pass: 0, rush: 0, cmp: 0, att: 0, ptd: 0, int: 0, rtd: 0, car: 0, fl: 0, sk: 0, tint: 0, tfr: 0, pen: 0, peny: 0, fgm: 0, fga: 0, fd: 0, apass: 0, arush: 0 });
  for (const t in teams) S[t] = blank();
  for (const r of parseCsv(text)) {
    if (r.season_type !== 'REG') continue;
    const s = S[fr(r.team)], o = S[fr(r.opponent_team)]; if (!s || !o) continue; const n = (k) => num(r[k]) ?? 0;
    const pass = n('passing_yards') - Math.abs(n('sack_yards_lost'));
    s.gp++; s.pass += pass; s.rush += n('rushing_yards'); s.cmp += n('completions'); s.att += n('attempts'); s.ptd += n('passing_tds'); s.int += n('passing_interceptions');
    s.rtd += n('rushing_tds'); s.car += n('carries'); s.fl += n('fumbles_lost_total'); o.sk += n('sacks_suffered'); s.tint += n('def_interceptions'); s.tfr += n('fumble_recovery_opp');
    s.pen += n('penalties'); s.peny += n('penalty_yards'); s.fgm += n('fg_made'); s.fga += n('fg_att'); s.fd += n('passing_first_downs') + n('rushing_first_downs');
    o.apass += pass; o.arush += n('rushing_yards');
  }
  if (Object.values(S).some((s) => !s.gp)) throw new Error('Team stats incomplete');
  return S;
}

/** Team leaders count only what a player did for that team, so somebody traded in midseason can lead two of them. */
export function teamLeaders(rows, all) {
  const K = { cmp: 'completions', att: 'attempts', py: 'passing_yards', ptd: 'passing_tds', int: 'passing_interceptions', ru: 'carries', ry: 'rushing_yards', rtd: 'rushing_tds', rec: 'receptions', tg: 'targets', rcy: 'receiving_yards', rctd: 'receiving_tds', sk: 'def_sacks', di: 'def_interceptions', pd: 'def_pass_defended' };
  const M = {}; for (const r of rows) { const t = fr(r.team); if (r.season_type !== 'REG' || !teams[t]) continue; const x = (M[`${t}|${r.player_id}`] ??= { id: r.player_id, n: r.player_display_name, t, p: r.position, gp: 0, ...Object.fromEntries(Object.keys(K).map((k) => [k, 0])) }); x.gp++; for (const k in K) x[k] += num(r[K[k]]) ?? 0; }
  const list = rows.length ? Object.values(M) : all; for (const p of list) if (p.att) p.rate = +passerRating({ cmp: p.cmp, att: p.att, yds: p.py, td: p.ptd, int: p.int }).toFixed(1);
  const out = {}; for (const t in teams) { const l = list.filter((p) => p.t === t); const b = (k) => l.filter((p) => p[k] > 0).sort((a, c) => c[k] - a[k])[0] ?? null; out[t] = { pass: b('py'), rush: b('ry'), rec: b('rcy'), sack: b('sk'), int: b('di') }; }
  return out;
}

function players(text, weekRows) {
  const all = parseCsv(text).map((r) => {
    const n = (k) => num(r[k]) ?? 0;
    return { id: r.player_id, n: r.player_display_name, t: fr(r.recent_team), p: r.position, gp: n('games'), cmp: n('completions'), att: n('attempts'), py: n('passing_yards'), ptd: n('passing_tds'), int: n('passing_interceptions'),
      ru: n('carries'), ry: n('rushing_yards'), rtd: n('rushing_tds'), rec: n('receptions'), tg: n('targets'), rcy: n('receiving_yards'), rctd: n('receiving_tds'), sk: n('def_sacks'), di: n('def_interceptions'), pd: n('def_pass_defended'), fgm: n('fg_made'), fga: n('fg_att'), ppr: +n('fantasy_points_ppr').toFixed(1) };
  }).filter((p) => teams[p.t]);
  if (all.length < 300) throw new Error('Player stats incomplete');
  const gp = Math.max(...all.map((p) => p.gp));
  for (const p of all) if (p.att) p.rate = +passerRating({ cmp: p.cmp, att: p.att, yds: p.py, td: p.ptd, int: p.int }).toFixed(1);
  const top = (k, n = 15, f = () => true) => all.filter((p) => p[k] > 0 && f(p)).sort((a, b) => b[k] - a[k]).slice(0, n);
  const leaders = { py: top('py'), ptd: top('ptd'), rate: top('rate', 15, (p) => p.att >= 14 * (gp - 1)), ry: top('ry'), rtd: top('rtd'), rcy: top('rcy'), rec: top('rec'), rctd: top('rctd'), sk: top('sk'), di: top('di'), ppr: top('ppr') };
  return { leaders, byTeam: teamLeaders(weekRows, all) };
}

/** Out-of-sample style check: each game is predicted before its result updates the ratings. */
function backtest(games) {
  let n = 0, hit = 0, brier = 0, homeWins = 0; const b = {};
  runElo(games, (g, p) => {
    if (g.season < 2005 || g.hs === g.as) return;
    const y = g.hs > g.as ? 1 : 0; n++; homeWins += y; hit += (p > 0.5) === (y === 1) ? 1 : 0; brier += (p - y) ** 2;
    const fav = Math.max(p, 1 - p); const k = Math.min(80, Math.floor(fav * 20) * 5); (b[k] ??= [0, 0, 0]); b[k][0]++; b[k][1] += fav; b[k][2] += (p > 0.5) === (y === 1) ? 1 : 0;
  });
  return { from: 2005, n, accuracy: hit / n, brier: brier / n, home: homeWins / n, buckets: Object.entries(b).map(([k, v]) => ({ from: +k, n: v[0], predicted: v[1] / v[0], actual: v[2] / v[0] })) };
}

async function main() {
  await mkdir(OUT, { recursive: true }); await mkdir(PUB, { recursive: true });
  const src = {}; const g0 = await get(GAMES); src[GAMES] = g0.etag;
  const games = loadGames(g0.text);
  // What the live site knows. If it cannot be read the build stops, so nothing is ever compared with thin air.
  const [ledger, before] = await Promise.all([live('ledger.json'), live('version.json')]); const history = JSON.parse(await readFile(new URL('../src/data/history.json', import.meta.url), 'utf8'));
  const G = guardGames(games, history, ledger?.finals);
  const played = games.filter((g) => g.hs != null); 
  // A new season takes over once all 32 teams have played in it. Until then its games are kept in `future`.
  let season = played.at(-1).season; while (new Set(played.filter((g) => g.season === season && g.type === 'REG').flatMap((g) => [g.home, g.away])).size < 32) season--;
  const [ts, ps, other] = await Promise.all([get(teamUrl(season)), get(playerUrl(season)), second(games, season)]);
  const check = compareSources(games, other, { times: ledger?.times, season }); check.diff.forEach((x) => console.warn(`SECOND SOURCE: ${x}`)); console.log(`Second source: ${check.ok ? `${check.games} games compared, ${check.diff.length} different, ${check.unset} without a set time` : 'not read'}`);
  src[teamUrl(season)] = ts.etag; src[playerUrl(season)] = ps.etag;

  const regRows = parseCsv(ps.text); const X = await extra({ get, games, season, teams, regNow: regRows, slugs: ledger?.slugs, must: Object.keys(before?.sources ?? {}) });
  const snap = snapshot({ rosters: X.rosters, inj: X.inj, regRows }); const L = guardPlayers(snap, ledger, ledger?.season === season); Object.assign(src, X.src); try { src[NEWS] = listVersion(await get(NEWS), await readFile(new URL('../src/content/news/latest.json', import.meta.url), 'utf8')); } catch (e) { console.warn(`Article list not read: ${e.message}`); if (before?.sources?.[NEWS]) src[NEWS] = before.sources[NEWS]; }
  const { ratings, snaps } = runElo(games);
  const cur = games.filter((g) => g.season === season);
  const margin = (g) => (g.hs == null ? null : g.hs - g.as);
  const T = buildSeason(cur.filter((g) => g.type === 'REG'), teams, margin);
  const standings = {}; for (const c of ['AFC', 'NFC']) standings[c] = seedConference(T, teams, c, 16);
  const odds = simulateSeason({ games: cur, teams, ratings });

  const weeks = Object.keys(snaps[season]).map(Number).sort((a, b) => a - b);
  const order = (r) => Object.keys(teams).sort((a, b) => r[b] - r[a]);
  const now = order(ratings), prev = weeks.length > 1 ? order(snaps[season][weeks.at(-2)]) : now;
  const elo = {}; for (const t in teams) elo[t] = { r: Math.round(ratings[t]), rank: now.indexOf(t) + 1, prev: prev.indexOf(t) + 1, hist: weeks.map((w) => Math.round(snaps[season][w][t])) };

  // Head to head and all-time (since 1999) records
  const h2h = {}, since = {};
  for (const t in teams) since[t] = { w: 0, l: 0, d: 0, pw: 0, pl: 0, best: null, seasons: {} };
  for (const g of played) {
    const [a, b] = [g.away, g.home].sort(); const x = (h2h[`${a}-${b}`] ??= { a: 0, b: 0, d: 0, pa: 0, pb: 0, last: [] });
    const am = a === g.home ? g.hs - g.as : g.as - g.hs; x[am > 0 ? 'a' : am < 0 ? 'b' : 'd']++;
    x.pa += a === g.home ? g.hs : g.as; x.pb += a === g.home ? g.as : g.hs; x.last.push([g.day, g.type, g.away, g.as, g.home, g.hs]);
    for (const [t, m] of [[g.home, g.hs - g.as], [g.away, g.as - g.hs]]) {
      const s = since[t]; if (g.type === 'REG') { s[m > 0 ? 'w' : m < 0 ? 'l' : 'd']++; const y = (s.seasons[g.season] ??= [0, 0, 0]); y[m > 0 ? 0 : m < 0 ? 1 : 2]++; } else s[m > 0 ? 'pw' : 'pl']++;
    }
  }
  for (const k in h2h) h2h[k].last = h2h[k].last.slice(-6).reverse();

  const stats = teamStats(ts.text); const pl = players(ps.text, X.weekRows);
  for (const t in teams) Object.assign(stats[t], { pf: T[t].pf, pa: T[t].pa, g: T[t].w + T[t].l + T[t].d });
  const rec = {}; for (const t in T) { const { g, ...r } = T[t]; rec[t] = r; }
  const future = games.filter((g) => g.season > season);
  const sbs = played.filter((g) => g.type === 'SB' && g.season >= 2025).map(({ season, day, away, home, as, hs, stadium }) => ({ season, day, away, home, as, hs, stadium }));
  const meta = { season, updated: new Date().toISOString(), lastGame: played.at(-1).day, played: cur.filter((g) => g.hs != null).length, scheduled: cur.length };

  await Promise.all([
    save(OUT, 'season.json', { meta, games: cur, future, standings, rec, odds, elo, stats, sbs, since }),
    save(OUT, 'players.json', pl), save(OUT, 'venues.json', venues(parseCsv(g0.text), JSON.parse(await readFile(new URL('../src/data/stadiums.json', import.meta.url))))), save(OUT, 'thanksgiving.json', holiday(parseCsv(g0.text), Object.fromEntries(Object.entries(teams).map(([t, x]) => [t, `${x.conf} ${x.div}`])))), save(OUT, 'h2h.json', h2h), save(OUT, 'backtest.json', backtest(games)),
    save(PUB, 'h2h.json', h2h), save(OUT, 'rosters.json', { rosters: X.rosters, inj: X.inj }), save(OUT, 'profiles.json', X.list), save(OUT, 'seasons.json', X.seasons),
    save(PUB, 'version.json', { built: meta.updated, sources: src }),
    save(PUB, 'ledger.json', { season, finals: Object.fromEntries(played.filter((g) => !(g.id in history)).map((g) => [g.id, `${g.as}-${g.hs}`])), slugs: X.slugs, times: kickoffTimes(cur), ...snap }),
  ]);
  const changes = [...G.changes, ...guardTimes(cur, ledger?.times), ...L.changes], review = [...G.review, ...L.review]; const count = (...k) => changes.filter((c) => k.includes(c[0])).length; const finals = count('scores');
  const teamChange = ledger && before?.sources?.[teamUrl(season)] !== ts.etag ? 32 : 0;
  const articles = (await readdir(new URL('../src/content/news/', import.meta.url))).filter((f) => f.endsWith('.md')).length;
  await save(PUB, 'status.json', { built: meta.updated, season, first: !ledger, sources: src, next: kickoffs(games), review, check,
    cats: { news: [articles, before?.sources?.[NEWS] !== src[NEWS] ? 1 : 0], injuries: [Object.keys(snap.hurt).length, count('injuries')], rosters: [Object.keys(snap.roster).length, count('rosters')], standings: [32, finals ? 32 : 0], players: [regRows.length, count('players')], teams: [32, teamChange], schedule: [games.length, finals + count('times')], records: [Object.keys(history).length + meta.played, finals] },
    changes: [...changes.filter((c) => c[0] !== 'players').slice(0, 80), ...(count('players') ? [['players', `${count('players')} jogadores com novos totais na temporada`]] : [])] });
  review.forEach((r) => console.warn(`REVIEW: ${r}`)); console.log(`Compared with the live site: ${changes.length} changes, ${review.length} to review`);
  console.log(`Data ok: season ${season}, ${meta.played}/${meta.scheduled} games, last ${meta.lastGame}`);
}

if (process.env.OFFLINE) console.log('OFFLINE: using committed snapshot');
else try { await main(); } catch (e) {
  // On Cloudflare a failed update must stop here: the last good version stays online instead of the older copy in git.
  if (process.env.CF_PAGES || process.env.STRICT) { console.error(`STOPPED, the live site was not touched. ${e.message}`); process.exit(1); }
  try { await readFile(new URL('season.json', OUT)); } catch { throw e; }
  console.warn(`WARNING: keeping previous snapshot. ${e.message}`);
}
