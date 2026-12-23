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
  clubSquad,
} from './season.js';
import { GROUP, MIN, counts, teamRating, bestFormation, autoPick, pickBench } from './team.js';
import { clamp, pick, potential, worth, uplift, GOALS, seasonName, setGoal, mail, cash } from './career.js';
import { give } from './achievements.js';
import { europeNext, startCups, NAME } from './cups.js';
import { level } from './clubhouse.js';

// --- a new season ----------------------------------------------------------------
const POOL = [
  { id: 'WHU', name: 'West Ham United', c1: '#7a263a', c2: '#1bb1e7', std: 'London Stadium' },
  { id: 'BUR', name: 'Burnley', c1: '#6c1d45', c2: '#99d6ea', std: 'Turf Moor' },
  { id: 'WOL', name: 'Wolverhampton Wanderers', c1: '#fdb913', c2: '#231f20', std: 'Molineux' },
];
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
  const off = {
    GK: [-50, -22, -34],
    CB: [-26, -11, 2],
    RB: [-10, -4, -1],
    LB: [-10, -4, -1],
    DM: [-12, 1, -1],
    CM: [-5, 2, -9],
    AM: [0, 1, -24],
    RW: [1, -3, -26],
    LW: [1, -3, -26],
    ST: [2, -9, -34],
  }[pos];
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
/** Clubs that would hire you, best first. */
export function offers(G, sacked) {
  const c = G.car;
  const T = table(G);
  const me = T.find((t) => t.id === YOU);
  const over = c.exp - me.pos;
  const r = rng(hash(G.seed, 'jobs'));
  const lv = G.order
    .filter((id) => id !== YOU && T.find((t) => t.id === id).pos < 18)
    .map((id) => [id, teamRating(squadOf(G, id), G.clubs[id].formation)])
    .sort((a, b) => b[1] - a[1]);
  const at = clamp(c.exp - 1 - Math.round(over * 0.8) + (sacked ? 5 : 0), 0, lv.length - 1);
  return lv
    .map((x, i) => [x[0], Math.abs(i - at) + r() * 3])
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3)
    .map((x) => x[0]);
}
export function verdict(G) {
  const c = G.car;
  const pos = table(G).find((t) => t.id === YOU).pos;
  const down = pos >= 18;
  const met = pos <= c.goal;
  const sacked = !!G.take && !met && c.board < (down ? 40 : 30);
  return { pos, down, met, sacked, prize: Math.max(8, 95 - pos * 4) + (met ? 15 : 0) };
}
export function seasonAch(G) {
  const c = G.car;
  const out = [];
  const T = table(G);
  const me = T.find((t) => t.id === YOU);
  const g = (k) => give(G, k, out);
  if (c.closed) return [];
  c.closed = true;
  if (me.pos <= c.goal) g('obj');
  if (me.pos <= 7) g('euro');
  if (me.pos === 1) {
    g('champ');
    if (c.hist.some((h) => h.pos === 1)) g('dyn');
  }
  if (me.p === 38 && !me.l) g('inv');
  if (me.pts >= 100) g('hund');
  if (me.pos < 18 && (G.pos[YOU] || []).slice(19).some((p) => p === 20)) g('escape');
  if (c.hist.length >= 4) g('vet');
  return out;
}
/** Move on to the next season, optionally taking another club's job. Returns a new game state. */
export function nextSeason(G0, job) {
  const v = verdict(G0);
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
    pts: T.find((t) => t.id === YOU).pts,
    met: v.met,
    cups: (c.cupsWon || []).filter((x) => x.s === c.season).map((x) => NAME[x.k]),
    champ: G.clubs[T[0].id].name,
    boot: nm(S.A.boot),
    bootN: S.A.boot ? G.players[S.A.boot].s.g : 0,
    poty: nm(S.A.player),
  });
  const oneYear = v.down && !job ? 2 : 1;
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
    if ((p.age >= 36 && r() < (p.age - 34) * 0.24) || p.age >= 41 || (p.age > 33 && p.ovr < 66)) {
      if (p.c === YOU) notes.push(`${p.n} has retired.`);
      delete G.players[p.id];
    }
  }
  hydrate(G);
  // 2. relegation and promotion
  const down = T.slice(17)
    .map((t) => t.id)
    .filter((id) => id !== YOU || job);
  const pool =
    c.pool ||
    (G.gone && !G.take
      ? [{ id: G.gone.id, name: G.gone.name, c1: G.gone.c1, c2: G.gone.c2, std: G.gone.std, mgr: G.gone.mgr }]
      : []
    ).concat(POOL);
  if (c.season === 1) for (const p of G.plist) if (p.c === GONE) p.xo = p.c0;
  const ups = pool
    .slice()
    .sort(() => r() - 0.5)
    .slice(0, down.length);
  const old = G.clubs[YOU];
  let backId = null;
  if (job) {
    backId = old.orig || 'MY' + c.season;
    const N = { ...old, id: backId, you: false, adj: 0, tac: style(backId), mgr: 'New manager' };
    delete N.xi;
    delete N.bench;
    delete N.orig;
    G.clubs[backId] = N;
    for (const p of G.plist) if (p.c === YOU) p.c = backId;
    G.order = G.order.map((x) => (x === YOU ? backId : x));
    const J = G.clubs[job];
    delete G.clubs[job];
    G.clubs[YOU] = {
      ...J,
      id: YOU,
      you: true,
      orig: J.badge ? undefined : job,
      mgr: old.mgr,
      tac: { ...old.tac },
      roles: {},
      formation: bestFormation(clubSquad(G, job)),
      xi: Array(11).fill(null),
      bench: [],
      cap: null,
      pen: null,
    };
    for (const p of G.plist) if (p.c === job) p.c = YOU;
    G.order = G.order.map((x) => (x === job ? YOU : x));
    G.take = true;
    G.maxSq = 36;
    notes.push(`You leave ${old.name} to take over at ${J.name}.`);
  }
  const gone = down.map((id) => (id === YOU ? backId : id)).filter(Boolean);
  hydrate(G);
  dirty(G);
  for (const id of gone) {
    const k = G.clubs[id];
    pool.push({ id, name: k.name, c1: k.c1, c2: k.c2, std: k.std, mgr: k.mgr, badge: k.badge });
    for (const p of G.plist) {
      if (p.c === id) {
        p.c = GONE;
        p.xo = id;
      }
    }
    delete G.clubs[id];
  }
  c.pool = pool.filter((x) => !ups.includes(x));
  for (const u of ups) {
    G.clubs[u.id] = {
      id: u.id,
      name: u.name,
      short: u.id,
      c1: u.c1,
      c2: u.c2,
      std: u.std,
      badge: u.badge,
      mgr: u.mgr && !/^Vacant/.test(u.mgr) ? u.mgr : 'New manager',
      adj: 0,
      tac: style(u.id),
      formation: '4-3-3',
    };
    for (const p of G.plist) if (p.c === GONE && p.xo === u.id) p.c = u.id;
  }
  const slot = gone.slice();
  G.order = G.order.map((x) => {
    const k = slot.indexOf(x);
    return k >= 0 ? ups[k].id : x;
  });
  hydrate(G);
  dirty(G);
  for (const id of G.order) {
    const k = G.clubs[id];
    k.adj = +(id === YOU ? (job || G.take ? (k.adj - (G.lift || 0)) * 0.5 : 0) + (G.lift || 0) : k.adj * 0.5).toFixed(
      2,
    );
    if (/^Vacant/.test(k.mgr)) k.mgr = 'New manager';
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
        : 72.5;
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
        sq.push(add(id, pick(r, NEED), 59 + r() * 8, 17 + r.int(2)));
      }
    }
    if (id === YOU) {
      for (let q = 0; q < 2 && sq.length < G.maxSq; q++) {
        const p = add(id, pick(r, NEED), 58 + r() * 8 + level(G, 'sct') * 0.8, 17, 76 + r.int(15) + level(G, 'sct'));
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
  const ids = G.order.slice().sort(() => r() - 0.5);
  const o0 = G0.order;
  const m = Object.fromEntries(o0.map((x, i) => [x, ids[i]]));
  const sh = (d, n) =>
    new Date(Date.parse(d.slice(0, 10) + 'T12:00:00Z') + 364 * n * 864e5).toISOString().slice(0, 10) + d.slice(10);
  G.fx = G0.fx.map((f) => ({ i: f.i, r: f.r, d: sh(f.d, oneYear), h: m[f.h], a: m[f.a] }));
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
  G.jan = { state: 'summer', done: [] };
  G.gone = G.gone || null;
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
      ? Math.round(clamp((teamRating(squadOf(G, YOU), '4-3-3') - 74) * 9 + 20, 15, 160))
      : +(Math.max(0, G.bank) * 0.5 + v.prize).toFixed(1);
  }
  if (v.down && !job) {
    const l = squadOf(G, YOU)
      .slice()
      .sort((a, b) => b.ovr - a.ovr)
      .filter((p) => p.pos[0] !== 'GK');
    for (const p of l.slice(0, 2)) {
      if (squadOf(G, YOU).length > 18) {
        const to = pick(
          r,
          G.order.filter((x) => x !== YOU && squadOf(G, x).length < 34),
        );
        cash(G, +(p.val * 0.8).toFixed(1));
        move(G, p, to, p.val * 0.8);
        notes.push(`${p.n} left for ${G.clubs[to].name} after relegation.`);
      }
    }
    notes.unshift(`${G.clubs[YOU].name} spent a year in the Championship and won promotion straight back.`);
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
    .concat({ r: 1, t: `Up from the Championship: ${ups.map((u) => u.name).join(', ')}.` });
  setGoal(G);
  mail(G, 'board', {
    from: 'The board',
    subj: `Your target for ${seasonName(G)}`,
    text: `${GOALS[c.goal]}. ${G.bank !== null ? `You have £${G.bank}m to spend. ` : ''}The summer window is open until 1 September.`,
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
