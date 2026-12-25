import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import { passerRating, winProb, buildSeason, seedConference, runElo, simulateSeason, movement } from '../src/lib/model.mjs'; import { playGame } from '../src/lib/view.mjs'; import { parseCsv } from '../src/lib/csv.mjs';
const J = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url))); const teams = await J('../src/data/teams.json'); const S = await J('../src/data/generated/season.json'); const C = await J('../src/data/champions.json');
test('perfect passer rating is 158.3', () => assert.equal(passerRating({ cmp: 31, att: 40, yds: 500, td: 5, int: 0 }).toFixed(1), '158.3'));
test('win probability is symmetric', () => assert.ok(Math.abs(winProb(120) + winProb(-120) - 1) < 1e-12));
test('CSV handles quotes', () => assert.deepEqual(parseCsv('a,b\n"x, ""y""",2\n'), [{ a: 'x, "y"', b: '2' }]));
test('Elo conserves points', () => { const { ratings } = runElo(S.games); const v = Object.values(ratings); assert.ok(Math.abs(v.reduce((a, b) => a + b, 0) / v.length - 1500) < 1e-6); });
test('seeds: 16 unique clubs, division winners first', () => { const T = buildSeason(S.games.filter((g) => g.type === 'REG'), teams, (g) => (g.hs == null ? null : g.hs - g.as)); for (const c of ['AFC', 'NFC']) { const { seeds, div } = seedConference(T, teams, c, 16); assert.equal(new Set(seeds).size, 16); for (const d in div) assert.ok(seeds.indexOf(div[d][0]) < 4); } });
test('odds add up to the available places', () => { const o = simulateSeason({ games: S.games, teams, ratings: Object.fromEntries(Object.entries(S.elo).map(([t, e]) => [t, e.r])), sims: 400 }); const sum = (k) => Object.values(o).reduce((a, x) => a + x[k], 0); assert.ok(Math.abs(sum('sb') - 1) < 0.01); assert.ok(Math.abs(sum('po') - 14) < 0.05); assert.ok(Math.abs(sum('div') - 8) < 0.05); });
test('simulated games match the stated probability and are never tied', () => { const a = { elo: 1600, pf: 26, pa: 20 }, b = { elo: 1480, pf: 20, pa: 24 }; let w = 0, p; for (let i = 0; i < 8000; i++) { const g = playGame(a, b, 'b'); p = g.p; assert.notEqual(g.s[0], g.s[1]); if (g.s[0] > g.s[1]) w++; } assert.ok(Math.abs(w / 8000 - p) < 0.025); });
test('60 Super Bowls, known totals', () => { assert.ok(C.superBowls.length >= 60); const n = (t) => C.superBowls.filter((s) => s.w === t).length; assert.deepEqual([n('NE'), n('PIT'), n('SF'), n('DAL'), n('GB'), n('KC'), n('NYG')], [6, 6, 5, 5, 4, 4, 4]); assert.ok(C.superBowls.every((s) => s.ws > s.ls)); });
test('arrows compare with the last full week and stop in the playoffs', () => {
  const ids = Object.keys(teams).filter((t) => teams[t].conf === 'AFC' && teams[t].div === 'East'), [a, b] = ids, o = Object.keys(teams).find((t) => teams[t].conf === 'NFC');
  const g = (week, home, hs, as, type = 'REG') => ({ week, type, home, away: o, hs, as }); const one = [g(1, a, 20, 10), g(1, b, 10, 20)], two = [...one, g(2, a, 0, 30), g(2, b, 30, 0)];
  assert.deepEqual(movement(one, teams), { div: {}, seed: {} });
  const m = movement(two, teams); assert.equal(m.since, 1); const thu = movement([...two, g(3, a, 9, 0), g(3, b, null, null), g(3, b, null, null)], teams); assert.equal(thu.since, 1); assert.ok(m.div[b] > 0 && m.seed[b] > 0); assert.ok(m.div[a] < 0 && m.seed[a] < 0);
  for (const k of ['div', 'seed']) assert.equal(Object.values(movement(S.games, teams)[k]).reduce((x, y) => x + y, 0), 0);
  assert.deepEqual(movement([...two, g(19, a, 7, 3, 'WC')], teams), { div: {}, seed: {} }); });
