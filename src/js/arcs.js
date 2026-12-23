// Storylines: something small that starts in your club, asks you to take a side, and plays out over the next few
// matches. One at a time. What happens is decided by your real results and team sheets.
import { rng, hash } from './rng.js';
import { YOU, squadOf, unavailable } from './season.js';
import { mor, team, board, fans, cash, myFx, uplift, lastRes, purse } from './career.js';
import { lastMd } from './world.js';

const P = (G, a) => G.players[a.p];
const side = (f) => (f.h === YOU ? 0 : 1);
const mine = (G, a) => G.fx.filter((f) => f.rev && f.r >= a.r0 && f.r < G.round);
const scored = (f, id) => f.ev.some((e) => e[0] === 'goal' && e[3] === id && e[5] !== 'og');
const lined = (f, id) => f.lu[side(f)].find((x) => x[0] === id);
const xp = (G, n) => (G.mg.xp += n);
const played = (G, id, r0) => G.fx.filter((f) => f.rev && f.r >= r0 && f.r < G.round && lined(f, id)?.[2] >= 20).length;
const pts = (l) => l.reduce((t, f) => t + (f.rev.res === 'W' ? 3 : f.rev.res === 'D' ? 1 : 0), 0);
const shut = (l) => l.filter((f) => f.sc[1 - side(f)] === 0).length;
/** An option that settles the matter on the spot. */
const end = (f) => ({ end: f });
/** An option that starts a target: reach n within so many matches. */
const goal = (n, within) => ({ n, within });

/**
 * gen: who or what it is about, or null when it does not fit.
 * opts: [label, detail, end(...) or goal(...)].
 * count: how far along you are. what: the target in words. win, lose: what it does and how it is told.
 */
