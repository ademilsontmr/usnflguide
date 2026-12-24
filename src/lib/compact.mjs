import { people, ageOn } from './people.mjs';
export const CP = Object.fromEntries(people.map((p) => [p.slug, { n: p.n, u: p.url, t: p.t, tn: p.team?.name ?? 'No team', g: p.g, p: p.p, age: ageOn(p.born) ?? '–', gp: p.gp, cgp: p.agp, s: p.now, c: p.all, rk: p.rk }]));
