// Positions, formations, squad rules and team strength.
export const POS = ['GK', 'RB', 'CB', 'LB', 'DM', 'CM', 'AM', 'RW', 'LW', 'ST'];
export const POS_NAME = {
  GK: 'Goalkeeper',
  RB: 'Right-back',
  CB: 'Centre-back',
  LB: 'Left-back',
  DM: 'Defensive mid',
  CM: 'Central mid',
  AM: 'Attacking mid',
  RW: 'Right wing',
  LW: 'Left wing',
  ST: 'Striker',
};
export const GROUP = {
  GK: 'GK',
  RB: 'DEF',
  CB: 'DEF',
  LB: 'DEF',
  DM: 'MID',
  CM: 'MID',
  AM: 'ATT',
  RW: 'ATT',
  LW: 'ATT',
  ST: 'ATT',
};
const S = (p, x, y) => ({ p, x, y });
export const FORMATIONS = {
  '4-3-3': [
    S('GK', 50, 5),
    S('RB', 86, 27),
    S('CB', 63, 21),
    S('CB', 37, 21),
    S('LB', 14, 27),
    S('DM', 50, 42),
    S('CM', 71, 55),
    S('CM', 29, 55),
    S('RW', 84, 76),
    S('ST', 50, 87),
    S('LW', 16, 76),
  ],
  '4-2-3-1': [
    S('GK', 50, 5),
    S('RB', 86, 27),
    S('CB', 63, 21),
    S('CB', 37, 21),
    S('LB', 14, 27),
    S('DM', 65, 45),
    S('CM', 35, 45),
    S('RW', 84, 69),
    S('AM', 50, 66),
    S('LW', 16, 69),
    S('ST', 50, 88),
  ],
  '4-4-2': [
    S('GK', 50, 5),
    S('RB', 86, 27),
    S('CB', 63, 21),
    S('CB', 37, 21),
    S('LB', 14, 27),
    S('RW', 86, 58),
    S('CM', 62, 51),
    S('CM', 38, 51),
    S('LW', 14, 58),
    S('ST', 64, 84),
    S('ST', 36, 84),
  ],
  '3-5-2': [
    S('GK', 50, 5),
    S('CB', 75, 22),
    S('CB', 50, 19),
    S('CB', 25, 22),
    S('RB', 90, 48),
    S('DM', 50, 41),
    S('CM', 69, 57),
    S('CM', 31, 57),
    S('LB', 10, 48),
    S('ST', 64, 84),
    S('ST', 36, 84),
  ],
  '3-4-3': [
    S('GK', 50, 5),
    S('CB', 75, 22),
    S('CB', 50, 19),
    S('CB', 25, 22),
    S('RB', 89, 49),
    S('CM', 62, 47),
    S('CM', 38, 47),
    S('LB', 11, 49),
    S('RW', 82, 76),
    S('ST', 50, 87),
    S('LW', 18, 76),
  ],
  '5-3-2': [
    S('GK', 50, 5),
    S('RB', 91, 33),
    S('CB', 71, 21),
    S('CB', 50, 18),
    S('CB', 29, 21),
    S('LB', 9, 33),
    S('CM', 74, 54),
    S('DM', 50, 46),
    S('CM', 26, 54),
    S('ST', 64, 83),
    S('ST', 36, 83),
  ],
};
const NEAR = {
  RB: { LB: 0.93, CB: 0.92, RW: 0.9, DM: 0.87, CM: 0.85 },
  LB: { RB: 0.93, CB: 0.92, LW: 0.9, DM: 0.87, CM: 0.85 },
  CB: { RB: 0.9, LB: 0.9, DM: 0.9 },
  DM: { CM: 0.96, CB: 0.88, AM: 0.85, RB: 0.84, LB: 0.84 },
  CM: { DM: 0.95, AM: 0.95, RW: 0.85, LW: 0.85 },
  AM: { CM: 0.93, RW: 0.94, LW: 0.94, ST: 0.92, DM: 0.82 },
  RW: { LW: 0.96, AM: 0.93, ST: 0.92, RB: 0.8, CM: 0.82 },
  LW: { RW: 0.96, AM: 0.93, ST: 0.92, LB: 0.8, CM: 0.82 },
  ST: { AM: 0.92, LW: 0.91, RW: 0.91 },
};
export function fit(p, slot) {
  const i = p.pos.indexOf(slot);
  if (i >= 0) return i ? 0.985 : 1;
  if (slot === 'GK' || p.pos[0] === 'GK') return 0.3;
  let b = 0.74;
  for (const q of p.pos) b = Math.max(b, (NEAR[q] && NEAR[q][slot]) || 0.74);
  return b;
}
export const W = {
  GK: [0, 0, 0],
  CB: [0.15, 0.35, 1.1],
  RB: [0.45, 0.6, 0.9],
  LB: [0.45, 0.6, 0.9],
  DM: [0.3, 1, 0.8],
  CM: [0.6, 1.1, 0.5],
  AM: [1, 0.9, 0.15],
  RW: [1.05, 0.5, 0.2],
  LW: [1.05, 0.5, 0.2],
  ST: [1.35, 0.25, 0.1],
};
const ZONE = { RB: [0, 2], LB: [0, 2], RW: [0], LW: [0], CB: [3], DM: [3], CM: [1], AM: [1], ST: [1] };
const REF = [0, 0, 0];
for (const s of FORMATIONS['4-3-3']) for (let k = 0; k < 3; k++) REF[k] += W[s.p][k];
const energy = (e) => 0.86 + 0.14 * Math.min(1, e / 90);
/** list: [{p, slot, e}] (e = energy 0-100). Fewer than 11 players weakens every department. */
export function strength(list, adj = 0) {
  let a = 0;
  let m = 0;
  let d = 0;
  let wa = 0;
  let wm = 0;
  let wd = 0;
  let g = 30;
  const z = [0, 0, 0, 0, 0, 0, 0, 0]; // wide attack, central attack, wide defence, central defence (sum, count)
  for (const { p, slot, e } of list) {
    const f = fit(p, slot) * energy(e ?? 100);
    const w = W[slot];
    const fm = (p.form || 0) + ((p.mor ?? 65) - 65) * 0.025;
    if (slot === 'GK') {
      g = (p.gk + fm) * f;
      continue;
    }
    const q = p.ovr * f;
    const t = ZONE[slot];
    for (const k of t) {
      z[k * 2] += q;
      z[k * 2 + 1]++;
    }
    a += w[0] * (p.att + fm) * f;
    wa += w[0];
    m += w[1] * (p.mid + fm) * f;
    wm += w[1];
    d += w[2] * (p.def + fm) * f;
    wd += w[2];
  }
  const n = (v, w, k) => (w ? (v / w) * Math.pow(w / REF[k], 0.33) : 20) + adj;
  return {
    A: n(a, wa, 0),
    M: n(m, wm, 1),
    D: 0.72 * n(d, wd, 2) + 0.28 * (g + adj),
    z: [0, 1, 2, 3].map((k) => (z[k * 2 + 1] ? z[k * 2] / z[k * 2 + 1] : 66)),
  };
}
export const TACTICS = { ment: 0, press: 1, tempo: 1, focus: 1, line: 1, build: 1 };
export const MENT = ['Very defensive', 'Defensive', 'Balanced', 'Attacking', 'All-out attack'];
export const PRESS = ['Sit off', 'Standard', 'High press'];
export const TEMPO = ['Patient', 'Standard', 'Fast'];
export const FOCUS = ['Through the middle', 'Mixed', 'Down the wings', 'Down the left', 'Down the right'];
export const LINE = ['Deep', 'Standard', 'High'];
export const BUILD = ['Short passing', 'Mixed', 'Direct'];
/** How much an attacking focus gains or loses against this defence (about -0.09 to +0.09). */
export function focusEdge(x, y, focus) {
  const f = focus > 1 ? 1 : focus - 1;
  return f ? Math.max(-0.09, Math.min(0.09, f * (x.z[0] - x.z[1] + (y.z[3] - y.z[2])) * 0.012)) : 0;
}
export const K = { base: 1.32, home: 1.13, away: 0.91, a: 0.0392, m: 0.0154, offset: 1.6 };
/** Expected goals for both sides. ctx: {form:[h,a]} form in -1..1 */
export function xgoals(h, a, th, ta, form = [0, 0], home = true) {
  const f = (x, y, tx, ty, adv, fo) => {
    let l = K.base * adv * Math.exp(K.a * (x.A - y.D - K.offset) + K.m * (x.M - y.M) + 0.03 * fo);
    l *= (1 + 0.075 * tx.ment) * (1 + 0.08 * ty.ment); // mentality opens the game at both ends
    const xp = tx.press - 1;
    const yp = ty.press - 1;
    const xt = tx.tempo - 1;
    const yt = ty.tempo - 1;
    l *= 1 + 0.03 * xp - 0.04 * yp + 0.055 * yp * xt; // a high press smothers patient teams, but fast play goes past it
    l *= 1 + 0.045 * xt + 0.04 * yt + focusEdge(x, y, tx.focus ?? 1);
    if (tx.ment < 0 && xt > 0 && ty.ment > 0) l *= 1.06; // counter-attack into the space behind an attacking side
    return Math.max(0.12, Math.min(5.2, l));
  };
  return [f(h, a, th, ta, home ? K.home : 1, form[0] - form[1]), f(a, h, ta, th, home ? K.away : 1, form[1] - form[0])];
}
/** Best XI for a formation. Greedy fill, then swaps until nothing improves. */
export function autoPick(squad, formation, score = (p) => p.ovr) {
  const sl = FORMATIONS[formation];
  const n = squad.length;
  const V = new Float64Array((n + 1) * 11);
  const nat = new Int32Array(11);
  const xi = new Int32Array(11).fill(n);
  const used = new Uint8Array(n + 1);
  for (let i = 0; i < n; i++) {
    const p = squad[i];
    const q = score(p);
    for (let s = 0; s < 11; s++) {
      const f = fit(p, sl[s].p);
      V[i * 11 + s] = q * f;
      if (f > 0.98) nat[s]++;
    }
  }
  const order = sl.map((_, i) => i).sort((x, y) => (sl[x].p === 'GK' ? -1 : nat[x]) - (sl[y].p === 'GK' ? -1 : nat[y]));
  for (const s of order) {
    let b = n;
    let bv = 0;
    for (let i = 0; i < n; i++) {
      if (!used[i] && V[i * 11 + s] > bv) {
        bv = V[i * 11 + s];
        b = i;
      }
    }
    xi[s] = b;
    used[b] = b < n ? 1 : 0;
  }
  for (let pass = 0, ch = true; ch && pass < 5; pass++) {
    ch = false;
    for (let s = 0; s < 11; s++) {
      for (let i = 0; i < n; i++) {
        if (used[i]) continue;
        const vi = V[i * 11 + s];
        if (vi > V[xi[s] * 11 + s] + 0.01) {
          used[xi[s]] = 0;
          xi[s] = i;
          used[i] = 1;
          ch = true;
          continue;
        }
        // a spare player who suits this position can free its starter for another one
        for (let t = 1; t < 11; t++) {
          if (t !== s && s && vi + V[xi[s] * 11 + t] > V[xi[s] * 11 + s] + V[xi[t] * 11 + t] + 0.01) {
            used[xi[t]] = 0;
            xi[t] = xi[s];
            xi[s] = i;
            used[i] = 1;
            ch = true;
            break;
          }
        }
      }
      for (let t = s + 1; t < 11; t++) {
        if (V[xi[t] * 11 + s] + V[xi[s] * 11 + t] > V[xi[s] * 11 + s] + V[xi[t] * 11 + t] + 0.01) {
          const q = xi[s];
          xi[s] = xi[t];
          xi[t] = q;
          ch = true;
        }
      }
    }
  }
  return Array.from(xi, (i) => (i < n ? squad[i] : null));
}
export function pickBench(squad, xi, score = (p) => p.ovr) {
  const inn = new Set(xi);
  const rest = squad.filter((p) => !inn.has(p)).sort((a, b) => score(b) - score(a));
  const out = [];
  const take = (f, n) => {
    for (const p of rest) {
      if (!n) break;
      if (!out.includes(p) && f(p)) {
        out.push(p);
        n--;
      }
    }
  };
  take((p) => p.pos[0] === 'GK', 1);
  take((p) => GROUP[p.pos[0]] === 'DEF', 2);
  take((p) => GROUP[p.pos[0]] === 'MID', 2);
  take((p) => GROUP[p.pos[0]] === 'ATT', 2);
  take((p) => p.pos[0] !== 'GK', 9 - out.length);
  return out.slice(0, 9);
}
export function bestFormation(squad) {
  let b = null;
  let bs = -1;
  for (const f of ['4-3-3', '4-2-3-1', '4-4-2', '3-4-3', '3-5-2']) {
    const sl = FORMATIONS[f];
    const s = autoPick(squad, f).reduce((t, p, i) => t + (p ? p.ovr * fit(p, sl[i].p) : 0), 0) + (f[0] === '4' ? 6 : 0);
    if (s > bs) {
      bs = s;
      b = f;
    }
  }
  return b;
}
export const xiList = (xi, formation) =>
  xi.map((p, i) => p && { p, slot: FORMATIONS[formation][i].p, e: p.fit ?? 100 }).filter(Boolean);
