// The other managers. Each has a way of doing things and remembers how his matches with you went.
// These characters are invented by the game and are tied to the club. They do not describe the real people in the jobs.
import { rng, hash } from './rng.js';
import { YOU } from './season.js';
import { lastMd } from './world.js';
import { clamp, mor, team, fans } from './career.js';

/** [name, what it means for you] */
export const KIND = {
  mind: ['Mind-games player', 'Tries to unsettle you in the week before a match.'],
  hot: ['Hothead', 'Takes defeat personally, and loses his cool when you answer back.'],
  gent: ['Gentleman', 'Respects a good result. Get on with him and he does business fairly.'],
  tact: ['Tactician', 'Studies you closely and always changes something to stop your plan.'],
  deal: ['Dealmaker', 'Always on the phone about your best players.'],
  show: ['Showman', 'Loves the cameras. The fans love it too when you play along.'],
};
export const kindOf = (G, id) => {
  const c = G.clubs[id];
  return Object.keys(KIND)[hash('boss', c.id, c.mgr) % 6];
};
export const boss = (G, id) => `the ${G.clubs[id].name} manager`;
const Boss = (G, id) => `The ${G.clubs[id].name} manager`;
/** v runs from −100 (a grudge) to 100 (respect). */
export const memory = (G, id) => {
  const q = ((G.car.rv ||= {})[id] ||= { v: 0, h: [], who: G.clubs[id].mgr });
  if (q.who !== G.clubs[id].mgr) Object.assign(q, { v: 0, h: [], who: G.clubs[id].mgr, why: '' });
  return q;
};
export const peek = (G, id) => {
  const q = G.car?.rv?.[id];
  return q && q.who === G.clubs[id]?.mgr ? q : { v: 0, h: [] };
};
export const feeling = (v) =>
  v <= -45
    ? 'Holds a grudge'
    : v <= -18
      ? 'Does not like you'
      : v < 18
        ? 'No strong feelings'
        : v < 45
          ? 'Respects you'
          : 'Admires you';
export const nudge = (G, id, d, why) => {
  const q = memory(G, id);
  q.v = clamp(Math.round(q.v + d), -100, 100);
  if (why) q.why = why;
};
/** What he takes away from a match against you. */
export function rivalAfter(G, f) {
  const s = f.h === YOU ? 0 : 1;
  const id = s ? f.h : f.a;
  if (!G.clubs[id] || G.clubs[id].guest) return;
  const q = memory(G, id);
  const k = kindOf(G, id);
  const d = f.sc[s] - f.sc[1 - s];
  q.v = Math.round(q.v * 0.85);
  q.h = [...q.h, [G.car.season, f.r, f.sc[s], f.sc[1 - s], f.cup ? 1 : 0]].slice(-8);
  const sc = `${f.sc[s]}–${f.sc[1 - s]}`;
  if (d >= 3) {
    nudge(
      G,
      id,
      k === 'gent' ? 12 : k === 'hot' || k === 'mind' ? -55 : -38,
      `You beat him ${sc}, and he has not forgotten it.`,
    );
  } else if (d > 0) nudge(G, id, k === 'gent' ? 15 : k === 'hot' ? -22 : k === 'mind' ? -14 : 4, `You beat him ${sc}.`);
  else if (d <= -3) nudge(G, id, k === 'gent' ? 6 : 14, `He beat you ${sc} and enjoyed it.`);
  else if (d < 0) nudge(G, id, 8, `He beat you ${sc}.`);
  if (q.v <= -45 && d >= 3) {
    G.news.push({
      r: Math.min(lastMd(G), G.round),
      t: `${Boss(G, id)} refused to shake your hand. He will be ready for you next time.`,
      k: 'bad',
    });
  }
}
/** Extra fight in a side whose manager has a score to settle. */
export const rivalLift = (G, id) => (peek(G, id).v <= -45 ? 0.45 : peek(G, id).v <= -18 ? 0.2 : 0);
/** A tactician prepares for one more thing than the others. */
export const studies = (G, id) => (G.clubs[id]?.guest ? 0 : kindOf(G, id) === 'tact' ? 1 : 0);
/** Friendly managers ask for less, and one with a grudge asks for more. */
export const friendPrice = (G, id) => {
  const v = G.clubs[id] && !G.clubs[id].guest && id !== YOU ? peek(G, id).v : 0;
  return v >= 45 ? 0.92 : v >= 18 ? 0.96 : v <= -45 ? 1.1 : 1;
};
/** What the last exchange of words does to your players in the next league match. */
export const wordsLift = (G, f) =>
  !f.cup && G.car?.mind?.r === f.r && G.car.mind.s === G.car.season ? G.car.mind.v : 0;
