// Pure, dependency-free football maths: ratings, standings, tiebreakers, simulation.
export const FRANCHISE = { OAK: 'LV', SD: 'LAC', STL: 'LA' };
export const ELO = { start: 1500, k: 20, hfa: 40, revert: 1 / 3, perPoint: 25, sd: 13.2 };

export const winProb = (diff) => 1 / (1 + 10 ** (-diff / 400));

export function runElo(games, onGame) {
  const r = {}; let season = null; const snaps = {};
  for (const g of games) {
    if (g.hs == null) continue;
    if (g.season !== season) {
      for (const t in r) r[t] += (ELO.start - r[t]) * ELO.revert;
      season = g.season;
    }
    r[g.home] ??= ELO.start; r[g.away] ??= ELO.start;
    const diff = r[g.home] - r[g.away] + (g.neutral ? 0 : ELO.hfa);
    const p = winProb(diff);
    onGame?.(g, p, diff);
    const m = g.hs - g.as; const s = m > 0 ? 1 : m < 0 ? 0 : 0.5;
    const wd = m > 0 ? diff : m < 0 ? -diff : 0;
    const mult = m === 0 ? 1 : Math.log(Math.abs(m) + 1) * (2.2 / (wd * 0.001 + 2.2));
    const d = ELO.k * mult * (s - p);
    r[g.home] += d; r[g.away] -= d;
    (snaps[g.season] ??= {})[g.week] = { ...r };
  }
  return { ratings: r, snaps };
}

const pct = (w, l, t) => (w + l + t ? (w + t / 2) / (w + l + t) : 0);

/** Builds a season index from games. `res(g)` returns home margin or null. */
export function buildSeason(games, teams, res) {
  const T = {};
  for (const t in teams) T[t] = { t, w: 0, l: 0, d: 0, pf: 0, pa: 0, cw: 0, cl: 0, cd: 0, dw: 0, dl: 0, dd: 0, hw: 0, hl: 0, hd: 0, aw: 0, al: 0, ad: 0, cnet: 0, g: [] };
  for (const g of games) {
    const m = res(g); if (m == null) continue;
    const add = (me, op, mg, home) => {
      const x = T[me]; const k = mg > 0 ? 'w' : mg < 0 ? 'l' : 'd';
      x[k]++; x[(home ? 'h' : 'a') + k]++;
      if (teams[me].conf === teams[op].conf) { x['c' + k]++; x.cnet += mg; if (teams[me].div === teams[op].div) x['d' + k]++; }
      x.g.push(op, mg);
    };
    add(g.home, g.away, m, true); add(g.away, g.home, -m, false);
    if (g.hs != null) { T[g.home].pf += g.hs; T[g.home].pa += g.as; T[g.away].pf += g.as; T[g.away].pa += g.hs; }
  }
  for (const t in T) { const x = T[t]; x.pct = pct(x.w, x.l, x.d); x.cpct = pct(x.cw, x.cl, x.cd); x.dpct = pct(x.dw, x.dl, x.dd); x.net = 0; for (let i = 1; i < x.g.length; i += 2) x.net += x.g[i]; }
  return T;
}

const versus = (T, t, set) => { // [points, games]
  let p = 0, n = 0; const g = T[t].g;
  for (let i = 0; i < g.length; i += 2) if (set.has(g[i])) { n++; p += g[i + 1] > 0 ? 1 : g[i + 1] < 0 ? 0 : 0.5; }
  return [p, n];
};
const strength = (T, t, winsOnly) => {
  let w = 0, l = 0, d = 0; const g = T[t].g;
  for (let i = 0; i < g.length; i += 2) if (!winsOnly || g[i + 1] > 0) { const o = T[g[i]]; w += o.w; l += o.l; d += o.d; }
  return pct(w, l, d);
};
const common = (T, ts, min) => {
  let set = null;
  for (const t of ts) { const s = new Set(); const g = T[t].g; for (let i = 0; i < g.length; i += 2) s.add(g[i]); set = set ? new Set([...set].filter((x) => s.has(x))) : s; }
  const out = {};
  for (const t of ts) { const [p, n] = versus(T, t, set); if (n < min || !n) return null; out[t] = p / n; }
  return out;
};

