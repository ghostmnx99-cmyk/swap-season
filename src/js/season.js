// Season state: creating a game, playing rounds, table, transfers and end-of-season summary.
import { hash, rng } from './rng.js';
import { Match } from './match.js';
import { review } from './review.js';
import { newMg, fullStyle, learn, planKey, studied, usual, changes, view } from './control.js';
import { openChapter, chapterRound } from './chapters.js';
import { startCareer, afterRound, captainLift, potential } from './career.js';
import { startCups, cupTick, firstEurope, startPlayOffs, playOffMatch } from './cups.js';
import { linkGuests } from './guests.js';
import { divOf, lastMd, addWorld, bring, linkFar, playDivs, LEAGUES, divKey, reach } from './world.js';
import { level } from './clubhouse.js';
import { rivalLift, studies, friendPrice, wordsLift } from './rivals.js';
import { mates, saidGoodbye, unity, unityLift } from './room.js';
import {
  autoPick,
  pickBench,
  bestFormation,
  FORMATIONS,
  GROUP,
  counts,
  protectedReason,
  teamRating,
  fit,
  TACTICS,
} from './team.js';
export const YOU = 'YOU';
export const GONE = 'OUT';
const blank = () => ({ min: 0, g: 0, a: 0, cs: 0, y: 0, r: 0, rs: 0, rn: 0, mom: 0 });
export const clubSquad = (G, id) => {
  const o = [];
  for (const p of G.plist) if (p.c === id) o.push(p);
  // clubs outside the league: whoever is still there, and anyone you have sold them
  for (const p of G.far?.sq[id] || []) if (!Object.hasOwn(G.players, p.id)) o.push(p);
  return o;
};
/** Rebuild lookup tables that are not stored in the save. */
export function hydrate(G) {
  G.mg ||= newMg();
  const y0 = G.clubs?.[YOU];
  if (y0) {
    y0.tac = { ...TACTICS, ...y0.tac };
    y0.roles ||= {};
    if (!Object.keys(G.mg.fam).length && y0.formation) {
      G.mg.fam['f' + y0.formation] = 60;
      for (const k of ['press', 'line', 'build', 'tempo']) G.mg.fam[k + y0.tac[k]] = 55;
    }
  }
  Object.defineProperty(G, 'plist', {
    value: Object.values(G.players),
    enumerable: false,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(G, 'sq', { value: {}, enumerable: false, configurable: true, writable: true });
  linkFar(G);
  if (G.order?.length) linkGuests(G);
  return G;
}
export const squadOf = (G, id) => G.gsq?.[id] || G.sq[id] || (G.sq[id] = clubSquad(G, id));
export const dirty = (G) => {
  G.sq = {};
};
export const xgAdj = (c, rating) =>
  Math.max(-3, Math.min(3, (c.xg[0] - c.xg[1] - (rating - (c.rb ?? 80)) * 0.09) * 2.2));

/** Each AI club keeps a recognisable playing style (an estimate, not real tactics data). */
export const style = (id) => {
  const r = rng(hash('style', id));
  const t = () => {
    const x = r();
    return x < 0.3 ? 0 : x < 0.65 ? 1 : 2;
  };
  return { ment: 0, press: t(), tempo: t(), focus: t() };
};
/** opt: {data, removed, club, start:'md1'|'today', inherit, mode, budget, squad:[ids], team, seed} */
export function newGame(opt) {
  const D = opt.data;
  const seed = opt.seed ?? (Math.random() * 1e9) | 0;
  const today = opt.start === 'today';
  const from = today ? D.lastRound + 1 : 1;
  const G = {
    v: 5,
    id: 's' + Date.now().toString(36) + ((Math.random() * 1e4) | 0).toString(36),
    app: 'swap-season',
    created: new Date().toISOString(),
    dataVer: D.ver,
    seed,
    ...(D.div ? { div: D.div } : {}),
    start: opt.start,
    from,
    inherit: !!opt.inherit,
    removed: opt.removed,
    mode: opt.mode,
    budget: opt.budget ?? null,
    bank: null,
    round: from,
    players: {},
    clubs: {},
    order: [],
    fx: [],
    moves: [],
    news: [],
    pos: {},
    jan: { state: 'before', done: [] },
    over: false,
    take: !!opt.take,
    maxSq: 25,
    lift: opt.lift || 0,
  };
  const mine = new Set(opt.squad);
  for (const q of D.players) {
    const p = {
      id: q.id,
      n: q.n,
      f: q.f,
      nat: q.nat,
      age: q.age,
      pos: q.pos.slice(),
      ovr: q.ovr,
      att: q.att,
      mid: q.mid,
      def: q.def,
      gk: q.gk,
      sta: q.sta,
      inj: q.inj,
      val: q.val,
      c0: q.c,
      s: blank(),
      fit: 100,
      form: 0,
    };
    if (q.un) p.un = q.un;
    p.mor = 65;
    p.pot = potential(p);
    p.c = p.cs = opt.take ? (q.c === opt.removed ? YOU : q.c) : mine.has(q.id) ? YOU : q.c === opt.removed ? GONE : q.c;
    if (today && q.st) {
      const [, min, g, a, cs, y, r] = q.st;
      Object.assign(p.s, { min, g, a, cs, y, r });
    }
    if (today && q.out) {
      const f = D.fixtures.find((x) => x.d.slice(0, 10) >= q.out[1] && x.r >= from);
      const u = f ? f.r : 2 * D.clubs.length - 1;
      if (u > from) p[q.out[0] === 's' ? 'sus' : 'hurt'] = u;
    }
    G.players[p.id] = p;
  }
  hydrate(G);
  for (const c of D.clubs) {
    if (c.id === opt.removed) {
      G.gone = { ...c };
      continue;
    }
    G.clubs[c.id] = {
      id: c.id,
      name: c.name,
      short: c.short || c.id,
      c1: c.c1,
      c2: c.c2,
      mgr: c.mgr,
      std: c.std,
      adj: +xgAdj(
        c,
        teamRating(
          D.players.filter((p) => p.c === c.id),
          '4-3-3',
        ),
      ).toFixed(2),
      tac: style(c.id),
    };
  }
  if (opt.take) {
    const C = D.clubs.find((c) => c.id === opt.removed);
    opt = { ...opt, inherit: true, club: { ...C, short: C.short || C.id, mgr: opt.club?.mgr } };
    G.inherit = true;
    G.maxSq = 36;
    opt.squad = D.players.filter((p) => p.c === C.id).map((p) => p.id);
    const f = bestFormation(squadOf(G, YOU));
    const xi = autoPick(
      squadOf(G, YOU).filter((p) => !unavailable(p, from)),
      f,
    );
    const b = pickBench(
      squadOf(G, YOU).filter((p) => !unavailable(p, from)),
      xi,
    );
    opt.team = {
      formation: f,
      xi: xi.map((p) => p.id),
      bench: b.map((p) => p.id),
      cap: xi.slice().sort((x, y) => y.age + y.ovr / 4 - x.age - x.ovr / 4)[0].id,
      pen: xi.slice().sort((x, y) => y.att - x.att)[0].id,
      tac: {},
    };
  }
  const T = opt.team;
  G.clubs[YOU] = {
    id: YOU,
    you: true,
    name: opt.club.name,
    short: opt.club.short,
    c1: opt.club.c1,
    c2: opt.club.c2,
    ...(opt.take ? { orig: opt.removed } : { badge: { ...opt.club.badge } }),
    mgr: opt.club.mgr || 'You',
    std: opt.club.std,
    adj: +((opt.take ? xgAdj(opt.club, teamRating(squadOf(G, YOU), '4-3-3')) : 0) + (opt.lift || 0)).toFixed(2),
    tac: { ...TACTICS, ...T.tac },
    formation: T.formation,
    xi: T.xi.slice(),
    bench: T.bench.slice(),
    cap: T.cap,
    pen: T.pen,
    autoFix: true,
  };
  G.init = {
    y: JSON.parse(JSON.stringify(G.clubs[YOU])),
    bank: null,
    st: G.plist
      .filter((p) => p.s.min || p.hurt || p.sus || p.s.r)
      .map((p) => [p.id, { ...p.s }, p.hurt || 0, p.sus || 0]),
  };
  G.order = D.clubs.map((c) => (c.id === opt.removed ? YOU : c.id));
  const sw = (id) => (id === opt.removed ? YOU : id);
  G.fx = D.fixtures.map((x, i) => {
    const f = { i, r: x.r, d: x.d, h: sw(x.h), a: sw(x.a) };
    if (today && x.s) {
      f.sc = x.s.slice();
      f.real = 1;
    } else if (today && x.r < from) {
      // called off in real life and still to be played: the game settles it, so everyone starts level
      const z = rng(hash(seed, 'late', i));
      f.sc = [z.pois(1.45), z.pois(1.15)];
      f.real = f.late = 1;
    }
    return f;
  });
  if (opt.mode === 'budget') G.bank = +(opt.budget - opt.squad.reduce((t, id) => t + G.players[id].val, 0)).toFixed(1);
  G.init.bank = G.bank;
  for (const id of G.order) if (id !== YOU) G.clubs[id].formation = bestFormation(squadOf(G, id));
  for (let r = 1; r < from; r++) recordPositions(G, r);
  if (opt.take && opt.mode === 'budget') {
    G.bank = firstBank(G);
  }
  G.news.push({
    r: from,
    t: opt.take ? `You are the new manager of ${opt.club.name}.` : `${opt.club.name} take the place of ${G.gone.name}.`,
  });
  startCareer(G);
  hydrate(G);
  openChapter(G);
  addWorld(G, today);
  hydrate(G);
  G.euq = D.div ? {} : firstEurope(opt.removed, !!opt.take);
  startCups(G);
  snap(G);
  return G;
}
/** Transfer money for a new job, from the strength of the squad. */
export function firstBank(G) {
  const lv = teamRating(squadOf(G, YOU), G.clubs[YOU].formation || '4-3-3');
  if (G.div === 'l1') return +Math.max(0.5, Math.min(5, (lv - 63) * 0.55 + 0.6)).toFixed(1);
  if (G.div === 'ch') return +Math.max(2, Math.min(28, (lv - 68) * 2.6 + 4)).toFixed(1);
  return Math.round(Math.max(10, Math.min(140, (lv - 74) * 9 + 12)));
}
/** Keep a copy of the season's first day, so it can be replayed. The world outside never changes during a season. */
export function snap(G) {
  delete G.init;
  const s = JSON.stringify({ ...G, w: undefined });
  G.init = { snap: s };
}
/** Start the same season again, with the same squads. Same seed + same decisions = same results. */
export function restart(G, seed) {
  if (G.init.snap) {
    const N = JSON.parse(G.init.snap);
    N.init = G.init;
    N.seed = seed ?? N.seed;
    N.id = 's' + Date.now().toString(36) + ((Math.random() * 1e4) | 0).toString(36);
    N.created = new Date().toISOString();
    N.clubs[YOU].name = G.clubs[YOU].name;
    if (N.v < G.v) N.v = G.v;
    if (G.w) N.w = JSON.parse(JSON.stringify(G.w));
    hydrate(N);
    if (N.w && N.seed !== G.seed) playDivs(N);
    startCups(N);
    return N;
  }
  const N = JSON.parse(JSON.stringify(G));
  N.seed = seed ?? G.seed;
  N.id = 's' + Date.now().toString(36) + ((Math.random() * 1e4) | 0).toString(36);
  N.created = new Date().toISOString();
  N.round = N.from;
  N.moves = [];
  N.news = [{ r: N.from, t: 'The season starts again.' }];
  N.jan = { state: 'before', done: [] };
  N.over = false;
  N.bank = N.init.bank;
  N.live = null;
  N.wi = null;
  N.cups = null;
  N.mg = newMg();
  startCareer(N);
  N.clubs[YOU] = { ...JSON.parse(JSON.stringify(N.init.y)), name: G.clubs[YOU].name };
  for (const p of Object.values(N.players)) {
    p.c = p.cs;
    p.s = blank();
    p.fit = 100;
    p.form = 0;
    p.mor = 65;
    delete p.hurt;
    delete p.sus;
  }
  for (const [id, s, h, u] of N.init.st) {
    const p = N.players[id];
    p.s = { ...s };
    if (h) p.hurt = h;
    if (u) p.sus = u;
  }
  N.fx = N.fx.map((f) => (f.real ? f : { i: f.i, r: f.r, d: f.d, h: f.h, a: f.a }));
  hydrate(N);
  for (const id of N.order) {
    if (id !== YOU) N.clubs[id].formation = bestFormation(squadOf(N, id));
    N.pos[id] = (N.pos[id] || []).slice(0, N.from - 1);
  }
  startCups(N);
  return N;
}
/** A match that began before this version finishes under the rules it started with. */
const fresh = (G, f, n) => !(G.live?.i === f.i && G.live.mg < n);
export const unavailable = (p, r) => (p.hurt > r ? 'injured' : p.sus > r ? 'suspended' : '');
export const curRound = (G) => Math.min(G.round, lastMd(G));

// --- table --------------------------------------------------------------
export function counted(G, f, id) {
  return f.sc && !(f.real && !G.inherit && id === YOU);
}
/** Premier League order: points, goal difference, goals scored, then head-to-head points and head-to-head away goals. */
export function table(G, upTo = 99, venue = '') {
  const T = {};
  for (const id of G.order) T[id] = { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] };
  for (const f of G.fx) {
    if (!f.sc || f.r > upTo) continue;
    for (const [id, x, y, v] of [
      [f.h, f.sc[0], f.sc[1], 'h'],
      [f.a, f.sc[1], f.sc[0], 'a'],
    ]) {
      if (!counted(G, f, id) || (venue && v !== venue)) continue;
      const t = T[id];
      t.p++;
      t.gf += x;
      t.ga += y;
      if (x > y) {
        t.w++;
        t.pts += 3;
        t.form.push('W');
      } else if (x === y) {
        t.d++;
        t.pts++;
        t.form.push('D');
      } else {
        t.l++;
        t.form.push('L');
      }
    }
  }
  return sortTable(Object.values(T), G.fx, upTo);
}
export function sortTable(rows, fx, upTo = 99) {
  const key = (t) => t.pts * 1e6 + (t.gf - t.ga) * 1e3 + t.gf;
  rows.sort((a, b) => key(b) - key(a));
  for (let i = 0; i < rows.length;) {
    let j = i + 1;
    while (j < rows.length && key(rows[j]) === key(rows[i])) j++;
    if (j - i > 1 && rows[i].p) {
      const g = rows.slice(i, j);
      const ids = new Set(g.map((t) => t.id));
      const h = {};
      g.forEach((t) => {
        h[t.id] = [0, 0];
      });
      for (const f of fx) {
        if (f.sc && f.r <= upTo && ids.has(f.h) && ids.has(f.a)) {
          const [x, y] = f.sc;
          h[f.h][0] += x > y ? 3 : x === y ? 1 : 0;
          h[f.a][0] += y > x ? 3 : x === y ? 1 : 0;
          h[f.a][1] += y;
        }
      }
      g.sort((a, b) => h[b.id][0] - h[a.id][0] || h[b.id][1] - h[a.id][1] || (a.id < b.id ? -1 : 1));
      rows.splice(i, j - i, ...g);
    }
    i = j;
  }
  rows.forEach((t, i) => {
    t.pos = i + 1;
    t.gd = t.gf - t.ga;
  });
  return rows;
}
/** What a place in the table is worth. d: a division from world.js */
export const zone = (pos, d) =>
  pos > d.size - d.drop
    ? 'rel'
    : d.up
      ? pos <= d.up
        ? 'up'
        : pos <= d.po
          ? 'po'
          : ''
      : pos <= 4
        ? 'ucl'
        : pos <= 6
          ? 'uel'
          : pos === 7
            ? 'uecl'
            : '';
function recordPositions(G, r) {
  for (const t of table(G, r)) (G.pos[t.id] || (G.pos[t.id] = []))[r - 1] = t.pos;
}

// --- line-ups -----------------------------------------------------------
const matchScore = (p) => p.ovr + (p.form || 0) - Math.max(0, 88 - p.fit) * 0.32;
export function lineup(G, id, r) {
  const c = G.clubs[id];
  const sq = squadOf(G, id);
  const ok = sq.filter((p) => !unavailable(p, r));
  if (!c.you) {
    const pool = ok.length >= 11 ? ok : sq;
    const xi = autoPick(pool, c.formation, matchScore);
    return { xi, bench: pickBench(pool, xi, matchScore), formation: c.formation };
  }
  const sl = FORMATIONS[c.formation];
  const P = G.players;
  const okS = new Set((ok.length >= 11 ? ok : sq).map((p) => p.id));
  const xi = c.xi.map((x) => (x && okS.has(x) && P[x].c === YOU ? P[x] : null));
  const changed = [];
  const free = () => (ok.length >= 11 ? ok : sq).filter((p) => !xi.includes(p));
  const bs = new Set(c.bench);
  xi.forEach((p, i) => {
    if (p) return;
    let b = null;
    let bv = -1;
    for (const q of free()) {
      const v = matchScore(q) * fit(q, sl[i].p) + (bs.has(q.id) ? 1 : 0);
      if (v > bv) {
        bv = v;
        b = q;
      }
    }
    xi[i] = b;
    changed.push(b);
  });
  const bench = c.bench.map((x) => P[x]).filter((p) => p && p.c === YOU && okS.has(p.id) && !xi.includes(p));
  for (const p of pickBench(ok, xi, matchScore)) if (bench.length < 9 && !bench.includes(p)) bench.push(p);
  return { xi, bench: bench.slice(0, 9), formation: c.formation, changed };
}
export function formOf(G, id, r) {
  let n = 0;
  let s = 0;
  for (let i = G.fx.length - 1; i >= 0 && n < 5; i--) {
    const f = G.fx[i];
    if (f.r >= r || !f.sc || (f.h !== id && f.a !== id) || !counted(G, f, id)) continue;
    n++;
    const d = f.h === id ? f.sc[0] - f.sc[1] : f.sc[1] - f.sc[0];
    s += d > 0 ? 3 : d === 0 ? 1 : 0;
  }
  return n < 3 ? 0 : (s / n - 1.4) / 1.6;
}
/** The plan an AI club will use against you. If you keep repeating yourself, they come prepared. */
function rivalPlan(G, f, me, s, i) {
  const tac = fullStyle(s.id, { ...G.clubs[s.id].tac, ment: s.tac.ment });
  const old = G.live?.i === f.i && G.live.mg === 1;
  const U = usual(G.mg);
  const n = old ? studied(G.mg, G.clubs[YOU].tac) : U.n;
  s.tac = tac;
  s.studied = n >= 4 ? 2 : n >= 3 ? 1 : 0;
  const wise = hash(G.seed, 'wise', f.i) % 100;
  const k0 = (s.studied ? s.studied + 1 : wise < 65 ? 1 : 0) + (fresh(G, f, 5) ? studies(G, s.id) : 0);
  if (!k0) return;
  // they prepare for what you usually do. What you pick today is news to them, so your choices never change their plan. (A match saved under the old rules finishes on them.)
  const V = (t) =>
    view({
      on: t.xi.map((p, k) => p && { p, slot: FORMATIONS[t.formation][k].p, i: k, e: p.fit ?? 100 }).filter(Boolean),
      formation: t.formation,
      tac: t.tac,
      adj: t.adj,
    });
  const x = V(s);
  const y = old ? V(me) : { ...x, tac: U.tac };
  for (const c of changes(x, y, i === 1, ['press', 'line', 'build', 'tempo'])
    .filter((q, k, l) => q.d > 0 && l.findIndex((z) => z.k === q.k) === k)
    .slice(0, k0)) {
    s.tac[c.k] = c.v;
  }
}
/** Your half of the control layer for one match. */
function control(G, f, i) {
  const mg = G.mg;
  const has = (k) => mg.perks.includes(k);
  const pr = mg.prep;
  return {
    i,
    // a match saved half-way through by an older version finishes under the rules it started with
    life: fresh(G, f, 3),
    flow: fresh(G, f, 4),
    pro: fresh(G, f, 5),
    med: 1 - 0.09 * level(G, 'med'),
    sp: G.clubs[YOU].sp || null,
    rt: mg.rt || [],
    seen: mg.seen || [],
    r: rng(hash(G.seed, 'mgr', f.i)),
    fam: mg.fam,
    now: pr === 'drill' ? 12 : 0,
    mot: has('motivator') ? 1.5 : 1,
    spirit: pr === 'spirit' ? 0.05 : 0,
    setUp: (pr === 'set' ? 0.05 : 0) + (has('setpiece') ? 0.03 : 0),
    setDn: (pr === 'dset' ? 0.045 : 0) + (has('organiser') ? 0.03 : 0),
    see: pr === 'study' || has('analyst'),
    study: pr === 'study',
    tire: has('fitness') ? 0.85 : 1,
  };
}
export function buildMatch(G, f) {
  const my = f.h === YOU ? 0 : f.a === YOU ? 1 : -1;
  const mg = my >= 0 && !(G.live && G.live.i === f.i && !G.live.mg);
  const side = (id) => {
    const c = G.clubs[id];
    const L = lineup(G, id, f.r);
    const xi = L.xi.filter(Boolean);
    const pen = c.you && xi.some((p) => p.id === c.pen) ? c.pen : xi.slice().sort((a, b) => b.att - a.att)[0].id;
    return {
      id,
      name: c.name,
      xi: L.xi,
      bench: L.bench,
      formation: L.formation,
      tac: { ...c.tac },
      pen,
      adj: c.adj + (c.you ? captainLift(G, xi, f) : 0) + (my >= 0 && fresh(G, f, 5) ? edge(G, f, id, xi) : 0),
      form: formOf(G, id, f.r),
      ai: !c.you,
    };
  };
  const h = side(f.h);
  const a = side(f.a);
  const lv = (s) => s.xi.reduce((t, p) => t + p.ovr, 0) / 11 + s.adj;
  const gap = lv(h) - lv(a) + 1.5;
  if (h.ai) h.tac.ment = gap < -6 ? -1 : gap > 5 ? 1 : 0;
  if (a.ai) a.tac.ment = gap > 6 ? -1 : gap < -5 ? 1 : 0;
  if (mg) {
    const me = my ? a : h;
    const op = my ? h : a;
    me.roles = Object.fromEntries(
      Object.entries(G.clubs[YOU].roles || {}).filter(([id]) => me.xi.some((p) => p?.id === +id)),
    );
    if (G.mg.prep === 'rest') me.lift = 6;
    rivalPlan(G, f, me, op, 1 - my);
  }
  return new Match(h, a, rng(hash(G.seed, 'm', f.i)), rng(hash(G.seed, 'loc', f.i)), mg ? control(G, f, my) : null, {
    ko: !!f.ko,
    agg: f.agg,
  });
}
/** The crowd, the dressing room and any history between the managers. Only in your own matches. */
function edge(G, f, id, xi) {
  if (G.temp) return 0;
  if (id !== YOU) return (G.clubs[id].guest ? 0 : rivalLift(G, id)) + (f.neu && f.a === id ? 0.9 : 0);
  return (
    (f.h === YOU && !f.neu ? 0.1 * level(G, 'std') : 0) +
    (f.neu && f.a === YOU ? 0.9 : 0) +
    unityLift(
      unity(
        G,
        xi.map((p) => p.id),
      ),
    ) +
    wordsLift(G, f)
  );
}
const tired = (p, l, s) =>
  Math.max(
    35,
    Math.round(
      p.fit - (l.min / 90) * (l.slot === 'GK' ? 6 : 27 * (1.7 - p.sta / 100) * (1 + 0.15 * (s.tac.press - 1))),
    ),
  );
/** The team you rested comes back, apart from anyone who has left. */
function putBack(G) {
  const T = G.clubs[YOU];
  if (!T.keep) return;
  Object.assign(T, T.keep);
  delete T.keep;
  tidyTeam(G);
}
/** Store a finished match and update every player involved. */
export function commit(G, f, M) {
  if (f.sc) return;
  Object.assign(f, M.record());
  const [ax, ay] = f.agg || [0, 0];
  if (f.ko) f.win = f.pk ? (f.pk[0] > f.pk[1] ? f.h : f.a) : f.sc[0] + ax > f.sc[1] + ay ? f.h : f.a;
  if (f.h === YOU || f.a === YOU) {
    f.rev = review(G, f, M);
    f.sh = M.sh;
    f.mo = M.mo;
    if (M.mg) after(G, f, M);
    putBack(G);
  }
  M.s.forEach((s) => {
    for (const [id, l] of s.log) {
      const p = G.players[id];
      if (p.guest || p.far || p.c === GONE) continue;
      const inj = l.inj && p.c === YOU ? Math.max(1, Math.round(l.inj * (1 - 0.07 * level(G, 'med')))) : l.inj;
      if (f.cup) {
        // league statistics count league matches only, and a cup match comes just before that matchday's league match
        p.form = +Math.max(-2, Math.min(2, p.form * 0.8 + (l.rt - 6.8) * 0.3)).toFixed(2);
        p.fit = tired(p, l, s);
        if (l.r) p.sus = Math.max(p.sus || 0, f.r + (l.r === 2 ? 3 : 1));
        if (inj) p.hurt = Math.max(p.hurt || 0, f.r + inj);
        continue;
      }
      const q = p.s;
      q.min += l.min;
      q.g += l.g;
      q.a += l.a;
      q.rs = +(q.rs + l.rt).toFixed(1);
      q.rn++;
      if (l.cs) q.cs++;
      if (M.mom === id) q.mom++;
      p.form = +Math.max(-2, Math.min(2, p.form * 0.7 + (l.rt - 6.8) * 0.45)).toFixed(2);
      p.fit = tired(p, l, s);
      if (l.r) {
        q.r++;
        p.sus = Math.max(p.sus || 0, f.r + 1 + (l.r === 2 ? 3 : 1));
      } else if (l.y) {
        q.y++;
        const n = q.y === 5 && f.r <= 19 ? 1 : q.y === 10 && f.r <= (G.div ? 37 : 32) ? 2 : q.y === 15 ? 3 : 0;
        if (n) p.sus = Math.max(p.sus || 0, f.r + 1 + n);
      }
      if (inj) p.hurt = Math.max(p.hurt || 0, f.r + 1 + inj);
    }
  });
}
/** What the manager takes away from a match: experience, habits and players who know the plan better. */
function after(G, f, M) {
  const mg = G.mg;
  const i = M.mg.i;
  const d = M.score[i] - M.score[1 - i];
  const inf = Object.fromEntries(Object.entries(M.infl).map(([k, v]) => [k, +v.toFixed(2)]));
  const tot = +M.influence().toFixed(2);
  const right = M.calls.filter((c) => c.g === 2).length;
  f.mg = {
    inf,
    tot,
    calls: M.calls,
    xp: (d > 0 ? 40 : d === 0 ? 18 : 8) + right * 5 + Math.max(0, Math.round(tot * 20)),
  };
  mg.xp += f.mg.xp;
  mg.tot = +(mg.tot + tot).toFixed(2);
  mg.n++;
  mg.seen = [...(mg.seen || []), ...M.used].slice(-20);
  if (M.routines?.length) mg.rt = [...(mg.rt || []), ...M.routines].slice(-8);
  const first = M.seg[0].tac[i];
  learn(
    mg,
    first.formation,
    first,
    (mg.prep === 'drill' ? 11 : 7) * (mg.perks.includes('teacher') ? 2 : 1) * (1 + 0.06 * level(G, 'trn')),
  );
  mg.hab.push(planKey(first));
  if (mg.hab.length > 5) mg.hab.shift();
}
const day = (d) => Date.parse(d.slice(0, 10) + 'T00:00:00Z') / 864e5;
export const roundFx = (G, r) => G.fx.filter((f) => f.r === r);
export const roundDate = (G, r) => roundFx(G, r).reduce((m, f) => (f.d < m ? f.d : m), '9999');
/** Finish the current round (any match already played is kept) and move on. */
export function playRound(G) {
  if (G.over) return;
  const r = G.round;
  const R = lastMd(G);
  if (r > R) {
    playOffMatch(G);
    return;
  }
  cupTick(G);
  for (const f of roundFx(G, r)) if (!f.sc) commit(G, f, buildMatch(G, f).run());
  recordPositions(G, r);
  youNews(G, r);
  G.round++;
  afterRound(G, r);
  chapterRound(G, r);
  if (G.round > R) {
    G.jan.state = 'closed';
    // the play-offs go on for another two weeks if you are in them
    G.over = !startPlayOffs(G);
    return;
  }
  const gap = Math.max(2, day(roundDate(G, G.round)) - day(roundDate(G, r)));
  for (const p of G.plist) p.fit = Math.min(100, p.fit + Math.round(gap * 4.1));
  windowTick(G);
}
function youNews(G, r) {
  const f = G.fx.find((x) => x.r === r && (x.h === YOU || x.a === YOU));
  if (!f || !f.ev) return;
  const s = f.h === YOU ? 0 : 1;
  for (const e of f.ev) {
    if (e[2] === s && e[0] === 'inj') {
      const p = G.players[e[3]];
      G.news.push({ r, t: `${p.n} is injured and should be back for matchday ${p.hurt}.`, k: 'bad' });
    } else if (e[2] === s && e[0] === 'red') {
      G.news.push({ r, t: `${G.players[e[3]].n} was sent off and is suspended.`, k: 'bad' });
    }
  }
  for (const p of squadOf(G, YOU)) {
    if (p.sus === r + 2 && p.s.y === 5 && f.ev.some((e) => e[0] === 'yel' && e[3] === p.id)) {
      G.news.push({ r, t: `${p.n} has five bookings and misses the next match.`, k: 'bad' });
    }
  }
}

// --- January window -----------------------------------------------------
export const WINDOW = ['2027-01-01', '2027-02-01'];
export function windowTick(G) {
  const d = roundDate(G, G.round).slice(0, 10);
  const W = G.car?.win || WINDOW;
  if (G.jan.state === 'summer' && d > W[2]) {
    G.jan.state = 'before';
    G.news.push({ r: G.round, t: 'The summer window has closed.' });
  }
  if (G.jan.state === 'before' && d >= W[0]) {
    G.jan.state = 'open';
    G.jan.isNew = true;
    G.news.push({ r: G.round, t: 'The January transfer window is open.' });
  }
  if (G.jan.state === 'open') {
    if (d > W[1]) {
      G.jan.state = 'closed';
      G.news.push({ r: G.round, t: 'The transfer window has closed.' });
    } else if (!G.jan.done.includes(G.round)) {
      G.jan.done.push(G.round);
      aiWindow(G);
    }
  }
}
export function move(G, p, to, fee) {
  const from = p.c;
  p = bring(G, p);
  const pals = from === YOU && G.car ? mates(G).get(p.id) || [] : [];
  p.c = to;
  dirty(G);
  G.moves.push({ r: G.round, w: G.jan.state, n: p.n, p: p.id, from, to, fee: +fee.toFixed(1) });
  for (const id of [from, to]) {
    const c = G.clubs[id];
    if (c && !c.you && !c.guest) c.formation = bestFormation(squadOf(G, id));
  }
  const y = G.clubs[YOU];
  if (from === YOU) {
    y.xi = y.xi.map((x) => (x === p.id ? null : x));
    y.bench = y.bench.filter((x) => x !== p.id);
    if (y.cap === p.id) y.cap = null;
    if (y.pen === p.id) y.pen = null;
    tidyTeam(G);
    saidGoodbye(G, p, pals);
  }
}
/** Fill any holes in the player's saved team after a transfer. */
export function tidyTeam(G) {
  const y = G.clubs[YOU];
  const L = lineup(G, YOU, curRound(G));
  if (y.xi.some((x) => !x)) y.xi = y.xi.map((x, i) => x || (L.xi[i] && L.xi[i].id));
  y.bench = y.bench.filter((x) => !y.xi.includes(x));
  for (const p of L.bench) {
    if (y.bench.length < 9 && !y.bench.includes(p.id) && !y.xi.includes(p.id)) y.bench.push(p.id);
  }
  const xs = y.xi.map((x) => G.players[x]).filter(Boolean);
  if (!y.xi.includes(y.cap)) y.cap = xs.slice().sort((a, b) => b.age + b.ovr / 4 - a.age - a.ovr / 4)[0].id;
  if (!y.xi.includes(y.pen)) y.pen = xs.slice().sort((a, b) => b.att - a.att)[0].id;
}
/** Transfers are allowed in January, and before and just after the start of later seasons. */
export const winOpen = (G) => G.jan.state === 'open' || G.jan.state === 'summer';
const movedNow = (G, p) => G.moves.some((m) => m.p === p.id && (m.w || 'open') === G.jan.state);
export const askingPrice = (G, p) =>
  +(
    p.val *
    (p.c === GONE ? 1 : 1.25) *
    (G.mg?.perks.includes('dealer') ? 0.9 : 1) *
    (1 - 0.015 * level(G, 'sct')) *
    friendPrice(G, p.c)
  ).toFixed(1);
export function buyCheck(G, p) {
  if (!winOpen(G)) return 'The window is closed';
  if (p.c === YOU) return 'Already yours';
  if (p.guest) return 'Not for sale to you';
  if (squadOf(G, YOU).length >= (G.maxSq || 25)) return `Your squad is full (${G.maxSq || 25})`;
  if (movedNow(G, p)) return 'Has already moved in this window';
  if (p.c !== GONE) {
    const w = protectedReason(squadOf(G, p.c), p);
    if (w) return `Protected: ${w}`;
  }
  if (G.bank !== null) {
    const lv = divOf(G).up && teamRating(squadOf(G, YOU), '4-3-3');
    if (p.ovr > reach(divKey(G), lv)) return 'Wants to play at a higher level';
    if (askingPrice(G, p) > G.bank + 1e-6) return 'Not enough budget';
  }
  return '';
}
export function buy(G, id) {
  const p = G.players[id];
  const w = buyCheck(G, p);
  if (w) return w;
  const fee = askingPrice(G, p);
  if (G.bank !== null) G.bank = +(G.bank - fee).toFixed(1);
  move(G, p, YOU, fee);
  tidyTeam(G);
  return '';
}
export function sellOffer(G, p) {
  let b = null;
  let bv = -99;
  const g = GROUP[p.pos[0]];
  const n = g === 'GK' ? 0 : 3;
  const at = (id, lvl, less) => {
    const peers = squadOf(G, id)
      .filter((q) => GROUP[q.pos[0]] === g)
      .sort((x, y) => y.ovr - x.ovr);
    const v = p.ovr - (peers[n] ? peers[n].ovr : 60) - Math.abs(p.ovr - lvl) * 0.5 - less;
    if (v > bv) {
      bv = v;
      b = id;
    }
  };
  for (const id of G.order) if (id !== YOU) at(id, teamRating(squadOf(G, id), G.clubs[id].formation), 0);
  // clubs elsewhere come in when he suits them better than anyone here
  for (const id in G.far?.clubs) {
    const c = G.far.clubs[id];
    if (Math.abs(p.ovr - c.lv) < 4) at(id, c.lv, 1.5);
  }
  return { to: b, fee: +(p.val * 0.9).toFixed(1) };
}
export function sellCheck(G, p) {
  if (!winOpen(G)) return 'The window is closed';
  const sq = squadOf(G, YOU);
  if (sq.length <= 18) return 'You need at least 18 players';
  if (p.pos[0] === 'GK' && counts(sq).GK <= 1) return 'He is your only goalkeeper';
  if (movedNow(G, p)) return 'He only just joined';
  return '';
}
export function sell(G, id) {
  const p = G.players[id];
  const w = sellCheck(G, p);
  if (w) return w;
  const o = sellOffer(G, p);
  if (G.bank !== null) G.bank = +(G.bank + o.fee).toFixed(1);
  move(G, p, o.to, o.fee);
  return '';
}
export function aiWindow(G, key = 'jan', more = 0) {
  const r = rng(hash(G.seed, key, G.round));
  const out = rng(hash(G.seed, key, G.round, 'far'));
  const ids = G.order.filter((x) => x !== YOU);
  const lvl = {};
  for (const id of ids) lvl[id] = teamRating(squadOf(G, id), G.clubs[id].formation);
  const deals = 3 + r.int(4) + more;
  for (let k = 0; k < deals; k++) {
    const id = r.pick(ids, (x) => Math.max(0.2, 1.6 - 0.5 * G.moves.filter((m) => m.to === x).length));
    const sq = squadOf(G, id);
    const gs = ['DEF', 'MID', 'ATT'];
    const need = gs
      .map((g) => {
        const l = sq
          .filter((p) => GROUP[p.pos[0]] === g && !(p.hurt > G.round + 4))
          .sort((a, b) => b.ovr - a.ovr)
          .slice(0, 4);
        return [g, l.reduce((t, p) => t + p.ovr, 0) / 4 + r.norm() * 1.5];
      })
      .sort((a, b) => a[1] - b[1])[0];
    const cand = [];
    const away = G.far && out() < 0.45;
    for (const p of away ? G.far.list : G.plist) {
      if (away && Object.hasOwn(G.players, p.id)) continue;
      if (p.c === YOU || p.c === id || GROUP[p.pos[0]] !== need[0] || movedNow(G, p)) continue;
      if (p.ovr < need[1] - 1 || p.ovr > lvl[id] + 3 || p.hurt > G.round + 2) continue;
      if (p.c !== GONE) {
        lvl[p.c] ??= G.clubs[p.c].lv;
        if (lvl[p.c] > lvl[id] + 4 && p.s.min > 700) continue;
        if (protectedReason(squadOf(G, p.c), p)) continue;
        const best = squadOf(G, p.c)
          .filter((q) => GROUP[q.pos[0]] === need[0])
          .sort((a, b) => b.ovr - a.ovr)
          .slice(0, 2);
        if (best.includes(p) && lvl[p.c] >= lvl[id] - 2) continue;
      }
      cand.push(p);
    }
    if (!cand.length || sq.length >= 36) continue;
    const p = r.pick(cand, (q) => Math.exp((q.ovr - need[1]) * 0.3) * (q.c === GONE ? 2.2 : 1));
    move(G, p, id, p.val * (0.9 + r() * 0.5));
    // and somebody at a club with plenty of players leaves the league
    if (away && squadOf(G, id).length > 26) {
      const l = squadOf(G, id)
        .filter((q) => !movedNow(G, q) && !q.hurt && !protectedReason(squadOf(G, id), q))
        .sort((a, b) => a.ovr - b.ovr);
      const q = l[out.int(Math.max(1, Math.ceil(l.length / 2)))];
      const to = q && Object.keys(G.far.clubs).filter((x) => Math.abs(G.far.clubs[x].lv - q.ovr) < 3);
      if (to?.length) move(G, q, to[out.int(to.length)], q.val * (0.8 + out() * 0.3));
    }
  }
}

// --- simulation helpers and summaries ------------------------------------
export function simTo(G, stop, onRound) {
  while (!G.over && !stop(G)) {
    playRound(G);
    if (onRound) onRound(G);
    if (G.jan.isNew && G.jan.pause !== false) break;
  }
}
export const avg = (p) => (p.s.rn ? p.s.rs / p.s.rn : 0);
export function leaders(G, k, n = 10, f = () => true) {
  const v = k === 'avg' ? avg : (p) => p.s[k];
  const need = k === 'avg' ? Math.max(1, Math.floor(roundsPlayed(G) * 0.45)) : 0;
  return G.plist
    .filter((p) => p.c !== GONE && f(p) && v(p) > 0 && p.s.rn >= need)
    .sort((a, b) => v(b) - v(a) || (k === 'avg' ? b.s.rn - a.s.rn : a.s.min - b.s.min))
    .slice(0, n);
}
export const roundsPlayed = (G) =>
  G.fx.reduce((m, f) => (f.sc && !f.real ? Math.max(m, f.r) : m), G.from - 1) - (G.from - 1);
export function teamOfSeason(G) {
  const need = Math.max(1, Math.floor(roundsPlayed(G) * 0.5));
  const pool = G.plist.filter((p) => p.c !== GONE && p.s.rn >= need);
  return autoPick(pool, '4-3-3', (p) => Math.pow(avg(p), 3) * 10).map((p) => p && p.id);
}
export function summary(G) {
  const T = table(G);
  const A = {};
  const top = (l) => (l[0] ? l[0].id : null);
  A.boot = top(leaders(G, 'g', 1));
  A.assist = top(leaders(G, 'a', 1));
  A.glove = top(leaders(G, 'cs', 1, (p) => p.pos[0] === 'GK'));
  const n = Math.max(1, Math.floor(roundsPlayed(G) * 0.55));
  const best = (f) => {
    const b = Math.min(30, 999);
    return G.plist
      .filter((p) => p.c !== GONE && p.s.rn >= n && f(p))
      .sort((x, y) => avg(y) + (y.s.g + y.s.a) * 0.012 - avg(x) - (x.s.g + x.s.a) * 0.012)
      .slice(0, b)[0];
  };
  A.player = best(() => true)?.id ?? null;
  A.young = best((p) => p.age <= 23)?.id ?? null;
  const lv = G.order
    .map((id) => [
      id,
      teamRating(
        G.plist.filter((p) => p.cs === id),
        G.clubs[id].formation,
      ),
    ])
    .sort((a, b) => b[1] - a[1])
    .map((x) => x[0]);
  const over = T.map((t) => ({ id: t.id, d: lv.indexOf(t.id) + 1 - t.pos, pos: t.pos })).sort(
    (a, b) => b.d - a.d || a.pos - b.pos,
  )[0];
  A.boss = over.id;
  return { T, A, tots: teamOfSeason(G), expected: lv.indexOf(YOU) + 1, story: story(G, T, lv.indexOf(YOU) + 1) };
}
const ord = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export { ord };
function story(G, T, exp) {
  const c = G.clubs[YOU];
  const me = T.find((t) => t.id === YOU);
  const gs = G.fx
    .filter((f) => (f.h === YOU || f.a === YOU) && f.sc && !f.real)
    .map((f) => {
      const s = f.h === YOU ? 0 : 1;
      return {
        f,
        d: f.sc[s] - f.sc[1 - s],
        o: G.clubs[s ? f.h : f.a].name,
        sc: `${f.sc[s]}–${f.sc[1 - s]}`,
        at: s ? 'away' : 'at home',
      };
    });
  const out = [];
  const dif = exp - me.pos;
  const fin =
    me.pos === 1
      ? `finished as champions of ${G.div ? `the ${LEAGUES[divKey(G)]}`.replace('the League', 'League') : 'England'}`
      : me.pos > G.order.length - divOf(G).drop
        ? `finished ${ord(me.pos)} and were relegated`
        : divOf(G).up && me.pos <= divOf(G).up
          ? `finished ${ord(me.pos)} and won promotion`
          : G.cups?.po?.win === YOU
            ? `finished ${ord(me.pos)} and went up through the play-offs`
            : `finished ${ord(me.pos)}`;
  out.push(
    `${G.take || !G.gone || (G.car?.season || 1) > 1 ? c.name : `${c.name} took ${G.gone.name}’s place and`} ${fin} with ${me.pts} points. On paper the squad ranked ${ord(exp)}, so the season was ${dif >= 4 ? 'a big overachievement' : dif >= 1 ? 'better than expected' : dif === 0 ? 'exactly what the squad promised' : dif > -4 ? 'slightly disappointing' : 'a serious letdown'}.`,
  );
  const by = gs.slice().sort((a, b) => b.d - a.d || b.f.sc[0] + b.f.sc[1] - a.f.sc[0] - a.f.sc[1]);
  const w = by[0];
  const l = by[by.length - 1];
  if (w && w.d > 0) {
    out.push(
      `The best day was a ${w.sc} win over ${w.o} ${w.at} on matchday ${w.f.r}.${l.d < 0 ? ` The worst was a ${l.sc} defeat by ${l.o} on matchday ${l.f.r}.` : ' They did not lose a match.'}`,
    );
  }
  let run = 0;
  let br = 0;
  let lose = 0;
  let bl = 0;
  for (const g of gs) {
    run = g.d >= 0 ? run + 1 : 0;
    br = Math.max(br, run);
    lose = g.d <= 0 ? lose + 1 : 0;
    bl = Math.max(bl, lose);
  }
  const ps = (G.pos[YOU] || []).slice(G.from - 1).filter(Boolean);
  out.push(
    `The longest unbeaten run was ${br} match${br === 1 ? '' : 'es'}, and the longest wait for a win was ${bl}. They were as high as ${ord(Math.min(...ps))} and as low as ${ord(Math.max(...ps))}.`,
  );
  const sq = G.plist.filter((p) => p.c === YOU);
  const sc = sq.slice().sort((a, b) => b.s.g - a.s.g)[0];
  const as = sq.slice().sort((a, b) => b.s.a - a.s.a)[0];
  const st = sq.filter((p) => p.s.rn >= 8).sort((a, b) => avg(b) - avg(a))[0];
  out.push(
    `${sc.n} led the scoring with ${sc.s.g} league goal${sc.s.g === 1 ? '' : 's'}${G.start === 'today' ? ' (including any scored for a previous club this season)' : ''}${as === sc ? `, and also had the most assists with ${as.s.a}` : `, and ${as.n} had the most assists with ${as.s.a}`}.${st ? ` ${st.n} was the most consistent performer, averaging ${avg(st).toFixed(2)}.` : ''}`,
  );
  const inn = G.moves.filter((m) => m.to === YOU);
  const sold = G.moves.filter((m) => m.from === YOU);
  if (inn.length || sold.length) {
    out.push(
      `In January they ${inn.length ? `signed ${inn.map((m) => G.players[m.p].n).join(', ')}` : 'signed nobody'}${sold.length ? ` and sold ${sold.map((m) => G.players[m.p].n).join(', ')}` : ''}.`,
    );
  }
  return out;
}
/** Whole-game integrity checks, used by the tests and after importing a save. */
export function audit(G) {
  const e = [];
  const T = table(G);
  const N = divOf(G).size;
  if (G.order.length !== N || new Set(G.order).size !== N) e.push(`needs ${N} clubs`);
  const n = {};
  const home = {};
  const pair = new Set();
  for (const f of G.fx) {
    n[f.h] = (n[f.h] || 0) + 1;
    n[f.a] = (n[f.a] || 0) + 1;
    home[f.h] = (home[f.h] || 0) + 1;
    pair.add(f.h + f.a);
  }
  for (const id of G.order) {
    if (n[id] !== 2 * N - 2 || home[id] !== N - 1) e.push(`${id} has ${n[id]} fixtures`);
  }
  if (pair.size !== N * (N - 1)) e.push('duplicate fixture');
  for (let r = 1; r <= 2 * N - 2; r++) {
    if (new Set(roundFx(G, r).flatMap((f) => [f.h, f.a])).size !== N) e.push(`matchday ${r} is not complete`);
  }
  const whole = G.inherit || G.start === 'md1';
  const s = (k) => T.reduce((t, x) => t + x[k], 0);
  if (whole) {
    if (s('gf') !== s('ga')) e.push('goals do not balance');
    if (s('w') !== s('l')) e.push('wins and losses do not balance');
  }
  for (const t of T) if (t.pts !== t.w * 3 + t.d || t.p !== t.w + t.d + t.l) e.push(`${t.id} points wrong`);
  const y = G.clubs[YOU];
  const sq = clubSquad(G, YOU);
  if (sq.length < 18 || sq.length > (G.maxSq || 25)) e.push('your squad size');
  if (new Set([...y.xi, ...y.bench]).size !== y.xi.length + y.bench.length) e.push('duplicate in team');
  for (const x of [...y.xi, ...y.bench]) if (x && G.players[x].c !== YOU) e.push('team includes a player who left');
  const valid = new Set([...G.order, GONE, ...Object.keys(G.far?.clubs || {})]);
  for (const p of Object.values(G.players)) if (!valid.has(p.c)) e.push(`${p.n} has no club`);
  for (const f of G.fx) {
    if (f.ev) {
      const g = [0, 0];
      f.ev.forEach((x) => {
        if (x[0] === 'goal') g[x[2]]++;
      });
      if (g[0] !== f.sc[0] || g[1] !== f.sc[1]) e.push(`match ${f.i} events do not match score`);
      if (f.st.sot[0] > f.st.sh[0]) e.push('shots');
      const on = f.lu.flat().map((x) => x[0]);
      if (new Set(on).size !== on.length) e.push(`match ${f.i} player used twice`);
    }
  }
  return e;
}
