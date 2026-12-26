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
| `photo` | A key of `src/data/photos.json`. These are the only licensed photos; ALT text and credit come from there. Choose the stadium that fits the story |
| `sources` | `[["Name", "https://..."]]`, pages really used, without `#` |

Text in Markdown: 600 words or more, at least 3 `##` headings, `###` for details, tables and lists when they help, at least 3 internal links with a slash at both ends, no `#` in links, no HTML, no images, no H1.

See `src/content/news/afc-north-playoff-race-2026.md` for a complete example.
