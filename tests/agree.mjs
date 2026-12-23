// Do the full match engine and the fast What If model agree?  node tests/agree.mjs <from> <n> <strong>
import { makeGame } from './helpers.mjs';
import { playRound, table, YOU, restart, squadOf } from '../src/js/season.js';
import { simMany } from '../src/js/whatif.js';
const [from, n, strong] = [+process.argv[2], +process.argv[3], +(process.argv[4] ?? 0.3)];
const G0 = makeGame({ seed: 9, strong, removed: 'SUN' });
const full = {};
const sq = {};
const hi = [];
const lo = [];
for (let i = 0; i < n; i++) {
  const G = restart(G0, from + i);
  G.jan.state = 'closed';
  while (!G.over) playRound(G);
  const T = table(G);
  hi.push(T[0].pts);
  lo.push(T[16].pts);
  T.forEach((t) => {
    full[t.id] = (full[t.id] || 0) + t.pts / n;
    sq[t.id] = (sq[t.id] || 0) + t.pts ** 2 / n;
  });
}
const ix = Object.fromEntries(G0.order.map((id, i) => [id, i]));
const R = simMany(
  G0.order.map((id) => ({
    id,
    adj: G0.clubs[id].adj,
    tac: G0.clubs[id].tac,
    formation: G0.clubs[id].formation,
    squad: squadOf(G0, id),
  })),
  G0.fx.map((f) => ({ h: ix[f.h], a: ix[f.a] })),
  1000,
  4,
);
const m = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
let e = 0;
const sd = (id) => Math.sqrt(sq[id] - full[id] ** 2);
console.log(
  `goals/g fast ${((R.goals[0] + R.goals[1]) / R.goals[2]).toFixed(2)} champion pts full ${m(hi)} fast ${m(R.champPts)}; mean sd full ${m(G0.order.map(sd))}`,
);
console.log(
  R.rows
    .sort((a, b) => b.pts - a.pts)
    .map((x) => {
      const d = x.pts - full[x.id];
      e += Math.abs(d) / 20;
      return `${x.id} ${full[x.id].toFixed(0)}/${x.pts.toFixed(0)}`;
    })
    .join('  '),
  `\nmean abs diff ${e.toFixed(1)}  (full/fast), YOU diff ${(R.rows.find((x) => x.id === YOU).pts - full.YOU).toFixed(1)}`,
);
process.exit(e < 2.5 ? 0 : 1);
