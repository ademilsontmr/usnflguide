// Draws one share image (1200x630) for every page of the finished build, new pages included: dist/og/<page address>.jpg.
// Text is drawn from the outlines in og-font.json, so the result does not depend on the fonts of the computer.
// Only facts that rarely change are used: apps keep a copy of the image for days, and a record or a rank would be out of date.
import sharp from 'sharp'; import { readdir, readFile, mkdir, access } from 'node:fs/promises'; import { dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { availableParallelism } from 'node:os';
import { ART, DEFAULT } from './og-art.mjs'; import { symbol, RED_ON_NAVY } from '../src/lib/logo.mjs'; import { ogOf } from '../src/lib/og.mjs'; import { posName } from '../src/lib/positions.mjs'; import { parse } from './news.mjs';
const ROOT = new URL('../', import.meta.url), at = (p) => fileURLToPath(new URL(p, ROOT)); const json = async (p) => JSON.parse(await readFile(at(p), 'utf8'));
const NAVY = '#0F2347', RED = '#D21F3C'; const FONT = await json('scripts/og-font.json');
const glyph = (f, c) => FONT[f][c] ?? FONT[f][c.normalize('NFD')[0]] ?? FONT[f][' '];
export const width = (f, s, z) => [...s].reduce((n, c) => n + glyph(f, c)[0], 0) * z / 1000;
export function text(f, s, x, y, z, fill, anchor = 'start') {
  let p = anchor === 'start' ? 0 : -width(f, s, 1000) / (anchor === 'middle' ? 2 : 1); let o = '';
  for (const c of s) { const [w, d] = glyph(f, c); if (d) o += `<path d="${d}" transform="translate(${p.toFixed(1)})"/>`; p += w; }
  return `<g fill="${fill}" transform="translate(${x} ${y}) scale(${z / 1000})">${o}</g>`;
}
export function wrap(f, s, z, max) { const L = ['']; for (const w of s.split(/\s+/)) { const n = `${L.at(-1)} ${w}`.trim(); if (!L.at(-1) || width(f, n, z) <= max) L[L.length - 1] = n; else L.push(w); } return L; }
/** The largest size at which the title fits its lines. */
export function fit(s, big = 92, max = 530) { for (let z = big; ; z -= 2) { const L = wrap('bold', s, z, max); if (z <= 24 || ((z <= 40 || L.length < 2 || L.at(-1).length > 3) && L.length <= (z <= 44 ? 6 : z <= 60 ? 4 : z <= 78 ? 3 : 2) && L.every((l) => width('bold', l, z) <= max))) return [z, L]; } }

const PANEL = 'M700 0H1200V606H610Z'; const middle = (s, x, y, z, fill = '#fff') => text('bold', s, x, y, z, fill, 'middle');
const panel = (c, alt) => `<path d="M682 0H700L610 606H592Z" fill="${alt}"/><path d="${PANEL}" fill="${c}"/>${[800, 900, 1000, 1100, 1200].map((x) => `<path d="M${x} 0h3l-90 606h-3Z" fill="#fff" opacity=".1"/>`).join('')}`;
export const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return r * 0.299 + g * 0.587 + b * 0.114 > 165; };
export function card({ kicker, title, sub = '', art, big }) {
  const [z, L] = fit(title, big); const S = sub ? wrap('text', sub, 30, 510) : []; let y = 160 + Math.max(0, (400 - L.length * z * 1.06 - 24 - S.length * 42) / 2);
  let o = kicker ? text('semi', kicker, 64, y - 6, 27, '#9CC0FF') : ''; y += 2; for (const l of L) { y += z * 1.06; o += text('bold', l, 62, y - z * 0.1, z, '#fff'); } y += 16; for (const l of S) { y += 42; o += text('text', l, 64, y - 6, 30, '#D5E1F5'); }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="${NAVY}"/>${art}<svg x="60" y="46" width="62" height="62" viewBox="0 0 64 64">${symbol('#fff', RED_ON_NAVY, NAVY)}</svg>${text('bold', 'US NFL Guide', 138, 89, 32, '#fff')}${o}<rect y="606" width="1200" height="24" fill="#fff"/><rect y="606" width="1200" height="8" fill="${RED}"/><rect y="622" width="1200" height="8" fill="${RED}"/></svg>`;
}
const cap = (s) => s[0].toUpperCase() + s.slice(1); const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]); const last = (s) => s.split(' ').at(-1);
const unescape = (s) => s.replace(/<[^>]+>/g, '').replace(/&#38;|&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;|&#34;/g, '"').trim();

/** What to draw for a page address. `h1` is the heading of the finished page. `D` holds the data and the pictures. */
export async function design(path, h1, D) {
  const { T, logo } = D; const [, kind, slug] = path.split('/'); const disc = async (t, x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><image href="${await logo(t)}" x="${x - r * 0.71}" y="${y - r * 0.71}" width="${r * 1.42}" height="${r * 1.42}"/>`;
  if (kind === 'teams' && slug) { const [id, t] = Object.entries(T).find(([, x]) => x.slug === slug); return { kicker: `${t.conf} ${t.div}`, title: t.full, sub: 'Schedule, stats, roster and history', art: panel(t.color, t.alt) + await disc(id, 925, 303, 205) }; }
  if (kind === 'players' && slug) {
    const p = D.players.find((x) => x.slug === slug), t = T[p.t]; const twin = D.players.some((x) => x !== p && x.n === p.n && x.p === p.p && x.t === p.t && x.no === p.no);
    const ink = t && light(t.color) ? NAVY : '#fff'; const sign = p.no != null && t ? String(p.no) : p.n.replace(/ (Jr\.|Sr\.|II|III|IV)$/, '').split(' ').filter((_, i, a) => !i || i === a.length - 1).map((w) => w[0]).join('');
    return { kicker: cap(posName(p.p)), title: p.n, sub: `${t ? t.full : 'Free agent'}${twin ? `, born ${p.born ?? p.slug}` : ''}`, art: panel(t?.color ?? '#4a6285', t?.alt ?? '#9CC0FF') + middle(sign, 925, 395, /\d/.test(sign) ? 330 : 240, ink) + (t ? await disc(p.t, 1090, 505, 66) : '') };
  }
  if (kind === 'stadiums' && slug) {
    const s = D.stadiums.find((x) => x.id === slug), p = D.photos[slug], t = T[s.teams[0]]; const credit = p && `Photo: ${p.by}, ${p.lic}`; const w = credit && width('text', credit, 21) + 32;
    const art = p ? `<defs><clipPath id="c"><path d="${PANEL}"/></clipPath></defs>${panel(t.color, t.alt)}<g clip-path="url(#c)"><image href="${await D.photo(slug)}" x="600" y="0" width="600" height="606"/></g><rect x="${1200 - w}" y="566" width="${w}" height="40" fill="#000" opacity=".66"/>${text('text', credit, 1184, 593, 21, '#fff', 'end')}` : panel(t.color, t.alt) + await disc(s.teams[0], 925, 303, 205);
    return { kicker: s.city, title: s.name, sub: `Home of the ${and(s.teams.map((x) => T[x].full))}. Opened in ${s.opened}`, art };
  }
  if (kind === 'rivalries' && slug) { const { a, b } = D.rivalries[slug]; return { kicker: 'Rivalry', title: h1, sub: 'Results, history and head-to-head record', art: `${panel(T[a].color, T[a].alt)}<path d="M1200 60V606H610L616 566Z" fill="${T[b].color}"/><path d="M1200 52v14L614 572l2-14Z" fill="${T[b].alt}"/>${await disc(a, 838, 190, 122)}${await disc(b, 1025, 425, 128)}` }; }
  if (kind === 'seasons' && slug) { const b = D.bowls[slug]; if (b) return { kicker: 'NFL season', title: slug, big: 190, sub: `${last(b.wn)} won the Super Bowl, ${b.ws}–${b.ls} over the ${last(b.ln)}`, art: panel(T[b.w].color, T[b.w].alt) + await disc(b.w, 925, 245, 165) + middle('CHAMPIONS', 925, 505, 58, light(T[b.w].color) ? NAVY : '#fff') }; }
  if (kind === 'news' && D.news[slug]) {
    const a = D.news[slug], l = a.teams.slice(0, 4); const kicker = `News, ${new Date(`${a.published}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' })}`; if (!l.length) return { kicker, title: h1, big: 72, art: drawing(ART['/news/']) };
    const B = { 1: [[PANEL, 925, 303, 205]], 2: [['M700 0H1200V303H655Z', 930, 152, 118], ['M655 303H1200V606H610Z', 905, 454, 118]], 3: [['M700 0H1200V202H670Z', 930, 101, 84], ['M670 202H1200V404H640Z', 915, 303, 84], ['M640 404H1200V606H610Z', 900, 505, 84]], 4: [['M700 0H950V303H655Z', 815, 155, 104], ['M950 0H1200V303H950Z', 1075, 155, 104], ['M655 303H950V606H610Z', 790, 452, 104], ['M950 303H1200V606H950Z', 1075, 452, 104]] }[l.length];
    return { kicker, title: h1, big: 72, art: `<path d="M682 0H700L610 606H592Z" fill="#fff"/>${(await Promise.all(l.map(async (t, i) => `<path d="${B[i][0]}" fill="${T[t].color}"/>${await disc(t, B[i][1], B[i][2], B[i][3])}`))).join('')}` };
  }
  const own = ART[path] ?? (kind === 'news' ? ART['/news/'] : DEFAULT); const wall = async () => (await Promise.all(Object.keys(T).map((t, i) => disc(t, 748 + (i % 6) * 76 - Math.floor(i / 6) * 3, 68 + Math.floor(i / 6) * 94, 34)))).join('');
  const kicker = { guide: 'Football guide', tools: 'Free tool', rankings: 'Rankings', news: 'News' }[kind]; return { kicker: slug || kind === 'news' ? kicker : null, title: h1, sub: own[2], art: path === '/teams/' ? panel(own[0], own[1]) + await wall() : drawing(own) };
}
export const drawing = ([c, alt, , f]) => panel(c, alt) + f(middle);

