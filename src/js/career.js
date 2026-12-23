// The manager's career: the board, the fans, morale, training and what changes after every matchday.
import { rng, hash } from './rng.js';
import { YOU, squadOf, table, unavailable } from './season.js';
import { GROUP, teamRating } from './team.js';
import { inbox } from './events.js';
import { arcRound } from './arcs.js';
import { checkAch, moreAch } from './achievements.js';
import { houseRound, level } from './clubhouse.js';
import { rivalAfter } from './rivals.js';
import { roomRound } from './room.js';
import { divOf } from './world.js';

export const WIN1 = ['2027-01-01', '2027-02-01', '2026-09-01'];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const pick = (r, l) => l[r.int(l.length)];
/** Estimated ceiling for a player. Young players have room to grow. */
export function potential(p) {
  const r = rng(hash('pot', p.id));
  const a = p.age;
  const s = a <= 18 ? 6 + r() * 11 : a <= 21 ? 4 + r() * 8 : a <= 24 ? 2 + r() * 5 : a <= 27 ? r() * 3 : 0;
  return Math.round(clamp(p.ovr + s, p.ovr, Math.max(93, p.ovr)));
}
/** Same value formula as the data file (an estimate in millions). */
export function worth(p) {
  const a = p.age;
  const k = a <= 21 ? 1.25 : a <= 24 ? 1.18 : a <= 27 ? 1 : a <= 29 ? 0.78 : a <= 31 ? 0.5 : a <= 33 ? 0.3 : 0.15;
  let v = 1.6 * Math.exp((p.ovr - 62) * 0.158) * k * (p.pos[0] === 'GK' ? 0.75 : GROUP[p.pos[0]] === 'ATT' ? 1.12 : 1);
  v = clamp(v, 0.3, 200);
  return v < 10 ? +v.toFixed(1) : v < 50 ? Math.round(v) : Math.round(v / 5) * 5;
}
export function uplift(p, n) {
  p.ovr = clamp(p.ovr + n, 45, 95);
  const g = GROUP[p.pos[0]];
  for (const k of g === 'GK'
    ? ['gk']
    : g === 'DEF'
      ? ['def', 'mid']
      : g === 'MID'
        ? ['mid', 'def', 'att']
        : ['att', 'mid']) {
    p[k] = clamp(p[k] + n, 5, 97);
  }
  p.val = worth(p);
}
export const TRAIN = {
  bal: ['Balanced', 'Steady development for everyone.'],
  rec: ['Recovery', 'Extra fitness before the next match, but slower development.'],
  att: ['Attacking', 'Attackers develop faster, others slower.'],
  def: ['Defending', 'Defenders and goalkeepers develop faster, others slower.'],
  tac: ['Match preparation', 'A small lift in your next match, but slower development.'],
  you: ['Young players', 'Players of 21 and under develop much faster, others slower.'],
};
export const GOALS = {
  2: 'Challenge for the title: finish in the top two',
  4: 'Qualify for the Champions League: finish in the top four',
  7: 'Qualify for Europe: finish seventh or better',
  12: 'Finish twelfth or better',
  17: 'Stay up: finish seventeenth or better',
};
/** Targets in the divisions where the aim is to go up. */
const EFL_GOALS = {
  2: () => 'Win promotion: finish in the top two',
  6: () => 'Reach the play-offs: finish sixth or better',
  8: () => 'Reach the play-offs: finish eighth or better',
  12: () => 'Finish in the top half',
  20: () => 'Stay up: finish twentieth or better',
  21: () => 'Stay up: finish twenty-first or better',
};
export const goalText = (G) => (G.div ? EFL_GOALS[G.car.goal]() : GOALS[G.car.goal]);
/** A sum of money that means about as much in any division, in millions. */
export const purse = (G, v) => {
  const x = v * divOf(G).cash;
  return x < 3 ? +x.toFixed(1) : Math.round(x);
};
export const seasonName = (G, n = 0) => {
  const y = 2026 + (G.car?.year || 0) + n;
  return `${y}/${String(y + 1).slice(2)}`;
};
const expRank = (G) => {
  const f = (id) => teamRating(squadOf(G, id), G.clubs[id].formation) + (G.clubs[id].adj || 0) * 0.5;
  const m = f(YOU);
  return G.order.filter((id) => id !== YOU && f(id) > m).length + 1;
};
export function setGoal(G) {
  let e = expRank(G);
  if (G.start === 'today' && G.round === G.from) {
    e = Math.round((e + (G.inherit ? table(G).find((t) => t.id === YOU).pos : G.order.length)) / 2);
  }
  G.car.exp = e;
  const d = divOf(G);
  G.car.goal = d.up
    ? e <= 3
      ? 2
      : e <= d.po
        ? d.po
        : e <= 14
          ? 12
          : d.size - d.drop
    : e <= 2
      ? 2
      : e <= 5
        ? 4
        : e <= 8
          ? 7
          : e <= 13
            ? 12
            : 17;
}
export function startCareer(G) {
  G.car = {
    season: 1,
    year: 0,
    win: WIN1,
    board: 60,
    fans: 60,
    train: 'bal',
    inbox: [],
    ach: {},
    hist: [],
    prom: [],
    plans: [],
    last: [],
  };
  setGoal(G);
  mail(G, 'board', {
    subj: 'Welcome from the board',
    from: 'The board',
    text: `Welcome to ${G.clubs[YOU].name}. Our aim this season: ${goalText(G).replace(/^./, (x) => x.toLowerCase())}. ${G.bank !== null ? `There is £${G.bank}m for signings when the window opens.` : ''}`,
  });
}
export const mail = (G, type, o) => {
  G.car.inbox.unshift({ id: (G.car.nid = (G.car.nid || 0) + 1), type, r: G.round, s: G.car.season, ...o });
  G.car.inbox.length = Math.min(G.car.inbox.length, 40);
  return G.car.inbox[0];
};
export const unread = (G) => G.car.inbox.filter((m) => m.opts && m.res === undefined).length;
/** Captain on the pitch, home crowd and match preparation. Small, but real. */
export function captainLift(G, xi, f) {
  const c = G.car;
  if (!c) return 0;
  return (
    (xi.some((p) => p.id === G.clubs[YOU].cap) ? 0.2 : 0) +
    (f.h === YOU ? (c.fans - 60) * 0.01 : 0) +
    (c.train === 'tac' ? 0.5 : 0)
  );
}
export const mor = (p, d) => {
  p.mor = clamp(Math.round((p.mor ?? 65) + d), 5, 100);
};
export const team = (G, d) => squadOf(G, YOU).forEach((p) => mor(p, d));
export const board = (G, d) => {
  G.car.board = clamp(Math.round((G.car.board + d) * 10) / 10, 0, 100);
};
export const fans = (G, d) => {
  G.car.fans = clamp(Math.round((G.car.fans + d) * 10) / 10, 0, 100);
};
export const myFx = (G, r) => G.fx.find((f) => f.r === r && (f.h === YOU || f.a === YOU));
export const cash = (G, v) => {
  if (G.bank !== null) G.bank = +(G.bank + v).toFixed(1);
};
export const lastRes = (G, n) =>
  G.fx
    .filter((f) => f.rev && f.r < G.round)
    .slice(-n)
    .map((f) => f.rev.res)
    .join('');
