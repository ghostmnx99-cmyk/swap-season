// Fast repeated seasons. Uses the same expected-goals formula as the full match engine, with
// sampled line-ups so squad depth and injuries matter, then draws Poisson scores.
import { rng, hash } from './rng.js';
import { QUALITY } from './control.js';
import { autoPick, bestFormation, strength, xgoals, xiList, TACTICS, K } from './team.js';
// In the manager's own matches squad gaps count for less (see control.js). These match an average manager over a season.
const LIFT = +(globalThis.LIFT_TEST ?? 1.06);
const CUT = 1;
/** clubs: [{id, adj, tac, squad:[players], formation?}], fx: [{h,a,sc?,skip?}] with club indexes. */
export function prepare(clubs, seed) {
  return clubs.map((c) => {
    const f = c.formation || bestFormation(c.squad);
    const r = rng(hash(seed, c.id));
    const v = [];
    for (let k = 0; k < 14; k++) {
      let ok = c.squad.filter((p) => r() > 0.05 + p.inj * 0.0021);
      if (ok.length < 14 || !ok.some((p) => p.pos[0] === 'GK')) ok = c.squad;
      const xi = autoPick(ok, f, (p) => p.ovr + r.norm() * 1.1);
      v.push(
        strength(
          xiList(
            xi.map((p) => p && { ...p, fit: 100, form: 0 }),
            f,
          ).map((x) => ({ ...x, e: 84 + r() * 6 })),
          c.adj || 0,
        ),
      );
    }
    return { v, tac: c.tac || TACTICS };
  });
}
/** drop: how many go down. top: how many places count as a good season. */
export function simMany(clubs, fx, n, seed, onProgress, { drop = 3, top = 4 } = {}) {
  const me = clubs.findIndex((c) => c.id === 'YOU');
  const N = clubs.length;
  const S = prepare(clubs, 'fixed');
  const r = rng(seed);
  const pos = clubs.map(() => new Int32Array(N));
  const pts = new Float64Array(N);
  const champPts = [];
  const goals = [0, 0, 0];
  const res = [0, 0, 0];
  const P = new Int32Array(N);
  const GF = new Int32Array(N);
  const GA = new Int32Array(N);
  const base = [new Int32Array(N), new Int32Array(N), new Int32Array(N)];
  const todo = [];
  const add = (p, f, a, h, w, x, y, sk) => {
    if (sk !== h) {
      f[h] += x;
      a[h] += y;
      p[h] += x > y ? 3 : x === y ? 1 : 0;
    }
    if (sk !== w) {
      f[w] += y;
      a[w] += x;
      p[w] += y > x ? 3 : x === y ? 1 : 0;
    }
  };
  for (const f of fx) {
    if (f.sc) add(base[0], base[1], base[2], f.h, f.a, f.sc[0], f.sc[1], f.skip ?? -1);
    else todo.push(f);
  }
  const sea = new Float64Array(N);
  const ord = clubs.map((_, i) => i);
  const tb = new Float64Array(N);
  for (let k = 0; k < n; k++) {
    P.set(base[0]);
    GF.set(base[1]);
    GA.set(base[2]);
    for (let i = 0; i < N; i++) {
      sea[i] = r.norm() * 1.15;
      tb[i] = r();
    }
    for (const f of todo) {
      const h = S[f.h];
      const a = S[f.a];
      const x = h.v[r.int(14)];
      const y = a.v[r.int(14)];
      const u = sea[f.h] - sea[f.a];
      const l = xgoals(x, y, h.tac, a.tac);
      if (f.h === me || f.a === me) {
        const q = f.h === me ? LIFT : 1 / LIFT;
        l[0] = K.base * K.home * CUT * Math.pow(l[0] / K.base / K.home, QUALITY) * q;
        l[1] = (K.base * K.away * CUT * Math.pow(l[1] / K.base / K.away, QUALITY)) / q;
      }
      const z = Math.exp(u * 0.05 + Math.log(l[0] / l[1]) * 0.035);
      /* the extra term stands in for form and in-game changes */ const g = r.pois(l[0] * z);
      const q = r.pois(l[1] / z);
      add(P, GF, GA, f.h, f.a, g, q, -1);
      goals[0] += g;
      goals[1] += q;
      goals[2]++;
      res[g > q ? 0 : g === q ? 1 : 2]++;
    }
    ord.sort((i, j) => P[j] - P[i] || GF[j] - GA[j] - (GF[i] - GA[i]) || GF[j] - GF[i] || tb[j] - tb[i]);
    for (let i = 0; i < N; i++) {
      pos[ord[i]][i]++;
      pts[i] += P[i];
    }
    champPts.push(P[ord[0]]);
    if (onProgress && k % 25 === 24) onProgress(k + 1);
  }
  return {
    n,
    champPts,
    goals,
    res,
    rows: clubs.map((c, i) => {
      const s = (a, b) => {
        let t = 0;
        for (let q = a; q < b; q++) t += pos[i][q];
        return t / n;
      };
      let m = 0;
      for (let q = 0; q < N; q++) m += pos[i][q] * (q + 1);
      return {
        id: c.id,
        title: s(0, 1),
        top4: s(0, top),
        rel: s(N - drop, N),
        pts: pts[i] / n,
        pos: m / n,
        dist: Array.from(pos[i], (v) => v / n),
      };
    }),
  };
}
