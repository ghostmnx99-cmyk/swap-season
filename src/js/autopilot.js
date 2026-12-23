// Matches your assistant plays for you. You give the orders, and he follows them until something needs you.
import { YOU, buildMatch, playRound, squadOf, table, unavailable, lineup, tidyTeam } from './season.js';
import { dueCup, PLANS } from './cups.js';
import { autoPick, pickBench } from './team.js';
import { advise } from './control.js';
import { isBig } from './chapters.js';

export const ORDERS = {
  steady: ['Same again', 'Your team and your plan, every match.'],
  fresh: ['Rotate', 'Tired players are rested, so nobody burns out.'],
  adapt: ['Adapt', 'The plan changes to suit each opponent. The players need time to learn new plans.'],
  youth: ['Play the kids', 'Players of 21 and under start when they are close to good enough.'],
};
const SCORE = {
  fresh: (p) => p.ovr + (p.form || 0) - Math.max(0, 92 - p.fit) * 0.55,
  youth: (p) => p.ovr + (p.form || 0) - Math.max(0, 88 - p.fit) * 0.4 + (p.age <= 21 ? 4 : 0),
};
const myMatch = (G, r) => G.fx.find((f) => f.r === r && (f.h === YOU || f.a === YOU));

/** Rest the tired ones for the next match. The usual team is put back when it is over (see season.js, commit). */
export function restTeam(G) {
  const T = G.clubs[YOU];
  const ok = squadOf(G, YOU).filter((p) => !unavailable(p, G.round));
  if (ok.length < 14) return false;
  T.keep ||= { xi: T.xi.slice(), bench: T.bench.slice(), cap: T.cap, pen: T.pen };
  const xi = autoPick(ok, T.formation, (p) => p.ovr * 0.7 + p.fit * 0.55 - Math.max(0, 78 - p.fit));
  T.xi = xi.map((p) => (p ? p.id : null));
  T.bench = pickBench(ok, xi.filter(Boolean), SCORE.fresh).map((p) => p.id);
  tidyTeam(G);
  return true;
}
/** Play one matchday under an order. Your own team sheet and plan are put back afterwards. */
export function autoRound(G, order = 'steady') {
  const T = G.clubs[YOU];
  const f = myMatch(G, G.round) || dueCup(G); // after the last matchday only play-offs are left
  const keep = { xi: T.xi, bench: T.bench, tac: T.tac };
  if (!f.sc && SCORE[order]) {
    const ok = squadOf(G, YOU).filter((p) => !unavailable(p, G.round));
    if (ok.length >= 11) {
      const xi = autoPick(ok, T.formation, SCORE[order]);
      T.xi = xi.map((p) => (p ? p.id : null));
      T.bench = pickBench(ok, xi.filter(Boolean), SCORE[order]).map((p) => p.id);
    }
  }
  if (!f.sc && order === 'adapt') {
    const i = f.h === YOU ? 0 : 1;
    const V = buildMatch(G, f).views();
    T.tac = { ...T.tac };
    for (const a of advise(V[i], V[1 - i], i === 0)) T.tac[a.k] = a.v;
  }
  playRound(G);
  // a player sold or bought during the round would make the old sheet stale, but nothing trades your players for you
  Object.assign(T, keep);
  return f;
}

/** Everything that happened to your team between two matchdays. */
export function digest(G, from, to, pos0) {
  const l = G.fx.filter((f) => f.rev && f.r >= from && f.r <= to && (f.h === YOU || f.a === YOU));
  const n = (x) => l.filter((f) => f.rev.res === x).length;
  const s = (f) => (f.h === YOU ? 0 : 1);
  const by = new Map();
  for (const f of l) {
    for (const [id, , min, rt] of f.lu[s(f)]) {
      if (min < 30) continue;
      const q = by.get(id) || { id, n: 0, t: 0, g: 0 };
      q.n++;
      q.t += rt;
      q.g += f.ev.filter((e) => e[0] === 'goal' && e[3] === id && e[5] !== 'og').length;
      by.set(id, q);
    }
  }
  const best = [...by.values()].filter((q) => q.n >= l.length / 2).sort((a, b) => b.t / b.n - a.t / a.n)[0] || null;
  return {
    list: l,
    w: n('W'),
    d: n('D'),
    l: n('L'),
    pts: n('W') * 3 + n('D'),
    gf: l.reduce((t, f) => t + f.sc[s(f)], 0),
    ga: l.reduce((t, f) => t + f.sc[1 - s(f)], 0),
    best,
    pos0,
    pos: table(G).find((t) => t.id === YOU).pos,
    out: squadOf(G, YOU).filter((p) => unavailable(p, G.round)),
    cups: (G.cups?.fx || []).filter((f) => f.sc && f.r >= from && f.r <= to),
  };
}

/** Messages that cannot wait. The rest are there when you next stop. */
const URGENT = ['bid', 'funds', 'rush'];
/** Why the assistant should stop and ask, after matchday r. Most urgent first. */
export function reasonsToStop(G, r) {
  const o = [];
  if (G.over) return o;
  if (G.ch?.offer) o.push('chapter');
  if (G.jan.isNew && G.jan.state === 'open') o.push('window');
  if (G.car.inbox.some((m) => m.opts && m.res === undefined && m.r === G.round && URGENT.includes(m.type))) {
    o.push('mail');
  }
  const f = myMatch(G, r);
  const s = f?.h === YOU ? 0 : 1;
  const xi = new Set(G.clubs[YOU].xi);
  if (f?.ev?.some((e) => e[0] === 'inj' && e[2] === s && xi.has(e[3]) && G.players[e[3]].hurt >= r + 4)) {
    o.push('injury');
  }
  // a run without a win is worth a word every third match, not every week
  const run = G.fx.filter((x) => x.rev && x.r <= r).reduce((n, x) => (x.rev.res === 'W' ? 0 : n + 1), 0);
  if (run && run % 3 === 0) o.push('slump');
  const next = myMatch(G, G.round);
  if (next && isBig(G, next)) o.push('big');
  const c = dueCup(G);
  if (c && (c.cup === 'po' || (c.ko && PLANS[c.dv || 'pl'][c.cup][c.n][2] <= 4))) o.push('cup');
  return o;
}
/** Starters who cannot play, with the man the assistant would pick instead. */
export function covers(G) {
  const T = G.clubs[YOU];
  const L = lineup(G, YOU, G.round);
  return T.xi.flatMap((id, i) => (id && L.xi[i] && L.xi[i].id !== id ? [[G.players[id], L.xi[i]]] : []));
}
