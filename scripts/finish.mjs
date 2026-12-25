// Runs after the build. A page whose content did not change gets its previous date back, byte for byte,
// so Cloudflare uploads only what really changed and the sitemap tells Google the truth.
import { readdir, readFile, writeFile } from 'node:fs/promises'; import { createHash } from 'node:crypto'; import { pathToFileURL } from 'node:url'; import { live } from './guard.mjs';
export const text = (iso) => `${new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })} ET`;
export function settle(html, now, prev) {
  const nt = text(now); const hash = createHash('sha256').update(html.replaceAll(now, '@').replaceAll(nt, '@')).digest('base64url').slice(0, 12);
  if (!prev || prev[0] !== hash) return { html, entry: [hash, now], changed: true };
  return { html: html.replaceAll(now, prev[1]).replaceAll(nt, text(prev[1])), entry: [hash, prev[1]], changed: false };
}
async function main() {
  const D = new URL('../dist/', import.meta.url); const status = JSON.parse(await readFile(new URL('data/status.json', D), 'utf8')); const now = status.built;
  let old = null; if (!process.env.OFFLINE) try { old = await live('pages.json'); } catch (e) { console.warn(`Pages list not read: ${e.message}`); }
  const pages = {}, changed = [];
  for (const f of (await readdir(D, { recursive: true })).filter((x) => x.endsWith('.html')).sort()) {
    const path = '/' + f.replace(/index\.html$/, ''); const file = new URL(f, D); const r = settle(await readFile(file, 'utf8'), now, old?.[path]);
    await writeFile(file, r.html); pages[path] = r.entry; if (r.changed) changed.push(path);
  }
  const map = new URL('sitemap.xml', D); await writeFile(map, (await readFile(map, 'utf8')).replace(/<loc>https:\/\/usnflguide\.com([^<]*)<\/loc><lastmod>[^<]*/g, (m, p) => m.replace(/<lastmod>.*/, `<lastmod>${pages[p][1].slice(0, 10)}`)));
  await writeFile(new URL('data/pages.json', D), JSON.stringify(pages)); await writeFile(new URL('data/status.json', D), JSON.stringify({ ...status, pages: { total: Object.keys(pages).length, changed: changed.length, list: changed.slice(0, 60) } }));
  console.log(`Pages: ${changed.length} changed, ${Object.keys(pages).length - changed.length} untouched`);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
