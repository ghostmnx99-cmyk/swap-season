// The FA Cup, the League Cup and Europe. They live beside the league and never touch the 380 league fixtures:
// a cup match belongs to a matchday, and is played just before that matchday's league match.
// Your own ties are full matches. The rest of the draw is settled with one quick calculation each.
import { rng, hash } from './rng.js';
import { YOU, squadOf, lineup, buildMatch, commit, roundDate, unavailable, table, ord } from './season.js';
import { teamRating } from './team.js';
import { lower, AWAYS, linkGuests, isGuest } from './guests.js';
import { mail, mor, board, fans, clamp, seasonName } from './career.js';
import { earn, level as built } from './clubhouse.js';
import { rivalAfter } from './rivals.js';
import { moreAch } from './achievements.js';

/** Fixture numbers from here up belong to cup matches. */
export const CUP0 = 1000;
/** [the league matchday it comes before, name, clubs left] */
export const PLAN = {
  lc: [
    [6, 'Third round', 32],
    [9, 'Fourth round', 16],
    [16, 'Quarter-final', 8],
    [23, 'Semi-final', 4],
    [30, 'Final', 2],
  ],
  fa: [
    [21, 'Third round', 64],
    [24, 'Fourth round', 32],
    [28, 'Fifth round', 16],
    [31, 'Quarter-final', 8],
    [33, 'Semi-final', 4],
    [37, 'Final', 2],
  ],
  eu: [
    [5, 'League phase, match 1'],
    [7, 'League phase, match 2'],
    [10, 'League phase, match 3'],
    [12, 'League phase, match 4'],
    [15, 'League phase, match 5'],
    [22, 'League phase, match 6'],
    [26, 'Round of 16', 16],
    [29, 'Quarter-final', 8],
    [32, 'Semi-final', 4],
    [38, 'Final', 2],
  ],
};
export const PHASE = 6;
export const NAME = {
  fa: 'FA Cup',
  lc: 'League Cup',
  ucl: 'Champions League',
  uel: 'Europa League',
  uecl: 'Conference League',
};
export const cupName = (t) => NAME[t.k === 'eu' ? t.eu : t.k];
/** Prize money for winning each round, in millions. Rough estimates. */
const PRIZE = {
  lc: [0.1, 0.2, 0.4, 0.8, 3],
  fa: [0.1, 0.2, 0.4, 0.8, 1.5, 4],
  ucl: [2, 2, 2, 2, 2, 2, 10, 12, 14, 20],
  uel: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 3, 4, 5, 9],
  uecl: [0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 1.5, 2, 3, 6],
};
export const prizeFor = (t, n = t.n) => PRIZE[t.k === 'eu' ? t.eu : t.k][n];
/** The real English clubs in Europe in 2026/27, for a first season that starts early enough. */
const FIRST = {
  ARS: 'ucl',
  MCI: 'ucl',
  MUN: 'ucl',
  AVL: 'ucl',
  LIV: 'ucl',
  CRY: 'uel',
  BOU: 'uel',
  SUN: 'uel',
  BHA: 'uecl',
};
export const firstEurope = (removed, take) =>
  Object.fromEntries(
    Object.entries(FIRST).flatMap(([id, c]) => (id === removed ? (take ? [[YOU, c]] : []) : [[id, c]])),
  );

export const comps = (G) => (G.cups ? ['fa', 'lc', 'eu'].map((k) => G.cups[k]).filter(Boolean) : []);
export const fxAt = (G, i) => (i >= CUP0 ? G.cups?.fx[i - CUP0] : G.fx[i]);
const leagueFx = (G, r) => G.fx.find((f) => f.r === r && (f.h === YOU || f.a === YOU));
/** Your cup match that has to be played before this matchday's league match, if there is one. */
export const dueCup = (G) =>
  (!G.over && !G.temp && !leagueFx(G, G.round)?.sc && G.cups?.fx.find((f) => !f.sc && f.r <= G.round)) || null;
export const nextFx = (G) => dueCup(G) || leagueFx(G, G.round);
export const cupOf = (G, f) => G.cups[f.cup];
export const roundName = (f) => PLAN[f.cup][f.n][1];
export const venue = (G, f) => (f.neu ? 'Neutral ground' : G.clubs[f.h].std);

