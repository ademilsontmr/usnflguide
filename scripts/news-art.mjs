// Draws the two images of a News article: the cover, and one chart for the middle of the text.
//   node scripts/news-art.mjs src/content/news/<slug>.md ...   draws what is missing
//   node scripts/news-art.mjs --all [--force]                  every article; --force draws again
// Each image is drawn once, when the article is accepted, and kept in git: public/news-img/ holds the files and
// src/data/news-images/<slug>.json their descriptions. The site build only copies them, so it does not get slower.
import sharp from 'sharp'; import { access, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { text, width, fit, light, drawing, load } from './og.mjs'; import { ART } from './og-art.mjs'; import { symbol, RED_ON_NAVY } from '../src/lib/logo.mjs'; import { parse } from './news.mjs'; import { facts } from './game.mjs';
const ROOT = new URL('../', import.meta.url), at = (p) => fileURLToPath(new URL(p, ROOT));
export const W = 1200, H = 675, SMALL = 800;
const NAVY = '#0F2347', INK = '#12284c', MUTE = '#51607a', LINE = '#d9e1ee', RED = '#D21F3C', BLUE = '#1f5bc0', PALE = '#BCD2FA';
const bold = (s, x, y, z, c = '#fff', a) => text('bold', String(s), x, y, z, c, a), semi = (s, x, y, z, c = '#fff', a) => text('semi', String(s), x, y, z, c, a);
const size = (f, s, z, max) => Math.min(z, Math.floor((z * max) / width(f, String(s), z))); // shrinks a text that would not fit
const slant = (s, x, y, z) => `<g transform="translate(${x} ${y}) skewX(-10)">${bold(s, 0, 0, z)}</g>`;
const field = (h, o = 0.07) => Array.from({ length: 14 }, (_, i) => `<path d="M${i * 100 + 60} 0h4l${-h * 0.15} ${h}h-4Z" fill="#fff" opacity="${o}"/>`).join('') + Array.from({ length: 55 }, (_, i) => `<path d="M${i * 22} 0h3v14h-3ZM${i * 22} ${h - 14}h3v14h-3Z" fill="#fff" opacity="${o * 1.6}"/>`).join('');
const strip = `<rect y="${H - 10}" width="${W}" height="10" fill="${RED}"/>`;
// Every cover is colored down to the red strip at the bottom edge: on a white card, a white footer would make it look shorter than the others.
/** Our symbol and name, always in the top left corner. The drawings start below y = 78. */
const brand = (dark) => `<svg x="48" y="18" width="48" height="48" viewBox="0 0 64 64">${dark ? symbol('#fff', RED_ON_NAVY, NAVY) : symbol()}</svg>${bold('US NFL Guide', 108, 53, 32, dark ? '#fff' : INK)}`;
const svg = (o, dark = true) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${o}${brand(dark)}</svg>`;
const disc = async (D, t, x, y, r, ring = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${ring}/><image href="${await D.logo(t)}" x="${x - r * 0.71}" y="${y - r * 0.71}" width="${r * 1.42}" height="${r * 1.42}"/>`;
const sheet = (title, sub, o) => svg(`<rect width="${W}" height="${H}" fill="#fff"/>${bold(title, 50, 124, size('bold', title, 50, 1100), INK)}${sub}${o}${strip}`, false);

// Colors of two lines on white: each one readable, and different from the other.
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const lum = (h) => rgb(h).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
export const readable = (h) => { let c = h; while (1.05 / (lum(c) + 0.05) < 3.2) c = `#${rgb(c).map((v) => Math.round(v * 0.94).toString(16).padStart(2, '0')).join('')}`; return c; };
const far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
export function pair(a, b) { const [A, B] = [a, b].map((t) => [t.color, t.alt].map(readable)); const all = [[A[0], B[0]], [A[1], B[0]], [A[0], B[1]], [A[1], B[1]]]; return all.find(([x, y]) => far(x, y) > 130) ?? [A[0], '#7a8699']; }

const ROUND = { WC: 'Wild Card Weekend', DIV: 'Divisional Playoffs', CON: 'Conference Championship', SB: 'Super Bowl' }; const roundOf = (g) => ROUND[g.type] ?? `Week ${g.week}`;
const ORD = ['first', 'second', 'third', 'fourth'];
/** Minutes since kickoff of a play marked "13:13 4th Shotgun". */
export function minute(when, playoff = false) { const m = when.match(/(\d+):(\d\d)\s+(?:(\d)(?:st|nd|rd|th)|(\d)?OT)/i); if (!m) throw new Error(`Time not understood: ${when}`); const left = +m[1] + m[2] / 60; const len = playoff ? 15 : 10; return m[3] ? +m[3] * 15 - left : 60 + (+(m[4] || 1)) * len - left; }
/** Who scored and how, in a few words: ["Smith-Njigba", "29-yard touchdown"]. The name is null when the text is unusual, such as a return. */
export function deed(s) {
  const t = s.plays.map((p) => p[1]).find((x) => /touchdown|field goal is good|safety/i.test(x)) ?? ''; const last = (n) => n.replace(/^([A-Z][\w'’]*\.\s*)+/, '').replace(/ (Jr|Sr|I{2,3}|IV)\.?$/, ''); const N = "([A-Z][\\w'’]*\\.\\s?[A-Z][\\w'’.-]+(?: (?:Jr|Sr|II|III|IV)\\b\\.?)?)";
  const fg = t.match(new RegExp(`${N} (\\d+) yard field goal is good`, 'i')); if (fg) return [last(fg[1]), `${fg[2]}-yard field goal`]; if (!/touchdown/i.test(t)) return [null, /safety/i.test(t) ? 'safety' : 'score'];
  const run = t.split(/touchdown/i)[0]; if (/intercepted|fumbles|kicks|punts|blocked|nullified|reversed/i.test(run)) return [null, 'touchdown'];
  const c = run.match(new RegExp(`${N} pass .*? to ${N} for (\\d+) yards?`)); if (c) return [last(c[2]), `${c[3]}-yard touchdown`]; const r = [...run.matchAll(new RegExp(`${N} (?:up the middle|left|right|scrambles|kneels)[^.]*? for (\\d+) yards?`, 'g'))].at(-1); return r ? [last(r[1]), `${r[2]}-yard touchdown`] : [null, 'touchdown'];
}
/** Points over time, from the facts of a game: [minute, away, home, words], and the score that put the winner ahead for good. */
export function flow(F) {
  const P = F.scoring.map((s) => { const p = s.plays.find((x) => /touchdown|field goal is good|safety/i.test(x[1])) ?? s.plays[0]; if (!p) throw new Error('A score has no play'); return [minute(p[0], F.g.type !== 'REG'), s.score[0], s.score[1], deed(s), p[0]]; });
  const w = F.as > F.hs ? 1 : 2, l = 3 - w; let key = null, prev = [0, 0, 0]; for (const p of P) { if (F.as !== F.hs && p[w] > p[l] && prev[w] <= prev[l]) key = p; prev = p; } return { P, key };
}

async function recapCover(D, a, F) {
  const { g } = F; const [w, l] = a.teams.map((t) => D.T[t]); const pts = (t) => (t === g.home ? F.hs : F.as); const day = new Date(`${g.day}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' }); const ink = (t) => (light(t.color) ? NAVY : '#fff'); const head = `Final${g.ot ? ' in overtime' : ''}, ${roundOf(g)}`, foot = `${g.stadium}, ${day}`;
  const name = (t, x) => bold(t.name, x, 491, size('bold', t.name, 50, 330), ink(t), 'middle');
  return { alt: `${w.name} vs ${l.name} final score: ${w.full} ${pts(a.teams[0])}, ${l.full} ${pts(a.teams[1])}${g.ot ? ' in overtime' : ''}, ${/^S/.test(roundOf(g)) ? '' : 'NFL '}${roundOf(g)} at ${g.stadium}`,
    svg: svg(`<rect width="${W}" height="${H}" fill="${w.color}"/><path d="M650 0H1200V675H550Z" fill="${l.color}"/>${field(545)}<path d="M650 0h14L564 675h-14Z" fill="${l.alt}"/><path d="M622 0h14L536 675h-14Z" fill="${w.alt}"/><path d="M636 0h14L550 675h-14Z" fill="#fff"/>
${await disc(D, a.teams[0], 185, 293, 124)}${await disc(D, a.teams[1], 1015, 293, 124)}${bold(pts(a.teams[0]), 450, 354, 168, ink(w), 'middle')}<g opacity=".78">${bold(pts(a.teams[1]), 757, 354, 168, ink(l), 'middle')}</g>${name(w, 185)}${name(l, 1015)}
<rect width="${W}" height="84" fill="${NAVY}"/><rect y="84" width="${W}" height="5" fill="#fff"/><rect y="545" width="${W}" height="130" fill="${NAVY}"/><rect y="545" width="${W}" height="5" fill="#fff"/>${bold(head, 600, 602, 44, '#fff', 'middle')}${semi(foot, 600, 646, size('semi', foot, 34, 1100), PALE, 'middle')}${strip}`) };
}
async function flowChart(D, a, F) {
  const { P, key } = flow(F), { g } = F; const max = Math.max(F.as, F.hs, 10), end = Math.max(60, g.ot ? (g.type === 'REG' ? 70 : Math.ceil(P.at(-1)[0] / 15) * 15) : 60); const top = 268, x = (m) => 95 + (m / end) * 935, y = (p) => 560 - (p / max) * (560 - top);
  const [wt, lt] = a.teams, win = wt === g.home ? 2 : 1, lose = 3 - win; const [cw, cl] = pair(D.T[wt], D.T[lt]); const step = max <= 25 ? 5 : max <= 50 ? 10 : 20;
  const line = (k, c, z) => { let d = `M${x(0)} ${y(0)}`, v = 0, o = ''; for (const p of P) if (p[k] !== v) { v = p[k]; d += `H${x(p[0]).toFixed(1)}V${y(v).toFixed(1)}`; o += `<circle cx="${x(p[0]).toFixed(1)}" cy="${y(v).toFixed(1)}" r="9" fill="#fff" stroke="${c}" stroke-width="6"/>`; } return [`<path d="${d}H${x(end)}" fill="none" stroke="${c}" stroke-width="${z}" stroke-linejoin="round"/>`, o]; };
  const A = line(lose, cl, 8), B = line(win, cw, 10); const score = `${D.T[wt].name} ${Math.max(F.as, F.hs)}, ${D.T[lt].name} ${Math.min(F.as, F.hs)}`; let sub = `Points by minute, ${score}`, note = '';
  // Everything left of the key point and above it is empty, so the words go there when they fit.
  if (key) { const X = x(key[0]), Y = y(key[win]), [who, how] = key[3]; const l1 = who ?? 'Ahead for good', l2 = who ? `${how}, ahead for good` : how; note = `<circle cx="${X}" cy="${Y}" r="15" fill="${RED}" stroke="#fff" stroke-width="5"/>`; if (X - 125 > Math.max(width('bold', l1, 36), width('semi', l2, 32))) note += bold(l1, X - 26, Y - 38, 36, INK, 'end') + semi(l2, X - 26, Y - 2, 32, MUTE, 'end'); else sub = `Ahead for good: ${who ? `${who}, ` : ''}${how}`; }
  const half = Math.max(0, (112 - Math.abs(y(F.hs) - y(F.as))) / 2); const wy = y(Math.max(F.as, F.hs)) - half, ly = y(Math.min(F.as, F.hs)) + half; const low = Math.max(0, ly - 590); // the badges never touch each other
  const quarters = ORD.map((_, i) => semi(end > 60 ? `Q${i + 1}` : `${['1st', '2nd', '3rd', '4th'][i]} quarter`, x(i * 15 + 7.5), 612, 32, MUTE, 'middle')).join('') + (end > 60 ? semi('OT', x((60 + end) / 2), 612, 32, MUTE, 'middle') : '');
  const when = key && (key[0] <= 60 ? `in the ${ORD[Math.ceil(key[0] / 15 - 1e-9) - 1]} quarter` : 'in overtime'); const [who, how] = key?.[3] ?? [];
  return { alt: `${D.T[wt].name} vs ${D.T[lt].name} scoring chart: ${key ? `${D.T[wt].name} go ahead for good ${when} on ${who ? `${who}’s ${how}` : `a ${how}`} and win ${Math.max(F.as, F.hs)}-${Math.min(F.as, F.hs)}` : `the game ends level at ${F.as}-${F.hs}`}`,
    svg: sheet('How the score moved', semi(sub, 50, 170, size('semi', sub, 34, 1100), MUTE), `${Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step).map((p) => `<path d="M95 ${y(p)}H1030" stroke="${LINE}" stroke-width="2"/>${semi(p, 78, y(p) + 11, 32, MUTE, 'end')}`).join('')}${[15, 30, 45, ...(end > 60 ? [60] : [])].map((m) => `<path d="M${x(m)} ${top}V560" stroke="${LINE}" stroke-width="2" stroke-dasharray="6 7"/>`).join('')}${quarters}${A[0]}${B[0]}${A[1]}${B[1]}${note}${await disc(D, wt, 1110, wy - low, 52, `stroke="${cw}" stroke-width="6"`)}${await disc(D, lt, 1110, ly - low, 52, `stroke="${cl}" stroke-width="6"`)}`) };
}
async function dailyCover(D, a) {
  const c = a.cover; const teams = c.teams ?? a.teams.map((t) => [t, D.T[t].name]);
  if (c.stadium || !teams.length) {
    const p = c.stadium && D.photos[c.stadium]; const [z, L] = fit(c.big, 128, 505); const S = fit(c.small, 40, 500); let y = 337 - (L.length * z * 1.05 + S[1].length * 50) / 2; let o = ''; for (const l of L) { y += z * 1.05; o += slant(l, 62, y - z * 0.15, z); } y += 14; for (const l of S[1]) { y += 50; o += semi(l, 58, y - 8, Math.min(S[0], 40), PALE); }
    const art = p ? `<defs><clipPath id="c"><path d="M700 0H1200V675H600Z"/></clipPath></defs><g clip-path="url(#c)"><image href="${await D.photo(c.stadium)}" x="532" y="0" width="668" height="675"/></g><path d="M688 0h14L602 675h-14Z" fill="${RED}"/>` : `<g transform="scale(1 ${H / 606})">${drawing(ART['/news/'])}</g>`;
    return { alt: c.alt, ...(p ? { credit: [`${p.by}, ${p.lic}`, p.page] } : {}), svg: svg(`<rect width="${W}" height="${H}" fill="${NAVY}"/>${field(H, 0.05)}${art}${o}${strip}`) };
  }
  const n = teams.length, w = W / n, r = Math.min(96, w * 0.36), s = 50.8; let o = '';
  for (const [i, [t, v]] of teams.entries()) { const l = i * w, T = D.T[t], L = i ? l : -100, R = i === n - 1 ? W + 100 : l + w; const z = size('bold', v, 64, w - 40); o += `<path d="M${L + s} 252H${R + s}L${R} 675H${L}Z" fill="${T.color}"/>${i ? `<path d="M${l + s - 5} 252h10L${l + 5} 675h-10Z" fill="#fff"/>` : ''}${await disc(D, t, l + w / 2 + (n > 1 ? 18 : 0), 402, r)}${bold(v, l + w / 2 + (n > 1 ? -2 : 0), 592, z, light(T.color) ? NAVY : '#fff', 'middle')}`; }
  return { alt: c.alt, svg: svg(`<rect width="${W}" height="${H}" fill="${NAVY}"/>${field(252)}${slant(c.big, 58, 176, size('bold', c.big, 100, 1070))}${semi(c.small, 50, 229, size('semi', c.small, 38, 1100), PALE)}${o}${strip}`) };
}
const KINDS = {
  /** Horizontal bars: rows of [team code or label, number]. */
  async bars(D, c) {
    const n = c.rows.length, gap = Math.min(140, 445 / n), max = Math.max(...c.rows.map((r) => +r[1])) || 1; const r = Math.min(42, gap * 0.4), z = Math.min(40, gap * 0.52); const label = (k) => D.T[k]?.name ?? k; const lx = c.rows.some(([k]) => D.T[k]) ? 160 : 50; const bx = lx + Math.min(420, Math.max(...c.rows.map(([k]) => width('bold', label(k), z)))) + 34; const val = (v) => `${v}${c.unit ?? ''}`; const room = 1150 - bx - Math.max(...c.rows.map(([, v]) => width('bold', val(v), z * 1.15))) - 22; let o = '';
    for (const [i, [k, v]] of c.rows.entries()) { const y = 198 + gap * (i + 0.5), T = D.T[k], w = Math.max(6, (v / max) * room); o += `${T ? await disc(D, k, 96, y, r, `stroke="${LINE}" stroke-width="2"`) : ''}${bold(label(k), lx, y + z * 0.35, size('bold', label(k), z, 420), INK)}<rect x="${bx}" y="${y - gap * 0.27}" width="${w}" height="${gap * 0.54}" rx="7" fill="${T ? readable(T.color) : BLUE}"/>${bold(val(v), bx + w + 20, y + z * 0.4, z * 1.15, INK)}`; }
    return o;
  },
  /** Rows of [team code, own wins needed, other results needed, words]. */
  async results(D, c) {
    const n = c.rows.length, gap = Math.min(112, 455 / n); let o = `<circle cx="66" cy="165" r="14" fill="${RED}"/>${semi('Own win', 92, 176, 32, MUTE)}<circle cx="272" cy="165" r="12" fill="#fff" stroke="${BLUE}" stroke-width="5"/>${semi('Result in another game', 298, 176, 32, MUTE)}${semi('Shortest path', 1150, 176, 32, MUTE, 'end')}`;
    for (const [i, [t, own, other, words]] of c.rows.entries()) { const y = 200 + gap * (i + 0.5); o += `${i ? `<path d="M50 ${y - gap / 2}H1150" stroke="${LINE}" stroke-width="2"/>` : ''}${await disc(D, t, 95, y, Math.min(44, gap * 0.42), `stroke="${LINE}" stroke-width="2"`)}${bold(D.T[t].name, 160, y + 15, size('bold', D.T[t].name, 42, 270), INK)}`; for (let k = 0; k < own + other; k++) o += k < own ? `<circle cx="${490 + k * 50}" cy="${y - 16}" r="19" fill="${RED}"/>` : `<circle cx="${490 + k * 50}" cy="${y - 16}" r="16.500" fill="#fff" stroke="${BLUE}" stroke-width="5"/>`; o += semi(words, 471, y + 39, size('semi', words, 31, 570), MUTE) + bold(own + other, 1150, y + 28, Math.min(80, gap * 0.8), INK, 'end'); }
    return o;
  },
  /** A calendar: rows of [date, name, detail]. */
  async dates(D, c) {
    const n = c.rows.length, gap = (c.note ? 445 : 490) / n, y0 = c.note ? 200 : 155; let o = `<path d="M${350} ${y0 + gap / 2}V${y0 + gap * (n - 0.5)}" stroke="${LINE}" stroke-width="8"/>`;
    for (const [i, [d, name, more = '']] of c.rows.entries()) { const y = y0 + gap * (i + 0.5), end = i === n - 1; o += `${bold(d, 310, y + 16, size('bold', d, 46, 260), end ? RED : INK, 'end')}<circle cx="350" cy="${y}" r="17" fill="${end ? RED : '#fff'}" stroke="${end ? RED : INK}" stroke-width="7"/>${bold(name, 395, y + 15, size('bold', name, 42, 510), INK)}${semi(more, 1150, y + 13, size('semi', more || ' ', 34, 230), MUTE, 'end')}`; }
    return o;
  },
};
async function dailyChart(D, a) { const c = a.chart; const o = await KINDS[c.type](D, c); return { alt: c.alt, svg: sheet(c.title, c.note && c.type !== 'results' ? semi(c.note, 50, 170, size('semi', c.note, 34, 1100), MUTE) : '', o) }; }

/** Both drawings of an article. `F` holds the facts of the game, in recaps. */
export const drawings = async (D, a, F) => (a.game ? { cover: await recapCover(D, a, F), chart: await flowChart(D, a, F) } : { cover: await dailyCover(D, a), chart: await dailyChart(D, a) });
export const names = (slug) => ({ cover: slug, chart: `${slug}-chart` });
const exists = (p) => access(p).then(() => true, () => false);
async function main(args) {
  const force = args.includes('--force'); let files = args.filter((f) => !f.startsWith('--')); if (args.includes('--all')) files = (await readdir(at('src/content/news/'))).filter((f) => f.endsWith('.md')).map((f) => at(`src/content/news/${f}`)); if (!files.length) throw new Error('Use: node scripts/news-art.mjs <article.md> ... | --all [--force]');
  await mkdir(at('public/news-img/'), { recursive: true }); await mkdir(at('src/data/news-images/'), { recursive: true }); const D = await load();
  for (const f of files) {
    const { meta: a } = parse(await readFile(f, 'utf8')); const N = names(a.slug), json = at(`src/data/news-images/${a.slug}.json`); const all = [json, ...Object.values(N).flatMap((n) => [`${n}.avif`, `${n}-${SMALL}.avif`].map((x) => at(`public/news-img/${x}`)))];
    if (!force && (await Promise.all(all.map(exists))).every(Boolean)) { console.log(`${a.slug}: already drawn`); continue; } if (!a.game && !(a.cover && a.chart)) { console.warn(`${a.slug}: no cover and chart in the front matter, so no images`); continue; }
    const R = await drawings(D, a, a.game ? await facts(a.game) : null); const out = {}, kb = [];
    for (const k in R) { const { svg: s, ...rest } = R[k]; out[k] = { file: N[k], ...rest }; for (const w of [W, SMALL]) { const { size: b } = await sharp(Buffer.from(s), { unlimited: true }).resize(w).avif({ quality: rest.credit ? 46 : w === W ? 58 : 55, effort: 7 }).toFile(at(`public/news-img/${N[k]}${w === W ? '' : `-${w}`}.avif`)); kb.push(Math.round(b / 1024)); } }
    await writeFile(json, `${JSON.stringify(out, null, 1)}\n`); console.log(`${a.slug}: ${kb.join(', ')} KB`);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
