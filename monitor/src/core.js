// Decision logic of the monitor, free of Cloudflare specifics so it can be tested anywhere.
export const CATS = {
  news: { name: 'Notícias', src: /\/content\/news\// }, injuries: { name: 'Lesões', src: /\/injuries\// }, rosters: { name: 'Elencos', src: /\/rosters\// },
  standings: { name: 'Classificação', src: /games\.csv/ }, players: { name: 'Estatísticas de jogadores', src: /\/stats_player\// }, teams: { name: 'Estatísticas de times', src: /\/stats_team\// },
  schedule: { name: 'Jogos e placares', src: /games\.csv/ }, records: { name: 'Recordes e histórico', src: /games\.csv/ },
};
// New York hours of the full cycles: one about 40 minutes after each of the seven daily articles begins to be written, so an article and the data share a build.
// They also follow the sources: statistics at 05:03 and, on Sundays, 17:03 and 20:03; rosters and injuries at 12:04. Any build refreshes everything, so every cycle checks every source.
const ALL = Object.keys(CATS).filter((c) => CATS[c].src); export const SLOTS = Object.fromEntries([7, 9, 11, 13, 15, 17, 20].map((h) => [h, ALL]));
const MIN = 6e4, H = 60 * MIN; export const GAME_LENGTH = 2.6 * H, GIVE_UP = 30 * H, BUILD_TIMEOUT = 20 * MIN, GAME_GAP = 30 * MIN, MONTH_CAP = 245, KEEP = 60; // with the 220 of gridandlap-monitor and 10 by hand: 475, 5% below the 500 builds a month of the account
// Games that end close together share an update: the first score goes out at once, the others at most 30 minutes later.
export const brt = (t) => new Date(t - 3 * H); // Brazil has had no daylight saving since 2019
// The trigger fires every ten minutes; a full cycle starts only at minute 20 of its hour.
const NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }); const hourNY = (t) => Number(NY.format(t));
export const slotOf = (t) => (Math.floor(new Date(t).getUTCMinutes() / 10) === 2 ? SLOTS[hourNY(t)] : null) ?? null;
/** A New York hour as shown on a clock in Brasilia today: one or two hours later. */
export const inBrasilia = (h, t) => (h + brt(t).getUTCHours() - hourNY(t) + 24) % 24;
/** A cycle starts in the next 30 minutes: a new article waits for it, so both use one build. */
export const near = (t) => [1, 2, 3].some((n) => slotOf(t + n * 10 * MIN));
export const ended = (next, t) => next.filter(([, k]) => t - k > GAME_LENGTH && t - k < GIVE_UP).map(([id]) => id);
export function nextRun(t, next = []) {
  for (let x = Math.floor(t / (10 * MIN)) * 10 * MIN; ; x += 10 * MIN) if (x > t && (slotOf(x) || ended(next, x).length)) return x;
}
/** Updates the month still needs for its cycles, today included. Game updates never use them. */
export const reserved = (t) => { const d = brt(t); return Object.keys(SLOTS).length * (new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate() - d.getUTCDate() + 1); };
/** Which of these games already have both scores in this piece of games.csv? Columns 9 and 11 are the scores. */
export function finished(csv, ids) {
  return ids.filter((id) => { const i = csv.indexOf(`\n${id},`); if (i < 0) return false; const c = csv.slice(i + 1, i + 200).split(','); return /^\d+$/.test(c[8]) && /^\d+$/.test(c[10]); });
}
const clean = (e) => e?.replace(/^W\//, '') ?? null;

export async function check({ status, cats, games, t, fetcher }) {
  const urls = Object.keys(status.sources).filter((u) => cats.some((c) => CATS[c].src?.test(u))); const errors = [], changed = [], finals = [];
  await Promise.all(urls.map(async (u) => {
    try { const r = await fetcher(u, { method: 'HEAD', redirect: 'follow' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); const e = clean(r.headers.get('etag')); if (e && e !== clean(status.sources[u])) changed.push(u); }
    catch (e) { errors.push(`${u.split('/').pop()}: ${e.message}`); }
  }));
  const due = games ? ended(status.next, t) : []; const url = Object.keys(status.sources).find((u) => u.endsWith('games.csv'));
  if (due.length && url) try { const r = await fetcher(url, { headers: { Range: 'bytes=-150000' } }); if (!r.ok) throw new Error(`HTTP ${r.status}`); finals.push(...finished(await r.text(), due)); } catch (e) { errors.push(`placares: ${e.message}`); }
  return { urls, changed, finals, errors };
}

/** Is there an article in the repository that the site does not have yet? */
async function fresh(status, fetcher) {
  const u = Object.keys(status.sources).find((x) => CATS.news.src.test(x)); if (!u) return false;
  try { const r = await fetcher(u, { method: 'HEAD' }); const e = clean(r.headers.get('etag')); return r.ok && Boolean(e) && e !== clean(status.sources[u]); } catch { return false; }
}

// Engines share what they receive, so one acceptance is enough. Cloudflare's outgoing addresses are shared and are often refused with 429.
const ENGINES = ['https://api.indexnow.org/indexnow', 'https://www.bing.com/indexnow', 'https://yandex.com/indexnow'];
/** Tells Bing and the other IndexNow engines which pages changed since the last accepted notice. Returns true when there is something to save. */
export async function announce({ S, status, site, key, t, fetcher }) {
  const N = S.notice ?? {}; if (!key || !(Date.parse(status.built) > (N.built ?? 0)) || (N.error && t - N.t < 19 * MIN)) return false;
  try {
    const r = await fetcher(`${site}/data/pages.json?t=${t}`, { cf: { cacheTtl: 0 } }); if (!r.ok) throw new Error(`lista de páginas: HTTP ${r.status}`);
    const urlList = Object.entries(await r.json()).filter(([p, v]) => p.endsWith('/') && Date.parse(v[1]) > (N.built ?? 0)).map(([p]) => site + p).slice(0, 10000);
    if (!urlList.length && status.pages?.changed) throw new Error('lista de páginas ainda antiga');
    let via; const refused = []; if (urlList.length) for (const u of ENGINES) { try { const q = await fetcher(u, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(site).host, key, keyLocation: `${site}/${key}.txt`, urlList }) }); if (q.status === 200 || q.status === 202) { via = new URL(u).host; break; } refused.push(`${new URL(u).host} ${q.status}`); } catch (e) { refused.push(`${new URL(u).host} ${e.message}`); } }
    if (urlList.length && !via) throw new Error(refused.join(', '));
    S.notice = { built: Date.parse(status.built), t: urlList.length ? t : N.t, count: urlList.length || N.count, via: via ?? N.via };
  } catch (e) { S.notice = { ...N, t, error: e.message }; }
  return true;
}

