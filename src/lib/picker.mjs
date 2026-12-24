/** Wires the two team selects, keeps them different, and mirrors them in the URL. */
export function picker(T, render) {
  const $ = (i) => document.getElementById(i); const A = $('a'), B = $('b'); const q = new URLSearchParams(location.search);
  if (T[q.get('a')]) A.value = q.get('a'); if (T[q.get('b')]) B.value = q.get('b');
  if (A.value === B.value) B.value = A.value === 'KC' ? 'BUF' : 'KC';
  let pa = A.value, pb = B.value;
  const go = (user) => { if (A.value === B.value) { if (A.value !== pa) B.value = pa; else A.value = pb; } pa = A.value; pb = B.value; if (user) history.replaceState(null, '', `?a=${pa}&b=${pb}`); render(T[pa], T[pb], user); };
  A.onchange = B.onchange = () => go(true); $('swap').onclick = () => { const x = A.value; A.value = B.value; B.value = x; pa = A.value; pb = B.value; go(true); };
  go(q.has('a') || q.has('b'));
}
let cache; export const loadH2H = () => (cache ??= fetch('/data/h2h.json').then((r) => { if (!r.ok) throw r; return r.json(); }).catch((e) => { cache = null; throw e; }));
