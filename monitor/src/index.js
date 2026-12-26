// Watches the NFL data sources and asks Cloudflare Pages for a new build only when something changed.
// Visitors never reach this Worker. If it stops, the site stays online with its last data.
import { run, CATS } from './core.js'; import { panel } from './panel.js';
const HEAD = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" };
const digest = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
export async function allowed(request, password) {
  if (!password || password.length < 12) return false; const h = request.headers.get('authorization') ?? ''; if (!h.startsWith('Basic ')) return false;
  let given; try { given = new TextDecoder().decode(Uint8Array.from(atob(h.slice(6)), (c) => c.charCodeAt(0))); } catch { return false; }
  const [a, b] = await Promise.all([digest(given.slice(given.indexOf(':') + 1)), digest(password)]); let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0;
}
export default {
  async scheduled(event, env) { const { log } = await run({ kv: env.KV, site: env.SITE, hook: env.DEPLOY_HOOK_URL, t: event.scheduledTime, key: env.INDEXNOW_KEY }); console.log(JSON.stringify(log)); },
  async fetch(request, env) {
    const url = new URL(request.url); if (!['/', '/run'].includes(url.pathname)) return new Response('Not found', { status: 404 });
    if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 12) return new Response('Defina o segredo ADMIN_PASSWORD com pelo menos 12 caracteres.', { status: 503 });
    if (!(await allowed(request, env.ADMIN_PASSWORD))) return new Response('Acesso restrito', { status: 401, headers: { 'www-authenticate': 'Basic realm="USNFLGuide Control Center", charset="UTF-8"', 'cache-control': 'no-store' } });
    if (url.pathname === '/run') {
      if (request.method !== 'POST') return new Response('Use POST', { status: 405 }); if (request.headers.get('origin') !== url.origin) return new Response('Origem recusada', { status: 403 });
      const f = await request.formData(); const cat = f.get('cat'); if (!CATS[cat]?.src) return new Response('Categoria desconhecida', { status: 400 });
      const { log } = await run({ kv: env.KV, site: env.SITE, hook: env.DEPLOY_HOOK_URL, only: cat, force: f.get('force') === '1' });
      return new Response(null, { status: 303, headers: { location: `/?m=${encodeURIComponent(`${CATS[cat].name}: ${log.action}`)}` } });
    }
    const read = async (name) => { const r = await fetch(`${env.SITE}/data/${name}?t=${Date.now()}`); if (r.status === 404) return null; if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
    const [S, status, history] = await Promise.all([env.KV.get('state', 'json'), ...['status.json', 'history.json'].map((f) => read(f).then((value) => ({ value }), (x) => ({ value: null, error: x.message })))]);
    return new Response(panel({ S: S ?? { runs: [], builds: 0, pending: null }, status: status.value, error: status.error ?? (status.value ? null : 'HTTP 404'), history: history.value, historyError: history.error, t: Date.now(), msg: url.searchParams.get('m')?.slice(0, 200), ready: Boolean(env.DEPLOY_HOOK_URL), site: env.SITE }), { headers: HEAD });
  },
};
