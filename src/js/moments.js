// Touchline decisions. Each one is built from what is really happening in the match, gives the manager a clue,
// and has options worth different amounts. Nothing is timed and nothing needs quick fingers.
import { swingOf } from './momentum.js';
import { hash } from './rng.js';
import { fit, GROUP } from './team.js';
import { trait } from './traits.js';
import { routine, rate, shotAt } from './setplay.js';
import { changes, laneEdge, tname, NAMES, outlook } from './control.js';
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = (v) => +v.toFixed(3);
/** Estimates made for this game: how good a player is in the air, with a dead ball and on the run. */
export const air = (p) =>
  Math.round(cl(p.ovr + ({ CB: 3, ST: -1, DM: -5, GK: -20 }[p.pos[0]] ?? -13) + (hash('air', p.id) % 11) - 5, 40, 94));
export const dead = (p) => Math.round(cl((p.mid + p.att) / 2 + (hash('fk', p.id) % 13) - 6, 30, 94));
export const run = (p) =>
  Math.round(
    cl(
      p.att * 0.5 + p.sta * 0.5 + ({ RW: 4, LW: 4, ST: 2, RB: 3, LB: 3 }[p.pos[0]] ?? -4) + (hash('run', p.id) % 9) - 4,
      35,
      95,
    ),
  );
export const calm = (p) => Math.round(cl(p.att * 0.8 + 14 + (hash('pen', p.id) % 13) - 6, 40, 95));
const out = (s) => s.on.filter((o) => o.slot !== 'GK');
const top = (l, f, not = []) =>
  l
    .filter((o) => !not.includes(o))
    .sort((a, b) => f(b.p) * (0.8 + (0.2 * b.e) / 100) - f(a.p) * (0.8 + (0.2 * a.e) / 100))[0];
