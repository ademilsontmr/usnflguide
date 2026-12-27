import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { readNext } from '../src/lib/read-next.mjs';
const T = JSON.parse(readFileSync(new URL('../src/data/teams.json', import.meta.url))); const art = (slug, teams, h1, day = 20, links = []) => ({ slug, url: `/news/${slug}/`, teams, h1, keyword: h1, secondary: [], links, published: `2026-12-${day}` });
const a = art('sea-la', ['SEA', 'LA'], 'Seahawks vs Rams'); const L = [a, art('unrelated', ['MIA', 'NYJ'], 'Dolphins vs Jets'), art('race', ['MIN', 'SEA', 'GB', 'LA'], 'NFC wild card race'), art('sea-sf', ['SEA', 'SF'], 'Seahawks vs 49ers'), art('cited', ['BUF'], 'How overtime works', 20, ['/news/sea-la/']), art('later', ['SEA', 'LA'], 'Rams vs Seahawks', 28)];
const s = (x) => readNext(L, x, T).map((b) => b.slug);
test('read next shows only related articles, the closest first', () => { assert.deepEqual(s(a), ['race', 'sea-sf', 'cited']); assert.deepEqual(s(L[1]), []); });
test('an old list does not change with articles of later days', () => { assert.ok(!s(a).includes('later')); assert.ok(s(L[5]).includes('sea-la')); });
test('the same subject counts even without a team in common', () => { const x = art('x', ['KC'], 'AFC playoff tiebreakers explained'), y = art('y', ['DAL'], 'NFC playoff tiebreakers this weekend'); assert.deepEqual(readNext([x, y], x, T), [y]); });
