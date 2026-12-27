import { mentions } from './news-players.mjs';
// Articles, newest first: one a day and one after each game. Format and rules: docs/news-format.md. Checked by scripts/news.mjs before they are published.
const pics = Object.fromEntries(Object.entries(import.meta.glob('../data/news-images/*.json', { eager: true, import: 'default' })).map(([f, x]) => [f.match(/([^/]+)\.json$/)[1], x]));
const files = import.meta.glob('../content/news/*.md', { eager: true });
export const news = Object.values(files).map((m) => ({ ...m.frontmatter, url: `/news/${m.frontmatter.slug}/`, pics: pics[m.frontmatter.slug] ?? null, links: [...m.rawContent().matchAll(/\]\((\/news\/[^)\s]+)\)/g)].map((x) => x[1]), body: m.rawContent(), Content: m.Content, headings: m.getHeadings() })).sort((a, b) => (b.at ?? b.published).localeCompare(a.at ?? a.published) || a.slug.localeCompare(b.slug));
/** Date and time of publication in New York: "December 27, 2026, 9:54 AM ET". Without a time, only the date. */
export const stampOf = (a, month = 'long') => { const o = { month, day: 'numeric', year: 'numeric' }; if (!a.at) return new Date(`${a.published}T12:00:00Z`).toLocaleDateString('en-US', { ...o, timeZone: 'UTC' }); const d = new Date(a.at), z = { timeZone: 'America/New_York' }; return `${d.toLocaleDateString('en-US', { ...o, ...z })}, ${d.toLocaleTimeString('en-US', { ...z, hour: 'numeric', minute: '2-digit' }).replace(/\s/g, '\u00a0')}\u00a0ET`; };
/** Pages of /news/: the newest article and 12 cards on the first, 12 cards on each of the others. */
const PER = 12;
export const pages = [news.slice(0, PER + 1)];
for (let i = PER + 1; i < news.length; i += PER) pages.push(news.slice(i, i + PER));
export const newsUrl = (n) => (n > 1 ? `/news/page/${n}/` : '/news/');
/** Address of the article about each game, by game id. */
export const recapOf = Object.fromEntries(news.filter((a) => a.game).map((a) => [a.game, a.url]));
/** The newest articles about a team, for its page. */
export const newsOf = (id, n = 3) => news.filter((a) => a.teams.includes(id)).slice(0, n);
/** The newest articles about a player, for the player's page. */
export const newsAbout = (p, n = 3) => { const r = []; for (const a of news) { if (mentions(a, p)) r.push(a); if (r.length === n) break; } return r; };
