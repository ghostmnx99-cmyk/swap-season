// Set pieces you design yourself: who takes them, where the ball goes and who runs where. And the aim of a direct
// free kick: you choose the spot, and how close he gets to it depends on the taker.
import { air, dead, run } from './moments.js';

const cl = (v, a, b) => Math.max(a, Math.min(b, v));
/** Zones for a corner from the left, in percent across the pitch and metres from the goal line. Mirrored for the right. */
export const ZONES = {
  near: ['Near post', 45, 4.5],
  mid: ['In front of the goalkeeper', 50.5, 4],
  far: ['Far post', 57, 5.5],
  spot: ['Penalty spot', 50, 11],
  edge: ['Edge of the area', 50, 19],
  back: ['Stay back', 50, 40],
};
export const ORDER = ['near', 'mid', 'far', 'spot', 'edge', 'back'];
export const TARGETS = ['near', 'mid', 'far', 'spot', 'edge'];
/** What each target asks for. */
const SKILL = {
  near: (p) => air(p) * 0.6 + run(p) * 0.4,
  mid: (p) => air(p),
  far: (p) => air(p),
  spot: (p) => air(p) * 0.5 + p.att * 0.5,
  edge: (p) => p.att,
};
export const skillName = {
  near: 'in the air and quick',
  mid: 'in the air',
  far: 'in the air',
  spot: 'in the air and finishing',
  edge: 'shooting',
};
export const skill = (z, p) => Math.round((SKILL[z] || air)(p));
export const KINDS = { cor: 'Corners', fk: 'Free kicks from wide' };
export const READY = {
  near: ['Near-post run', 'Two men attack the near post while the rest drag defenders away.'],
  crowd: ['Crowd the goalkeeper', 'Three players around him and the ball on top of them.'],
  far: ['Big men at the back', 'Your best headers wait at the far post.'],
  edge: ['Pull it back', 'Everyone runs in, the ball goes to the edge.'],
};
const SHAPES = {
  near: ['near', { near: 3, mid: 1, far: 2, edge: 1 }],
  crowd: ['mid', { mid: 3, near: 1, far: 1, spot: 1, edge: 1 }],
  far: ['far', { far: 3, near: 1, mid: 1, spot: 1, edge: 1 }],
  edge: ['edge', { edge: 2, near: 1, mid: 2, far: 2 }],
};
/** Build one of the ready-made routines from the players on the pitch. */
export function ready(k, players, tk) {
  const [to, n] = SHAPES[k];
  const l = players.filter((p) => p.pos[0] !== 'GK' && p.id !== tk);
  const p = {};
  const left = new Set(l);
  for (const z of [to, ...Object.keys(n).filter((x) => x !== to)]) {
    [...left]
      .sort((a, b) => skill(z, b) - skill(z, a))
      .slice(0, n[z])
      .forEach((x) => {
        p[x.id] = z;
        left.delete(x);
      });
  }
  for (const x of left) p[x.id] = 'back';
  return { to, p };
}
export const taker = (players, id) =>
  players.find((p) => p.id === id) || players.filter((p) => p.pos[0] !== 'GK').sort((a, b) => dead(b) - dead(a))[0];
/** Your routine for the players who are on now. Anyone without a job stays back; a missing routine is filled in. */
export function routine(sp, kind, players) {
  const tk = taker(players, sp?.[kind]?.tk);
  const q = sp?.[kind]?.p ? sp[kind] : ready('far', players, tk?.id);
  const p = {};
  for (const x of players) if (x.pos[0] !== 'GK' && x.id !== tk?.id) p[x.id] = q.p[x.id] || 'back';
  return { to: q.to, p, tk };
}
/** How good a routine is with these players: a chance of scoring, and the reasons in words. */
export function rate(rt, players, seen = 0) {
  const by = Object.fromEntries(ORDER.map((z) => [z, []]));
  for (const x of players) if (rt.p[x.id]) by[rt.p[x.id]].push(x);
  const T = by[rt.to].sort((a, b) => skill(rt.to, b) - skill(rt.to, a));
  const why = [];
  const who = T[0] || null;
  if (!who) return { x: 0.02, who: null, why: [['Nobody is running to where the ball goes.', -1]] };
  const s = skill(rt.to, who);
  let x = 0.068 + (s - 78) * 0.0034;
  why.push([`${who.n} attacks the ball (${s} ${skillName[rt.to]}).`, s >= 78 ? 1 : s < 70 ? -1 : 0]);
  if (T.length > 1) {
    x += Math.min(0.024, (T.length - 1) * 0.013);
    why.push([`${T.length} players attack the same spot.`, 1]);
  }
  if (T.length > 4) {
    x -= 0.02;
    why.push(['They are getting in each other’s way.', -1]);
  }
  const d = ['near', 'mid', 'far', 'spot'].filter((z) => z !== rt.to && by[z].length).length;
  if (d >= 2) {
    x += 0.016;
    why.push(['Runs to other places pull defenders away.', 1]);
  } else if (!d) {
    x -= 0.018;
    why.push(['No other runs, so everyone can see where it is going.', -1]);
  }
  if (rt.to !== 'mid' && rt.to !== 'edge' && by.mid.length) {
    x += 0.01;
    why.push(['Someone stands in the goalkeeper’s way.', 1]);
  }
  if (rt.to !== 'edge' && by.edge.length) {
    x += 0.007;
    why.push(['Someone is on the edge for the loose ball.', 1]);
  }
  const t = dead(rt.tk);
  x += (t - 76) * 0.0014;
  why.push([`${rt.tk.n} delivers it (${t} with a dead ball).`, t >= 80 ? 1 : t < 68 ? -1 : 0]);
  if (by.back.length < 2) {
    why.push([
      by.back.length
        ? 'Only one man stays back, so a break could hurt you.'
        : 'Nobody stays back. A break could hurt you badly.',
      -1,
    ]);
  }
  if (seen >= 5) {
    x -= 0.022;
    why.push(['You have used this one a lot. Defences are waiting for it.', -1]);
  }
  return {
    x: +cl(x, 0.015, 0.24).toFixed(3),
    who,
    why,
    risk: by.back.length < 2 ? (by.back.length ? 0.018 : 0.045) : 0,
  };
}
/** Where the shot comes from, for the match engine and the clip. side: 1 for a ball from the left. */
export function shotAt(rt, kind, left) {
  const [, x, y] = ZONES[rt.to];
  const m = (v) => (left ? v : 100 - v);
  return {
    x: m(x),
    y,
    b: rt.to === 'edge' ? 'r' : 'h',
    ax: m(kind === 'cor' ? 1 : 13),
    ay: kind === 'cor' ? 0.4 : 17,
    k: kind === 'cor' ? 'corner' : 'fk',
    rt: Object.entries(rt.p).map(([id, z]) => [+id, z]),
  };
}

