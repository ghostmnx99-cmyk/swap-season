# Swap Season 26/27

Take over a club in the Premier League, the Championship or League One, or build your own and send it in. Plan each match, make the touchline decisions, play in the cups, the play-offs and Europe, then build a career over many seasons, up and down the divisions. Sign players from eight leagues. In your matches the plan counts for more than the ratings. Plain HTML, CSS and JavaScript. No server, accounts or API keys.

- **Play online:** the website is the `docs/` folder, served by GitHub Pages.
- **Play offline:** double-click `dist/index.html`, or install the website to your Home Screen.

## Publishing an update

1. Change files in `src/` (code, styles) or `src/data/league.json` (the Premier League). `src/data/world.json` (every other league) is made by `tools/build_world.py`.
2. Run `npm install` once, then `npm run build`. This rebuilds `docs/` and `dist/`.
3. Run `npm run lint` and `npm test`, or `tests/all.sh` for every check.
4. Commit and push to `main`. The website updates within a few minutes, and players see "A new version is ready".

## Keeping saves safe

Read the rules at the top of `src/js/store.js`. In short: never rename the storage names. If the shape of a saved game changes, raise `SAVE_VERSION`, add a step to `MIGRATIONS`, and run `node tests/fixture.mjs`. Never delete files in `tests/fixtures/`: the tests open each one to prove old saves still work. The website address is also part of where browsers keep saves, so renaming the repository leaves saves behind (export them first).

## Layout

**The game itself** (`src/js`, no screen code, runs in the tests too)

| File                               | What it does                                                            |
| ---------------------------------- | ----------------------------------------------------------------------- |
| `season`, `newseason`              | the league, table, transfers, and moving on to the next year            |
| `match`, `moments`, `aces`         | the match engine, touchline decisions, and one-off aces                 |
| `incidents`, `traits`              | injuries, long shots and other surprises; what makes players different  |
| `momentum`                         | who is on top, from possession, shots and goals                         |
| `arcs`                             | storylines, the press and the newspaper's back page                     |
| `world`                            | the other divisions, the leagues abroad, promotion and relegation       |
| `cups`, `guests`                   | FA Cup, League Cup, Europe and play-offs, and the clubs you meet there  |
| `setplay`                          | drawn set pieces, and the aim of a free kick                            |
| `rivals`, `room`                   | managers who remember you; friends, leaders and rows in the squad       |
| `clubhouse`                        | the club fund, and what each building does                              |
| `team`, `control`                  | formations and strength; what each plan, instruction and habit is worth |
| `career`, `events`, `achievements` | board, morale, training, inbox messages, achievements                   |
| `chapters`                         | the season in eight short chapters, each with a target and a reward     |
| `autopilot`                        | the assistant's orders, and when a simulation should stop               |
| `rescue`                           | rescue missions and the mission of the day                              |
| `review`, `whatif`, `worker`       | scouting, match reviews, 1,000-season runs                              |
| `store`, `rng`                     | saves and seeded random numbers                                         |

**The screens**

| File                                                                                                  | What it shows                                                                  |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `app`, `home`, `setup`, `ui`                                                                          | start-up and navigation, start page, new game, shared pieces                   |
| `hub`, `league`, `market`, `careerview`, `chapterview`, `arcview`, `whatview`, `endview`              | season pages                                                                   |
| `prematch`, `matchview`, `quickview`, `matchday`, `commentary`, `clips`, `report`, `dugout`, `editor` | match pages                                                                    |
| `cupview`, `setview`, `shootview`, `roomview`, `rivalview`, `clubview`                                | cups, set-piece board and aim, shootouts, dressing room, rivals, club building |
| `simview`, `rescueview`                                                                               | simulating ahead, rescue missions                                              |
| `highlight`, `looks`, `viz`, `badge`, `demo`, `sound`                                                 | goal clips, player drawings, charts, club shapes, sounds                       |
| `autosave`, `badges`, `updates`                                                                       | saving, your own badge pictures, "A new version is ready"                      |

`tools/`: data builder and icons. `tests/`: unit, season tuning, `control.mjs` (how much management matters), `physics.mjs` (goals never touch the goalkeeper, saves always do), browser, offline/update and WebKit checks.

## Data

`src/data/league.json` holds the date, sources and notes. Clubs, squads, fixtures and results come from public data checked on 22 December 2026. All ratings, potential, exact positions and values are estimates made for this game. `src/data/world.json` holds the Championship, League One, League Two, La Liga, Ligue 1, Serie A and the Bundesliga: squads as of mid-September 2026 from a public FC 27 player list, with ratings moved onto this game's scale, and Championship and League One fixtures and results up to 22 December. League One matches that had been postponed are settled by the game. Shot locations, later seasons and academy players are invented by the game. So are cup formats and prize money, the players of non-League and smaller European clubs, the characters of rival managers, and everything about the dressing room. Unofficial fan project, not connected with any league or club. Player portraits are drawings: `src/data/looks.json` gives each player a simple skin, hair and beard code, set by eye from the official photos (none are stored here). `src/data/looks-world.json` does the same for the other leagues: by eye in the EFL, read by computer for the leagues abroad. No club badges are included. Players can add their own pictures, which stay on their device. Fonts: Libre Franklin and Archivo Narrow, SIL Open Font License.
