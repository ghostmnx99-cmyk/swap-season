// The clip must show what really happened. Checks thousands of shots: a goal never touches the goalkeeper, a save is always
// in his hands, a block always hits the blocker, and no pass or shot goes through anybody.
import { script, gap, seen, pose, pos, ballAt } from '../src/js/highlight.js';
import { D } from './helpers.mjs';
import { newGame, YOU } from '../src/js/season.js';
import { manage } from './control.mjs';
const G = newGame({
  data: D,
  take: true,
  removed: 'BRE',
  start: 'md1',
  mode: 'budget',
  seed: +(process.argv[3] || 3),
  club: {},
});
const n = {};
const bad = {};
const w = { goal: 9, save: 0, block: 0 };
const still = { n: 0, k: 0 };
let through = 0;
let segs = 0;
let off = 0;
const N = +(process.argv[2] || 38);
const note = (k, x) => (bad[k] ||= []).push(x);
for (const f of G.fx.filter((x) => x.h === YOU || x.a === YOU).slice(0, N)) {
  for (const how of ['good', 'worst', 'auto']) {
    const M = manage(G, f, how);
    for (const l of M.sh) {
      const on = (i) => M.s[i].on.map((o) => ({ id: o.p.id, n: o.p.n, slot: o.slot }));
      const c = script({ l, att: on(l.s), def: on(1 - l.s), kit: [], name: '', min: '', pn: '', an: '', seed: f.i });
      const k = (l.k || 'open') + ' ' + l.o;
      n[k] = (n[k] || 0) + 1;
      for (const v of Object.values(c.K)) for (const q of v) if (!q.every(Number.isFinite)) note('not a number', k);
      if (c.keeper != null) {
        if (l.o === 'goal') {
          const g = gap(c);
          w.goal = Math.min(w.goal, g);
          const e2 = seen(c);
          still.n++;
          if (Math.abs(c.gk.rot) < 0.6) still.k++;
          w.look = Math.min(w.look ?? 9, e2);
          if (g < 0.4 || e2 < 0.3) note('goal touches keeper', k + ' ' + g.toFixed(2) + ' on screen ' + e2.toFixed(2));
          const e = ballAt(c, c.th);
          if (Math.abs(e.x - 34) > 3.6 || e.z > 2.4 || e.z < 0.08) note('goal misses the net', k);
        }
        if (l.o === 'save') {
          const p = pose(c, c.th);
          const b = ballAt(c, c.th);
          const h = Math.hypot(p.hands.x - b.x, p.hands.z - b.z, (p.d - b.d) * 0.5);
          w.save = Math.max(w.save, h);
          if (h > 0.2) note('save misses hands', k + ' ' + h.toFixed(2));
          const arm = Math.hypot(p.hands.x - p.x - Math.sin(p.rot) * 1.45, p.hands.z - p.up - Math.cos(p.rot) * 1.45);
          if (arm > 0.95) note('arms too long', arm.toFixed(2));
        }
      }
      if (l.o === 'block') {
        const b = ballAt(c, c.th);
        const [x, d] = pos(c, c.blocker, c.th);
        const h = Math.hypot(x - b.x, d - b.d);
        w.block = Math.max(w.block, h);
        if (h > 0.55) note('block misses blocker', h.toFixed(2));
      }
      for (const g of c.seg) {
        if (g.by != null || g.t1 - g.t0 < 60 || g.t0 >= c.th || Math.hypot(g.b.x - g.a.x, g.b.d - g.a.d) < 1) continue;
        segs++;
        let hit = 0;
        for (const p of c.pl.values()) {
          if (p.slot === 'GK' || [l.p, g.to, g.from].includes(p.id) || p.id === c.blocker) continue;
          for (let i = 1; i < 24; i++) {
            const t = g.t0 + ((g.t1 - g.t0) * i) / 24;
            const b = ballAt(c, t);
            if (b.z > 2.05) continue;
            const [x, d] = pos(c, p.id, t);
            if (Math.hypot(x - b.x, d - b.d) < 0.5) hit = 1;
          }
        }
        through += hit;
      }
      for (let t = 0; t < c.T; t += 120) {
        for (const p of c.pl.values()) {
          const a = pos(c, p.id, t);
          const b = pos(c, p.id, t + 120);
          const v = Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.12;
          if (v > 14 && p.slot !== 'GK') {
            off++;
            break;
          }
        }
      }
    }
  }
}
const tot = Object.values(n).reduce((a, b) => a + b, 0);
console.log(`${tot} shots`, JSON.stringify(n));
console.log(
  `closest goal to a keeper ${w.goal.toFixed(2)} m (${w.look.toFixed(2)} m as seen on screen), furthest save from hands ${w.save.toFixed(2)} m, block ${w.block.toFixed(2)} m, balls through a player ${through} of ${segs}, unnatural sprints ${off}, keeper dives at ${Math.round(100 - (still.k / still.n) * 100)}% of goals`,
);
for (const k in bad) console.log('BAD', k, bad[k].length, bad[k].slice(0, 5).join(' | '));
process.exit(Object.keys(bad).length || through / segs > 0.01 ? 1 : 0);