/** Strength of any club on one scale. */
function power(G, id, memo) {
  if (memo[id] === undefined) {
    const c = G.clubs[id];
    memo[id] = isGuest(id) ? c.lv : teamRating(squadOf(G, id), c.formation) + (c.adj || 0) * 0.5;
  }
  return memo[id];
}
/** Start the cups for this season. Joining part of the way through, only cups that have not begun are open to you. */
export function startCups(G, live = false) {
  G.cups = { fx: [] };
  if (G.over || G.temp) return;
  const from = G.round + (live ? 1 : 0);
  const ids = G.order.slice();
  if (from <= PLAN.lc[0][0]) {
    open(G, {
      k: 'lc',
      in: [
        ...ids,
        ...lower(G)
          .slice(0, 12)
          .map((c) => c.id),
      ],
    });
  }
  if (from <= PLAN.fa[0][0]) {
    open(G, {
      k: 'fa',
      in: [
        ...ids,
        ...lower(G)
          .slice(0, 44)
          .map((c) => c.id),
      ],
    });
  }
  const e = G.euq?.[YOU];
  if (e && from <= PLAN.eu[0][0]) {
    const eng = ids.filter((id) => G.euq[id] === e);
    const r = rng(hash(G.seed, 'europe'));
    const all = AWAYS.map((c) => [c.id, c.lv + r.norm() * 1.4]).sort((a, b) => b[1] - a[1]);
    const at = { ucl: 0, uel: 24, uecl: 46 }[e];
    const inn = [...eng, ...all.slice(at, at + 24 - eng.length).map((x) => x[0])];
    open(G, { k: 'eu', eu: e, in: inn, tab: Object.fromEntries(inn.map((id) => [id, [0, 0, 0, 0, 0, 0]])), met: [] });
  }
  linkGuests(G);
}
function open(G, t) {
  G.cups[t.k] = Object.assign(t, { n: 0, hist: [] });
  draw(G, t);
}
const mix = (r, l) => {
  const o = l.slice();
  for (let i = o.length - 1; i > 0; i--) {
    const j = r.int(i + 1);
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
};
/** Pair up whoever is left for the next round, and put your own tie in the calendar. */
function draw(G, t) {
  const r = rng(hash(G.seed, 'draw', t.k, t.n));
  const phase = t.k === 'eu' && t.n < PHASE;
  const [md, , left] = PLAN[t.k][t.n];
  if (phase) t.draw = phaseDraw(t, r);
  else if (t.k === 'eu' && left === 16) {
    // the top eight play at home against the next eight
    const l = t.in;
    const low = mix(r, l.slice(8));
    t.draw = l.slice(0, 8).map((id, i) => [id, low[i]]);
  } else {
    const l = mix(r, t.in);
    t.draw = [];
    for (let i = 0; i < l.length; i += 2) t.draw.push([l[i], l[i + 1]]);
  }
  const m = t.draw.find((x) => x.includes(YOU));
  if (!m) return;
  const day = new Date(Date.parse(roundDate(G, md).slice(0, 10) + 'T12:00:00Z') - 3 * 864e5).toISOString().slice(0, 10);
  const f = { i: CUP0 + G.cups.fx.length, r: md, d: `${day}T19:45`, h: m[0], a: m[1], cup: t.k, n: t.n };
  if (!phase) f.ko = 1;
  if (left === 2 || (t.k === 'fa' && left === 4)) f.neu = 1;
  G.cups.fx.push(f);
}
/** Everyone plays once, nobody meets the same club twice, and English clubs are kept apart when that is possible. */
function phaseDraw(t, r) {
  let best = null;
  for (let k = 0; k < 60; k++) {
    const l = mix(r, t.in);
    const d = [];
    let bad = 0;
    while (l.length) {
      const a = l.shift();
      const ok = (b, strict) => !t.met.includes([a, b].sort().join()) && !(strict && !isGuest(a) && !isGuest(b));
      let j = l.findIndex((b) => ok(b, true));
      if (j < 0) j = l.findIndex((b) => ok(b));
      if (j < 0) j = 0;
      const b = l.splice(j, 1)[0];
      if (!ok(b, true)) bad++;
      // home and away in turn, as near as it goes
      const ha = (id) => t.homes?.[id] || 0;
      d.push(ha(a) <= ha(b) ? [a, b] : [b, a]);
    }
    if (!best || bad < best.bad) best = { d, bad };
    if (!bad) break;
  }
  t.homes ||= {};
  for (const [h, a] of best.d) {
    t.homes[h] = (t.homes[h] || 0) + 1;
    t.met.push([h, a].sort().join());
  }
  return best.d;
}
/** A tie between two other clubs. */
function quick(G, t, [h, a], r, memo) {
  const d = power(G, h, memo) - power(G, a, memo);
  const ko = !(t.k === 'eu' && t.n < PHASE);
  const x = r.pois(1.45 * Math.exp(d * 0.055));
  const y = r.pois(1.15 * Math.exp(-d * 0.055));
  if (!ko || x !== y) return [h, a, x, y];
  return [h, a, x, y, r() < clamp(0.5 + d * 0.012, 0.3, 0.7) ? 0 : 1];
}
export const rowWinner = (x) => (x[2] > x[3] ? x[0] : x[3] > x[2] ? x[1] : x[4] === undefined ? null : x[x[4]]);
/** Finish the round that is waiting: every other tie is played, winners go through and the next round is drawn. */
function settle(G, t) {
  const mine = G.cups.fx.find((f) => f.cup === t.k && f.n === t.n);
  const r = rng(hash(G.seed, 'ties', t.k, t.n));
  const memo = {};
  const L = t.draw.map((m) => {
    if (m.includes(YOU)) return [mine.h, mine.a, ...mine.sc, ...(mine.win ? [mine.win === mine.h ? 0 : 1] : [])];
    return quick(G, t, m, r, memo);
  });
  // a midweek match costs the other league clubs a little as well
  for (const id of t.draw.flat()) {
    if (id !== YOU && !isGuest(id)) for (const p of lineup(G, id, G.round).xi) if (p) p.fit = Math.max(40, p.fit - 8);
  }
  t.hist.push(L);
  const last = t.n === PLAN[t.k].length - 1;
  if (t.k === 'eu' && t.n < PHASE) {
    for (const [h, a, x, y] of L) {
      for (const [id, f, g] of [
        [h, x, y],
        [a, y, x],
      ]) {
        const q = t.tab[id];
        q[0]++;
        q[f > g ? 1 : f === g ? 2 : 3]++;
        q[4] += f;
        q[5] += g;
      }
    }
    if (t.n === PHASE - 1) {
      const T = phaseTable(t);
      t.in = T.slice(0, 16).map((x) => x.id);
      const at = T.findIndex((x) => x.id === YOU);
      if (at >= 0) {
        const thru = at < 16;
        news(
          G,
          `${ord(at + 1)} in the ${cupName(t)} league phase. ${thru ? 'You are through to the last 16.' : 'Your European season is over.'}`,
          thru,
        );
        if (!thru) t.out = t.n;
      }
    }
  } else t.in = L.map(rowWinner);
  if (last) {
    t.win = t.in[0];
    t.draw = [];
    if (t.win !== YOU) news(G, `${G.clubs[t.win].name} win the ${cupName(t)}.`);
    return;
  }
  t.n++;
  draw(G, t);
  linkGuests(G);
}
export const phaseTable = (t) =>
  Object.entries(t.tab)
    .map(([id, [p, w, d, l, f, a]]) => ({ id, p, w, d, l, gf: f, ga: a, gd: f - a, pts: w * 3 + d }))
    .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || (a.id < b.id ? -1 : 1));
