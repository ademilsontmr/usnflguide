import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises'; import { splits, byYear, ending, total } from '../src/lib/records.mjs';
const J = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url))); const D = '../src/data/generated/';
const S = await J(D + 'seasons.json'), N = await J(D + 'season.json'), T = Object.keys(await J('../src/data/teams.json'));
const g = (home, away, hs, as, type = 'REG') => ({ home, away, hs, as, type });
test('splits count close games, the last five and the streak', () => {
  const l = [g('A', 'B', 30, 0), g('B', 'A', 20, 17), g('A', 'C', 10, 10), g('C', 'A', 3, 11), g('A', 'B', 21, 7), g('A', 'C', 9, 0), g('B', 'C', 1, 0), g('A', 'B', null, null), g('A', 'B', 0, 9, 'WC')];
  assert.deepEqual(splits(l, 'A'), { close: [1, 1, 1], five: [3, 1, 1], streak: { kind: 1, n: 3 } }); assert.equal(splits([], 'A').streak, null);
});
test('the ending of a postseason', () => { const p = [['WC', 'd', 'A', 20, 'B', 10], ['SB', 'd', 'A', 3, 'C', 7]]; assert.equal(ending(p, 'A'), 'Lost the Super Bowl'); assert.equal(ending(p, 'C'), 'Won the Super Bowl'); assert.equal(ending(p, 'B'), 'Lost in the wild card round'); assert.equal(ending(p, 'Z'), null); });
test('year by year matches the records kept for each team', () => { for (const id of T) { const l = byYear(S, id); assert.ok(l.length >= 24, id); for (const x of l) assert.deepEqual(x.rec, N.since[id].seasons[x.y], `${id} ${x.y}`); assert.deepEqual(total(l.slice(0, 1)), l[0].rec); } });
test('every playoff team has an ending and one team wins each Super Bowl', () => { for (const s of S) { const all = T.flatMap((id) => byYear([s], id)); assert.equal(all.filter((x) => x.end === 'Won the Super Bowl').length, 1, s.y); assert.equal(all.filter((x) => x.end === 'Reached the playoffs').length, 0, s.y); } });
