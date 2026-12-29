// What people are searching for right now about the subjects of this site, from free public sources, without keys:
// Google Trends (rising today), Wikipedia (most read yesterday) and the suggestions of Google, Bing, DuckDuckGo and YouTube.
// A suggestion equal to the words we typed is left out: the search engines repeat them and it proves nothing.
// It only prints a list. It writes no file, chooses nothing and never fails the run. The subjects are in em-alta.json.
// Usage: node scripts/em-alta.mjs            The same file is in every site: change the .json, not this one.
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

export const plain = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const TEXT = {
  pt: { now: "EM ALTA HOJE no Google, dentro dos assuntos do site", wiki: "MAIS LIDOS ONTEM na Wikipédia, dentro dos assuntos do site", common: "MAIS SUGERIDAS AGORA pelos buscadores (a ordem não é número de buscas)", none: "nada dentro dos assuntos do site", fail: "Não responderam", off: "Nenhuma ferramenta respondeu. Siga sem esta lista, com as regras de sempre." },
  en: { now: "RISING TODAY on Google, within the subjects of the site", wiki: "MOST READ YESTERDAY on Wikipedia, within the subjects of the site", common: "MOST SUGGESTED NOW by the search engines (the order is not a number of searches)", none: "nothing within the subjects of the site", fail: "Did not answer", off: "No tool answered. Go on without this list, with the usual rules." },
};
const MONTHS = { pt: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"], en: ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"] };

/** Regular expressions are compared without accents, in lower case. */
export const filters = (c) => ({ about: new RegExp(`\\b(${c.about})\\b`), out: new RegExp(`\\b(${c.out})\\b`) });
export function rank(hits, c, year) {
  const { about, out } = filters(c), found = new Map();
  for (const { q, tool, pos } of hits) {
    const k = plain(q);
    if (k.split(" ").length < 3 || out.test(k) || !about.test(k) || (k.match(/\b20\d\d\b/g) ?? []).some((y) => +y < year)) continue;
    const x = found.get(k) ?? { q, tools: {} };
    x.tools[tool] = Math.min(x.tools[tool] ?? 99, pos + 1);
    found.set(k, x);
  }
  // YouTube alone is not enough: people look for videos there, not for answers.
  return [...found.values()].filter((x) => Object.keys(x.tools).some((t) => t !== "YouTube"))
    .map((x) => ({ ...x, score: Object.values(x.tools).reduce((n, p) => n + Math.max(1, 11 - p), 0) * Object.keys(x.tools).length })).sort((a, b) => b.score - a.score);
}
export function rising(xml, geo, c) {
  const { about, out } = filters(c), un = (s) => s.replace(/&apos;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  return xml.split("<item>").slice(1).flatMap((i) => {
    const q = un(i.match(/<title>(.*?)<\/title>/)?.[1] ?? ""), news = [...i.matchAll(/<ht:news_item_title>(.*?)<\/ht:news_item_title>/g)].map((m) => un(m[1]));
    const all = plain([q, ...news].join(" "));
    return (about.test(plain(q)) || news.filter((n) => about.test(plain(n))).length > 1) && !out.test(all) ? [{ q, geo, traffic: i.match(/approx_traffic>(.*?)</)?.[1] ?? "?", news: news[0] ?? "" }] : [];
  });
}

async function main() {
  const c = JSON.parse(await readFile(new URL("./em-alta.json", import.meta.url), "utf8")), t = TEXT[c.lang], now = new Date(), year = now.getUTCFullYear();
  const cc = c.geo[0].toLowerCase(), hl = c.lang === "pt" ? "pt-BR" : "en", mkt = c.lang === "pt" ? "pt-BR" : `en-${c.geo[0]}`, fails = new Map(); let ok = 0;
  const get = async (tool, url, json = true) => { try { const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; site-build)" }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status); const v = json ? await r.json() : await r.text(); ok++; return v; } catch (e) { fails.set(tool, (fails.get(tool) ?? 0) + 1); return null; } };
  const TOOLS = { Google: (q) => `https://suggestqueries.google.com/complete/search?client=firefox&ie=utf-8&oe=utf-8&hl=${hl}&gl=${cc}&q=${q}`, Bing: (q) => `https://api.bing.com/osjson.aspx?mkt=${mkt}&query=${q}`, DuckDuckGo: (q) => `https://duckduckgo.com/ac/?type=list&kl=${c.lang === "pt" ? "br-pt" : `${cc}-en`}&q=${q}`, YouTube: (q) => `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&ie=utf-8&oe=utf-8&hl=${hl}&gl=${cc}&q=${q}` };
  const seeds = c.seeds.map((s) => s.replace("{year}", now.getUTCMonth() === 11 ? year + 1 : year).replace("{month}", MONTHS[c.lang][now.getUTCMonth()]));
  const jobs = seeds.flatMap((s) => Object.entries(TOOLS).map(([tool, url]) => async () => ((await get(tool, url(encodeURIComponent(s))))?.[1] ?? []).slice(0, 10).map((q, pos) => ({ q, tool, pos })).filter((x) => plain(x.q) !== plain(s))));
  const hits = []; const work = async () => { while (jobs.length) hits.push(...await jobs.shift()()); };
  const day = new Date(now - 864e5).toISOString().slice(0, 10).replaceAll("-", "/");
  const [trends, wiki] = await Promise.all([
    Promise.all(c.geo.map(async (g) => rising(await get("Google Trends", `https://trends.google.com/trending/rss?geo=${g}`, false) ?? "", g, c))),
    get("Wikipedia", `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${c.lang}.wikipedia/all-access/${day}`),
    ...Array.from({ length: 10 }, work),
  ]);
  if (!ok) {
    // Behind a proxy Node needs this variable, and only reads it when it starts.
    if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) return void spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { stdio: "inherit", env: { ...process.env, NODE_USE_ENV_PROXY: "1" } });
    return console.log(t.off);
  }
  const { about, out } = filters(c), read = (wiki?.items?.[0]?.articles ?? []).map((a) => a.article.replaceAll("_", " ")).filter((a) => !a.includes(":") && about.test(plain(a)) && !out.test(plain(a))).slice(0, 8);
  const show = (title, l) => console.log(`\n${title}\n${l.join("\n") || `  ${t.none}`}`);
  console.log(now.toISOString());
  show(t.now, trends.flat().map((x) => `- ${x.q}  (${x.traffic}, ${x.geo})${x.news ? `  ${x.news}` : ""}`));
  show(t.wiki, read.map((a) => `- ${a}`));
  show(t.common, rank(hits, c, year).slice(0, 30).map((x) => `- ${x.q}  (${Object.entries(x.tools).map(([n, p]) => `${n} ${p}`).join(", ")})`));
  if (fails.size) console.log(`\n${t.fail}: ${[...fails].map(([n, k]) => `${n} (${k})`).join(", ")}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main().catch((e) => console.log(`${e.message}. Siga sem esta lista. / Go on without this list.`));