export async function load() {
  const memo = (f) => { const M = {}; return (k) => (M[k] ??= f(k)); }; const uri = (b, t = 'png') => `data:image/${t};base64,${b.toString('base64')}`; const md = async (dir) => (await readdir(at(dir))).filter((f) => f.endsWith('.md'));
  const T = await json('src/data/teams.json'); for (const t of Object.values(T)) { t.full = `${t.city} ${t.name}`; t.slug = t.full.toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
  const rivalries = {}; for (const f of await md('src/content/rivalries')) { const s = await readFile(at(`src/content/rivalries/${f}`), 'utf8'); rivalries[s.match(/^slug: "?([\w-]+)/m)[1]] = { a: s.match(/^a: "?(\w+)/m)[1], b: s.match(/^b: "?(\w+)/m)[1] }; }
  const news = {}; for (const f of await md('src/content/news')) { const { meta } = parse(await readFile(at(`src/content/news/${f}`), 'utf8')); news[meta.slug] = meta; }
  const bowls = {}; for (const s of (await json('src/data/generated/season.json')).sbs) { const h = s.hs > s.as; const [w, l] = h ? [s.home, s.away] : [s.away, s.home]; bowls[s.season] = { w, l, wn: T[w].full, ln: T[l].full, ws: Math.max(s.hs, s.as), ls: Math.min(s.hs, s.as) }; } for (const b of (await json('src/data/champions.json')).superBowls) bowls[b.season] = b;
  return { T, rivalries, news, bowls, players: await json('src/data/generated/profiles.json'), stadiums: await json('src/data/stadiums.json'), photos: await json('src/data/photos.json'),
    logo: memo(async (t) => uri(await sharp(at(`public/logos/${t}.webp`)).png().toBuffer())), photo: memo(async (id) => { const f = at(`public/photos/${id}-1200.avif`); return uri(await sharp(await access(f).then(() => f, () => at(`public/photos/${id}.webp`))).resize(600, 606, { fit: 'cover' }).jpeg({ quality: 92 }).toBuffer(), 'jpeg'); }) };
}
async function main() {
  const t0 = Date.now(), D = await load(), dist = at('dist/'); const pages = (await readdir(dist, { recursive: true })).filter((f) => f.endsWith('.html')).sort(); let i = 0, bytes = 0;
  const worker = async () => { while (i < pages.length) { const f = pages[i++], path = `/${f.replaceAll('\\', '/').replace(/index\.html$/, '')}`; const h1 = unescape((await readFile(dist + f, 'utf8')).match(/<h1[^>]*>(.*?)<\/h1>/s)[1]); const out = `${dist}${ogOf(path).slice(1)}`; await mkdir(dirname(out), { recursive: true }); const { size } = await sharp(Buffer.from(card(await design(path, h1, D))), { unlimited: true }).jpeg({ quality: 82, mozjpeg: true }).toFile(out); bytes += size; } };
  await Promise.all(Array.from({ length: availableParallelism() }, worker)); console.log(`Share images: ${pages.length}, ${(bytes / 1048576).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
