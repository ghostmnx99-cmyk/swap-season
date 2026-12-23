// What the manager controls, and exactly what each choice is worth. The match engine, the scouting page,
// the live board and the review all read these same numbers, so the game can always explain itself.
import { FORMATIONS, GROUP, K, W, TACTICS, MENT, PRESS, TEMPO, FOCUS, LINE, BUILD, fit, strength } from './team.js';
import { rng, hash } from './rng.js';
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
/** In your matches the gap between squads counts for less and the plan counts for more. */
export const QUALITY = 0.6;
export const NAMES = {
  ment: ['Mentality', MENT],
  press: ['Pressing', PRESS],
  line: ['Defensive line', LINE],
  build: ['Passing', BUILD],
  tempo: ['Tempo', TEMPO],
  focus: ['Attack', FOCUS],
};
export const tname = (k, v) => NAMES[k][1][k === 'ment' ? v + 2 : v];
export const PLANS = {
  control: [
    'Keep the ball',
    'Short, patient passing with a high line. Good against sides that sit deep.',
    { ment: 0, press: 1, tempo: 0, line: 2, build: 0 },
  ],
  press: [
    'Hunt in packs',
    'Win it high and attack at speed. Tiring, and risky against direct sides.',
    { ment: 1, press: 2, tempo: 2, line: 2, build: 1 },
  ],
  counter: [
    'Hit on the break',
    'Sit off, stay deep and go direct. Good against sides that push up.',
    { ment: -1, press: 0, tempo: 2, line: 0, build: 2 },
  ],
  direct: [
    'Go long early',
    'Skip the midfield. Beats a high press, struggles against a deep defence.',
    { ment: 0, press: 1, tempo: 2, line: 1, build: 2 },
  ],
  siege: [
    'Lay siege',
    'Push up and attack in numbers. For when only a win will do.',
    { ment: 2, press: 2, tempo: 1, line: 2, build: 0 },
  ],
  wall: [
    'Shut the door',
    'Protect what you have. Few chances at either end.',
    { ment: -2, press: 0, tempo: 0, line: 0, build: 1 },
  ],
};
export const ROLES = {
  free: ['Free role', 'Goes where he likes. Best for your most creative attacker.', ['AM', 'RW', 'LW', 'ST', 'CM']],
  forward: ['Get forward', 'Joins every attack. Leaves space behind him.', ['RB', 'LB', 'CB', 'DM', 'CM']],
  maker: ['Run the game', 'Everything goes through him. Best for your best passer.', ['DM', 'CM', 'AM', 'CB']],
  shoot: ['Shoot on sight', 'Takes more of your shots. Best for your best finisher.', ['CM', 'AM', 'RW', 'LW', 'ST']],
  hold: ['Hold position', 'Stays home and protects the defence.', ['RB', 'LB', 'CB', 'DM', 'CM', 'RW', 'LW']],
  mark: ['Mark their danger man', 'Follows their best attacker everywhere.', ['RB', 'LB', 'CB', 'DM', 'CM']],
  easy: ['Take it easy', 'Saves his legs, but does less.', ['RB', 'LB', 'CB', 'DM', 'CM', 'AM', 'RW', 'LW', 'ST']],
};
export const PREP = {
  drill: ['Rehearse the plan', 'The players know your plan better, now and in future matches.'],
  study: ['Study the opponent', 'See the odds on every touchline decision.'],
  set: ['Attacking set pieces', 'Your corners and free kicks are more dangerous.'],
  dset: ['Defending set pieces', 'Their corners, free kicks and breaks are less dangerous.'],
  rest: ['Rest the legs', 'Everyone starts fresher.'],
  spirit: ['Team spirit', 'A lift for the whole team, most useful as the underdog.'],
};
export const PERKS = {
  motivator: ['Motivator', 'Team talks and shouts work 50% better.'],
  teacher: ['Teacher', 'Players learn your plans twice as fast.'],
  setpiece: ['Set-piece coach', 'Your corners and free kicks are more dangerous.'],
  organiser: ['Organiser', 'Their set pieces and breaks are less dangerous.'],
  fitness: ['Fitness expert', 'Your players tire 15% more slowly in matches.'],
  analyst: ['Sharp eye', 'See the odds on every touchline decision.'],
  dealer: ['Deal maker', 'Signings cost 10% less.'],
  mentor: ['Developer', 'Your players improve 30% faster.'],
};
export const newMg = () => ({ fam: {}, hab: [], prep: 'drill', xp: 0, perks: [], tot: 0, n: 0, plans: [] });
export const level = (mg) => {
  let l = 1;
  let need = 60;
  let x = mg.xp;
  while (x >= need) {
    x -= need;
    l++;
    need = 60 + (l - 1) * 45;
  }
  return { l, x, need, free: l - 1 - mg.perks.length };
};
/** An AI club's full style. Older saves have no line or passing style, so it is worked out from the club. */
export const fullStyle = (id, tac) => {
  const r = rng(hash('style2', id));
  const t = () => {
    const x = r();
    return x < 0.3 ? 0 : x < 0.65 ? 1 : 2;
  };
  const o = { ...TACTICS, line: t(), build: t(), ...tac };
  if (Math.abs(o.press - o.line) > 1) o.line = 1;
  return o;
};

