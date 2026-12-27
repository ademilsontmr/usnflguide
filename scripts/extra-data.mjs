// Rosters, injuries, player pages and past seasons. Called by fetch-data.mjs.
import { readFile, writeFile } from 'node:fs/promises';
import { parseCsv } from '../src/lib/csv.mjs';
import { FRANCHISE, buildSeason, orderDivision, passerRating } from '../src/lib/model.mjs';
const REL = 'https://github.com/nflverse/nflverse-data/releases/download';
const num = (v) => (v === '' || v === 'NA' || v == null ? 0 : +v); const fr = (t) => FRANCHISE[t] ?? t;
export const url = { roster: (s) => `${REL}/rosters/roster_${s}.csv`, inj: (s) => `${REL}/injuries/injuries_${s}.csv`, week: (s) => `${REL}/stats_player/stats_player_week_${s}.csv`, reg: (s) => `${REL}/stats_player/stats_player_reg_${s}.csv`, bio: `${REL}/players/players.csv` };
const F = { cmp: 'completions', att: 'attempts', py: 'passing_yards', ptd: 'passing_tds', int: 'passing_interceptions', ru: 'carries', ry: 'rushing_yards', rtd: 'rushing_tds', rec: 'receptions', tg: 'targets', rcy: 'receiving_yards', rctd: 'receiving_tds', sk: 'def_sacks', di: 'def_interceptions', pd: 'def_pass_defended', ff: 'def_fumbles_forced', dtd: 'def_tds', fgm: 'fg_made', fga: 'fg_att', fgl: 'fg_long', xpm: 'pat_made', xpa: 'pat_att' };
const line = (r) => { const o = {}; for (const k in F) { const v = num(r[F[k]]); if (v) o[k] = v; } if (o.att) o.rate = +passerRating({ cmp: o.cmp ?? 0, att: o.att, yds: o.py ?? 0, td: o.ptd ?? 0, int: o.int ?? 0 }).toFixed(1); return o; };
export const group = (p) => (['QB', 'WR', 'TE', 'K'].includes(p) ? p : ['RB', 'FB', 'HB'].includes(p) ? 'RB' : ['P', 'LS', 'C', 'G', 'T', 'OL', 'OT', 'OG'].includes(p) ? null : 'DEF');
// Totals only grow during a season, so a page that exists never disappears before the next one.
const notable = (g, s) => ({ QB: s.att >= 120, RB: (s.ry ?? 0) + (s.rcy ?? 0) >= 420, WR: s.rcy >= 420, TE: s.rcy >= 350, K: s.fga >= 18, DEF: s.sk >= 6 || s.di >= 3 })[g];
const slugify = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const OLD = { 'AFC East': 'BUF IND MIA NE NYJ', 'AFC Central': 'BAL CIN CLE JAX PIT TEN', 'AFC West': 'DEN KC LV LAC SEA', 'NFC East': 'ARI DAL NYG PHI WAS', 'NFC Central': 'CHI DET GB MIN TB', 'NFC West': 'ATL CAR LA NO SF' };
function pastSeason(y, games, teams, rows) {
  const A = {}; const divs = {};
  if (y < 2002) for (const k in OLD) for (const t of OLD[k].split(' ')) { const [conf, div] = k.split(' '); A[t] = { conf, div }; } else for (const t in teams) A[t] = { conf: teams[t].conf, div: teams[t].div };
  for (const t in A) (divs[`${A[t].conf} ${A[t].div}`] ??= []).push(t);
  const reg = games.filter((g) => g.type === 'REG' && g.hs != null), post = games.filter((g) => g.type !== 'REG' && g.hs != null);
  const T = buildSeason(reg, A, (g) => g.hs - g.as); const po = new Set(post.flatMap((g) => [g.home, g.away]));
  const div = Object.fromEntries(Object.keys(divs).sort().map((k) => [k, orderDivision(T, divs[k]).map((t) => [t, T[t].w, T[t].l, T[t].d, T[t].pf, T[t].pa, po.has(t) ? 1 : 0])]));
  const g4 = (g) => [g.type, g.day, g.away, g.as, g.home, g.hs, g.ot ? 1 : 0, g.stadium]; const by = (f) => g4([...reg].sort((a, b) => f(b) - f(a))[0]);
  const top = (k, min) => rows.map((r) => ({ r, s: line(r) })).filter(({ s }) => s[k] && (!min || s.att >= min)).sort((a, b) => b.s[k] - a.s[k]).slice(0, 3).map(({ r, s }) => [r.player_display_name, fr(r.recent_team), s[k], r.player_id]);
  return { y, div, post: post.map(g4), blowout: by((g) => Math.abs(g.hs - g.as)), highest: by((g) => g.hs + g.as), games: reg.length, ppg: +(reg.reduce((s, g) => s + g.hs + g.as, 0) / reg.length).toFixed(1), leaders: { py: top('py'), ptd: top('ptd'), rate: top('rate', reg.length > 260 ? 238 : 224), ry: top('ry'), rtd: top('rtd'), rcy: top('rcy'), rec: top('rec'), rctd: top('rctd'), sk: top('sk'), di: top('di') } };
}