// --- the aim of a direct free kick ------------------------------------------
/** How far from his aim a taker usually is, in metres. */
export const spread = (p) => cl(1.3 - (dead(p) - 60) * 0.021, 0.5, 1.6);
/** The wall and the goalkeeper for a free kick from x (percent). open: a badly lined-up wall and an unsighted goalkeeper. */
export const setup = (x, open) => {
  const s = x < 50 ? -1 : 1;
  return { s, wall: open ? [0.3, 0.82] : [-0.02, 0.86], keep: -s * (open ? 0.1 : 0.2), open: !!open };
};
/** Chance that a ball arriving at this spot goes in. gx −1 to 1 between the posts, gz 0 to 1 up to the bar. */
export function beats(gx, gz, q, gk) {
  if (Math.abs(gx) > 1 || gz > 1) return { in: 0, wall: 0 };
  const z = Math.max(0, gz);
  // the wall covers one side of the goal, up to a height
  const a = gx * q.s;
  const wall = a > q.wall[0] && a < q.wall[1] + 0.1 ? cl((0.74 - z) / 0.2, 0, 1) * (q.open ? 0.5 : 0.84) : 0.02;
  const dm = Math.hypot((gx - q.keep) * 3.66, (z * 2.44 - 0.95) * 1.15);
  const reach = 3.35 + (gk - 80) * 0.014 - (q.open ? 0.35 : 0);
  const save = cl(1 - (dm - reach + 1.25) / 2.4, 0.38, 0.985);
  return { in: (1 - wall) * (1 - save) * (q.open ? 0.95 : 0.75), wall };
}
/** The chance of scoring when he aims here, before he hits it. */
export function chanceAt(gx, gz, tk, q, gk) {
  const sd = spread(tk);
  let t = 0;
  let w = 0;
  for (let i = -6; i <= 6; i++) {
    for (let j = -6; j <= 6; j++) {
      const k = Math.exp(-(i * i + j * j) / 12.5);
      w += k;
      t += k * beats(gx + (i / 2.5) * (sd / 3.66), Math.max(0, gz + (j / 2.5) * (sd / 2.44) * 0.85), q, gk).in;
    }
  }
  return t / w;
}
/** Hit it. Returns where it went and what happened. */
export function strike(gx, gz, tk, q, gk, r) {
  const sd = spread(tk);
  const x = gx + (r.norm() * sd) / 3.66;
  const z = Math.max(0.02, gz + ((r.norm() * sd) / 2.44) * 0.85);
  const u = r();
  const b = beats(x, z, q, gk);
  let o;
  if (Math.abs(Math.abs(x) - 1.02) < 0.03 && z < 1.03) o = 'post';
  else if (z > 1) o = z < 1.05 && Math.abs(x) < 1 ? 'post' : 'over';
  else if (Math.abs(x) > 1) o = 'wide';
  else o = u < b.wall ? 'block' : u < b.wall + b.in ? 'goal' : 'save';
  const off = Math.hypot((x - gx) * 3.66, (z - gz) * 2.44);
  return { x: +cl(x, -1.9, 1.9).toFixed(2), z: +cl(z, 0.02, 1.9).toFixed(2), o, off: +off.toFixed(1) };
}
export const spotName = (gx, gz) =>
  `${gz > 0.62 ? 'top' : gz < 0.32 ? 'bottom' : 'middle'} ${Math.abs(gx) < 0.28 ? 'centre' : gx < 0 ? 'left' : 'right'}`;
/** How often lately the same routine has been used. */
export const used = (G, kind, to) => (G?.mg.rt || []).filter((x) => x === kind + to).length;
