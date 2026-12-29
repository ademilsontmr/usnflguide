// Runs after the build. A page whose content did not change gets its previous date back, byte for byte,
// so Cloudflare uploads only what really changed and the sitemap tells Google the truth.
import { readdir, readFile, writeFile } from 'node:fs/promises'; import { createHash } from 'node:crypto'; import { pathToFileURL } from 'node:url'; import { execFileSync } from 'node:child_process'; import { live } from './guard.mjs';
export const text = (iso) => `${new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })} ET`;
export function settle(html, now, prev) {
  const nt = text(now); const hash = createHash('sha256').update(html.replaceAll(now, '@').replaceAll(nt, '@')).digest('base64url').slice(0, 12);
  if (!prev || prev[0] !== hash) return { html, entry: [hash, now], changed: true };
  return { html: html.replaceAll(now, prev[1]).replaceAll(nt, text(prev[1])), entry: [hash, prev[1]], changed: false };
}
const WEEK = 8 * 864e5, LIST = 40; // one day more than the panel shows; long lists keep their total and the first 40 pages
const unescape = (s) => s.replace(/&#38;|&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;|&#34;/g, '"');
const event = (t, isNew, why, paths, titles, more = {}) => ({ t, new: isNew, why, n: paths.length, pages: paths.slice(0, LIST).map((p) => [p, titles[p] ?? p]), ...more });
/** Why the robot published, from the counts in status.json. */
export function reason(cats = {}) {
  const N = [['news', 'artigos'], ['schedule', 'jogos e placares'], ['rosters', 'elencos'], ['injuries', 'lesões'], ['players', 'estatísticas de jogadores'], ['teams', 'estatísticas de times']];
  const l = N.filter(([k]) => cats[k]?.[1]).map(([k, x]) => `${x} (${cats[k][1]})`); return l.length ? `Dados novos: ${l.join(', ')}` : null;
}
/** Pages created or updated in the last days, for the Control Center. Without a previous history it starts from the dates in pages.json. */
export function chronicle({ prev, old, changed, titles, now, cats, sha = null, note = null }) {
  const events = prev?.events ? [...prev.events] : []; const by = {};
  if (!prev && old) { for (const [p, [, t]] of Object.entries(old)) if (p in titles && p !== '/404.html') (by[t] ??= []).push(p); for (const t in by) events.push(event(t, false, 'Motivo não registrado: anterior ao histórico', by[t], titles)); }
  const daily = /^\[CF-Pages-Skip\] News(?: correction)?: /i.test(note ?? ''); const person = Boolean(sha && prev?.sha && sha !== prev.sha && !daily); const who = !sha || !prev?.sha ? {} : person ? { by: 'person', note, sha } : { by: 'robot' }; const data = reason(cats);
  const why = person ? `Mudança no site${data ? `. ${data}` : ''}` : data ?? 'Conteúdo recalculado';
  const list = changed.filter((p) => p !== '/404.html'); const fresh = old ? list.filter((p) => !old[p]) : [], upd = list.filter((p) => !fresh.includes(p));
  const posts = fresh.filter((p) => /^\/news\/(?!page\/)./.test(p)), rest = fresh.filter((p) => !posts.includes(p)); if (posts.length) events.push(event(now, true, 'Artigo novo', posts, titles, who)); if (rest.length) events.push(event(now, true, person ? why : 'Página criada nesta publicação', rest, titles, who)); if (old && upd.length) events.push(event(now, false, why, upd, titles, who));
  return { t: now, sha: sha ?? prev?.sha ?? null, events: events.filter((x) => Date.parse(now) - Date.parse(x.t) <= WEEK).sort((a, b) => b.t.localeCompare(a.t)) };
}
async function main() {
  const D = new URL('../dist/', import.meta.url); const status = JSON.parse(await readFile(new URL('data/status.json', D), 'utf8')); const now = status.built;
  let old = null, prev = null; if (!process.env.OFFLINE) try { old = await live('pages.json'); } catch (e) { console.warn(`Pages list not read: ${e.message}`); }
  if (!process.env.OFFLINE) try { prev = await live('history.json'); } catch (e) { console.warn(`Page history not read: ${e.message}`); }
  const pages = {}, changed = [], titles = {};
  for (const f of (await readdir(D, { recursive: true })).filter((x) => x.endsWith('.html')).sort()) {
    const path = '/' + f.replace(/index\.html$/, ''); const file = new URL(f, D); const html = await readFile(file, 'utf8'); const r = settle(html, now, old?.[path]); titles[path] = unescape(html.match(/<title>(.*?)<\/title>/s)?.[1] ?? path);
    await writeFile(file, r.html); pages[path] = r.entry; if (r.changed) changed.push(path);
  }
  const map = new URL('sitemap.xml', D); await writeFile(map, (await readFile(map, 'utf8')).replace(/<loc>https:\/\/usnflguide\.com([^<]*)<\/loc><lastmod>[^<]*/g, (m, p) => m.replace(/<lastmod>.*/, `<lastmod>${pages[p][1].slice(0, 10)}`)));
  await writeFile(new URL('data/pages.json', D), JSON.stringify(pages)); await writeFile(new URL('data/status.json', D), JSON.stringify({ ...status, pages: { total: Object.keys(pages).length, changed: changed.length, list: changed.slice(0, 60) } }));
  let note = null; try { note = execFileSync('git', ['log', '-1', '--format=%s'], { encoding: 'utf8' }).trim(); } catch { /* the message is optional */ }
  await writeFile(new URL('data/history.json', D), JSON.stringify(chronicle({ prev, old, changed, titles, now, cats: status.cats, sha: process.env.CF_PAGES_COMMIT_SHA, note })));
  console.log(`Pages: ${changed.length} changed, ${Object.keys(pages).length - changed.length} untouched`);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