export async function extra({ get, games, season, teams, regNow, slugs, must = [] }) {
  const src = {}; const opt = async (u) => { try { const r = await get(u); src[u] = r.etag; return parseCsv(r.text); } catch (e) { if (must.includes(u)) throw e; console.warn(`Optional source missing: ${e.message}`); return []; } };
  const years = Array.from({ length: season - 1999 }, (_, i) => 1999 + i); const reg = { [season]: regNow }; const q = [...years];
  const [roster, injRows, weekRows, bioRows] = await Promise.all([opt(url.roster(season)), opt(url.inj(season)), opt(url.week(season)), get(url.bio).then((r) => parseCsv(r.text)),
    ...[0, 1, 2, 3, 4, 5].map(async () => { while (q.length) { const y = q.shift(); reg[y] = parseCsv((await get(url.reg(y))).text); } })]);
  // Rosters and injuries. Number 0 is a real jersey number, so only an empty field means there is none.
  const shirt = (v) => (/^\d/.test(v ?? '') ? +v : null);
  const rosters = {}, inj = {}, R = {}; for (const t in teams) { rosters[t] = { act: [], res: [] }; inj[t] = null; }
  const seen = new Set();
  for (const r of roster) { const t = fr(r.team); if (!rosters[t]) continue; if (r.gsis_id) R[r.gsis_id] = { ...r, team: t }; const k = r.status === 'ACT' || r.status === 'INA' ? 'act' : r.status === 'RES' ? 'res' : null; const u = t + (r.gsis_id || r.full_name); if (!k || seen.has(u)) continue; seen.add(u); rosters[t][k].push([shirt(r.jersey_number), r.full_name, r.depth_chart_position || r.position, r.birth_date || null, num(r.years_exp), r.college?.split(';')[0].trim() || null, r.gsis_id]); }
  for (const t in rosters) for (const k in rosters[t]) rosters[t][k].sort((a, b) => (a[0] ?? 100) - (b[0] ?? 100));
  const na = (v) => (v && v !== 'NA' ? v : null); const I = {};
  for (const r of injRows) { const t = fr(r.team); if (!(t in inj)) continue; const w = +r.week; if (!inj[t] || w > inj[t].week) inj[t] = { week: w, list: [] }; if (w === inj[t].week) inj[t].list.push([r.full_name, r.position, na(r.report_primary_injury) ?? na(r.practice_primary_injury), na(r.report_status), na(r.practice_status), r.gsis_id]); }
  for (const t in inj) if (inj[t]) { const o = { Out: 0, Doubtful: 1, Questionable: 2 }; const pr = (x) => (/^Did/.test(x[4] ?? '') ? 0 : /^Lim/.test(x[4] ?? '') ? 1 : 2); inj[t].list = inj[t].list.filter((x) => x[3] || pr(x) < 2).sort((a, b) => (o[a[3]] ?? 3) - (o[b[3]] ?? 3) || pr(a) - pr(b)); for (const x of inj[t].list) I[x[5]] = { w: inj[t].week, why: x[2], st: x[3], pr: x[4] }; }
  // Player pages
  const file = new URL('../src/data/player-pages.json', import.meta.url); let keep = {}; try { keep = JSON.parse(await readFile(file, 'utf8')); } catch { /* first run */ } keep = { ...slugs, ...keep };
  const bio = Object.fromEntries(bioRows.map((b) => [b.gsis_id, b])); const used = new Set(Object.values(keep)); const ids = new Set(Object.keys(keep));
  const cand = [...reg[season], ...(reg[season - 1] ?? [])].filter((r) => { const g = group(r.position); return g && notable(g, line(r)); }).sort((a, b) => a.player_id.localeCompare(b.player_id));
  for (const r of cand) { const id = r.player_id; if (ids.has(id)) continue; ids.add(id); let s = slugify(r.player_display_name); if (used.has(s)) s += `-${r.position.toLowerCase()}`; if (used.has(s)) s += `-${id.slice(-4)}`; used.add(s); keep[id] = s; }
  await writeFile(file, JSON.stringify(keep, null, 0));
  const now = regNow.map((r) => ({ id: r.player_id, s: line(r) })); const rank = {}; const maxgp = Math.max(...regNow.map((r) => num(r.games)));
  for (const k of ['py', 'ptd', 'rate', 'ry', 'rtd', 'rec', 'rcy', 'rctd', 'sk', 'di', 'pd', 'ff', 'fgm']) { const l = now.filter((x) => x.s[k] && (k !== 'rate' || x.s.att >= 14 * (maxgp - 1))).sort((a, b) => b.s[k] - a.s[k]); let last = 0; l.forEach((x, i) => { if (!i || l[i - 1].s[k] !== x.s[k]) last = i + 1; (rank[x.id] ??= {})[k] = last; }); }
  const P = {}; for (const id of ids) { const b = bio[id]; const r = R[id]; if (!b) continue; const pos = r?.depth_chart_position || r?.position || b.position; P[id] = { id, slug: keep[id], n: r?.full_name ?? b.display_name, t: r && !['CUT', 'RET', 'TRC', 'TRD', 'TRT'].includes(r.status) ? r.team : null, st: r?.status ?? null, g: null, p: pos, no: shirt(r?.jersey_number), born: b.birth_date || null, ht: +b.height || null, wt: +(r?.weight || b.weight) || null, col: (r?.college || b.college_name || '').split(';')[0].trim() || null, dy: +b.draft_year || null, dr: +b.draft_round || null, dp: +b.draft_pick || null, dt: b.draft_team ? fr(b.draft_team) : null, rk: rank[id] ?? {}, inj: I[id] ?? null, car: [], log: [] }; }
  for (const y of [...years, season]) for (const r of reg[y]) { const p = P[r.player_id]; if (!p) continue; p.g = group(r.position) ?? p.g; p.car.push([y, fr(r.recent_team), num(r.games), line(r)]); }
  const G = {}; for (const g of games) if (g.season === season && g.hs != null) { G[`${g.week}${g.home}`] = g; G[`${g.week}${g.away}`] = g; }
  for (const r of weekRows) { const p = P[r.player_id]; if (!p || r.season_type !== 'REG') continue; const t = fr(r.team ?? r.recent_team); const g = G[`${+r.week}${t}`]; if (!g) continue; const h = g.home === t; p.log.push([+r.week, h ? 1 : 0, h ? g.away : g.home, h ? g.hs : g.as, h ? g.as : g.hs, line(r)]); if (!(p.tm ??= []).includes(t)) p.tm.push(t); }
  for (const p of Object.values(P)) if (!p.tm || p.tm.length < 2) delete p.tm; // kept only when a player had two teams this season
  const list = Object.values(P).filter((p) => p.g && p.car.length); if (list.length < 200) throw new Error(`Only ${list.length} player pages`);
  const seasons = years.map((y) => pastSeason(y, games.filter((g) => g.season === y), teams, reg[y]));
  return { src, slugs: keep, rosters, inj, list, seasons, weekRows };
}
