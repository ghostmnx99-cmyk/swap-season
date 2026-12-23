// Everything beyond your own league: the other English divisions and four leagues abroad.
// You can play in three divisions. The other clubs are there to trade with, to meet in the cups, and to go up and down.
// Their squads are kept as short lines of text in the save (G.w) and only turned into players when they are needed.
import { rng, hash } from './rng.js';
import { sortTable, table, roundDate, squadOf } from './season.js';
import { worth, potential, clamp } from './career.js';
import { teamRating, bestFormation } from './team.js';

/**
 * The divisions you can play in. drop: how many go down. up: how many go straight up. po: last play-off place.
 * lv, youth, old: the level of a newcomer, a youth player, and a veteran who retires. cash: how much money there is.
 */
export const DIV = {
  pl: { name: 'Premier League', size: 20, up: 0, po: 0, drop: 3, lv: 72.5, youth: 59, old: 66, cash: 1, below: 'ch' },
  ch: {
    name: 'Championship',
    size: 24,
    up: 2,
    po: 8,
    drop: 3,
    lv: 67.5,
    youth: 54,
    old: 61,
    cash: 0.35,
    above: 'pl',
    below: 'l1',
  },
  l1: {
    name: 'League One',
    size: 24,
    up: 2,
    po: 6,
    drop: 4,
    lv: 63,
    youth: 50,
    old: 57,
    cash: 0.15,
    above: 'ch',
    below: 'l2',
  },
};
export const PLAYABLE = Object.keys(DIV);
export const LEAGUES = {
  pl: 'Premier League',
  ch: 'Championship',
  l1: 'League One',
  l2: 'League Two',
  es: 'La Liga',
  fr: 'Ligue 1',
  it: 'Serie A',
  de: 'Bundesliga',
};
export const divKey = (G) => G.div || 'pl';
export const divOf = (G) => DIV[divKey(G)];
/** The best player who would join a club of this level outside the Premier League. A star does not drop two divisions. */
export const reach = (k, lv) => (k === 'pl' ? 99 : Math.round((lv || DIV[k].lv + 2) + 9));
/** The number of league matchdays: 38 or 46. */
export const lastMd = (G) => 2 * (G.order.length - 1);
/** Which league a club is in now. */
export const leagueOf = (G, id) => (G.order.includes(id) ? divKey(G) : G.clubs[id]?.lg || '');
export const abroad = (lg) => ['es', 'fr', 'it', 'de'].includes(lg);

let W = null; // src/data/world.json
let PL = null; // src/data/league.json
let real = new Map();
/** The league files, handed over once when the game (or a test) starts. */
export function setWorld(world, premier) {
  W = world;
  PL = premier;
  real = new Map(premier.players.map((p) => [p.id, p]));
}

// --- players as text ----------------------------------------------------------
export const OFF = {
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
};
export const pack = (p, nats) => {
  let n = nats.indexOf(p.nat);
  if (n < 0) n = nats.push(p.nat) - 1;
  return [p.id, p.n, p.f === p.n ? '' : p.f, n, p.age, p.pos.join(), p.ovr, p.pot].join('|');
};
export function unpack(row, club, nats) {
  const [id, n, f, nat, age, pos, ovr, pot] = row.split('|');
  const p = { id: +id, n, f: f || n, nat: nats[nat], age: +age, pos: pos.split(','), ovr: +ovr };
  const b = real.get(p.id);
  const r = rng(hash('far', p.id));
  const v = (k, i) => clamp(b ? b[k] + p.ovr - b.ovr : Math.round(p.ovr + OFF[p.pos[0]][i] + r() * 5 - 2.5), 6, 95);
  p.att = v('att', 0);
  p.mid = v('mid', 1);
  p.def = v('def', 2);
  p.gk = p.pos[0] === 'GK' ? p.ovr : 9;
  p.sta = b ? b.sta : clamp(Math.round(80 + r.norm() * 5 - Math.max(0, p.age - 30) * 1.5), 58, 94);
  p.inj = b ? b.inj : clamp(Math.round(27 + r.norm() * 8 + Math.max(0, p.age - 30) * 1.5), 10, 70);
  if (p.id >= 700000) p.un = ['nationality'];
  if (p.id >= 900000) p.gen = 1;
  p.c = p.c0 = p.cs = club;
  p.s = { min: 0, g: 0, a: 0, cs: 0, y: 0, r: 0, rs: 0, rn: 0, mom: 0 };
  p.fit = 100;
  p.form = 0;
  p.mor = 65;
  p.val = worth(p);
  p.pot = +pot || potential(p);
  p.far = 1;
  return p;
}

