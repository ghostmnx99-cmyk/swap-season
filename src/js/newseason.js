// The summer between two seasons: verdicts, job offers, promotions, and a new squad list for everyone.
import { openChapter } from './chapters.js';
import { rng, hash } from './rng.js';
import {
  YOU,
  GONE,
  squadOf,
  table,
  dirty,
  move,
  aiWindow,
  tidyTeam,
  summary,
  snap,
  hydrate,
  style,
  firstBank,
} from './season.js';
import {
  OFF,
  DIV,
  PLAYABLE,
  LEAGUES,
  divOf,
  divKey,
  lastMd,
  finalRanks,
  strengthOf,
  older,
  pack,
  bare,
  farPlayers,
  squash,
  playDivs,
} from './world.js';
import { LOWS } from './guests.js';
import { GROUP, MIN, counts, bestFormation, autoPick, pickBench } from './team.js';
import { clamp, pick, potential, worth, uplift, goalText, seasonName, setGoal, mail, cash } from './career.js';
import { give } from './achievements.js';
import { europeNext, startCups, NAME } from './cups.js';
import { level } from './clubhouse.js';

// --- a new season ----------------------------------------------------------------
const FN =
  'Alfie Ben Callum Dan Ellis Finley George Harvey Isaac Jamie Kieran Leo Mason Noah Oscar Reece Sam Theo Tyler Zach Luca Mateo Hugo Emil Jonas Nico Rafael Tiago Yann Idris Kofi Malik Tomas Viktor Andre Elias'.split(
    ' ',
  );
const LN =
  'Ashdown Barlow Cartwright Denby Eastwood Fairclough Garside Holloway Ingham Jessop Kershaw Lockwood Marsden Naylor Ogden Pickles Ramsden Shackleton Thornley Underhill Varley Whitworth Yates Almada Bergqvist Castellan Duarte Eriksen Fontaine Grosso Hartmann Ilves Jankowski Keller Lindgren Moreau Novotny Oliveira Petrov Quintero Rossi Santoro Tavares Vidal Weiss Zeman Adeyemi Boateng Diallo Mensah Traore'.split(
    ' ',
  );
