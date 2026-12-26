# Daily article format

One file: `src/content/news/<slug>.md`. Front matter has one `key: value` per line; every value is a string in double quotes or a JSON list.

| Key | Rule |
| --- | --- |
| `slug` | Short address, lowercase words with hyphens. Equal to the file name. Never change it later |
| `title` | SEO title, 60 characters at most, unique on the site |
| `h1` | Headline with the main keyword. Honest, no clickbait |
| `description` | Meta description, 140 to 160 characters, with the main keyword |
| `blurb` | One or two sentences shown under the headline and in lists, 200 characters at most |
| `published` | Today in New York, `YYYY-MM-DD`. One article per day |
| `updated` | Optional, only after a real correction |
| `keyword` | Main keyword. In the h1, the description and the first paragraph |
| `secondary` | At least 3 related keywords |
| `intent` | `informational`, `commercial`, `transactional` or `navigational` |
| `teams` | Team codes from `src/data/teams.json`, the most important first (its card is the social image). `[]` when none |
| `sources` | `[["Name", "https://..."]]`, pages really used, without `#`. At least 2 from different sites: normally the nflverse data plus an official page (nfl.com, operations.nfl.com, a team site) that you opened and that confirms the key facts. Never list a page you did not open |

Text in Markdown: 600 words or more, at least 3 `##` headings, `###` for details, tables and lists when they help, at least 3 internal links with a slash at both ends, no `#` in links, no HTML, no H1.

No images: News articles and the News list have text only. There is no `photo` key and the checker refuses one.

See `src/content/news/afc-north-playoff-race-2026.md` for a complete example.