// --- how well the players know a plan (0 to 100) ----------------------------
const FK = ['press', 'line', 'build', 'tempo'];
export function familiarity(mg, formation, tac) {
  const g = (k) => mg.fam[k] ?? 30;
  const f = g('f' + formation);
  const t = FK.map((k) => (tac[k] === 1 ? Math.max(55, g(k + 1)) : g(k + tac[k])));
  return Math.round(f * 0.45 + (t.reduce((a, b) => a + b, 0) / 4) * 0.55);
}
/** After a match: what you used is learned, the rest fades a little. */
export function learn(mg, formation, tac, gain) {
  const used = new Set(['f' + formation, ...FK.map((k) => k + tac[k])]);
  for (const k of new Set([...Object.keys(mg.fam), ...used])) {
    const v = mg.fam[k] ?? 30;
    mg.fam[k] = +cl(used.has(k) ? v + gain * (1.15 - v / 100) : v - 1.2, 20, 100).toFixed(1);
  }
}
export const planKey = (tac) => [tac.press, tac.line, tac.build, tac.tempo, tac.focus].join('');
/** Opponents watch your recent matches. How many of the last five used today's plan? */
export const studied = (mg, tac) => mg.hab.slice(-5).filter((x) => x === planKey(tac)).length;
/** The plan you have used most in the last five matches, and how often: all an opponent can prepare for. */
export function usual(mg) {
  const l = mg.hab.slice(-5);
  const n = (k) => l.filter((x) => x === k).length;
  const k = l.slice().sort((a, b) => n(b) - n(a) || l.lastIndexOf(b) - l.lastIndexOf(a))[0];
  if (!k) return { n: 0, tac: { ...TACTICS } };
  const [press, line, build, tempo, focus] = [...k].map(Number);
  return { n: n(k), tac: { ...TACTICS, press, line, build, tempo, focus } };
}

// --- shape and lanes ---------------------------------------------------------
/** Attack and defence in each lane, seen from this team: [left, centre, right]. */
export function lanes(on, formation) {
  const a = [0, 0, 0];
  const aw = [0, 0, 0];
  const d = [0, 0, 0];
  const dw = [0, 0, 0];
  for (const o of on) {
    if (o.slot === 'GK') continue;
    const x = FORMATIONS[formation][o.i]?.x ?? 50;
    const l = x < 35 ? 0 : x > 65 ? 2 : 1;
    const q = fit(o.p, o.slot) * (0.82 + 0.18 * Math.min(1, (o.e ?? 100) / 90));
    const w = W[o.slot];
    a[l] += w[0] * o.p.att * q;
    aw[l] += w[0];
    d[l] += w[2] * o.p.def * q;
    dw[l] += w[2];
  }
  const m = (v, w, k) => v.map((x, i) => (w[i] ? (x / w[i]) * Math.min(1, 0.88 + (w[i] / k) * 0.12) : 52));
  return { a: m(a, aw, 1.2), d: m(d, dw, 1.2) };
}
/** How each of my lanes compares with theirs, about -8 (they are on top) to +8 (I am). */
export const laneEdge = (x, y) =>
  [0, 1, 2].map((l) => cl((x.L.a[l] - y.L.a[l] + x.L.d[2 - l] - y.L.d[2 - l]) / 2, -9, 9));
