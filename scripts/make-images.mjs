// One-off local step: small WebP logos and social images. Output is committed.
import sharp from 'sharp'; import { symbol, RED_ON_NAVY } from '../src/lib/logo.mjs'; import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
const root = new URL('../', import.meta.url).pathname; const teams = JSON.parse(await readFile(root + 'src/data/teams.json'));
await mkdir(root + 'public/logos/sm', { recursive: true }); await mkdir(root + 'public/og', { recursive: true });
const flag = (w, h) => { let s = `<rect width="${w}" height="${h}" fill="#0F2347"/>`; const y0 = h - 104; for (let i = 0; i < 4; i++) s += `<rect y="${y0 + i * 26}" width="${w}" height="13" fill="#D21F3C"/><rect y="${y0 + 13 + i * 26}" width="${w}" height="13" fill="#fff"/>`; return s; };
const mark = (x, y, size, k = '#12284c') => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 64 64">${symbol('#fff', RED_ON_NAVY, k)}</svg>`;
const esc = (s) => s.replace(/&/g, '&amp;');
async function og(name, l1, l2, logo) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">${flag(1200, 630)}${logo ? '' : mark(800, 90, 340)}${mark(60, 50, 76)}<text x="154" y="100" font-family="Montserrat,Avenir Next,Arial" font-weight="800" font-size="38" fill="#fff">US NFL Guide</text><text x="64" y="290" font-family="Montserrat,Avenir Next,Arial" font-weight="800" font-size="76" fill="#fff">${esc(l1)}</text><text x="64" y="380" font-family="Montserrat,Avenir Next,Arial" font-weight="800" font-size="76" fill="#9CC0FF">${esc(l2)}</text></svg>`;
  const layers = []; if (logo) { const bg = Buffer.from('<svg width="330" height="330"><circle cx="165" cy="165" r="165" fill="#fff"/></svg>'); layers.push({ input: bg, left: 820, top: 110 }, { input: await sharp(logo, { density: 200 }).resize(240, 240, { fit: 'contain', background: '#0000' }).png().toBuffer(), left: 865, top: 155 }); }
  await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 82, mozjpeg: true }).toFile(`${root}public/og/${name}.jpg`);
}
const code = { ARI: 'AZ' };
await mkdir(root + '.cache', { recursive: true });
for (const [id, t] of Object.entries(teams)) {
  const src = `${root}.cache/${id}.svg`;
  // Club logos are downloaded once; run with --refresh to fetch them again.
  if (process.argv.includes('--refresh') || !(await access(src).then(() => true, () => false))) await writeFile(src, Buffer.from(await (await fetch(`https://static.www.nfl.com/league/api/clubs/logos/${code[id] ?? id}`)).arrayBuffer()));
  await sharp(src, { density: 150 }).resize(96, 96, { fit: 'contain', background: '#0000' }).webp({ quality: 88 }).toFile(`${root}public/logos/sm/${id}.webp`);
  await sharp(src, { density: 200 }).resize(360, 360, { fit: 'contain', background: '#0000' }).webp({ quality: 88 }).toFile(`${root}public/logos/${id}.webp`);
  await og(`${t.city} ${t.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'), t.city, t.name, src);
}
for (const [n, a, b] of [['default', 'Every team, every', 'title, every week'], ['guide', 'Football,', 'explained clearly'], ['simulator', 'Who wins? Run it', '10,000 times'], ['compare', 'Any two teams,', 'side by side'], ['champions', 'Every NFL', 'champion, ranked'], ['stadiums', 'All 30 stadiums,', 'compared'], ['season', 'Standings, odds', 'and results'], ['tools', 'Free football', 'tools & games']]) await og(n, a, b);
const icon = (m, rx, k) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="${rx}" fill="#12284C"/>${mark((512 - m) / 2, (512 - m) / 2, m, k)}</svg>`;
const png = (svg, size, file) => sharp(Buffer.from(svg)).resize(size).png().toFile(root + 'public/' + file);
await png(icon(330, 0), 180, 'apple-touch-icon.png'); await png(icon(330, 0), 512, 'icon-512.png'); await png(icon(420, 96, null), 48, 'favicon-48.png');
await writeFile(root + 'public/favicon.svg', icon(420, 96, null) + '\n');
