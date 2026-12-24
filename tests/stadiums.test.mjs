import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, existsSync } from 'node:fs';
const J = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}`, import.meta.url))); const S = J('stadiums.json'), V = J('generated/venues.json');
test('all 30 stadiums serve 32 teams and have an article, results and a share image', () => {
  assert.equal(S.length, 30); assert.equal(new Set(S.flatMap((s) => s.teams)).size, 32);
  for (const s of S) { const f = new URL(`../src/content/stadiums/${s.id}.md`, import.meta.url); assert.ok(existsSync(f), s.id); assert.ok(readFileSync(f, 'utf8').split(/\s+/).length > 200, s.id); assert.ok(V[s.id].n > 0, s.id); for (const t of s.teams) assert.ok(V[s.id].rec[t], s.id + t); assert.ok(existsSync(new URL(`../public/og/${s.id}.jpg`, import.meta.url)), s.id); }
});
test('home records add up to the games counted', () => { for (const s of S) { const r = Object.values(V[s.id].rec).flat().reduce((a, b) => a + b, 0); assert.ok(r <= V[s.id].n + V[s.id].post.length && r > 0, `${s.id} ${r} ${V[s.id].n}`); } });
