import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, statSync } from 'node:fs';
const at = (p) => new URL(`../${p}`, import.meta.url); const P = JSON.parse(readFileSync(at('src/data/photos.json'))); const S = JSON.parse(readFileSync(at('src/data/stadiums.json')));
test('every stadium has a credited photo under an open license', () => {
  assert.deepEqual(Object.keys(P).sort(), S.map((s) => s.id).sort());
  for (const [id, p] of Object.entries(P)) { assert.ok(p.by && p.alt && p.cap, id); assert.match(p.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/); assert.match(p.lic, /^(CC BY(-SA)? \d\.0|CC0|public domain)$/); if (p.lic !== 'public domain') assert.match(p.url, /^https:\/\/creativecommons\.org\//); }
});
test('photos stay light', () => { for (const id of Object.keys(P)) for (const [n, kb] of [['-480.avif', 26], ['-800.avif', 60], ['-1200.avif', 105], ['.webp', 110]]) assert.ok(statSync(at(`public/photos/${id}${n}`)).size <= kb * 1024, id + n); });
