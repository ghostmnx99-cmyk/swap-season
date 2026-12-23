// The dressing room: who gets on, who leads, and who has fallen out. All of it is invented by the game.
// Friendships are worked out from the players themselves, so only fallings-out need to be stored.
import { hash } from './rng.js';
import { YOU, squadOf, unavailable } from './season.js';
import { GROUP } from './team.js';
import { lastMd } from './world.js';
import { mor, team, clamp } from './career.js';
import { trait } from './traits.js';

const shared = (a, b) =>
  (a.nat === b.nat && !a.gen ? 24 : 0) +
  (Math.abs(a.age - b.age) <= 2 ? 12 : Math.abs(a.age - b.age) >= 9 ? -10 : 0) +
  (GROUP[a.pos[0]] === GROUP[b.pos[0]] ? 8 : 0);
const spark = (a, b) => (hash('mates', Math.min(a.id, b.id), Math.max(a.id, b.id)) % 100) + shared(a, b);
/** Everyone's closest friends, at most three each. */
export function mates(G) {
  const sq = squadOf(G, YOU);
  const key = sq.map((p) => p.id).join();
  if (G.sq.mates?.key === key) return G.sq.mates.m;
  const L = [];
  for (let i = 0; i < sq.length; i++) {
    for (let j = i + 1; j < sq.length; j++) {
      const v = spark(sq[i], sq[j]);
      if (v >= 92) L.push([v, sq[i].id, sq[j].id]);
    }
  }
  L.sort((a, b) => b[0] - a[0]);
  const m = new Map(sq.map((p) => [p.id, []]));
  for (const [, a, b] of L) {
    if (m.get(a).length < 3 && m.get(b).length < 3) {
      m.get(a).push(b);
      m.get(b).push(a);
    }
  }
  G.sq.mates = { key, m };
  return m;
}
/** The three voices the others listen to. */
export function leaders(G) {
  const cap = G.clubs[YOU].cap;
  const v = (p) =>
    p.age * 1.3 + p.ovr * 0.6 + (hash('lead', p.id) % 14) + (trait(p) === 'lead' ? 14 : 0) + (p.id === cap ? 8 : 0);
  return squadOf(G, YOU)
    .slice()
    .sort((a, b) => v(b) - v(a))
    .slice(0, 3);
}
export const feuds = (G) => (G.car.feud || []).filter((q) => G.players[q.a]?.c === YOU && G.players[q.b]?.c === YOU);
/** How well the team plays for each other, 0 to 100, for a given eleven. */
export function unity(G, ids = G.clubs[YOU].xi) {
  const xi = new Set(ids);
  const m = mates(G);
  const sq = squadOf(G, YOU);
  const mood = sq.reduce((t, p) => t + (p.mor ?? 65), 0) / Math.max(1, sq.length);
  let links = 0;
  for (const id of xi) links += (m.get(id) || []).filter((x) => xi.has(x)).length / 2;
  const lead = leaders(G).filter((p) => xi.has(p.id)).length;
  let v = 44 + (mood - 65) * 0.55 + Math.min(12, links * 1.6) + lead * 4;
  for (const q of feuds(G)) v -= xi.has(q.a) && xi.has(q.b) ? 10 : 4;
  return Math.round(clamp(v, 5, 100));
}
export const unityWord = (v) =>
  v >= 74 ? 'One team' : v >= 60 ? 'Close' : v >= 46 ? 'Settled' : v >= 32 ? 'Uneasy' : 'Split';
