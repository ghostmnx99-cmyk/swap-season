// Aces: one-off powers you win by meeting chapter targets. Most are played during a match, one per match.
// Every live ace goes through the same model as a normal decision, so its effect shows up in your influence.
import { YOU, squadOf } from './season.js';
import { uplift, mor, purse } from './career.js';
import { TACTICS } from './team.js';

const boost = (M, i, f, a, min, t) => M.mods.push({ i, f, a, t, end: M.min + min });

/** Aces to keep in your pocket. use() changes the match and may return false when it cannot be played. */
export const LIVE = {
  legs: {
    name: 'Second wind',
    text: 'All your outfield players get 16% of their energy back.',
    use: (M, i) => {
      for (const o of M.s[i].on) if (o.slot !== 'GK') o.e = Math.min(100, o.e + 16);
    },
  },
  crowd: {
    name: 'Raise the crowd',
    text: 'For 20 minutes you create far more, and they create a little less.',
    use: (M, i) => boost(M, i, 0.32, -0.12, 20, 'The crowd is right behind you'),
  },
  file: {
    name: 'Inside information',
    text: 'See the odds on every decision for the rest of the match, and know where they are weak.',
    use: (M, i) => {
      M.mg.see = true;
      boost(M, i, 0.08, -0.06, 120, 'You know how they play');
    },
  },
  wall: {
    name: 'Everybody back',
    text: 'For 20 minutes they create about half as much. So do you.',
    use: (M, i) => boost(M, i, -0.4, -0.65, 20, 'Everybody behind the ball'),
  },
  gamble: {
    name: 'All or nothing',
    text: 'For 15 minutes you create far more. They get some extra chances too.',
    use: (M, i) => boost(M, i, 0.52, 0.28, 15, 'You throw everything at them'),
  },
  routine: {
    name: 'Training-ground routine',
    text: 'Win a corner or a free kick in a good position, right now.',
    use: (M) => M.decide(['freekick', 'corner']),
  },
  nerve: {
    name: 'Mind games',
    text: 'Their manager loses his head: they drop their plan and go back to basics.',
    use: (M, i) => {
      Object.assign(M.s[1 - i].tac, TACTICS);
      boost(M, i, 0.05, -0.1, 120, 'You have rattled their manager');
    },
  },
};

/** Rewards that work straight away. ok() says whether the reward is any use today. */
export const NOW = {
  physio: {
    name: 'Specialist physio',
    text: 'Your injured players come back two matches sooner.',
    ok: (G) => squadOf(G, YOU).some((p) => p.hurt > G.round),
    use: (G) => {
      for (const p of squadOf(G, YOU)) if (p.hurt > G.round) p.hurt = Math.max(G.round, p.hurt - 2);
    },
  },
  camp: {
    name: 'Training camp',
    text: 'Your three best prospects each improve by a point.',
    ok: (G) => prospects(G).length === 3,
    use: (G) => prospects(G).forEach((p) => uplift(p, 1)),
  },
  funds: {
    name: 'Board bonus',
    text: 'The board add money to your transfer budget.',
    ok: (G) => G.bank !== null,
    use: (G) => {
      G.bank = +(G.bank + purse(G, 12)).toFixed(1);
    },
  },
  trip: {
    name: 'Team trip',
    text: 'A few days away together. Morale goes up across the squad.',
    ok: () => true,
    use: (G) => squadOf(G, YOU).forEach((p) => mor(p, 10)),
  },
};
const prospects = (G) =>
  squadOf(G, YOU)
    .filter((p) => p.age <= 23 && p.pot > p.ovr)
    .sort((a, b) => b.pot - a.pot)
    .slice(0, 3);

export const reward = (k) => LIVE[k] || NOW[k];
/** The most live aces you can hold. */
export const HAND = 5;
