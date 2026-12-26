// One-off local step: WebP logos and site icons. Output is committed. Share images are drawn by og.mjs on each build.
import sharp from 'sharp'; import { symbol, RED_ON_NAVY } from '../src/lib/logo.mjs'; import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
const root = new URL('../', import.meta.url).pathname; const teams = JSON.parse(await readFile(root + 'src/data/teams.json'));
await mkdir(root + 'public/logos/sm', { recursive: true });
const mark = (x, y, size, k = '#12284c') => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 64 64">${symbol('#fff', RED_ON_NAVY, k)}</svg>`;
// Render each SVG at about the same size, whatever dimensions its file declares.
const fit = async (f, px) => { const m = await sharp(f, { unlimited: true }).metadata(); return { density: Math.min(2400, Math.max(1, Math.round(72 * px / Math.max(m.width, m.height)))) }; };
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
}
const icon = (m, rx, k) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="${rx}" fill="#12284C"/>${mark((512 - m) / 2, (512 - m) / 2, m, k)}</svg>`;
const png = (svg, size, file) => sharp(Buffer.from(svg)).resize(size).png().toFile(root + 'public/' + file);
await png(icon(330, 0), 180, 'apple-touch-icon.png'); await png(icon(330, 0), 512, 'icon-512.png'); await png(icon(420, 96, null), 48, 'favicon-48.png');
await writeFile(root + 'public/favicon.svg', icon(420, 96, null) + '\n');
