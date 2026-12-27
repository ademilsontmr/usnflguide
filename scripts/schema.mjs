// Checks the structured data of a page: the names against the schema.org vocabulary, and the fields Google asks for.
// schema-vocab.json lists the properties schema.org allows for each type we use. A new type has to be added there first.
import { readFileSync } from 'node:fs';
const VOCAB = Object.fromEntries(Object.entries(JSON.parse(readFileSync(new URL('./schema-vocab.json', import.meta.url), 'utf8'))).map(([t, p]) => [t, new Set(p)]));
const ARTICLE = ['headline', 'image', 'datePublished', 'dateModified', 'author', 'publisher', 'mainEntityOfPage'];
const NEED = { Article: ARTICLE, NewsArticle: ARTICLE, BreadcrumbList: ['itemListElement'], ItemList: ['itemListElement'], ListItem: ['position'], FAQPage: ['mainEntity'], Question: ['name', 'acceptedAnswer'], Answer: ['text'], SportsEvent: ['name', 'startDate', 'location'], DefinedTerm: ['name'], ProfilePage: ['mainEntity'], Person: ['name'], Organization: ['name'] };
const DAY = /^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d))?$/; const ADDRESS = ['url', 'contentUrl', 'item', 'sameAs', 'logo']; const list = (v) => (Array.isArray(v) ? v : [v]);
/** `text` is what the reader sees on the page. Returns a list of problems. */
export function validate(data, text = null) {
  const bad = [], ids = new Map(), refs = []; if (data['@context'] !== 'https://schema.org') bad.push('schema: wrong @context');
  const walk = (o, at) => {
    if (Array.isArray(o)) return o.forEach((x, i) => walk(x, `${at}[${i}]`)); if (o === null || o === undefined || o === '') return bad.push(`schema: ${at} is empty`); if (typeof o !== 'object') return;
    const keys = Object.keys(o); if (keys.length === 1 && o['@id']) return refs.push([o['@id'], at]);
    const t = o['@type']; const allowed = VOCAB[t]; if (!allowed) return bad.push(`schema: ${at} has the unknown type ${t}`);
    if (o['@id']) { if (ids.has(o['@id'])) bad.push(`schema: @id ${o['@id']} is used twice`); ids.set(o['@id'], o); }
    for (const k of keys) if (!k.startsWith('@') && !allowed.has(k)) bad.push(`schema: ${t} has no property ${k}`);
    for (const k of NEED[t] ?? []) if (o[k] === undefined) bad.push(`schema: ${t} without ${k}`);
    for (const k of keys) { if (/^(date|startDate|endDate)/.test(k) && !DAY.test(o[k])) bad.push(`schema: ${t} ${k} is not a date: ${o[k]}`); if (ADDRESS.includes(k)) for (const v of list(o[k])) if (typeof v === 'string' && !/^https:\/\//.test(v)) bad.push(`schema: ${t} ${k} is not a full address: ${v}`); }
    if (t === 'ImageObject' && !o.url && !o.contentUrl) bad.push('schema: ImageObject without an address');
    if (/Article$/.test(t)) { if (o.headline?.length > 110) bad.push('schema: headline over 110 characters'); if (o.dateModified?.slice(0, 10) < o.datePublished?.slice(0, 10)) bad.push('schema: changed before it was published'); }
    if (/List$/.test(t)) { list(o.itemListElement).forEach((x, i) => { if (x.position !== i + 1) bad.push(`schema: ${t} position ${x.position} should be ${i + 1}`); }); if (o.numberOfItems !== undefined && o.numberOfItems !== list(o.itemListElement).length) bad.push(`schema: ${t} numberOfItems is wrong`); }
    if (t === 'FAQPage' && text !== null) for (const q of list(o.mainEntity)) for (const s of [q.name, q.acceptedAnswer?.text]) if (!text.includes(s)) bad.push(`schema: FAQ text not on the page: ${s}`);
    for (const k of keys) if (!k.startsWith('@')) walk(o[k], `${at}.${k}`);
  };
  walk(data['@graph'] ?? data, 'graph'); for (const [id, at] of refs) if (!ids.has(id)) bad.push(`schema: ${at} points to ${id}, which is not on the page`); return bad;
}
