import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
const J = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url))); const D = '../src/data/generated/';
const P = await J(D + 'players.json'), S = await J(D + 'season.json');
test('a team leader never has more than the team itself, even after a trade', () => {
  for (const [t, l] of Object.entries(P.byTeam)) { const s = S.stats[t];
    for (const [k, v, max] of [['rush', 'ru', s.car], ['pass', 'cmp', s.cmp], ['pass', 'att', s.att], ['rec', 'rec', s.cmp], ['sack', 'sk', s.sk], ['int', 'di', s.tint]]) if (l[k]) { assert.equal(l[k].t, t); assert.ok(l[k][v] <= max, `${t} ${k}: ${l[k].n} ${l[k][v]} > ${max}`); assert.ok(l[k].gp <= s.gp); } }
});
