// Close-up clips of chances and goals, seen from behind the attack. The shot, its place, the assist, the
// result and where it hit the goal come from the match record. The passes before the assist are illustrated.
import { rng, hash } from './rng.js';
import { look, head } from './looks.js';
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const far = (a, b) => {
  const x = rgb(a);
  const y = rgb(b);
  return Math.hypot(...x.map((v, i) => v - y[i]));
};
export const kits = (h, a) => {
  const o = [a.c1, a.c2, '#ffffff', '#1b1f2a'].find((c) => far(c, h.c1) > 130 && far(c, '#2a734c') > 70) || '#ffffff';
  return [
    { f: h.c1, r: h.c2 },
    { f: o, r: o === a.c1 ? a.c2 : a.c1 },
  ];
};
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const ez = (t) => t * t * (3 - 2 * t);
/** Metres across from the middle (minus is the side the ball comes from) and out from the goal line. */
const RUNS = { near: [-3.6, 4.6], mid: [0.4, 3.4], far: [4.6, 5.4], spot: [0, 11], edge: [0, 19], back: [0, 39] };
const POSN = {
  GK: [50, 4],
  CB: [50, 22, 17],
  RB: [84, 30, 6],
  LB: [16, 30, 6],
  DM: [50, 42, 13],
  CM: [50, 52, 15],
  AM: [50, 68, 15],
  RW: [84, 76, 6],
  LW: [16, 76, 6],
  ST: [50, 87, 12],
};
/** {l, att, def: [{id, n, slot}], kit: [att, def], name, min, og, seed} -> a timed script in metres: x across, d from the goal line, z up. */
export function script(c) {
  const { l, og } = c;
  const r = rng(hash(c.seed, l.m, l.p, l.x));
  const pl = new Map();
  const K = {};
  const seg = [];
  const add = (p, t) => {
    if (pl.has(p.id)) return;
    pl.set(p.id, { ...p, t });
  };
  c.att.forEach((p) => add(p, 0));
  c.def.forEach((p) => add(p, 1));
  for (const [id, n] of [
    [l.p, c.pn],
    [l.a, c.an],
  ]) {
    if (id && !pl.has(id)) add({ id, n: n || '', slot: 'ST' }, og && id === l.p ? 1 : 0);
  }
  const base = new Map();
  for (const t of [0, 1]) {
    const g = {};
    for (const p of pl.values()) if (p.t === t) (g[p.slot] ||= []).push(p);
    for (const s in g) {
      g[s].forEach((p, i) => {
        const [x, y, w = 0] = POSN[s] || POSN.CM;
        const X = x + (i - (g[s].length - 1) / 2) * w * 2;
        base.set(
          p.id,
          t
            ? { x: (100 - X) * 0.68, d: s === 'GK' ? 1.8 : 5 + y * 0.4 }
            : { x: X * 0.68, d: s === 'GK' ? 96 : 60 - y * 0.5 },
        );
      });
    }
  }
  const S = { x: l.x * 0.68, d: l.y };
  const pen = l.k === 'pen';
  const A = l.a && l.ax != null && pl.has(l.a) ? { id: l.a, x: l.ax * 0.68, d: l.ay } : null;
  const key = (id, t, x, d) => (K[id] ||= []).push([t, cl(x, 0.5, 67.5), d]);
  const tx = 34 + l.gx * 3.66;
  const tz = cl(l.gz, 0.05, 2) * 2.44;
  const kind = l.k;
  const corner = kind === 'corner';
  const fk = kind === 'fk';
  const dead = corner || fk;
  const brk = kind === 'break';
  if (brk) {
    let n = 0;
    for (const p of pl.values()) {
      if (p.slot !== 'GK' && p.id !== l.p && p.id !== l.a) {
        const b = base.get(p.id);
        if (p.t ? p.slot !== 'CB' : n++ > 1) b.d += p.t ? 26 : 20;
      }
    }
  }
  const field = [...pl.values()].filter((p) => !p.t && p.slot !== 'GK');
  const touches = [];
  let t = pen ? 900 : dead ? 1000 : 250;
  if (dead) {
    if (A) touches.push(A);
  } else if (!pen) {
    const n = 2 + r.int(2) + (A ? 0 : 1);
    const end = A || S;
    const d0 = cl(end.d + 24 + r() * 10, 26, 56);
    let last = null;
    const free = field.filter((p) => p.id !== l.p && p.id !== l.a);
    for (let k = 0; k < n; k++) {
      const d = mix(d0, end.d + 9, n > 1 ? (k / (n - 1)) * 0.9 : 0);
      const pick = free
        .filter((p) => p.id !== last)
        .map((p) => {
          const b = base.get(p.id);
          return [p, Math.abs(b.d - d) + Math.abs(b.x - end.x) * 0.25 + r() * 11];
        })
        .sort((a, b) => a[1] - b[1])[0];
      if (!pick) break;
      const b = base.get(pick[0].id);
      last = pick[0].id;
      touches.push({ id: last, x: cl(b.x + (end.x - b.x) * 0.2 + (r() - 0.5) * 8, 3, 65), d });
    }
    if (og && touches.length) {
      const w = touches[touches.length - 1];
      w.x = S.x > 34 ? 7 : 61;
      w.d = 9;
    }
    if (A) touches.push(A);
    if (!A && !og) touches.push({ id: l.p, x: cl(S.x + (r() - 0.5) * 9, 3, 65), d: S.d + 8 + r() * 5, dribble: 1 });
  }
  // the ball: carried, then passed, until the shot
  for (let k = 0; k < touches.length; k++) {
    const st = dead && k === 0;
    if (st) {
      seg.push({
        t0: 0,
        t1: t,
        a: { x: touches[0].x, d: touches[0].d - 0.4, z: 0.12 },
        b: { x: touches[0].x, d: touches[0].d - 0.4, z: 0.12 },
        h: 0,
      });
    }
    const a = touches[k];
    const b = touches[k + 1] || { id: l.p, ...S };
    const isLast = k === touches.length - 1;
    if (a.dribble) {
      key(a.id, t, a.x, a.d);
      const dt = 260 + Math.hypot(a.x - S.x, a.d - S.d) * 105;
      seg.push({ t0: t, t1: t + dt, by: a.id });
      t += dt;
      break;
    }
    const fin = a === A;
    const q = st || fin ? 0 : 1.5 + r() * 2.5;
    const dx = b.x - a.x;
    const dd = b.d - a.d;
    const L = Math.hypot(dx, dd) || 1;
    const o = { x: a.x + (dx / L) * q * 0.5, d: Math.max(1, a.d - q) };
    const ct = fin ? 220 : 320 + q * 100;
    if (st) {
      const w = corner ? (a.x < 34 ? -2.5 : 2.5) : 1.5;
      key(a.id, 0, a.x + w, a.d + 3);
      key(a.id, t - 450, a.x + w, a.d + 3);
      key(a.id, t, a.x + w * 0.15, a.d + 0.3);
    } else {
      key(a.id, t, a.x, a.d);
      key(a.id, t + ct, o.x, o.d);
      seg.push({ t0: t, t1: t + ct, by: a.id });
      t += ct;
    }
    const len = Math.hypot(b.x - o.x, b.d - o.d);
    const air = isLast && (l.b === 'h' || corner || (og && len > 14)) ? 2.5 + len * 0.06 : len > 24 ? 2.2 : 0;
    const pt = 280 + len * 23;
    seg.push({
      t0: t,
      t1: t + pt,
      a: { x: o.x, d: o.d - 0.4, z: 0.12 },
      b: { x: b.x, d: b.d - 0.4, z: isLast && l.b === 'h' ? 1.9 : 0.12 },
      h: air,
      to: b.id,
      from: a.id,
    });
    t += pt;
  }
  const direct = fk && !A;
  if (direct) {
    t = 1300;
    key(l.p, 0, S.x + 1.8, S.d + 5);
    key(l.p, t - 600, S.x + 1.8, S.d + 5);
    seg.push({ t0: 0, t1: t, a: { x: S.x, d: S.d - 0.4, z: 0.12 }, b: { x: S.x, d: S.d - 0.4, z: 0.12 }, h: 0 });
  }
  if (pen) {
    key(l.p, 0, S.x + 1.5, S.d + 5);
    key(l.p, t - 500, S.x + 1.5, S.d + 5);
    seg.push({ t0: 0, t1: t, a: { x: 34, d: 11, z: 0.12 }, b: { x: 34, d: 11, z: 0.12 }, h: 0 });
  }
  key(l.p, t, S.x, S.d + (pen ? 0.5 : 0));
  const ts = t;
  const z0 = l.b === 'h' ? 1.9 : 0.12;
  const from = { x: S.x, d: Math.max(0.6, S.d - 0.4), z: z0 };
  const goal = l.o === 'goal';
  const bend = direct ? 2.5 : 0;
  const dur = (260 + S.d * 21) * (goal ? 1.45 : 1.15);
  let th = ts + dur;
  if (l.o === 'block') {
    const u = Math.min(0.45, 2.2 / Math.max(3, S.d));
    th = ts + Math.max(110, dur * u);
    const B = { x: mix(S.x, tx, u), d: mix(S.d, 0, u), z: 0.5 };
    seg.push(
      { t0: ts, t1: th, a: from, b: B, h: 0, shot: 1 },
      { t0: th, t1: th + 900, a: B, b: { x: B.x + (r() < 0.5 ? -8 : 8), d: B.d + 4, z: 0.12 }, h: 1.4 },
    );
  } else if (l.o === 'save') {
    const B = { x: tx, d: 0.9, z: Math.max(0.16, Math.min(tz, 2.2)) };
    const hold = r() < 0.45;
    seg.push({ t0: ts, t1: th, a: from, b: B, h: bend || 0.25, shot: 1 });
    seg.push(
      hold
        ? { t0: th, t1: th + 900, a: B, b: { x: B.x, d: 1.1, z: 0.4 }, h: 0 }
        : { t0: th, t1: th + 850, a: B, b: { x: tx + (tx < 34 ? -8 : 8), d: 5 + r() * 4, z: 0.12 }, h: 0.9 },
    );
  } else if (l.o === 'post') {
    const B = { x: tx < 34 ? 30.34 : 37.66, d: 0, z: Math.min(tz, 2.2) };
    seg.push(
      { t0: ts, t1: th, a: from, b: B, h: bend || 0.2, shot: 1 },
      { t0: th, t1: th + 900, a: B, b: { x: tx + (tx < 34 ? -7 : 5), d: 9, z: 0.12 }, h: 1 },
    );
  } else if (goal) {
    const G = { x: tx, d: 0, z: Math.max(0.13, tz) };
    const N = { x: 34 + (tx - 34) * 1.02, d: -1.75, z: tz * 0.85 };
    seg.push(
      { t0: ts, t1: th, a: from, b: G, h: bend || (S.d > 18 ? 0.7 : 0.15), shot: 1 },
      { t0: th, t1: th + 130, a: G, b: N, h: 0 },
      { t0: th + 130, t1: th + 560, a: N, b: { x: N.x, d: -1.2, z: 0.12 }, h: 0 },
    );
  } else {
    seg.push(
      { t0: ts, t1: th, a: from, b: { x: tx, d: 0, z: tz }, h: bend || 0.3, shot: 1 },
      {
        t0: th,
        t1: th + 420,
        a: { x: tx, d: 0, z: tz },
        b: { x: tx + (tx - S.x) * 0.3, d: -6.5, z: l.o === 'over' ? tz + 1 : 0.6 },
        h: 0,
      },
    );
  }
  const T = th + (goal ? 2500 : 1150);
  const near = (pt, t2, not) =>
    [...pl.values()]
      .filter((p) => p.t === t2 && p.slot !== 'GK' && !not.has(p.id))
      .sort((a, b) => {
        const x = base.get(a.id);
        const y = base.get(b.id);
        return Math.hypot(x.x - pt.x, x.d - pt.d) - Math.hypot(y.x - pt.x, y.d - pt.d);
      });
  let blocker = null;
  /** Corners and free kicks: a full box, runners on the edge, and a wall if the ball is in front of goal. */
  function crowd() {
    const bx = A ? A.x : S.x;
    const bd = A ? A.d : S.d;
    const wall = fk && bd < 32 && Math.abs(bx - 34) < 18;
    const sg = bx < 34 ? 1 : -1;
    const gx = 34 - bx;
    const L = Math.hypot(gx, bd);
    const rest = (tm) =>
      [...pl.values()]
        .filter((p) => p.t === tm && p.slot !== 'GK' && !K[p.id] && !marked.has(p.id))
        .sort((a, b) => base.get(a.id).d - base.get(b.id).d);
    const put = (p, x, d, x1, d1) => {
      K[p.id] = [
        [0, x, d],
        [t - 1000, x, d],
        [ts, x1, d1],
        [T, x1 + (34 - x1) * 0.15, Math.max(3, d1 + (p.t ? 0 : 1))],
      ];
    };
    const D = rest(1);
    const At = rest(0);
    if (wall) {
      for (let i = 0; i < 4 && D.length > 4; i++) {
        const p = D.pop();
        const wx = bx + (gx / L) * 9.15 + (i - 1.5) * 0.62;
        const wd = bd - (bd / L) * 9.15;
        put(p, wx, wd, wx, wd);
        p.wall = 1;
      }
    }
    D.forEach((p, i) => {
      const x = 34 + (((i * 2.9) % 13) - 6) * sg;
      const d = 4 + ((i * 3.1) % 8);
      i > 7 ? put(p, 28 + i, 26, 30 + i * 0.8, 23) : put(p, x, d + 1, x + (S.x - x) * 0.25, Math.max(2.2, d - 0.4));
    });
    // your own routine: everyone runs where you sent him
    const job = new Map(l.rt || []);
    const side = bx < 34 ? 1 : -1;
    const run = {};
    At.forEach((p, i) => {
      const z = RUNS[job.get(p.id)];
      if (z) {
        const n = (run[job.get(p.id)] = (run[job.get(p.id)] || 0) + 1) - 1;
        const zx = 34 + side * (z[0] + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 1.5);
        const zd = z[1] + (n % 3) * 0.9;
        const back = zd > 30;
        // a run of a few metres, starting a little further out
        put(p, back ? zx : zx * 0.8 + 34 * 0.2, back ? zd : zd + 4 + (i % 3) * 0.7, zx, zd);
        return;
      }
      const x = 34 + (((i * 3.7) % 14) - 7) * sg;
      const d = 7 + ((i * 2.7) % 8);
      i > 4
        ? put(p, 20 + (i - 5) * 11, i > 6 ? 40 : 22, 24 + (i - 5) * 8, i > 6 ? 38 : 19)
        : put(p, x, d + 3, x + (S.x - x) * 0.2, d - 1);
    });
    const q = K[l.p];
    if (q && !direct && q[0][0] > 0) {
      q.unshift([0, S.x + (S.x < 34 ? 3 : -3), S.d + 5], [Math.max(1, ts - 1100), S.x + (S.x < 34 ? 3 : -3), S.d + 5]);
    }
  }
  // everyone else: attackers push up, defenders drop towards their goal and close down
  const marked = new Set();
  const mark = (pt, at, gap) => {
    const p = near(pt, 1, marked)[0];
    if (!p || (og && p.id === l.p)) return;
    marked.add(p.id);
    const gx = 34 - pt.x;
    const L = Math.hypot(gx, pt.d) || 1;
    key(p.id, at, pt.x + (gx / L) * gap + (r() - 0.5) * 1.4, Math.max(0.8, pt.d - (pt.d / L) * gap));
    return p;
  };
  if (l.o === 'block') {
    const B = seg.find((q) => q.shot).b;
    const p = near(B, 1, new Set(og ? [l.p] : []))[0];
    if (p) {
      marked.add(p.id);
      K[p.id] = [];
      key(p.id, ts, B.x + (r() < 0.5 ? -0.8 : 0.8), Math.max(0.5, B.d - 0.7));
      key(p.id, th, B.x, Math.max(0.4, B.d - 0.12));
      blocker = p.id;
    }
  }
  if (dead) crowd();
  else if (!pen) {
    if (l.o !== 'block') mark(S, ts, l.g > 0.3 ? -2.2 : 1.5 + l.g * 5);
    if (A) mark(A, seg.find((s) => s.to === l.p)?.t0 ?? ts - 500, 2.4);
    touches.slice(0, -1).forEach((q) => mark(q, K[q.id].at(-1)[0], 3.4));
  }
  const cx0 = touches[0]?.x ?? 34;
  let e = 0;
  let keeper = null;
  for (const p of pl.values()) {
    const b = base.get(p.id);
    const k = K[p.id];
    if (p.slot === 'GK') {
      if (p.t) {
        const sx = 34 + (pen ? 0 : cl((S.x - 34) * 0.2, -2.2, 2.2));
        K[p.id] = [
          [0, 34 + (cx0 - 34) * 0.06, pen ? 0.3 : 2.6],
          [ts - 60, sx, pen ? 0.3 : corner ? 1.1 : Math.min(2.3, S.d * 0.32)],
          [T, sx, pen ? 0.3 : 1.1],
        ];
        keeper = p;
        p.sx = sx;
      } else {
        K[p.id] = [
          [0, 34, 96],
          [T, 34, 96],
        ];
      }
      continue;
    }
    if (pen) {
      if (p.id !== l.p) {
        const a = e++ % 18;
        const x = 34 + (a - 8.5) * 2.5 + r();
        const d = 19.5 + Math.abs(a - 8.5) * -0.12 + r() * 2.5;
        K[p.id] = [
          [0, x, d],
          [ts, x, d - 0.3],
          [T, mix(x, 34, 0.2), d - 6],
        ];
        continue;
      }
    }
    const s = p.t ? 0.3 : 0.12;
    const x0 = b.x + (cx0 - 34) * s;
    const x1 = b.x + (S.x - 34) * s * 1.1 + (r() - 0.5) * 4;
    const d0 = b.d + (p.t ? 8 : 13);
    const d1 = p.t ? Math.max(3, b.d * 0.62) + r() * 3 : Math.max(6.5, b.d * 0.78 + r() * 4 - 2);
    if (!k) {
      K[p.id] = [
        [0, x0, d0],
        [ts, x1, d1],
        [T, x1 + (34 - x1) * 0.1, Math.max(4, d1 - 2)],
      ];
    } else {
      k.sort((a, z) => a[0] - z[0]);
      if (k[0][0] > 200) {
        const f = k[0];
        const lim = (f[0] / 1000) * 6.5;
        const ux = x0 - f[1];
        const ud = d0 - f[2];
        const L = Math.hypot(ux, ud) || 1;
        const m = Math.min(1, lim / L);
        k.unshift([0, f[1] + ux * m, f[2] + ud * m]);
      }
      const q = k[k.length - 1];
      if (q[0] < T - 200 && !(goal && p.id === l.p)) {
        const dt = (T - q[0]) / 1000;
        const go = p.t ? 2 : 4;
        k.push([T, q[1] + (34 - q[1]) * 0.12, Math.max(4.5, q[2] - Math.min(9, go * dt))]);
      }
    }
  }
  if (goal) {
    const h = og ? touches.at(-1)?.id : l.p;
    const k = K[h];
    if (k) {
      while (k.at(-1)[0] > ts + 10) k.pop();
      const q = k.at(-1);
      const cx = q[1] < 34 ? 13 : 55;
      k.push([th + 150, mix(q[1], cx, 0.08), Math.max(3, q[2] - 1.5)], [T, mix(q[1], cx, 0.75), 7.5]);
      pl.get(h).joy = th + 250;
      near({ x: q[1], d: q[2] }, 0, new Set([h]))
        .slice(0, 4)
        .forEach((p, i) => {
          const z = K[p.id];
          while (z.length > 1 && z.at(-1)[0] > th - 50) z.pop();
          const w = z.at(-1);
          z.push(
            [th + 100, w[1], Math.max(4, w[2] - 1)],
            (() => {
              const X = mix(q[1], cx, 0.75) + (cx < 34 ? 1.6 : -1.6) * (1 + i * 0.55);
              const D = 8.2 + i * 1.2;
              const m = Math.min(1, 14 / (Math.hypot(X - w[1], D - w[2]) || 1));
              return [T, mix(w[1], X, m), mix(w[2], D, m)];
            })(),
          );
          pl.get(p.id).joy = th + 500 + i * 120;
        });
    }
  }
  const out = { ...c, pl, K, seg, ts, th, T, S, blocker, keeper: keeper?.id ?? null, dur };
  if (keeper) out.gk = dive(out, keeper, r);
  tidy(out);
  return Object.assign(out, { end: { x: tx, d: 0, z: tz } });
}
// --- goalkeeper: his dive is worked out from the ball, so a goal always beats him and a save is always in his hands
const LEN = 1.86;
const REACH = 2.2;
/** Where the goalkeeper's body is at time t: feet (x, d, up), lean and, for a save, the point his hands go to. */
export function pose(s, t) {
  const g = s.gk;
  const [x, d] = at(s.K[s.keeper], t);
  if (!g || t <= g.t0) return { x, d, up: 0, rot: 0, reach: 0 };
  const u = ez(cl((t - g.t0) / (g.t1 - g.t0), 0, 1));
  const l = ez(cl((t - g.t1) / 380, 0, 1));
  const D = mix(d, g.d, u);
  return {
    x: mix(x, g.x, u),
    d: D,
    up: g.up * u * (1 - l),
    rot: mix(g.rot * u, Math.abs(g.rot) > 0.5 ? Math.sign(g.rot) * 1.5 : g.rot, l),
    reach: u,
    hands: g.hands
      ? g.hold && t > g.t1
        ? (({ x: X, z }) => ({ x: X, z }))(ballAt(s, t))
        : { x: g.hands.x, z: mix(g.hands.z, Math.min(g.hands.z, 0.5), l) }
      : null,
  };
}
/** Gap in metres between the ball and the goalkeeper (body and stretched arms) while the ball is near him. */
export function gap(s, t0 = s.ts, t1 = s.th) {
  let m = 99;
  for (let i = 0; i <= 40; i++) {
    const t = mix(t0, t1, i / 40);
    const b = ballAt(s, t);
    const k = pose(s, t);
    if (Math.abs(b.d - k.d) > 0.7) continue;
    const n = mix(LEN, REACH, k.reach * Math.min(1, Math.abs(k.rot)));
    const ex = Math.sin(k.rot) * n;
    const ez2 = Math.cos(k.rot) * n;
    const q = cl(((b.x - k.x) * ex + (b.z - k.up) * ez2) / (n * n), 0, 1);
    m = Math.min(m, Math.hypot(b.x - k.x - ex * q, b.z - k.up - ez2 * q));
  }
  return m;
}
/** The same gap as it looks on screen: the ball is projected from the camera on to the goalkeeper's plane, before and just after it crosses the line. */
export function seen(s) {
  let m = 99;
  for (let i = 0; i <= 40; i++) {
    const t = mix(s.ts + s.dur * 0.35, s.th + 220, i / 40);
    const b = ballAt(s, t);
    const k = pose(s, t);
    if (b.d - k.d > Math.min(2.6, s.S.d * 0.22)) continue;
    const cx = 34 + (b.x - 34) * 0.5;
    const cd = Math.max(0, b.d) * 0.84 + 17.5;
    const ch = 6.6 + Math.max(0, b.d) * 0.13;
    const u = (cd - k.d) / (cd - b.d);
    const X = cx + (b.x - cx) * u;
    const Z = ch + (b.z - ch) * u;
    const n = mix(LEN, REACH, k.reach * Math.min(1, Math.abs(k.rot)));
    const ex = Math.sin(k.rot) * n;
    const e2 = Math.cos(k.rot) * n;
    const q = cl(((X - k.x) * ex + (Z - k.up) * e2) / (n * n), 0, 1);
    m = Math.min(m, Math.hypot(X - k.x - ex * q, Z - k.up - e2 * q));
  }
  return m;
}
function dive(s, k, r) {
  const { l, ts, th, dur } = s;
  const E = s.seg.find((q) => q.shot).b;
  const sx = k.sx;
  const tx = E.x;
  const sd = Math.sign(tx - sx) || 1;
  const t0 = ts + dur * 0.22;
  if (l.o === 'block') return null;
  const G = (x, rot, up, o = {}) => ({ t0, t1: th, x, d: 0.9, rot, up, ...o });
  if (l.o === 'save') {
    const z = E.z;
    const far = Math.abs(tx - sx);
    const rot = sd * cl(Math.max((far - 0.25) / 1.7, z < 0.85 ? 1.2 : 0), 0, 1.35);
    const n = 1.78;
    const hold = s.seg.find((q) => q.t0 === s.th)?.h === 0;
    return G(tx - Math.sin(rot) * n, rot, Math.max(0, z - Math.cos(rot) * n), { hands: { x: tx, z }, hold });
  }
  // beaten: try the most natural reaction first and keep the first one that the ball clearly misses
  const want = l.dive ? { L: -1, C: 0, R: 1 }[l.dive] : null;
  const same = [
    [0.5, 1.25, 0.5],
    [0.35, 1.15, 0.25],
    [0.15, 1.2, 0.15],
    [0, 0.9, 0.1],
    [0.1, 1.25, 1.05],
    [0, 0.5, 0],
    [-0.3, 0.45, 0],
    [-0.7, 0.35, 0],
  ].map(([a, b, c]) => G(sx + sd * a, sd * b, c));
  const stay = [G(sx, 0, 0), G(sx - sd * 0.5, 0, 0), G(sx - sd * 1, -sd * 0.1, 0)];
  const wide = [1.2, -1.2, 1.8, -1.8, 2.4, -2.4].map((v) => G(sx + v, Math.sign(v) * 0.25, 0));
  const wrong = [G(sx - sd * 0.5, -sd * 1.2, 0.35), G(sx - sd * 1, -sd * 1.25, 0.3)];
  const late = r() < 0.3;
  const away = want ? [G(sx + want * 1.1, want * 1.3, 0.3), G(sx + want * 1.6, want * 1.35, 0.3)] : [];
  const list =
    want && Math.abs(tx - sx) < 0.9
      ? [...away, ...stay]
      : want === null
        ? late
          ? [...stay, ...same, ...wrong]
          : [...same, ...wrong, ...stay]
        : want === 0
          ? [...stay, ...wrong]
          : want === sd
            ? [...same, ...stay, ...wrong]
            : [...wrong, ...stay];
  const need = l.o === 'goal' ? 0.52 : 0.34;
  let best = list[0];
  let bg = -1;
  const more =
    l.o === 'goal' && !l.dive
      ? [1, -1].flatMap((v) =>
          [0.6, 1.4, 2.2, 2.9].flatMap((m) =>
            [0, 0.5, 1, 1.4].map((q) => G(sx - sd * v * m, -sd * v * q, q ? 0.15 : 0)),
          ),
        )
      : [];
  for (const g of [
    ...list,
    ...wrong,
    ...wide,
    ...more,
    ...more.map((q) => ({ ...q, d: 0.2 })),
    ...wide.map((q) => ({ ...q, d: 0.2, x: sx + (q.x - sx) * 0.5 })),
  ]) {
    s.gk = g;
    const m = l.o === 'goal' ? Math.min(gap(s), seen(s) + 0.08) : gap(s);
    if (m >= (l.o === 'goal' && Math.abs(g.rot) < 0.6 ? 1.15 : need)) return g;
    if (m > bg) {
      bg = m;
      best = g;
    }
  }
  return best;
}
/** Position of an outfield player, including any step out of the ball's way. */
export const pos = (s, id, t) => {
  const [x, d] = at(s.K[id], t);
  const o = s.off?.[id];
  if (!o) return [x, d];
  let a = x;
  let b = d;
  for (const q of o) {
    const w = Math.exp(-(((t - q.t) / 420) ** 2));
    a += q.x * w;
    b += q.d * w;
  }
  return [a, b];
};
/** Nobody but the passer, the receiver or the blocker may stand in the ball's path. */
function tidy(s) {
  s.off = {};
  for (let pass = 0; pass < 4; pass++) {
    let ch = 0;
    for (const g of s.seg) {
      if (g.by != null || g.t1 - g.t0 < 60 || g.t0 >= s.th) continue;
      const vx = g.b.x - g.a.x;
      const vd = g.b.d - g.a.d;
      const L = Math.hypot(vx, vd);
      if (L < 1) continue;
      for (const p of s.pl.values()) {
        if (p.slot === 'GK' || p.id === s.l.p || p.id === g.to || (g.shot && p.id === s.blocker) || g.from === p.id) {
          continue;
        }
        let m = 9;
        let bt = 0;
        let sd = 1;
        for (let i = 1; i < 24; i++) {
          const t = mix(g.t0, g.t1, i / 24);
          const b = ballAt(s, t);
          if (b.z > 2.05) continue;
          const [x, d] = pos(s, p.id, t);
          const q = Math.hypot(x - b.x, d - b.d);
          if (q < m) {
            m = q;
            bt = t;
            sd = Math.sign((x - b.x) * vd - (d - b.d) * vx) || 1;
          }
        }
        if (m < 0.95) {
          (s.off[p.id] ||= []).push({ t: bt, x: ((sd * vd) / L) * (1.15 - m), d: ((-sd * vx) / L) * (1.15 - m) });
          ch++;
        }
      }
    }
    if (!ch) break;
  }
}
const at = (k, t) => {
  if (t <= k[0][0]) return [k[0][1], k[0][2]];
  const n = k.length - 1;
  if (t >= k[n][0]) return [k[n][1], k[n][2]];
  let i = 0;
  while (k[i + 1][0] < t) i++;
  const a = k[i];
  const b = k[i + 1];
  const h = b[0] - a[0] || 1;
  const u = (t - a[0]) / h;
  const p = k[i - 1] || a;
  const q = k[i + 2] || b;
  const tan = (j) => [((b[j] - p[j]) / (b[0] - p[0] || 1)) * h, ((q[j] - a[j]) / (q[0] - a[0] || 1)) * h];
  const f = (j) => {
    const [m0, m1] = tan(j);
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * a[j] + (u3 - 2 * u2 + u) * m0 * 0.7 + (3 * u2 - 2 * u3) * b[j] + (u3 - u2) * m1 * 0.7
    );
  };
  return [f(1), f(2)];
};
export const ballAt = (s, t) => {
  let g = s.seg[0];
  for (const q of s.seg) if (q.t0 <= t) g = q;
  const u = cl((t - g.t0) / (g.t1 - g.t0 || 1), 0, 1);
  if (g.by != null) {
    const [x, d] = pos(s, g.by, cl(t, g.t0, g.t1));
    const z = Math.abs(Math.sin(t / 130)) * 0.12 + 0.12;
    return { x: x + Math.sin(t / 260) * 0.12, d: d - 0.5, z, by: g.by };
  }
  const v = g.shot ? u : 1 - Math.pow(1 - u, 1.35);
  return {
    x: mix(g.a.x, g.b.x, v),
    d: mix(g.a.d, g.b.d, v),
    z: mix(g.a.z, g.b.z, v) + Math.sin(Math.PI * v) * (g.h || 0),
    to: g.to,
    shot: g.shot,
  };
};
const SEATS = (() => {
  const r = rng(99);
  return Array.from({ length: 1080 }, (_, i) => {
    const h = (i % 12) / 12;
    return [-26 + Math.floor(i / 12) * 1.33 + (r() - 0.5) * 0.5, -8.6 - h * 11, 1.5 + h * 8.5, r()];
  });
})();
export class Stage {
  constructor(cv, onIdle) {
    this.cv = cv;
    this.onIdle = onIdle;
    this.c = null;
    this.ball = { x: 34, d: 30, z: 0 };
    this.loop = this.loop.bind(this);
  }
  /** Starts a clip. Returns how long until the shot is decided, and until the clip ends, in real milliseconds. */
  play(scene, rate = 1, brief = false) {
    const c = (this.c = script(scene));
    const rm = still();
    c.rate = rate;
    const t0 = brief && !rm ? Math.max(0, c.ts - 1500) : 0;
    c.t = rm ? c.th : t0;
    c.fixed = rm;
    c.w0 = performance.now() - t0 / rate;
    this.cam = null;
    this.ph = new Map();
    this.pr = new Map();
    requestAnimationFrame(this.loop);
    return rm ? { hit: 700, end: 2600 } : { hit: (c.th - t0) / rate, end: (c.T - t0) / rate };
  }
  stop() {
    if (this.c) {
      this.c = null;
      this.onIdle?.();
    }
  }
  /** No point drawing a pitch that has been scrolled out of sight. */
  onScreen() {
    const r = this.cv.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  }
  loop() {
    const c = this.c;
    if (!c || !this.cv.isConnected || c.hold) return;
    if (c.f === undefined || performance.now() - c.f > 10) {
      c.f = performance.now();
      const e = c.f - c.w0;
      if (c.fixed) {
        if (e > 2600) return this.stop();
      } else {
        c.t = e * c.rate;
        if (c.t > c.T) return this.stop();
      }
      if (this.onScreen()) this.draw(c);
    }
    requestAnimationFrame(this.loop);
  }
  draw(c) {
    const cv = this.cv;
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    const dp = Math.min(2.5, devicePixelRatio || 1);
    if (!W) return;
    if (cv.width !== Math.round(W * dp) || cv.height !== Math.round(H * dp)) {
      cv.width = Math.round(W * dp);
      cv.height = Math.round(H * dp);
    }
    const g = cv.getContext('2d');
    const t = c.t;
    const b = (this.ball = ballAt(c, t));
    g.setTransform(dp, 0, 0, dp, 0, 0);
    // camera: behind the ball, drawing in as the move gets closer to goal
    const block = c.l.o === 'block';
    const cr = c.l.k === 'corner';
    const lead = ez(cl((t - c.ts + 500) / 900, 0, 1)) * (block ? cl(1 - c.S.d / 22, 0, 1) : 1);
    const want = {
      d: cl(b.d, 0, 60) * 0.84 + mix(22, 17.5, lead),
      h: 6.6 + cl(b.d, 0, 50) * 0.13,
      x: 34 + (b.x - 34) * (0.86 - lead * 0.36),
      ax: 34 + (b.x - 34) * (0.86 - lead * 0.42),
      ad: mix(Math.max(-1, b.d - 5.5), -1, lead),
    };
    const hero =
      c.l.o === 'goal' &&
      t > c.th + 850 &&
      !c.fixed &&
      [...c.pl.values()].filter((p) => p.joy).sort((x, y) => x.joy - y.joy)[0];
    if (hero) {
      const [hx, hd] = at(c.K[hero.id], Math.min(c.T, t + 250));
      Object.assign(want, { x: mix(34, hx, 0.8), ax: hx, ad: hd - 3, d: hd + 15, h: 5.5 });
    }
    if (cr && t < c.ts) {
      want.x = 34 + (b.x - 34) * 0.3;
      want.ax = 34 + (b.x - 34) * 0.45;
      want.d = mix(27, 22, cl(t / c.ts, 0, 1));
      want.ad = 3;
      want.h = 7.5;
    }
    if (!this.cam || c.fixed) this.cam = want;
    else {
      for (const k in want) {
        this.cam[k] += (want[k] - this.cam[k]) * (1 - Math.exp(-(t - (c.pt ?? t)) / (hero ? 330 : 190)));
      }
    }
    c.pt = t;
    const m = this.cam;
    const C = [m.x, m.d, m.h];
    const v = [m.ax - m.x, m.ad - m.d, 0.7 - m.h];
    const n = Math.hypot(...v);
    const f = v.map((q) => q / n);
    const rl = Math.hypot(f[0], f[1]);
    const R = [-f[1] / rl, f[0] / rl, 0];
    const U = [f[1] * R[2] - f[2] * R[1], f[2] * R[0] - f[0] * R[2], f[0] * R[1] - f[1] * R[0]].map((q, i, a) =>
      a[2] < 0 ? -q : q,
    );
    const F = Math.max(W * 1.12, H * 1.35);
    const P = (x, d, z = 0) => {
      const p = [x - C[0], d - C[1], z - C[2]];
      const w = p[0] * f[0] + p[1] * f[1] + p[2] * f[2];
      if (w < 1.2) return null;
      return [
        W / 2 + (F * (p[0] * R[0] + p[1] * R[1])) / w,
        H * 0.54 - (F * (p[0] * U[0] + p[1] * U[1] + p[2] * U[2])) / w,
        F / w,
      ];
    };
    const poly = (pts, fill) => {
      const q = pts.map((a) => P(...a));
      if (q.some((a) => !a)) return;
      g.fillStyle = fill;
      g.beginPath();
      q.forEach((a, i) => g[i ? 'lineTo' : 'moveTo'](a[0], a[1]));
      g.closePath();
      g.fill();
    };
    const line = (pts, w = 0.12) => {
      let pen = 0;
      g.beginPath();
      let k = 1;
      for (const a of pts) {
        const q = P(...a);
        if (!q) {
          pen = 0;
          continue;
        }
        g[pen ? 'lineTo' : 'moveTo'](q[0], q[1]);
        pen = 1;
        k = q[2];
      }
      g.lineWidth = cl(w * k, 0.9, 5);
      g.stroke();
    };
    g.fillStyle = '#0b1018';
    g.fillRect(0, 0, W, H);
    const near = m.d - 3;
    for (const [x, d, z, k] of SEATS) {
      const q = P(x, d, z);
      if (q) {
        g.fillStyle =
          k < 0.34 ? c.home?.f || c.kit[0].f : k < 0.44 ? c.home?.r || c.kit[0].r : k < 0.7 ? '#2a3549' : '#3a4860';
        g.globalAlpha = 0.75;
        g.fillRect(
          q[0],
          q[1] - (t > c.th && c.l.o === 'goal' && k < 0.4 ? Math.abs(Math.sin(t / 130 + k * 40)) * 3 : 0),
          Math.max(1.5, q[2] * 0.5),
          Math.max(1.5, q[2] * 0.6),
        );
      }
    }
    g.globalAlpha = 1;
    const hz = P(34, -7.5);
    if (hz) {
      g.fillStyle = '#1b4f36';
      g.fillRect(0, hz[1], W, H);
    }
    for (let k = -1; k < 12; k++) {
      poly(
        [
          [-12, k * 5.5],
          [80, k * 5.5],
          [80, Math.min(near, k * 5.5 + 5.5)],
          [-12, Math.min(near, k * 5.5 + 5.5)],
        ],
        k % 2 ? '#24704a' : '#1f6341',
      );
    }
    poly(
      [
        [-24, -7.5, 0],
        [92, -7.5, 0],
        [92, -7.5, 1],
        [-24, -7.5, 1],
      ],
      (c.home || c.kit[0]).f,
    );
    poly(
      [
        [-24, -7.5, 0.82],
        [92, -7.5, 0.82],
        [92, -7.5, 1],
        [-24, -7.5, 1],
      ],
      (c.home || c.kit[0]).r,
    );
    g.strokeStyle = 'rgba(255,255,255,.75)';
    const seq = (a, z, k = 14) => Array.from({ length: k + 1 }, (_, i) => a.map((q, j) => mix(q, z[j], i / k)));
    const box = (x, d) => {
      line(seq([x, 0], [x, d]));
      line([
        [x, d],
        [68 - x, d],
      ]);
      line(seq([68 - x, 0], [68 - x, d]));
    };
    line([
      [0, 0],
      [68, 0],
    ]);
    line(seq([0, 0], [0, 60], 30));
    line(seq([68, 0], [68, 60], 30));
    box(13.84, 16.5);
    box(24.84, 5.5);
    line(
      Array.from({ length: 13 }, (_, i) => {
        const a = 0.925 - (i / 12) * 1.85;
        return [34 + Math.sin(a) * 9.15, 11 + Math.cos(a) * 9.15];
      }),
    );
    line(
      [
        [33.9, 11],
        [34.1, 11],
      ],
      0.22,
    );
    line([
      [0, 52.5],
      [68, 52.5],
    ]);
    // net, with a bulge where the ball goes in
    const rip = c.l.o === 'goal' && t > c.th ? Math.exp(-(t - c.th) / 420) * Math.cos((t - c.th) / 75) : 0;
    const net = (x, z) => {
      const q = Math.exp(-((x - c.end.x) ** 2 + (z - c.end.z) ** 2) / 1.1);
      return [x, -1.95 + z * 0.32 - q * rip * 0.7, z];
    };
    g.strokeStyle = 'rgba(235,240,248,.34)';
    for (let i = 0; i <= 14; i++) {
      const x = 30.34 + (i * 7.32) / 14;
      line(
        Array.from({ length: 7 }, (_, j) => net(x, (j * 2.44) / 6)),
        0.02,
      );
      line([[x, 0, 2.44], net(x, 2.44)], 0.02);
    }
    for (let j = 0; j <= 6; j++) {
      const z = (j * 2.44) / 6;
      line(
        Array.from({ length: 15 }, (_, i) => net(30.34 + (i * 7.32) / 14, z)),
        0.02,
      );
      for (const x of [30.34, 37.66]) line([[x, 0, z], net(x, z)], 0.02);
    }
    const posts = () => {
      g.strokeStyle = '#fff';
      g.lineCap = 'round';
      line(
        [
          [30.34, 0, 0],
          [30.34, 0, 2.44],
          [37.66, 0, 2.44],
          [37.66, 0, 0],
        ],
        0.14,
      );
      g.lineCap = 'butt';
    };
    // players and ball, far to near
    const list = [...c.pl.values()].map((p) => {
      const k = p.id === c.keeper ? pose(c, t) : null;
      const [x, d] = k ? [k.x, k.d] : pos(c, p.id, t);
      const o = this.pr.get(p.id) || [x, d];
      const mv = Math.hypot(x - o[0], d - o[1]);
      const ph = (this.ph.get(p.id) || p.id % 6) + mv * 2.3;
      this.pr.set(p.id, [x, d]);
      this.ph.set(p.id, ph);
      const sp = (p.sp = (p.sp || 0) * 0.8 + mv * 0.2 * 60);
      return { p, x, d, ph, k, dx: x - o[0], run: cl(sp / 5, 0, 1) };
    });
    const key = new Set([b.by, b.to, c.l.p, ...c.seg.filter((s) => s.to).map((s) => s.to)]);
    for (const a of list) {
      if (
        !key.has(a.p.id) &&
        a.p.slot !== 'GK' &&
        !a.p.wall &&
        a.p.id !== c.blocker &&
        Math.hypot(a.x - b.x, a.d - b.d) > 2.2
      ) {
        for (const z of list) {
          if (z !== a) {
            const dx = a.x - z.x;
            const dd = a.d - z.d;
            const L = Math.hypot(dx, dd);
            if (L < 1.3 && L > 0.01) {
              a.x += (dx / L) * (1.3 - L);
              a.d += (dd / L) * (1.3 - L);
            }
          }
        }
      }
    }
    list.push({ ball: 1, x: b.x, d: b.d });
    if (b.d >= 0) list.push({ post: 1, d: 0 });
    else list.push({ post: 1, d: 0.01 });
    list.sort((a, z) => a.d - z.d);
    const lab = [];
    for (const a of list) {
      if (a.post) {
        posts();
        continue;
      }
      if (a.ball) {
        this.trail(g, P, c, t);
        const sh = P(b.x, b.d, 0);
        const q = P(b.x, b.d, b.z);
        if (!q) continue;
        const rr = Math.max(2.4, q[2] * 0.17);
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.beginPath();
        g.ellipse(sh[0], sh[1], rr, rr * 0.42, 0, 0, 7);
        g.fill();
        g.fillStyle = '#fff';
        g.strokeStyle = '#10151f';
        g.lineWidth = Math.max(0.7, rr * 0.16);
        g.beginPath();
        g.arc(q[0], q[1], rr, 0, 7);
        g.fill();
        g.stroke();
        g.fillStyle = '#10151f';
        const w = t / 90;
        g.beginPath();
        g.arc(q[0] + Math.cos(w) * rr * 0.4, q[1] + Math.sin(w) * rr * 0.4, rr * 0.26, 0, 7);
        g.fill();
        continue;
      }
      const q = P(a.x, a.d);
      if (q && q[0] > -60 && q[0] < W + 60) {
        this.man(g, q, a, c, t, P);
        if (
          a.p.id === b.by ||
          a.p.id === b.to ||
          (a.p.id === c.l.p && t >= c.ts - 500) ||
          (a.p.slot === 'GK' && c.l.o === 'save' && t > c.th)
        ) {
          lab.push([a, q]);
        }
      }
    }
    for (const [a, q] of lab) {
      g.font = '600 13px "Archivo Narrow",sans-serif';
      const w = g.measureText(a.p.n).width + 10;
      const x = cl(q[0] - w / 2, 3, W - w - 3);
      const y = Math.max(24, q[1] - q[2] * 2.35 - 14);
      g.fillStyle = 'rgba(14,19,28,.85)';
      g.fillRect(x, y, w, 17);
      g.fillStyle = '#fff';
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillText(a.p.n, x + 5, y + 9);
    }
    g.font = '700 15px "Archivo Narrow",sans-serif';
    const tx = `${c.min}  ${c.name} attack`;
    const w = g.measureText(tx).width + 24;
    g.fillStyle = 'rgba(14,19,28,.88)';
    g.fillRect(8, H - 32, w, 24);
    g.fillStyle = c.kit[0].f;
    g.fillRect(8, H - 32, 6, 24);
    g.fillStyle = '#fff';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(tx, 20, H - 19);
  }
  trail(g, P, c, t) {
    const s = c.seg.find((q) => q.shot);
    if (!s || t < s.t0) return;
    const u1 = cl((t - s.t0) / (s.t1 - s.t0), 0, 1);
    g.strokeStyle = '#ffb81c';
    g.globalAlpha = t > c.th ? Math.max(c.fixed ? 1 : 0, 1 - (t - c.th) / 1500) : 0.9;
    g.lineWidth = 2.2;
    g.setLineDash([6, 5]);
    g.beginPath();
    let pen = 0;
    for (let i = 0; i <= 16; i++) {
      const v = (u1 * i) / 16;
      const q = P(mix(s.a.x, s.b.x, v), mix(s.a.d, s.b.d, v), mix(s.a.z, s.b.z, v) + Math.sin(Math.PI * v) * s.h);
      if (q) {
        g[pen ? 'lineTo' : 'moveTo'](q[0], q[1]);
        pen = 1;
      }
    }
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
  }
  man(g, [X, Y, k], a, c, t, P) {
    const p = a.p;
    const gk = p.slot === 'GK';
    const K = gk ? { f: p.t ? '#c7f464' : '#ff9ecb', r: '#1b1f2a' } : c.kit[p.t];
    const h = k * 1.86;
    const sw = Math.sin(a.ph) * a.run;
    const joy = p.joy && t > p.joy;
    const kick = p.id === c.l.p && c.l.b !== 'h' && Math.abs(t - c.ts) < 170 ? 1 - Math.abs(t - c.ts) / 170 : 0;
    const jump =
      p.id === c.l.p && c.l.b === 'h'
        ? Math.max(0, 1 - Math.abs(t - c.ts) / 260) * 0.38
        : joy
          ? Math.abs(Math.sin(t / 150)) * 0.16
          : 0;
    let rot = cl(a.dx * 1.6, -0.2, 0.2);
    let up = jump * k;
    let dv = 0;
    const kp = a.k;
    if (kp) {
      rot = kp.rot;
      up = kp.up * k;
      dv = kp.reach * Math.min(1, Math.abs(kp.rot) + (kp.hands ? 1 : 0));
    }
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath();
    g.ellipse(X, Y, k * (0.42 + dv * 0.3), k * 0.14, 0, 0, 7);
    g.fill();
    g.save();
    g.translate(X, Y - up);
    g.rotate(rot);
    g.lineCap = 'round';
    const L = (x1, y1, x2, y2, w, s) => {
      g.strokeStyle = s;
      g.lineWidth = Math.max(1, w * h);
      g.beginPath();
      g.moveTo(x1 * h, -y1 * h);
      g.lineTo(x2 * h, -y2 * h);
      g.stroke();
    };
    const lk = look(p.id);
    const skin = lk.skin;
    for (const s of [-1, 1]) {
      const q = sw * s;
      const ft = Math.max(0, q) * 0.16 + (s > 0 ? kick * 0.2 : 0);
      const fx = s * 0.055 + (s > 0 ? kick * 0.1 * (Math.sign(34 - a.x) || 1) : 0);
      L(s * 0.05, 0.47, fx, 0.24 + ft * 0.5, 0.075, skin);
      L(fx, 0.24 + ft * 0.5, fx, 0.05 + ft, 0.07, K.r);
      L(fx, 0.035 + ft, fx + 0.01 * s, 0.02 + ft, 0.075, '#10151f');
    }
    L(-0.05, 0.47, -0.055, 0.4, 0.1, K.r);
    L(0.05, 0.47, 0.055, 0.4, 0.1, K.r);
    const arm = joy ? 1 : dv ? dv : 0;
    const hd = kp?.hands && kp.reach > 0.25 ? P(kp.hands.x, a.d, kp.hands.z) : null;
    if (hd) {
      const dx = hd[0] - X;
      const dy = hd[1] - (Y - up);
      const co = Math.cos(-rot);
      const si = Math.sin(-rot);
      const hx = (dx * co - dy * si) / h;
      const hy = -(dx * si + dy * co) / h;
      const w = Math.min(1, (kp.reach - 0.25) / 0.5);
      for (const s of [-1, 1]) {
        const ex = mix(s * 0.15, hx + s * 0.035, w);
        const ey = mix(0.55, hy, w);
        L(s * 0.1, 0.78, (s * 0.1 + ex) / 2 + s * 0.02, (0.78 + ey) / 2, 0.065, K.f);
        L((s * 0.1 + ex) / 2 + s * 0.02, (0.78 + ey) / 2, ex, ey, 0.05, K.f);
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(ex * h, -ey * h, 0.045 * h, 0, 7);
        g.fill();
      }
    } else {
      for (const s of [-1, 1]) {
        const ax = arm ? s * 0.16 : s * 0.15;
        const ay = arm ? 0.98 : 0.55 + sw * s * -0.07;
        L(s * 0.1, 0.78, arm ? s * 0.14 : s * 0.16, arm ? 0.88 : 0.66, 0.065, K.f);
        L(arm ? s * 0.14 : s * 0.16, arm ? 0.88 : 0.66, ax, ay, 0.05, gk ? '#fff' : skin);
      }
    }
    g.fillStyle = K.f;
    g.beginPath();
    g.moveTo(-0.125 * h, -0.83 * h);
    g.lineTo(0.125 * h, -0.83 * h);
    g.lineTo(0.095 * h, -0.45 * h);
    g.lineTo(-0.095 * h, -0.45 * h);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(10,14,22,.55)';
    g.lineWidth = Math.max(0.6, h * 0.012);
    g.stroke();
    g.fillStyle = K.r;
    g.fillRect(-0.125 * h, -0.83 * h, 0.25 * h, 0.045 * h);
    L(0, 0.84, 0, 0.88, 0.07, lk.shade);
    g.save();
    g.translate(0, -0.945 * h);
    head(g, 0.088 * h, lk, !gk && !p.t && !joy);
    g.restore();
    g.restore();
  }
}
