import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs'; import { amend, check, correction, parse, count, stamp } from '../scripts/news.mjs'; import { dress } from '../src/lib/tables.mjs'; import { chronicle } from '../scripts/finish.mjs'; import { compare, missing, pageOf, read as page, scorers } from '../scripts/game.mjs';
const dir = new URL('../src/content/news/', import.meta.url); const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url))); const files = readdirSync(dir).filter((f) => f.endsWith('.md')); const read = (f) => readFileSync(new URL(f, dir), 'utf8');
const MODEL = 'afc-north-playoff-race-2026.md'; // always the same one: a new article must not change what these tests use
const ctx = { teams: json('../src/data/teams.json'), photos: json('../src/data/photos.json') };
test('every published article follows the format and is unique', () => { for (const f of files) assert.deepEqual(check(read(f), { ...ctx, file: f, others: files.filter((x) => x !== f).map((x) => parse(read(x)).meta) }), [], f); });
test('a bad article is refused with the reasons', () => {
  const ok = read(MODEL); const has = (raw, m, x) => assert.ok(check(raw, { ...ctx, ...x }).some((p) => m.test(p)), String(m));
  const later = ok.replace(/^published: .*$/m, 'published: "2027-01-05"'); has(later.replace(/^\|.*\n/gm, ''), /add a table/); has(later.replace(/^([-*]|\d+\.) .*\n/gm, ''), /add a list/);
  has(ok.replace(/\n---\n[\s\S]*/, '\n---\nToo short.\n'), /600 at least/); has(`${ok}\n<script>x</script>`, /no HTML/); has(`${ok}\n[x](http://a.b)`, /link not accepted/); has(ok, /title is already used/, { others: [{ ...parse(ok).meta, slug: 'x' }] }); has(ok, /today in New York/, { today: '2020-01-01' }); has('hello', /front matter/); has(ok.replace(/^intent: /m, 'photo: "x"\nintent: '), /remove photo/); has(`${ok}\n![x](/x.png)`, /no images in the text/); has(ok.replace(/^intent: .*$/m, 'intent: "x"'), /intent must be/); has(ok.replace(/^cover: .*\n/m, ''), /cover is missing/); has(ok.replace('["CIN", 61]', '["CIN", 62]'), /CIN 62 is not in the text/); has(ok.replace(/"under": "[^"]+"/, '"under": "Other"'), /chart.under/);
  assert.equal(count('| a | b |\n| --- | --- |\n## One [two](/x/) three'), 5);
});
test('the time of publication is written once, under the date', () => { const ok = read(MODEL); const s = stamp(ok, new Date('2026-12-28T03:04:05.678Z')); assert.equal(parse(s).meta.at, '2026-12-28T03:04:05Z'); assert.equal(s.match(/^at: /gm).length, 1); assert.equal(stamp(s, new Date('2026-12-28T03:04:05Z')), s); assert.match(check(s.replace(/^at: .*$/m, 'at: "9 AM"'), ctx).join(), /at: leave it out/); });
test('a correction is small, soon and never moves the article', () => {
  const old = stamp(read(MODEL), new Date('2026-12-28T12:00:00Z')), now = Date.parse('2026-12-29T12:00:00Z'); const good = old.replace('three weeks', '3 weeks'); assert.notEqual(good, old); assert.deepEqual(correction(old, good, now), []);
  const no = (raw, m, t = now) => assert.match(correction(old, raw, t).join(' '), m); no(old, /nothing was corrected/); no(good, /last 72 hours/, Date.parse('2027-01-02T12:00:00Z')); no(good.replace(/^published: .*$/m, 'published: "2026-12-29"'), /published: a correction never/); no(good.replace(/^at: .*\n/m, ''), /at: a correction never/); no(good.replace(/^keyword: .*$/m, 'keyword: "x"'), /keyword: a correction never/);
  no(old.replace(/^(?=[A-Z])/gm, 'So '), /lines changed/); no(`${good}\n${'word '.repeat(400)}`, /length of the text/);
  const once = amend(good, '2026-12-29'); assert.equal(parse(once).meta.updated, '2026-12-29'); assert.equal(parse(once).meta.at, parse(old).meta.at); assert.equal(amend(once, '2026-12-30').match(/^updated: /gm).length, 1); assert.equal(parse(amend(read(MODEL).replace(/^at: .*\n/m, ''), '2026-12-30')).meta.updated, '2026-12-30');
});
test('an article needs two sources from different sites', () => { const ok = read(MODEL); const src = (l) => check(ok.replace(/^sources: .*$/m, () => `sources: ${JSON.stringify(l)}`), ctx).filter((p) => /^sources/.test(p)).length; const A = ['Data', 'https://github.com/nflverse/nfldata'], B = ['NFL', 'https://www.nfl.com/standings/'], C = ['NFL 2', 'https://nfl.com/x'];
  assert.equal(src([A, B]), 0); assert.equal(src([A]), 1); assert.equal(src([B, C]), 1); assert.equal(src([]), 1); assert.equal(src([A, ['x', 'http://a.b']]), 1); });
test('the daily article counts as the robot and has its own line in the history', () => {
  const t = '2026-12-27T10:20:00Z'; const h = chronicle({ prev: { sha: 'a', events: [] }, old: { '/': ['h', t] }, changed: ['/', '/news/x/'], titles: { '/': 'Home', '/news/x/': 'X' }, now: t, cats: { news: [2, 1] }, sha: 'b', note: '[CF-Pages-Skip] News: X' });
  assert.deepEqual(h.events.map((e) => [e.new, e.by, e.why]), [[true, 'robot', 'Artigo novo'], [false, 'robot', 'Dados novos: artigos (1)']]);
});
test('Markdown tables get row headings, logos and centred numbers', () => {
  const h = dress('<p>a</p><table><thead><tr><th>Team</th><th>W-L</th><th>Next</th></tr></thead><tbody><tr><td>Bengals</td><td>9-5</td><td>at Colts (4-10)</td></tr></tbody></table>', { Bengals: { id: 'CIN', url: '/t/' } });
  assert.match(h, /^<p>a<\/p><div class="tw md">/); assert.match(h, /<th scope="row"><a class="tm" href="\/t\/"><img src="\/logos\/sm\/CIN.webp"/); assert.match(h, /<td class="n"><span class="nb1">9-5</); assert.match(h, /<td>at Colts <span class="nb1">\(4-10\)</); assert.equal(dress('<a href="/x-1-2/">b</a>'), '<a href="/x-1-2/">b</a>');
});
const play = (when, text) => [when, text]; const SC = [{ plays: [play('07:34 1st', 'K.Cousins up the middle for 1 yard, TOUCHDOWN.'), play('07:33 1st', 'W.Reichard extra point is GOOD, Center-A.DePaola.')] }, { plays: [play('01:46 2nd', 'R.Patterson 33 yard field goal is GOOD, Center-T.Ott.')] }, { plays: [play('06:32 4th', 'J.Daniels pass short right to A.Williams for 22 yards, TOUCHDOWN.')] }, { plays: [play('02:00 4th', 'J.Croskey-Merritt right tackle for 2 yards, TOUCHDOWN.')] }];
test('a recap must give the real score and name who scored', () => {
  assert.deepEqual(scorers(SC), ['Cousins', 'Patterson', 'Daniels', 'Williams', 'Croskey-Merritt']); const F = { as: 24, hs: 10, scoring: SC };
  assert.deepEqual(compare('Washington won 24-10.\n\nCousins, Patterson, Daniels, Williams and Croskey-Merritt scored.', F, ['A 24-10 win']), []); assert.equal(compare('Washington won 24-13.\n\nCousins, Patterson, Daniels and Williams.', F, ['A 24-13 win']).length, 3);
});
test('several recaps fit in one day, but only one for each game', () => {
  const ok = read(MODEL); const m = parse(ok).meta; const as = (id, t) => ok.replace(/^teams: .*$/m, `teams: ${JSON.stringify(t)}\ngame: "${id}"`).replace(/^(cover|chart): .*\n/gm, ''); const has = (raw, others) => check(raw, { ...ctx, others }).join(' ');
  const other = { slug: 'x', title: 'x', h1: 'x', description: 'x', keyword: 'x', published: m.published }; const day = (n, x) => Array.from({ length: n }, (_, i) => ({ ...other, ...x, slug: `x${i}` })); assert.doesNotMatch(has(ok, day(6)), /limit of the day/); assert.match(has(ok, day(7)), /already 7 articles .* limit of the day/); assert.doesNotMatch(has(ok, day(9, { game: '2026_16_WAS_MIN' })), /limit of the day/);
  assert.doesNotMatch(has(as('2026_16_WAS_MIN', ['WAS', 'MIN']), [other]), /already/); assert.match(has(as('2026_16_WAS_MIN', ['WAS', 'MIN']), [{ ...other, game: '2026_16_WAS_MIN' }]), /already has an article/); assert.match(has(as('2026_16_WAS_MIN', ['WAS']), []), /two of the game/);
});
test('finished games without an article are listed for 40 hours', () => {
  const g = (id, day) => ({ id, day, time: '13:00' }); const now = Date.parse('2026-12-28T00:00:00Z'); assert.deepEqual(missing([g('new', '2026-12-27'), g('done', '2026-12-27'), g('old', '2026-12-25')], ['done'], now).map((x) => x.id), ['new']);
  assert.equal(pageOf({ away: 'SF', home: 'KC', season: 2026, type: 'REG', week: 16 }, ctx.teams), 'https://www.nfl.com/games/49ers-at-chiefs-2026-reg-16'); assert.match(pageOf({ away: 'SEA', home: 'NE', season: 2025, type: 'SB', week: 22 }, ctx.teams), /2025-post-4$/); assert.throws(() => page('<html></html>'), /no box score/);
});
test('the checker finishes on its own when an article is a recap, and names with two initials are read', async () => {
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', "process.argv[1] = ''; await import('./scripts/game.mjs'); console.log('loaded')"], { cwd: new URL('../', import.meta.url), encoding: 'utf8' }); assert.match(r.stdout, /loaded/);
  assert.doesNotMatch(readFileSync(new URL('../scripts/news.mjs', import.meta.url), 'utf8'), /^if .*await main/m, 'game.mjs imports news.mjs: a top-level await here blocks every recap');
  assert.deepEqual(scorers([{ plays: [play('02:00 2nd', 'Direct snap to A.Barner. A.Barner up the middle for 1 yard, TOUCHDOWN.')] }]), ['Barner']);
  assert.deepEqual(scorers([{ plays: [play('00:12 2nd', '#74 J.Smith reported in as eligible. C.Little 52 yard field goal is GOOD, Center-R.Matiscik.')] }]), ['Little']);
});