function breakTie(T, ts, mode) {
  if (ts.length === 1) return ts[0];
  const set = new Set(ts);
  const h2h = () => {
    const o = {};
    if (mode === 'div' || ts.length === 2) { for (const t of ts) { const [p, n] = versus(T, t, set); if (!n) return null; o[t] = p / n; } return o; }
    // three or more wild-card clubs: only a clean sweep (or being swept) counts
    let sweep = null; const swept = [];
    for (const t of ts) { const g = T[t].g; const beat = new Set(), lost = new Set();
      for (let i = 0; i < g.length; i += 2) if (set.has(g[i])) (g[i + 1] > 0 ? beat : lost).add(g[i]);
      if (beat.size === ts.length - 1 && !lost.size) sweep = t;
      if (lost.size === ts.length - 1 && !beat.size) swept.push(t); }
    if (sweep) { for (const t of ts) o[t] = t === sweep ? 1 : 0; return o; }
    if (swept.length) { for (const t of ts) o[t] = swept.includes(t) ? 0 : 1; return o; }
    return null;
  };
  const by = (f) => () => Object.fromEntries(ts.map((t) => [t, f(t)]));
  const steps = mode === 'div'
    ? [h2h, by((t) => T[t].dpct), () => common(T, ts, 1), by((t) => T[t].cpct)]
    : [h2h, by((t) => T[t].cpct), () => common(T, ts, 4)];
  steps.push(by((t) => strength(T, t, true)), by((t) => strength(T, t, false)), by((t) => T[t].cnet), by((t) => T[t].net));
  for (const s of steps) {
    const v = s(); if (!v) continue;
    let best = -Infinity; for (const t of ts) if (v[t] > best) best = v[t];
    const top = ts.filter((t) => v[t] > best - 1e-9);
    if (top.length < ts.length) return breakTie(T, top, mode);
  }
  return [...ts].sort()[0]; // a coin toss in real life
}

const pickBest = (T, pool, mode) => {
  let best = -1; for (const t of pool) if (T[t].pct > best) best = T[t].pct;
  return breakTie(T, pool.filter((t) => T[t].pct > best - 1e-9), mode);
};
export function orderDivision(T, ts) {
  const pool = [...ts], out = [];
  while (pool.length) { const b = pickBest(T, pool, 'div'); out.push(b); pool.splice(pool.indexOf(b), 1); }
  return out;
}
export const DIVS = ['East', 'North', 'South', 'West'];

/** Seeds a conference. n = how many places to fill (7 for playoffs, 16 for a full order). */
export function seedConference(T, teams, conf, n = 7) {
  const div = {}; const winners = []; 
  for (const d of DIVS) { div[d] = orderDivision(T, Object.keys(teams).filter((t) => teams[t].conf === conf && teams[t].div === d)); winners.push(div[d][0]); }
  const seeds = []; const pool = [...winners];
  while (pool.length) { const b = pickBest(T, pool, 'wc'); seeds.push(b); pool.splice(pool.indexOf(b), 1); }
  const queues = DIVS.map((d) => div[d].slice(1));
  while (seeds.length < n) {
    // Only the top remaining club of each division may enter the wild-card comparison.
    const b = pickBest(T, queues.filter((q) => q.length).map((q) => q[0]), 'wc');
    seeds.push(b); queues.find((q) => q[0] === b).shift();
  }
  return { seeds, div };
}

/** Places gained (+) or lost (-) in the division and in the conference order since the end of week `since`.
    That is the week before the latest one with at least half of its games played, so a lone Thursday game does not wipe out the arrows.
    Empty before week 2 has a result and once the playoffs start, when the order no longer changes. */
