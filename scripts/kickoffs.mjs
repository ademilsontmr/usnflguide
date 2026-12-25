// Games without a score, with kickoff in UTC, so the monitor knows when to look for results.
export function utc(day, time) { // source times are US Eastern
  const guess = Date.parse(`${day}T${time}:00Z`); const h = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(guess + 5 * 36e5);
  return guess + (h === +time.slice(0, 2) ? 5 : 4) * 36e5;
}
export const kickoffs = (games, now = Date.now()) => games.filter((g) => g.hs == null && g.time).map((g) => [g.id, utc(g.day, g.time)]).filter(([, t]) => t > now - 3 * 864e5 && t < now + 14 * 864e5).sort((a, b) => a[1] - b[1]);