const sh = (s, o, x, at, a) => ({ shot: { s, p: o.p.id, a: a ? a.p.id : null, x: r2(cl(x, 0.02, 0.5)), at } });
/** Each entry: (M, me, them, r) -> decision, or null when it does not fit the match. i = manager's side. */
export const MOMENTS = {
  corner(M, i, r) {
    const s = M.s[i];
    const o = out(s);
    const tk = top(o, dead);
    const ta = top(o, air, [tk]);
    const nr = top(o, (p) => (air(p) + run(p)) / 2, [tk, ta]);
    const ed = top(o, (p) => (p.att + p.mid) / 2, [tk, ta, nr]);
    if (!ed) return null;
    const L = r() < 0.5;
    const cx = L ? 1 : 99;
    const k = r.int(3);
    const b = 0.075 + M.mg.setUp;
    const v = (z, f, m) => b + (f(z.p) - 78) * 0.0035 + (k === m ? 0.11 : -0.015);
    const own = [];
    if (M.mg.pro) {
      // the corner you drew yourself, on top of the three obvious ones
      const ps = s.on.map((z) => z.p);
      const rt = routine(M.mg.sp, 'cor', ps);
      const q = rate(rt, ps, M.seenRt('cor' + rt.to));
      const z = q.who && s.on.find((w) => w.p === q.who);
      const fits = { near: 0, mid: 0, far: 1, spot: 2, edge: 2 }[rt.to] === k;
      if (z) {
        own.push({
          t: `Your own routine, to ${z.p.n}`,
          d: M.mg.sp?.cor?.p ? 'The one you drew' : 'Draw your own under Team, Set pieces',
          rt: 'cor' + rt.to,
          eff: sh(i, z, q.x + M.mg.setUp + (fits ? 0.085 : 0), shotAt(rt, 'cor', L), { p: rt.tk }),
        });
      }
    }
    return {
      side: i,
      title: 'Corner to you',
      scene: 'corner',
      say: `${tk.p.n} stands over it and looks across to you.`,
      hint: [
        'Their goalkeeper is glued to his line and nobody is guarding the near post.',
        'They have packed the near post. The far side looks light.',
        'Everyone is in the six-yard box. Nobody has gone to the edge of the area.',
      ][k],
      best: k,
      opts: [
        {
          t: `Near post to ${nr.p.n}`,
          d: `In the air ${air(nr.p)}`,
          eff: sh(i, nr, v(nr, air, 0), { x: L ? 45 : 55, y: 5, b: 'h', ax: cx, ay: 0.4, k: 'corner' }, tk),
        },
        {
          t: `Far post to ${ta.p.n}`,
          d: `In the air ${air(ta.p)}`,
          eff: sh(i, ta, v(ta, air, 1), { x: L ? 58 : 42, y: 7, b: 'h', ax: cx, ay: 0.4, k: 'corner' }, tk),
        },
        {
          t: `Pull it back to ${ed.p.n}`,
          d: `Shooting ${ed.p.att}`,
          eff: sh(
            i,
            ed,
            v(ed, (p) => p.att, 2),
            { x: 50 + (r() - 0.5) * 14, y: 18, b: 'r', ax: cx, ay: 0.4, k: 'corner' },
            tk,
          ),
        },
        ...own,
      ],
    };
  },
  freekick(M, i, r) {
    const s = M.s[i];
    const o = out(s);
    const tk = (M.mg.pro && o.find((z) => z.p.id === M.mg.sp?.dfk)) || top(o, dead);
    const ta = top(o, air, [tk]);
    const rn = top(o, run, [tk, ta]);
    if (!rn) return null;
    const x = 38 + r() * 24;
    const y = 18.5 + r() * 5;
    const k = r.int(3);
    const b = 0.06 + M.mg.setUp;
    return {
      side: i,
      title: `Free kick, ${Math.round(y * 1.0936)} yards out`,
      scene: 'fk',
      say: `${tk.p.n} has the ball under his arm.`,
      hint: [
        'Their wall is badly lined up and the goalkeeper cannot see the ball.',
        'Their defenders are ball-watching. Nobody has picked up your big men.',
        'They are still arguing with the referee. Nobody is ready.',
      ][k],
      best: k,
      opts: [
        {
          t: `${tk.p.n} shoots`,
          d: `Free kicks ${dead(tk.p)}`,
          ...(M.mg.pro ? { aim: { p: tk.p.id, x: r2(x), y: r2(y), open: k === 0 } } : {}),
          eff: sh(i, tk, b + (dead(tk.p) - 78) * 0.004 + (k === 0 ? 0.12 : 0), {
            x,
            y,
            b: 'r',
            ax: null,
            ay: null,
            k: 'fk',
          }),
        },
        {
          t: `Whip it in for ${ta.p.n}`,
          d: `In the air ${air(ta.p)}`,
          eff: sh(
            i,
            ta,
            b + (air(ta.p) - 78) * 0.0035 + (k === 1 ? 0.12 : 0),
            { x: 100 - x, y: 8, b: 'h', ax: x, ay: y, k: 'fk' },
            tk,
          ),
        },
        {
          t: `Take it quickly to ${rn.p.n}`,
          d: `Running ${run(rn.p)}`,
          eff: sh(
            i,
            rn,
            b - 0.01 + (run(rn.p) - 78) * 0.003 + (k === 2 ? 0.14 : -0.02),
            { x: x < 50 ? 34 : 66, y: 10, b: 'r', ax: x, ay: y, k: 'fk' },
            tk,
          ),
        },
      ],
    };
  },
  breakaway(M, i, r) {
    const s = M.s[i];
    const o = out(s);
    const side = (n) =>
      top(
        o.filter((z) => n.includes(z.slot)),
        run,
      );
    const a = side(['LW', 'LB', 'CM', 'AM']);
    const c = side(['ST', 'AM', 'RW']);
    const m = top(o, (p) => p.mid, [a, c]);
    if (!a || !c || !m || a === c) return null;
    const k = r.int(3);
    return {
      side: i,
      title: 'You break, three against two',
      scene: 'break',
      say: `${m.p.n} wins the ball and carries it forward.`,
      hint: [
        `Their right-back is stranded upfield. There is a motorway in front of ${a.p.n}.`,
        `Their centre-backs are flat and square. A ball between them would put ${c.p.n} clean through.`,
        `Their defenders keep backing off ${m.p.n}. Nobody is closing him down.`,
      ][k],
      best: k,
      opts: [
        {
          t: `Release ${a.p.n} on the left`,
          d: `Running ${run(a.p)}`,
          eff: sh(
            i,
            a,
            0.11 + (run(a.p) - 78) * 0.004 + (k === 0 ? 0.14 : 0),
            { x: 36, y: 10, b: 'l', ax: 46, ay: 38, k: 'break' },
            m,
          ),
        },
        {
          t: `Slide ${c.p.n} through`,
          d: `Finishing ${c.p.att}`,
          eff: sh(
            i,
            c,
            0.1 + (c.p.att - 78) * 0.005 + (k === 1 ? 0.17 : -0.02),
            { x: 52, y: 11, b: 'r', ax: 50, ay: 36, k: 'break' },
            m,
          ),
        },
        {
          t: `Let ${m.p.n} drive on and shoot`,
          d: `Shooting ${m.p.att}`,
          eff: sh(i, m, 0.07 + (m.p.att - 76) * 0.005 + (k === 2 ? 0.15 : 0), {
            x: 50,
            y: 17,
            b: 'r',
            ax: null,
            ay: null,
            k: 'break',
          }),
        },
      ],
    };
  },
  dcorner(M, i, r) {
    const j = 1 - i;
    const s = M.s[j];
    const me = M.s[i];
    const o = out(s);
    const tk = top(o, dead);
    const ta = top(o, air, [tk]);
    const n2 = top(o, air, [tk, ta]);
    const mk = top(out(me), air);
    const sp = top(out(me), run);
    if (!n2 || !sp) return null;
    const L = r() < 0.5;
    const cx = L ? 1 : 99;
    const k = r.int(3);
    const b = 0.085 - M.mg.setDn;
    const at = { x: L ? 56 : 44, y: 7, b: 'h', ax: cx, ay: 0.4, k: 'corner' };
    const thr = (air(ta.p) - 80) * 0.003;
    return {
      side: j,
      title: 'Corner to them',
      scene: 'corner',
      say: 'Your players look over. How do you set up?',
      hint: [
        `${ta.p.n} is the one they are all looking at. He is their only real threat in the air.`,
        'They have six runners ready to attack from different angles.',
        'They have sent everyone forward. There is nobody back on halfway.',
      ][k],
      best: k,
      opts: [
        {
          t: `${mk.p.n} sticks to ${ta.p.n}`,
          d: `In the air ${air(mk.p)} against ${air(ta.p)}`,
          eff: sh(j, k === 0 ? n2 : ta, k === 0 ? 0.035 : b + 0.05 + thr, at, tk),
        },
        {
          t: 'Everyone guards a zone',
          d: 'Good against many runners',
          eff: sh(j, ta, k === 1 ? 0.035 : b + 0.035 + thr, at, tk),
        },
        {
          t: `Leave ${sp.p.n} up the pitch`,
          d: `Fewer defenders, but a chance to break. Running ${run(sp.p)}`,
          eff: {
            ...sh(j, ta, k === 2 ? 0.06 : b + 0.06 + thr, at, tk),
            then:
              k === 2
                ? sh(i, sp, 0.24 + (run(sp.p) - 78) * 0.003, { x: 47, y: 13, b: 'r', ax: 50, ay: 45, k: 'break' })
                : sh(i, sp, 0.05, { x: 47, y: 18, b: 'r', ax: 50, ay: 45, k: 'break' }),
          },
        },
      ],
    };
  },
  dbreak(M, i, r) {
    const j = 1 - i;
    const me = M.s[i];
    const o = out(M.s[j]);
    const c = top(o, run);
    const df = out(me)
      .filter((z) => ['DEF', 'MID'].includes(GROUP[z.slot]))
      .sort((a, b) => b.p.def - a.p.def)[1];
    if (!df || !c) return null;
    const booked = me.log.get(df.p.id).y > 0;
    const k = r.int(2);
    const b = 0.13 - M.mg.setDn;
    const at = { x: 46, y: 12, b: 'r', ax: null, ay: null, k: 'break' };
    return {
      side: j,
      title: 'They break at speed',
      scene: 'break',
      say: `${c.p.n} is running at your defence. ${df.p.n} is closest.`,
      hint: k
        ? `${c.p.n} is on his own. His first touch has let the ball run away from him.`
        : `${c.p.n} has a runner either side. One wrong step and they are through.`,
      best: k ? 0 : 1,
      opts: [
        {
          t: `${df.p.n} goes to win it`,
          d: `Defending ${df.p.def}`,
          eff: sh(j, c, (k ? 0.04 : b + 0.13) - (M.mg.life && trait(df.p) === 'tough' ? 0.04 : 0), at),
        },
        {
          t: 'Drop off and stay together',
          d: 'Make him find the pass',
          eff: sh(j, c, k ? b + 0.02 : 0.06, { ...at, y: 19 }),
        },
        {
          t: 'Bring him down',
          d: booked
            ? `${df.p.n} is already booked. This would be a red card.`
            : 'Stops the attack, costs a yellow card',
          eff: { card: df.p.id, val: booked ? -0.75 : -0.09 },
        },
      ],
    };
  },
  react(M, i, r) {
    // their manager has changed something: how do you answer?
    const j = 1 - i;
    const V = M.views();
    const x = V[i];
    const y = V[j];
    const cur = y.tac;
    const home = j === 0;
    const l = changes(y, x, home).filter((c) => c.k !== 'focus' && c.d > 0.03);
    if (!l.length) return null;
    const c = l[Math.min(l.length - 1, r() < 0.7 ? 0 : 1)];
    const y2 = { ...y, tac: { ...cur, [c.k]: c.v } };
    const mine = changes(x, y2, i === 0, ['press', 'line', 'build', 'tempo']);
    const a = mine[0];
    const z = mine[mine.length - 1 - r.int(2)];
    if (!a || a.d < 0.03) return null;
    const lab = (q) => `${NAMES[q.k][0]}: ${tname(q.k, q.v).toLowerCase()}`;
    const pair = [
      [a, 0],
      [z, 1],
    ].sort(() => (hash(M.min, a.k, z.k) % 2 ? 1 : -1));
    const did = {
      press: [
        'They have stopped pressing and dropped off.',
        'They are pressing normally again.',
        'They have started pressing you high up the pitch.',
      ],
      line: [
        'Their defence has dropped very deep.',
        'Their defence has gone back to a normal line.',
        'Their defence has pushed right up.',
      ],
      build: [
        'They have started playing short from the back.',
        'They are mixing up their passing.',
        'They have started going long.',
      ],
      tempo: [
        'They have slowed the game right down.',
        'They have gone back to a normal pace.',
        'They have raised the tempo.',
      ],
    }[c.k][c.v];
    return {
      side: j,
      title: `${M.s[j].name} change their plan`,
      board: 1,
      say: did,
      hint: 'Think about what that opens up, and what it closes.',
      ai: { [c.k]: c.v },
      best: pair.findIndex((q) => q[1] === 0),
      opts: [
        ...pair.map(([q]) => ({
          t: lab(q),
          d: `Now: ${tname(q.k, x.tac[q.k]).toLowerCase()}`,
          eff: { tac: { [q.k]: q.v }, val: r2(q.d) },
        })),
        { t: 'Stick to our plan', d: 'Keep doing what we do', eff: { val: 0 } },
      ],
    };
  },
  target(M, i) {
    // a weak lane or a booked defender
    const V = M.views();
    const x = V[i];
    const y = V[1 - i];
    const E = laneEdge(x, y);
    const l = E[0] >= E[2] ? 0 : 2;
    const op = M.s[1 - i];
    const df = out(op)
      .filter((o) => GROUP[o.slot] === 'DEF')
      .sort((a, b) => (op.log.get(b.p.id).y ? 30 : 0) - b.e - (op.log.get(a.p.id).y ? 30 : 0) + a.e)[0];
    const w = { 0: 'left', 2: 'right' }[l];
    if (!df || (df.e > 80 && !op.log.get(df.p.id).y)) return null;
    const bk = op.log.get(df.p.id).y > 0;
    return {
      side: i,
      title: `${df.p.n} is ${bk ? 'on a yellow card' : 'struggling'}`,
      board: 1,
      say: bk ? 'He has to be careful from now on.' : 'His legs have gone. He is late to everything.',
      hint: `Your ${w} side is your stronger one today.`,
      best: 0,
      opts: [
        {
          t: `Run at him at every chance`,
          d: 'For the next 15 minutes',
          eff: { mod: { f: 0.22, a: 0.04, min: 15, t: `You target ${df.p.n}` }, val: 0.06 },
        },
        {
          t: 'Overload the other side',
          d: 'For the next 15 minutes',
          eff: { mod: { f: -0.05, a: 0.05, min: 15, t: 'You attack the wrong side' }, val: -0.03 },
        },
        { t: 'Do not change anything', d: 'Keep doing what we do', eff: { val: 0 } },
      ],
    };
  },
  tired(M, i) {
    const s = M.s[i];
    const z = out(s)
      .filter((o) => o.e < (M.mg.life ? 72 : 66))
      .sort((a, b) => a.e - b.e)[0];
    if (!z || s.subs >= 5) return null;
    const b = s.bench
      .filter((p) => p.pos[0] !== 'GK')
      .sort((a, c) => c.ovr * fit(c, z.slot) - a.ovr * fit(a, z.slot))[0];
    if (!b) return null;
    const q = b.ovr * fit(b, z.slot) - z.p.ovr * (0.84 + (0.16 * z.e) / 100);
    const good = q > -3;
    return {
      side: i,
      title: `${z.p.n} is running on empty`,
      board: 1,
      say: `He has ${Math.round(z.e)}% left in his legs and is looking at the bench.`,
      hint: good
        ? `${b.n} is warmed up and close to his level.`
        : `${b.n} is the best you have for that position, and he is a clear step down.`,
      best: good ? 0 : 1,
      opts: [
        {
          t: `Bring on ${b.n}`,
          d: `${z.slot}, rated ${b.ovr}. Uses a substitution`,
          eff: { sub: [z.p.id, b.id], val: r2(cl(q * 0.012 + 0.03, -0.1, 0.15)) },
        },
        {
          t: 'Tell him to take it easy',
          d: 'Stays on, does less',
          eff: { role: [z.p.id, 'easy'], val: good ? -0.01 : 0.02 },
        },
        {
          t: 'Ask for one last push',
          d: 'More from him now, with a real risk of injury',
          eff: { push: z.p.id, mod: { f: 0.06, a: 0, min: 12, t: `${z.p.n} gives one last push` }, val: -0.04 },
        },
      ],
    };
  },
  ahead(M, i) {
    if (M.score[i] - M.score[1 - i] !== 1) return null;
    const V = M.views();
    const x = V[i];
    const y = V[1 - i];
    const q = outlook(x, y, i === 0);
    const left = (M.end - M.min) / M.end;
    const pr = (f, a) => {
      const l = q.x * Math.exp(f) * left;
      const m = q.y * Math.exp(a) * left;
      return +(-m * 1.0 + l * 0.35).toFixed(3);
    };
    const o = [
      [-0.35, -0.3, 'Drop off and protect it', 'Fewer chances at both ends'],
      [0.12, 0.1, 'Go and get another', 'More chances at both ends'],
      [-0.12, -0.16, 'Slow everything down', 'Take the sting out of the game'],
    ];
    const vs = o.map((z) => pr(z[0], z[1]));
    const b = vs.indexOf(Math.max(...vs));
    const m0 = pr(0, 0);
    return {
      side: i,
      title: 'One goal up, time running out',
      board: 1,
      say: 'The players look over. What now?',
      hint:
        q.x > q.y * 1.15
          ? 'You are the better side tonight. They cannot live with your attacks.'
          : q.y > q.x * 1.15
            ? 'They are on top and pushing hard.'
            : 'It is very even. One mistake at either end would decide it.',
      best: b,
      opts: o.map((z, k) => ({
        t: z[2],
        d: z[3],
        eff: { mod: { f: z[0], a: z[1], min: 40, t: z[2] }, val: r2(vs[k] - m0) },
      })),
    };
  },
  behind(M, i) {
    const d = M.score[1 - i] - M.score[i];
    if (d < 1 || d > 2) return null;
    const me = M.s[i];
    const th = out(M.s[1 - i]);
    const ta = top(
      out(me).filter((o) => o.slot === 'CB'),
      air,
    );
    const tb = top(
      th.filter((o) => o.slot === 'CB'),
      air,
    );
    if (!ta || !tb) return null;
    const g = air(ta.p) - air(tb.p);
    const th2 = th.reduce((t, o) => t + o.e, 0) / th.length;
    const me2 = out(me).reduce((t, o) => t + o.e, 0) / out(me).length;
    const fresh = me2 - th2;
    const big = 0.1 + cl(g * 0.02, -0.12, 0.3);
    const fast = 0.12 + cl(fresh * 0.02, -0.12, 0.25);
    const b = big >= fast ? 0 : 1;
    return {
      side: i,
      title: `${d === 1 ? 'One goal' : 'Two goals'} down, time running out`,
      board: 1,
      say: 'You need something different.',
      hint:
        g > 2
          ? `${ta.p.n} would win everything in the air against ${tb.p.n}.`
          : fresh > 2
            ? 'They are out on their feet. Your players have more left.'
            : 'There is no obvious weakness. Pick what suits your players.',
      best: b,
      opts: [
        {
          t: `Send ${ta.p.n} up front`,
          d: `In the air ${air(ta.p)} against ${air(tb.p)}`,
          eff: { mod: { f: r2(big), a: 0.14, min: 40, t: `${ta.p.n} plays up front` }, val: r2(big * 0.4) },
        },
        {
          t: 'Throw everyone forward at speed',
          d: `Your legs ${Math.round(me2)}%, theirs ${Math.round(th2)}%`,
          eff: { mod: { f: r2(fast), a: 0.16, min: 40, t: 'Everyone forward at speed' }, val: r2(fast * 0.4) },
        },
        { t: 'Stay patient', d: 'The chance will come', eff: { val: 0 } },
      ],
    };
  },
  pressure(M, i) {
    const v = (i ? -1 : 1) * ((M.mg.flow ? swingOf(M) : M.mo).at(-1) || 0);
    if (v > -0.16) return null;
    const V = M.views();
    const x = V[i];
    const y = V[1 - i];
    const k = y.tac.press === 2 ? 0 : x.S.mid < y.S.mid ? 1 : 2;
    return {
      side: 1 - i,
      title: 'You are under pressure',
      board: 1,
      say: 'They have had all of the ball in the last few minutes.',
      hint: [
        'Their front players are hunting your defenders every time they get it.',
        'They have an extra man in midfield and he is always free.',
        'They are not doing anything special. Your players have just lost their heads.',
      ][k],
      best: k,
      opts: [
        {
          t: 'Clear the lines and go long',
          d: 'For the next 12 minutes',
          eff: {
            mod: {
              f: k === 0 ? 0.06 : -0.08,
              a: k === 0 ? -0.24 : -0.03,
              min: 12,
              t: 'You go long to relieve pressure',
            },
            val: k === 0 ? 0.06 : -0.01,
          },
        },
        {
          t: 'Bring a forward back to midfield',
          d: 'For the next 12 minutes',
          eff: {
            mod: { f: -0.06, a: k === 1 ? -0.28 : -0.05, min: 12, t: 'A forward drops into midfield' },
            val: k === 1 ? 0.05 : 0,
          },
        },
        {
          t: 'Calm them down',
          d: 'For the next 12 minutes',
          eff: {
            mod: { f: 0.02, a: k === 2 ? -0.22 : -0.02, min: 12, t: 'You calm the players down' },
            val: k === 2 ? 0.05 : 0.01,
          },
        },
      ],
    };
  },
};
/** Which kinds of decision suit each stage of the match. */
export const SLOTS = [
  [9, 20, ['corner', 'freekick', 'breakaway', 'dcorner', 'dbreak']],
  [24, 33, ['react', 'pressure']],
  [35, 44, ['corner', 'freekick', 'breakaway', 'dcorner', 'dbreak']],
  [50, 57, ['react', 'pressure', 'target']],
  [59, 67, ['tired', 'target', 'dcorner', 'corner', 'dbreak']],
  [69, 75, ['dcorner', 'dbreak', 'freekick', 'corner', 'react']],
  [77, 83, ['ahead', 'behind', 'tired', 'dcorner']],
];
/** What a decision was worth in goals, for the manager of side i. */
export const worth = (o, i) => {
  const e = o.eff;
  const q = (z) => (z?.shot ? (z.shot.s === i ? 1 : -1) * z.shot.x : 0);
  return e.val != null ? e.val : q(e) + q(e.then);
};
export function penalty(M, i, q) {
  // q = {i: side with the penalty, p: usual taker}
  const s = M.s[q.i];
  const ours = q.i === i;
  const o = out(s);
  const tk = o.find((z) => z.p.id === q.p) || top(o, calm);
  const gk = M.s[1 - q.i].on.find((z) => z.slot === 'GK');
  const g = gk ? gk.p.gk : 60;
  const base = (z) => cl(0.76 + (calm(z.p) - 80) * 0.007 - (g - 80) * 0.004 - (z.e < 65 ? 0.05 : 0), 0.5, 0.93);
  if (ours) {
    const l = [tk, ...o.filter((z) => z !== tk).sort((a, b) => calm(b.p) - calm(a.p))].slice(0, 3);
    const b = l.map(base);
    return {
      kind: 'pen',
      side: q.i,
      scene: 'pen',
      title: 'Penalty to you',
      say: 'Who takes it?',
      hint: `${tk.p.n} is your usual taker.`,
      best: b.indexOf(Math.max(...b)),
      opts: l.map((z, k) => ({
        t: `${z.p.n} takes it`,
        d: `Nerve ${calm(z.p)}, legs ${Math.round(z.e)}%`,
        eff: { pen: { s: q.i, p: z.p.id, x: r2(b[k]) } },
      })),
    };
  }
  const f = hash('side', q.p) % 3;
  const x = base(tk);
  return {
    kind: 'pen',
    side: q.i,
    scene: 'pen',
    title: 'Penalty against you',
    say: `${tk.p.n} will take it. Your goalkeeper looks to the bench.`,
    hint:
      f === 1
        ? `Your analyst says ${tk.p.n} likes to wait and roll it down the middle.`
        : `Your analyst says ${tk.p.n} goes to the goalkeeper’s ${f === 0 ? 'left' : 'right'} more often than not.`,
    best: f,
    opts: ['Dive left', 'Stay in the middle', 'Dive right'].map((t, k) => ({
      t,
      d: ['The goalkeeper’s left', 'Make him beat you', 'The goalkeeper’s right'][k],
      eff: { pen: { s: q.i, p: tk.p.id, x: r2(cl(x + (k === f ? -0.2 : 0.06), 0.4, 0.97)), dive: k, fav: f } },
    })),
  };
}
