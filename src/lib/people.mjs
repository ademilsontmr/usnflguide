import profiles from '../data/generated/profiles.json'; import ros from '../data/generated/rosters.json'; import { teams, meta, fmt, ord } from './data.mjs'; import { passerRating } from './model.mjs'; import { COLS, MAIN, val } from './pcols.mjs';
export { COLS, MAIN, val };
export const { rosters, inj } = ros;
const POS = { QB: 'quarterback', RB: 'running back', FB: 'fullback', WR: 'wide receiver', TE: 'tight end', K: 'kicker', DE: 'defensive end', DT: 'defensive tackle', NT: 'nose tackle', DL: 'defensive lineman', LB: 'linebacker', ILB: 'inside linebacker', OLB: 'outside linebacker', MLB: 'middle linebacker', CB: 'cornerback', FS: 'free safety', SS: 'strong safety', S: 'safety', SAF: 'safety', DB: 'defensive back' };
export const posName = (p) => POS[p] ?? p;
export const ageOn = (b, d = meta.updated.slice(0, 10)) => (b ? +d.slice(0, 4) - +b.slice(0, 4) - (d.slice(5) < b.slice(5) ? 1 : 0) : null);
export const height = (h) => (h ? `${Math.floor(h / 12)}′${h % 12}″` : null);
export const total = (rows) => { const o = {}; for (const s of rows) for (const k in s) if (k === 'fgl') o[k] = Math.max(o[k] ?? 0, s[k]); else if (k !== 'rate') o[k] = +((o[k] ?? 0) + s[k]).toFixed(1); if (o.att) o.rate = +passerRating({ cmp: o.cmp ?? 0, att: o.att, yds: o.py ?? 0, td: o.ptd ?? 0, int: o.int ?? 0 }).toFixed(1); return o; };
export const people = profiles.map((p) => { const now = p.car.find((c) => c[0] === meta.season); return { ...p, url: `/players/${p.slug}/`, team: p.t ? teams[p.t] : null, now: now?.[3] ?? {}, gp: now?.[2] ?? 0, all: total(p.car.map((c) => c[3])), agp: p.car.reduce((s, c) => s + c[2], 0) }; });
export const byId = Object.fromEntries(people.map((p) => [p.id, p])); export const linkOf = (id) => byId[id]?.url;
export const GROUPS = [['QB', 'Quarterbacks'], ['RB', 'Running backs'], ['WR', 'Wide receivers'], ['TE', 'Tight ends'], ['DEF', 'Defenders'], ['K', 'Kickers']];
const score = (p) => (p.g === 'DEF' ? (p.now.sk ?? 0) + 1.5 * (p.now.di ?? 0) : p.now[MAIN[p.g]] ?? 0);
export const inGroup = (g) => people.filter((p) => p.g === g).sort((a, b) => score(b) - score(a) || a.n.localeCompare(b.n));
export const why = (s) => (!s ? 'Not given' : /resting/i.test(s) ? 'Rest' : /personal/i.test(s) ? 'Personal, not injury' : s.replace(/^Not injury related - /i, ''));
export const practice = (s) => (!s ? 'Not listed' : /^Did/.test(s) ? 'Did not practice' : /^Lim/.test(s) ? 'Limited' : 'Full');
/** A few sentences that come from this player's own numbers. */
export function story(p) {
  const S = p.now, k = MAIN[p.g], C = Object.fromEntries(COLS[p.g].map((c) => [c[0], c])); const u = { py: 'passing yards', ry: 'rushing yards', rcy: 'receiving yards', sk: 'sacks', di: 'interceptions', fgm: 'field goals' }; const pl = (n, w) => (n === 1 ? w.replace(/s$/, '') : w); const out = [];
  const last = p.n.replace(/ (Jr\.|Sr\.|II|III|IV)$/, '').split(' ').slice(1).join(' ') || p.n;
  const drafted = p.dp ? `${teams[p.dt] ? `The ${teams[p.dt].full}` : 'An NFL team'} took ${last} in round ${p.dr} of the ${p.dy} draft, No. ${p.dp} overall${p.col ? `, out of ${p.col}` : ''}.` : `${last} entered the league without being drafted${p.col ? ` after playing at ${p.col}` : ''}.`;
  if (p.gp) {
    if (p.g === 'DEF') out.push(`${p.n} has ${S.sk ?? 0} ${pl(S.sk ?? 0, 'sacks')}, ${S.di ?? 0} ${pl(S.di ?? 0, 'interceptions')} and ${S.pd ?? 0} passes defended in ${p.gp} games in ${meta.season}.${p.rk.sk && p.rk.sk <= 32 && S.sk >= 3 ? ` The sack total ranks ${ord(p.rk.sk)} in the league.` : p.rk.di && p.rk.di <= 20 && S.di >= 2 ? ` The interceptions rank ${ord(p.rk.di)} in the league.` : ''}`);
    else out.push(`${p.n} has ${fmt(S[k] ?? 0)} ${u[k]} in ${p.gp} ${p.gp === 1 ? 'game' : 'games'} this season, ${fmt((S[k] ?? 0) / p.gp, 1)} per game${p.rk[k] && p.rk[k] <= 60 ? ` and ${ord(p.rk[k])} in the NFL` : ''}.`);
    const lg = p.log.filter((g) => g[5][k]); if (lg.length > 2 && p.g !== 'DEF') { const b = [...lg].sort((x, y) => y[5][k] - x[5][k])[0]; out.push(`The best day came in week ${b[0]} ${b[1] ? 'against' : 'at'} the ${teams[b[2]].name}: ${fmt(b[5][k])} ${u[k]} in a ${b[3]}–${b[4]} ${b[3] > b[4] ? 'win' : b[3] < b[4] ? 'loss' : 'tie'}.`);
      if (p.log.length >= 7 && p.g !== 'K') { const r = p.log.slice(-3).reduce((s, g) => s + (g[5][k] ?? 0), 0) / 3, a = (S[k] ?? 0) / p.gp; const d = r / a - 1; out.push(Math.abs(d) < 0.1 ? `The last three games have been close to that average.` : `Over the last three games the average is ${fmt(r, 1)}, ${d > 0 ? 'up on' : 'below'} the season figure.`); } }
    if (p.g === 'DEF') { const b = [...p.log].sort((x, y) => (y[5].sk ?? 0) + (y[5].di ?? 0) * 1.5 - (x[5].sk ?? 0) - (x[5].di ?? 0) * 1.5)[0]; if (b && ((b[5].sk ?? 0) > 1 || b[5].di)) out.push(`Week ${b[0]} ${b[1] ? 'against' : 'at'} the ${teams[b[2]].name} was the standout, with ${[b[5].sk && `${b[5].sk} ${pl(b[5].sk, 'sacks')}`, b[5].di && `${b[5].di} ${pl(b[5].di, 'interceptions')}`].filter(Boolean).join(' and ')}.`); }
  } else out.push(`${p.n} has no recorded statistics in the ${meta.season} regular season.`);
  const past = p.car.filter((c) => c[0] < meta.season); const kk = p.g === 'DEF' ? ((p.all.sk ?? 0) >= (p.all.di ?? 0) ? 'sk' : 'di') : k;
  const car = p.car.length === 1 ? `This is ${last}’s first season with NFL statistics.` : (() => { const b = [...p.car].sort((x, y) => (y[3][kk] ?? 0) - (x[3][kk] ?? 0))[0]; return `Across ${p.car.length} seasons ${last} has ${fmt(p.all[kk] ?? 0, kk === 'sk' && p.all[kk] % 1 ? 1 : 0)} ${pl(p.all[kk] ?? 0, u[kk])} in ${p.agp} games. The high mark is ${fmt(b[3][kk] ?? 0, kk === 'sk' && (b[3][kk] ?? 0) % 1 ? 1 : 0)}, set in ${b[0]}${b[1] !== p.t && !(b[0] === meta.season && p.tm) ? ` with the ${teams[b[1]].name}` : ''}.`; })();
  return { season: out.join(' '), career: `${drafted} ${car}` };
}
