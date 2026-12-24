import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { thanksgiving, summary } from '../src/lib/holiday.mjs';
const F = JSON.parse(readFileSync(new URL('../src/data/generated/thanksgiving.json', import.meta.url))); const R = F.games;
test('Thanksgiving is the fourth Thursday of November', () => { for (const [y, d] of [[2023, 23], [2024, 28], [2025, 27], [2026, 26], [2027, 25], [2028, 23]]) { assert.equal(thanksgiving(y), `${y}-11-${d}`); assert.equal(new Date(thanksgiving(y)).getUTCDay(), 4); } });
test('Detroit and Dallas host every year and records add up', () => { const S = summary(R); for (let y = 1999; y <= S.y; y++) for (const t of ['DET', 'DAL']) assert.ok(S.all.some((g) => g[0] === y && g[6] === t), `${t} ${y}`); assert.equal(S.table.reduce((n, x) => n + x.n, 0), S.done.length * 2); assert.equal(S.table.reduce((n, x) => n + x.w - x.l, 0), 0); assert.ok(S.next.day > S.done.at(-1)[1]); });
test('the guide moves to the next holiday by itself', () => {
  const y = summary(R).y + 1; assert.equal(summary(R).next.y, y); const g = (o, h, s) => [y, thanksgiving(y), 0, '13:00', o, s?.[0] ?? null, h, s?.[1] ?? null, 0];
  const out = summary([...R, g('CHI', 'DET'), g('PHI', 'DAL')]); assert.equal(out.next.y, y); assert.equal(out.next.games.length, 2); assert.equal(out.y, y - 1);
  const over = summary([...R, g('CHI', 'DET', [10, 20]), g('PHI', 'DAL', [7, 3])]); assert.equal(over.y, y); assert.equal(over.next.y, y + 1); assert.equal(over.next.games.length, 0);
});
test('seven home opponents are known for both hosts', () => { for (const t of ['DET', 'DAL']) { assert.equal(new Set(F.opp[t]).size, 7); assert.ok(!F.opp[t].includes(t)); if (F.opp.y === 2027) assert.deepEqual([...F.opp[t]].sort(), t === 'DET' ? ['ARI', 'CHI', 'GB', 'KC', 'LAC', 'MIN', 'SF'] : ['ATL', 'BUF', 'CAR', 'MIA', 'NYG', 'PHI', 'WAS']); } });
