import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs'; import { check, parse, count } from '../scripts/news.mjs'; import { dress } from '../src/lib/tables.mjs'; import { chronicle } from '../scripts/finish.mjs';
const dir = new URL('../src/content/news/', import.meta.url); const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url))); const files = readdirSync(dir).filter((f) => f.endsWith('.md')); const read = (f) => readFileSync(new URL(f, dir), 'utf8');
const ctx = { teams: json('../src/data/teams.json') };
test('every published article follows the format and is unique', () => { for (const f of files) assert.deepEqual(check(read(f), { ...ctx, file: f, others: files.filter((x) => x !== f).map((x) => parse(read(x)).meta) }), [], f); });
test('a bad article is refused with the reasons', () => {
  const ok = read(files[0]); const has = (raw, m, x) => assert.ok(check(raw, { ...ctx, ...x }).some((p) => m.test(p)), String(m));
  has(ok.replace(/\n---\n[\s\S]*/, '\n---\nToo short.\n'), /600 at least/); has(`${ok}\n<script>x</script>`, /no HTML/); has(`${ok}\n[x](http://a.b)`, /link not accepted/); has(ok, /already an article/, { others: [{ ...parse(ok).meta, slug: 'x' }] }); has(ok, /today in New York/, { today: '2020-01-01' }); has('hello', /front matter/); has(ok.replace(/^intent: /m, 'photo: "x"\nintent: '), /no images/); has(`${ok}\n![x](/x.png)`, /no images/);
  assert.equal(count('| a | b |\n| --- | --- |\n## One [two](/x/) three'), 5);
});
test('an article needs two sources from different sites', () => { const ok = read(files[0]); const src = (l) => check(ok.replace(/^sources: .*$/m, () => `sources: ${JSON.stringify(l)}`), ctx).filter((p) => /^sources/.test(p)).length; const A = ['Data', 'https://github.com/nflverse/nfldata'], B = ['NFL', 'https://www.nfl.com/standings/'], C = ['NFL 2', 'https://nfl.com/x'];
  assert.equal(src([A, B]), 0); assert.equal(src([A]), 1); assert.equal(src([B, C]), 1); assert.equal(src([]), 1); assert.equal(src([A, ['x', 'http://a.b']]), 1); });
test('the daily article counts as the robot and has its own line in the history', () => {
  const t = '2026-12-27T10:20:00Z'; const h = chronicle({ prev: { sha: 'a', events: [] }, old: { '/': ['h', t] }, changed: ['/', '/news/x/'], titles: { '/': 'Home', '/news/x/': 'X' }, now: t, cats: { news: [2, 1] }, sha: 'b', note: '[CF-Pages-Skip] News: X' });
  assert.deepEqual(h.events.map((e) => [e.new, e.by, e.why]), [[true, 'robot', 'Artigo do dia'], [false, 'robot', 'Dados novos: artigos (1)']]);
});
test('Markdown tables get row headings, logos and centred numbers', () => {
  const h = dress('<p>a</p><table><thead><tr><th>Team</th><th>W-L</th><th>Next</th></tr></thead><tbody><tr><td>Bengals</td><td>9-5</td><td>at Colts (4-10)</td></tr></tbody></table>', { Bengals: { id: 'CIN', url: '/t/' } });
  assert.match(h, /^<p>a<\/p><div class="tw md">/); assert.match(h, /<th scope="row"><a class="tm" href="\/t\/"><img src="\/logos\/sm\/CIN.webp"/); assert.match(h, /<td class="n"><span class="nb1">9-5</); assert.match(h, /<td>at Colts <span class="nb1">\(4-10\)</); assert.equal(dress('<a href="/x-1-2/">b</a>'), '<a href="/x-1-2/">b</a>');
});
