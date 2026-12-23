// Long careers: checks ratings, points and jobs stay believable. usage: node tests/careers.mjs <from> <count> <seasons>
import { D } from './helpers.mjs';
import { newGame, playRound, table, audit, squadOf } from '../src/js/season.js';
import { nextSeason, seasonAch, verdict, offers } from '../src/js/newseason.js';
import { answer } from '../src/js/events.js';
import { teamRating } from '../src/js/team.js';
const [, , a = 0, n = 4, y = 6] = process.argv;
const R = [];
for (let k = +a; k < +a + +n; k++) {
  let G = newGame({
    data: D,
    take: true,
    removed: D.clubs[(k * 7) % 20].id,
    start: 'md1',
    mode: 'budget',
    seed: k + 11,
    club: {},
  });
  for (let s = 0; s < +y; s++) {
    while (!G.over) {
      playRound(G);
      for (const m of G.car.inbox) if (m.opts && m.res === undefined) answer(G, m.id, (k + s) % m.opts.length);
    }
    const e = audit(G);
    if (e.length) console.log('AUDIT', e.slice(0, 3));
    seasonAch(G);
    const T = table(G);
    const r = G.order.map((id) => teamRating(squadOf(G, id), G.clubs[id].formation)).sort((p, q) => q - p);
    const v = verdict(G);
    const goals = G.fx.reduce((t, f) => t + f.sc[0] + f.sc[1], 0) / 380;
    (R[s] ||= []).push({
      ch: T[0].pts,
      bot: T[19].pts,
      top: r[0],
      med: r[10],
      low: r[19],
      goals,
      boot: Math.max(...G.plist.map((p) => p.s.g)),
      met: +v.met,
      board: G.car.board,
      fans: G.car.fans,
      sack: +v.sacked,
      down: +v.down,
      n: G.plist.length,
      ach: Object.keys(G.car.ach).length,
      best: Math.max(...G.plist.map((p) => p.ovr)),
      bank: G.bank,
      kb: JSON.stringify(G).length / 1024,
    });
    G = nextSeason(G, v.sacked ? offers(G, true)[0] : null);
  }
}
R.forEach((l, s) =>
  console.log(
    `season ${s + 1}`,
    Object.keys(l[0])
      .map((k) => `${k} ${(l.reduce((t, x) => t + x[k], 0) / l.length).toFixed(1)}`)
      .join('  '),
  ),
);
