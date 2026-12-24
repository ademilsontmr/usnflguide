// Everything the stadium pages need: written article, facts and results.
import V from '../data/generated/venues.json'; import { stadiums, teams, superBowls } from './data.mjs';
const docs = import.meta.glob('../content/stadiums/*.md', { eager: true });
export const FUTURE = { 'sofi-stadium': ['LXI', 'February 14, 2027'], 'mercedes-benz-stadium': ['LXII', 'February 2028'], 'allegiant-stadium': ['LXIII', 'February 2029'] };
const byCap = [...stadiums].sort((a, b) => b.cap - a.cap), byAge = [...stadiums].sort((a, b) => a.opened - b.opened);
const rank = (l, s, k) => l.findIndex((x) => x[k] === s[k]) + 1; // ties share the better place
const curl = (t) => t.replace(/(^|[\s(])"/g, '$1“').replace(/"/g, '”').replace(/'/g, '’');
export const venues = stadiums.map((s) => { const d = docs[`../content/stadiums/${s.id}.md`]; const f = Object.fromEntries(Object.entries(d.frontmatter).map(([k, x]) => [k, typeof x === 'string' && k !== 'file' ? curl(x) : x])); s = { ...s, text: curl(s.text) }; return { ...s, ...f, url: `/stadiums/${s.id}/`, Content: d.Content, headings: d.getHeadings().filter((h) => h.depth === 2), v: V[s.id], capRank: rank(byCap, s, 'cap'), ageRank: rank(byAge, s, 'opened'), sbs: superBowls.filter((x) => f.sb.includes(x.no)), home: s.teams.map((t) => teams[t]) }; });
export const venueById = Object.fromEntries(venues.map((v) => [v.id, v]));
export const capacities = byCap.map((s) => venueById[s.id]);
