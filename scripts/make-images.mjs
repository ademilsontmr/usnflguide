// One-off local step: small WebP logos and social images. Output is committed.
import sharp from 'sharp'; import { symbol, RED_ON_NAVY } from '../src/lib/logo.mjs'; import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
const root = new URL('../', import.meta.url).pathname; const teams = JSON.parse(await readFile(root + 'src/data/teams.json'));
await mkdir(root + 'public/logos/sm', { recursive: true }); await mkdir(root + 'public/og', { recursive: true });
const flag = (w, h) => { let s = `<rect width="${w}" height="${h}" fill="#0F2347"/>`; const y0 = h - 104; for (let i = 0; i < 4; i++) s += `<rect y="${y0 + i * 26}" width="${w}" height="13" fill="#D21F3C"/><rect y="${y0 + 13 + i * 26}" width="${w}" height="13" fill="#fff"/>`; return s; };
const mark = (x, y, size, k = '#12284c') => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 64 64">${symbol('#fff', RED_ON_NAVY, k)}</svg>`;
const esc = (s) => s.replace(/&/g, '&amp;');
// Render each SVG at about the same size, whatever dimensions its file declares.
const fit = async (f, px) => { const m = await sharp(f, { unlimited: true }).metadata(); return { density: Math.min(2400, Math.max(1, Math.round(72 * px / Math.max(m.width, m.height)))) }; };
async function og(name, l1, l2, logo) {
  const fs = Math.min(76, Math.floor(740 / (0.66 * Math.max(l1.length, l2.length))));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">${flag(1200, 630)}${logo ? '' : mark(800, 90, 340)}${mark(60, 50, 76)}<text x="154" y="100" font-family="Montserrat,Avenir Next,Arial" font-weight="800" font-size="38" fill="#fff">US NFL Guide</text><text x="64" y="290" font-family="Montserrat,Avenir Next,Arial" font-weight="800" font-size="${logo ? fs : 76}" fill="#fff">${esc(l1)}</text><text x="64" y="380" font-family="Montserrat,Avenir Next,Arial" font-weight="800" font-size="${logo ? fs : 76}" fill="#9CC0FF">${esc(l2)}</text></svg>`;
  const layers = []; if (logo) { const bg = Buffer.from('<svg width="330" height="330"><circle cx="165" cy="165" r="165" fill="#fff"/></svg>'); layers.push({ input: bg, left: 820, top: 110 }, { input: await sharp(logo, { ...(await fit(logo, 720)), unlimited: true }).resize(240, 240, { fit: 'contain', background: '#0000' }).png().toBuffer(), left: 865, top: 155 }); }
  await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 82, mozjpeg: true }).toFile(`${root}public/og/${name}.jpg`);
}
await mkdir(root + '.cache', { recursive: true });
const UA = { headers: { 'User-Agent': 'logo-build-script/1.0' } }; let urls;
async function download(file) {
  // One request gives the address of all 32 files.
  if (!urls) { const q = await (await fetch(`https://en.wikipedia.org/w/api.php?action=query&prop=imageinfo&iiprop=url&format=json&formatversion=2&titles=${encodeURIComponent(Object.values(teams).map((t) => `File:${t.logo}`).join('|'))}`, UA)).json(); urls = Object.fromEntries(q.query.pages.map((p) => [p.title.slice(5), p.imageinfo?.[0].url])); }
  if (!urls[file]) throw new Error(`Logo not found: ${file}`);
  const r = await fetch(urls[file], UA); const b = Buffer.from(await r.arrayBuffer()); if (!r.ok || !b.includes('<svg')) throw new Error(`Logo not downloaded: ${file} (${r.status})`);
  await new Promise((ok) => setTimeout(ok, 500)); return b;
}
for (const [id, t] of Object.entries(teams)) {
  // The primary logo named in teams.json, downloaded once; --refresh fetches it again. A PNG saved in .cache is used when there is no SVG.
  // The league's own logo address is not used: it can return a throwback or alternate logo.
  const svg = `${root}.cache/${id}.svg`, saved = `${root}.cache/${id}.png`; const has = (f) => access(f).then(() => true, () => false);
  if (process.argv.includes('--refresh') || (!(await has(svg)) && !(await has(saved)))) await writeFile(svg, await download(t.logo));
  const src = (await has(svg)) ? svg : saved;
  await sharp(src, { ...(await fit(src, 384)), unlimited: true }).resize(96, 96, { fit: 'contain', background: '#0000' }).webp({ quality: 88 }).toFile(`${root}public/logos/sm/${id}.webp`);
  await sharp(src, { ...(await fit(src, 720)), unlimited: true }).resize(360, 360, { fit: 'contain', background: '#0000' }).webp({ quality: 88 }).toFile(`${root}public/logos/${id}.webp`);
  await og(`${t.city} ${t.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'), t.city, t.name, src);
}
for (const s of JSON.parse(await readFile(root + 'src/data/stadiums.json'))) {
  const w = s.name.split(' '); let k = 1; for (let i = 1; i < w.length; i++) if (Math.max(w.slice(0, i).join(' ').length, w.slice(i).join(' ').length) < Math.max(w.slice(0, k).join(' ').length, w.slice(k).join(' ').length)) k = i;
  const id = s.teams[0]; const src = await access(`${root}.cache/${id}.svg`).then(() => `${root}.cache/${id}.svg`, () => `${root}.cache/${id}.png`); await og(s.id, w.slice(0, k).join(' '), w.slice(k).join(' '), src);
}
for (const [n, a, b] of [['default', 'Every team, every', 'title, every week'], ['guide', 'Football,', 'explained clearly'], ['news', 'NFL news', '& analysis'], ['simulator', 'Who wins? Run it', '10,000 times'], ['compare', 'Any two teams,', 'side by side'], ['champions', 'Every NFL', 'champion, ranked'], ['stadiums', 'All 30 stadiums,', 'compared'], ['season', 'Standings, odds', 'and results'], ['tools', 'Free football', 'tools & games']]) await og(n, a, b);
const icon = (m, rx, k) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="${rx}" fill="#12284C"/>${mark((512 - m) / 2, (512 - m) / 2, m, k)}</svg>`;
const png = (svg, size, file) => sharp(Buffer.from(svg)).resize(size).png().toFile(root + 'public/' + file);
await png(icon(330, 0), 180, 'apple-touch-icon.png'); await png(icon(330, 0), 512, 'icon-512.png'); await png(icon(420, 96, null), 48, 'favicon-48.png');
await writeFile(root + 'public/favicon.svg', icon(420, 96, null) + '\n');
