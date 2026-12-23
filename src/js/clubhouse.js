// Building the club: the stadium, the training ground, the medical team and the scouts.
// Paid for from the club fund (gate money and prize money), which is separate from transfer money.
import { YOU } from './season.js';
import { divOf } from './world.js';
import { clamp, purse } from './career.js';

export const TOP = 5;
/** [name, what each level does] Every number here is used by the game. */
export const PARTS = {
  std: [
    'Stadium',
    'A louder home crowd and more gate money.',
    (l) => `Home lift +${(l * 0.1).toFixed(1)}, gate money +${l * 15}%`,
  ],
  trn: [
    'Training ground',
    'Players improve faster and learn your plans sooner.',
    (l) => `Players develop ${l * 8}% faster`,
  ],
  med: [
    'Medical team',
    'Fewer injuries, shorter absences and fresher legs.',
    (l) => `${l * 9}% fewer injuries, ${l * 7}% shorter`,
  ],
  sct: [
    'Scouts',
    'Cheaper signings, better reports and better youth players.',
    (l) => `Signings ${(l * 1.5).toFixed(1)}% cheaper`,
  ],
};
/** Cost in millions and building time in matchdays for levels one to five. */
export const COST = [12, 22, 36, 55, 80];
export const costOf = (G, k) => purse(G, COST[house(G).lv[k]]);
export const TIME = [3, 4, 6, 8, 10];
export const house = (G) => (G.car.club ||= { fund: purse(G, 15), lv: { std: 0, trn: 0, med: 0, sct: 0 }, job: null });
export const level = (G, k) => G.car?.club?.lv[k] || 0;
export const earn = (G, v) => {
  const h = house(G);
  h.fund = +Math.max(0, h.fund + v).toFixed(1);
};
export function buildCheck(G, k) {
  const h = house(G);
  if (h.lv[k] >= TOP) return 'Nothing left to improve';
  if (h.job) return 'The builders are busy';
  if (h.fund < costOf(G, k)) return 'Not enough in the club fund';
  return '';
}
export function build(G, k) {
  const w = buildCheck(G, k);
  if (w) return w;
  const h = house(G);
  const l = h.lv[k];
  earn(G, -costOf(G, k));
  h.job = { k, left: TIME[l], of: TIME[l] };
  return '';
}
/** Money moved between the club fund and transfers. Only for games with a transfer budget. */
export function shift(G, v) {
  const h = house(G);
  if (G.bank === null || (v > 0 ? G.bank < v : h.fund < -v)) return false;
  G.bank = +(G.bank - v).toFixed(1);
  earn(G, v);
  return true;
}
const crowd = (G) => (1 + (G.car.fans - 40) * 0.02) * (1 + 0.15 * level(G, 'std'));
export const gate = (G) => +(clamp(crowd(G), 0.4, 5) * divOf(G).cash).toFixed(1) || 0.1;
/** After a league matchday: gate money, and the builders get on with it. */
export function houseRound(G, f) {
  const h = house(G);
  if (f.h === YOU) earn(G, gate(G));
  if (h.job && --h.job.left <= 0) {
    h.lv[h.job.k]++;
    G.news.push({
      r: f.r,
      t: `${PARTS[h.job.k][0]} finished: now level ${h.lv[h.job.k]}. ${PARTS[h.job.k][2](h.lv[h.job.k])}.`,
      k: 'good',
    });
    h.job = null;
  }
}
/** What the scouts think a player could become. Better scouts give a narrower answer. */
export function report(G, p) {
  const l = level(G, 'sct');
  if (!l) return '';
  const w = [0, 6, 4, 3, 2, 1][l];
  const lo = Math.max(p.ovr, p.pot - w + (p.id % 2));
  const hi = Math.min(95, Math.max(lo, p.pot + Math.floor(w / 2)));
  return hi <= p.ovr + 1
    ? 'He is about as good as he will get.'
    : `He could reach ${lo === hi ? lo : `${lo} to ${hi}`}.`;
}
