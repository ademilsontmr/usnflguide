// Playoff predictor: the same tiebreakers as the standings page, run on the reader's own picks.
import { buildSeason, seedConference } from './model.mjs';
const rec = (x) => `${x.w}-${x.l}${x.d ? `-${x.d}` : ''}`;
/** games: [id, week, away, home, homeMargin|null]. picks: { id: 1 home | 2 away | 3 tie } */
export function table(games, teams, picks) { const L = games.map(([id, week, away, home, m]) => ({ id, away, home, hs: null, m: m ?? { 1: 3, 2: -3, 3: 0 }[picks[id]] ?? null })); const T = buildSeason(L, teams, (g) => g.m); return { T, left: L.filter((g) => g.m == null).length, AFC: seedConference(T, teams, 'AFC', 16).seeds, NFC: seedConference(T, teams, 'NFC', 16).seeds }; }
export const img = (t, s = 28) => `<img src="/logos/sm/${t}.webp" width="${s}" height="${s}" alt="">`;
export function seedsHtml(S, base, teams, c) { return `<ol class="sl">${S[c].slice(0, 11).map((t, i) => { const was = base[c].indexOf(t); const mv = was - i; return `<li class="${i === 7 ? 'cut' : ''}${i > 6 ? ' off' : ''}"><span class="n">${i + 1}</span>${img(t)}<b>${teams[t].name}</b><span class="r">${rec(S.T[t])}</span><span class="m ${mv > 0 ? 'up' : mv < 0 ? 'dn' : ''}">${mv > 0 ? `▲${mv}` : mv < 0 ? `▼${-mv}` : ''}</span></li>`; }).join('')}</ol>`; }
export const stripHtml = (S, teams, c) => `<b>${c}</b>${S[c].slice(0, 7).map((t, i) => `<span title="${i + 1}. ${teams[t].name}">${img(t, 26)}<i>${i + 1}</i></span>`).join('')}`;
/** Works out every playoff game that can be known, given winners keyed by "HOST-VISITOR". */
export function bracket(S, won) {
  const out = { AFC: [], NFC: [], SB: null, champ: null }; const last = [];
  const game = (hi, lo) => { const k = `${hi}-${lo}`; const w = won[k] ?? won[`${lo}-${hi}`]; return { k, hi, lo, w: w === hi || w === lo ? w : null }; };
  for (const c of ['AFC', 'NFC']) { const s = S[c].slice(0, 7), by = (a, b) => s.indexOf(a) - s.indexOf(b); const wc = [game(s[1], s[6]), game(s[2], s[5]), game(s[3], s[4])]; out[c].push(['Wild Card', wc]);
    if (wc.some((g) => !g.w)) continue; const w = wc.map((g) => g.w).sort(by); const dv = [game(s[0], w[2]), game(w[0], w[1])]; out[c].push(['Divisional Round', dv]);
    if (dv.some((g) => !g.w)) continue; const f = dv.map((g) => g.w).sort(by); const cc = game(f[0], f[1]); out[c].push([`${c} Championship`, [cc]]); if (cc.w) last.push(cc.w); }
  if (last.length === 2) { out.SB = game(last[0], last[1]); out.champ = out.SB.w; } return out;
}
export const allGames = (B) => [...B.AFC, ...B.NFC].flatMap((r) => r[1]).concat(B.SB ? [B.SB] : []);
/** Picks <-> short text for sharing. Only games from week `w` on are stored, in id order. */
export function encode(games, picks, won, w) { const l = games.filter((g) => g[1] >= w).sort((a, b) => (a[0] < b[0] ? -1 : 1)); const p = l.map((g) => picks[g[0]] ?? 0).join('').replace(/0+$/, ''); const b = Object.entries(won).map(([k, v]) => `${k}-${v === k.split('-')[0] ? 1 : 2}`).join('.'); return p || b ? `w=${w}&p=${p}${b ? `&b=${b}` : ''}` : ''; }
export function decode(q, games) { const s = new URLSearchParams(q); const w = +s.get('w'), picks = {}, won = {}; if (!w) return { picks, won }; games.filter((g) => g[1] >= w).sort((a, b) => (a[0] < b[0] ? -1 : 1)).forEach((g, i) => { const v = +(s.get('p') ?? '')[i]; if (v >= 1 && v <= 3 && g[4] == null) picks[g[0]] = v; }); for (const x of (s.get('b') ?? '').split('.')) { const m = x.match(/^([A-Z]{2,3})-([A-Z]{2,3})-([12])$/); if (m) won[`${m[1]}-${m[2]}`] = m[+m[3]]; } return { picks, won }; }