export function teamRating(squad, formation) {
  const x = autoPick(squad, formation).filter(Boolean);
  return x.length ? x.reduce((t, p) => t + p.ovr, 0) / 11 : 0;
}

// --- squad rules -------------------------------------------------------
export const MIN = { total: 18, GK: 2, DEF: 6, MID: 4, ATT: 4 };
export function counts(squad) {
  const c = { total: squad.length, GK: 0, DEF: 0, MID: 0, ATT: 0 };
  for (const p of squad) c[GROUP[p.pos[0]]]++;
  return c;
}
/** Reason a club cannot let p go, or '' if it can. */
export function protectedReason(squad, p) {
  const c = counts(squad);
  const g = GROUP[p.pos[0]];
  if (c.total - 1 < MIN.total) return `squad would drop below ${MIN.total}`;
  if (c[g] - 1 < MIN[g]) {
    return `only ${c[g]} ${{ GK: 'goalkeepers', DEF: 'defenders', MID: 'midfielders', ATT: 'attackers' }[g]} left`;
  }
  return '';
}
export function squadIssues(squad) {
  const c = counts(squad);
  const out = [];
  if (c.total < 18) {
    out.push({ hard: true, t: `Sign ${18 - c.total} more player${c.total === 17 ? '' : 's'} (minimum 18).` });
  }
  if (c.total > 25) out.push({ hard: true, t: 'Too many players (maximum 25).' });
  if (!c.GK) out.push({ hard: true, t: 'You need at least one goalkeeper.' });
  else if (c.GK < 2) out.push({ t: 'Only one goalkeeper. An injury would leave an outfield player in goal.' });
  if (c.DEF < 6) out.push({ t: `Only ${c.DEF} defenders. Six or more is safer.` });
  if (c.MID < 4) out.push({ t: `Only ${c.MID} central midfielders. Four or more is safer.` });
  if (!squad.some((p) => p.pos.includes('ST'))) out.push({ t: 'No striker in the squad.' });
  return out;
}
export function xiIssues(xi, formation, unavailable = () => '') {
  const out = [];
  const sl = FORMATIONS[formation];
  const miss = xi.map((p, i) => (p ? null : sl[i].p)).filter(Boolean);
  if (miss.length) out.push({ hard: true, t: `Empty position${miss.length > 1 ? 's' : ''}: ${miss.join(', ')}.` });
  xi.forEach((p, i) => {
    if (!p) return;
    const u = unavailable(p);
    if (u) out.push({ hard: true, t: `${p.n} is ${u}.`, pid: p.id });
    const f = fit(p, sl[i].p);
    if (f < 0.95) {
      out.push({
        t: `${p.n} is out of position at ${sl[i].p} (${f < 0.8 ? 'big' : 'small'} drop in level).`,
        pid: p.id,
      });
    }
  });
  return out;
}