// --- a league as a new game needs it --------------------------------------------
const made = {};
/** The same shape as league.json, for any division you can play in. */
export function leagueData(k = 'pl') {
  if (k === 'pl') return PL;
  if (made[k]) return made[k];
  const clubs = W.clubs.filter((c) => c.lg === k).map((c) => ({ ...c }));
  const { last, rows } = W.fx[k];
  const fixtures = rows.map(([r, d, h, a, x, y]) => ({ r, d, h, a, ...(x === undefined ? {} : { s: [x, y] }) }));
  const players = clubs.flatMap((c) =>
    W.sq[c.id].split('\n').map((row) => {
      const p = unpack(row, c.id, W.nats);
      delete p.far;
      return p;
    }),
  );
  const lv = clubs.map((c) => {
    c.lv = teamRating(
      players.filter((p) => p.c === c.id),
      '4-3-3',
    );
    return c.lv;
  });
  const base = lv.reduce((a, b) => a + b, 0) / lv.length;
  for (const c of clubs) {
    // real goals so far, pulled towards the average, stand in for expected goals
    const l = fixtures.filter((f) => f.s && (f.h === c.id || f.a === c.id));
    const g = l.reduce((t, f) => t + (f.h === c.id ? f.s[0] - f.s[1] : f.s[1] - f.s[0]), 0) / (l.length + 8);
    c.xg = [+(1.3 + g / 2).toFixed(2), +(1.3 - g / 2).toFixed(2)];
    c.rb = +base.toFixed(1);
    delete c.lv;
  }
  return (made[k] = { ver: W.ver, asOf: PL.asOf, lastRound: last, div: k, clubs, players, fixtures });
}
let all = null;
/** Every club and player at the start of the game, in every league: {clubs: Map, players: Map, by: {club: [players]}}. */
export function everyone() {
  if (all) return all;
  all = { clubs: new Map(), players: new Map(), by: {} };
  const add = (c, l) => {
    all.clubs.set(c.id, c);
    all.by[c.id] = l;
    for (const p of l) all.players.set(p.id, p);
  };
  for (const k of PLAYABLE) {
    const D = leagueData(k);
    for (const c of D.clubs) {
      add(
        c.lg ? c : { ...c, lg: k },
        D.players.filter((p) => p.c === c.id),
      );
    }
  }
  for (const c of W.clubs) {
    if (all.clubs.has(c.id)) continue;
    add(
      c,
      W.sq[c.id].split('\n').map((row) => {
        const p = unpack(row, c.id, W.nats);
        delete p.far;
        return p;
      }),
    );
  }
  return all;
}
/** League names with the country, for lists where they stand side by side. */
export const leagueList = () =>
  Object.entries(LEAGUES).map(([k, n]) => [
    k,
    n + ({ es: ' (Spain)', fr: ' (France)', it: ' (Italy)', de: ' (Germany)' }[k] || ''),
  ]);
export const worldNotes = () => ({
  notes: W.notes,
  sources: W.sources,
  clubs: W.clubs,
  players: Object.values(W.sq).reduce((t, s) => t + s.split('\n').length, 0),
});

