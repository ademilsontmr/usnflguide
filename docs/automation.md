# Automatic updates

```
Cron (10 min) -> monitor Worker -> did a source change? -> deploy hook -> Pages build -> checks -> site
                      |                                                         |
                  KV: 1 key (last 60 runs)                 reads what the live site already shows
```

The site itself uses no D1, no R2, no AI and no paid API. Claude scheduled tasks write seven news articles a day and one after each game (see below). Visitors only ever receive static files.

## Where data lives

| Data | Place | Kept |
| --- | --- | --- |
| Final scores 1999-2025 | `src/data/history.json` (git) | Forever, never overwritten |
| Finals of later seasons, player status, player URLs | `/data/ledger.json`, published with the site | Replaced on each build |
| Date of the last real change of each page | `/data/pages.json` | Replaced on each build |
| Pages created or updated in the last 8 days, with the reason (shown in the Control Center) | `/data/history.json` | Replaced on each build |
| Counts, changes and items to review | `/data/status.json` | Replaced on each build |
| Run log | KV key `state` | Last 60 runs |

After each new version the monitor sends the changed pages to IndexNow (`announce` in `monitor/src/core.js`), trying api.indexnow.org, Bing and Yandex in turn, and again every 20 minutes if all refuse (Cloudflare's shared addresses often get HTTP 429). The key is public and served at `/<key>.txt`.

Raw source files are never stored. After each season, add its finals to `history.json`.

## Schedule (New York time)

| Time | Categories |
| --- | --- |
| 07:20 | All eight categories: last night's statistics (00:33, 05:03), rosters and injuries (02:04) and the first article |
| 09:20, 11:20, 15:20, 17:20 | All eight: the article of the hour and any source that changed |
| 13:20 | All eight: rosters and injuries (12:04) and an article |
| 20:20 | All eight: Sunday statistics (20:03), the day's schedule changes and the last article |
| Every 10 minutes | Only if a game should have ended, until its score is published, or if there is a new article. After an update, the next one of these waits 30 minutes, so games that end together share it. A new article also waits when a cycle starts in the next 30 minutes, so both use one build |

In brackets, when the source publishes, taken from its runs in December 2026. The monitor follows New York time all year: Brasilia is two hours ahead
from November to March and one hour ahead in the rest of the year. All pages come from one build, so a build always refreshes every category.

## Checks before anything goes live

- 32 teams, sensible roster sizes, no sudden drop in players or games.
- A final score older than three days is never replaced. The difference is listed for manual review.
- A source that worked before and now fails stops the build.
- Every score and kickoff is compared with a second source, ESPN's scoreboard (`scripts/second-source.mjs`). A difference never stops the build or changes
  a score: it is listed in the Control Center, which turns red. If ESPN does not answer, the panel says nothing was compared.
- nflverse fills kickoffs that the league has not set yet with 13:00. When ESPN says the time is not set, the site shows TBD, with no event data for search engines.
- Links, titles, canonicals and structured data are checked on every page.
- A stopped build changes nothing: Pages keeps serving the previous version.
- Pages without real changes keep their old date, so only changed files are uploaded and the sitemap stays honest.

## Sources

nflverse (CC BY 4.0, credited on the site). SportsDataIO and Sportradar need a commercial contract; their trials are
for testing only.

## News of the day (/news/)

```
06:40, 08:40, 10:40, 12:40, 14:40, 16:40 and 19:40 New York time, every day
Claude scheduled task -> claude/ branch with one file -> GitHub Action checks and builds -> main, without a Cloudflare build
the cycle at minute 20 of the next hour, or the monitor some minutes later: it sees latest.json change and publishes
```

- What the task does, step by step: [news-robot.md](news-robot.md). To change what it writes about, edit that file.
- A second task reads the new articles again at 09:50, 15:50 and 20:50 New York time and sends small corrections in a `claude/fix-` branch: [news-review.md](news-review.md). The Action refuses a correction that is large, late, or that changes the address, the date or the game.
- Seven articles a day (`PER_DAY` in `scripts/news.mjs`), by date in New York. Recaps do not count.
- Every run writes: the most relevant NFL news or, when there is none, an analysis of what fans search for.
- Articles are original, written from our own data and official sources. Never reproduce text from other sites.
- Format and editorial rules: [news-format.md](news-format.md). Checker: `node scripts/news.mjs check <file>`.
- Commits start with `[CF-Pages-Skip]`, so the push uses no build. Cloudflare never skips deploy hooks, so the next update includes the article.
- If the Action refuses an article, nothing changes on the site and GitHub e-mails the owner. The Control Center warns after 16 hours without a new article.
- To pause: https://claude.ai/code/routines.

## Recap after each game (/news/)

```
00:45, 13:45, 16:45, 19:45, 20:45 and 23:45 New York time, September to February
Claude scheduled task -> node scripts/game.mjs list -> one article for each finished game without one
-> claude/ branch with up to 4 files -> GitHub Action checks the score in two sources -> main -> monitor publishes in about 10 to 40 minutes
```

- A run without finished games stops at once. A game missed by one run is taken by the next, up to 40 hours after its kickoff.
- `scripts/game.mjs` reads the data inside the official NFL.com game page. If NFL.com changes its page, the script stops and no recap is written; nothing wrong goes live.
- Game cards on the schedule, team and home pages link to the recap.

## Images of the articles

`scripts/news-art.mjs` draws a cover and a chart for each article, in AVIF, 800 and 1200 px wide (10 to 40 KB each). The GitHub Action runs it once, when it accepts the article, and commits the files to `public/news-img/` with their alt texts in `src/data/news-images/`. The Cloudflare build only copies them.

- Recaps use the facts of the game. News of the day uses `cover` and `chart` from the front matter ([news-format.md](news-format.md)).
- An article without images still works: the page shows only text. `node scripts/news-art.mjs --all` draws what is missing; `--force` draws again.

## Share images (og:image)

`scripts/og.mjs` runs after `astro build` and draws `dist/og/<page address>.jpg` for every page, new ones included. Nothing is stored in git. Visitors do not download them: only the apps where a link is shared, and search engines.

- Drawings of fixed pages and guides: `scripts/og-art.mjs`. A page without one gets a football and its own title. News, players, teams, stadiums, seasons and rivalries need nothing.
- Use only facts that rarely change, because apps keep a copy for days.
- `check-dist.mjs` stops the build when a page has no image or shares one with another page.

## Free plan use

| Limit | Allowed | This system |
| --- | --- | --- |
| Cron triggers per account | 5 | 1 |
| Worker requests per day | 100,000 | 144 plus panel visits |
| KV writes per day | 1,000 | About 5 to 15 |
| Pages builds per month | 500 per account | Stops itself at 245. Score and article updates stop earlier, so the seven daily cycles always fit. gridandlap.com shares the account and stops at 220. With 10 for changes by hand, the total is 475, 5% below the limit, as the owner asked |
| Worker CPU per run | 10 ms | Reads headers and a 150 KB tail, never whole files |

## Install

1. Pages project > Settings > Builds: add a deploy hook for branch `main`. Its URL is a secret.
2. Workers & Pages > Create > import this repository. Root directory `monitor`, deploy command `npx wrangler deploy`,
   no build command. The first deploy creates the KV namespace.
3. In the new Worker > Settings > Variables and Secrets, add two secrets: `DEPLOY_HOOK_URL` and
   `ADMIN_PASSWORD` (12 characters or more). Any user name works with that password.
4. Open the Worker address and press "Atualizar agora".

## Rollback

- Site: Pages project > Deployments > previous deployment > Rollback.
- Stop updates: remove the cron trigger of `usnflguide-monitor`, or delete the deploy hook. The site stays online.
- Code: `git revert` the commit and push.
