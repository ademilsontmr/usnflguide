// Which articles are about a player: the text links to the page, or it gives the full name at least twice and is about the player's team.
// One mention, such as a line of a statistics table, is not enough. "Byron Murphy" is not "Byron Murphy II".
const flat = (s) => s.replace(/[’‘]/g, "'"); const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function mentions(a, p) {
  if (a.body.includes(`](/players/${p.slug}/`)) return true;
  if (!p.t || !a.teams.includes(p.t)) return false; const text = flat(a.body), n = flat(p.n); if (!text.includes(n)) return false;
  return (text.match(new RegExp(`(?<![\\w-])${esc(n)}(?![\\w-]| (?:Jr|Sr|II|III|IV|V)\\b)`, 'g')) ?? []).length > 1;
}