// --- the rest of the world in a save ----------------------------------------------
const bare = ({ name, short, id, c1, c2, std, cap, mgr, badge }, lg) => ({
  name,
  short: short || id.slice(-3).toUpperCase(),
  c1,
  c2,
  lg,
  ...(std ? { std } : {}),
  ...(cap ? { cap } : {}),
  ...(mgr ? { mgr } : {}),
  ...(badge ? { badge } : {}),
});
export { bare };
/** Give a game its surroundings: every club that is not in its league. Works for new games and for older saves. */
export function addWorld(G, today = false) {
  const years = G.car?.year || 0;
  const taken = new Set(G.order.map((id) => G.clubs[id].name));
  if (G.gone && !G.take) taken.add(G.gone.name);
  // clubs that dropped out of an older save's league are still there, with the players they kept
  const left = new Set(Object.values(G.players).map((p) => (p.c === 'OUT' ? p.xo || p.c0 : '')));
  for (const c of G.car?.pool || []) if (left.has(c.id)) taken.add(c.name);
  const w = { nats: W.nats.slice(), clubs: {}, sq: {}, res: {} };
  const put = (c, lg, rows) => {
    w.clubs[c.id] = bare(c, lg);
    if (years) {
      rows = rows.flatMap((x) => {
        const p = unpack(x, c.id, w.nats);
        const r = rng(hash('years', p.id));
        for (let y = 0; y < years; y++) if (!older(p, 1, r, 0.7, DIV[lg]?.old || 60)) return [];
        return [pack(p, w.nats)];
      });
    }
    w.sq[c.id] = rows.join('\n');
  };
  for (const c of W.clubs) if (!taken.has(c.name)) put(c, c.lg, W.sq[c.id].split('\n'));
  if (divKey(G) !== 'pl') {
    for (const c of PL.clubs) {
      put(
        c,
        'pl',
        PL.players.filter((p) => p.c === c.id).map((p) => pack({ ...p, pot: '' }, w.nats)),
      );
    }
  }
  G.w = w;
  const first = !years && (G.car?.season || 1) === 1;
  for (const k of PLAYABLE) {
    if (k === divKey(G)) continue;
    const D = leagueData(k);
    const have = Object.keys(w.clubs).filter((id) => w.clubs[id].lg === k);
    // an older save may have taken clubs out of this division: others step up so that it is complete
    if (have.length < DIV[k].size) {
      const spare = Object.keys(w.clubs).filter((id) => w.clubs[id].lg === DIV[k].below);
      while (have.length < DIV[k].size && spare.length) {
        const id = spare.shift();
        w.clubs[id].lg = k;
        have.push(id);
      }
    }
    const ids = D.clubs.map((c) => c.id);
    const free = have.filter((id) => !ids.includes(id));
    const seat = ids.map((id) => (have.includes(id) ? id : free.shift()));
    w.res[k] = squash(D.fixtures, ids, seat, first && today ? D.lastRound : 0, years);
  }
  Object.defineProperty(G, 'far', { value: null, enumerable: false, configurable: true, writable: true });
  linkFar(G);
  playDivs(G);
}
/** One year on. False when the player retires. */
export function older(p, years, r, played, old) {
  p.age += years;
  const room = p.pot - p.ovr;
  let d = 0;
  if (p.age >= 32) d = -Math.round((p.age - 31) * 0.45 + r() * 1.2 - 0.3);
  else if (room > 0) d = Math.round(room * (0.16 + 0.2 * played) * (0.7 + r() * 0.7));
  p.ovr = clamp(p.ovr + d, 45, 95);
  return !((p.age >= 36 && r() < (p.age - 34) * 0.24) || p.age >= 41 || (p.age > 33 && p.ovr < old));
}

// --- making them findable ------------------------------------------------------------
const tac = (id) => {
  const r = rng(hash('style', id));
  return { ment: 0, press: r.int(3), tempo: r.int(3), focus: r.int(3) };
};
/** Clubs and players outside your league, ready to be looked up. Rebuilt from G.w whenever that changes. */
export function linkFar(G) {
  if (!G.w) return null;
  if (G.far?.w === G.w) return G.far;
  const far = { w: G.w, clubs: {}, sq: {}, list: [], by: {} };
  for (const id in G.w.clubs) {
    const c = G.w.clubs[id];
    const l = (far.sq[id] = G.w.sq[id] ? G.w.sq[id].split('\n').map((x) => unpack(x, id, G.w.nats)) : []);
    for (const p of l) {
      far.list.push(p);
      far.by[p.id] = p;
    }
    let f;
    let v;
    far.clubs[id] = {
      id,
      ...c,
      std: c.std || `${c.name}’s ground`,
      mgr: c.mgr && !/^Vacant/.test(c.mgr) ? c.mgr : 'their manager',
      adj: 0,
      guest: 1,
      tac: tac(id),
      get formation() {
        return (f ||= bestFormation(l));
      },
      /** Strength of the best team, on the same scale as the clubs in your league. */
      get lv() {
        return (v ||= teamRating(l, this.formation));
      },
    };
  }
  Object.defineProperty(G, 'far', { value: far, enumerable: false, configurable: true, writable: true });
  return far;
}
/** Players of clubs outside your league who have not joined anyone in it. */
export const farPlayers = (G) => (G.far ? G.far.list.filter((p) => !Object.hasOwn(G.players, p.id)) : []);
/** A player from outside becomes a full member of the league. */
export function bring(G, p) {
  if (!p.far) return p;
  const q = { ...p, pos: p.pos.slice(), s: { ...p.s } };
  delete q.far;
  G.players[q.id] = q;
  G.plist.push(q);
  G.sq = {};
  return q;
}

// --- results in the divisions you are not in -------------------------------------------
const A0 = 65;
const ch = (n) => String.fromCharCode(A0 + n);
const shift = (d, years) =>
  new Date(Date.parse(d.slice(0, 10) + 'T12:00:00Z') + 364 * years * 864e5).toISOString().slice(0, 10);
