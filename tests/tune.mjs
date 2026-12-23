import { makeGame } from './helpers.mjs';
import { playRound, table, audit, leaders, squadOf } from '../src/js/season.js';
import { strength, autoPick, xiList } from '../src/js/team.js';
const from = +(process.argv[2] || 0);
const N = +(process.argv[3] || 60);
const keep = process.argv[4] !== 'mixed';
const S = {
  n: 0,
  g: [0, 0],
  w: [0, 0, 0],
  ch: [],
  bot: [],
  boot: [],
  as: [],
  cs: [],
  y: 0,
  r: 0,
  inj: 0,
  sh: 0,
  xg: 0,
  up: 0,
  upn: 0,
  champs: {},
  pts: {},
  moves: 0,
  err: new Set(),
  subs: 0,
  hurt: 0,
  p4: [],
  sa: [],
  ms: 0,
};
for (let i = 0; i < N; i++) {
  const G = makeGame({ seed: from + i + 1, keep, strong: 0.3 });
  if (!i) {
    let a = 0;
    let m = 0;
    let d = 0;
    for (const id of G.order) {
      const c = G.clubs[id];
      const s = strength(xiList(autoPick(squadOf(G, id), c.formation), c.formation), c.adj);
      a += s.A;
      m += s.M;
      d += s.D;
    }
    S.off = [(a / 20).toFixed(1), (m / 20).toFixed(1), (d / 20).toFixed(1)];
  }
  const t0 = performance.now();
  while (!G.over) playRound(G);
  S.ms += performance.now() - t0;
  audit(G).forEach((e) => S.err.add(e));
  const T = table(G);
  S.ch.push(T[0].pts);
  S.p4.push(T[3].pts);
  S.sa.push(T[16].pts);
  S.bot.push(T[19].pts);
  S.champs[T[0].id] = (S.champs[T[0].id] || 0) + 1;
  T.forEach((t) => {
    S.pts[t.id] = (S.pts[t.id] || 0) + t.pts / N;
  });
  S.boot.push(leaders(G, 'g', 1)[0].s.g);
  S.as.push(leaders(G, 'a', 1)[0].s.a);
  S.cs.push(leaders(G, 'cs', 1, (p) => p.pos[0] === 'GK')[0].s.cs);
  S.moves += G.moves.length;
  for (const f of G.fx) {
    S.n++;
    S.g[0] += f.sc[0];
    S.g[1] += f.sc[1];
    S.w[f.sc[0] > f.sc[1] ? 0 : f.sc[0] === f.sc[1] ? 1 : 2]++;
    S.y += f.st.yc[0] + f.st.yc[1];
    S.r += f.st.rc[0] + f.st.rc[1];
    S.sh += f.st.sh[0] + f.st.sh[1];
    S.xg += f.st.xg[0] + f.st.xg[1];
    for (const e of f.ev) {
      if (e[0] === 'inj') S.inj++;
      if (e[0] === 'sub') S.subs++;
    }
  }
}
const q = (a) => {
  a = a.slice().sort((x, y) => x - y);
  return `${a[0]}/${a[(a.length * 0.1) | 0]}/${a[a.length >> 1]}/${a[(a.length * 0.9) | 0]}/${a.at(-1)}`;
};
const p = (x) => (x / S.n).toFixed(2);
console.log(
  `seasons ${N} (${(S.ms / N).toFixed(0)}ms each) avg A,M,D ${S.off}\ngoals/g ${p(S.g[0] + S.g[1])} (home ${p(S.g[0])} away ${p(S.g[1])}) xG/g ${p(S.xg)}  H/D/A ${S.w.map((x) => ((100 * x) / S.n).toFixed(1))}\nshots ${p(S.sh)} yellows ${p(S.y)} reds ${p(S.r)} inj ${p(S.inj)} subs ${p(S.subs)} jan moves ${(S.moves / N).toFixed(1)}\n[min/p10/median/p90/max] champion ${q(S.ch)} (80-95: ${((100 * S.ch.filter((x) => x >= 80 && x <= 95).length) / N).toFixed(0)}%)  4th ${q(S.p4)} 17th ${q(S.sa)} bottom ${q(S.bot)}\nboot ${q(S.boot)} assists ${q(S.as)} gk cs ${q(S.cs)}\nchamps ${JSON.stringify(S.champs)}\navg pts ${Object.entries(
    S.pts,
  )
    .sort((a, b) => b[1] - a[1])
    .map((x) => x[0] + ' ' + x[1].toFixed(0))
    .join(', ')}\nerrors ${[...S.err].slice(0, 8)}`,
);
