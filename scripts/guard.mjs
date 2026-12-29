// Compares new data with what the live site already shows. No database: the "memory" is /data/ledger.json,
// published with the site itself, plus src/data/history.json (final scores of finished seasons, in git).
const DAY = 864e5; const SETTLED = 3 * DAY; // scores can still be corrected for three days
export const SITE = 'https://usnflguide.com';
const score = (g) => `${g.as}-${g.hs}`; const label = (g, s = score(g)) => `${g.away} ${s.replace('-', ' x ')} ${g.home} (${g.season}, semana ${g.week})`;

export async function live(name, fetcher = fetch) {
  const r = await fetcher(`${process.env.LIVE_BASE ?? SITE}/data/${name}?t=${Date.now()}`, { signal: AbortSignal.timeout(20000) });
  if (r.status === 404) return null; if (!r.ok) throw new Error(`Live ${name}: HTTP ${r.status}`); return r.json();
}

/** Protects known final scores. Returns the changes and what needs a person to look at. Edits `games` in place. */
export function guardGames(games, history, finals, now = Date.now()) {
  const changes = [], review = []; const by = Object.fromEntries(games.map((g) => [g.id, g]));
  const put = (g, s) => { [g.as, g.hs] = s.split('-').map(Number); };
  for (const [known, settled] of [[history, true], [finals ?? {}, false]]) for (const [id, s] of Object.entries(known)) {
    const g = by[id]; if (!g) throw new Error(`Game ${id} disappeared from the source`);
    if (g.hs != null && score(g) === s) continue;
    if (g.hs == null) { put(g, s); review.push(`A fonte apagou o placar de ${label(g)}. Mantive o placar.`); }
    else if (settled || now - Date.parse(g.day) > SETTLED) { const got = score(g); put(g, s); review.push(`A fonte mudou um jogo já encerrado para ${got.replace('-', ' x ')}. Mantive ${label(g)}.`); }
    else changes.push(['scores', `Corrigido: ${label(g)}; antes era ${s.replace('-', ' x ')}`]);
  }
  if (finals) for (const g of games) if (g.hs != null && !(g.id in history) && !(g.id in finals)) changes.push(['scores', `Final: ${label(g)}`]);
  return { changes, review };
}

/** Dates and Eastern kickoff times of games still to be played, and which of them moved since the last build. */
export const kickoffTimes = (games) => Object.fromEntries(games.filter((g) => g.hs == null).map((g) => [g.id, `${g.day} ${g.time || ''}`.trim()]));
export function guardTimes(games, prev) {
  const show = (s) => { const [d, t] = s.split(' '); return `${d.slice(8)}/${d.slice(5, 7)}${t ? ` ${t} ET` : ''}`; }; const now = kickoffTimes(games);
  return prev ? games.filter((g) => now[g.id] && prev[g.id] && now[g.id] !== prev[g.id]).map((g) => ['times', `${g.away} x ${g.home} (semana ${g.week}): de ${show(prev[g.id])} para ${show(now[g.id])}`]) : [];
}

/** Compact picture of players: roster place, injury status and season totals. */
export function snapshot({ rosters, inj, regRows, fr }) {
  const roster = {}, hurt = {}, stats = {}, names = {};
  for (const t in rosters) for (const k of ['act', 'res']) for (const p of rosters[t][k]) if (p[6]) { roster[p[6]] = `${t}${k === 'res' ? '*' : ''}`; names[p[6]] = p[1]; }
  for (const t in inj) for (const p of inj[t]?.list ?? []) if (p[5]) { hurt[p[5]] = `${inj[t].week}|${p[3] ?? ''}|${p[2] ?? ''}`; names[p[5]] ??= p[0]; }
  for (const r of regRows) { stats[r.player_id] = [+r.games || 0, +r.passing_yards || 0, +r.rushing_yards || 0, +r.receiving_yards || 0]; names[r.player_id] ??= r.player_display_name; }
  return { roster, hurt, stats, names };
}

export function guardPlayers(now, prev, sameSeason = true) {
  const changes = [], review = []; const size = {}; for (const v of Object.values(now.roster)) size[v.replace('*', '')] = (size[v.replace('*', '')] ?? 0) + 1;
  if (Object.keys(size).length !== 32) throw new Error(`Rosters cover only ${Object.keys(size).length} teams`);
  for (const t in size) if (size[t] < 40 || size[t] > 130) throw new Error(`${t} roster has ${size[t]} players`);
  if (!prev) return { changes, review };
  const n = (id) => now.names[id] ?? prev.names?.[id] ?? id; const a = Object.keys(prev.roster).length, b = Object.keys(now.roster).length;
  if (b < a * 0.85) throw new Error(`Rosters fell from ${a} to ${b} players`);
  for (const id of new Set([...Object.keys(prev.roster), ...Object.keys(now.roster)])) {
    const p = prev.roster[id], q = now.roster[id]; if (p === q) continue; const [pt, qt] = [p, q].map((v) => v?.replace('*', ''));
    changes.push(['rosters', !p ? `${n(id)} entrou no ${qt}` : !q ? `${n(id)} saiu do ${pt}` : pt !== qt ? `${n(id)}: do ${pt} para o ${qt}` : `${n(id)} (${qt}) ${q.endsWith('*') ? 'foi para a lista de reserva' : 'voltou da lista de reserva'}`]);
  }
  for (const id of new Set([...Object.keys(prev.hurt), ...Object.keys(now.hurt)])) { const p = prev.hurt[id], q = now.hurt[id]; if (p === q || (!q && !p)) continue; const [, st, why] = (q ?? '||').split('|'); changes.push(['injuries', q ? `${n(id)}: ${st || 'no relatório de treino'}${why ? ` (${why})` : ''}` : `${n(id)} saiu do relatório de lesões`]); }
  if (sameSeason) {
    const x = Object.keys(prev.stats).length, y = Object.keys(now.stats).length; if (y < x * 0.95) throw new Error(`Player stats fell from ${x} to ${y} players`);
    for (const id in now.stats) { const p = prev.stats[id], q = now.stats[id]; if (!p) { changes.push(['players', `${n(id)} tem as primeiras estatísticas da temporada`]); continue; } if (p.join() === q.join()) continue; changes.push(['players', `${n(id)}: estatísticas atualizadas`]); if (q[0] < p[0] || q.some((v, i) => i && v < p[i] - 30)) review.push(`${n(id)}: os totais da temporada diminuíram (de ${p.join('/')} para ${q.join('/')}).`); }
  }
  return { changes, review };
}
/** The version of the article list this build really has. When the list in main is already another one (an article arrived while the site was being built), it is marked, so the monitor publishes again. */
export const listVersion = ({ text, etag }, local) => (text.trim() === local.trim() ? etag : `newer:${etag}`);