const mine = (G) => G.fx.find((f) => f.r === G.round && (f.h === YOU || f.a === YOU));
const opp = (G) => {
  const f = mine(G);
  return f && (f.h === YOU ? f.a : f.h);
};
const say = (G, v) => {
  G.car.mind = { r: G.round, s: G.car.season, v };
};
/** Messages from and about the other managers, in the same shape as the rest of the inbox. */
export const RIVAL_EV = {
  mind: {
    gen: (G) => {
      const id = opp(G);
      if (!id) return null;
      const k = kindOf(G, id);
      const q = peek(G, id);
      const r = rng(hash(G.seed, 'mind', G.round));
      const p =
        { mind: 0.75, hot: 0.3, show: 0.45, gent: 0.12, tact: 0.1, deal: 0.15 }[k] +
        (q.v <= -45 ? 0.45 : q.v <= -18 ? 0.2 : 0);
      if (r() > p) return null;
      const line =
        q.v <= -45
          ? `${Boss(G, id)} has brought up your last meeting again. The message is that this time will be different.`
          : k === 'gent' || q.v >= 40
            ? `${Boss(G, id)} has been full of praise for you. It might be real, or it might be meant to make your players comfortable.`
            : k === 'show'
              ? `${Boss(G, id)} has told the cameras to expect a show, with your team as the guests.`
              : [
                  `${Boss(G, id)} says the pressure is all on you this week.`,
                  `${Boss(G, id)} has wondered aloud whether your players are tired.`,
                  `${Boss(G, id)} says his team have already worked out how you play.`,
                ][r.int(3)];
      return {
        o: id,
        from: 'Press officer',
        subj: `Mind games before ${G.clubs[id].name}`,
        text: `${line} The press want your answer.`,
      };
    },
    opts: [
      [
        'Hit back',
        (G, m) => {
          const k = kindOf(G, m.o);
          nudge(G, m.o, -14, 'You had words before a match.');
          if (k === 'hot') {
            say(G, 0.4);
            return 'He loses his temper on camera. Your players love it.';
          }
          if (k === 'mind') {
            say(G, -0.35);
            return 'That is what he wanted. The whole week is about him now, not the match.';
          }
          fans(G, 2);
          say(G, 0.1);
          return 'The fans enjoy it. It is anybody’s guess whether it helps.';
        },
      ],
      [
        'Be generous about him',
        (G, m) => {
          const k = kindOf(G, m.o);
          nudge(G, m.o, 16, 'You spoke well of him.');
          say(G, k === 'mind' ? 0.35 : k === 'show' ? -0.1 : 0.15);
          return k === 'mind'
            ? 'He had an answer ready for everything except that.'
            : k === 'show'
              ? 'He takes the compliment and runs with it. The day is his.'
              : 'It takes the heat out of the week, and he will remember it.';
        },
      ],
      [
        'Laugh it off',
        (G, m) => {
          const k = kindOf(G, m.o);
          if (k === 'show') {
            fans(G, 4);
            say(G, 0.3);
            return 'A good joke at the right time. The clip is everywhere and your players are smiling.';
          }
          if (k === 'hot') nudge(G, m.o, -10);
          say(G, k === 'hot' ? 0.15 : 0);
          return k === 'hot' ? 'He does not see the funny side.' : 'It gets a laugh and everyone moves on.';
        },
      ],
      ['Say nothing', () => 'You let the football do the talking.'],
    ],
  },
  tapup: {
    gen: (G, r) => {
      if (G.round < 6) return null;
      const l = G.order.filter((id) => id !== YOU && (kindOf(G, id) === 'deal' || peek(G, id).v <= -45));
      if (!l.length) return null;
      const id = l[r.int(l.length)];
      const p = Object.values(G.players)
        .filter((x) => x.c === YOU && x.ovr >= 77)
        .sort((a, b) => b.ovr - a.ovr)[0];
      if (!p) return null;
      return {
        p: p.id,
        o: id,
        from: 'Your assistant',
        subj: `Someone is turning ${p.n}’s head`,
        text: `${Boss(G, id)} has told a journalist how much he admires ${p.n}. ${p.n} has read it, twice.`,
      };
    },
    opts: [
      [
        'Tell him he is the heart of your team',
        (G, m) => {
          mor(G.players[m.p], 6);
          return 'He needed to hear it. The newspaper goes in the bin.';
        },
      ],
      [
        'Ring the other manager and complain',
        (G, m) => {
          nudge(G, m.o, -15, 'You rang him to complain.');
          mor(G.players[m.p], 2);
          team(G, 1);
          return 'It is a short call. Your players hear about it and like that you stood up for them.';
        },
      ],
      [
        'Say every player has his price',
        (G, m) => {
          mor(G.players[m.p], -12);
          return 'He heard that as well. He is not happy.';
        },
      ],
      [
        'Leave it',
        (G, m) => {
          mor(G.players[m.p], -4);
          return 'It blows over, though he is a little distracted this week.';
        },
      ],
    ],
  },
};
/** Rivals who are likelier than others to come for your players. */
export const suitor = (G, r) => {
  const l = G.order.filter((id) => id !== YOU && (kindOf(G, id) === 'deal' || peek(G, id).v <= -18));
  return l.length && r() < 0.6 ? l[r.int(l.length)] : null;
};
