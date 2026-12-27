// Articles, newest first: one a day and one after each game. Format and rules: docs/news-format.md. Checked by scripts/news.mjs before they are published.
const pics = Object.fromEntries(Object.entries(import.meta.glob('../data/news-images/*.json', { eager: true, import: 'default' })).map(([f, x]) => [f.match(/([^/]+)\.json$/)[1], x]));
const files = import.meta.glob('../content/news/*.md', { eager: true });
export const news = Object.values(files).map((m) => ({ ...m.frontmatter, url: `/news/${m.frontmatter.slug}/`, pics: pics[m.frontmatter.slug] ?? null, Content: m.Content, headings: m.getHeadings() })).sort((a, b) => b.published.localeCompare(a.published) || a.slug.localeCompare(b.slug));
/** Pages of /news/: the newest article and 12 cards on the first, 12 cards on each of the others. */
const PER = 12;
export const pages = [news.slice(0, PER + 1)];
for (let i = PER + 1; i < news.length; i += PER) pages.push(news.slice(i, i + PER));
export const newsUrl = (n) => (n > 1 ? `/news/page/${n}/` : '/news/');
/** Address of the article about each game, by game id. */
export const recapOf = Object.fromEntries(news.filter((a) => a.game).map((a) => [a.game, a.url]));
