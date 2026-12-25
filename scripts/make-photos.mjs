// Cuts and compresses the stadium photos. Usage: node scripts/make-photos.mjs <folder with <stadium-id>.jpg originals> [ids]
// Each photo gets three AVIF sizes and one WebP for older browsers, all 16:9. Quality drops until the size limit is met.
import sharp from 'sharp'; import { mkdir, readFile, access, writeFile } from 'node:fs/promises';
const src = process.argv[2]; if (!src) throw new Error('Give the folder with the originals');
const P = JSON.parse(await readFile(new URL('../src/data/photos.json', import.meta.url), 'utf8')); const out = new URL('../public/photos/', import.meta.url).pathname; await mkdir(out, { recursive: true });
const MAX = { 480: 26, 800: 60, 1200: 105 };
const only = process.argv.slice(3); // optional: just these stadiums
for (const [id, p] of Object.entries(P)) { if (only.length && !only.includes(id)) continue;
  const f = `${src}/${id}.jpg`; try { await access(f); } catch { console.log('skip', id); continue; }
  const img = sharp(f).rotate(); const m = await img.metadata(); const [W, H] = m.orientation >= 5 ? [m.height, m.width] : [m.width, m.height];
  const h = Math.min(H, Math.round((W * 9) / 16 / (p.zoom ?? 1))), w = Math.min(W, Math.round((h * 16) / 9)); const [x = 0.5, y = 0.5] = p.at ?? [];
  const cut = await img.extract({ left: Math.round((W - w) * x), top: Math.round((H - h) * y), width: w, height: h }).toBuffer(); const log = [];
  for (const [s, kb] of Object.entries(MAX)) { let q = 54, b; do { b = await sharp(cut).resize(+s, Math.round((s * 9) / 16)).avif({ quality: q, effort: 6 }).toBuffer(); q -= 5; } while (b.length > kb * 1024 && q > 24); await writeFile(`${out}${id}-${s}.avif`, b); log.push(Math.round(b.length / 1024)); }
  let q = 72, b; do { b = await sharp(cut).resize(800, 450).webp({ quality: q, effort: 6 }).toBuffer(); q -= 6; } while (b.length > 85 * 1024 && q > 36); await writeFile(`${out}${id}.webp`, b); console.log(id, W, H, 'avif', log.join('/'), 'webp', Math.round(b.length / 1024));
}
