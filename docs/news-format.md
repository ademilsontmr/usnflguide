# Article format

Two kinds of article use it: the news of the day and the recap written after each game.

One file: `src/content/news/<slug>.md`. Front matter has one `key: value` per line; every value is a string in double quotes or a JSON list.

| Key | Rule |
| --- | --- |
| `slug` | Short address, lowercase words with hyphens. Equal to the file name. Never change it later |
| `title` | SEO title, 60 characters at most, unique on the site |
| `h1` | Headline with the main keyword. Honest, no clickbait |
| `description` | Meta description, 140 to 160 characters, with the main keyword |
| `blurb` | One or two sentences shown under the headline and in lists, 200 characters at most |
| `published` | Today in New York, `YYYY-MM-DD`. Seven articles a day; recaps do not count |
| `at` | Never write it. The GitHub Action adds the time when it accepts the article; the site shows it in New York time, as 9:54 AM ET |
| `updated` | Never write it. The GitHub Action adds the date when it accepts a correction |
| `keyword` | Main keyword. In the h1, the description and the first paragraph |
| `secondary` | At least 3 related keywords |
| `intent` | `informational`, `commercial`, `transactional` or `navigational` |
| `teams` | Team codes from `src/data/teams.json`, the most important first (its card is the social image). `[]` when none |
| `sources` | `[["Name", "https://..."]]`, pages really used, without `#`. At least 2 from different sites: normally the nflverse data plus an official page (nfl.com, operations.nfl.com, a team site) that you opened and that confirms the key facts. Never list a page you did not open |
| `cover`, `chart` | Only in the news of the day: the data of its two images, see Images below |
| `game` | Only in recaps: the id printed by `node scripts/game.mjs list`, for example `2026_16_WAS_MIN`. One article per game |

Text in Markdown: more than 600 words without counting tables, at least 3 `##` headings, `###` for details, at least one table and one list with useful facts (in recaps, when they help), at least 3 internal links with a slash at both ends, no `#` in links, no HTML, no H1.

## Recaps (articles with `game`)

- `teams` holds the two teams, winner first. The title, the h1 and the first paragraph show the final score as `17-10`, higher number first.
- Facts come from `node scripts/game.mjs facts <id>`: score by quarter, scoring plays, player statistics and every play, read from the official NFL.com page. The script stops if NFL.com and nflverse show different scores.
- Everybody who scored a touchdown (and who threw it) or kicked a field goal is named.
- The checker opens both sources again and refuses a wrong score or a missing scorer. The GitHub Action repeats it.

## Images

Every article has two: a cover (also used in the News list) and a chart in the middle of the text. `scripts/news-art.mjs` draws them with our name in the top left corner. Never add an image to the text, a `photo` key or an image file.

Recaps need nothing: the score, the chart of the points and both alt texts come from the game.

The news of the day gives the data in two front matter keys, each a JSON object on **one line**:

```
cover: {"big": "3 teams, 1 title", "small": "AFC North playoff race with three weeks left", "teams": [["CIN", "9-5"], ["PIT", "8-5-1"], ["CLE", "8-6"]], "alt": "..."}
chart: {"type": "bars", "title": "Odds to win the AFC North", "note": "4,000 simulations", "unit": "%", "under": "Which team has the best chance?", "rows": [["CIN", 61], ["PIT", 27], ["CLE", 12]], "alt": "..."}
```

- `cover.big`: the strongest fact, 24 characters at most. `cover.small`: what it is about, 55 at most.
- `cover.teams`: 1 to 6 rows of team code and a short value from the text. Without it, the names of `teams` are used. For a subject without teams, use `"stadium": "sofi-stadium"` (only photos that are CC0 or public domain in `src/data/photos.json`), or neither.
- `chart.type`: `bars` compares numbers (2 to 8 rows of team code or label, and number); `dates` is a calendar (2 to 6 rows such as `["Jan. 16-18", "Wild Card Weekend", "6 games"]`); `results` shows how many results each team needs (rows such as `["GB", 2, 2, "Two wins, two Seattle losses"]`: own wins, results in other games, words).
- `chart.title`: 40 characters at most. `chart.under`: the exact text of the `##` heading of its section. `note` (60) and `unit` (4) are optional.
- `alt`: 50 to 160 characters in English. Say what the image shows, with its main numbers and the natural name of the subject. No "image of" and no list of keywords. The two are different.
- Every number in the images must also be in the text. The checker compares them.

To see the drawings: `node scripts/news-art.mjs src/content/news/<slug>.md` (add `--force` after a correction). The files go to `public/news-img/`. Do not commit them in a `claude/` branch: the GitHub Action draws them.

See `src/content/news/afc-north-playoff-race-2026.md` for a complete example.
