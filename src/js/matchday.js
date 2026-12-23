// Small helpers for your own fixture and team.
import { A } from './ui.js';
import { YOU, squadOf, unavailable, curRound } from './season.js';
import { xiIssues } from './team.js';

export const myFx = (G, r = G.round) => G.fx.find((f) => f.r === r && (f.h === YOU || f.a === YOU));
export const side = (f) => (f.h === YOU ? 0 : 1);
export const N = (id) => A.G.players[id]?.n || '';
export const teamCtx = (G) => ({
  T: G.clubs[YOU],
  squad: squadOf(G, YOU),
  r: curRound(G),
  col: G.clubs[YOU],
  save: () => A.save(),
});
export function xiBad(G) {
  const T = G.clubs[YOU];
  const m = G.players;
  const xi = T.xi.map((x) => m[x] || null);
  return xiIssues(xi, T.formation, (p) => unavailable(p, G.round)).filter((i) => i.hard);
}
