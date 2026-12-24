# US NFL Guide

Source of [usnflguide.com](https://usnflguide.com/), an independent NFL fan site. Not affiliated with the NFL or its teams.

Static site built with Astro. No database and no tracking.

| Command | What it does |
| --- | --- |
| `npm ci` | Install |
| `npm run data` | Download the latest results and rebuild the data files |
| `npm run build` | Refresh data, build to `dist/`, then check links, titles and canonicals |
| `npm run build:offline` | Same, using the committed data |
| `npm test` | Test the ratings model, tiebreakers and simulator |

Game and player data: [nflverse](https://github.com/nflverse) (CC BY 4.0). Team names and logos are trademarks of their owners.
