// Site search. Exact matches come first; close spellings are used only when nothing matches well.
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '');
const words = (s) => norm(s).split(/\s+/).filter(Boolean);
/** Spellings that sound alike become the same: philly/filly, packers/pakers, steelers/stelers. */
const fold = (w) => w.replace(/ph/g, 'f').replace(/c(?=[eiy])/g, 's').replace(/[cq]/g, 'k').replace(/y/g, 'i').replace(/z/g, 's').replace(/(eaux?|ow)$/, 'o').replace(/(.)\1+/g, '$1');
/** Edits between two words, counting two swapped neighbours as one. Stops early above max. */
export function distance(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1; let p2, p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1); } if (Math.min(...c) > max) return max + 1; p2 = p; p = c; }
  return p[b.length];
}
/** How far a typed word is from a word on the site, or null. Unfinished words are compared with the start of the longer one. */
function near(t, w) {
  const f = fold(t), g = fold(w); if (/^\d+$/.test(t)) return null; if (t.length < 4) return t.length === 3 && (f === g || (w.length === 3 && [...t].sort().join() === [...w].sort().join())) ? 0.5 : null;
  if (t[0] !== w[0] && f[0] !== g[0] && !(t[0] === w[1] && (t[1] === w[0] || t[1] === w[2]))) return null; const max = t.length > 7 ? 2 : 1; let d = Math.min(distance(t, w, max), distance(f, g, max));
  if (d) for (const n of [f.length - 1, f.length, f.length + 1]) if (n > 3 && n < g.length && distance(f, g.slice(0, n), 1) < 2) d = Math.min(d, 1.25);
  return d < max + 0.5 ? d : null;
}
const cache = new WeakMap();
const parts = (e) => { let c = cache.get(e); if (!c) { const n = norm(e[1]); cache.set(e, (c = { n, x: `${n} ${norm(e[3])} ${norm(e[0])}`, one: n.replace(/ /g, ''), nw: words(e[1]), xw: words(e[3]) })); } return c; };
const KIND = { Team: 3, Page: 2, Player: 1 };
const best = (l) => l.sort((a, b) => b[0] - a[0] || a[1][1].localeCompare(b[1][1])).slice(0, 9).map((x) => x[1]);
/** Returns { list, close }. close is true when the list comes from similar spellings. */
export function search(index, q) {
  const w = words(q); if (!w.length) return { list: [], close: false }; const hits = []; let good = false;
  for (const e of index) { const { n, x } = parts(e); let s = 0, ok = true, start = true; for (const t of w) { if (!x.includes(t)) { ok = false; break; } if (!` ${x}`.includes(` ${t}`)) start = false; s += n.startsWith(t) ? 6 : ` ${n}`.includes(` ${t}`) ? 4 : n.includes(t) ? 1 : ` ${x}`.includes(` ${t}`) ? 1.5 : 0; }
    if (!ok) continue; if (start) good = true; if (n === w.join(' ')) s += 9; hits.push([s + (KIND[e[0]] ?? 0), e]); }
  if (good) return { list: best(hits), close: false };
  const alike = [];
  for (const e of index) { const { x, one, nw, xw } = parts(e); let s = 0, ok = true;
    w.forEach((t) => { if (!ok) return; if (` ${x}`.includes(` ${t}`)) { s += 4; return; } if (t.length > 5 && one.includes(t)) { s += 4; return; } let m = null; for (const [l, k] of [[nw, 4], [xw, 2]]) for (const y of l) { const d = near(t, y); if (d != null) m = Math.max(m ?? -9, k - d * 1.5); } if (m == null) ok = false; else s += m; });
    if (ok) alike.push([s + (KIND[e[0]] ?? 0) * 0.3, e]); }
  return alike.length ? { list: best(alike), close: true } : { list: best(hits), close: false };
}
