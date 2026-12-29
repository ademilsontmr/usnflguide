// The images of the News articles, drawn by scripts/news-art.mjs. Phones always receive the 800 px file, enough for their sharp screens; wide screens choose.
import { createHash } from 'node:crypto'; import { existsSync, readFileSync } from 'node:fs';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
export const src = (i, small) => `/news-img/${i.file}${small ? '-800' : ''}.avif`;
/** The same address with a mark of its content: browsers and Cloudflare keep an image for a week, so one that is drawn again needs a new address. */
const mark = {}; const now = (i, small) => { const u = src(i, small); if (!existsSync(`public${u}`)) return u; return `${u}?v=${(mark[u] ??= createHash('sha1').update(readFileSync(`public${u}`)).digest('hex').slice(0, 8))}`; };
/** The space is reserved by width and height, so the text never moves. `first` is for an image visible as soon as the page opens. */
export const image = (i, { alt = i.alt, sizes = '(max-width:919px) calc(100vw - 32px), 760px', first = false } = {}) => `<picture><source media="(max-width:640px)" type="image/avif" srcset="${now(i, true)}"><img src="${now(i)}" srcset="${now(i, true)} 800w, ${now(i)} 1200w" sizes="${sizes}" width="1200" height="675" alt="${esc(alt)}" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></picture>`;
export const figure = (i, o) => `<figure class="nimg">${image(i, o)}${i.credit ? `<figcaption>Photo: <a href="${esc(i.credit[1])}" rel="noopener">${esc(i.credit[0])}</a>. Cropped.</figcaption>` : ''}</figure>`;
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&#39;|&#x27;|’/g, "'").replace(/&amp;|&#38;/g, '&').trim().toLowerCase();
/** Puts the chart at the end of the introduction of a section: right before the next H2 or H3. Without a heading it uses the first section. */
export function place(html, fig, under) {
  const H = [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/gs)]; const h = under ? H.find((m) => plain(m[1]) === plain(under)) : H[0]; if (!h) throw new Error(`Chart: heading not found: ${under}`);
  const from = h.index + h[0].length, next = html.slice(from).search(/<h[23][ >]/); const at = next < 0 ? html.length : from + next; return html.slice(0, at) + fig + html.slice(at);
}
