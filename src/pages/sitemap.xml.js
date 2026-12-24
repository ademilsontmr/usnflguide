import { teamList, meta } from '../lib/data.mjs'; import { people } from '../lib/people.mjs'; import { seasons } from '../lib/seasons.mjs'; import { venues } from '../lib/venues.mjs'; import { guides, rivalries } from '../lib/content.mjs';
const live = ['/', '/teams/', '/schedule/', '/standings/', '/playoff-picture/', '/power-rankings/', '/stats/', '/compare/', '/simulator/', '/champions/', '/rivalries/', '/players/', '/compare-players/', '/playoff-predictor/', '/rankings/', '/rankings/offense/', '/rankings/defense/'];
const fixed = ['/stadiums/', '/seasons/', ...seasons.map((s) => `/seasons/${s.y}/`), '/guide/', '/tools/', '/tools/which-nfl-team-should-i-support/', '/tools/nfl-trivia-quiz/', '/tools/super-bowl-squares/', '/tools/passer-rating-calculator/', '/about/', '/methodology/', '/how-we-compare/', '/contact/', '/privacy/', '/terms/', '/disclaimer/', '/advertising-disclosure/'];
export function GET() {
  const day = meta.updated.slice(0, 10);
  const u = [...live, ...teamList.map((t) => t.url), ...people.map((p) => p.url), ...venues.map((v) => v.url), ...rivalries.map((r) => `/rivalries/${r.slug}/`)].map((p) => [p, day]).concat(fixed.map((p) => [p, '2026-12-24']), guides.map((g) => [`/guide/${g.slug}/`, g.updated]));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${u.map(([p, d]) => `<url><loc>https://usnflguide.com${p}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
}
