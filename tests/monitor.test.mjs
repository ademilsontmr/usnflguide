import { run as monitorRun } from '../monitor/src/core.js';
import test from 'node:test'; import assert from 'node:assert/strict';
import { guardGames, guardPlayers, guardTimes, kickoffTimes, listVersion } from '../scripts/guard.mjs'; import { settle, text, chronicle } from '../scripts/finish.mjs'; import { utc, kickoffs } from '../scripts/kickoffs.mjs';
import { readFileSync } from 'node:fs'; import { run, slotOf, inBrasilia, finished, nextRun, reserved, CATS, SLOTS } from '../monitor/src/core.js'; import { panel } from '../monitor/src/panel.js'; import monitor, { allowed } from '../monitor/src/index.js';
const now = Date.parse('2026-12-24T12:00:00Z'); const g = (id, day, as, hs) => ({ id, day, as, hs, away: 'NYJ', home: 'DET', season: 2026, week: 3 });
test('settled scores are never overwritten, recent ones may be corrected', () => {
  const old = g('old', '2020-01-01', 10, 7), late = g('late', '2026-12-01', 1, 2), fresh = g('fresh', '2026-12-23', 21, 20), gone = g('gone', '2026-12-23', null, null);
  const r = guardGames([old, late, fresh, gone, g('new', '2026-12-23', 3, 0)], { old: '10-9' }, { late: '14-2', fresh: '20-20', gone: '7-6' }, now);
  assert.deepEqual([old.hs, late.as, fresh.as, gone.as], [9, 14, 21, 7]); assert.equal(r.review.length, 3); assert.equal(r.changes.length, 2);
  assert.throws(() => guardGames([], { old: '1-0' }, null, now), /disappeared/);
});
test('a moved kickoff is logged', () => {
  const a = { ...g('x', '2027-01-03', null, null), time: '13:00' }, b = { ...a, day: '2027-01-02', time: '20:00' }; assert.deepEqual(guardTimes([b], kickoffTimes([a])), [['times', 'NYJ x DET (semana 3): de 03/01 13:00 ET para 02/01 20:00 ET']]); assert.equal(guardTimes([a], kickoffTimes([a])).length, 0); assert.equal(guardTimes([a], undefined).length, 0);
});
const T = Array.from({ length: 32 }, (_, i) => `T${i}`); const squad = () => ({ roster: Object.fromEntries(T.flatMap((t) => Array.from({ length: 53 }, (_, i) => [`${t}-${i}`, t]))), hurt: {}, stats: { a: [5, 100, 0, 0] }, names: { 'T0-0': 'Joe Doe', a: 'Al' } });
test('player moves are logged and broken rosters stop the update', () => {
  const p = squad(), q = squad(); q.roster['T0-0'] = 'T1'; q.roster['T2-0'] = 'T2*'; q.hurt['T0-0'] = '3|Out|Knee'; q.stats.a = [4, 100, 0, 0]; const r = guardPlayers(q, p);
  assert.ok(r.changes.some((c) => c[1] === 'Joe Doe: do T0 para o T1')); assert.ok(r.changes.some((c) => c[1] === 'Joe Doe: Out (Knee)')); assert.equal(r.review.length, 1);
  assert.equal(guardPlayers(squad(), p).changes.length, 0); const e = squad(); for (const k in e.roster) if (e.roster[k] === 'T3') delete e.roster[k]; assert.throws(() => guardPlayers(e, p), /31 teams/);
});
test('unchanged pages keep their old date byte for byte', () => {
  const a = '2026-12-24T01:00:00.000Z', b = '2026-12-25T01:00:00.000Z'; const page = (t, x = 'x') => `<p>${x} ${t} ${text(t)}</p>`; const first = settle(page(a), a, null);
  const same = settle(page(b), b, first.entry); assert.equal(same.html, page(a)); assert.equal(same.changed, false); assert.equal(settle(page(b, 'y'), b, first.entry).changed, true);
});
test('kickoffs are converted from Eastern Time', () => { assert.equal(new Date(utc('2026-09-27', '13:00')).toISOString(), '2026-09-27T17:00:00.000Z'); assert.equal(new Date(utc('2026-12-24', '20:15')).toISOString(), '2026-12-25T01:15:00.000Z'); assert.equal(new Date(utc('2026-11-01', '09:30')).toISOString(), '2026-11-01T14:30:00.000Z'); assert.equal(kickoffs([{ id: 'x', day: '2026-12-24', time: '20:15', hs: null }], now).length, 1); });
test('four daily cycles in New York time cover every category that has a source', () => {
  assert.deepEqual([12, 14, 16, 18, 20, 22, 25, 7, 17].map((h) => Boolean(slotOf(Date.UTC(2026, 11, 24, h, 20)))), [true, true, true, true, true, true, true, false, false]); for (const c in CATS) for (const l of Object.values(SLOTS)) assert.equal(l.includes(c), Boolean(CATS[c].src));
  assert.equal(new Date(nextRun(Date.parse('2026-12-24T12:00:00Z'))).toISOString(), '2026-12-24T12:20:00.000Z');
  assert.deepEqual([11, 13, 15, 17, 19, 21, 24, 6, 12].map((h) => Boolean(slotOf(Date.UTC(2027, 6, 1, h, 20)))), [true, true, true, true, true, true, true, false, false]); assert.deepEqual([inBrasilia(20, Date.UTC(2026, 11, 24)), inBrasilia(20, Date.UTC(2027, 6, 1))], [22, 21]);
  assert.equal(slotOf(Date.UTC(2026, 11, 24, 17, 30)), null); assert.equal(new Date(nextRun(Date.parse('2026-12-25T01:20:00Z'), [['G', Date.parse('2026-12-25T01:15:00Z')]])).toISOString(), '2026-12-25T04:00:00.000Z');
});
const GAMES = 'https://x/games.csv', ROST = 'https://x/rosters/r.csv'; const row = (id, a, h) => `${id},2026,REG,1,2026-12-24,Thu,20:15,NYJ,${a},DET,${h},Home,`;
function world({ etag = {}, csv = '\n', built = '2026-12-24T01:00:00Z', next = [], hook = 200 } = {}) {
  const calls = []; const store = {}; let writes = 0; const kv = { get: async (k) => (store[k] ? JSON.parse(store[k]) : null), put: async (k, v) => { writes++; store[k] = v; } };
  const w = { calls, kv, get writes() { return writes; }, built, fetcher: async (u, o = {}) => { calls.push(`${o.method ?? 'GET'} ${u.split('?')[0]}`); if (u.includes('status.json')) return Response.json({ built: w.built, sources: { [GAMES]: 'a', [ROST]: 'b' }, next, review: [], cats: { rosters: [1, 2] }, pages: { changed: 4 } }); if (u === 'https://hook') return new Response('', { status: hook }); if (o.method === 'HEAD') return new Response(null, { headers: { etag: etag[u] ?? { [GAMES]: 'a', [ROST]: 'W/b' }[u] } }); return new Response(csv); } }; return w;
}
const go = (w, t, x = {}) => run({ kv: w.kv, site: 'https://s', hook: 'https://hook', t: Date.parse(t), fetcher: w.fetcher, ...x });
test('nothing new means no build, and quiet hours write nothing', async () => { const w = world(); assert.equal((await go(w, '2026-12-24T18:20:00Z')).log.action, 'Nada novo'); assert.equal(w.writes, 1); await go(w, '2026-12-24T19:20:00Z'); assert.equal(w.writes, 1); assert.ok(!w.calls.includes('POST https://hook')); });
test('a changed source asks for one build and records the outcome', async () => {
  const w = world({ etag: { [ROST]: 'z' } }); assert.equal((await go(w, '2026-12-24T18:20:00Z')).log.result, 'publicando'); await go(w, '2026-12-24T18:25:00Z', { only: 'rosters' }); assert.equal(w.calls.filter((c) => c.startsWith('POST')).length, 1);
  w.built = '2026-12-24T18:22:00Z'; const { state } = await go(w, '2026-12-24T19:20:00Z'); const r = state.runs.find((x) => x.result); assert.deepEqual([r.result, r.pages, r.records], ['ok', 4, 2]);
});
test('game hours build only when a final score is out', async () => {
  const next = [['G1', Date.parse('2026-12-25T01:15:00Z')]]; const w = world({ next, csv: `\n${row('G1', '', '')}\n` }); await go(w, '2026-12-25T02:20:00Z'); assert.equal(w.calls.length, 1); await go(w, '2026-12-25T04:20:00Z'); assert.ok(!w.calls.includes('POST https://hook')); assert.equal(w.writes, 0);
  const v = world({ next, csv: `\n${row('G1', 17, 20)}\n` }); assert.deepEqual((await go(v, '2026-12-25T05:20:00Z')).log.finals, ['G1']); assert.ok(v.calls.includes('POST https://hook')); assert.deepEqual(finished('\nG1,', ['G1']), []);
});
test('a build that never arrives is marked as failed and retried only twice in game hours', async () => {
  const next = [['G1', Date.parse('2026-12-25T01:15:00Z')]]; const w = world({ next, csv: `\n${row('G1', 17, 20)}\n` }); for (const h of ['05:00', '05:30', '06:00', '06:30', '07:00']) await go(w, `2026-12-25T${h}:00Z`); assert.equal(w.calls.filter((c) => c.startsWith('POST')).length, 2);
  assert.equal((await w.kv.get('state')).runs.filter((r) => r.result === 'falhou').length, 2);
});
test('games that end close together share an update', async () => {
  const k = Date.parse('2026-12-20T18:00:00Z'); const w = world({ next: [['G1', k], ['G2', k], ['G3', k]], csv: `\n${row('G1', 1, 2)}\n${row('G2', 1, 2)}\n${row('G3', 1, 2)}\n` }); const hits = [];
  for (const m of [0, 10, 20, 30, 40, 50]) { const n = w.calls.length; const t = Date.parse('2026-12-20T21:00:00Z') + m * 6e4; await go(w, new Date(t).toISOString()); if (w.calls.slice(n).includes('POST https://hook')) { hits.push(m); w.built = new Date(t + 12e4).toISOString(); } } assert.deepEqual(hits, [0, 30]);
});
test('score updates leave room for every cycle of the month', async () => {
  assert.equal(reserved(Date.parse('2026-12-01T12:00:00Z')), 217); assert.equal(reserved(Date.parse('2027-01-01T01:00:00Z')), 7);
  const w = world({ next: [['G1', Date.parse('2026-12-31T01:15:00Z')]], csv: `\n${row('G1', 1, 2)}\n`, etag: { [ROST]: 'z' } }); await w.kv.put('state', JSON.stringify({ runs: [], pending: null, month: '2026-12', builds: 240 }));
  await go(w, '2026-12-31T04:30:00Z'); assert.ok(!w.calls.includes('POST https://hook')); await go(w, '2026-12-31T12:20:00Z'); assert.ok(w.calls.includes('POST https://hook'));
});
test('the panel is closed without the password and refuses other origins', async () => {
  const env = { ADMIN_PASSWORD: 'fixture-only-value', KV: world().kv, SITE: 'https://s' }; const auth = { authorization: `Basic ${btoa('admin:fixture-only-value')}` }; const f = (p, o) => monitor.fetch(new Request(`https://m${p}`, o), env);
  assert.equal((await f('/')).status, 401); assert.equal((await f('/run', { method: 'POST' })).status, 401); assert.equal((await f('/run', { method: 'POST', headers: { ...auth, origin: 'https://evil' } })).status, 403); assert.equal((await monitor.fetch(new Request('https://m/'), {})).status, 503);
  assert.equal(await allowed(new Request('https://m/', { headers: { authorization: `Basic ${btoa('admin:wrong')}` } }), env.ADMIN_PASSWORD), false); assert.equal(await allowed(new Request('https://m/', { headers: auth }), env.ADMIN_PASSWORD), true);
});
test('IndexNow gets only changed pages, once per version, and other engines are tried when one refuses', async () => {
  const cfg = readFileSync(new URL('../monitor/wrangler.jsonc', import.meta.url), 'utf8').match(/"INDEXNOW_KEY": "([0-9a-f]{32})"/)[1]; assert.equal(readFileSync(new URL(`../public/${cfg}.txt`, import.meta.url), 'utf8').trim(), cfg);
  const w = world(), sent = []; let code = 202, fail = false; const A = '2026-12-24T01:00:00Z', B = '2026-12-24T17:55:00Z'; let pages = { '/': ['h', A], '/teams/': ['h', A], '/404.html': ['h', A] }; const base = w.fetcher;
  const fetcher = async (u, o) => (u.includes('pages.json') ? Response.json(pages) : u.endsWith('/indexnow') ? (sent.push(JSON.parse(o.body)), fail ? Promise.reject(new Error('rede')) : new Response('', { status: Array.isArray(code) ? code.shift() : code })) : base(u, o)); const tick = (t, x) => go(w, t, { key: 'k', fetcher, ...x });
  await tick('2026-12-24T18:00:00Z', { only: 'rosters' }); assert.equal(sent.length, 0);
  await tick('2026-12-24T18:10:00Z'); assert.deepEqual(sent[0], { host: 's', key: 'k', keyLocation: 'https://s/k.txt', urlList: ['https://s/', 'https://s/teams/'] });
  const saved = w.writes; await tick('2026-12-24T18:30:00Z'); assert.equal(sent.length, 1); assert.equal(w.writes, saved);
  w.built = B; await tick('2026-12-24T18:40:00Z'); assert.equal(sent.length, 1); assert.match((await w.kv.get('state')).notice.error, /antiga/);
  pages = { ...pages, '/teams/': ['i', B] }; code = 429; await tick('2026-12-24T18:50:00Z'); assert.equal(sent.length, 1); await tick('2026-12-24T19:00:00Z'); assert.equal(sent.length, 4); assert.match((await w.kv.get('state')).notice.error, /bing.com 429/);
  await tick('2026-12-24T19:10:00Z'); assert.equal(sent.length, 4); fail = true; await tick('2026-12-24T19:30:00Z'); assert.equal(sent.length, 7);
  fail = false; code = [429, 200]; await tick('2026-12-24T19:50:00Z'); assert.equal(sent.length, 9); assert.deepEqual(sent[8].urlList, ['https://s/teams/']); const N = (await w.kv.get('state')).notice; assert.equal(N.error, undefined); assert.equal(N.via, 'www.bing.com'); await tick('2026-12-24T20:20:00Z'); assert.equal(sent.length, 9);
});
test('page history separates new from updated pages, robot from person, and forgets old days', () => {
  const D = (d) => `2026-12-${d}T12:00:00.000Z`; const titles = { '/': 'Home', '/a/': 'A & B', '/b/': 'B' }; const old = { '/': ['h', D(20)], '/a/': ['h', D(10)] };
  const first = chronicle({ prev: null, old, changed: ['/a/'], titles, now: D(24), cats: { schedule: [1, 2] }, sha: 'x' }); assert.deepEqual(first.events.map((v) => [v.t, v.n]), [[D(24), 1], [D(20), 1]]); assert.match(first.events[0].why, /jogos e placares \(2\)/);
  const robot = chronicle({ prev: first, old, changed: ['/a/', '/b/', '/404.html'], titles, now: D(25), cats: {}, sha: 'x' }); assert.deepEqual(robot.events.slice(0, 2).map((v) => [v.new, v.by, v.pages[0][0], v.n]), [[true, 'robot', '/b/', 1], [false, 'robot', '/a/', 1]]);
  const person = chronicle({ prev: robot, old, changed: ['/a/'], titles, now: D(29), cats: {}, sha: 'y', note: 'Fix' }); assert.deepEqual([person.events[0].by, person.events[0].note, person.sha], ['person', 'Fix', 'y']); assert.ok(!person.events.some((v) => v.t === D(20)));
  assert.equal(chronicle({ prev: person, old, changed: [], titles, now: D(30), cats: {}, sha: 'z' }).sha, 'z');
});
test('the panel shows alerts, history and buttons, and escapes what it prints', () => {
  const t = Date.parse('2026-12-24T18:00:00Z'); const r = { t: t - 6e5, kind: 'ciclo', sources: 6, changed: ['games.csv'], finals: [], errors: [], action: 'Nada novo' }; const status = { built: '2026-12-24T17:00:00Z', next: [], review: [], changes: [['scores', '<b>x']], cats: {}, sources: { [GAMES]: 'a' } };
  const history = { events: [{ t: '2026-12-24T17:00:00Z', new: false, why: '<i>w', n: 50, pages: [['/a/', 'A']] }] }; const S = { runs: [r], builds: 3, month: '2026-12', pending: null }; const ok = panel({ S, status, history, t, ready: true });
  assert.match(ok, /Tudo em dia/); assert.match(ok, /e mais 49/); assert.match(ok, /3 de 245/); assert.ok(!ok.includes('<i>w') && !ok.includes('<b>x')); assert.equal(ok.match(/action="\/run"/g).length, 9); assert.ok(!/undefined|NaN/.test(ok));
  const bad = panel({ S: { ...S, runs: [{ ...r, t: t - 13 * 36e5, result: 'falhou' }] }, status: { ...status, review: ['z'] }, history: null, t, ready: true }); assert.match(bad, /Precisa de atenção/); assert.match(bad, /atrasado/); assert.match(bad, /não chegou ao site/); assert.match(bad, /id="revisar"/);
  assert.match(panel({ S: { runs: [], builds: 0, pending: null }, status: null, error: 'HTTP 500', history: null, t, ready: false }), /DEPLOY_HOOK_URL/);
});
test('a new article is published between cycles, once, and waits for a cycle that is about to start', async () => {
  const NEWS = 'https://x/content/news/latest.json'; const w = world(); const plain = w.fetcher; let tag = 'n1'; let live = 'n1';
  w.fetcher = async (u, o = {}) => { if (u === NEWS) return new Response(null, { headers: { etag: tag } }); const r = await plain(u, o); if (!u.includes('status.json')) return r; const s = await r.json(); return Response.json({ ...s, sources: { ...s.sources, [NEWS]: live } }); };
  const posts = () => w.calls.filter((c) => c.startsWith('POST')).length; await go(w, '2026-12-24T18:30:00Z'); assert.equal(posts(), 0); assert.equal(w.writes, 0);
  tag = 'n2'; const { log } = await go(w, '2026-12-24T18:40:00Z'); assert.deepEqual([posts(), log.result, log.changed], [1, 'publicando', ['latest.json']]); await go(w, '2026-12-24T18:50:00Z'); assert.equal(posts(), 1);
  live = 'n2'; w.built = '2026-12-24T18:42:00Z'; await go(w, '2026-12-24T19:30:00Z'); assert.equal(posts(), 1);
  tag = 'n3'; for (const m of ['17:50', '18:00', '18:10']) await go(w, `2026-12-25T${m}:00Z`); assert.equal(posts(), 1); await go(w, '2026-12-25T18:20:00Z'); assert.equal(posts(), 2);
});
test('an article that arrives while the site is being built is not taken as published', async () => {
  const list = '{"slug":"a","total":1}\n', later = '{"slug":"a","total":1,"fixed":"a 2"}\n'; assert.equal(listVersion({ text: list, etag: '"1"' }, list), '"1"'); const seen = listVersion({ text: later, etag: '"2"' }, list); assert.notEqual(seen, '"2"');
  const url = 'https://raw.githubusercontent.com/x/y/main/src/content/news/latest.json', t = Date.parse('2026-12-29T15:00:00Z');
  const asked = async (known) => { let n = 0; const fetcher = async (u) => (String(u) === 'https://hook/' ? (n++, new Response('{}')) : /status\.json/.test(u) ? Response.json({ built: '2026-12-29T14:26:56Z', sources: { [url]: known }, next: [], review: [], cats: {} }) : new Response('', { headers: { etag: 'W/"2"' } })); await monitorRun({ kv: { get: async () => null, put: async () => {} }, site: 'https://site', hook: 'https://hook/', t, fetcher }); return n; };
  assert.equal(await asked('"2"'), 0); assert.equal(await asked(seen), 1);
});
