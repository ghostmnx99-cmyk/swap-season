// What makes one player different from another. A trait is a strength, worked out from this game's own
// estimated ratings and a fixed roll per player. They are invented for the game, not claims about real people.
import { hash } from './rng.js';
import { GROUP } from './team.js';

/** key: [name, what it does, who can have it (player) => weight] */
export const TRAITS = {
  long: [
    'Long-range shooter',
    'Tries his luck from 30 yards and more, and scores more of them.',
    (p) => (['CM', 'AM', 'DM', 'RW', 'LW', 'ST'].includes(p.pos[0]) ? p.att - 62 : 0),
  ],
  ice: [
    'Ice cold',
    'More likely to score when he is alone with the goalkeeper.',
    (p) => (['ST', 'AM', 'RW', 'LW'].includes(p.pos[0]) ? p.att - 64 : 0),
  ],
  sub: [
    'Super sub',
    'Your attack gets a lift for 20 minutes when he comes off the bench.',
    (p) => (GROUP[p.pos[0]] === 'ATT' && p.ovr < 84 ? 12 : 0),
  ],
  lead: [
    'Leader',
    'Steadies the defence for ten minutes after you concede.',
    (p) => (p.age >= 27 ? 6 + (p.age - 27) * 2 : 0),
  ],
  iron: ['Never stops running', 'Tires much more slowly in matches.', (p) => (p.pos[0] === 'GK' ? 0 : p.sta - 68)],
  tough: [
    'Hard tackler',
    'Wins more last-ditch tackles, but is booked more often.',
    (p) => (['CB', 'DM', 'RB', 'LB', 'CM'].includes(p.pos[0]) ? p.def - 64 : 0),
  ],
  fans: ['Crowd favourite', 'The home crowd lifts the team when he is on the pitch.', () => 5],
};
const KEYS = Object.keys(TRAITS);
/** A player's trait, or '' for the players who do not have one (about four in ten). */
export function trait(p) {
  if (hash('trait?', p.id) % 100 < 38) return '';
  const w = KEYS.map((k) => Math.max(0, TRAITS[k][2](p)));
  const sum = w.reduce((a, b) => a + b, 0);
  if (!sum) return '';
  let x = ((hash('trait', p.id) % 9973) / 9973) * sum;
  for (let i = 0; i < w.length; i++) {
    x -= w[i];
    if (x < 0) return KEYS[i];
  }
  return '';
}
export const has = (p, k) => trait(p) === k;
export const traitName = (p) => (trait(p) ? TRAITS[trait(p)][0] : '');