/** A whole season as short text: four characters a match, home club, away club, goals, goals. */
export function squash(fixtures, ids, seat, real, years) {
  const d = [];
  const m = [];
  for (const f of fixtures) {
    const i = f.r - 1;
    const day = f.d.slice(0, 10);
    if (!d[i] || day < d[i]) d[i] = day;
    const s = f.s || f.sc;
    m[i] =
      (m[i] || '') +
      ch(ids.indexOf(f.h)) +
      ch(ids.indexOf(f.a)) +
      (f.r <= real && s ? s.map((x) => Math.min(9, x)).join('') : '--');
  }
  return { ids: seat, d: d.map((x) => shift(x, years)), m, real };
}
/** Play every match that is still open, from the strength of the squads. The same seed gives the same season. */
export function playDivs(G) {
  for (const k in G.w.res) {
    const q = G.w.res[k];
    const r = rng(hash(G.seed, 'div', k, G.car?.season || 1));
    const lv = q.ids.map((id) => (G.far.clubs[id]?.lv || 66) + r.norm() * 1.3);
    q.m = q.m.map((day, i) =>
      day.replace(/(.)(.)(..)/g, (t, h, a, s) => {
        if (s !== '--' && (i < q.real || !q.done)) return t;
        const d = lv[h.charCodeAt(0) - A0] - lv[a.charCodeAt(0) - A0];
        return h + a + Math.min(9, r.pois(1.45 * Math.exp(d * 0.05))) + Math.min(9, r.pois(1.15 * Math.exp(-d * 0.05)));
      }),
    );
    q.done = 1;
  }
}
/** How many matchdays another division has played by now. */
export function played(G, k) {
  const q = G.w.res[k];
  if (G.over || G.round > lastMd(G)) return q.d.length;
  const now = roundDate(G, G.round).slice(0, 10);
  let n = 0;
  while (n < q.d.length && q.d[n] < now) n++;
  return Math.max(n, q.real);
}
export function divTable(G, k, to) {
  if (k === divKey(G)) return table(G);
  const upTo = to ?? played(G, k);
  const q = G.w.res[k];
  const T = q.ids.map((id) => ({ id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }));
  const fx = [];
  q.m.slice(0, upTo).forEach((day, i) => {
    for (let j = 0; j < day.length; j += 4) {
      const h = T[day.charCodeAt(j) - A0];
      const a = T[day.charCodeAt(j + 1) - A0];
      const x = +day[j + 2];
      const y = +day[j + 3];
      fx.push({ r: i + 1, h: h.id, a: a.id, sc: [x, y] });
      for (const [t, f, g] of [
        [h, x, y],
        [a, y, x],
      ]) {
        const z = f > g ? 'w' : f === g ? 'd' : 'l';
        t.p++;
        t[z]++;
        t.gf += f;
        t.ga += g;
        t.pts += { w: 3, d: 1, l: 0 }[z];
        t.form.push(z.toUpperCase());
      }
    }
  });
  return sortTable(T, fx, 99);
}
/** Who comes through the play-offs in a division you are not in. */
export function playOffWinner(G, k, ranked) {
  const r = rng(hash(G.seed, 'po', k, G.car.season));
  const lv = (id) => G.far.clubs[id]?.lv || 66;
  const tie = (a, b, edge = 0.6) => (r() < 1 / (1 + Math.exp(-(lv(a) - lv(b) + edge) * 0.22)) ? a : b);
  const p = ranked.slice(DIV[k].up, DIV[k].po);
  if (p.length === 6) p.splice(2, 4, tie(p[2], p[5]), tie(p[3], p[4]));
  return tie(tie(p[0], p[3]), tie(p[1], p[2]), 0);
}
/** Final positions everywhere in England, best first, and who won promotion. */
export function finalRanks(G) {
  const rank = {};
  const up = {};
  for (const k of PLAYABLE) {
    rank[k] = divTable(G, k, 99).map((t) => t.id);
    if (!DIV[k].up) continue;
    const w = k === divKey(G) ? G.cups?.po?.win : playOffWinner(G, k, rank[k]);
    up[k] = [...rank[k].slice(0, DIV[k].up), w || rank[k][DIV[k].up]];
  }
  const r = rng(hash(G.seed, 'l2', G.car.season));
  rank.l2 = Object.keys(G.far.clubs)
    .filter((id) => G.far.clubs[id].lg === 'l2')
    .map((id) => [id, G.far.clubs[id].lv + r.norm() * 1.4])
    .sort((a, b) => b[1] - a[1])
    .map((x) => x[0]);
  up.l2 = rank.l2.slice(0, DIV.l1.drop);
  return { rank, up };
}
/** English clubs outside your league, highest division first, then by strength. */
export function englishFar(G, ks = ['pl', 'ch', 'l1', 'l2']) {
  return ks.flatMap((k) =>
    Object.values(G.far.clubs)
      .filter((c) => c.lg === k)
      .sort((a, b) => b.lv - a.lv),
  );
}
export const strengthOf = (G, id) =>
  G.order.includes(id) ? teamRating(squadOf(G, id), G.clubs[id].formation) : G.far.clubs[id].lv;