// --- what happens after every matchday --------------------------------------
export function afterRound(G, r) {
  const c = G.car;
  if (!c) return;
  const f = myFx(G, r);
  if (!f?.rev) return;
  const s = f.h === YOU ? 0 : 1;
  const res = f.rev.res;
  const lu = new Map(f.lu[s].map((x) => [x[0], x]));
  const T = table(G);
  const me = T.find((t) => t.id === YOU);
  const op = T.find((t) => t.id === (s ? f.h : f.a));
  const big = f.sc[s] - f.sc[1 - s];
  board(
    G,
    (res === 'W'
      ? 2.6 + (op.pos <= 5 ? 1.5 : 0)
      : res === 'D'
        ? op.pos <= 6
          ? 0.5
          : -0.6
        : op.pos <= 5
          ? -1.3
          : -2.6) + clamp((c.goal - me.pos) * 0.12, -1, 0.8),
  );
  fans(
    G,
    (res === 'W' ? 2.4 : res === 'D' ? -0.3 : -2.4) +
      clamp(big * 0.4, -1.5, 1.5) +
      (c.fans > 75 ? -0.8 : c.fans < 40 ? 0.8 : 0),
  );
  const xiMin = (() => {
    const l = f.lu[s].filter((x) => !x[4]).map((x) => G.players[x[0]].ovr);
    return l.reduce((a, b) => a + b, 0) / l.length;
  })();
  for (const p of squadOf(G, YOU)) {
    const l = lu.get(p.id);
    const out = unavailable(p, r);
    let d = res === 'W' ? 2.5 : res === 'D' ? 0 : -2.5;
    if (l) d += l[2] >= 45 ? 1.2 : 0.3;
    else if (!out && p.ovr >= xiMin - 2.5) d -= 2.6;
    else if (!out && p.age > 21) d -= 0.5;
    if (l && l[3] >= 7.8) d += 1.5;
    d += (65 - p.mor) * 0.06;
    mor(p, d);
    const room = p.pot - p.ovr;
    const g = GROUP[p.pos[0]];
    const tr = c.train;
    const k =
      tr === 'rec' || tr === 'tac'
        ? 0.55
        : tr === 'att'
          ? g === 'ATT'
            ? 1.6
            : 0.75
          : tr === 'def'
            ? g === 'DEF' || g === 'GK'
              ? 1.6
              : 0.75
            : tr === 'you'
              ? p.age <= 21
                ? 1.8
                : 0.6
              : 1;
    let dv =
      room > 0
        ? room *
          0.0065 *
          (p.age <= 21 ? 1.3 : p.age <= 24 ? 1 : 0.7) *
          (0.45 + (l ? (l[2] / 90) * 0.9 : 0)) *
          (l ? 1 + (l[3] - 6.8) * 0.22 : 1) *
          k *
          (G.mg?.perks.includes('mentor') ? 1.3 : 1) *
          (1 + 0.08 * level(G, 'trn'))
        : 0;
    if (p.age >= 32) dv -= 0.012 * (p.age - 31);
    p.dev = +((p.dev || 0) + dv).toFixed(3);
    if (p.dev >= 1) {
      p.dev -= 1;
      uplift(p, 1);
      G.news.push({ r, t: `${p.n} has improved to ${p.ovr}.`, k: 'good' });
    } else if (p.dev <= -1) {
      p.dev += 1;
      uplift(p, -1);
      G.news.push({ r, t: `${p.n} is slowing down. He is now rated ${p.ovr}.`, k: 'bad' });
    }
    if (tr === 'rec') p.fit = Math.min(100, p.fit + 7);
    p.fit = Math.min(100, p.fit + level(G, 'med'));
  }
  for (const q of c.prom.slice()) {
    const p = G.players[q.p];
    if (!p || p.c !== YOU) c.prom.splice(c.prom.indexOf(q), 1);
    else if (p.s.min >= q.min + 60) {
      mor(p, 8);
      G.news.push({ r, t: `You kept your promise to ${p.n}.`, k: 'good' });
      c.prom.splice(c.prom.indexOf(q), 1);
    } else if (G.round > q.by) {
      mor(p, -20);
      team(G, -2);
      G.news.push({ r, t: `You broke your promise to ${p.n}. The players noticed.`, k: 'bad' });
      c.prom.splice(c.prom.indexOf(q), 1);
    }
  }
  if (c.board < 32 && !c.warned) {
    c.warned = true;
    mail(G, 'board', {
      from: 'The board',
      subj: 'A warning',
      text: 'Results are not good enough. If things have not improved by the end of the season, we will look for a new manager.',
    });
  } else if (c.board > 45) c.warned = false;
  if (!G.temp) {
    houseRound(G, f);
    rivalAfter(G, f);
    roomRound(G, f);
  }
  c.fresh = [...(c.fresh || []), ...checkAch(G, f, s, T, me, op), ...(G.temp ? [] : moreAch(G, f))];
  inbox(G);
  arcRound(G);
}
