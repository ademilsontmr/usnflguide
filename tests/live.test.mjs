import test from 'node:test'; import assert from 'node:assert/strict'; import { phase, upNext } from '../src/lib/live.mjs';
const k = Date.parse('2026-12-24T20:15:00-05:00'), m = 6e4;
test('a game is live from kickoff for 3 h 15 min, then waits for its score', () => {
  assert.equal(phase(k, k - 1), ''); assert.equal(phase(k, k), 'live'); assert.equal(phase(k, k + 194 * m), 'live');
  assert.equal(phase(k, k + 195 * m), 'wait'); assert.equal(phase(k, k + 30 * 60 * m), ''); assert.equal(phase(NaN, k), ''); });
test('up next is the earliest kickoff within 24 hours', () => {
  assert.equal(upNext([k + 60 * m, k + 30 * m, k - m], k), k + 30 * m); assert.equal(upNext([k + 25 * 60 * m, k - m], k), null); assert.equal(upNext([], k), null); });
