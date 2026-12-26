// Kickoffs still without a final score, in milliseconds. The header reads it to know whether a game is on.
import { season, kickoff } from '../../lib/data.mjs';
export const GET = () => new Response(JSON.stringify([...new Set([...season.games, ...season.future].filter((g) => g.hs == null && g.time).map((g) => Date.parse(kickoff(g))))].sort((a, b) => a - b)), { headers: { 'Content-Type': 'application/json' } });
