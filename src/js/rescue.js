// Rescue missions: a match already in trouble, and you take over. The first part is played by the real engine:
// we look for a match that really reaches the score we want, so the numbers, the chances and the story all fit.
import { rng, hash } from './rng.js';
import { YOU, newGame, buildMatch } from './season.js';

const draw = { t: 'Get at least a draw', ok: (d) => d >= 0 };
const win = { t: 'Win it', ok: (d) => d > 0 };
const two = { t: 'Win by two', ok: (d) => d > 1 };
const score = { t: 'Score a goal', ok: (d, gf, ga, s) => gf > s[0] };

/** me, them: clubs. at: minute you take over. sc: [mine, theirs]. Stars are won in order. */
export const MISSIONS = [
  {
    id: 'late',
    name: 'Last chance',
    me: 'IPS',
    them: 'AVL',
    at: 75,
    sc: [1, 1],
    stars: [draw, win, two],
    text: 'Fifteen minutes left, all square away from home. A point might not be enough.',
  },
  {
    id: 'hold',
    name: 'Hold the line',
    me: 'BHA',
    them: 'LIV',
    at: 65,
    sc: [1, 0],
    stars: [draw, win, { t: 'Win without conceding', ok: (d, gf, ga) => d > 0 && !ga }],
    text: 'You lead at Anfield and there are 25 minutes to survive.',
  },
  {
    id: 'derby',
    name: 'Derby deadlock',
    me: 'EVE',
    them: 'LIV',
    home: 1,
    at: 60,
    sc: [0, 0],
    stars: [draw, win, two],
    text: 'Half an hour left in the Merseyside derby and nobody has found a way through.',
  },
  {
    id: 'half',
    name: 'Two down at the break',
    me: 'LEE',
    them: 'NEW',
    home: 1,
    at: 46,
    sc: [0, 2],
    stars: [score, draw, win],
    text: 'Half-time at home and it has gone badly wrong. You have 45 minutes.',
  },
  {
    id: 'upset',
    name: 'Embarrassed',
    me: 'MCI',
    them: 'HUL',
    home: 1,
    at: 70,
    sc: [0, 1],
    stars: [draw, win, two],
    text: 'Everyone expected a stroll. With twenty minutes left you are behind.',
  },
  {
    id: 'three',
    name: 'Mountain to climb',
    me: 'TOT',
    them: 'CHE',
    home: 1,
    at: 58,
    sc: [1, 3],
    stars: [score, draw, win],
    text: 'Two goals behind in a London derby, and the crowd is getting restless.',
  },
  {
    id: 'ten',
    name: 'Ten men',
    me: 'CRY',
    them: 'ARS',
    home: 1,
    at: 52,
    sc: [0, 0],
    red: 1,
    stars: [draw, score, win],
    text: 'One of yours has been sent off, and Arsenal have most of the second half to break you down.',
  },
  {
    id: 'open',
    name: 'Anybody’s game',
    me: 'COV',
    them: 'FUL',
    at: 60,
    sc: [2, 2],
    stars: [draw, win, two],
    text: 'Four goals already, and neither defence looks safe.',
  },
];

/** A new mission every day, the same for everyone. day: '2026-12-23' */
export function daily(D, day) {
  const r = rng(hash('daily', day));
  const me = D.clubs[r.int(D.clubs.length)];
  const l = D.clubs.filter((c) => c !== me);
  const them = l[r.int(l.length)];
  const [sc, stars] = [
    [
      [0, 1],
      [draw, win, two],
    ],
    [
      [1, 2],
      [draw, win, two],
    ],
    [
      [0, 2],
      [score, draw, win],
    ],
    [
      [1, 1],
      [draw, win, two],
    ],
  ][r.int(4)];
  const at = 50 + r.int(20);
  const say = sc[0] === sc[1] ? 'level' : `${sc[1] - sc[0] > 1 ? 'two goals' : 'a goal'} down`;
  return {
    id: day,
    daily: true,
    name: 'Today’s mission',
    me: me.id,
    them: them.id,
    home: r.int(2),
    at,
    sc,
    stars,
    text: `${me.name} are ${say} after ${at} minutes against ${them.name}.`,
  };
}

/** Build the match for a mission. Returns a throwaway game that is ready to resume at the right minute. */
export function stage(D, m) {
  const G = newGame({
    data: D,
    take: true,
    removed: m.me,
    club: { mgr: 'You' },
    start: 'md1',
    mode: 'budget',
    seed: 1,
  });
  G.temp = true;
  G.mission = m.id;
  G.ch = null;
  G.cups = null;
  const f = G.fx.find((x) => (m.home ? x.h === YOU && x.a === m.them : x.a === YOU && x.h === m.them));
  G.round = f.r;
  const s = m.home ? 0 : 1;
  const base = hash('mission', m.id) % 1e6;
  for (let k = 0; k < 6000; k++) {
    G.seed = base + k;
    const M = buildMatch(G, f);
    while (M.min < m.at && !M.done) {
      M.step();
      if (M.score[s] > m.sc[0] || M.score[1 - s] > m.sc[1] || M.s[1 - s].red || M.s[s].red > (m.red || 0)) break;
    }
    if (M.min < m.at || M.score[s] !== m.sc[0] || M.score[1 - s] !== m.sc[1] || (M.s[s].sent || 0) !== (m.red || 0)) {
      continue;
    }
    if (M.pend || M.min !== m.at) continue;
    G.live = { i: f.i, acts: [], min: m.at, auto: true, askAt: m.at, mg: 5 };
    return { G, f, tries: k + 1 };
  }
  return null;
}

/** Stars won, from the final score. Each star needs the ones before it. */
export function starsFor(m, f) {
  const s = f.h === YOU ? 0 : 1;
  const [gf, ga] = [f.sc[s], f.sc[1 - s]];
  let n = 0;
  for (const x of m.stars) if (x.ok(gf - ga, gf, ga, m.sc)) n++;
  return n;
}