/** One execution. Reads the state once and writes it at most once, only when there is something to record. */
export async function run({ kv, site, hook, t = Date.now(), fetcher = fetch, only = null, force = false, key = null }) {
  const S = (await kv.get('state', 'json')) ?? { runs: [], pending: null, month: '', builds: 0 }; const slot = only ? [only] : slotOf(t); const log = { t, kind: only ? 'manual' : slot ? 'ciclo' : 'jogos', cats: slot ?? ['schedule', 'standings'], sources: 0, changed: [], finals: [], errors: [], action: '' };
  let status; try { const r = await fetcher(`${site}/data/status.json?t=${t}`, { cf: { cacheTtl: 0 } }); if (!r.ok) throw new Error(`HTTP ${r.status}`); status = await r.json(); } catch (e) { log.errors.push(`Site: ${e.message}`); log.action = 'O site não respondeu; nada foi feito'; return done(true); }
  let note = false; // the previous update has an outcome worth recording
  if (S.pending) {
    const r = S.runs.find((x) => x.t === S.pending);
    if (Date.parse(status.built) > S.pending) { if (r) { r.result = 'ok'; r.pages = status.pages?.changed ?? null; r.records = Object.values(status.cats).reduce((n, c) => n + (c?.[1] ?? 0), 0); r.review = status.review.length; } S.pending = null; S.fails = 0; note = true; }
    else if (t - S.pending > BUILD_TIMEOUT) { if (r) r.result = 'falhou'; S.pending = null; S.fails = (S.fails ?? 0) + 1; note = true; }
  }
  if (!only && await announce({ S, status, site, key, t, fetcher })) note = true; // never blocks an update
  // Between cycles, a new article (one is written after each game) is published on its own, without waiting for the next cycle.
  const article = !slot && !near(t) && !S.pending && t - (S.last ?? 0) >= GAME_GAP && await fresh(status, fetcher); if (article) log.cats = [...log.cats, 'news'];
  if (!slot && !article && !ended(status.next, t).length) return done(false);
  if (!slot && t - (S.last ?? 0) < GAME_GAP) return done(false);
  if (S.pending) { log.action = 'Uma atualização já está em andamento'; return done(Boolean(only)); }
  const c = await check({ status, cats: slot ?? (article ? ['news'] : []), games: !only || only === 'schedule' || only === 'standings', t, fetcher }); Object.assign(log, { sources: c.urls.length + (slot ? 0 : 1), changed: c.changed.map((u) => u.split('/').pop()), finals: c.finals, errors: c.errors });
  const month = brt(t).toISOString().slice(0, 7); if (S.month !== month) { S.month = month; S.builds = 0; }
  if (!c.changed.length && !c.finals.length && !force) { log.action = 'Nada novo'; return done(Boolean(slot) || c.errors.length > 0); }
  if (!slot && S.fails >= 2) { log.action = 'Pausado até o próximo ciclo: duas falhas seguidas'; return done(false); }
  if (!slot && S.builds + reserved(t) >= MONTH_CAP) { log.action = 'Placares e artigos ficam para o próximo ciclo: limite do mês'; return done(false); }
  if (S.builds >= MONTH_CAP) { log.action = `Limite de segurança de ${MONTH_CAP} atualizações no mês`; return done(true); }
  if (!hook) { log.errors.push('Falta o segredo DEPLOY_HOOK_URL'); log.action = 'Há novidades, mas a publicação não está ligada'; return done(true); }
  try { const r = await fetcher(hook, { method: 'POST' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); S.pending = S.last = t; S.builds++; log.action = 'Atualização pedida'; log.result = 'publicando'; } catch (e) { log.errors.push(`Publicação: ${e.message}`); log.action = 'Não consegui pedir a atualização'; }
  return done(true);
  async function done(write) { if (write) S.runs = [log, ...S.runs].slice(0, KEEP); if (write || note) await kv.put('state', JSON.stringify(S)); return { state: S, log, status }; }
}
