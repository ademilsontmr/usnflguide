import test from 'node:test'; import assert from 'node:assert/strict'; import { keep } from '../src/lib/keep.mjs';
const nb = (s) => `<span class="nb">${s}</span>`;
test('scores and records stay on one line', () => {
  assert.equal(keep('<td>Beat Denver Broncos 43–8</td>'), `<td>Beat Denver Broncos ${nb('43–8')}</td>`);
  assert.equal(keep('went 14-3 and 8-7-1.'), `went ${nb('14-3')} and ${nb('8-7-1')}.`);
});
test('links, dates and years are not touched', () => {
  for (const s of ['<a href="/x-29-13/">Game</a>', '<time datetime="2026-01-03">Jan 3</time>', 'the 2013-14 season', '2026-01-03']) assert.equal(keep(s), s);
});
