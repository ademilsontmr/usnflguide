// Page titles that follow the season: the week (or playoff round) changes by itself on each rebuild.
const SHORT = { WC: 'Wild Card', DIV: 'Divisional Round', CON: 'Championship Round', SB: 'Super Bowl' };
/** Where the season stands: 'pre' (nothing played), 'reg', 'post' or 'off' (nothing left to play). */
export function stage(games) {
  const left = games.filter((g) => g.hs == null).sort((a, b) => a.week - b.week)[0];
  if (!left) return { phase: 'off', label: null };
  if (left.type !== 'REG') return { phase: 'post', label: SHORT[left.type] };
  return { phase: games.some((g) => g.hs != null) ? 'reg' : 'pre', label: `Week ${left.week}` };
}
/** The schedule page moves to the next season as soon as the current one is over and the new schedule is out. */
export const scheduleOf = (season) => (season.future.length && season.games.every((g) => g.hs != null) ? { games: season.future, y: season.future[0].season, next: true } : { games: season.games, y: season.meta.season, next: false });
/** A guide checked for one season drops that year from its title once a newer season starts, instead of looking out of date. */
export const evergreen = (text, season) => text.replace(/ (?:in )?(20\d\d)\b/g, (m, y) => (+y < season ? '' : m)).replace(/: Figure &/, ': Current Figure &');
export function seasonTitles(games, y) {
  const { phase, label } = stage(games); const reg = phase === 'reg', post = phase === 'post';
  return {
    schedule: phase === 'pre' ? `NFL Schedule ${y}: All 18 Weeks, Dates & Times` : reg ? `NFL ${label} Schedule ${y}: Scores, Times & Results` : post ? `NFL ${label} Schedule: ${y} Season Times & Scores` : `NFL Schedule ${y}: Scores and Results by Week`,
    standings: reg ? `NFL Standings ${y}: ${label} Divisions & Conferences` : `NFL Standings ${y}: All Divisions and Conferences`,
    playoffs: reg ? `NFL Playoff Picture ${y}: ${label} Bracket, Seeds & Odds` : post ? `NFL Playoff Picture ${y}: ${label} Bracket & Odds` : `NFL Playoff Picture ${y}: Bracket, Seeds and Odds`,
    power: reg ? `NFL Power Rankings ${label}, ${y}: All 32 Teams` : post ? `NFL Power Rankings ${y}: ${label}, All 32 Teams` : `NFL Power Rankings ${y}: All 32 Teams, Results Only`,
  };
}
