// How much does management matter?  node tests/control.mjs <seasons per style>
// The same mid-table clubs under managers who read the game well, leave it alone, or get it wrong. Line-ups are picked the same way for all.
import { D } from './helpers.mjs';
import { newGame, buildMatch, playRound, commit, table, YOU, unavailable, squadOf } from '../src/js/season.js';
import { changes } from '../src/js/control.js';
import { autoPick, pickBench } from '../src/js/team.js';
const N = +(process.argv[2] || 12);
const R = {};
const only = process.argv[3];
const pickXi = (G) => {
  const T = G.clubs[YOU];
  const ok = squadOf(G, YOU).filter((p) => !unavailable(p, G.round));
  const sc = (p) => p.ovr + p.form - Math.max(0, 88 - p.fit) * 0.32;
  const xi = autoPick(ok, T.formation, sc);
  T.xi = xi.map((p) => p?.id ?? null);
  T.bench = pickBench(ok, xi.filter(Boolean), sc).map((p) => p.id);
};
export function manage(G, f, how, pick) {
  const i = f.h === YOU ? 0 : 1;
  const M = buildMatch(G, f);
  M.ask = i;
  const tune = (n) => {
    for (let k = 0; k < n; k++) {
      const V = M.views();
      const l = changes(V[i], V[1 - i], i === 0);
      const c = how === 'worst' ? l.at(-1) : l[0];
      if (how === 'worst' ? c.d < -0.02 : c.d > 0.03) M.setTactics(i, { [c.k]: c.v });
      else break;
    }
  };
  if (how === 'good' || how === 'worst') tune(4);
  let n = 0;
  while (!M.done) {
    if (M.pend) {
      const q = M.pend.mom;
      const b = pick?.(q);
      M.choose(
        b ?? (how === 'good' ? (n++ % 4 === 3 ? 0 : q.best) : how === 'worst' ? (q.best + 1) % q.opts.length : 'auto'),
      );
      continue;
    }
    M.step();
    if ((how === 'good' || how === 'worst') && (M.min === 46 || M.min === 65)) tune(2);
    if (how === 'good' && [30, 62, 78].includes(M.min) && !M.pend) M.shout(i, 'encourage');
  }
  return M;
}
if (process.argv[1].endsWith('control.mjs')) {
  for (const how of ['good', 'auto', 'worst']) {
    if (only && only !== how) continue;
    const o = (R[how] = { pts: 0, pos: 0, gf: 0, ga: 0, inf: 0, n: 0, xg: [0, 0], champ: 0, rel: 0, calls: 0 });
    for (let s = 0; s < N; s++) {
      const G = newGame({
        data: D,
        take: true,
        removed: ['BRE', 'EVE', 'FUL', 'CRY'][s % 4],
        start: 'md1',
        mode: 'budget',
        seed: s + 1,
        club: {},
      });
      while (!G.over) {
        pickXi(G);
        const f = G.fx.find((x) => x.r === G.round && (x.h === YOU || x.a === YOU));
        const M = manage(G, f, how);
        const i = M.mg.i;
        o.gf += M.score[i];
        o.ga += M.score[1 - i];
        o.xg[0] += M.s[i].xg;
        o.xg[1] += M.s[1 - i].xg;
        o.inf += M.influence();
        o.n++;
        o.calls += M.calls.length;
        commit(G, f, M);
        playRound(G);
      }
      const t = table(G).find((x) => x.id === YOU);
      o.pts += t.pts / N;
      o.pos += t.pos / N;
      o.champ += t.pos === 1;
      o.rel += t.pos > 17;
    }
    console.log(
      `${how.padEnd(5)} ${o.pts.toFixed(1)} pts, ${o.pos.toFixed(1)} avg place, champions ${o.champ}/${N}, relegated ${o.rel}/${N} | goals ${(o.gf / o.n).toFixed(2)}-${(o.ga / o.n).toFixed(2)} xG ${(o.xg[0] / o.n).toFixed(2)}-${(o.xg[1] / o.n).toFixed(2)} influence ${(o.inf / o.n).toFixed(2)} per match, ${(o.calls / o.n).toFixed(1)} decisions`,
    );
  }
}
