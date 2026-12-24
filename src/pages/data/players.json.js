import { CP } from '../../lib/compact.mjs'; export const GET = () => new Response(JSON.stringify(CP), { headers: { 'Content-Type': 'application/json' } });
