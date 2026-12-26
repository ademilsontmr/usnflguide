// Structured data for games (schema.org SportsEvent), with every field Google asks for that we really know.
// `offers` is left out on purpose: the site sells no tickets and has no ticket prices.
import { LIVE } from './live.mjs'; import { ogOf } from './og.mjs';
const SITE = 'https://usnflguide.com';
const NFL = { '@type': 'SportsOrganization', name: 'National Football League', alternateName: 'NFL', url: 'https://www.nfl.com/' };
const club = (t) => ({ '@type': 'SportsTeam', name: t.full, url: SITE + t.url });
const base = { '@type': 'SportsEvent', sport: 'American football', eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', organizer: NFL };
/** Expected end: kickoff plus the 3 h 15 min the site already counts as live, in the same UTC offset. */
export function endOf(start) {
  if (!start.includes('T')) return start; // only the day is known
  const zone = start.slice(-6); const ms = (zone[0] === '-' ? -1 : 1) * (+zone.slice(1, 3) * 60 + +zone.slice(4)) * 6e4;
  return new Date(Date.parse(start) + LIVE + ms).toISOString().slice(0, 19) + zone;
}
/** A game still to be played. `stadium` is the home team's; at a neutral site only the name of the place is known. */
export function gameEvent(g, { home, away, start, week, stadium, url }) {
  const own = !g.neutral && stadium; const place = own ? `${g.stadium} in ${stadium.city}` : g.stadium; const vs = g.neutral ? 'vs.' : 'at';
  return { ...base, name: `${away.full} ${vs} ${home.full}`, description: `${week} of the ${g.season} NFL season: ${away.full} ${vs} ${home.full}, played at ${place}.`, startDate: start, endDate: endOf(start), image: [SITE + ogOf(own ? `/stadiums/${stadium.id}/` : home.url)], url: SITE + url,
    location: { '@type': 'StadiumOrArena', name: g.stadium, address: own ? stadium.city : g.stadium }, homeTeam: club(home), awayTeam: club(away), performer: [club(away), club(home)] };
}
/** A Super Bowl already played. `names` are the winner and the loser as they were called that season. */
export function superBowlEvent(b, { title, names, url }) {
  const clubs = names.map((name) => ({ '@type': 'SportsTeam', name })); const place = b.city ? `${b.venue} in ${b.city}` : b.venue;
  return { ...base, name: title, description: `${title}: ${names[0]} ${b.ws}, ${names[1]} ${b.ls}, played at ${place}.`, startDate: b.date, endDate: endOf(b.date), image: [SITE + ogOf(url.slice(SITE.length))], url, location: { '@type': 'StadiumOrArena', name: b.venue, address: b.city || b.venue }, competitor: clubs, performer: clubs };
}
