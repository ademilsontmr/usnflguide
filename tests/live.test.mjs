import test from 'node:test'; import assert from 'node:assert/strict'; import { phase, badge, upNext, inOrder, cardOf } from '../src/lib/live.mjs';
const k = Date.parse('2026-12-24T20:15:00-05:00'), m = 6e4;
test('a game is live from kickoff for 3 h 15 min, then waits for its score', () => {
  assert.equal(phase(k, k - 1), ''); assert.equal(phase(k, k), 'live'); assert.equal(phase(k, k + 194 * m), 'live');
  assert.equal(phase(k, k + 195 * m), 'wait'); assert.equal(phase(k, k + 30 * 60 * m), ''); assert.equal(phase(NaN, k), ''); });
test('up next is the earliest kickoff to come, however far', () => {
  assert.equal(upNext([k + 60 * m, k + 30 * m, k - m], k), k + 30 * m); assert.equal(upNext([k + 72 * 60 * m, k - m], k), k + 72 * 60 * m); assert.equal(upNext([k - m], k), null); assert.equal(upNext([], k), null); });
test('header button: live wins, then a kickoff within 12 hours, otherwise nothing', () => {
  assert.equal(badge([k, k + 240 * m], k + 100 * m), 'live'); assert.equal(badge([k], k - 720 * m), k); assert.equal(badge([k], k - 721 * m), null); assert.equal(badge([k], k), 'live');
  assert.equal(badge([k, k + 240 * m], k + 200 * m), k + 240 * m); assert.equal(badge([k], k + 200 * m), null); assert.equal(badge([], k), null); });
test('cards: live, up next, waiting, later, finals from the newest', () => {
  const H = 60 * m, c = (n, h, final = false) => ({ n, d: k + h * H, timed: true, final }); const names = (l, now) => inOrder(l, now).map((x) => x.n).join();
  const week = [c('old', -72, true), c('new', -24, true), c('a', 0), c('b', 4), c('c', 8), c('d', 8)];
  assert.equal(names(week), 'a,b,c,d,new,old'); assert.equal(names(week, k + H), 'a,b,c,d,new,old');
  assert.equal(names(week, k + 3.5 * H), 'b,a,c,d,new,old'); assert.equal(names(week, k + 5 * H), 'b,c,d,a,new,old');
  assert.equal(names(week.slice(0, 2), k), 'old,new'); });
test('a game without a kickoff time follows the timed games of its day', () => {
  const at = (s, t) => cardOf(s, t, false); const l = [at('2027-01-10', false), at('2027-01-10T20:20:00-05:00', true), at('2027-01-11T13:00:00-05:00', true)];
  assert.deepEqual(inOrder(l), [l[1], l[0], l[2]]); });
