// Fails the build if a page breaks our SEO rules or an internal link is dead.
import { readdir, readFile } from 'node:fs/promises'; import { existsSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { ogOf } from '../src/lib/og.mjs'; import { validate } from './schema.mjs';
const D = new URL('../dist/', import.meta.url).pathname; const SITE = 'https://usnflguide.com'; const err = [], warn = [];
const files = (await readdir(D, { recursive: true })).filter((f) => f.endsWith('.html')); const seen = { title: {}, desc: {}, h1: {} }; const ids = {}; const links = []; const incoming = new Set(['/']); const pics = {};
const de = (s) => s.replace(/&#38;|&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;|&#34;/g, '"');
for (const f of files) {
  const h = await readFile(D + f, 'utf8'); const path = '/' + f.replace(/index\.html$/, ''); const is404 = f === '404.html'; const e = (m) => err.push(`${path}: ${m}`);
  const g = (r) => h.match(r)?.[1]; const title = de(g(/<title>(.*?)<\/title>/s) ?? ''), desc = de(g(/<meta name="description" content="(.*?)"/s) ?? ''), can = g(/<link rel="canonical" href="(.*?)"/);
  // Every page has its own share image, different from all the others.
  const pic = ogOf(path); if (g(/<meta property="og:image" content="(.*?)"/) !== SITE + pic) e('og:image is not its own'); if (!existsSync(D + pic)) e(`missing share image ${pic}`); else { const k = createHash('sha256').update(await readFile(D + pic)).digest('hex'); if (pics[k]) e(`same share image as ${pics[k]}`); pics[k] = path; }
  for (const m of h.matchAll(/https:\/\/usnflguide\.com(\/og\/[^"\s]+)/g)) if (!existsSync(D + m[1])) e(`missing image ${m[1]}`);
  for (const m of h.matchAll(/\/news-img\/[\w-]+\.avif/g)) if (!existsSync(D + m[0])) e(`missing image ${m[0]}`);
  const h1 = [...h.matchAll(/<h1[^>]*>(.*?)<\/h1>/gs)]; if (h1.length !== 1) e(`${h1.length} h1 tags`);
  if (!is404) { if (can !== SITE + path) e(`canonical ${can}`); if (!path.endsWith('/')) e('no trailing slash'); for (const [k, v] of [['title', title], ['desc', desc], ['h1', h1[0]?.[1].replace(/<[^>]+>/g, '')]]) { if (!v) e(`missing ${k}`); if (seen[k][v]) e(`duplicate ${k} with ${seen[k][v]}`); seen[k][v] = path; } }
  if (title.length > 65) warn.push(`${path}: title ${title.length}`); if (desc.length > 165 || (desc.length < 90 && !is404)) warn.push(`${path}: description ${desc.length}`);
  const tags = h.replace(/<script.*?<\/script>|<style.*?<\/style>/gs, ''); const body = de(tags.replace(/<[^>]+>/g, '')).replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  for (const m of h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) { let d; try { d = JSON.parse(m[1]); } catch { e('invalid JSON-LD'); continue; } validate(d, body).forEach(e); for (const u of m[1].matchAll(/"https:\/\/usnflguide\.com(\/[^"]*)"/g)) if (/\.\w+$/.test(u[1])) { if (!existsSync(D + u[1])) e(`schema: missing file ${u[1]}`); } else if (!is404) links.push([path, u[1]]); }
  { const hs = [...tags.matchAll(/<h([1-6])[\s>]/g)].map((m) => +m[1]); hs.forEach((n, i) => { if (i && n > hs[i - 1] + 1) e(`heading level jumps from h${hs[i - 1]} to h${n}`); }); }
  { const all = [...tags.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]); for (const x of new Set(all)) if (all.indexOf(x) !== all.lastIndexOf(x)) e(`id ${x} is used twice`); }
  for (const m of h.matchAll(/<img(?![^>]*\balt[=\s>])[^>]*>/g)) e(`img without alt ${m[0].slice(0, 80)}`);
  if (/undefined|NaN|\[object/.test(h.replace(/<script.*?<\/script>/gs, ''))) e('undefined/NaN in markup');
  const im = path; ids[im] = new Set([...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of h.matchAll(/(?:href|src|action)="(?!data:)[^"]*#[^"]*"|https?:\/\/usnflguide\.com[^"\s<]*#[^"\s<]*/g)) e(`address with # ${m[0]}`);
  for (const m of h.matchAll(/href="(\/[^"]*|#[^"]*)"/g)) links.push([path, m[1]]);
}
for (const [from, l] of links) { const [p0, hash] = l.split('#'); const p = p0.split('?')[0] || from; if (p !== from) incoming.add(p);
  if (/\.\w+$/.test(p) ? !existsSync(D + p) : !(p in ids)) err.push(`${from}: broken link ${l}`); else if (!/\.\w+$/.test(p) && !p.endsWith('/')) err.push(`${from}: link without trailing slash ${l}`); else if (hash && !ids[p]?.has(hash)) err.push(`${from}: missing anchor ${l}`); }
const map = [...(await readFile(D + 'sitemap.xml', 'utf8')).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].replace(SITE, '')); const pages = Object.keys(ids).filter((p) => p !== '/404.html');
for (const p of pages) { if (!map.includes(p)) err.push(`${p}: not in sitemap`); if (!incoming.has(p)) err.push(`${p}: orphan`); } for (const p of map) if (!(p in ids)) err.push(`${p}: in sitemap but missing`);
warn.forEach((w) => console.warn('warn', w)); if (err.length) { console.error([...new Set(err)].join('\n')); process.exit(1); } console.log(`Checked ${pages.length} pages and ${links.length} links: ok`);
