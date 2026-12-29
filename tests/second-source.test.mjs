import test from 'node:test'; import assert from 'node:assert/strict';
import { second, compareSources } from '../scripts/second-source.mjs'; import { panel } from '../monitor/src/panel.js';
const now = Date.parse('2026-12-29T17:00:00Z');
const g = (o) => ({ id: `2026_${o.week ?? 17}_${o.away ?? 'NYJ'}_${o.home ?? 'BUF'}`, season: 2026, type: 'REG', week: 17, day: '2027-01-03', time: '13:00', away: 'NYJ', home: 'BUF', as: null, hs: null, ...o });
const x = (o) => ({ season: 2026, reg: true, away: 'NYJ', home: 'BUF', as: 0, hs: 0, final: false, off: false, at: Date.parse('2027-01-03T18:00:00Z'), set: true, ...o });
const go = (a, b, o = {}) => { const list = [g(a)]; const check = compareSources(list, b && [x(b)], { now, season: 2026, ...o }); return { check, game: list[0] }; };
const past = { day: '2026-12-27', as: 10, hs: 20 }, played = { at: Date.parse('2026-12-27T18:00:00Z'), final: true, as: 10, hs: 20 };

test('equal scores and times give no difference', () => {
  assert.deepEqual(go(past, played).check.diff, []); const r = go({}, {}); assert.deepEqual(r.check.diff, []); assert.equal(r.game.time, '13:00'); assert.equal(r.check.games, 1);
});
test('a different score is listed and ours is kept', () => {
  const r = go(past, { ...played, hs: 23 }); assert.match(r.check.diff[0], /10 x 20 e a segunda fonte 10 x 23/); assert.equal(r.game.hs, 20);
});
test('a time the league has not set is removed, a set one stays', () => {
  const r = go({}, { set: false }); assert.equal(r.game.time, null); assert.equal(r.check.unset, 1); assert.deepEqual(r.check.diff, []);
});
test('without the second source, a game that had no time stays without one', () => {
  const id = g({}).id; assert.equal(go({}, null, { times: { [id]: '2027-01-03' } }).game.time, null); const r = go({}, null, { times: { [id]: '2027-01-03 13:00' } }); assert.equal(r.game.time, '13:00'); assert.equal(r.check.ok, false); assert.equal(go({}, null).game.time, '13:00');
});
test('a moved kickoff and a late final are listed; a game that has just ended is not', () => {
  assert.match(go({}, { at: Date.parse('2027-01-04T01:20:00Z') }).check.diff[0], /13:00.*20:20/); const ended = { ...past, as: null, hs: null };
  assert.match(go(ended, played).check.diff[0], /ainda não chegou/); assert.deepEqual(go(ended, played, { now: played.at + 4 * 36e5 }).check.diff, []);
});
test('neutral games may come with the sides switched; playoff games never match the regular season', () => {
  assert.deepEqual(go({ ...past, neutral: true }, { ...played, away: 'BUF', home: 'NYJ', as: 20, hs: 10 }).check.diff, []); assert.match(go({ ...past, type: 'WC' }, played).check.diff[0], /não tem este jogo/);
});
test('reads every week once, translates team codes and gives up when a week fails', async () => {
  const seen = []; const event = { date: '2027-01-02T21:30Z', status: { type: { completed: false, name: 'STATUS_SCHEDULED' } }, competitions: [{ timeValid: true, competitors: [{ homeAway: 'home', score: '0', team: { abbreviation: 'LAR' } }, { homeAway: 'away', score: '0', team: { abbreviation: 'WSH' } }] }] };
  const list = await second([g({})], 2026, async (u) => { seen.push(u); return Response.json({ events: /week=17$/.test(u) ? [event] : [] }); }); assert.equal(new Set(seen).size, 18); assert.equal(seen.length, 18); assert.deepEqual([list[0].away, list[0].home], ['WAS', 'LA']);
  assert.equal(await second([g({})], 2026, async () => new Response('', { status: 503 })), null);
});
test('the panel warns about a difference and says when nothing could be compared', () => {
  const status = (check) => ({ built: '2026-12-29T16:00:00Z', sources: {}, next: [], review: [], changes: [], cats: {}, check }); const S = { runs: [{ t: now, kind: 'ciclo', cats: [], changed: [], finals: [], errors: [], action: 'Nada novo' }], builds: 0, pending: null, month: '2026-12' }; const show = (c) => panel({ S, status: status(c), history: { events: [] }, t: now, ready: true });
  const base = { t: '2026-12-29T16:00:00Z', ok: true, games: 272, unset: 16, diff: [] }; assert.match(show(base), /Tudo em dia/); assert.match(show(base), /272 jogos, nenhuma diferença/); assert.match(show({ ...base, diff: ['<b>x'] }), /1 jogo está diferente/); assert.ok(!show({ ...base, diff: ['<b>x'] }).includes('<b>x')); assert.match(show({ ...base, ok: false }), /não respondeu/); assert.match(show(undefined), /Tudo em dia/);
});
