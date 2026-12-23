// Things that happen in a match without anybody planning them: knocks, long-range chances, storms, tempers.
// Same shape as moments.js: each entry looks at the match and returns a decision, or null when it does not fit.
import { hash } from './rng.js';
import { fit, GROUP } from './team.js';
import { air, dead, run } from './moments.js';
import { has } from './traits.js';

const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = (v) => +v.toFixed(3);
export const YD = 0.9144;
const out = (s) => s.on.filter((o) => o.slot !== 'GK');
const by = (l, f, not = []) => l.filter((o) => !not.includes(o)).sort((a, b) => f(b.p) - f(a.p))[0];
const shot = (s, o, x, at, a) => ({ shot: { s, p: o.p.id, a: a ? a.p.id : null, x: r2(cl(x, 0.02, 0.6)), at } });
const mod = (f, a, min, t) => ({ f, a, min, t });

/** How good a player is from long range (an estimate made for this game). */
export const longShot = (p) =>
  Math.round(cl(p.att * 0.75 + p.mid * 0.25 + (hash('long', p.id) % 13) - 6 + (has(p, 'long') ? 9 : 0), 30, 97));
/** Chance of scoring from a distance in yards. */
export const longOdds = (p, yards) => cl(0.042 + (longShot(p) - 75) * 0.0022 - (yards - 30) * 0.0022, 0.015, 0.14);

/** The best replacements for a place in the team. */
export const cover = (s, slot, n = 3) =>
  s.bench
    .slice()
    .sort((a, b) => b.ovr * fit(b, slot) - a.ovr * fit(a, slot))
    .filter((p) => (p.pos[0] === 'GK') === (slot === 'GK'))
    .slice(0, n);
const swing = (b, z) => r2(cl((b.ovr * fit(b, z.slot) - z.p.ovr * (0.84 + (0.16 * z.e) / 100)) * 0.012, -0.2, 0.12));