const news = (G, t, good) => G.news.push({ r: G.round, t, k: good === undefined ? undefined : good ? 'good' : 'bad' });

/** After your own cup match: the board, the money, the players who got a game, and the rest of the round. */
export function cupDone(G, f) {
  const t = cupOf(G, f);
  if (f.done || !t) return;
  f.done = 1;
  const s = f.h === YOU ? 0 : 1;
  const o = s ? f.h : f.a;
  const small = /^g-/.test(o);
  const won = f.ko ? f.win === YOU : f.sc[s] > f.sc[1 - s];
  const drew = !f.ko && f.sc[0] === f.sc[1];
  const last = f.n === PLAN[f.cup].length - 1;
  f.rev.res = won ? 'W' : drew ? 'D' : 'L';
  const c = G.car;
  if (won) {
    board(G, last ? 14 : 1);
    fans(G, last ? 16 : 1.6);
    earn(G, prizeFor(t));
  } else if (drew) earn(G, prizeFor(t) / 3);
  else {
    board(G, small ? -2.5 : last ? 0 : -0.6);
    fans(G, small ? -5 : last ? 1 : -1.2);
  }
  if (!s && !f.neu) earn(G, 0.9 + 0.15 * built(G, 'std'));
  const lu = new Map(f.lu[s].map((x) => [x[0], x]));
  const base = new Set(G.clubs[YOU].xi);
  for (const p of squadOf(G, YOU)) {
    const l = lu.get(p.id);
    if (l) {
      p.cu = { n: (p.cu?.n || 0) + 1, g: p.cu?.g || 0, a: p.cu?.a || 0 };
      for (const e of f.ev) {
        if (e[0] !== 'goal' || e[5] === 'og' || e[2] !== s) continue;
        if (e[3] === p.id) p.cu.g++;
        if (e[4] === p.id) p.cu.a++;
      }
      // a cup start means most to the players who do not get many
      mor(p, (l[2] >= 45 ? (p.s.min < (G.round - G.from) * 35 || !base.has(p.id) ? 4 : 1) : 0.5) + (won ? 1.2 : -0.6));
      p.dev = +((p.dev || 0) + Math.max(0, p.pot - p.ovr) * 0.004 * (l[2] / 90)).toFixed(3);
    }
    p.fit = Math.min(100, p.fit + 12 + (built(G, 'med') || 0));
  }
  if (last && won) {
    (c.cupsWon ||= []).push({ s: c.season, y: seasonName(G), k: f.cup === 'eu' ? t.eu : f.cup });
    news(G, `You have won the ${cupName(t)}!`, true);
    mail(G, 'board', {
      from: 'The board',
      subj: `${cupName(t)} winners`,
      text: `What a day. The ${cupName(t)} is ours, and nobody at this club will forget it.`,
    });
  } else if (f.ko && !won) {
    t.out = f.n;
    news(G, `Out of the ${cupName(t)}, beaten by ${G.clubs[o].name}.`, false);
  } else if (f.ko) news(G, `Through to the next round of the ${cupName(t)}.`, true);
  if (!isGuest(o)) rivalAfter(G, f);
  settle(G, t);
  c.fresh = [...(c.fresh || []), ...moreAch(G, f)];
}
/** Everything in the cups that has to happen before this matchday's league matches. */
export function cupTick(G) {
  if (!G.cups || G.temp) return;
  for (let guard = 0; guard < 40; guard++) {
    const t = comps(G).find((x) => !x.win && PLAN[x.k][x.n][0] <= G.round);
    if (!t) return;
    const f = G.cups.fx.find((x) => x.cup === t.k && x.n === t.n);
    if (f) {
      if (!f.sc) commit(G, f, buildMatch(G, f).run());
      cupDone(G, f);
    } else settle(G, t);
  }
}
/** Who plays in Europe next season: the table first, then the cup winners. */
export function europeNext(G) {
  const T = table(G).map((t) => t.id);
  const q = Object.fromEntries(T.slice(0, 7).map((id, i) => [id, i < 4 ? 'ucl' : i < 6 ? 'uel' : 'uecl']));
  const rank = { ucl: 3, uel: 2, uecl: 1 };
  const up = (id, k) => {
    if (id && G.clubs[id] && !isGuest(id) && (rank[q[id]] || 0) < rank[k]) q[id] = k;
  };
  up(G.cups?.fa?.win, 'uel');
  up(G.cups?.lc?.win, 'uecl');
  const e = G.cups?.eu;
  if (e?.win) up(e.win, e.eu === 'uecl' ? 'uel' : 'ucl');
  return q;
}
/** One line about where you stand in a cup. */
export function standing(G, t) {
  if (t.win === YOU) return 'Winners';
  if (t.out !== undefined) return `Out in the ${PLAN[t.k][t.out][1].toLowerCase().replace(/, match \d/, '')}`;
  const f = G.cups.fx.find((x) => x.cup === t.k && x.n === t.n);
  if (!f) return '';
  const o = f.h === YOU ? f.a : f.h;
  return `${PLAN[t.k][t.n][1]}: ${G.clubs[o].name}, ${f.neu ? 'neutral ground' : f.h === YOU ? 'at home' : 'away'}`;
}
/** Your starters who would feel a midweek match. */
export const weary = (G) =>
  G.clubs[YOU].xi.map((id) => G.players[id]).filter((p) => p && !unavailable(p, G.round) && p.fit < 78);
