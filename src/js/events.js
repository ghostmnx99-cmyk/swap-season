// The inbox: messages that need an answer. Each option changes something and returns the outcome in words.
import { rng, hash } from './rng.js';
import { YOU, squadOf, table, move, unavailable, sellOffer, sellCheck, ord, winOpen } from './season.js';
import { pick, mail, mor, team, board, fans, myFx, cash, lastRes, purse } from './career.js';
import { lastMd } from './world.js';

import { RIVAL_EV, suitor, boss, nudge } from './rivals.js';
import { ROOM_EV } from './room.js';
import { level } from './clubhouse.js';

// --- inbox events. Each option returns the outcome in words. ---------------
const P = (G, m) => G.players[m.p];
export const EV = {
  ...RIVAL_EV,
  ...ROOM_EV,
  minutes: {
    gen: (G) => {
      const y = G.clubs[YOU];
      const l = squadOf(G, YOU)
        .filter(
          (p) => !y.xi.includes(p.id) && !unavailable(p, G.round) && p.pos[0] !== 'GK' && p.ovr >= 74 && p.mor < 62,
        )
        .sort((a, b) => b.ovr - a.ovr);
      if (!l.length) return null;
      const p = l[0];
      return {
        p: p.id,
        from: p.n,
        subj: 'I want to play',
        text: `${p.n} has come to see you. He feels he is good enough to start and is not happy on the bench.`,
      };
    },
    opts: [
      [
        'Promise him a start soon',
        (G, m) => {
          G.car.prom.push({ p: m.p, by: G.round + 3, min: P(G, m).s.min });
          mor(P(G, m), 14);
          return 'He leaves happy, but he expects to play in the next three matches.';
        },
      ],
      [
        'Tell him to earn it in training',
        (G, m) => {
          if (hash(G.seed, m.id) % 2) {
            mor(P(G, m), 5);
            P(G, m).dev = (P(G, m).dev || 0) + 0.3;
            return 'He takes it as a challenge and trains harder.';
          }
          mor(P(G, m), -7);
          return 'He does not like the answer.';
        },
      ],
      [
        'Tell him he is not in your plans',
        (G, m) => {
          mor(P(G, m), -18);
          board(G, 1);
          return 'Honest, but harsh. Expect him to want a move.';
        },
      ],
    ],
  },
  big: {
    gen: (G) => {
      const f = myFx(G, G.round);
      if (!f) return null;
      const o = f.h === YOU ? f.a : f.h;
      const t = table(G).find((x) => x.id === o);
      if (t.pos > 5 || G.round < 4) return null;
      return {
        from: 'Press officer',
        subj: `Press conference: ${G.clubs[o].name}`,
        text: `The press want your view before the match against ${G.clubs[o].name}, who are ${ord(t.pos)}.`,
      };
    },
    opts: [
      [
        '"We can beat anyone."',
        (G) => {
          team(G, 3);
          fans(G, 3);
          board(G, -1);
          return 'The players and fans love it. The board hope you can back it up.';
        },
      ],
      [
        '"They are favourites."',
        (G) => {
          team(G, 1);
          fans(G, -2);
          return 'It takes some pressure off the players.';
        },
      ],
      ['Say as little as possible', () => 'A dull press conference. Nobody minds.'],
    ],
  },
  hot: {
    gen: (G) => {
      const l = lastRes(G, 3);
      if (l !== 'WWW') return null;
      return {
        from: 'Press officer',
        subj: 'Three wins in a row',
        text: 'Reporters are asking how far this team can go.',
      };
    },
    opts: [
      [
        'Praise the players',
        (G) => {
          team(G, 4);
          return 'The dressing room is buzzing.';
        },
      ],
      [
        'Keep their feet on the ground',
        (G) => {
          board(G, 2);
          team(G, 1);
          return 'The board like your calm approach.';
        },
      ],
      [
        'Talk up your own tactics',
        (G) => {
          fans(G, 2);
          team(G, -2);
          return 'The fans enjoy it, but some players roll their eyes.';
        },
      ],
    ],
  },
  cold: {
    gen: (G) => {
      const l = lastRes(G, 3);
      if (l.length < 3 || l.includes('W') || l === 'DDD') return null;
      return {
        from: 'Press officer',
        subj: 'Questions about results',
        text: 'After a poor run, the press want to know who is responsible.',
      };
    },
    opts: [
      [
        'Take the blame yourself',
        (G) => {
          team(G, 6);
          board(G, -2);
          return 'The players appreciate it. The board notice too.';
        },
      ],
      [
        'Say the players must do better',
        (G) => {
          const ok = hash(G.seed, G.round, 'cold') % 3 === 0;
          team(G, ok ? 5 : -6);
          return ok ? 'It works. They want to prove a point.' : 'It goes down badly in the dressing room.';
        },
      ],
      [
        'Point to bad luck',
        (G) => {
          fans(G, -3);
          return 'The fans are not convinced.';
        },
      ],
    ],
  },
  bust: {
    gen: (G, r) => {
      const l = squadOf(G, YOU).filter((p) => p.s.min > 0 || p.ovr > 72);
      if (l.length < 6) return null;
      const a = pick(r, l);
      const b = pick(
        r,
        l.filter((x) => x !== a),
      );
      return {
        p: a.id,
        q: b.id,
        from: 'Assistant',
        subj: 'Training ground row',
        text: `${a.n} and ${b.n} had to be separated in training today.`,
      };
    },
    opts: [
      [
        'Fine them both',
        (G, m) => {
          mor(P(G, m), -5);
          mor(G.players[m.q], -5);
          board(G, 2);
          team(G, 1);
          return 'Two unhappy players, but everyone knows the rules now.';
        },
      ],
      [
        'Sit them down together',
        (G, m) => {
          const ok = hash(G.seed, m.id, 'b') % 10 < 7;
          mor(P(G, m), ok ? 5 : -4);
          mor(G.players[m.q], ok ? 5 : -4);
          return ok ? 'They shake hands and move on.' : 'They are still not talking.';
        },
      ],
      [
        'Let it go',
        (G) => {
          team(G, -2);
          return 'The rest of the squad think you should have stepped in.';
        },
      ],
    ],
  },
  rush: {
    gen: (G) => {
      const l = squadOf(G, YOU)
        .filter((p) => p.hurt > G.round && p.hurt <= G.round + 2 && p.ovr >= 76)
        .sort((a, b) => b.ovr - a.ovr);
      if (!l.length) return null;
      const p = l[0];
      return {
        p: p.id,
        from: 'Physio',
        subj: `${p.n} is nearly fit`,
        text: `${p.n} is due back on matchday ${p.hurt}. He could play the next match, but there is a real chance the injury returns.`,
      };
    },
    opts: [
      [
        'Bring him back early',
        (G, m) => {
          const p = P(G, m);
          if (hash(G.seed, m.id, 'x') % 100 < 35) {
            p.hurt = G.round + 4;
            mor(p, -6);
            return 'The injury flares up in training. He is out for another four matches.';
          }
          delete p.hurt;
          p.fit = 74;
          mor(p, 6);
          return 'He comes through training. He is available, though short of fitness.';
        },
      ],
      [
        'Give him time',
        (G, m) => {
          mor(P(G, m), 2);
          return 'He will be back when he is ready.';
        },
      ],
    ],
  },
  sponsor: {
    gen: (G) =>
      G.bank === null
        ? null
        : {
            from: 'Commercial team',
            subj: 'A sponsor wants a stadium deal',
            text: `A betting company will pay £${purse(G, 12)}m to put its name all over your stadium. Fans will not like it.`,
          },
    opts: [
      [
        'Take the money',
        (G) => {
          cash(G, purse(G, 12));
          fans(G, -9);
          board(G, 4);
          return `£${purse(G, 12)}m goes into your transfer budget. The fans are angry.`;
        },
      ],
      [
        'Turn it down',
        (G) => {
          fans(G, 6);
          board(G, -3);
          return 'The fans sing your name. The board sigh.';
        },
      ],
    ],
  },
  youth: {
    gen: (G, r) => {
      const l = squadOf(G, YOU).filter((p) => p.age <= 21 && p.pot > p.ovr + 3);
      if (!l.length) return null;
      const p = pick(r, l);
      return {
        p: p.id,
        from: 'Academy coach',
        subj: `${p.n} is impressing`,
        text: `${p.n} (${p.age}) has been outstanding in training. How should we handle him?`,
      };
    },
    opts: [
      [
        'Give him extra coaching',
        (G, m) => {
          P(G, m).dev = (P(G, m).dev || 0) + 0.7;
          mor(P(G, m), 5);
          return 'He is improving quickly.';
        },
      ],
      [
        'Have a senior player mentor him',
        (G, m) => {
          P(G, m).dev = (P(G, m).dev || 0) + 0.4;
          const c = G.players[G.clubs[YOU].cap];
          if (c) mor(c, 4);
          return 'Your captain takes him under his wing. Both enjoy it.';
        },
      ],
      ['Keep things as they are', () => 'No rush. He has time.'],
    ],
  },
  open: {
    gen: () => ({
      from: 'Fan club',
      subj: 'Open training session?',
      text: 'Supporters have asked to watch training this week.',
    }),
    opts: [
      [
        'Open the gates',
        (G) => {
          fans(G, 6);
          squadOf(G, YOU).forEach((p) => {
            p.fit = Math.max(40, p.fit - 3);
          });
          return 'Hundreds of children go home with autographs. Training was a little less useful.';
        },
      ],
      [
        'Not this week',
        (G) => {
          fans(G, -2);
          return 'They understand, mostly.';
        },
      ],
    ],
  },
  tired: {
    gen: (G) => {
      const y = G.clubs[YOU];
      const l = y.xi
        .map((x) => G.players[x])
        .filter((p) => p && p.fit < 76 && p.pos[0] !== 'GK')
        .sort((a, b) => a.fit - b.fit);
      if (!l.length) return null;
      return {
        p: l[0].id,
        from: 'Fitness coach',
        subj: `${l[0].n} is running on empty`,
        text: `${l[0].n} is at ${l[0].fit}% fitness. What do you want to do?`,
      };
    },
    opts: [
      [
        'Give him two days off',
        (G, m) => {
          const p = P(G, m);
          p.fit = Math.min(100, p.fit + 14);
          mor(p, 4);
          return 'He comes back fresher.';
        },
      ],
      [
        'He trains like everyone else',
        (G, m) => {
          P(G, m).dev = (P(G, m).dev || 0) + 0.1;
          return 'He gets on with it.';
        },
      ],
    ],
  },
  funds: {
    gen: (G) =>
      G.bank === null || G.car.board < 68 || G.jan.state !== 'before' || G.round < 12
        ? null
        : {
            from: 'The board',
            subj: 'Your January budget',
            text: 'We are pleased with how things are going. Is there anything you need?',
          },
    opts: [
      [
        'Ask for more money',
        (G) => {
          const ok = hash(G.seed, G.round, 'f') % 100 < G.car.board;
          if (ok) {
            cash(G, purse(G, 25));
            return `Approved. £${purse(G, 25)}m has been added to your budget.`;
          }
          board(G, -4);
          return 'They say no, and seem a little annoyed.';
        },
      ],
      [
        'Ask for a smaller amount',
        (G) => {
          cash(G, purse(G, 10));
          return `Approved. £${purse(G, 10)}m has been added to your budget.`;
        },
      ],
      [
        'Say you are happy with what you have',
        (G) => {
          board(G, 5);
          return 'They like that answer.';
        },
      ],
    ],
  },
  meal: {
    gen: (G) =>
      lastRes(G, 1) === 'W'
        ? {
            from: G.players[G.clubs[YOU].cap]?.n || 'The captain',
            subj: 'Team night out?',
            text: 'The lads would like to celebrate the win together. Is that all right with you?',
          }
        : null,
    opts: [
      [
        'Yes, and it is on you',
        (G) => {
          team(G, 5);
          squadOf(G, YOU).forEach((p) => {
            p.fit = Math.max(40, p.fit - 2);
          });
          return 'A great night. A few sore heads the next morning.';
        },
      ],
      [
        'A quiet dinner only',
        (G) => {
          team(G, 2);
          return 'A sensible evening. Everyone was home by ten.';
        },
      ],
      [
        'No, the next match matters more',
        (G) => {
          team(G, -3);
          board(G, 1);
          return 'There is some grumbling.';
        },
      ],
    ],
  },
  virus: {
    gen: () => ({
      from: 'Club doctor',
      subj: 'A bug is going round',
      text: 'Three players have gone home from training looking green. It could spread before the weekend.',
    }),
    opts: [
      [
        'Close the training ground for two days',
        (G) => {
          squadOf(G, YOU).forEach((p) => (p.dev = (p.dev || 0) - 0.05));
          return 'A quiet week. Nobody else goes down with it.';
        },
      ],
      [
        'Carry on, and wash your hands',
        (G, m) => {
          const bad = hash(G.seed, m.id, 'v') % 100 < 45;
          if (bad) {
            squadOf(G, YOU)
              .filter((p) => hash(G.seed, m.id, p.id) % 3 === 0)
              .forEach((p) => (p.fit = Math.max(40, p.fit - 18)));
          }
          return bad ? 'It spreads. Several players will be short of energy.' : 'You get away with it.';
        },
      ],
    ],
  },
  bus: {
    gen: (G) =>
      myFx(G, G.round)?.a === YOU
        ? {
            from: 'Kit manager',
            subj: 'The team bus has broken down',
            text: 'You are on the hard shoulder with two hours to go. The driver says it is “probably the alternator”.',
          }
        : null,
    opts: [
      [
        'Order twelve taxis',
        (G) => {
          cash(G, -0.1);
          team(G, 2);
          return 'You arrive like a wedding party. £0.1m, and worth it for the photographs.';
        },
      ],
      [
        'Get out and push',
        (G) => {
          team(G, 6);
          squadOf(G, YOU).forEach((p) => (p.fit = Math.max(40, p.fit - 3)));
          return 'It starts first time. The players sing all the way there on slightly tired legs.';
        },
      ],
      [
        'Wait for the repair van',
        (G) => {
          team(G, -3);
          return 'It takes ninety minutes. So does the grumbling.';
        },
      ],
    ],
  },
  prank: {
    gen: (G, r) => {
      const l = squadOf(G, YOU).filter((p) => p.id !== G.clubs[YOU].cap);
      const p = pick(r, l);
      return {
        p: p.id,
        from: 'Assistant',
        subj: 'Popcorn',
        text: `Somebody has filled your car with popcorn. ${p.n} is trying very hard not to laugh.`,
      };
    },
    opts: [
      [
        'Get him back',
        (G, m) => {
          team(G, 5);
          mor(P(G, m), 5);
          return `${P(G, m).n} finds his boots in the freezer. The dressing room has not been this loud for weeks.`;
        },
      ],
      [
        'Make him clean it, one piece at a time',
        (G, m) => {
          team(G, 2);
          mor(P(G, m), -3);
          return 'It takes him four hours. Everyone brings a chair.';
        },
      ],
      [
        'Remind everyone this is a place of work',
        (G) => {
          team(G, -4);
          board(G, 2);
          return 'Silence. The board approve. Your seats still crunch.';
        },
      ],
    ],
  },
  armband: {
    gen: (G) => {
      const c = G.players[G.clubs[YOU].cap];
      const l = G.clubs[YOU].xi
        .map((x) => G.players[x])
        .filter((p) => p && p !== c && p.age >= 24)
        .sort((a, b) => b.ovr - a.ovr);
      if (!c || c.c !== YOU || !l[0]) return null;
      return {
        p: l[0].id,
        from: 'Senior players',
        subj: 'Who should wear the armband?',
        text: `Some of the players think ${l[0].n} should be captain instead of ${c.n}.`,
      };
    },
    opts: [
      [
        'Change the captain',
        (G, m) => {
          const c = G.players[G.clubs[YOU].cap];
          G.clubs[YOU].cap = m.p;
          if (c) mor(c, -12);
          mor(P(G, m), 12);
          return `${P(G, m).n} is your new captain. ${c?.n || 'The old one'} hands over the armband without a word.`;
        },
      ],
      [
        'Back your captain',
        (G, m) => {
          const c = G.players[G.clubs[YOU].cap];
          if (c) mor(c, 10);
          mor(P(G, m), -3);
          return 'That is the end of the discussion.';
        },
      ],
      [
        'Let the players vote',
        (G, m) => {
          const y = hash(G.seed, m.id, 'vote') % 2;
          if (y) G.clubs[YOU].cap = m.p;
          team(G, 3);
          return y
            ? `${P(G, m).n} wins the vote. The players like being asked.`
            : 'They vote to keep things as they are.';
        },
      ],
    ],
  },
  hotel: {
    gen: (G) =>
      myFx(G, G.round)?.a === YOU
        ? {
            from: 'Assistant',
            subj: 'Fireworks at 3am',
            text: 'Their supporters have found out which hotel you are in. Nobody is sleeping.',
          }
        : null,
    opts: [
      [
        'Move hotel in the middle of the night',
        (G) => {
          cash(G, -0.1);
          return 'Six hours of sleep in the end. It could have been worse.';
        },
      ],
      [
        'Late breakfast, and use it as fuel',
        (G) => {
          team(G, 5);
          squadOf(G, YOU).forEach((p) => (p.fit = Math.max(40, p.fit - 5)));
          return 'They are tired and very, very motivated.';
        },
      ],
    ],
  },
  letter: {
    gen: () => ({
      from: 'Ella, aged 8',
      subj: 'Please can we win',
      text: '“Dear manager, I have drawn a new tactic. It is a dragon. Can I be the mascot? From Ella.”',
    }),
    opts: [
      [
        'Invite her to be mascot',
        (G) => {
          fans(G, 5);
          team(G, 2);
          return 'She walks out with your captain and tells him to mark the dragon.';
        },
      ],
      [
        'Put the dragon on the tactics board',
        (G) => {
          team(G, 4);
          return 'It stays there all season. Nobody is allowed to rub it out.';
        },
      ],
    ],
  },
  grass: {
    gen: (G) =>
      myFx(G, G.round)?.h === YOU
        ? {
            from: 'Head groundsman',
            subj: 'How do you want the grass?',
            text: 'Home match coming up. I can leave it long and heavy, or cut it short and water it.',
          }
        : null,
    opts: [
      [
        'Short and wet',
        (G) => {
          squadOf(G, YOU)
            .filter((p) => p.mid >= 76)
            .forEach((p) => (p.form = Math.min(2, +(p.form + 0.3).toFixed(2))));
          return 'Like a snooker table. Your passers are delighted.';
        },
      ],
      [
        'Long and heavy',
        (G) => {
          squadOf(G, YOU)
            .filter((p) => p.def >= 76)
            .forEach((p) => (p.form = Math.min(2, +(p.form + 0.3).toFixed(2))));
          return 'It is like running through soup. Your defenders are delighted.';
        },
      ],
    ],
  },
  film: {
    gen: (G) =>
      G.bank === null
        ? null
        : {
            from: 'Commercial team',
            subj: 'A documentary crew wants in',
            text: `Cameras in the dressing room for a month, and £${purse(G, 6)}m for the budget. The players are not sure.`,
          },
    opts: [
      [
        'Let them in',
        (G) => {
          cash(G, purse(G, 6));
          team(G, -4);
          fans(G, 4);
          return `£${purse(G, 6)}m banked. One player has started doing his hair before training.`;
        },
      ],
      [
        'What happens in here stays in here',
        (G) => {
          team(G, 4);
          return 'A cheer goes up from behind the door. They were listening.';
        },
      ],
    ],
  },
  bid: {
    gen: (G, r) => {
      if (!winOpen(G)) return null;
      const l = squadOf(G, YOU).filter((p) => p.ovr >= 75 && !sellCheck(G, p));
      if (!l.length) return null;
      const p = r.pick(l, (x) => Math.exp((x.ovr - 78) * 0.2));
      const who = suitor(G, r);
      const o = who ? { to: who } : sellOffer(G, p);
      const fee = +(p.val * (1.05 + r() * 0.5 + (who ? 0.1 : 0) + level(G, 'sct') * 0.02)).toFixed(1);
      return {
        p: p.id,
        to: o.to,
        fee,
        from: G.clubs[o.to].name,
        subj: `Offer for ${p.n}`,
        text: `${G.clubs[o.to].name} have offered £${fee}m for ${p.n}.${who ? ` It comes straight from ${boss(G, who)}.` : ''} We value him at about £${p.val}m.`,
      };
    },
    opts: [
      [
        'Accept',
        (G, m) => {
          const p = P(G, m);
          if (!winOpen(G) || !p || p.c !== YOU || sellCheck(G, p)) return 'The deal can no longer be done.';
          const n = p.n;
          cash(G, m.fee);
          if (p.ovr > 82) fans(G, -6);
          move(G, p, m.to, m.fee);
          return `${n} has left for £${m.fee}m.`;
        },
      ],
      [
        'Reject',
        (G, m) => {
          const p = P(G, m);
          if (p && hash(G.seed, m.id, 'r') % 10 < 3) {
            mor(p, -10);
            return `${p.n} is disappointed. He wanted the move.`;
          }
          if (p) mor(p, 3);
          if (m.to && G.clubs[m.to]) nudge(G, m.to, -6);
          return 'Not for sale. The fans approve.';
        },
      ],
    ],
  },
};
export function answer(G, id, k) {
  const m = G.car.inbox.find((x) => x.id === +id);
  const o = m && EV[m.type]?.opts[k];
  if (!o || m.res !== undefined) return '';
  m.pick = o[0];
  m.res = m.p && !G.players[m.p] ? 'This is no longer relevant.' : o[1](G, m);
  return m.res;
}
export function inbox(G) {
  const c = G.car;
  const q = rng(hash(G.seed, 'mail', G.round));
  for (const m of c.inbox) {
    if (m.opts && m.res === undefined && (m.s !== c.season || m.r < G.round - 2 || G.round > lastMd(G))) {
      m.res = 'You did not answer in time.';
    }
  }
  if (G.over || G.round > lastMd(G) || c.inbox.filter((m) => m.opts && m.res === undefined).length >= 2) return;
  const pri = winOpen(G) && q() < 0.6 ? ['bid'] : [];
  if (rng(hash(G.seed, 'words', G.round))() < 0.6) pri.unshift('mind');
  const rest = Object.keys(EV)
    .filter((k) => k !== 'bid' && k !== 'mind' && !c.last.includes(k))
    .sort(() => q() - 0.5)
    .sort((a, b) => (EVW[b] || 0) - (EVW[a] || 0));
  if (!pri.length && q() > 0.68) return;
  for (const k of [...pri, ...rest]) {
    const e = EV[k].gen(G, q);
    if (!e) continue;
    mail(G, k, { ...e, opts: EV[k].opts.map((o) => o[0]) });
    if (k !== 'bid' && k !== 'mind') {
      c.last.push(k);
      if (c.last.length > 11) c.last.shift();
    }
    break;
  }
}
const EVW = { funds: 3, minutes: 2, rush: 2, cold: 2, hot: 2, feud: 1, tapup: 1 };
