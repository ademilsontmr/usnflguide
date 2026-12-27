import test from 'node:test'; import assert from 'node:assert/strict'; import { mentions } from '../src/lib/news-players.mjs';
const p = (n, t, slug) => ({ n, t, slug }); const a = (body, teams = ['SEA', 'LA']) => ({ body, teams });
test('an article is about a player it links to or names at least twice', () => {
  assert.ok(mentions(a('[Sam Darnold](/players/sam-darnold/) threw.'), p('Sam Darnold', 'SEA', 'sam-darnold'))); const k = p("Ja'Marr Chase", 'CIN', 'jamarr-chase');
  assert.ok(mentions(a('Ja’Marr Chase scored. Then Ja\'Marr Chase again.', ['CIN']), k)); assert.ok(!mentions(a("Ja'Marr Chase scored.", ['CIN']), k)); });
test('a similar name or another team does not count', () => {
  const two = 'Byron Murphy II had a sack. Byron Murphy II had another. [Byron Murphy II](/players/byron-murphy-ii/)'; assert.ok(!mentions(a(two, ['SEA', 'MIN']), p('Byron Murphy', 'MIN', 'byron-murphy'))); assert.ok(mentions(a(two), p('Byron Murphy II', 'SEA', 'byron-murphy-ii')));
  assert.ok(!mentions(a('Josh Allen and Josh Allen'), p('Josh Allen', 'BUF', 'josh-allen'))); });