/** What that is worth on the pitch, in rating points. */
export const unityLift = (v) => +clamp((v - 62) * 0.016, -0.6, 0.5).toFixed(2);
/** Leaving a player out is noticed by his friends. The starters of the last match are the yardstick. */
export function roomRound(G, f) {
  const c = G.car;
  const s = f.h === YOU ? 0 : 1;
  const now = f.lu[s].filter((x) => !x[4]).map((x) => x[0]);
  const before = c.lastXi || [];
  c.lastXi = now;
  const on = new Set(f.lu[s].map((x) => x[0]));
  const m = mates(G);
  const lead = new Set(leaders(G).map((p) => p.id));
  for (const id of before) {
    const p = G.players[id];
    if (!p || p.c !== YOU || on.has(id) || unavailable(p, f.r) || p.fit < 72) continue;
    // dropped, fit and not even used
    const l = m.get(id) || [];
    const big = lead.has(id);
    for (const x of l) mor(G.players[x], big ? -3 : -2);
    if (big) team(G, -1);
    if (big || (l.length > 1 && hash(G.seed, 'dropped', f.r, id) % 3 === 0)) {
      G.news.push({
        r: f.r,
        t: `${p.n} was left out, and ${big ? 'as one of the leaders he was missed in the dressing room' : `${l.map((x) => G.players[x].n).join(' and ')} did not like it`}.`,
        k: 'bad',
      });
    }
  }
  // most rows burn out in the end
  c.feud = feuds(G).filter((q) => q.until > G.round);
}
/** A player has been sold. His friends take it badly. */
export function saidGoodbye(G, p, l) {
  const pals = l.map((id) => G.players[id]).filter((x) => x?.c === YOU);
  for (const x of pals) mor(x, p.ovr >= 82 ? -9 : -6);
  if (pals.length) {
    G.news.push({
      r: Math.min(lastMd(G), G.round),
      t: `${pals.map((x) => x.n).join(' and ')} ${pals.length > 1 ? 'are' : 'is'} upset that ${p.n} has gone.`,
      k: 'bad',
    });
  }
}
const end = (G, m) => {
  G.car.feud = (G.car.feud || []).filter((q) => !(q.a === m.p && q.b === m.p2));
};
export const ROOM_EV = {
  feud: {
    gen: (G, r) => {
      if (feuds(G).length >= 2 || G.round < 3) return null;
      const m = mates(G);
      const sq = squadOf(G, YOU).filter((p) => p.s.min > 0 && !p.hurt);
      const low = sq.reduce((t, p) => t + p.mor, 0) / Math.max(1, sq.length) < 55;
      if (r() > (low ? 0.8 : 0.45)) return null;
      const l = [];
      for (let i = 0; i < sq.length; i++) {
        for (let j = i + 1; j < sq.length; j++) {
          if (!(m.get(sq[i].id) || []).includes(sq[j].id)) l.push([spark(sq[i], sq[j]), sq[i], sq[j]]);
        }
      }
      if (!l.length) return null;
      l.sort((a, b) => a[0] - b[0]);
      const [, a, b] = l[r.int(Math.min(8, l.length))];
      const w = [
        'a tackle in training',
        'who takes the free kicks',
        'the music in the dressing room',
        'a pass that never came',
      ][r.int(4)];
      (G.car.feud ||= []).push({ a: a.id, b: b.id, w, r: G.round, until: G.round + 7 });
      return {
        p: a.id,
        p2: b.id,
        from: 'Your assistant',
        subj: `${a.n} and ${b.n} have fallen out`,
        text: `It started over ${w} and now they are not talking. The others are starting to take sides.`,
      };
    },
    opts: [
      [
        'Sit them down together',
        (G, m) => {
          if (hash(G.seed, m.id, 'sit') % 100 < 62) {
            end(G, m);
            mor(G.players[m.p], 3);
            mor(G.players[m.p2], 3);
            return 'It takes an hour and some shouting, but they shake hands and mean it.';
          }
          return 'They sit in silence and leave by different doors. It will need time.';
        },
      ],
      [
        'Ask your captain to sort it out',
        (G, m) => {
          const cap = G.players[G.clubs[YOU].cap];
          const good = cap && (leaders(G).some((p) => p.id === cap.id) || trait(cap) === 'lead');
          if (cap && ![m.p, m.p2].includes(cap.id) && hash(G.seed, m.id, 'cap') % 100 < (good ? 80 : 40)) {
            end(G, m);
            mor(cap, 4);
            return `${cap.n} deals with it over dinner. You never hear about it again.`;
          }
          return 'Your captain tries, but neither of them wants to hear it.';
        },
      ],
      [
        'Fine them both',
        (G, m) => {
          end(G, m);
          mor(G.players[m.p], -8);
          mor(G.players[m.p2], -8);
          for (const x of [...(mates(G).get(m.p) || []), ...(mates(G).get(m.p2) || [])]) mor(G.players[x], -2);
          return 'The row is over, and so is the good mood of everyone near it.';
        },
      ],
      ['Let them work it out', () => 'You stay out of it. These things usually pass in a few weeks.'],
    ],
  },
  voice: {
    gen: (G) => {
      const p = leaders(G)[0];
      if (!p || G.round < 5) return null;
      return {
        p: p.id,
        from: p.n,
        subj: 'A word from the dressing room',
        text: `${p.n} speaks for the group. The players have worked hard and would like an extra day off this week.`,
      };
    },
    opts: [
      [
        'Give them the day',
        (G) => {
          team(G, 4);
          for (const p of squadOf(G, YOU)) p.fit = Math.min(100, p.fit + 3);
          return 'They come back smiling. You lose a day on the training pitch.';
        },
      ],
      [
        'Only if you win the next one',
        (G, m) => {
          mor(G.players[m.p], 3);
          team(G, 2);
          return 'He grins and tells the others. They like a deal.';
        },
      ],
      [
        'Not this week',
        (G, m) => {
          mor(G.players[m.p], -7);
          team(G, -2);
          return 'He nods, but it is noticed.';
        },
      ],
      [
        'Leave it to him to decide',
        (G, m) => (mor(G.players[m.p], 5), team(G, 1), 'He is pleased to be trusted, and keeps it to an afternoon.'),
      ],
    ],
  },
  shy: {
    gen: (G) => {
      const m = mates(G);
      const p = squadOf(G, YOU)
        .filter((x) => !(m.get(x.id) || []).length && !x.lk && x.mor < 80)
        .sort((a, b) => b.ovr - a.ovr)[0];
      const l = p && leaders(G).find((x) => x.id !== p.id);
      if (!l) return null;
      return {
        p: p.id,
        p2: l.id,
        from: 'Your assistant',
        subj: `${p.n} keeps to himself`,
        text: `He eats alone and goes straight home. Nobody has a bad word for him, but nobody really knows him either.`,
      };
    },
    opts: [
      [
        'Ask one of the leaders to look after him',
        (G, m) => {
          const p = G.players[m.p];
          p.lk = 1;
          mor(p, 9);
          mor(G.players[m.p2], 2);
          return `${G.players[m.p2].n} takes him under his wing. He looks like a different person already.`;
        },
      ],
      [
        'Take the squad out for dinner',
        (G) => {
          team(G, 3);
          return 'A good evening. Even the quiet ones stayed late.';
        },
      ],
      ['Leave him be', () => 'Some people are happy that way.'],
    ],
  },
};
/** A summary for the screen. */
export function roomView(G) {
  const m = mates(G);
  return {
    mates: m,
    leaders: leaders(G),
    feuds: feuds(G),
    v: unity(G),
  };
}