export const ARCS = {
  kid: {
    gen: (G) => {
      const xi = G.clubs[YOU].xi;
      const l = squadOf(G, YOU)
        .filter((p) => p.age <= 21 && p.pot > p.ovr + 2 && !xi.includes(p.id) && !unavailable(p, G.round))
        .sort((a, b) => b.pot - a.pot);
      return l[0] && { p: l[0].id };
    },
    title: (G, a) => `${P(G, a).n} knocks on your door`,
    text: (G, a) =>
      `He is ${P(G, a).age}, he is first in and last out every day, and he wants to know if he has a future here.`,
    opts: [
      ['Promise him three matches', 'He must play 20 minutes or more in 3 of the next 6', goal(3, 6)],
      [
        'Ask your captain to look after him',
        'He learns quickly, but still wants to play',
        end((G, a) => {
          P(G, a).dev = (P(G, a).dev || 0) + 0.5;
          return 'The two of them stay behind after training every day now.';
        }),
      ],
      [
        'Tell him he is not ready',
        'Honest. He will not enjoy it',
        end((G, a) => {
          mor(P(G, a), -10);
          return 'He nods, closes the door quietly and goes for a long run.';
        }),
      ],
    ],
    count: (G, a) => played(G, a.p, a.r0),
    what: (G, a) => `Play ${P(G, a).n} in ${a.n} matches`,
    win: (G, a) => {
      uplift(P(G, a), 1);
      mor(P(G, a), 18);
      fans(G, 6);
      xp(G, 30);
      return `${P(G, a).n} looks like he belongs. He is now rated ${P(G, a).ovr}, and the fans have a song for him.`;
    },
    lose: (G, a) => {
      mor(P(G, a), -20);
      team(G, -2);
      return `You promised ${P(G, a).n} matches and he did not get them. The other young players noticed.`;
    },
  },
  drought: {
    gen: (G) => {
      const last = G.fx.filter((f) => f.rev && f.r < G.round).slice(-4);
      if (last.length < 4) return null;
      const p = G.clubs[YOU].xi
        .map((id) => G.players[id])
        .find((q) => q && ['ST', 'AM'].includes(q.pos[0]) && last.every((f) => lined(f, q.id) && !scored(f, q.id)));
      return p && { p: p.id };
    },
    title: (G, a) => `${P(G, a).n} cannot buy a goal`,
    text: (G, a) =>
      `Four matches without one. ${P(G, a).n} is snatching at everything and the papers have started to count.`,
    opts: [
      ['Tell the press he is your number one', 'He must score within the next 4 matches', goal(1, 4)],
      [
        'Stay behind and practise with him',
        'Sharper in front of goal, a little more tired',
        end((G, a) => {
          const p = P(G, a);
          p.form = Math.min(2, +(p.form + 0.8).toFixed(2));
          p.fit = Math.max(40, p.fit - 8);
          mor(p, 5);
          return 'Two hundred shots a day. By Friday he is smiling again.';
        }),
      ],
      [
        'Give him a week off',
        'Fresh legs, bruised pride',
        end((G, a) => {
          P(G, a).fit = 100;
          mor(P(G, a), -7);
          return 'He goes to the seaside. He says he did not think about football once. Nobody believes him.';
        }),
      ],
    ],
    count: (G, a) => (mine(G, a).some((f) => scored(f, a.p)) ? 1 : 0),
    what: (G, a) => `${P(G, a).n} scores`,
    win: (G, a) => {
      P(G, a).form = Math.min(2, +(P(G, a).form + 1).toFixed(2));
      mor(P(G, a), 20);
      fans(G, 4);
      xp(G, 25);
      return `${P(G, a).n} scores and runs straight to you. The whole bench ends up in a heap.`;
    },
    lose: (G, a) => {
      mor(P(G, a), -10);
      fans(G, -4);
      return `Still nothing from ${P(G, a).n}. The fans are asking why he plays every week.`;
    },
  },
  bet: {
    gen: (G) => (G.bank === null ? null : {}),
    title: () => 'The chairman fancies a wager',
    text: () =>
      'Over lunch, the chairman leans across the table. Win your next few and there is money in it for the team.',
    opts: [
      ['Two wins from three', 'Lose the bet and the board are a little less patient', goal(2, 3)],
      ['All three, for much more', 'Brave. The board will remember if you miss', goal(3, 3)],
      [
        'Politely decline',
        'Finish your soup',
        end((G) => {
          board(G, 1);
          return '“Sensible,” says the chairman, looking disappointed.';
        }),
      ],
    ],
    count: (G, a) => mine(G, a).filter((f) => f.rev.res === 'W').length,
    what: (G, a) => `Win ${a.n} of the next ${a.within}`,
    win: (G, a) => {
      const v = purse(G, a.n === 3 ? 20 : 8);
      cash(G, v);
      board(G, 4);
      xp(G, 30);
      return `The chairman pays up. £${v}m goes into your transfer budget.`;
    },
    lose: (G, a) => {
      board(G, a.n === 3 ? -5 : -3);
      return 'The chairman sends you the bill for lunch.';
    },
  },
  pundit: {
    gen: (G) => (G.round > 4 ? {} : null),
    title: () => 'A TV pundit has it in for you',
    text: (G) =>
      `He spent ten minutes last night explaining why ${G.clubs[YOU].name} are “easy to play against”. The clip is everywhere.`,
    opts: [
      ['Pin it to the dressing room wall', 'Take 7 points from the next 4 matches', goal(7, 4)],
      [
        'Invite him to training',
        'Let him see for himself',
        end((G) => {
          fans(G, 4);
          return 'He lasts eleven minutes in the passing drill. The fans love the video.';
        }),
      ],
      [
        'Do not mention it',
        'It is only television',
        end((G) => {
          board(G, 1);
          return 'Nobody mentions it. Everybody has seen it.';
        }),
      ],
    ],
    count: (G, a) => pts(mine(G, a)),
    what: (G, a) => `Take ${a.n} points from ${a.within} matches`,
    win: (G) => {
      team(G, 7);
      fans(G, 6);
      xp(G, 40);
      return '“I got that one wrong,” he says, live on air. Your players make it their ringtone.';
    },
    lose: (G) => {
      team(G, -4);
      return 'He is back on screen with a bigger smile and a longer list.';
    },
  },
  hair: {
    gen: () => ({}),
    title: () => 'Your goalkeeping coach makes a bet',
    text: () =>
      '“Two clean sheets in the next four and I will shave my head. If not, you shave yours.” The players are listening.',
    opts: [
      ['Shake on it', 'Keep 2 clean sheets in the next 4', goal(2, 4)],
      ['“Make it three.”', 'Keep 3 clean sheets in the next 4, for a bigger reward', goal(3, 4)],
      [
        'You like your hair',
        'No bet',
        end((G) => {
          team(G, -1);
          return 'The players boo. Somebody makes a chicken noise.';
        }),
      ],
    ],
    count: (G, a) => shut(mine(G, a)),
    what: (G, a) => `Keep ${a.n} clean sheets`,
    win: (G, a) => {
      team(G, a.n === 3 ? 12 : 8);
      xp(G, a.n === 3 ? 60 : 30);
      return 'The clippers come out in the dressing room. The whole squad takes a turn.';
    },
    lose: (G) => {
      team(G, 2);
      fans(G, 4);
      return 'A deal is a deal. You take the next press conference in a woolly hat.';
    },
  },
  grudge: {
    gen: (G) => {
      const f = [1, 2].map((n) => myFx(G, G.round + n)).find((x) => x && x.h === YOU);
      return f ? { o: f.a, fr: f.r } : null;
    },
    title: (G, a) => `${G.clubs[a.o].name} fans have made a banner about you`,
    text: (G, a) => `It is not flattering, and it is on its way to your ground on matchday ${a.fr}.`,
    opts: [
      ['Promise your fans a win', 'Beat them when they visit', { n: 1, till: 1 }],
      [
        'Laugh it off',
        'It is quite a good drawing',
        end((G) => {
          fans(G, 1);
          return 'You ask if you can keep it afterwards.';
        }),
      ],
    ],
    count: (G, a) => (mine(G, a).some((f) => f.r === a.fr && f.rev.res === 'W') ? 1 : 0),
    what: (G, a) => `Beat ${G.clubs[a.o].name} on matchday ${a.fr}`,
    win: (G) => {
      fans(G, 11);
      team(G, 5);
      xp(G, 35);
      return 'The banner goes home early. Your name is sung all the way to the station.';
    },
    lose: (G) => {
      fans(G, -9);
      return 'You promised, and it did not happen. The banner is now on a T-shirt.';
    },
  },
  farewell: {
    gen: (G) => {
      const l = squadOf(G, YOU)
        .filter((p) => p.age >= 33 && p.pos[0] !== 'GK' && p.ovr >= 68)
        .sort((a, b) => b.age - a.age);
      return l[0] && { p: l[0].id };
    },
    title: (G, a) => `${P(G, a).n} is thinking about the end`,
    text: (G, a) =>
      `At ${P(G, a).age}, he can feel his knees when it rains. He would love one more proper run in the team.`,
    opts: [
      ['Give him his run', 'He must play 20 minutes or more in 3 of the next 6', goal(3, 6)],
      [
        'Ask him to coach the young players',
        'They improve, and he feels wanted',
        end((G, a) => {
          squadOf(G, YOU)
            .filter((p) => p.age <= 21)
            .forEach((p) => (p.dev = (p.dev || 0) + 0.25));
          mor(P(G, a), 3);
          return 'He turns up on the first morning with a whistle and forty cones.';
        }),
      ],
      [
        'Tell him places are earned',
        'The same rules for everybody',
        end((G, a) => {
          mor(P(G, a), -9);
          board(G, 1);
          return '“Fair enough, boss,” he says. It takes him a while to stand up.';
        }),
      ],
    ],
    count: (G, a) => played(G, a.p, a.r0),
    what: (G, a) => `Play ${P(G, a).n} in ${a.n} matches`,
    win: (G, a) => {
      mor(P(G, a), 20);
      team(G, 7);
      fans(G, 7);
      xp(G, 30);
      return `${P(G, a).n} leaves the pitch to a standing ovation from both sets of fans. There is something in your eye.`;
    },
    lose: (G, a) => {
      mor(P(G, a), -15);
      team(G, -4);
      return `${P(G, a).n} says he understands. The rest of the dressing room does not.`;
    },
  },
  streak: {
    gen: (G) => {
      const l = lastRes(G, 4);
      return l.length === 4 && !l.includes('L') ? {} : null;
    },
    title: () => 'Four unbeaten, and people are talking',
    text: () =>
      'The local paper has started a counter on its front page. The players keep pretending they have not seen it.',
    opts: [
      ['Go for the record', 'Stay unbeaten for 4 more', { n: 4, within: 4, strict: 1 }],
      [
        '“One match at a time.”',
        'The classic',
        end((G) => {
          team(G, 2);
          return 'You say it eleven times in one press conference. A club record.';
        }),
      ],
    ],
    count: (G, a) => mine(G, a).filter((f) => f.rev.res !== 'L').length,
    what: () => 'Stay unbeaten for 4 more matches',
    win: (G) => {
      fans(G, 9);
      board(G, 5);
      xp(G, 60);
      return 'Eight unbeaten. The paper prints your face on the front page, and only slightly stretched.';
    },
    lose: (G) => {
      board(G, -1);
      return 'All runs end. The counter comes down overnight.';
    },
  },
};
/** The part of the storyline the page needs. */
export function arcNow(G) {
  const a = G.car?.arc;
  const d = a && ARCS[a.k];
  if (!d || (a.p && (!P(G, a) || P(G, a).c !== YOU))) return null;
  const on = a.pick != null;
  const n = on ? Math.min(a.n, d.count(G, a)) : 0;
  return {
    a,
    title: d.title(G, a),
    text: d.text(G, a),
    opts: d.opts,
    on,
    what: on ? d.what(G, a) : '',
    n,
    of: a.n,
    left: on ? Math.max(0, a.by - G.round + 1) : 0,
  };
}
const close = (G, a, title, text, ok) => {
  G.car.arc = null;
  G.car.arcNext = G.round + 2;
  G.car.tales = [
    { s: G.car.season, r: Math.min(lastMd(G), G.round), t: title, x: text, ok },
    ...(G.car.tales || []),
  ].slice(0, 12);
  return { title, text, ok };
};
/** Take a side. Returns what happened when that settles it, or null when the story goes on. */
export function pickArc(G, i) {
  const v = arcNow(G);
  const o = v && !v.on && v.opts[i];
  if (!o) return null;
  const a = v.a;
  if (o[2].end) return close(G, a, v.title, o[2].end(G, a), 0);
  const g = o[2];
  Object.assign(a, { pick: i, n: g.n, r0: G.round, by: g.till ? a.fr : G.round + g.within - 1 });
  a.within = g.within;
  a.strict = g.strict;
  return null;
}
/** After every matchday: settle a story, or start a new one. */
export function arcRound(G) {
  const c = G.car;
  c.told = null;
  if (c.arc) {
    const v = arcNow(G);
    const a = c.arc;
    if (!v) {
      c.arc = null;
    } // he has left the club
    else if (!v.on) {
      if (G.round > a.r + 1) c.arc = null; // you never answered, and life moved on
    } else {
      const d = ARCS[a.k];
      const left = a.by - G.round + 1;
      const lost = a.strict && v.n < G.round - a.r0;
      if (v.n >= a.n) c.told = close(G, a, v.title, d.win(G, a), 1);
      else if (left <= 0 || lost) c.told = close(G, a, v.title, d.lose(G, a), -1);
    }
  }
  if (c.arc || G.round < Math.max(2, c.arcNext || 0) || G.round > 32) return;
  const r = rng(hash(G.seed, 'arc', G.round, c.season));
  const seen = c.arcs || [];
  for (const k of Object.keys(ARCS)
    .map((x) => [seen.lastIndexOf(x) + r() * 0.9, x])
    .sort((x, y) => x[0] - y[0])
    .map((x) => x[1])) {
    const g = ARCS[k].gen(G, r);
    if (!g) continue;
    c.arc = { k, r: G.round, ...g };
    c.arcs = [...seen, k].slice(-20);
    break;
  }
}
/** A question from the press after a match, with three honest answers. */
export function pressAfter(G, f) {
  const s = side(f);
  const l = f.lu[s].filter((x) => x[2] >= 30 && G.players[x[0]]?.c === YOU);
  if (!l.length) return null;
  const best = l.reduce((a, b) => (b[3] > a[3] ? b : a));
  const worst = l.reduce((a, b) => (b[3] < a[3] ? b : a));
  const B = G.players[best[0]];
  const W = G.players[worst[0]];
  const d = f.sc[s] - f.sc[1 - s];
  const roll = (k) => hash(G.seed, f.i, k) % 100;
  return {
    q:
      d > 2
        ? 'That was a statement. Who gets the credit?'
        : d > 0
          ? 'Three points. Are you happy with that?'
          : d === 0
            ? 'A point gained, or two dropped?'
            : d < -2
              ? 'That was hard to watch. Who is to blame?'
              : 'Fine margins today. What do you say to your players?',
    opts: [
      [
        `“${B.n} was superb.”`,
        () => {
          mor(B, 8);
          return `${B.n} saves the clip on his phone.`;
        },
      ],
      [
        d > 0 ? '“That was a team effort.”' : '“That one is on me.”',
        () => {
          team(G, d > 0 ? 2 : 4);
          if (d <= 0) board(G, -1);
          return d > 0 ? 'Everybody walks out a little taller.' : 'The players know you took that for them.';
        },
      ],
      [
        `“I expect more from ${W.n}.”`,
        () => {
          const ok = roll('press') < 50;
          mor(W, ok ? 4 : -12);
          if (ok) W.form = Math.min(2, +(W.form + 0.7).toFixed(2));
          return ok ? `${W.n} is first at training the next morning.` : `${W.n} does not speak to you for two days.`;
        },
      ],
    ],
  };
}
/** The next morning's back page: a headline and a line under it, from what really happened. */
export function backPage(G, f) {
  const s = side(f);
  const [a, b] = [f.sc[s], f.sc[1 - s]];
  const me = G.clubs[YOU].name;
  const op = G.clubs[f.h === YOU ? f.a : f.h]?.name || 'the visitors';
  const nm = (id) => G.players[id]?.n || 'somebody';
  const goals = f.ev.filter((e) => e[0] === 'goal');
  const my = goals.filter((e) => e[2] === s);
  const count = {};
  my.filter((e) => e[5] !== 'og').forEach((e) => (count[e[3]] = (count[e[3]] || 0) + 1));
  const top = Object.entries(count).sort((x, y) => y[1] - x[1])[0];
  let run = 0;
  let low = 0;
  goals.forEach((e) => {
    run += e[2] === s ? 1 : -1;
    low = Math.min(low, run);
  });
  const last = goals.at(-1);
  const far = my.filter((e) => e[6]?.k === 'long' && e[6].y >= 25)[0];
  const red = f.ev.some((e) => e[0] === 'red' && e[2] === s);
  const mom = f.mom;
  const pickH = (l) => l[(f.r + (G.seed % 7)) % l.length];
  const out = (head, sub, p = mom) => ({ head, sub, p });
  const yds = far && Math.round(Math.hypot((far[6].x - 50) * 0.68, far[6].y) * 1.0936);
  if (top?.[1] >= 3) {
    return out(
      pickH(['THE MATCH BALL IS HIS', 'THREE AND EASY']),
      `${nm(+top[0])} scores ${top[1]} as ${me} beat ${op} ${a}–${b}.`.replace('beat', a > b ? 'beat' : 'meet'),
      +top[0],
    );
  }
  if (a > b && last && last[1] >= 88 && last[2] === s && a - b === 1) {
    return out(
      pickH(['BEDLAM!', 'SO LATE, SO SWEET', 'STOPPAGE TIME STORY']),
      `${nm(last[3])} wins it for ${me} at the very end.`,
      last[3],
    );
  }
  if (far && a >= b) {
    return out(
      pickH(['FROM DOWNTOWN', 'HIT IT, THEY SAID', 'POSTCODE GOAL']),
      `${nm(far[3])} scores from ${yds} yards against ${op}.`,
      far[3],
    );
  }
  if (a > b && low <= -2) return out('BACK FROM THE DEAD', `Two down, and ${me} still beat ${op} ${a}–${b}.`);
  if (a > b && red) return out('TEN MEN, ONE HEART', `${me} lose a player but not the match.`);
  if (a - b >= 4) {
    return out(pickH(['NO MERCY', 'RAMPANT', 'STOP, THEY HAVE HAD ENOUGH']), `${me} put ${a} past ${op}.`);
  }
  if (b - a >= 4) {
    return out(pickH(['A LONG WAY HOME', 'LOOK AWAY NOW']), `${op} score ${b}. ${me} have questions to answer.`);
  }
  if (a > b && !b) {
    return out(
      pickH(['LOCKED OUT', 'NOTHING GETS THROUGH', 'JOB DONE', 'SHUT TIGHT', 'CLEAN AS A WHISTLE']),
      `${me} win ${a}–0 and give ${op} nothing.`,
    );
  }
  if (a > b) {
    return out(
      pickH([
        'THAT WILL DO NICELY',
        'POINTS IN THE BAG',
        'WORTH THE TICKET',
        'HARD WORK PAYS',
        'SING ALL THE WAY HOME',
      ]),
      `${me} beat ${op} ${a}–${b}.`,
    );
  }
  if (a === b && !a) {
    return out(
      pickH(['ANYONE FOR A CUP OF TEA?', 'YOU HAD TO BE THERE. OR NOT']),
      `${me} and ${op} cancel each other out.`,
    );
  }
  if (a === b && last[2] === s && last[1] >= 85) {
    return out('SAVED AT THE BELL', `${nm(last[3])} rescues a point for ${me}.`, last[3]);
  }
  if (a === b) {
    return out(
      pickH(['HONOURS EVEN', 'NOTHING BETWEEN THEM', 'SPLIT DOWN THE MIDDLE']),
      `${me} ${a}–${b} ${op}. Both will think they could have won it.`,
    );
  }
  if (last && last[1] >= 88 && last[2] !== s && b - a === 1) {
    return out('CRUEL', `${op} win it with almost the last kick.`);
  }
  if (red) return out('SEEING RED', `${me} lose a man and the match.`);
  return out(
    pickH(['BACK TO WORK', 'NOT THEIR DAY', 'WHAT WENT WRONG?', 'A LONG DRIVE HOME', 'LEFT WANTING']),
    `${op} beat ${me} ${b}–${a}.`,
  );
}