const shape = (on) => {
  const n = (l) => on.filter((o) => l.includes(o.slot)).length;
  return { mid: n(['DM', 'CM', 'AM']), st: n(['ST']), wide: n(['RW', 'LW']), cb: n(['CB']), n: on.length };
};
export const danger = (on) =>
  on.filter((o) => GROUP[o.slot] === 'ATT').sort((a, b) => b.p.ovr + (b.p.form || 0) - a.p.ovr - (a.p.form || 0))[0] ||
  null;
/** Everything the model needs to know about one team right now. */
export function view(s) {
  const out = s.on.filter((o) => o.slot !== 'GK');
  return {
    ...s,
    tac: { ...TACTICS, ...s.tac },
    str: strength(s.on, s.adj || 0),
    L: lanes(s.on, s.formation),
    S: shape(s.on),
    e: out.length ? out.reduce((t, o) => t + (o.e ?? 100), 0) / out.length : 70,
    star: danger(s.on),
  };
}

/** Value of one player instruction: [my goals, their goals, words]. */
export function roleValue(o, role, x, y) {
  const p = o.p;
  const a = p.att;
  const wing = ['RB', 'LB'].includes(o.slot);
  switch (role) {
    case 'free':
      return [cl(0.02 + (Math.max(a, p.mid) - 78) * 0.007, -0.03, 0.11), 0.018];
    case 'forward':
      return [wing ? 0.05 : 0.035, wing && y.S.wide ? 0.05 : 0.028];
    case 'maker':
      return [cl(0.015 + (p.mid - 77) * 0.008, -0.03, 0.1) + (y.tac.press === 2 ? -0.02 : 0), 0.005];
    case 'shoot':
      return [cl(0.01 + (a - 78) * 0.007, -0.05, 0.09), 0];
    case 'hold':
      return [-0.022, wing && !y.S.wide ? -0.02 : -0.05];
    case 'mark': {
      const st = y.star;
      return st
        ? [-0.02, -cl(0.035 + (st.p.ovr - (y.str.A + 1)) * 0.009 + (p.def - 77) * 0.004, 0.01, 0.12)]
        : [-0.02, 0];
    }
    case 'easy':
      return [-0.02, 0.012];
  }
  return [0, 0];
}
const pl = (who, you, they) => (who === 0 ? you : they);
/** Everything that changes how often x scores against y. Each entry: {k, own, v, t}. own = is it x's doing? */
export function attack(x, y, me = 0) {
  const o = [];
  const X = x.tac;
  const Y = y.tac;
  const w = (a, b) => pl(me, a, b);
  const add = (k, own, v, t) => {
    if (Math.abs(v) > 0.0005) o.push({ k, own, v, t });
  };
  add(
    'ment',
    1,
    X.ment * 0.085,
    X.ment > 0
      ? w('You commit players forward', 'They commit players forward')
      : w('You hold players back', 'They hold players back'),
  );
  add(
    'ment',
    0,
    Y.ment * 0.08,
    Y.ment > 0
      ? w('They leave gaps by attacking', 'You leave gaps by attacking')
      : w('They defend in numbers', 'You defend in numbers'),
  );
  // pressing against the way the other side builds
  if (X.press === 2) {
    add(
      'press',
      1,
      [0.13, 0.05, -0.02][Y.build],
      Y.build === 0
        ? w('Your press catches their short passing', 'Their press catches your short passing')
        : Y.build === 2
          ? w('They kick long over your press', 'You kick long over their press')
          : w('Your press wins the ball high', 'Their press wins the ball high'),
    );
  }
  if (Y.press === 2) {
    add(
      'build',
      1,
      [-0.09, -0.02, 0.11][X.build],
      X.build === 0
        ? w('Short passing plays into their press', 'Short passing plays into your press')
        : w('Direct balls beat their press', 'Direct balls beat your press'),
    );
    add(
      'tempo',
      1,
      [-0.07, 0, 0.06][X.tempo],
      X.tempo === 2
        ? w('Quick play escapes their press', 'Quick play escapes your press')
        : w('You are too slow against their press', 'They are too slow against your press'),
    );
  }
  if (Y.press === 0) {
    add('press', 0, -0.035, w('They sit off and keep their shape', 'You sit off and keep your shape'));
    add(
      'build',
      1,
      [0.05, 0, -0.04][X.build],
      X.build === 0
        ? w('You have time to pass through them', 'They have time to pass through you')
        : w('Long balls suit their waiting defenders', 'Long balls suit your waiting defenders'),
    );
  }
  // defensive line against pace and patience
  if (Y.line === 2) {
    add(
      'tempo',
      1,
      [-0.05, 0, 0.11][X.tempo],
      X.tempo === 2
        ? w('Fast attacks get in behind their high line', 'Fast attacks get in behind your high line')
        : w('You are too slow to punish their high line', 'They are too slow to punish your high line'),
    );
    add(
      'build',
      1,
      [-0.03, 0, 0.08][X.build],
      X.build === 2
        ? w('Balls over the top beat their high line', 'Balls over the top beat your high line')
        : w('Their high line squeezes your passing', 'Your high line squeezes their passing'),
    );
  }
  if (Y.line === 0) {
    add('line', 0, -0.05, w('Their deep line is hard to get behind', 'Your deep line is hard to get behind'));
    add(
      'tempo',
      1,
      [0.07, 0, -0.07][X.tempo],
      X.tempo === 0
        ? w('Patience pulls their deep defence apart', 'Patience pulls your deep defence apart')
        : w('There is no space to run into', 'There is no space for them to run into'),
    );
    add(
      'build',
      1,
      [0.03, 0, -0.06][X.build],
      X.build === 2
        ? w('Long balls are easy for their deep defence', 'Long balls are easy for your deep defence')
        : w('Short passing finds gaps in front of them', 'Short passing finds gaps in front of you'),
    );
  }
  add(
    'line',
    1,
    [-0.05, 0, 0.045][X.line],
    X.line === 2
      ? w('Your high line pins them back', 'Their high line pins you back')
      : w('Your deep line leaves you far from goal', 'Their deep line leaves them far from goal'),
  );
  add(
    'tempo',
    0,
    [-0.045, 0, 0.035][Y.tempo],
    Y.tempo === 0
      ? w('They keep the ball away from you', 'You keep the ball away from them')
      : w('They give the ball away in a rush', 'You give the ball away in a rush'),
  );
  if (Y.press === 2 && Y.line === 0) {
    add(
      'fitp',
      0,
      0.09,
      w('Their press and deep line leave a gap in midfield', 'Your press and deep line leave a gap in midfield'),
    );
  }
  if (Y.press === 0 && Y.line === 2) {
    add(
      'fitp',
      0,
      0.08,
      w(
        'They sit off with a high line, so you can pick your pass',
        'You sit off with a high line, so they can pick their pass',
      ),
    );
  }
  if (X.ment < 0 && X.tempo === 2 && Y.ment + (Y.line - 1) > 0) {
    add('fitp', 1, 0.1, w('You break into the space they leave', 'They break into the space you leave'));
  }
  // shape
  const dm = cl(x.S.mid - y.S.mid, -2, 2);
  if (dm) {
    add(
      'shape',
      1,
      dm * 0.035,
      dm > 0
        ? w('Your extra man in midfield', 'Their extra man in midfield')
        : w('You are outnumbered in midfield', 'They are outnumbered in midfield'),
    );
  }
  if (x.S.st > 1) {
    add(
      'shape',
      1,
      y.S.cb < 3 ? 0.05 : -0.03,
      y.S.cb < 3
        ? w('Two strikers trouble two centre-backs', 'Two strikers trouble your two centre-backs')
        : w('Three centre-backs cover your strikers', 'Your three centre-backs cover their strikers'),
    );
  }
  if (x.S.wide > 1 && y.S.cb > 2) {
    add('shape', 1, 0.035, w('Wingers find space behind wing-backs', 'Wingers find space behind your wing-backs'));
  }
  // lanes
  const E = laneEdge(x, y);
  const av = (E[0] + E[1] + E[2]) / 3;
  const S = E.map((v) => v - av);
  const f = X.focus;
  const v = f === 0 ? S[1] : f === 2 ? (S[0] + S[2]) / 2 : f === 3 ? S[0] : f === 4 ? S[2] : 0;
  if (f !== 1) {
    const n = ['the middle', '', 'the wings', 'the left', 'the right'][f];
    let q = cl(v * 0.034, -0.13, 0.17);
    if (f === 2 && !x.S.wide) q -= 0.05;
    add(
      'focus',
      1,
      q,
      q > 0
        ? w(`Attacking down ${n} finds their weaker side`, `Attacks down ${n} find your weaker side`).replace(
            'down the middle',
            'through the middle',
          )
        : w(
            `Attacking down ${n} runs into their stronger side`,
            `Attacks down ${n} run into your stronger side`,
          ).replace('down the middle', 'through the middle'),
    );
    if (y.guard != null && (f === 3 ? 0 : f === 4 ? 2 : f === 0 ? 1 : -1) === y.guard) {
      add('guard', 0, -0.11, w('They have doubled up on that side', 'You have doubled up on that side'));
    }
  }
  // instructions, preparation and dugout
  for (const [q, own] of [
    [x, 1],
    [y, 0],
  ]) {
    const R = q.roles || {};
    for (const z of q.on) {
      const k = R[z.p.id];
      if (!k) continue;
      const g = roleValue(z, k, q, q === x ? y : x);
      add('roles', own, g[own ? 0 : 1], `${z.p.n}: ${ROLES[k][0].toLowerCase()}`);
    }
  }
  if (x.fam != null) {
    add(
      'fam',
      1,
      (x.fam - 72) * 0.003,
      x.fam > 72 ? 'The players know this plan well' : 'The players do not know this plan yet',
    );
  }
  if (y.fam != null) {
    add(
      'fam',
      0,
      (72 - y.fam) * 0.0024,
      y.fam > 72 ? 'Everyone knows his job at the back' : 'Your defenders are still learning this plan',
    );
  }
  if (x.talk) {
    add('talk', 1, x.talk * 0.12 * (x.mot || 1), x.talk > 0 ? 'Your team talk worked' : 'Your team talk fell flat');
  }
  if (y.talk) {
    add('talk', 0, -y.talk * 0.07 * (y.mot || 1), y.talk > 0 ? 'Your team talk worked' : 'Your team talk fell flat');
  }
  if (x.boost) add('shout', 1, x.boost * 0.08 * (x.mot || 1), 'Your shout from the touchline');
  if (y.boost) {
    add(
      'shout',
      0,
      -y.boost * (['stuckin', 'calm'].includes(y.boostK) ? 0.13 : 0.02) * (y.mot || 1),
      'Your shout from the touchline',
    );
  }
  if (x.spirit) add('prep', 1, x.spirit, 'Team spirit');
  if (y.spirit) add('prep', 0, -y.spirit, 'Team spirit');
  const dl = cl((x.e - y.e) * 0.0055, -0.12, 0.12);
  if (Math.abs(dl) > 0.012) {
    add(
      'legs',
      1,
      dl,
      dl > 0
        ? w('Your players have fresher legs', 'They have fresher legs')
        : w('Tired legs in your team', 'Tired legs in their team'),
    );
  }
  for (const m of x.mods || []) add('call', 1, m.f, m.t);
  for (const m of y.mods || []) add('call', 0, m.a, m.t);
  return o;
}
const sum = (l) => l.reduce((t, x) => t + x.v, 0);
/** Expected goals for x and y with every factor behind them. home: is x at home? */
export function outlook(x, y, home, fx = 0, fy = 0) {
  const base = (p, q, adv, f) =>
    K.base * adv * Math.exp(QUALITY * (K.a * (p.str.A - q.str.D - K.offset) + K.m * (p.str.M - q.str.M)) + 0.03 * f);
  const a = attack(x, y, 0);
  const b = attack(y, x, 1);
  const soft = (v) => (v > 0 ? 0.62 * Math.tanh(v / 0.62) : 0.8 * Math.tanh(v / 0.8));
  return {
    x: cl(base(x, y, home ? K.home : K.away, fx - fy) * Math.exp(soft(sum(a))), 0.1, 4.6),
    y: cl(base(y, x, home ? K.away : K.home, fy - fx) * Math.exp(soft(sum(b))), 0.1, 4.6),
    a,
    b,
  };
}
/** The most important reasons, in words, for the manager of x. Positive v is good for x. */
export function reasons(q, n = 6) {
  const m = new Map();
  for (const [l, s] of [
    [q.a, 1],
    [q.b, -1],
  ]) {
    for (const e of l) {
      const k = e.t;
      const z = m.get(k) || { t: k, v: 0, k: e.k };
      z.v += e.v * s;
      m.set(k, z);
    }
  }
  return [...m.values()]
    .filter((e) => Math.abs(e.v) >= 0.018)
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
    .slice(0, n);
}
/** Goal difference a plan is worth compared with standard settings, all else equal. */
export const planWorth = (x, y, home) => {
  const q = outlook(x, y, home);
  const z = outlook({ ...x, tac: TACTICS, roles: {} }, y, home);
  return q.x - q.y - z.x + z.y;
};
/** Every single change to a plan and what it would be worth, best first. */
export function changes(x, y, home, keys = ['press', 'line', 'build', 'tempo', 'focus']) {
  const q = outlook(x, y, home);
  const now = q.x - q.y;
  const o = [];
  for (const k of keys) {
    for (const v of k === 'ment' ? [-2, -1, 0, 1, 2] : k === 'focus' ? [0, 1, 2, 3, 4] : [0, 1, 2]) {
      if (v !== x.tac[k]) {
        const t = outlook({ ...x, tac: { ...x.tac, [k]: v } }, y, home);
        o.push({ k, v, d: t.x - t.y - now });
      }
    }
  }
  return o.sort((a, b) => b.d - a.d);
}
/** The best settings against this opponent. It does not depend on the plan you have chosen, so the advice stays put while you change things. */
export function advise(x, y, home) {
  const X = { ...x, roles: {}, fam: null, mods: [] };
  const f = (t) => {
    const q = outlook({ ...X, tac: t }, y, home);
    return q.x - q.y;
  };
  let best = null;
  let top = -99;
  for (let i = 0; i < 405; i++) {
    const t = {
      ment: 0,
      press: i % 3,
      line: Math.floor(i / 3) % 3,
      build: Math.floor(i / 9) % 3,
      tempo: Math.floor(i / 27) % 3,
      focus: Math.floor(i / 81),
    };
    const v = f(t);
    if (v > top + 1e-9) {
      top = v;
      best = t;
    }
  }
  const q = outlook({ ...X, tac: best }, y, home);
  const own = [...q.a.filter((e) => e.own).map((e) => [e, e.v]), ...q.b.filter((e) => !e.own).map((e) => [e, -e.v])];
  return ['press', 'line', 'build', 'tempo', 'focus']
    .map((k) => {
      const alt = k === 'focus' ? [0, 1, 2, 3, 4] : [0, 1, 2];
      const w = top - Math.max(...alt.filter((v) => v !== best[k]).map((v) => f({ ...best, [k]: v })));
      const why = own.filter(([e, v]) => e.k === k && v > 0.02).sort((a, b) => b[1] - a[1])[0];
      return { k, v: best[k], w, why: why ? why[0].t : '' };
    })
    .filter((e) => e.w > 0.015)
    .sort((a, b) => b.w - a.w);
}
export const winOdds = (x, y) => {
  const p = (l) => {
    const o = [Math.exp(-l)];
    for (let i = 1; i < 10; i++) o.push((o[i - 1] * l) / i);
    return o;
  };
  const a = p(x);
  const b = p(y);
  let W2 = 0;
  let D = 0;
  let L = 0;
  a.forEach((u, i) =>
    b.forEach((v, j) => {
      if (i > j) W2 += u * v;
      else if (i === j) D += u * v;
      else L += u * v;
    }),
  );
  const t = W2 + D + L;
  return [W2 / t, D / t, L / t];
};
/** Where the manager's influence comes from: goals added or saved over 90 minutes by each group of choices. */
export const GROUPS = {
  plan: 'Your plan',
  people: 'Player instructions',
  words: 'Talks and shouts',
  prep: 'Preparation',
  calls: 'Touchline decisions',
};
export function influence(x, y, home, fx, fy) {
  const q = outlook(x, y, home, fx, fy);
  const now = q.x - q.y;
  const w = (c) => {
    const z = outlook({ ...x, ...c }, y, home, fx, fy);
    return now - (z.x - z.y);
  };
  return {
    plan: w({ tac: TACTICS }),
    people: w({ roles: {} }),
    words: w({ talk: 0, boost: 0 }),
    prep: w({ fam: 72, spirit: 0 }),
    calls: w({ mods: [] }),
  };
}
