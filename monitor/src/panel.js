// Control Center page. Same model as the USAccountGuide panel, plus the buttons that ask for an update.
import { CATS, nextRun, SLOTS, MONTH_CAP, brt, inBrasilia } from './core.js';
const TZ = 'America/Sao_Paulo', DAY = 864e5, H = 36e5;
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const link = (u, text) => (/^https:\/\//.test(u ?? '') ? `<a href="${e(u)}" target="_blank" rel="noopener noreferrer">${e(text)}</a>` : e(text));
const format = (o) => { const f = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, ...o }); return (t) => f.format(new Date(t)); };
const clock = format({ hour: '2-digit', minute: '2-digit' }), date = format({ day: '2-digit', month: '2-digit' });
const weekday = format({ weekday: 'short' }), longDay = format({ weekday: 'long', day: 'numeric', month: 'long' });
const when = (t) => (t ? `${date(t)}, ${clock(t)}` : 'Nunca');
const n = (v) => (v == null ? '–' : v.toLocaleString('pt-BR'));
const plural = (v, one, many) => `${n(v)} ${v === 1 ? one : many}`;
const KINDS = { scores: 'Placar', times: 'Horário', rosters: 'Elenco', injuries: 'Lesão', players: 'Jogadores' };
const RUNS = { ciclo: 'Ciclo diário', jogos: 'Fim de jogo ou artigo novo', manual: 'Manual' };

/** "há 3 h", "em 40 min". */
function relative(t, now) {
  const m = Math.round(Math.abs(now - t) / 6e4);
  const text = m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} dias`;
  return t > now ? `em ${text}` : `há ${text}`;
}

const table = (head, rows, empty) =>
  rows.length
    ? `<div class="box scroll"><table><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows
        .map((cells) => `<tr>${cells.map((c, i) => `<td data-label="${head[i]}">${c}</td>`).join('')}</tr>`)
        .join('')}</tbody></table></div>`
    : `<p class="box empty">${empty}</p>`;

const button = (cat, text, { force, off, label } = {}) =>
  `<form method="post" action="/run"><input type="hidden" name="cat" value="${cat}">${force ? '<input type="hidden" name="force" value="1">' : ''}<button${off ? ' disabled' : ''}${label ? ` aria-label="${label}"` : ''}>${text}</button></form>`;

/** Pages created or updated in the last 7 days, by day, with the reason. Events come from /data/history.json (scripts/finish.mjs). */
function pagesSection({ events, historyError, site, repo, now }) {
  const intro = '<h2 id="paginas">Páginas dos últimos 7 dias</h2>';
  if (historyError) return `${intro}<p class="msg">Não consegui ler o histórico de páginas: ${e(historyError)}</p>`;
  if (!events) return `${intro}<p class="box empty">O histórico aparece depois da próxima publicação do site.</p>`;
  const total = (list, isNew) => list.filter((x) => x.new === isNew).reduce((s, x) => s + x.n, 0);
  const keyed = events.map((x) => ({ ...x, key: date(x.t) }));
  const days = Array.from({ length: 8 }, (_, i) => now - (7 - i) * DAY).map((t) => ({ t, key: date(t), events: keyed.filter((x) => x.key === date(t)) }));
  if (!days[0].events.length) days.shift();
  const most = Math.max(1, ...days.map((d) => total(d.events, true) + total(d.events, false)));
  const chart = days
    .map(({ t, key, events: list }) => {
      const [a, b] = [total(list, true), total(list, false)];
      const bar = (v, kind) => (v ? `<i class="${kind}" style="height:${Math.max(4, Math.round((v / most) * 72))}px"></i>` : '');
      const body = `<b>${n(a + b)}</b><span class="bars">${bar(a, 'new')}${bar(b, 'upd')}</span><small>${e(weekday(t).replace('.', ''))}<br>${key}</small>`;
      const label = `${key}: ${plural(a, 'página nova', 'páginas novas')}, ${plural(b, 'atualização', 'atualizações')}`;
      return a + b ? `<a href="#d${key.replace('/', '-')}" aria-label="${label}">${body}</a>` : `<span role="img" aria-label="${label}">${body}</span>`;
    })
    .join('');
  const row = (x) => {
    const more = x.n - x.pages.length;
    const pages = `<ul>${x.pages.map(([path, title]) => `<li>${link(site + path, title)}<small>${e(path)}</small></li>`).join('')}${more > 0 ? `<li class="more">e mais ${n(more)}</li>` : ''}</ul>`;
    return `<li class="ev ${x.new ? 'is-new' : 'is-upd'}"><span class="tag ${x.new ? 'new' : 'upd'}">${x.new ? 'Nova' : 'Atualizada'}</span><div class="why"><small>Motivo</small>${e(x.why)}</div><div class="pages">${
      x.n > 3 ? `<details><summary>${n(x.n)} páginas</summary>${pages}</details>` : pages
    }</div></li>`;
  };
  const list = [...days]
    .reverse()
    .filter((d) => d.events.length)
    .map((d, i) => {
      const builds = [...new Set(d.events.map((x) => x.t))].sort().reverse().map((t) => d.events.filter((x) => x.t === t));
      const [a, b] = [total(d.events, true), total(d.events, false)];
      return `<details class="box day" id="d${d.key.replace('/', '-')}"${i ? '' : ' open'}><summary><b>${e(longDay(d.t))}</b><span>${[a && plural(a, 'nova', 'novas'), b && plural(b, 'atualizada', 'atualizadas')].filter(Boolean).join(' · ')}</span></summary>${builds
        .map((c) => {
          const { t, by, note, sha } = c[0];
          const who = { robot: 'Publicação do robô', person: 'Publicação manual' }[by] ?? 'Publicação';
          return `<section><p class="commit"><b>${clock(t)}</b> ${who}${note ? `: <span>${e(note)}</span>` : ''}${sha ? ` ${link(`https://github.com/${repo}/commit/${sha}`, 'Ver no GitHub')}` : ''}</p><ul class="evs">${[...c].sort((x, y) => y.new - x.new).map(row).join('')}</ul></section>`;
        })
        .join('')}</details>`;
    })
    .join('');
  return `${intro}<p class="sub">${plural(total(events, true), 'página nova', 'páginas novas')} e ${plural(total(events, false), 'atualização', 'atualizações')}. Uma página pode mudar mais de uma vez. Mudanças de layout também contam.</p>
