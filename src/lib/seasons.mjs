import S from '../data/generated/seasons.json'; import { teams, superBowls, roman } from './data.mjs'; export const seasons = [...S].reverse();
/** Name a franchise used in a given season. */
export const nameIn = (id, y) => (id === 'LV' && y < 2020 ? 'Oakland Raiders' : id === 'LAC' && y < 2017 ? 'San Diego Chargers' : id === 'LA' && y < 2016 ? 'St. Louis Rams' : id === 'WAS' && y < 2020 ? 'Washington' : id === 'WAS' && y < 2022 ? 'Washington Football Team' : teams[id].full);
export const shortIn = (id, y) => (id === 'WAS' && y < 2022 ? 'Washington' : teams[id].name);
export const sbOf = (y) => superBowls.find((s) => s.season === y); export { roman };
export const rows = (s) => Object.values(s.div).flat(); export const pc = (r) => (r[1] + r[3] / 2) / (r[1] + r[2] + r[3]); export const rec = (r) => `${r[1]}-${r[2]}${r[3] ? `-${r[3]}` : ''}`;
