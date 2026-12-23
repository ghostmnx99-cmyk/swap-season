# Swap Season 26/27

Take over a Premier League club, or build your own and send it in. Plan each match, make the touchline decisions, then build a career over many seasons. In your matches the plan counts for more than the ratings. Plain HTML, CSS and JavaScript. No server, accounts or API keys.

- **Play online:** the website is the `docs/` folder, served by GitHub Pages.
- **Play offline:** double-click `dist/index.html`, or install the website to your Home Screen.

## Publishing an update

1. Change files in `src/` (code, styles) or `src/data/league.json` (clubs, players, fixtures).
2. Run `npm install` once, then `npm run build`. This rebuilds `docs/` and `dist/`.
3. Run `npm test`, or `tests/all.sh` for every check.
4. Commit and push to `main`. The website updates within a few minutes, and players see "A new version is ready".

## Keeping saves safe

Read the rules at the top of `src/js/store.js`. In short: never rename the storage names. If the shape of a saved game changes, raise `SAVE_VERSION`, add a step to `MIGRATIONS`, and run `node tests/fixture.mjs`. Never delete files in `tests/fixtures/`: the tests open each one to prove old saves still work. The website address is also part of where browsers keep saves, so renaming the repository leaves saves behind (export them first).

## Layout

`src/js`: `rng` seeded random numbers · `team` formations and strength · `match` match engine · `control` what each plan, instruction and habit is worth · `moments` touchline decisions · `season` season, table, transfers · `review` scouting and match reviews · `whatif` + `worker` 1,000-season runs · `store` saves · `career` board, morale, training, inbox, achievements, new seasons · `viz` shot maps and charts · `highlight` close-up clips of chances and goals · `looks` how each player is drawn · `demo` home screen goals · `sound` optional sounds · `dugout` scouts' advice, decisions, influence and skills · `setup`, `editor`, `matchview`, `seasonview`, `careerview`, `app` screens. `tools/`: data builder and icons. `tests/`: unit, season tuning, `control.mjs` (how much management matters), `physics.mjs` (goals never touch the goalkeeper, saves always do), browser, offline/update and WebKit checks.

## Data

`src/data/league.json` holds the date, sources and notes. Clubs, squads, fixtures and results come from public data checked on 22 December 2026. All ratings, potential, exact positions and values are estimates made for this game. Shot locations, later seasons and academy players are invented by the game. Unofficial fan project, not connected with the Premier League or any club. Player portraits are drawings: `src/data/looks.json` gives each player a simple skin, hair and beard code, set by eye from the official photos (none are stored here). No club badges are included. Players can add their own pictures, which stay on their device. Fonts: Libre Franklin and Archivo Narrow, SIL Open Font License.
