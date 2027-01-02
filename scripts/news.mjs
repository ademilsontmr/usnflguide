// Checks an article (news of the day or the one about a game) and marks it for the next site update.
//   node scripts/news.mjs check src/content/news/<slug>.md    prints every problem, or OK
//   node scripts/news.mjs mark  src/content/news/<slug>.md    writes the time of publication and latest.json, the file the monitor watches
//   node scripts/news.mjs fix   src/content/news/<slug>.md    checks a correction of an article that is already in origin/main
//   node scripts/news.mjs fixed src/content/news/<slug>.md    writes the date of the correction and latest.json
import { readFile, writeFile, readdir } from 'node:fs/promises'; import { basename } from 'node:path'; import { pathToFileURL } from 'node:url'; import { execFileSync } from 'node:child_process';
export const PER_DAY = 7; // news of the day, in New York time; recaps do not count
const RICH = '2027-01-03'; // from this day, a table, a list and more than 600 words without counting tables
const ROOT = new URL('../', import.meta.url); const DIR = new URL('src/content/news/', ROOT); const json = async (p) => JSON.parse(await readFile(new URL(p, ROOT), 'utf8'));
const TEXT = ['slug', 'title', 'h1', 'description', 'blurb', 'published', 'keyword', 'intent'], LISTS = ['secondary', 'teams', 'sources'], INTENTS = ['informational', 'commercial', 'transactional', 'navigational'];
/** Front matter with one `key: JSON value` per line, which is also valid YAML. */
export function parse(raw) {
  const m = raw.replace(/\r/g, '').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/); if (!m) throw new Error('The file must start with front matter between --- lines');
  const meta = {}; for (const l of m[1].split('\n')) { const k = l.match(/^(\w+): (.+)$/); if (!k) throw new Error(`Front matter line not understood: ${l}`); try { meta[k[1]] = JSON.parse(k[2]); } catch { throw new Error(`${k[1]}: write the value in double quotes or as a JSON list`); } }
  return { meta, body: m[2] };
}
/** Writes the time of publication under `published`, in place of any time already there. */
export const stamp = (raw, now) => raw.replace(/^at: .*\n/m, '').replace(/^published: .*$/m, (l) => `${l}\nat: "${now.toISOString().slice(0, 19)}Z"`);
export const plain = (md) => md.replace(/\]\([^)]*\)/g, ' ').replace(/^[|\s:-]+$/gm, ' ').replace(/[#*_`|[\]>]/g, ' ');
export const count = (md) => plain(md).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
/** Returns the list of problems. `others` holds the front matter of the articles already on the site. */
export function check(raw, { file, others = [], teams = {}, photos = {}, today } = {}) {
  let meta, body; try { ({ meta, body } = parse(raw)); } catch (e) { return [e.message]; }
  const P = []; const need = (ok, m) => { if (!ok) P.push(m); };
  for (const k of TEXT) need(typeof meta[k] === 'string' && meta[k].trim(), `${k} is missing`); for (const k of LISTS) need(Array.isArray(meta[k]), `${k} must be a list`); if (P.length) return P;
  need(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(meta.slug) && meta.slug.length <= 70, 'slug: lowercase words and hyphens, 70 characters at most'); if (file) need(basename(file) === `${meta.slug}.md`, 'the file name must be <slug>.md');
  need(meta.title.length <= 60, `title has ${meta.title.length} characters; 60 at most`); need(meta.description.length >= 140 && meta.description.length <= 160, `description has ${meta.description.length} characters; use 140 to 160`); need(meta.blurb.length <= 200, 'blurb: 200 characters at most');
  need(/^\d{4}-\d\d-\d\d$/.test(meta.published), 'published must be YYYY-MM-DD'); if (today) need(meta.published === today || (meta.game && Date.parse(today) - Date.parse(meta.published) === 864e5), `published must be today in New York (${today})`); // night games are written around midnight
  need(INTENTS.includes(meta.intent), `intent must be one of ${INTENTS.join(', ')}`);
  need(meta.at == null || (/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(meta.at) && !Number.isNaN(Date.parse(meta.at))), 'at: leave it out; the GitHub Action writes the time of publication');
  const low = (s) => s.toLowerCase().replace(/[’']/g, "'"); const kw = low(meta.keyword); const paras = body.trim().split(/\n\s*\n/);
  need(low(meta.h1).includes(kw), 'h1 must contain the keyword'); need(low(meta.description).includes(kw), 'description must contain the keyword'); need(low(plain(paras[0])).includes(kw), 'the first paragraph must contain the keyword'); need(meta.secondary.length >= 3, 'secondary: at least 3 keywords');
  need(count(body) >= 600, `the text has ${count(body)} words; 600 at least`); need(!/^# /m.test(body), 'no H1 inside the text'); need((body.match(/^## /gm) ?? []).length >= 3, 'use at least 3 H2 headings'); need(!/<[a-z!/]/i.test(body), 'no HTML in the text'); need(!/!\[/.test(body), 'no images in the text: the site draws them from cover and chart'); need(!('photo' in meta), 'remove photo: the site draws the images');
  if (meta.game == null && meta.published >= RICH) { const text = body.replace(/^\|.*$/gm, ''); need(count(text) > 600, `the text has ${count(text)} words without the tables; more than 600 are needed`); need(/^\|[\s:|-]+\|$/m.test(body), 'add a table with the key facts or numbers'); need(/^([-*] |\d+\. )/m.test(body), 'add a list, for example the key facts, the dates or the scenarios'); }
  const links = [...body.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]); need(new Set(links.filter((l) => l.startsWith('/'))).size >= 3, 'use at least 3 different internal links');
  for (const l of links) need(l.startsWith('/') ? /^\/([\w-]+\/)*$/.test(l) : /^https:\/\/[^#]+$/.test(l), `link not accepted: ${l}`);
  const okSources = meta.sources.every((s) => Array.isArray(s) && s.length === 2 && /^https:\/\/[^#\s]+$/.test(s[1])); need(okSources, 'sources: write each one as ["Name", "https://..."], without #');
  if (okSources) need(new Set(meta.sources.map((s) => new URL(s[1]).host.replace(/^www\./, ''))).size >= 2, 'sources: at least 2 from different sites, both opened and used; for example nflverse data and an official nfl.com page');
  need(!/\b(as an ai|language model|artificial intelligence|lorem ipsum|TODO|TBD)\b/i.test(`${body} ${meta.h1}`), 'remove leftovers or remarks about how the text was written');
  for (const t of meta.teams) need(teams[t], `unknown team ${t}`);
  for (const o of others) for (const k of ['slug', 'title', 'h1', 'description', 'keyword']) need(low(o[k]) !== low(meta[k]), `${k} is already used by ${o.slug}`); if (meta.game == null) need(others.filter((o) => o.game == null && o.published === meta.published).length < PER_DAY, `there are already ${PER_DAY} articles dated ${meta.published}, the limit of the day`);
  else { const m = String(meta.game).match(/^\d{4}_\d\d_([A-Z]{2,3})_([A-Z]{2,3})$/); need(m, 'game: write the id printed by scripts/game.mjs, for example 2026_16_WAS_MIN'); if (m) need(meta.teams.length === 2 && meta.teams.includes(m[1]) && meta.teams.includes(m[2]), `teams must be the two of the game, winner first: ${m[1]} and ${m[2]}`); need(!others.some((o) => o.game === meta.game), `the game ${meta.game} already has an article`); need(/\d+-\d+/.test(meta.h1) && /\d+-\d+/.test(meta.title), 'title and h1 must show the final score'); }
 // recaps take their images from the game
  if (meta.game != null) need(!meta.cover && !meta.chart, 'remove cover and chart: the images of a recap come from the game'); else P.push(...pictures(meta, body, { teams, photos }));
  return P;
}
/** Problems of `cover` and `chart`, the data of the two images of a daily article. */
export function pictures({ cover: c, chart: g, teams: list }, body, { teams = {}, photos = {} } = {}) {
  const P = []; const need = (ok, m) => { if (!ok) P.push(m); }; const obj = (x) => x && typeof x === 'object' && !Array.isArray(x); need(obj(c), 'cover is missing (docs/news-format.md, Images)'); need(obj(g), 'chart is missing (docs/news-format.md, Images)'); if (P.length) return P;
  const str = (s, max, m) => need(typeof s === 'string' && s.trim() && s.length <= max, `${m}: a text of ${max} characters at most`); const said = (v) => new RegExp(`(?<![\\d.])${String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\d]|\\.\\d)`).test(body.replace(/[–—]/g, '-')); // the same number is in the text
  for (const [n, x] of [['cover', c], ['chart', g]]) need(typeof x.alt === 'string' && x.alt.length >= 50 && x.alt.length <= 160 && !/^(image|picture|photo|chart|graphic) of/i.test(x.alt), `${n}.alt: describe what the image shows in 50 to 160 characters, without "image of"`); need(c.alt !== g.alt, 'cover.alt and chart.alt must be different');
  str(c.big, 24, 'cover.big'); str(c.small, 55, 'cover.small');
  if (c.stadium != null) need(/CC0|public domain/i.test(photos[c.stadium]?.lic ?? ''), 'cover.stadium: only stadiums whose photo is CC0 or public domain in src/data/photos.json');
  if (c.teams != null) { const ok = Array.isArray(c.teams) && c.teams.length >= 1 && c.teams.length <= 6 && c.teams.every((r) => Array.isArray(r) && r.length === 2 && teams[r[0]] && typeof r[1] === 'string' && r[1].length <= 12); need(ok, 'cover.teams: 1 to 6 rows such as ["MIN","10-4"]'); if (ok) for (const [t, v] of c.teams) if (/\d/.test(v)) need(said(v), `cover.teams: ${t} ${v} is not in the text`); } else if (c.stadium == null) need(list.length <= 6, 'cover.teams: choose 6 teams at most');
  str(g.title, 40, 'chart.title'); if (g.note != null) str(g.note, 60, 'chart.note'); const flat = (s) => s.replace(/[’']/g, "'").trim().toLowerCase(); need(typeof g.under === 'string' && [...body.matchAll(/^## (.+)$/gm)].some((m) => flat(m[1]) === flat(g.under)), 'chart.under must be equal to one of the ## headings');
  const R = Array.isArray(g.rows) && g.rows.every(Array.isArray) ? g.rows : []; const S = { bars: [2, 8, (r) => typeof r[0] === 'string' && r[0].length <= 22 && typeof r[1] === 'number' && r[1] >= 0, '["CIN",61]'], results: [2, 6, (r) => teams[r[0]] && [r[1], r[2]].every((n) => Number.isInteger(n) && n >= 0) && r[1] + r[2] >= 1 && r[1] + r[2] <= 11 && typeof r[3] === 'string' && r[3].length <= 40, '["GB",2,2,"Two wins, two Seattle losses"]'], dates: [2, 6, (r) => r.length >= 2 && r.every((x) => typeof x === 'string' && x) && r[0].length <= 13 && r[1].length <= 28 && (r[2] ?? '').length <= 16, '["Jan. 16-18","Wild Card Weekend","6 games"]'] }[g.type];
  if (!S) P.push('chart.type must be bars, results or dates'); else if (R.length < S[0] || R.length > S[1] || !R.every(S[2])) P.push(`chart.rows: ${S[0]} to ${S[1]} rows such as ${S[3]}`); else if (g.type === 'bars') { if (g.unit != null) str(g.unit, 4, 'chart.unit'); for (const [k, v] of R) need(said(v) || said(v.toLocaleString('en-US')), `chart: ${k} ${v} is not in the text`); }
  else if (g.type === 'dates') for (const [d] of R) { const m = d.match(/^([A-Z][a-z]{2})[a-z]*\.? (.+)$/); need(m && new RegExp(`${m[1]}[a-z]*\\.? ${m[2]}(?!\\d)`).test(body.replace(/[–—]/g, '-')), `chart: ${d} is not in the text; write it as "Jan. 16" or "Jan. 16-18"`); }
  return P;
}
export const FIX = { hours: 72, lines: 12, words: 0.15 }; // a correction is small and soon; more than this is a new text, for the owner
/** Problems of a correction, compared with the article on the site. */
export function correction(old, raw, now) {
  let a, b; try { a = parse(old); b = parse(raw); } catch (e) { return [e.message]; }
  const P = []; const need = (ok, m) => { if (!ok) P.push(m); };
  for (const k of ['slug', 'published', 'at', 'updated', 'game', 'keyword', 'intent', 'teams']) need(JSON.stringify(a.meta[k]) === JSON.stringify(b.meta[k]), `${k}: a correction never changes it`);
  need(now - Date.parse(a.meta.at ?? a.meta.published) <= FIX.hours * 36e5, `only articles of the last ${FIX.hours} hours are corrected`);
  const left = old.replace(/\r/g, '').split('\n'); let added = 0; for (const l of raw.replace(/\r/g, '').split('\n')) { const i = left.indexOf(l); if (i < 0) added++; else left.splice(i, 1); }
  const n = Math.max(added, left.filter((l) => l.trim()).length); need(n > 0, 'nothing was corrected'); need(n <= FIX.lines, `${n} lines changed; ${FIX.lines} at most`);
  need(Math.abs(count(b.body) - count(a.body)) <= count(a.body) * FIX.words, 'the length of the text changed too much for a correction');
  return P;
}
/** Writes the date of a correction under the time of publication, in place of any earlier one. */
export const amend = (raw, day) => raw.replace(/^updated: .*\n/m, '').replace(/^(published: .*(?:\nat: .*)?)$/m, (l) => `${l}\nupdated: "${day}"`);
async function main([cmd, file]) {
  if (!['check', 'mark', 'fix', 'fixed'].includes(cmd) || !file) throw new Error('Use: node scripts/news.mjs check|mark|fix|fixed <file>'); const fix = cmd.startsWith('fix');
  const raw = await readFile(file, 'utf8'); const others = []; for (const f of await readdir(DIR)) if (f.endsWith('.md') && f !== basename(file)) others.push(parse(await readFile(new URL(f, DIR), 'utf8')).meta);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); const problems = check(raw, { file, others, teams: await json('src/data/teams.json'), photos: await json('src/data/photos.json'), today: fix ? undefined : today });
  if (fix) problems.push(...correction(execFileSync('git', ['show', `origin/main:src/content/news/${basename(file)}`], { cwd: ROOT, encoding: 'utf8' }), raw, Date.now()));
  if (problems.length) { console.error(problems.map((p) => `- ${p}`).join('\n')); process.exit(1); }
  const { meta, body } = parse(raw);
  if ((cmd === 'check' || cmd === 'fix') && meta.game) { const G = await import('./game.mjs'); let bad; try { bad = G.compare(body, await G.facts(meta.game), [meta.h1, meta.title]); } catch (e) { bad = [`game not confirmed: ${e.message}`]; } if (bad.length) { console.error(bad.map((p) => `- ${p}`).join('\n')); process.exit(1); } }
  if (cmd === 'mark') await writeFile(file, stamp(raw, new Date()));
  if (cmd === 'fixed') { await writeFile(file, amend(raw, today)); await writeFile(new URL('latest.json', DIR), `${JSON.stringify({ ...(await json('src/content/news/latest.json')), fixed: `${meta.slug} ${new Date().toISOString()}` })}\n`); }
  if (cmd === 'mark') await writeFile(new URL('latest.json', DIR), `${JSON.stringify({ slug: meta.slug, published: meta.published, total: others.length + 1 })}\n`); console.log(cmd === 'mark' || cmd === 'fixed' ? meta.h1 : `OK, ${count(parse(raw).body)} words`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); }); // no await: game.mjs imports this file
