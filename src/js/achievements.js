// Achievements, and the round-up of the week.
import { YOU, roundFx } from './season.js';
import { autoPick } from './team.js';
import { seasonName } from './career.js';
import { lastMd } from './world.js';

// --- achievements -------------------------------------------------------------
const evs = (f, s, t) => f.ev.filter((e) => e[0] === t && e[2] === s);
const mine = (G) => G.fx.filter((f) => f.rev);
export const ACH = {
  first: ['Off the mark', 'Win your first match', (x) => x.res === 'W'],
  five: ['Five star', 'Score five or more in a match', (x) => x.gf >= 5],
  wall: [
    'Brick wall',
    'Keep three clean sheets in a row',
    (x) => x.l.length >= 3 && x.l.slice(-3).every((f) => f.sc[f.h === YOU ? 1 : 0] === 0),
  ],
  run5: ['On a roll', 'Win five in a row', (x) => x.last(5) === 'WWWWW'],
  unb10: ['Hard to beat', 'Go ten matches unbeaten', (x) => x.l.length >= 10 && !x.last(10).includes('L')],
  giant: ['Giant killers', 'Beat a team in the top two', (x) => x.res === 'W' && x.op.pos <= 2 && x.r >= 5],
  back: [
    'Never beaten',
    'Win after being two goals down',
    (x) =>
      x.res === 'W' &&
      x.f.ev.reduce(
        (a, e) => {
          if (e[0] === 'goal') {
            a[0] += e[2] === x.s ? 1 : -1;
            a[1] = Math.min(a[1], a[0]);
          }
          return a;
        },
        [0, 0],
      )[1] <= -2,
  ],
  late: [
    'At the death',
    'Score a winner in the 90th minute or later',
    (x) => {
      const g = x.f.ev.filter((e) => e[0] === 'goal').at(-1);
      return x.res === 'W' && x.gf - x.ga === 1 && g && g[2] === x.s && g[1] >= 90;
    },
  ],
  hat: [
    'Match ball',
    'One of your players scores a hat-trick',
    (x) => {
      const n = {};
      evs(x.f, x.s, 'goal').forEach((e) => {
        if (e[5] !== 'og') n[e[3]] = (n[e[3]] || 0) + 1;
      });
      return Object.values(n).some((v) => v >= 3);
    },
  ],
  long: [
    'From another postcode',
    'Score from 25 yards or more',
    (x) => x.f.sh?.some((h) => h.s === x.s && h.o === 'goal' && h.k !== 'pen' && dist(h) >= 25),
  ],
  ten: ['Backs to the wall', 'Win with ten men', (x) => x.res === 'W' && x.f.st.rc[x.s] > 0],
  sub: [
    'Super sub',
    'A substitute scores twice',
    (x) =>
      x.f.lu[x.s].some((l) => l[4] && evs(x.f, x.s, 'goal').filter((e) => e[3] === l[0] && e[5] !== 'og').length >= 2),
  ],
  pen: [
    'Safe hands',
    'Your goalkeeper saves a penalty',
    (x) => x.f.sh?.some((h) => h.s !== x.s && h.k === 'pen' && h.o === 'save'),
  ],
  kid: [
    'One for the future',
    'A teenager scores for you',
    (x) => evs(x.f, x.s, 'goal').some((e) => e[5] !== 'og' && x.G.players[e[3]].age <= 19),
  ],
  tenr: ['Perfect ten', 'A player gets a 10.0 rating', (x) => x.f.lu[x.s].some((l) => l[3] >= 10)],
  top: ['Top of the pile', 'Go top of the table after matchday 5', (x) => x.me.pos === 1 && x.r >= 5],
  love: ['Hero', 'Get fan support to 90', (x) => x.G.car.fans >= 90],
  goals: ['Entertainers', 'Win a match with seven or more goals', (x) => x.res === 'W' && x.gf + x.ga >= 7],
  rob: [
    'Smash and grab',
    'Win with less than half their expected goals',
    (x) => x.res === 'W' && x.f.st.xg[x.s] < x.f.st.xg[1 - x.s] / 2,
  ],
  // cup matches and touchline moments, checked by cupAch
  facup: ['Cup kings', 'Win the FA Cup'],
  lcup: ['First silverware', 'Win the League Cup'],
  eurocup: ['Kings of Europe', 'Win a European trophy'],
  dbl: ['Double', 'Win two cups in one season'],
  spot12: ['Nerves of steel', 'Win a penalty shootout'],
  upset: ['Banana skin avoided', 'Beat a club from outside the league in a cup'],
  bend: ['Right where you said', 'Score a free kick you aimed yourself'],
  drawn: ['Straight off the drawing board', 'Score from a set piece you designed'],
  builder: ['Bricks and mortar', 'Finish your first building project'],
  // checked at the end of a season
  obj: ['Job done', 'Meet the board’s target'],
  euro: ['Passport ready', 'Qualify for Europe'],
  champ: ['Champions', 'Win the Premier League'],
  inv: ['Invincible', 'Go a whole league season unbeaten'],
  hund: ['Centurions', 'Reach 100 points'],
  escape: ['Great escape', 'Survive after being bottom in the second half of the season'],
  dyn: ['Dynasty', 'Win the Premier League twice'],
  promo: ['Going up', 'Win promotion'],
  wemb: ['Hard way up', 'Win promotion through the play-offs'],
  efl: ['Trophy at the bottom of the bus', 'Win the Championship or League One'],
  climb: ['The long climb', 'Take one club from League One to the Premier League'],
  vet: ['Part of the furniture', 'Complete five seasons'],
};
export const dist = (h) => Math.hypot((h.x - 50) * 0.68, h.y) * 1.0936;
export function give(G, k, out) {
  if (!G.car.ach[k]) {
    G.car.ach[k] = `${seasonName(G)}, matchday ${Math.min(lastMd(G), G.round - 1)}`;
    out.push(k);
  }
}
export function checkAch(G, f, s, T, me, op) {
  const out = [];
  const l = mine(G);
  const x = {
    G,
    f,
    s,
    T,
    me,
    op,
    l,
    r: f.r,
    res: f.rev.res,
    gf: f.sc[s],
    ga: f.sc[1 - s],
    last: (n) =>
      l
        .slice(-n)
        .map((q) => q.rev.res)
        .join(''),
  };
  for (const k in ACH) {
    if (ACH[k][2] && !G.car.ach[k]) {
      try {
        if (ACH[k][2](x)) give(G, k, out);
      } catch {
        /* not possible with older match records */
      }
    }
  }
  return out;
}
/** After any match of yours: the ones that the league check cannot see. */
export function moreAch(G, f) {
  const out = [];
  const s = f.h === YOU ? 0 : 1;
  const won = (k) => (G.car.cupsWon || []).filter((x) => k.includes(x.k));
  const mineSh = (f.sh || []).filter((h) => h.s === s && h.o === 'goal');
  if (won(['fa']).length) give(G, 'facup', out);
  if (won(['lc']).length) give(G, 'lcup', out);
  if (won(['ucl', 'uel', 'uecl']).length) give(G, 'eurocup', out);
  if ((G.car.cupsWon || []).filter((x) => x.s === G.car.season).length > 1) give(G, 'dbl', out);
  if (f.pk && f.pk[s] > f.pk[1 - s]) give(G, 'spot12', out);
  if (f.cup && f.rev?.res === 'W' && G.clubs[s ? f.h : f.a]?.guest) give(G, 'upset', out);
  if (mineSh.some((h) => h.aim)) give(G, 'bend', out);
  if (mineSh.some((h) => h.rt) && (G.clubs[YOU].sp?.cor || G.clubs[YOU].sp?.fk)) give(G, 'drawn', out);
  if (Object.values(G.car.club?.lv || {}).some(Boolean)) give(G, 'builder', out);
  return out;
}
// --- team of the week and other round-ups ---------------------------------------
export function roundUp(G, r) {
  const fx = roundFx(G, r).filter((f) => f.lu);
  if (!fx.length) return null;
  const pool = [];
  const club = {};
  for (const f of fx) {
    f.lu.forEach((l, i) =>
      l.forEach(([id, sl, min, rt]) => {
        const p = G.players[id];
        if (p && min >= 30) {
          pool.push({ ...p, pos: [sl, ...p.pos.filter((q) => q !== sl)], ovr: rt, rt });
          club[id] = i ? f.a : f.h;
        }
      }),
    );
  }
  const xi = autoPick(pool, '4-3-3', (p) => Math.pow(p.rt, 3));
  const goals = fx
    .flatMap((f) => f.ev.filter((e) => e[0] === 'goal' && e[6] && e[5] !== 'pen').map((e) => ({ l: e[6], f })))
    .sort((a, b) => a.l.g - b.l.g);
  return { xi, club, best: goals[0] || null, star: pool.sort((a, b) => b.rt - a.rt)[0] };
}