<div class="box"><p class="legend"><i class="new"></i>Novas <i class="upd"></i>Atualizadas</p><div class="chart">${chart}</div></div>
${events.length ? `<fieldset class="filter"><legend>Mostrar</legend><label><input type="radio" name="f" id="f-all" checked>Todas</label><label><input type="radio" name="f" id="f-new">Novas</label><label><input type="radio" name="f" id="f-upd">Atualizadas</label></fieldset>${list}` : '<p class="box empty">Nenhuma página criada ou atualizada nos últimos 7 dias.</p>'}`;
}

const CSS = `
:root{color-scheme:light dark;--bg:#f4f6fa;--card:#fff;--ink:#0f2347;--soft:#55637c;--line:#dce3ee;--blue:#0a5fc9;--green:#0b7048;--green-bg:#def3e8;--blue-bg:#e2edfc;--red:#b3142f;--red-bg:#fce6e9;--head:#032755}
@media(prefers-color-scheme:dark){:root{--bg:#0c1424;--card:#141f35;--ink:#e8eefa;--soft:#a3b1ca;--line:#273653;--blue:#7fb4ff;--green:#74dba9;--green-bg:#123a2b;--blue-bg:#1a3158;--red:#ff9aa9;--red-bg:#43202a;--head:#071d3f}}
*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,sans-serif;background:var(--bg);color:var(--ink)}
main,.in{width:min(1080px,100% - 2rem);margin:auto}a{color:var(--blue);text-underline-offset:.15em}:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
header{background:var(--head);color:#fff;border-top:4px solid #c01231}header .in{display:flex;flex-wrap:wrap;gap:.8rem 1.5rem;align-items:center;justify-content:space-between;padding:1.1rem 0}
h1{font-size:1.3rem;line-height:1.3;margin:0}header p{margin:0;color:#c3d1e8;font-size:.9rem}nav{display:flex;flex-wrap:wrap;gap:.6rem}nav a{padding:.55rem 1rem;border-radius:8px;font-weight:600;text-decoration:none;color:#fff;border:1px solid #6f8bb8}nav a:first-child{background:#fff;color:#032755;border-color:#fff}
h2{font-size:1.2rem;margin:2.4rem 0 .6rem;scroll-margin-top:1rem}.sub{margin:-.3rem 0 .8rem;color:var(--soft)}small{color:var(--soft);font-size:.85rem}
.box{background:var(--card);border:1px solid var(--line);border-radius:12px}.empty{margin:0;padding:1rem;color:var(--soft)}
.state{margin:1.4rem 0 0;padding:.9rem 1.1rem;border-radius:12px;background:var(--green-bg);color:var(--green);font-weight:600}.state.bad,.msg{background:var(--red-bg);color:var(--red)}.state ul{margin:.3rem 0 0;padding-left:1.2rem;font-weight:400}.msg{margin:0;padding:.9rem 1.1rem;border-radius:12px}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);margin-top:1rem}.kpis div{padding:1rem 1.1rem}.kpis div+div{border-left:1px solid var(--line)}.kpis span,.kpis small{display:block;color:var(--soft);font-size:.88rem}.kpis b{display:block;font-size:1.35rem;line-height:1.4;font-variant-numeric:tabular-nums}.bad b{color:var(--red)}
.chart{display:flex;gap:.3rem;padding:.9rem .6rem;justify-content:space-around}.chart>*{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;text-align:center;color:inherit;text-decoration:none;border-radius:8px;padding:.3rem 0;line-height:1.3;font-variant-numeric:tabular-nums}.chart a:hover{background:var(--bg)}.bars{display:flex;flex-direction:column;width:min(2.6rem,70%);gap:2px;margin:.2rem 0 .4rem;min-height:2px;background:var(--line)}.bars:has(i){background:none}.bars i{display:block;border-radius:3px}i.new{background:var(--green)}i.upd{background:var(--blue)}.legend{margin:0;padding:.8rem 1.1rem 0;color:var(--soft);font-size:.88rem}.legend i{display:inline-block;width:.75rem;height:.75rem;border-radius:3px;margin-right:.35rem}.legend i+i,.legend .upd{margin-left:.9rem}
.filter{display:flex;gap:.5rem;flex-wrap:wrap;border:0;padding:0;margin:1rem 0 .8rem;align-items:center}.filter legend{float:left;margin-right:.3rem;color:var(--soft)}.filter label{display:inline-flex;gap:.4rem;align-items:center;padding:.4rem .8rem;border:1px solid var(--line);border-radius:8px;background:var(--card);cursor:pointer}.filter label:has(:checked){border-color:var(--blue);background:var(--blue-bg)}.filter input{margin:0;accent-color:var(--blue)}
main:has(#f-new:checked) .is-upd,main:has(#f-upd:checked) .is-new,main:has(#f-new:checked) section:not(:has(.is-new)),main:has(#f-upd:checked) section:not(:has(.is-upd)),main:has(#f-new:checked) .day:not(:has(.is-new)),main:has(#f-upd:checked) .day:not(:has(.is-upd)){display:none}
.day{margin-bottom:.7rem;scroll-margin-top:1rem}summary{cursor:pointer}.day>summary{padding:.85rem 1.1rem}.day>summary b{margin-right:.7rem}.day>summary b::first-letter{text-transform:uppercase}.day>summary span{color:var(--soft)}.commit{margin:0;padding:.6rem 1.1rem;background:var(--bg);border-top:1px solid var(--line);font-size:.92rem;color:var(--soft)}.commit b{color:var(--ink)}
ul{overflow-wrap:anywhere}.evs{list-style:none;margin:0;padding:0}.ev{display:grid;grid-template-columns:6.4rem minmax(0,1fr) minmax(0,1.1fr);gap:.4rem 1rem;padding:.75rem 1.1rem;border-top:1px solid var(--line);align-items:start}.tag{justify-self:start;padding:.1rem .55rem;border-radius:6px;font-size:.82rem;font-weight:600}.tag{background:var(--bg);color:var(--soft)}.tag.red{background:var(--red-bg);color:var(--red)}h3{font-size:1.05rem;margin:1.6rem 0 .5rem}.tag.new{background:var(--green-bg);color:var(--green)}.tag.upd{background:var(--blue-bg);color:var(--blue)}.why small,.pages small{display:block}.why small{display:none}.pages ul{list-style:none;margin:0;padding:0}.pages li+li,.pages details ul{margin-top:.5rem}.pages summary{color:var(--blue)}.pages details ul{max-height:22rem;overflow:auto}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:.94rem}th,td{text-align:left;padding:.65rem 1.1rem;border-top:1px solid var(--line);vertical-align:top}thead th{border:0;color:var(--soft);font-size:.85rem;font-weight:600}
.fold{margin-top:.8rem}.fold>summary{padding:.85rem 1.1rem;font-weight:600}.fold .box{border:0;border-top:1px solid var(--line);border-radius:0}.fold .empty{border-top:1px solid var(--line)}footer{padding:2rem 0;color:var(--soft);font-size:.9rem}
@media(max-width:700px){.kpis{grid-template-columns:1fr 1fr}.kpis div{padding:.8rem .9rem}.kpis div:nth-child(3){border-left:0}.kpis div:nth-child(n+3){border-top:1px solid var(--line)}.kpis b{font-size:1.15rem}.ev{grid-template-columns:1fr}.why small{display:block}nav a{flex:1;text-align:center}nav{width:100%}
thead{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}table,tbody,tr,td{display:block}tr{padding:.7rem 1rem;border-top:1px solid var(--line)}tbody tr:first-child{border:0}td{border:0;padding:.12rem 0;display:grid;grid-template-columns:7rem minmax(0,1fr);gap:.6rem;overflow-wrap:anywhere}td::before{content:attr(data-label);color:var(--soft);font-size:.85rem}}
form{margin:0}button{min-height:40px;padding:.4rem .9rem;border:1px solid var(--blue);border-radius:8px;background:var(--card);color:var(--blue);font:600 .9rem system-ui,sans-serif;cursor:pointer}button:hover{background:var(--blue-bg)}button:disabled{opacity:.5;cursor:default}nav button{min-height:0;padding:.55rem 1rem;font-size:1rem;line-height:1.5;background:#fff;color:#032755;border-color:#fff}nav button:hover{background:#e2edfc}nav form+a{background:none!important;color:#fff!important;border-color:#6f8bb8!important}.info{margin:1.4rem 0 0;padding:.9rem 1.1rem;border-radius:12px;background:var(--blue-bg);color:var(--blue)}.more{color:var(--soft);font-size:.9rem}
@media(max-width:700px){nav form{flex:1}nav button{width:100%}td:empty{display:none}}`;

export function panel({ S, status, error, history, historyError, t: now, msg, ready, site = 'https://usnflguide.com', repo = 'ademilsontmr/usnflguide' }) {
  const runs = S.runs, last = runs[0], off = Boolean(S.pending), N = S.notice;
  const check = status?.check; const review = status?.review ?? [], changes = status?.changes ?? [];
  const builds = S.month === brt(now).toISOString().slice(0, 7) ? S.builds : 0; // the counter restarts at the first check of each month
  const next = nextRun(now, status?.next);
  const events = history?.events.filter((x) => now - Date.parse(x.t) <= 7 * DAY);
  const pages = (isNew) => (events ?? []).filter((x) => x.new === isNew).reduce((s, x) => s + x.n, 0);
  const outcome = runs.find((r) => r.result && r.result !== 'publicando');
  // An article counts from the page itself, so a day in which the writer delivered nothing also shows.
  const article = Math.max(0, ...(history?.events ?? []).filter((x) => x.new && x.pages.some(([p]) => /^\/news\/(?!page\/)./.test(p))).map((x) => Date.parse(x.t)));
  const cycle = runs.find((r) => r.kind === 'ciclo');
  const errs = runs.flatMap((r) => r.errors.map((x) => [when(r.t), e(x)])).slice(0, 25);
  const hours = (c) => Object.entries(SLOTS).filter(([, l]) => l.includes(c)).map(([h]) => `${String(inBrasilia(+h, now)).padStart(2, '0')}:20`).sort().join(', ');
  const alerts = [
    error && `Não consegui ler o site: ${e(error)}`,
    !ready && 'A publicação automática não está ligada: falta o segredo DEPLOY_HOOK_URL.',
    !last && 'A primeira verificação ainda não rodou.',
    cycle && now - cycle.t > 12 * H && `O ciclo diário está atrasado. O último foi ${relative(cycle.t, now)}.`, // the longest gap between cycles is 11 h
    outcome?.result === 'falhou' && `A atualização pedida em ${when(outcome.t)} não chegou ao site. Veja o erro no Cloudflare Pages.`,
    last?.errors.length > 0 && `A última verificação teve ${plural(last.errors.length, 'erro', 'erros')}: ${e(last.errors.join('; '))}`,
    article > 0 && now - article > 16 * H && `Nenhum artigo novo desde ${when(article)}. ${link('https://claude.ai/code/routines', 'Ver a rotina')}`,
    builds >= MONTH_CAP && 'O robô chegou ao limite de publicações do mês.',
    N?.error && `O último aviso ao IndexNow falhou, em ${when(N.t)}: ${e(N.error)}. Tento de novo em 20 minutos.`,
    check?.diff.length > 0 && `<a href="#conferencia">${plural(check.diff.length, 'jogo está diferente', 'jogos estão diferentes')} na segunda fonte</a>`,
    review.length > 0 && `<a href="#revisar">${plural(review.length, 'dado precisa', 'dados precisam')} da sua revisão</a>`,
  ].filter(Boolean);
  const kpi = (label, value, note, bad) => `<div${bad ? ' class="bad"' : ''}><span>${label}</span><b>${value}</b><small>${note}</small></div>`;
  const fold = (title, body) => `<details class="box fold"><summary>${title}</summary>${body}</details>`;
  const sourceState = (u) => {
    const f = u.split('/').pop();
    if (!cycle) return '<span class="tag">Ainda não conferida</span>';
    if (cycle.errors.some((x) => x.startsWith(`${f}:`))) return '<span class="tag red">Não abriu</span>';
    return cycle.changed.includes(f) ? '<span class="tag upd">Trouxe novidades</span>' : '<span class="tag new">Sem novidades</span>';
  };
  const result = (r) => `${r.result ? `<span class="tag ${{ ok: 'new', falhou: 'red' }[r.result] ?? 'upd'}">${e(r.result === 'ok' ? 'publicado' : r.result)}</span> ` : ''}${e(r.action)}`;

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>USNFLGuide Control Center</title><style>${CSS}</style></head>
<body><header><div class="in"><div><h1>USNFLGuide Control Center</h1><p>Horários de Brasília</p></div><nav>${button('schedule', 'Atualizar agora', { force: true, off })}${link(site, 'Abrir o site')}</nav></div></header><main>
${msg ? `<p class="info" role="status">${e(msg)}</p>` : ''}${off ? `<p class="info">Uma atualização está em andamento desde ${when(S.pending)}.</p>` : ''}
<div class="state${alerts.length ? ' bad' : ''}" role="status">${alerts.length ? `Precisa de atenção<ul>${alerts.map((a) => `<li>${a}</li>`).join('')}</ul>` : 'Tudo em dia. Nada precisa da sua revisão.'}</div>
<div class="box kpis">${kpi('Última verificação', last ? relative(last.t, now) : 'Nunca', last ? `${when(last.t)}, ${e(last.action.toLowerCase())}` : 'Ainda não rodou')}${kpi('Próxima verificação', relative(next, now), `${when(next)}; ciclo diário ou fim de jogo`)}${kpi('Mudanças em páginas, 7 dias', events ? n(pages(true) + pages(false)) : '–', events ? `${plural(pages(true), 'nova', 'novas')}, ${plural(pages(false), 'atualização', 'atualizações')}` : 'Sem histórico ainda')}${kpi('Para revisar', status ? review.length : '–', `Site atualizado em ${when(status && Date.parse(status.built))}`, review.length)}</div>
${review.length ? `<h2 id="revisar">Para revisar</h2>${table(['O que o sistema não aceitou sozinho'], review.map((x) => [e(x)]))}` : ''}
${check?.diff.length ? `<h2 id="conferencia">Diferenças entre as fontes</h2><p class="sub">O site usa a nflverse. A ESPN serve só para conferir.</p>${table(['Jogo'], check.diff.map((x) => [e(x)]))}` : ''}
${pagesSection({ events, historyError, site, repo, now })}
<h2>Robô de dados</h2><p class="sub">Alterados mostra o que mudou na última publicação. Qualquer publicação renova todas as categorias.${check ? `<br>${check.ok ? `Placares e horários comparados com uma segunda fonte em ${when(Date.parse(check.t))}: ${plural(check.games, 'jogo', 'jogos')}, ${check.diff.length ? plural(check.diff.length, 'diferença', 'diferenças') : 'nenhuma diferença'}.${check.unset ? ` ${plural(check.unset, 'jogo ainda sem horário definido', 'jogos ainda sem horário definido')} pela liga.` : ''}` : `A segunda fonte não respondeu em ${when(Date.parse(check.t))}. Os placares não foram comparados.`}` : ''}</p>${table(
    ['Categoria', 'Horários', 'Conferidos', 'Alterados', 'Ação'],
    Object.entries(CATS).map(([k, c]) => [`<b>${c.name}</b>`, c.src ? hours(k) : 'Sem fonte gratuita autorizada', n(status?.cats[k]?.[0]), n(status?.cats[k]?.[1]), c.src ? button(k, 'Verificar agora', { off, label: `Verificar agora: ${c.name}` }) : '']),
  )}
<h3 id="fontes">Fontes</h3><p class="sub">Situação no último ciclo diário${cycle ? `, em ${when(cycle.t)}` : ''}.</p>${table(
    ['Fonte', 'Categorias', 'Situação'],
    Object.keys(status?.sources ?? {}).map((u) => [link(u, u.split('/').pop()), Object.values(CATS).filter((c) => c.src?.test(u)).map((c) => c.name).join(', '), sourceState(u)]),
    'As fontes aparecem quando o site responder.',
  )}
${fold(`Mudanças nos dados na última publicação (${changes.length})`, table(['Tipo', 'Mudança'], changes.map(([k, x]) => [`<b>${e(KINDS[k] ?? k)}</b>`, e(x)]), 'Nenhuma na última publicação.'))}
${fold(`Erros das fontes (${errs.length})`, table(['Quando', 'Erro'], errs, 'Nenhum.'))}
${fold(
    `Últimas execuções (${Math.min(runs.length, 25)})`,
    table(['Quando', 'Tipo', 'Fontes', 'Novidades', 'Páginas', 'Resultado'], runs.slice(0, 25).map((r) => [when(r.t), e(RUNS[r.kind] ?? r.kind), n(r.sources), e([...r.changed, ...r.finals].join(', ') || '–'), n(r.pages), result(r)]), 'Ainda não rodou.'),
  )}
<footer>Publicações no mês: ${builds} de ${MONTH_CAP}. Aviso ao IndexNow: ${N?.count && N.via ? `${plural(N.count, 'página', 'páginas')}${N.error ? '' : ` em ${when(N.t)}`} por ${e(N.via)}` : 'nenhum ainda'}. Dados: nflverse (CC BY 4.0). Site independente, sem ligação com a NFL.</footer></main></body></html>`;
}
