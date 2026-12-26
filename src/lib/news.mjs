// Daily articles, newest first. Format and rules: docs/news-format.md. Checked by scripts/news.mjs before they are published.
const files = import.meta.glob('../content/news/*.md', { eager: true });
export const news = Object.values(files).map((m) => ({ ...m.frontmatter, url: `/news/${m.frontmatter.slug}/`, Content: m.Content, headings: m.getHeadings() })).sort((a, b) => b.published.localeCompare(a.published) || a.slug.localeCompare(b.slug));
