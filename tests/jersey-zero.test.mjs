import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => JSON.parse(readFileSync(new URL(`../src/data/generated/${f}.json`, import.meta.url), 'utf8'));
test('players who wear number 0 keep it', () => { const zero = Object.values(read('rosters').rosters).flatMap((t) => [...t.act, ...t.res]).filter((p) => p[0] === 0); assert.ok(zero.length > 5, `only ${zero.length} players with number 0`); assert.ok(read('profiles').some((p) => p.no === 0)); });