export function movement(games, teams) {
  const out = { div: {}, seed: {} }; const played = games.filter((g) => g.hs != null); const reg = played.filter((g) => g.type === 'REG');
  const half = (w) => { const l = games.filter((g) => g.type === 'REG' && g.week === w); return l.filter((g) => g.hs != null).length * 2 >= l.length; };
  const last = Math.max(0, ...reg.map((g) => g.week).filter(half)); const before = reg.filter((g) => g.week < last); if (!before.length || reg.length < played.length) return out; out.since = last - 1;
  const [now, old] = [reg, before].map((l) => buildSeason(l, teams, (g) => g.hs - g.as));
  for (const c of ['AFC', 'NFC']) { const a = seedConference(now, teams, c, 16), b = seedConference(old, teams, c, 16);
    a.seeds.forEach((t, i) => { out.seed[t] = b.seeds.indexOf(t) - i; }); for (const d of DIVS) a.div[d].forEach((t, i) => { out.div[t] = b.div[d].indexOf(t) - i; }); }
  return out;
}

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Monte Carlo for the rest of a season, honouring every finished game. */
export function simulateSeason({ games, teams, ratings, sims = 4000, seed = 2026 }) {
  const rand = rng(seed); const reg = games.filter((g) => g.type === 'REG'); const post = games.filter((g) => g.type !== 'REG' && g.hs != null);
  const ids = Object.keys(teams); const out = {}; for (const t of ids) out[t] = { div: 0, po: 0, bye: 0, conf: 0, sb: 0, wins: 0 };
  const done = new Map(post.map((g) => [[g.home, g.away].sort().join(), g.hs > g.as ? g.home : g.away]));
  const fixed = reg.every((g) => g.hs != null); let cached = null;
  const margin = new Map(); for (const g of reg) if (g.hs != null) margin.set(g, g.hs - g.as);
  for (let i = 0; i < sims; i++) {
    const r = { ...ratings };
    // Uncertainty about true team strength, so odds are not overconfident.
    for (const t of ids) r[t] += (rand() + rand() + rand() - 1.5) * 70;
    let S = cached;
    if (!S) {
      const m = new Map(margin);
      for (const g of reg) if (!m.has(g)) {
        const p = winProb(r[g.home] - r[g.away] + (g.neutral ? 0 : ELO.hfa));
        const u = rand(); m.set(g, u < 0.003 ? 0 : (rand() < p ? 1 : -1) * (1 + Math.floor(rand() * 14)));
      }
      const T = buildSeason(reg, teams, (g) => m.get(g));
      S = { T, AFC: seedConference(T, teams, 'AFC'), NFC: seedConference(T, teams, 'NFC') };
      if (fixed) cached = S;
    }
    for (const t of ids) out[t].wins += S.T[t].w + S.T[t].d / 2;
    const play = (hi, lo, neutral) => { const d = done.get([hi, lo].sort().join()); if (d) return d; return rand() < winProb(r[hi] - r[lo] + (neutral ? 0 : ELO.hfa)) ? hi : lo; };
    const champs = [];
    for (const c of ['AFC', 'NFC']) {
      const s = S[c].seeds; s.forEach((t, j) => { out[t].po++; if (j < 4) out[t].div++; }); out[s[0]].bye++;
      const rank = (a, b) => s.indexOf(a) - s.indexOf(b);
      const w = [play(s[1], s[6]), play(s[2], s[5]), play(s[3], s[4])].sort(rank);
      const f = [play(s[0], w[2]), play(w[0], w[1])].sort(rank);
      const ch = play(f[0], f[1]); out[ch].conf++; champs.push(ch);
    }
    out[play(champs[0], champs[1], true)].sb++;
  }
  for (const t of ids) for (const k in out[t]) out[t][k] = +(out[t][k] / sims).toFixed(4);
  return out;
}

export function passerRating({ cmp, att, yds, td, int }) {
  if (!att) return null; const c = (x) => Math.max(0, Math.min(2.375, x));
  return ((c((cmp / att - 0.3) * 5) + c((yds / att - 3) * 0.25) + c((td / att) * 20) + c(2.375 - (int / att) * 25)) / 6) * 100;
}
