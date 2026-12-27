import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
const dir = new URL('../src/content/guide/', import.meta.url);
const guides = readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => { const [, head, ...body] = readFileSync(new URL(f, dir), 'utf8').split(/^---$/m); return { f, body: body.join(''), faq: [...head.matchAll(/^ {2}- q: (".*")\n {4}a: (".*")$/gm)].map((m) => [JSON.parse(m[1]), JSON.parse(m[2])]) }; });
test('every guide answers at least four questions', () => { for (const g of guides) { assert.ok(g.faq.length >= 4, g.f); for (const [q, a] of g.faq) { assert.ok(q.endsWith('?'), q); assert.ok(/[.!]$/.test(a) && a.length <= 260, `${g.f}: ${a}`); } } });
test('no question appears twice or repeats a heading of its guide', () => { const seen = new Map(); for (const g of guides) for (const [q] of g.faq) { const k = q.toLowerCase(); assert.ok(!seen.has(k), `${q}: ${g.f} and ${seen.get(k)}`); seen.set(k, g.f); assert.ok(!g.body.toLowerCase().includes(`## ${k}`), `${g.f}: ${q}`); } });
