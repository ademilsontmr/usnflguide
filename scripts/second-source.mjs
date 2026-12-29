// Compares our games with a second public source, ESPN's scoreboard. It is only used to check: scores on the site still come from nflverse.
// It also knows which kickoffs the league has not set yet. nflverse fills those with 13:00, which must not reach the site as a real time.
import { utc } from './kickoffs.mjs'; import { FRANCHISE } from '../src/lib/model.mjs';
const API = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard';
const SAME = { WSH: 'WAS', LAR: 'LA', ...FRANCHISE }; const H = 36e5; const LATE = 8 * H; // a final normally reaches nflverse within minutes, at most a few hours
const name = (g) => `${g.away} x ${g.home} (${g.type === 'REG' ? `semana ${g.week}` : g.type}, ${g.season})`;
const show = (t) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/New_York', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t);

async function week(season, type, n, fetcher) {
  const r = await fetcher(`${API}?dates=${season}&seasontype=${type}&week=${n}`, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()).events.map((e) => {
    const c = e.competitions[0]; const side = (s) => c.competitors.find((x) => x.homeAway === s); const id = (s) => SAME[side(s).team.abbreviation] ?? side(s).team.abbreviation; const st = e.status.type;
    return { season, reg: type === 2, away: id('away'), home: id('home'), as: +side('away').score, hs: +side('home').score, final: Boolean(st.completed), off: /POSTPONED|CANCELED/.test(st.name ?? ''), at: Date.parse(e.date), set: c.timeValid !== false };
  });
}

/** Every week of the seasons that still have games, plus the last one played. Null when the source cannot be read in full. */
export async function second(games, season, fetcher = fetch) {
  const jobs = []; for (const s of new Set(games.filter((g) => g.season >= season).map((g) => g.season))) { for (let n = 1; n <= 18; n++) jobs.push([s, 2, n]); if (games.some((g) => g.season === s && g.type !== 'REG')) for (let n = 1; n <= 5; n++) jobs.push([s, 3, n]); }
  const out = []; const worker = async () => { for (let j; (j = jobs.shift()); ) for (let i = 0; ; i++) try { out.push(...await week(...j, fetcher)); break; } catch (e) { if (i >= 2) { jobs.length = 0; throw e; } await new Promise((r) => setTimeout(r, 800 * (i + 1))); } };
  const done = await Promise.allSettled(Array.from({ length: 6 }, worker)); const bad = done.find((x) => x.status === 'rejected');
  if (bad) { console.warn(`Second source not read: ${bad.reason.message}`); return null; }
  return out;
}

/**
 * Removes kickoff times that are not set yet (edits `games` in place) and lists what the two sources tell differently.
 * Without the second source, a game that had no time on the live site stays without one.
 */
export function compareSources(games, other, { times = null, now = Date.now(), season }) {
  const check = { t: new Date(now).toISOString(), ok: Boolean(other), games: 0, unset: 0, diff: [] }; const open = games.filter((g) => g.season >= season);
  if (!other) { for (const g of open) if (g.hs == null && g.time && times?.[g.id] && !times[g.id].includes(' ')) { g.time = null; check.unset++; } return check; }
  // Two teams can meet twice in a season with the same home side only when one of the games is a playoff game.
  const by = new Map(other.map((x) => [`${x.season}|${x.reg}|${x.away}|${x.home}`, x]));
  // A neutral-site game can be listed with the sides switched.
  const find = (g) => { const k = `${g.season}|${g.type === 'REG'}`; const x = by.get(`${k}|${g.away}|${g.home}`); if (x) return x; const y = by.get(`${k}|${g.home}|${g.away}`); return y && g.neutral ? { ...y, as: y.hs, hs: y.as } : null; };
  for (const g of open) {
    const x = find(g); if (!x) { if (g.hs != null) check.diff.push(`${name(g)}: a segunda fonte não tem este jogo.`); continue; }
    check.games++;
    if (g.hs != null) { if (x.final && (x.as !== g.as || x.hs !== g.hs)) check.diff.push(`${name(g)}: o site mostra ${g.as} x ${g.hs} e a segunda fonte ${x.as} x ${x.hs}.`); else if (!x.final && now - x.at > LATE) check.diff.push(`${name(g)}: o site mostra o placar final, mas a segunda fonte não deu o jogo como encerrado.`); continue; }
    if (x.final && !x.off && now - x.at > LATE) { check.diff.push(`${name(g)}: terminou ${x.as} x ${x.hs} e o placar ainda não chegou à nossa fonte.`); continue; }
    if (!x.set) { if (g.time) { g.time = null; check.unset++; } }
    else if (g.time && Math.abs(utc(g.day, g.time) - x.at) >= 5 * 6e4 && x.at > now) check.diff.push(`${name(g)}: o site mostra ${show(utc(g.day, g.time))} e a segunda fonte ${show(x.at)}, horário de Nova York.`);
  }
  return check;
}