export const INCIDENTS = {
  long(M, i, r) {
    const s = M.s[i];
    const l = out(s);
    const a = by(
      l.filter((o) => ['DM', 'CM', 'AM', 'RW', 'LW', 'ST'].includes(o.slot)),
      longShot,
    );
    if (!a) return null;
    const b = by(
      l.filter((o) => GROUP[o.slot] === 'ATT'),
      run,
      [a],
    );
    const h = by(l, air, [a, b]);
    if (!b || !h) return null;
    const yd = 30 + r.int(11);
    const y = yd * YD;
    const x = 40 + r() * 20;
    const k = r.int(3);
    const base = longOdds(a.p, yd);
    return {
      side: i,
      title: `${yd} yards out, and room to shoot`,
      scene: 'long',
      say: `${a.p.n} looks up. The crowd shout for him to hit it.`,
      hint: [
        'Their goalkeeper has wandered well off his line.',
        `Their defence is watching the ball. ${b.p.n} is already on the move behind them.`,
        `They are packed in the middle, but ${h.p.n} has lost his marker at the far post.`,
      ][k],
      best: k,
      opts: [
        {
          t: `${a.p.n} shoots from ${yd} yards`,
          d: `Long shots ${longShot(a.p)}${has(a.p, 'long') ? ', a specialist' : ''}`,
          eff: shot(i, a, base + (k === 0 ? 0.13 : 0), { x, y, b: 'r', ax: null, ay: null, k: 'long' }),
        },
        {
          t: `Slide it through for ${b.p.n}`,
          d: `Running ${run(b.p)}`,
          eff: shot(
            i,
            b,
            0.05 + (run(b.p) - 78) * 0.003 + (k === 1 ? 0.12 : 0),
            { x: x < 50 ? 38 : 62, y: 12, b: 'r', ax: x, ay: y, k: 'break' },
            a,
          ),
        },
        {
          t: `Chip it to ${h.p.n}`,
          d: `In the air ${air(h.p)}`,
          eff: shot(
            i,
            h,
            0.04 + (air(h.p) - 78) * 0.003 + (k === 2 ? 0.14 : 0),
            { x: x < 50 ? 57 : 43, y: 7, b: 'h', ax: x, ay: y, k: 'break' },
            a,
          ),
        },
      ],
    };
  },
  oneone(M, i, r) {
    const l = out(M.s[i]);
    const a = by(
      l.filter((o) => GROUP[o.slot] === 'ATT'),
      (p) => p.att,
    );
    const b = by(l, run, [a]);
    if (!a || !b) return null;
    const k = r.int(3);
    const base = 0.15 + (a.p.att - 78) * 0.005 + (has(a.p, 'ice') ? 0.07 : 0);
    const at = { x: 49, y: 12, b: 'r', ax: 46, ay: 34, k: 'break' };
    return {
      side: i,
      title: `${a.p.n} is through on goal`,
      scene: 'break',
      say: 'Only the goalkeeper to beat.',
      hint: [
        'The goalkeeper has rushed out and gone to ground early.',
        'The goalkeeper is staying big and waiting on his line.',
        `The goalkeeper has come right across. ${b.p.n} is alone in the middle.`,
      ][k],
      best: k,
      opts: [
        {
          t: 'Chip him',
          d: `Finishing ${a.p.att}${has(a.p, 'ice') ? ', ice cold' : ''}`,
          eff: shot(i, a, base + (k === 0 ? 0.22 : -0.09), at),
        },
        { t: 'Low and hard into the corner', d: 'The simple finish', eff: shot(i, a, base + (k === 1 ? 0.19 : 0), at) },
        {
          t: `Square it to ${b.p.n}`,
          d: `Running ${run(b.p)}`,
          eff: shot(i, b, base + (k === 2 ? 0.26 : -0.07), { ...at, x: 56, y: 8, ax: 47, ay: 12 }, a),
        },
      ],
    };
  },
  scramble(M, i, r) {
    const l = out(M.s[i]);
    const a = by(l, (p) => p.att);
    const b = by(l, air, [a]);
    const c = by(
      l.filter((o) => ['CM', 'DM', 'AM'].includes(o.slot)),
      longShot,
      [a, b],
    );
    if (!a || !b || !c) return null;
    const k = r.int(3);
    return {
      side: i,
      title: 'Loose ball in their box',
      scene: 'corner',
      say: 'Bodies everywhere. Nobody can clear it.',
      hint: [
        `It has dropped at the feet of ${a.p.n}, and the goalkeeper is on the floor.`,
        `It is spinning up in the air. ${b.p.n} is favourite to get there first.`,
        `They are all on the goal line. ${c.p.n} is waiting on the edge of the box.`,
      ][k],
      best: k,
      opts: [
        {
          t: `${a.p.n} pokes it in`,
          d: `Finishing ${a.p.att}`,
          eff: shot(i, a, 0.1 + (k === 0 ? 0.18 : 0), { x: 48, y: 6, b: 'r', ax: 1, ay: 0.4, k: 'corner' }),
        },
        {
          t: `${b.p.n} attacks it with his head`,
          d: `In the air ${air(b.p)}`,
          eff: shot(i, b, 0.08 + (k === 1 ? 0.18 : 0), { x: 54, y: 6, b: 'h', ax: 1, ay: 0.4, k: 'corner' }),
        },
        {
          t: `Lay it back to ${c.p.n}`,
          d: `Long shots ${longShot(c.p)}`,
          eff: shot(i, c, 0.07 + (k === 2 ? 0.19 : 0), { x: 50, y: 19, b: 'r', ax: 46, ay: 7, k: 'corner' }, a),
        },
      ],
    };
  },
  dlong(M, i, r) {
    const j = 1 - i;
    const o = out(M.s[j]);
    const a = by(
      o.filter((z) => ['DM', 'CM', 'AM', 'RW', 'LW', 'ST'].includes(z.slot)),
      longShot,
    );
    const b = a && by(o, run, [a]);
    const m = by(
      out(M.s[i]).filter((z) => ['CB', 'DM', 'CM'].includes(z.slot)),
      (p) => p.def,
    );
    if (!a || !b || !m) return null;
    const yd = 29 + r.int(9);
    const k = r.int(3);
    const far = longOdds(a.p, yd);
    const at = { x: 42 + r() * 16, y: yd * YD, b: 'r', ax: null, ay: null, k: 'long' };
    const thru = { x: 54, y: 12, b: 'r', ax: at.x, ay: at.y, k: 'break' };
    return {
      side: j,
      title: `${a.p.n} is lining one up from ${yd} yards`,
      scene: 'long',
      say: `Nobody has gone to him. ${m.p.n} looks to you.`,
      hint: [
        'He has already pulled his foot back. He is only thinking about shooting.',
        `He is looking for ${b.p.n}, who is waiting for the ball behind your defence.`,
        'Your goalkeeper cannot see through the crowd of players in front of him.',
      ][k],
      best: k,
      opts: [
        {
          t: `${m.p.n} rushes out to block it`,
          d: `Defending ${m.p.def}. Leaves a gap behind him`,
          eff: k === 1 ? shot(j, b, 0.25, thru, a) : shot(j, a, k === 0 ? 0.02 : far + 0.05, at),
        },
        {
          t: `Hold the line and watch ${b.p.n}`,
          d: 'Invite him to shoot from there',
          eff: shot(j, a, k === 1 ? 0.02 : far + 0.11, at),
        },
        {
          t: 'Clear the goalkeeper’s view',
          d: 'Your defenders step aside',
          eff: k === 1 ? shot(j, b, 0.17, thru, a) : shot(j, a, k === 2 ? 0.02 : far + 0.08, at),
        },
      ],
    };
  },
  panic(M, i, r) {
    const j = 1 - i;
    const o = out(M.s[j]);
    const a = by(o, (p) => p.att);
    const b = by(o, air, [a]);
    const c = by(out(M.s[i]), air);
    const gk = M.s[i].on.find((z) => z.slot === 'GK');
    if (!a || !b || !c || !gk) return null;
    const k = r.int(3);
    const base = 0.15 - M.mg.setDn;
    const lo = { x: 48, y: 7, b: 'r', ax: 1, ay: 0.4, k: 'corner' };
    const hi = { ...lo, x: 54, y: 6, b: 'h' };
    return {
      side: j,
      title: 'Panic in your box',
      scene: 'corner',
      say: 'The cross is only half cleared and it is dropping again.',
      hint: [
        `The ball is hanging in the air right above ${gk.p.n}.`,
        `${b.p.n} is winding up for a header, and ${c.p.n} is right next to him.`,
        `It is bouncing loose, and ${a.p.n} is about to pounce.`,
      ][k],
      best: k,
      opts: [
        {
          t: `${gk.p.n} comes to claim it`,
          d: `Goalkeeping ${gk.p.gk}. If he misses, the goal is empty`,
          eff: shot(j, a, k === 0 ? 0.02 : base + 0.12, lo),
        },
        {
          t: `${c.p.n} goes up for it`,
          d: `In the air ${air(c.p)}`,
          eff: shot(j, b, k === 1 ? 0.03 : base + 0.04, k === 1 ? hi : lo),
        },
        {
          t: 'Everyone throws themselves in front of it',
          d: 'Not pretty',
          eff: shot(j, a, k === 2 ? 0.03 : base + 0.06, lo),
        },
      ],
    };
  },
  skinned(M, i, r) {
    const me = M.s[i];
    const w = by(
      out(M.s[1 - i]).filter((o) => ['RW', 'LW', 'AM'].includes(o.slot)),
      run,
    );
    const d = out(me)
      .filter((o) => ['RB', 'LB', 'CB'].includes(o.slot))
      .sort((a, b) => run(a.p) - run(b.p))[0];
    if (!w || !d) return null;
    const b = me.subs < 5 && cover(me, d.slot, 1)[0];
    if (!b) return null;
    const k = d.e < 72 || b.ovr > d.p.ovr - 2 ? r.int(3) : r.int(2);
    return {
      side: 1 - i,
      title: `${w.p.n} is giving ${d.p.n} a hard time`,
      board: 1,
      say: 'He has gone past him three times in five minutes.',
      hint: [
        'He only gets into trouble when he is on his own against him.',
        'He is standing off and giving him time to turn. He needs to get closer.',
        `${d.p.n} cannot keep up with him. ${b.n} is ready.`,
      ][k],
      best: k,
      opts: [
        {
          t: 'Double up on him',
          d: 'A midfielder helps out for 20 minutes',
          eff: {
            mod: mod(-0.04, k === 0 ? -0.24 : -0.08, 20, `You double up on ${w.p.n}`),
            val: k === 0 ? 0.09 : 0.02,
          },
        },
        {
          t: `Tell ${d.p.n} to get tight`,
          d: 'Brave, but one mistake and he is gone',
          eff: { mod: mod(0.02, k === 1 ? -0.26 : 0.1, 20, `${d.p.n} gets tight`), val: k === 1 ? 0.1 : -0.04 },
        },
        {
          t: `Bring on ${b.n}`,
          d: `${b.pos[0]}, rated ${b.ovr}. Uses a substitution`,
          eff: {
            sub: [d.p.id, b.id],
            mod: mod(0, k === 2 ? -0.2 : 0, 20, `${b.n} looks after ${w.p.n}`),
            val: r2(swing(b, d) + (k === 2 ? 0.1 : 0)),
          },
        },
      ],
    };
  },
  rain(M, i, r) {
    if (M.rain) return null;
    const k = r.int(3);
    M.rain = 1;
    return {
      side: i,
      title: 'The heavens open',
      board: 1,
      say: 'It is pouring. The players can hardly see the far side.',
      hint: [
        'The ball is stopping dead in the puddles. Short passes are not getting there.',
        'The ball is skidding off the turf, and their goalkeeper has already dropped one.',
        'The drainage is holding up. The pitch is still perfect.',
      ][k],
      best: k,
      opts: [
        {
          t: 'Get it forward early',
          d: 'Passing: direct, for the rest of the match',
          eff: {
            tac: { build: 2 },
            mod: mod(k === 0 ? 0.16 : -0.05, 0, 25, 'You play over the puddles'),
            val: k === 0 ? 0.09 : -0.03,
          },
        },
        {
          t: 'Shoot on sight',
          d: 'More shots from distance for 20 minutes',
          eff: {
            run: (Q) => (Q.longs = Q.min + 20),
            mod: mod(k === 1 ? 0.17 : -0.04, 0, 20, 'You test the goalkeeper'),
            val: k === 1 ? 0.09 : -0.02,
          },
        },
        {
          t: 'Keep playing our football',
          d: 'No change',
          eff: { mod: mod(k === 2 ? 0.1 : -0.06, 0, 25, 'You keep passing'), val: k === 2 ? 0.06 : -0.03 },
        },
      ],
    };
  },
  lights(M, i, r) {
    if (M.lights || r() > 0.3) return null; // a rare one
    M.lights = 1;
    const e = out(M.s[i]).reduce((t, o) => t + o.e, 0) / out(M.s[i]).length;
    const d = M.score[i] - M.score[1 - i];
    const k = e < 76 ? 0 : d > 0 ? 1 : 2;
    return {
      side: i,
      title: 'The floodlights have gone out',
      board: 1,
      say: 'Everybody is off the pitch for ten minutes. You have the dressing room to yourself.',
      hint: [
        'Your players are breathing hard and glad of the rest.',
        'Your players are fresh and in front. They only need to stay organised.',
        'Your players are fresh, but this match needs a spark.',
      ][k],
      best: k,
      opts: [
        {
          t: 'Sit down, drink, get the legs back',
          d: 'Everyone recovers some energy',
          eff: {
            run: (Q, s) => Q.s[s].on.forEach((o) => (o.e = Math.min(100, o.e + 9))),
            val: k === 0 ? 0.08 : 0.02,
          },
        },
        {
          t: 'Go through the defending again',
          d: 'Harder to break down for 20 minutes',
          eff: {
            mod: mod(-0.03, k === 1 ? -0.26 : -0.1, 20, 'You reorganise the defence'),
            val: k === 1 ? 0.09 : 0.02,
          },
        },
        {
          t: 'Get them fired up',
          d: 'More chances for 20 minutes',
          eff: { mod: mod(k === 2 ? 0.26 : 0.08, 0.05, 20, 'They come out flying'), val: k === 2 ? 0.1 : 0.01 },
        },
      ],
    };
  },
  bench(M, i, r) {
    // the other dugout tries to wind you up
    const home = i === 0;
    const d = M.score[i] - M.score[1 - i];
    const k = home && d <= 0 ? 0 : r() < 0.5 ? 1 : 2;
    return {
      side: 1 - i,
      title: 'Words between the benches',
      board: 1,
      say: 'Their bench is up, waving imaginary cards and shouting at you.',
      hint: [
        'Your crowd has seen it and is starting to make some noise.',
        'Your own players are watching you instead of the match.',
        'The fourth official looks fed up with them already.',
      ][k],
      best: k,
      opts: [
        {
          t: 'Give it back and wind up the crowd',
          d: home ? 'Your fans will love it' : 'You are a long way from home',
          eff: { mod: mod(k === 0 ? 0.24 : -0.05, 0.04, 15, 'The place is rocking'), val: k === 0 ? 0.07 : -0.03 },
        },
        {
          t: 'Turn your back and coach your team',
          d: 'Calm and focused',
          eff: { mod: mod(0.05, k === 1 ? -0.2 : -0.04, 15, 'Your players settle down'), val: k === 1 ? 0.07 : 0.02 },
        },
        {
          t: 'Have a quiet word with the fourth official',
          d: 'He might keep an eye on them',
          eff: {
            run: (Q, s) => {
              if (k === 2) Q.book(1 - s);
            },
            val: k === 2 ? 0.08 : 0,
          },
        },
      ],
    };
  },
  temper(M, i, r) {
    const me = M.s[i];
    const z = out(me).filter((o) => me.log.get(o.p.id).y === 1 && o.from === 0)[0];
    if (!z || me.subs >= 5) return null;
    const b = cover(me, z.slot, 1)[0];
    if (!b) return null;
    const hot = r() < 0.6;
    const risk = hot ? 0.34 : 0.05;
    const see = (Q, s, p) => {
      if (r() < p && Q.s[s].on.includes(z)) Q.card(s, z.p.id);
    };
    return {
      side: i,
      title: `${z.p.n} is losing his cool`,
      board: 1,
      say: 'He is already on a yellow card, and he has just clattered somebody.',
      hint: hot
        ? 'The referee has called him over and pointed to the spots where he fouled before. One more and he is off.'
        : 'The referee has waved it away. Your captain has already had a word with him.',
      best: hot ? 0 : 2,
      opts: [
        {
          t: `Take him off for ${b.n}`,
          d: `${b.pos[0]}, rated ${b.ovr}. Uses a substitution`,
          eff: { sub: [z.p.id, b.id], val: r2(Math.max(swing(b, z), -0.06)) },
        },
        {
          t: 'Tell him to stay on his feet',
          d: 'He plays within himself. Still a small risk',
          eff: { role: [z.p.id, 'easy'], run: (Q, s) => see(Q, s, risk * 0.4), val: r2(-0.03 - risk * 0.4 * 0.6) },
        },
        {
          t: 'Leave him to it',
          d: 'You need him at full speed',
          eff: { run: (Q, s) => see(Q, s, risk), val: r2(-risk * 0.6) },
        },
      ],
    };
  },
  chant(M, i, r) {
    if (i !== 0) return null;
    const me = M.s[i];
    if (me.subs >= 5) return null;
    const b = me.bench.filter((p) => GROUP[p.pos[0]] === 'ATT' || p.age <= 21).sort((a, c) => c.att - a.att)[0];
    const z =
      b &&
      out(me)
        .filter((o) => fit(b, o.slot) > 0.88)
        .sort((a, c) => a.e - c.e)[0];
    if (!z) return null;
    const good = r() < (z.e < 72 ? 0.9 : b.ovr >= z.p.ovr - 2 ? 0.7 : 0.35);
    return {
      side: i,
      title: `The crowd want ${b.n}`,
      board: 1,
      say: `The whole ground is singing his name. He is warming up right in front of them.`,
      hint: good
        ? `${z.p.n} has given you everything and has ${Math.round(z.e)}% left.`
        : `${z.p.n} is having a good game, though. He does not want to come off.`,
      best: good ? 0 : 1,
      opts: [
        {
          t: `Give them what they want`,
          d: `${b.n} for ${z.p.n}. Uses a substitution`,
          eff: {
            sub: [z.p.id, b.id],
            mod: mod(good ? 0.24 : 0.03, 0.02, 15, `The crowd roar for ${b.n}`),
            val: good ? 0.09 : -0.03,
          },
        },
        {
          t: 'Not yet',
          d: 'Keep the team as it is',
          eff: { mod: mod(good ? -0.03 : 0.08, 0, 15, `${z.p.n} proves you right`), val: good ? -0.01 : 0.04 },
        },
        {
          t: 'Wave to the crowd and get them singing for the team',
          d: 'A small lift for everyone',
          eff: { mod: mod(0.06, -0.03, 15, 'The crowd get behind the team'), val: 0.02 },
        },
      ],
    };
  },
  gkup(M, i) {
    if (M.score[1 - i] - M.score[i] !== 1) return null;
    const l = out(M.s[i]);
    const gk = M.s[i].on.find((o) => o.slot === 'GK');
    const tk = by(l, dead);
    const a = by(l, air, [tk]);
    const c = by(l, longShot, [tk, a]);
    const f = by(out(M.s[1 - i]), run);
    if (!gk || !a || !c || !f) return null;
    const at = { x: 55, y: 6, b: 'h', ax: 1, ay: 0.4, k: 'corner' };
    return {
      side: i,
      title: 'Last corner of the match',
      scene: 'corner',
      say: `A goal down, seconds left. ${gk.p.n} is looking at you from the other end.`,
      hint: 'There is nothing left to protect.',
      best: 0,
      opts: [
        {
          t: `Send ${gk.p.n} up as well`,
          d: 'One more body in the box, and an empty goal behind you',
          eff: {
            ...shot(i, a, 0.27, at, tk),
            then: shot(1 - i, f, 0.3, { x: 50, y: 34, b: 'r', ax: null, ay: null, k: 'long' }),
          },
        },
        {
          t: `Aim for ${a.p.n}`,
          d: `In the air ${air(a.p)}. The goalkeeper stays back`,
          eff: shot(i, a, 0.13, at, tk),
        },
        {
          t: `Roll it out to ${c.p.n}`,
          d: `Long shots ${longShot(c.p)}`,
          eff: shot(i, c, 0.08, { x: 50, y: 24, b: 'r', ax: 1, ay: 0.4, k: 'corner' }, tk),
        },
      ],
    };
  },
};

