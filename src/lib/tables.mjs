// Dresses the tables written in Markdown: a scrolling frame, row headings, team logos and centred number columns.
const NUM = /^[+−-]?[$]?\d[\d.,:\-–]*%?$/; const text = (h) => h.replace(/<[^>]+>/g, '').trim();
/** Keeps records and scores such as 8-5-1 on one line. Touches text only, never addresses. */
const whole = (html) => html.replace(/>([^<]+)(?=<)/g, (_, t) => `>${t.replace(/\(?\b\d{1,3}(?:[-–]\d{1,3}){1,2}\b\)?/g, '<span class="nb1">$&</span>')}`);
/** `teams` maps a team's short and full name to { id, url }. */
export function dress(html, teams = {}) {
  return whole(html.replace(/<table>([\s\S]*?)<\/table>/g, (_, t, at) => {
    const h = [...html.slice(0, at).matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)].at(-1); const cap = h ? `<caption class="vh">${text(h[1])}</caption>` : '';
    const rows = [...(t.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1] ?? '').matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1]));
    const head = [...(t.match(/<thead>([\s\S]*?)<\/thead>/)?.[1] ?? '').matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((c) => c[1]);
    const num = head.map((_, i) => i > 0 && rows.length > 0 && rows.every((r) => NUM.test(text(r[i] ?? '')))); const c = (i) => (num[i] ? ' class="n"' : '');
    const first = (x) => { const k = teams[text(x)]; return k ? `<a class="tm" href="${k.url}"><img src="/logos/sm/${k.id}.webp" width="28" height="28" alt="" loading="lazy">${text(x)}</a>` : x; };
    return `<div class="tw md"><table>${cap}<thead><tr>${head.map((x, i) => `<th scope="col"${c(i)}>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td${c(i)}>${x}</td>` : `<th scope="row">${first(x)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
  }));
}