export function makePlayer(G, pos, ovr, age, r, pot) {
  const id = (G.nid = (G.nid || 900000) + 1);
  const f = `${pick(r, FN)} ${pick(r, LN)}`;
  const off = OFF[pos];
  const n = (k) => clamp(Math.round(ovr + off[k] + r() * 4 - 2), 6, 95);
  const p = {
    id,
    gen: 1,
    n: `${f[0]}.${f.split(' ')[1]}`,
    f,
    nat: 'Created by the game',
    un: ['nationality'],
    age,
    pos: [pos],
    ovr,
    att: n(0),
    mid: n(1),
    def: n(2),
    gk: pos === 'GK' ? ovr : 9,
    sta: 72 + r.int(16),
    inj: 20 + r.int(22),
    s: { min: 0, g: 0, a: 0, cs: 0, y: 0, r: 0, rs: 0, rn: 0, mom: 0 },
    fit: 100,
    form: 0,
    mor: 65,
  };
  p.val = worth(p);
  p.pot = pot || potential(p);
  return p;
}
const NEED = [
  'GK',
  'CB',
  'CB',
  'RB',
  'LB',
  'DM',
  'CM',
  'CM',
  'RW',
  'LW',
  'ST',
  'GK',
  'CB',
  'RB',
  'LB',
  'CM',
  'AM',
  'ST',
  'RW',
  'CB',
  'DM',
  'LW',
];
/** Clubs that would hire you, best first. They can come from any of the three divisions you can play in. */
export function offers(G, sacked) {
  const c = G.car;
  const T = table(G);
  const me = T.find((t) => t.id === YOU);
  const over = c.exp - me.pos;
  const r = rng(hash(G.seed, 'jobs'));
  const { rank } = finalRanks(G);
  const lv = PLAYABLE.flatMap((k) => rank[k].slice(0, k === divKey(G) || k === 'l1' ? -DIV[k].drop : undefined))
    .filter((id) => id !== YOU)
    .map((id) => [id, strengthOf(G, id)])
    .sort((a, b) => b[1] - a[1]);
  const mine = lv.filter((x) => x[1] > strengthOf(G, YOU)).length;
  const at = clamp(mine - Math.round(over * 0.8) + (sacked ? 6 : 0), 0, lv.length - 1);
  return lv
    .map((x, i) => [x[0], Math.abs(i - at) + r() * 4])
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3)
    .map((x) => x[0]);
}
/** Prize money: a place in the Premier League is worth far more than one in League One. */
const PRIZE = {
  pl: (pos) => Math.max(8, 95 - pos * 4),
  ch: (pos) => 9 - pos * 0.25,
  l1: (pos) => 2 - pos * 0.05,
};
/** What moving division does to the money: promotion, or a parachute payment. */
const MOVE = { pl: { up: 0, down: 30 }, ch: { up: 60, down: 2 }, l1: { up: 6, down: 0 } };
export function verdict(G) {
  const c = G.car;
  const d = divOf(G);
  const k = divKey(G);
  const pos = table(G).find((t) => t.id === YOU).pos;
  const down = pos > d.size - d.drop;
  const up = pos <= d.up || G.cups?.po?.win === YOU;
  const met = up || pos <= c.goal;
  const sacked = !!G.take && !met && c.board < (down ? 40 : 30);
  const prize = +(PRIZE[k](pos) + (met ? 15 * d.cash : 0)).toFixed(1);
  const extra = up ? MOVE[k].up : down ? MOVE[k].down : 0;
  return { pos, down, up, met, sacked, prize, extra, to: up ? d.above : down ? d.below : k };
}
export function seasonAch(G) {
  const c = G.car;
  const out = [];
  const T = table(G);
  const me = T.find((t) => t.id === YOU);
  const g = (k) => give(G, k, out);
  if (c.closed) return [];
  c.closed = true;
  const v = verdict(G);
  const top = divKey(G) === 'pl';
  if (v.met) g('obj');
  if (top && me.pos <= 7) g('euro');
  if (me.pos === 1) {
    g(top ? 'champ' : 'efl');
    if (top && c.hist.some((h) => h.pos === 1 && (h.div || 'pl') === 'pl')) g('dyn');
  }
  if (v.up) {
    g('promo');
    if (G.cups?.po?.win === YOU) g('wemb');
    // all the way up with the same club
    if (divKey(G) === 'ch' && c.hist.some((h) => h.div === 'l1' && h.club === G.clubs[YOU].name)) g('climb');
  }
  if (me.p === lastMd(G) && !me.l) g('inv');
  if (me.pts >= 100) g('hund');
  if (!v.down && (G.pos[YOU] || []).slice(G.order.length - 1).some((p) => p === G.order.length)) g('escape');
  if (c.hist.length >= 4) g('vet');
  return out;
}
const the = (k) => (k === 'pl' || k === 'ch' ? `the ${LEAGUES[k]}` : LEAGUES[k]);
/** Who plays where next season, best first in each division. */
function reshuffle(G, { rank, up }, pit) {
  const down = {};
  for (const k of PLAYABLE) down[k] = rank[k].slice(-DIV[k].drop);
  if (pit) {
    down.l1 = down.l1.filter((id) => id !== YOU);
    up.l2 = up.l2.slice(0, down.l1.length);
  }
  const stay = (k) => rank[k].filter((id) => !up[k]?.includes(id) && !down[k]?.includes(id));
  return {
    pl: [...stay('pl'), ...up.ch],
    ch: [...down.pl, ...stay('ch'), ...up.l1],
    l1: [...down.ch, ...stay('l1'), ...up.l2],
    l2: [...down.l1, ...stay('l2')],
  };
}
/** Keep every division at its full size when a club has joined from outside, or one is missing. */
function fitSizes(place, info, who) {
  for (const [i, k] of PLAYABLE.entries()) {
    const l = place[k];
    const next = place[[...PLAYABLE, 'l2'][i + 1]];
    while (l.length > DIV[k].size) {
      let j = l.length - 1;
      while (l[j] === YOU || info[l[j]].fresh) j--;
      next.unshift(...l.splice(j, 1));
    }
    while (l.length < DIV[k].size && next.length) l.push(next.shift());
  }
  // League Two is topped up from the clubs below it
  for (const c of LOWS) {
    if (place.l2.length >= 24) break;
    if (info[c.id]) continue;
    info[c.id] = { id: c.id, name: c.name, c1: c.c1, c2: c.c2 };
    who[c.id] = [];
    place.l2.push(c.id);
  }
}
const YOUTH = { pl: 59, ch: 54, l1: 50, l2: 48 };
/** Keep a club outside your league at a sensible size as its players get older. */
function stock(G, l, lg, r) {
  const lv = l.length > 10 ? l.reduce((t, p) => t + p.ovr, 0) / l.length : 60;
  const n = (pos) => l.filter((p) => p.pos[0] === pos).length;
  for (const pos of NEED) {
    if (l.length >= 22) break;
    if (n(pos) < NEED.filter((x) => x === pos).length) {
      l.push(makePlayer(G, pos, Math.round(lv + r() * 4 - 2), 20 + r.int(10), r));
    }
  }
  while (n('GK') < 2) l.push(makePlayer(G, 'GK', Math.round(lv - 3), 20 + r.int(10), r));
  if (l.length < 26) l.push(makePlayer(G, pick(r, NEED), Math.round((YOUTH[lg] || 59) + r() * 8), 17 + r.int(2), r));
  return l.sort((a, b) => b.ovr - a.ovr).slice(0, 36);
}
/** Move on to the next season, optionally taking another club's job. Returns a new game state. */
export function nextSeason(G0, job) {
  const v = verdict(G0);
  const div0 = divKey(G0);
  const S = summary(G0);
  const T = S.T;
  const G = hydrate(JSON.parse(JSON.stringify({ ...G0, init: null, wi: null, live: null })));
  const c = G.car;
  const r = rng(hash(G.seed, 'summer', c.season));
  const nm = (id) => (id ? G.players[id].n : '');
  const notes = [];
  const euq = europeNext(G0);
  if (job) euq[YOU] = euq[job];
  if (v.down && !job) delete euq[YOU];
  G.cups = null;
  c.feud = [];
  c.lastXi = [];
  c.mind = null;
  if (job) c.club = null;
  c.arc = c.told = c.press = null;
  c.arcNext = 0;
  c.hist.push({
    s: seasonName(G),
    club: G.clubs[YOU].name,
    badge: { orig: G.clubs[YOU].orig, badge: G.clubs[YOU].badge, c1: G.clubs[YOU].c1, c2: G.clubs[YOU].c2 },
    pos: v.pos,
    ...(div0 === 'pl' ? {} : { div: div0 }),
    ...(v.up ? { up: 1 } : {}),
    pts: T.find((t) => t.id === YOU).pts,
    met: v.met,
    cups: (c.cupsWon || []).filter((x) => x.s === c.season).map((x) => NAME[x.k]),
    champ: G.clubs[T[0].id].name,
    boot: nm(S.A.boot),
    bootN: S.A.boot ? G.players[S.A.boot].s.g : 0,
    poty: nm(S.A.player),
  });
  // League Two is not played: a club that goes down there comes straight back a year later
  const pit = v.down && !job && div0 === 'l1';
  const oneYear = pit ? 2 : 1;
  // 1. everyone gets older; AI players develop, veterans retire
  const mins = new Map(G.plist.map((p) => [p.id, p.s.min]));
  for (const p of G.plist) {
    const mineP = p.c === YOU;
    const played = Math.min(1, mins.get(p.id) / 2200);
    const room = p.pot - p.ovr;
    p.age += oneYear;
    let d = 0;
    if (p.age >= 32) d = -Math.round((p.age - 31) * 0.45 + r() * 1.2 - 0.3);
    else if (room > 0) d = Math.round(room * (mineP ? 0.08 : 0.16 + 0.2 * played) * (0.7 + r() * 0.7));
    if (d) uplift(p, d);
    else p.val = worth(p);
    p.dev = 0;
    if ((p.age >= 36 && r() < (p.age - 34) * 0.24) || p.age >= 41 || (p.age > 33 && p.ovr < divOf(G0).old)) {
      if (p.c === YOU) notes.push(`${p.n} has retired.`);
      delete G.players[p.id];
    }
  }
  hydrate(G);
  for (const p of G.far.list) {
    if (Object.hasOwn(G.players, p.id)) continue;
    if (!older(p, oneYear, r, 0.7, DIV[G.far.clubs[p.c].lg]?.old || (G.far.clubs[p.c].lg === 'l2' ? 53 : 62))) p.c = '';
    else p.val = worth(p);
  }
  hydrate(G);
  // 2. relegation and promotion, in every division at once
  const ranks = finalRanks(G0);
  const place = reshuffle(G0, ranks, pit);
  const info = {};
  for (const id of G0.order) info[id] = { ...G.clubs[id] };
  for (const id in G.far.clubs) info[id] = { ...G.w.clubs[id], id };
  // clubs that left the league in an earlier version of the game, or gave you their place, are still around
  const home = (p) => p.xo || p.c0;
  const lost = new Set(G.plist.filter((p) => p.c === GONE).map(home));
  for (const x of [...(c.pool || []), G.gone].filter(Boolean)) {
    if (!lost.has(x.id) || info[x.id]) continue;
    info[x.id] = { ...x };
    const k = DIV[div0].below;
    place[k].splice(DIV[div0].drop, 0, x.id);
  }
  // every player and the club he belongs to
  const who = {};
  for (const id in info) who[id] = [];
  for (const p of [...G.plist, ...farPlayers(G)]) who[p.c === GONE ? home(p) : p.c]?.push(p);
  fitSizes(place, info, who);
  const name = (id) => info[id].name;
  // clubs that go down lose their best players, and the clubs that replace them do much of the buying
  for (const [k, n] of [
    ['pl', 5],
    ['ch', 4],
    ['l1', 3],
  ]) {
    const down = ranks.rank[k].slice(-DIV[k].drop).filter((id) => !place[k].includes(id));
    const up = ranks.up[DIV[k].below].filter((id) => place[k].includes(id) && id !== YOU && id !== job);
    if (!up.length) continue;
    let q = 0;
    for (const id of down) {
      if (id === YOU || id === job) continue;
      const best = who[id].filter((p) => p.pos[0] !== 'GK').sort((a, b) => b.ovr - a.ovr);
      for (const p of best.slice(0, Math.min(n, who[id].length - 18))) {
        const to = up[q++ % up.length];
        who[id].splice(who[id].indexOf(p), 1);
        who[to].push(p);
        p.c = to;
      }
    }
  }
  const old = G.clubs[YOU];
  let backId = null;
  if (job) {
    backId = old.orig || 'MY' + c.season;
    const J = info[job];
    notes.push(`You leave ${old.name} to take over at ${J.name}.`);
    info[backId] = { ...old, id: backId, you: false, adj: 0, mgr: 'New manager' };
    info[YOU] = { ...J, id: YOU, orig: J.badge ? undefined : job };
    who[backId] = who[YOU];
    who[YOU] = who[job];
    delete who[job];
    delete info[job];
    for (const k in place) place[k] = place[k].map((x) => (x === YOU ? backId : x === job ? YOU : x));
    G.take = true;
    G.maxSq = 36;
  }
  const div = PLAYABLE.find((k) => place[k].includes(YOU));
  const was = new Set(G0.order.map((id) => (job ? (id === YOU ? backId : id === job ? YOU : id) : id)));
  const isNew = place[div].filter((id) => id !== YOU && (div !== div0 || !was.has(id)));
  const cameUp = isNew.filter((id) => ranks.rank[DIV[div].below]?.includes(id === backId ? YOU : id));
  const cameDown = isNew.filter(
    (id) => DIV[div].above && ranks.rank[DIV[div].above].includes(id === backId ? YOU : id),
  );
  // your league gets full clubs and players, everyone else goes back into the world outside
  const clubs = {};
  for (const id of place[div]) {
    const k = info[id];
    clubs[id] = {
      id,
      name: k.name,
      short: k.short || id,
      c1: k.c1,
      c2: k.c2,
      std: k.std || `${k.name}’s ground`,
      ...(k.badge ? { badge: k.badge } : {}),
      ...(k.cap ? { cap: k.cap } : {}),
      mgr: k.mgr && !/^(Vacant|their manager)/.test(k.mgr) ? k.mgr : 'New manager',
      adj: G0.order.includes(id) && div === div0 ? k.adj : 0,
      tac: k.tac && was.has(id) ? k.tac : style(id),
      formation: k.formation || '4-3-3',
    };
  }
  clubs[YOU] = job
    ? {
        ...clubs[YOU],
        you: true,
        orig: info[YOU].orig,
        mgr: old.mgr,
        tac: { ...old.tac },
        roles: {},
        formation: bestFormation(who[YOU]),
        xi: Array(11).fill(null),
        bench: [],
        cap: null,
        pen: null,
        adj: 0,
      }
    : { ...old };
  const people = {};
  for (const id of place[div]) {
    for (const p of who[id]) {
      delete p.far;
      delete p.xo;
      p.c = p.cs = id;
      people[p.id] = p;
    }
  }
  const w = { nats: G.w.nats, clubs: {}, sq: {}, res: {} };
  const tier = Object.fromEntries(Object.entries(place).flatMap(([k, l]) => l.map((id) => [id, k])));
  for (const id in info) {
    if (clubs[id] || !who[id]) continue;
    const lg = tier[id] || info[id].lg;
    if (!lg) continue;
    w.clubs[id] = bare({ ...info[id], id }, lg);
    w.sq[id] = stock(G, who[id], lg, r)
      .sort((a, b) => b.ovr - a.ovr)
      .map((p) => pack(p, w.nats))
      .join('\n');
  }
  const order = place[div].slice();
  // last season's calendar for each division, kept as a pattern for the next one
  const plan = { ...G0.w.res, [div0]: squash(G0.fx, G0.order, [], 0, 0) };
  G.w = w;
  if (div === 'pl') delete G.div;
  else G.div = div;
  G.clubs = clubs;
  G.players = people;
  G.order = order;
  hydrate(G);
  dirty(G);
  for (const id of G.order) {
    const k = G.clubs[id];
    k.adj = +(id === YOU ? (job || G.take ? (k.adj - (G.lift || 0)) * 0.5 : 0) + (G.lift || 0) : k.adj * 0.5).toFixed(
      2,
    );
  }
  // 3. fill gaps: promoted squads, youth players, and any club short of players
  const add = (id, pos, ovr, age, pot) => {
    const p = makePlayer(G, pos, Math.round(ovr), age, r, pot);
    p.c = p.c0 = id;
    G.players[p.id] = p;
    return p;
  };
  for (const id of G.order) {
    let sq = Object.values(G.players).filter((p) => p.c === id);
    const lv =
      sq.length > 10
        ? sq
            .map((p) => p.ovr)
            .sort((a, b) => b - a)
            .slice(0, 14)
            .reduce((a, b) => a + b, 0) / 14
        : DIV[div].lv;
    if (sq.length < 20) {
      for (const pos of NEED) {
        if (sq.length >= 22) break;
        if (sq.filter((p) => p.pos[0] === pos).length < NEED.filter((x) => x === pos).length) {
          sq.push(add(id, pos, lv - 1.5 + r() * 4 - (sq.length > 11 ? 3 : 0), 20 + r.int(12)));
        }
      }
    }
    const k = counts(sq);
    for (const [g, ps] of [
      ['GK', ['GK']],
      ['DEF', ['CB', 'RB', 'LB']],
      ['MID', ['CM', 'DM']],
      ['ATT', ['ST', 'RW', 'LW']],
    ]) {
      for (let q = k[g]; q < MIN[g]; q++) sq.push(add(id, pick(r, ps), lv - 4, 19 + r.int(6)));
    }
    if (id !== YOU) {
      for (let q = sq.length < 24 ? 3 : sq.length < 28 ? 2 : 1; q > 0; q--) {
        sq.push(add(id, pick(r, NEED), DIV[div].youth + r() * 8, 17 + r.int(2)));
      }
    }
    if (id === YOU) {
      for (let q = 0; q < 2 && sq.length < G.maxSq; q++) {
        const y = DIV[div].youth;
        const p = add(
          id,
          pick(r, NEED),
          y - 1 + r() * 8 + level(G, 'sct') * 0.8,
          17,
          y + 17 + r.int(15) + level(G, 'sct'),
        );
        sq.push(p);
        notes.push(`${p.f} (${p.pos[0]}, 17) joins from your academy.`);
      }
    }
    if (id !== YOU) {
      for (const p of sq.sort((a, b) => a.ovr - b.ovr)) {
        if (sq.length <= 32) break;
        const k2 = counts(sq);
        if (k2[GROUP[p.pos[0]]] > MIN[GROUP[p.pos[0]]] + 2) {
          delete G.players[p.id];
          sq = sq.filter((x) => x !== p);
          break;
        }
      }
    }
  }
  hydrate(G);
  dirty(G);
  // 4. fixtures: the same valid schedule with clubs shuffled, moved on a year
  const mixed = (l) => l.slice().sort(() => r() - 0.5);
  const sh = (d, n) =>
    new Date(Date.parse(d.slice(0, 10) + 'T12:00:00Z') + 364 * n * 864e5).toISOString().slice(0, 10) + d.slice(10);
  if (div === div0) {
    const ids = mixed(G.order);
    const m = Object.fromEntries(G0.order.map((x, i) => [x, ids[i]]));
    G.fx = G0.fx.map((f) => ({ i: f.i, r: f.r, d: sh(f.d, oneYear), h: m[f.h], a: m[f.a] }));
  } else {
    const ids = mixed(G.order);
    const q = plan[div];
    G.fx = q.m.flatMap((day, i) =>
      day.match(/..../g).map((x) => ({
        r: i + 1,
        d: sh(q.d[i], oneYear) + 'T15:00',
        h: ids[x.charCodeAt(0) - 65],
        a: ids[x.charCodeAt(1) - 65],
      })),
    );
    G.fx = G.fx.map((f, i) => ({ i, ...f }));
  }
  for (const k of PLAYABLE) {
    if (k === div) continue;
    const q = plan[k];
    G.w.res[k] = {
      ids: mixed(place[k]),
      d: q.d.map((d) => sh(d, oneYear)),
      m: q.m.map((day) => day.replace(/(..)../g, '$1--')),
      real: 0,
    };
  }
  c.win = c.win.map((d) => sh(d, oneYear));
  c.season++;
  c.year += oneYear;
  G.start = 'md1';
  G.inherit = true;
  G.from = 1;
  G.round = 1;
  G.over = false;
  G.moves = [];
  G.pos = {};
  G.seed = hash(G.seed, 'next') % 1e9;
  playDivs(G);
  G.jan = { state: 'summer', done: [] };
  G.gone = G.gone || null;
  c.pool = [];
  c.closed = false;
  c.prom = [];
  c.last = [];
  c.warned = false;
  c.fresh = [];
  c.board = job ? 60 : clamp(Math.round(50 + (c.board - 50) * 0.5 + (v.met ? 8 : 0)), 35, 80);
  if (job) c.fans = 58;
  c.inbox = c.inbox.slice(0, 6);
  for (const p of G.plist) {
    p.s = { min: 0, g: 0, a: 0, cs: 0, y: 0, r: 0, rs: 0, rn: 0, mom: 0 };
    p.fit = 100;
    p.form = 0;
    p.mor = clamp(Math.round(65 + ((p.mor ?? 65) - 65) * 0.4), 45, 85);
    delete p.hurt;
    delete p.sus;
  }
  if (G.bank !== null) {
    G.bank = job
      ? +(firstBank(G) + 8 * DIV[div].cash).toFixed(1)
      : +(Math.max(0, G.bank) * 0.5 + v.prize + v.extra).toFixed(1);
  }
  if (v.up && !job) notes.unshift(`${G.clubs[YOU].name} are up. Welcome to ${the(div)}.`);
  if (v.down && !job) {
    const l = squadOf(G, YOU)
      .slice()
      .sort((a, b) => b.ovr - a.ovr)
      .filter((p) => p.pos[0] !== 'GK');
    for (const p of l.slice(0, 2)) {
      if (squadOf(G, YOU).length > 18) {
        const to = pick(
          r,
          (pit ? G.order : Object.keys(G.far.clubs).filter((x) => G.far.clubs[x].lg === div0)).filter(
            (x) => x !== YOU && squadOf(G, x).length < 36,
          ),
        );
        cash(G, +(p.val * 0.8).toFixed(1));
        move(G, p, to, p.val * 0.8);
        notes.push(`${p.n} left for ${G.clubs[to].name} after relegation.`);
      }
    }
    notes.unshift(
      pit
        ? `${G.clubs[YOU].name} spent a year in League Two and won promotion straight back.`
        : `${G.clubs[YOU].name} start again in ${the(div)}.`,
    );
  }
  for (const id of G.order) G.clubs[id].formation = id === YOU ? G.clubs[YOU].formation : bestFormation(squadOf(G, id));
  for (let k = 0; k < 4; k++) aiWindow(G, 'sum' + k, 3);
  for (const k in G.mg.fam) G.mg.fam[k] = Math.max(20, Math.round(G.mg.fam[k] - (job ? 25 : 10)));
  G.mg.hab = [];
  G.mg.tot = 0;
  G.mg.n = 0;
  for (const p of G.plist) p.cs = p.c;
  const y = G.clubs[YOU];
  const sq = squadOf(G, YOU);
  y.xi = autoPick(sq, y.formation).map((p) => p && p.id);
  y.bench = pickBench(
    sq,
    y.xi.map((x) => G.players[x]),
  ).map((p) => p.id);
  y.cap = null;
  y.pen = null;
  tidyTeam(G);
  G.id = G0.id;
  G.label = '';
  G.news = notes
    .map((t) => ({ r: 1, t }))
    .concat(
      cameUp.length ? { r: 1, t: `Up from ${the(DIV[div].below)}: ${cameUp.map(name).join(', ')}.` } : [],
      cameDown.length ? { r: 1, t: `Down from ${the(DIV[div].above)}: ${cameDown.map(name).join(', ')}.` } : [],
    );
  setGoal(G);
  mail(G, 'board', {
    from: 'The board',
    subj: `Your target for ${seasonName(G)}`,
    text: `${goalText(G)}. ${G.bank !== null ? `You have £${G.bank}m to spend. ` : ''}The summer window is open until 1 September.`,
  });
  G.ch = { now: null, hist: G.ch?.hist || [], aces: G.ch?.aces || [], offer: null };
  openChapter(G);
  G.euq = euq;
  startCups(G);
  if (euq[YOU]) {
    G.news.push({ r: 1, t: `You are in the ${NAME[euq[YOU]]} this season.`, k: 'good' });
  }
  snap(G);
  return G;
}
