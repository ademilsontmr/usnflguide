// Facts for the article published after each game.
//   node scripts/game.mjs list                    games that ended in the last 40 hours and have no article yet
//   node scripts/game.mjs facts 2026_16_WAS_MIN   score by quarter, scoring plays, team and player statistics
// The score must be equal in two sources: nflverse and the official NFL.com game page. Otherwise it stops.
import { readFile, readdir } from 'node:fs/promises'; import { pathToFileURL } from 'node:url'; import { parseCsv } from '../src/lib/csv.mjs'; import { parse } from './news.mjs'; import { utc } from './kickoffs.mjs';
const ROOT = new URL('../', import.meta.url); const json = async (p) => JSON.parse(await readFile(new URL(p, ROOT), 'utf8'));
const GAMES = 'https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv'; const HOURS = 40;
const ROUND = { WC: 'post-1', DIV: 'post-2', CON: 'post-3', SB: 'post-4' };
async function get(url) {
  for (let i = 0; ; i++) try { const r = await fetch(url, { signal: AbortSignal.timeout(60000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; usnflguide.com)' } }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.text(); } catch (e) { if (i >= 2) throw new Error(`${url}: ${e.message}`); await new Promise((r) => setTimeout(r, 2000 * (i + 1))); }
}
export const pageOf = (g, teams) => { const n = (t) => teams[t].name.toLowerCase().replace(/\s+/g, '-'); return `https://www.nfl.com/games/${n(g.away)}-at-${n(g.home)}-${g.season}-${ROUND[g.type] ?? `reg-${g.week}`}`; };
export async function finals() {
  return parseCsv(await get(GAMES)).filter((r) => /^\d+$/.test(r.away_score) && /^\d+$/.test(r.home_score)).map((r) => ({ id: r.game_id, season: +r.season, type: r.game_type, week: +r.week, day: r.gameday, time: r.gametime, away: r.away_team, home: r.home_team, as: +r.away_score, hs: +r.home_score, ot: r.overtime === '1', stadium: r.stadium, neutral: r.location === 'Neutral' }));
}
/** Games still without an article, oldest first. */
export const missing = (games, done, now = Date.now()) => games.filter((g) => g.time && !done.includes(g.id) && now - utc(g.day, g.time) < HOURS * 36e5).sort((a, b) => utc(a.day, a.time) - utc(b.day, b.time));
/** Reads the data NFL.com puts inside its own game page. */
export function read(html) {
  let s = ''; for (const m of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) s += JSON.parse(m[1]);
  const Q = {}; const walk = (x) => { if (!x || typeof x !== 'object') return; if (Array.isArray(x.queries)) for (const q of x.queries) { const d = q?.state?.data?.data; if (d && q.queryKey?.[0]) Q[q.queryKey[0]] ??= d; } for (const v of Object.values(x)) walk(v); };
  for (const m of s.matchAll(/^[0-9a-f]+:(\[.*"dehydratedAt".*)$/gm)) try { walk(JSON.parse(m[1])); } catch { /* not data */ }
  const box = Q.useFetchBoxScoreContainerData?.boxScoreProps, tabs = Q.useFetchDriveChartContainerData?.driveChartProps?.tabs, st = Q.useFetchTeamStatsContainerData; if (!box || !tabs || !st) throw new Error('The NFL.com page has no box score yet');
  const quarters = box.quarters.map((q) => [q.name, q.awayScore, q.homeScore]); const total = quarters.find((q) => /^TOT/.test(q[0]));
  // Drive totals (plays, yards, time) are left out: NFL.com counts penalties and kicks in them and they differ from the official ones.
  let as = 0, hs = 0; const scoring = [];
  for (const i of tabs[0].items) { if (!i.plays) continue; const a = +i.detail.awayTeam.score, h = +i.detail.homeTeam.score; if (a === as && h === hs) continue;
    const plays = i.plays.filter((p) => /touchdown|field goal is good|extra point is good|two-point conversion attempt|safety/i.test(p.detailsSecondaryText)).map((p) => [p.detailsPrimaryText, p.detailsSecondaryText.replace(/^\s*—\s*/, '').replace(/\s+/g, ' ')]);
    scoring.push({ by: a > as && h > hs ? 'both' : a > as ? 'away' : 'home', result: i.driveResult, plays, score: [a, h] }); as = a; hs = h; }
  const table = (t) => (t.stats ?? []).map((x) => ({ title: x.title, columns: x.table.columns.map((c) => c.accessibilityLabel), rows: [...x.table.rows, x.table.footer ?? []].map((r) => r.map((c) => c.text)).filter((r) => r.length) }));
  const drives = (tabs[1]?.quarters ?? []).flatMap((q) => q.items ?? []).filter((i) => i.plays).map((i) => ({ team: i.detail.awayTeam.isActive ? 'away' : 'home', result: i.driveResult, score: [+i.detail.awayTeam.score, +i.detail.homeTeam.score], plays: i.plays.filter((p) => !/^Timeout/.test(p.summaryPrimaryText)).map((p) => `${p.detailsPrimaryText}${p.summarySecondaryText?.startsWith('$') === false ? `, ${p.summarySecondaryText}` : ''}: ${p.detailsSecondaryText.replace(/^\s*—\s*/, '').replace(/\s+/g, ' ')}`) }));
  return { final: box.isPostGame === true, as: total?.[1], hs: total?.[2], quarters, scoring, away: table(st.awayTeam), home: table(st.homeTeam), drives, sum: [as, hs] };
}
/** Last names of everybody who scored a touchdown or a field goal, taken from the play text. */
export function scorers(scoring) {
  const S = new Set(); const last = (n) => n.replace(/^([A-Z][\w'’]*\.\s*)+/, '').replace(/ (Jr|Sr|I{2,3}|IV)\.?$/, ''); const N = "([A-Z][\\w'’]*\\.\\s?[A-Z][\\w'’.-]+(?: (?:Jr|Sr|II|III|IV)\\b\\.?)?)";
  for (const d of scoring) for (const [, text] of d.plays) {
    if (/field goal is good/i.test(text)) S.add(last(text.match(new RegExp(`${N} \\d+ [Yy]ard [Ff]ield [Gg]oal`))?.[1] ?? ''));
    else if (/touchdown/i.test(text) && !/nullified/i.test(text)) { const t = text.split(/touchdown/i)[0]; const pass = !/intercepted|fumbles|kicks|punts/i.test(t); const r = pass ? t.match(new RegExp(`${N} pass .*? to ${N}`)) : null; if (r) { S.add(last(r[1])); S.add(last(r[2])); } else if (pass) S.add(last([...t.matchAll(new RegExp(`${N} (?:up the middle|left|right|scrambles|kneels|FUMBLES)`, 'g'))].at(-1)?.[1] ?? '')); }
  }
  S.delete(''); return [...S];
}
export async function facts(id) {
  const g = (await finals()).find((x) => x.id === id); if (!g) throw new Error(`${id} has no final score in nflverse yet. Leave it for the next run`);
  const teams = await json('src/data/teams.json'); const url = pageOf(g, teams); const n = read(await get(url)); if (!n.final) throw new Error('NFL.com does not show the game as final');
  if (n.as !== g.as || n.hs !== g.hs) throw new Error(`The scores differ: nflverse ${g.as}-${g.hs}, NFL.com ${n.as}-${n.hs}. Do not publish`);
  if (n.sum[0] !== n.as || n.sum[1] !== n.hs) throw new Error('The scoring plays on NFL.com do not add up to the final score yet'); return { g, url, teams, ...n };
}
const key = (s) => s.toLowerCase().replace(/ (jr|sr|ii|iii|iv)\.?$/, '').replace(/[^a-z]/g, '');
/** Problems of an article about a game, compared with the two sources. */
export function compare(body, F, heads = []) {
  const P = [], hi = Math.max(F.as, F.hs), lo = Math.min(F.as, F.hs); const first = body.trim().split(/\n\s*\n/)[0];
  if (!first.replace(/[–—]/g, '-').includes(`${hi}-${lo}`)) P.push(`the first paragraph must give the final score as ${hi}-${lo}`);
  for (const h of heads) if (!h.includes(`${hi}-${lo}`)) P.push(`title and h1 must show the final score as ${hi}-${lo}`);
  for (const n of scorers(F.scoring)) if (!key(body).includes(key(n))) P.push(`${n} took part in a score and is not in the text`); return P;
}
async function main([cmd, id]) {
  const dir = new URL('src/content/news/', ROOT); const done = []; for (const f of await readdir(dir)) if (f.endsWith('.md')) done.push(parse(await readFile(new URL(f, dir), 'utf8')).meta.game);
  if (cmd === 'list') { const teams = await json('src/data/teams.json'); const l = missing(await finals(), done); console.log(l.length ? l.map((g) => `${g.id}  ${teams[g.away].name} ${g.as}, ${teams[g.home].name} ${g.hs}  ${g.day}  ${pageOf(g, teams)}`).join('\n') : 'No finished game without an article'); return; }
  if (cmd !== 'facts' || !id) throw new Error('Use: node scripts/game.mjs list | facts <game id>');
  const F = await facts(id), { g, teams } = F; const T = { away: teams[g.away], home: teams[g.home] }; const full = (t) => `${t.city} ${t.name}`; const out = (s = '') => console.log(s); const row = (r) => `| ${r.join(' | ')} |`;
  out(`# ${full(T.away)} ${F.as}, ${full(T.home)} ${F.hs}${g.ot ? ' (overtime)' : ''}`); out(`Game id ${g.id}; ${ROUND[g.type] ? g.type : `Week ${g.week}`} of ${g.season}; ${g.day} ${g.time} ET; ${g.stadium}${g.neutral ? ' (neutral site)' : ''}\nOfficial page: ${F.url}\nThe score is the same in nflverse and on NFL.com.`);
  out('\n## Score by quarter'); out(row(['Team', ...F.quarters.map((q) => q[0])])); out(row([T.away.name, ...F.quarters.map((q) => q[1])])); out(row([T.home.name, ...F.quarters.map((q) => q[2])]));
  out('\n## Scoring, in order'); for (const s of F.scoring) { out(`- ${s.by === 'both' ? 'Both teams' : T[s.by].name}: ${s.result}. Score after it: ${T.away.name} ${s.score[0]}, ${T.home.name} ${s.score[1]}`); for (const p of s.plays) out(`    ${p[0]}: ${p[1]}`); } out(`Must be named in the article: ${scorers(F.scoring).join(', ')}, and anybody who scored on a return or a safety`);
  for (const k of ['away', 'home']) for (const t of F[k]) { out(`\n## ${t.title}`); out(row(t.columns)); for (const r of t.rows) out(row(r)); }
  out('\n## Every drive, play by play'); for (const d of F.drives) { out(`- ${T[d.team].name}: ${d.result}; score ${d.score.join('-')}`); for (const l of d.plays) out(`    ${l}`); }
  const people = await json('src/data/generated/profiles.json'), { rosters } = await json('src/data/generated/rosters.json'); const page = Object.fromEntries(people.map((p) => [p.id, p.slug])); const names = new Set([...F.away, ...F.home].flatMap((t) => t.rows.map((r) => String(r[0]))).filter((x) => /^[A-Z]/.test(x) && x !== 'TEAM').map((x) => key(x)));
  const short = (n) => key(`${n[0]} ${n.split(' ').slice(1).join(' ')}`); out('\n## Full names and pages on this site'); for (const t of [g.away, g.home]) for (const l of Object.values(rosters[t] ?? {})) if (Array.isArray(l)) for (const p of l) if (Array.isArray(p) && names.has(short(String(p[1])))) out(`- ${p[1]} (${t}, ${p[2]}): ${page[p[6]] ? `/players/${page[p[6]]}/` : 'no page'}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