/** One of your players is down. n = matches he would miss, 0 for a knock that may pass. */
export function hurt(M, i, z, n, r) {
  const s = M.s[i];
  const l = s.subs < 5 ? cover(s, z.slot, 2) : [];
  const ok = n === 0;
  const off = (id) => (Q, k) => {
    if (n) Q.s[k].log.get(z.p.id).inj = n;
    if (id) Q.sub(k, z.p.id, id, 'inj');
    else {
      Q.off(k, z);
      Q.s[k].red++;
      Q.fixGK(k);
      Q.recalc();
    }
  };
  const on = (Q, k) => {
    if (ok || (n < 2 && r() < 0.35)) {
      z.e = Math.max(20, z.e - 6);
      Q.add({ t: 'fine', s: k, p: z.p.id });
      return;
    }
    // it was worse than he said
    Q.s[k].log.get(z.p.id).inj = n + 2;
    Q.add({ t: 'inj', s: k, p: z.p.id, n: n + 2, k: 'worse' });
    if (l[0]) Q.sub(k, z.p.id, l[0].id, 'inj');
    else off(0)(Q, k);
  };
  const opts = l.map((b) => ({
    t: `Bring on ${b.n}`,
    d: `${b.pos.join(', ')}, rated ${b.ovr}. ${5 - s.subs} substitution${s.subs === 4 ? '' : 's'} left`,
    eff: { run: off(b.id), val: r2(swing(b, z) + (ok ? -0.02 : 0)) },
  }));
  if (!opts.length) {
    opts.push({ t: 'Carry on with ten', d: 'He goes off and nobody replaces him', eff: { run: off(0), val: -0.3 } });
  }
  opts.push({
    t: 'Let him try to run it off',
    d: 'If it is serious, he will be out for longer',
    eff: { run: on, val: ok ? 0 : r2(-0.22 - n * 0.01) },
  });
  const v = opts.map((o) => o.eff.val);
  return {
    kind: 'hurt',
    side: i,
    title: `${z.p.n} is down`,
    board: 1,
    p: z.p.id,
    say: [
      'The match has stopped and your physio is on the pitch.',
      'He went into a tackle and has not got up.',
      'Nobody was near him. He pulled up and sat down.',
    ][r.int(3)],
    hint: ok
      ? 'The physio gives a thumbs up. It looks like a dead leg.'
      : n < 3
        ? 'The physio is pulling a face. He can walk, but he is holding his leg.'
        : 'The physio is already signalling to the bench. It does not look good.',
    best: v.indexOf(Math.max(...v)),
    opts,
  };
}
/** Your team has just lost a man to a red card. */
export function ten(M, i) {
  const d = M.score[i] - M.score[1 - i];
  const left = M.end - M.min;
  const k = d > 0 || (d === 0 && left < 25) ? 0 : d < 0 && left < 30 ? 2 : 1;
  return {
    kind: 'ten',
    side: i,
    title: 'Down to ten men',
    board: 1,
    say: `The red card changes everything. There are about ${Math.max(1, left)} minutes left.`,
    hint: [
      'You have something to hold on to.',
      'There is a long way to go, and they will leave gaps when they attack.',
      'You are behind. Sitting back will not save you now.',
    ][k],
    best: k,
    opts: [
      {
        t: 'Everyone behind the ball',
        d: 'Very hard to break down, very few chances',
        eff: { mod: mod(-0.35, k === 0 ? -0.36 : -0.24, 60, 'Ten men behind the ball'), val: k === 0 ? 0.12 : -0.02 },
      },
      {
        t: 'Stay compact and break quickly',
        d: 'Leave one runner up the pitch',
        eff: { mod: mod(-0.02, k === 1 ? -0.24 : -0.1, 60, 'You sit in and break'), val: k === 1 ? 0.12 : 0.03 },
      },
      {
        t: 'Keep attacking',
        d: 'Risky at both ends',
        eff: { mod: mod(k === 2 ? 0.3 : 0.12, 0.14, 60, 'You go for it with ten'), val: k === 2 ? 0.1 : -0.06 },
      },
    ],
  };
}
/** Which incidents and decisions suit each stage of a match. More kinds than places, so no two matches feel the same. */
export const STAGES = [
  [8, 18, ['long', 'corner', 'freekick', 'breakaway', 'dcorner', 'dbreak', 'dlong', 'panic']],
  [21, 30, ['react', 'pressure', 'rain', 'skinned', 'bench']],
  [33, 44, ['oneone', 'long', 'corner', 'freekick', 'breakaway', 'dbreak', 'dcorner', 'dlong', 'panic']],
  [49, 56, ['react', 'pressure', 'target', 'skinned', 'lights', 'rain']],
  [58, 66, ['tired', 'temper', 'chant', 'dlong', 'target', 'bench', 'panic']],
  [68, 74, ['scramble', 'oneone', 'long', 'dbreak', 'freekick', 'dcorner', 'dlong', 'panic', 'tired']],
  [76, 82, ['ahead', 'behind', 'tired', 'temper', 'long']],
  [90, 91, ['gkup']],
];
/** Little things that give a match some life. They change nothing. */
export const AMBIENT = [
  'A beach ball is on the pitch. It takes three stewards to catch it.',
  'A pigeon has settled in the centre circle and will not leave.',
  'Somebody in the front row catches the ball and gets a round of applause.',
  'The away end has started a song about the price of the pies.',
  'The referee stops play to tie his bootlaces.',
  'A paper plane glides all the way from the top tier. Huge cheer.',
  'The ball boy throws it back quickly and gets a thumbs up.',
  'The linesman slips over. The crowd enjoys that far too much.',
  'The mascot is doing press-ups behind the goal.',
  'Both sets of fans are clapping. A lovely moment.',
  'The substitutes are jogging along the touchline.',
  'The fourth official asks you to step back into your area.',
  'A burst ball. The new one takes a while to arrive.',
  'Your assistant has filled a whole page of the notebook already.',
  'The noise in here is something else.',
  'The sun has dropped behind the stand. The players are shielding their eyes.',
];
