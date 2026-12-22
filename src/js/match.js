// Minute-by-minute match. Shots arrive as a Poisson process whose rate and quality come from the
// expected-goals model, and each shot is scored with probability equal to its xG. That makes goals
// Poisson distributed, and guarantees the score, scorers, shots and xG all agree.
import { strength, xgoals, FORMATIONS, fit, GROUP, autoPick } from './team.js';
const SHOOT = { GK: 0, CB: .35, RB: .4, LB: .4, DM: .5, CM: .85, AM: 1.5, RW: 1.75, LW: 1.75, ST: 2.45 };
const MAKE = { GK: .05, CB: .25, RB: .95, LB: .95, DM: .7, CM: 1.25, AM: 1.9, RW: 1.8, LW: 1.8, ST: .95 };
const FOUL = { GK: .15, CB: 1.2, RB: 1.15, LB: 1.15, DM: 1.5, CM: 1.1, AM: .7, RW: .7, LW: .7, ST: .75 };
export class Match {
  /** side: {id, name, xi:[player], bench:[player], formation, tac, cap, pen, adj, form, autoSubs} */
  constructor(home, away, r) {
    this.r = r; this.min = 0; this.done = false; this.ev = []; this.score = [0, 0];
    this.stop = [1 + r.int(4), 3 + r.int(6)]; this.end = 90 + this.stop[1];
    this.s = [home, away].map((t) => ({
      ...t, tac: { ...t.tac }, bench: t.bench.slice(), subs: 0, windows: 0, red: 0, shots: 0, sot: 0, xg: 0, poss: 0, yc: 0, corners: 0, fouls: 0,
      on: t.xi.map((p, i) => ({ p, slot: FORMATIONS[t.formation][i].p, i, e: p.fit ?? 100, from: 0 })),
      log: new Map(t.xi.map((p) => [p.id, { p, from: 0, to: null, g: 0, a: 0, y: 0, r: 0, og: 0, sv: 0, kp: 0, slot: null }])),
    }));
    this.s.forEach((s) => s.on.forEach((o) => { s.log.get(o.p.id).slot = o.slot; }));
    this.recalc(); this.str0 = this.str; this.seg = [this.mark()];
  }
  /** Start of a spell with unchanged tactics, so the review can compare spells. */
  mark() { return { m: this.min, tac: this.s.map((s) => ({ ...s.tac, formation: s.formation })), xg: this.s.map((s) => s.xg), sc: this.score.slice() }; }
  cut() { const l = this.seg[this.seg.length - 1], n = this.mark(); if (l.m === this.min) this.seg[this.seg.length - 1] = n; else this.seg.push(n); }
  recalc() {
    const [h, a] = this.s; this.str = this.s.map((s) => strength(s.on, s.adj || 0));
    const ten = (s) => Math.pow(.8, s.red);
    const l = xgoals(this.str[0], this.str[1], h.tac, a.tac, [h.form || 0, a.form || 0]);
    this.lam = [l[0] * ten(h) / Math.pow(.84, a.red), l[1] * ten(a) / Math.pow(.84, h.red)];
    const d = (this.str[0].M - this.str[1].M) * 1.15 + (h.tac.press - a.tac.press) * 2 - (h.tac.tempo - a.tac.tempo) * 2 + 1.5 - (h.red - a.red) * 9;
    this.p0 = Math.max(24, Math.min(76, 50 + d));
  }
  add(e) { e.m = this.min; e.sc = this.score.slice(); this.ev.push(e); return e; }
  setTactics(i, t) { Object.assign(this.s[i].tac, t); this.recalc(); this.add({ t: 'tac', s: i }); this.cut(); }
  setFormation(i, f) {
    const s = this.s[i]; const ps = s.on.map((o) => o.p), xi = autoPick(ps, f), from = new Map(s.on.map((o) => [o.p, o]));
    s.formation = f; s.on = xi.map((p, k) => p && Object.assign(from.get(p), { slot: FORMATIONS[f][k].p, i: k })).filter(Boolean); this.recalc(); this.add({ t: 'tac', s: i }); this.cut();
  }
  canSub(i) { return this.s[i].subs < 5 && this.s[i].bench.length > 0; }
  sub(i, outId, inId, why) {
    const s = this.s[i], o = s.on.find((x) => x.p.id === outId), k = s.bench.findIndex((p) => p.id === inId);
    if (!o || k < 0 || s.subs >= 5) return false;
    const p = s.bench.splice(k, 1)[0]; s.subs++; s.log.get(outId).to = this.min;
    s.log.set(p.id, { p, from: this.min, to: null, g: 0, a: 0, y: 0, r: 0, og: 0, sv: 0, kp: 0, slot: o.slot });
    this.add({ t: 'sub', s: i, p: inId, o: outId, why }); o.p = p; o.e = p.fit ?? 100; o.from = this.min; this.recalc(); return true;
  }
  off(i, o) { const s = this.s[i]; s.on.splice(s.on.indexOf(o), 1); s.log.get(o.p.id).to = this.min; }
  autoSub(i) {
    const s = this.s[i]; if (!this.canSub(i)) return; const diff = this.score[i] - this.score[1 - i];
    let best = null, bv = 0;
    for (const o of s.on) { if (o.slot === 'GK' || o.from > 0) continue;
      for (const p of s.bench) { if (p.pos[0] === 'GK') continue;
        const tired = (100 - o.e) * .42 + (s.log.get(o.p.id).y ? 3 : 0), g = GROUP[p.pos[0]];
        const v = p.ovr * fit(p, o.slot) - o.p.ovr * fit(o.p, o.slot) + tired + (diff < 0 && g === 'ATT' ? 2 : 0) + (diff > 0 && g === 'DEF' ? 1 : 0);
        if (v > bv) { bv = v; best = [o, p]; } } }
    if (best) this.sub(i, best[0].p.id, best[1].id);
  }
  injury(i) {
    const s = this.s[i], r = this.r, o = r.pick(s.on, (x) => (x.p.inj + 10) * (1.6 - x.e / 125)); if (!o) return;
    const q = r(), n = q < .52 ? 1 + r.int(2) : q < .82 ? 3 + r.int(3) : q < .95 ? 6 + r.int(7) : 13 + r.int(13);
    s.log.get(o.p.id).inj = n; this.add({ t: 'inj', s: i, p: o.p.id, n });
    let b = null, bv = 0; for (const p of s.bench) { const v = p.ovr * fit(p, o.slot); if (v > bv) { bv = v; b = p; } }
    if (b && s.subs < 5) this.sub(i, o.p.id, b.id, 'inj'); else { this.off(i, o); s.red++; this.fixGK(i); this.recalc(); }
  }
  fixGK(i) {
    const s = this.s[i]; if (s.on.some((o) => o.slot === 'GK')) return;
    const k = s.bench.find((p) => p.pos[0] === 'GK'), out = s.on.filter((o) => o.slot !== 'GK').sort((a, b) => a.p.ovr - b.p.ovr)[0]; if (!out) return;
    out.slot = 'GK'; if (k && s.subs < 5) this.sub(i, out.p.id, k.id);
  }
  shot(i, pen) {
    const r = this.r, s = this.s[i], d = this.s[1 - i], L = this.lam[i], evs = [];
    let x;
    if (pen) x = .78; else { const q = Math.min(.3, (L * .925) / this.rate(i)); x = Math.min(.85, q * -Math.log(1 - r()) * .55 + q * .45); }
    let o = pen ? s.on.find((z) => z.p.id === s.pen) || r.pick(s.on, (z) => z.p.att * SHOOT[z.slot]) : r.pick(s.on, (z) => SHOOT[z.slot] * Math.pow(z.p.att / 75, 2.9));
    if (!o) return; const gk = d.on.find((z) => z.slot === 'GK');
    const maker = !pen && r() < .74 ? r.pick(s.on.filter((z) => z !== o), (z) => MAKE[z.slot] * Math.pow((z.p.mid * .6 + z.p.att * .4) / 75, 3.4)) : null;
    const goal = r() < x;
    // a small share of goals are own goals: no shot, no xG and no scorer credit for the attackers
    if (goal && !pen && r() < .03) { const w = r.pick(d.on, (z) => (GROUP[z.slot] === 'DEF' ? 3 : .3)); this.score[i]++; d.log.get(w.p.id).og++; this.add({ t: 'goal', s: i, p: w.p.id, k: 'og' }); return; }
    s.shots++; s.xg += x; if (maker) s.log.get(maker.p.id).kp++;
    if (goal) {
      s.sot++; this.score[i]++; s.log.get(o.p.id).g++; if (maker) s.log.get(maker.p.id).a++;
      this.add({ t: 'goal', s: i, p: o.p.id, a: maker ? maker.p.id : null, x: +x.toFixed(2), k: pen ? 'pen' : null });
    } else {
      const on = r() < (pen ? .75 : .27); if (on) { s.sot++; if (gk) d.log.get(gk.p.id).sv++; } if (r() < .35) s.corners++;
      this.add({ t: on ? 'save' : 'miss', s: i, p: o.p.id, a: maker ? maker.p.id : null, g: gk ? gk.p.id : null, x: +x.toFixed(2), k: pen ? 'pen' : null });
    }
  }
  rate(i) { return 12.6 * Math.pow(this.lam[i] / 1.4, .6); }
  book(i) {
    const r = this.r, s = this.s[i], straight = r() < .018, o = r.pick(s.on, (z) => FOUL[z.slot] * (s.log.get(z.p.id).y ? .33 : 1)); if (!o) return;
    const l = s.log.get(o.p.id);
    if (!straight) { l.y++; s.yc++; }
    if (straight || l.y > 1) { l.r = straight ? 2 : 1; s.red++; s.sent = (s.sent || 0) + 1; this.off(i, o); this.add({ t: 'red', s: i, p: o.p.id, k: straight ? 'straight' : 'second' }); this.fixGK(i); this.recalc(); }
    else this.add({ t: 'yel', s: i, p: o.p.id });
  }
  step() {
    if (this.done) return []; const n0 = this.ev.length, r = this.r; this.min++; const m = this.min;
    if (m === 46) this.add({ t: 'ht' });
    const late = m > 75 ? 1.16 : m <= 15 ? .82 : 1, norm = 1 / (this.end * .996);
    for (let i = 0; i < 2; i++) {
      const s = this.s[i]; let w = 1;
      if (r() < this.rate(i) * norm * late * w) this.shot(i, false);
      if (r() < this.lam[i] * .075 / .78 * norm * late) this.shot(i, true);
      if (r() < (1.75 + .3 * (s.tac.press - 1) + (this.s[1 - i].tac.tempo - 1) * .1) * norm * (m > 25 ? 1.2 : .55)) this.book(i);
      if (r() < .125 * norm * (1 + .12 * (s.tac.press - 1))) this.injury(i);
      if (r() < 10.5 * norm) s.fouls++;
      const drain = .3 * (1 + .16 * (s.tac.press - 1) + .06 * (s.tac.tempo - 1) + .03 * s.tac.ment);
      for (const o of s.on) o.e -= o.slot === 'GK' ? .06 : drain * (1.75 - o.p.sta / 100);
      if (s.autoSubs !== false && m >= 56 && m <= 88 && r() < .125) this.autoSub(i);
      if (s.ai && (m === 62 || m === 76)) { const d = this.score[i] - this.score[1 - i], t = s.base0 ?? (s.base0 = s.tac.ment); const w2 = Math.max(-2, Math.min(2, d < 0 ? t + 1 : d > 0 && m > 70 ? t - 1 : t)); if (w2 !== s.tac.ment) { s.tac.ment = w2; this.recalc(); this.add({ t: 'aitac', s: i, k: w2 > (d < 0 ? t : t - 1) && d < 0 ? 'push' : 'hold' }); } }
    }
    const p = Math.max(12, Math.min(88, this.p0 + r.norm() * 14)); this.s[0].poss += p; this.s[1].poss += 100 - p;
    if (m % 12 === 0) this.recalc();
    if (m >= this.end) { this.done = true; this.finish(); }
    return this.ev.slice(n0);
  }
  run() { while (!this.done) this.step(); return this; }
  finish() {
    const r = this.r; this.ratings = {};
    let mom = null, mv = -1;
    this.s.forEach((s, i) => {
      const gf = this.score[i], ga = this.score[1 - i], res = Math.sign(gf - ga);
      for (const [id, l] of s.log) {
        const mins = Math.min(90, l.to ?? 90) - Math.min(90, l.from); l.min = Math.max(1, mins); const gr = GROUP[l.slot], w = Math.min(1, l.min / 60);
        let v = 6.45 + (l.p.ovr - 78) * .018 + r.norm() * .32 + res * .28 * w;
        v += l.g * .95 + l.a * .55 + l.kp * .08 - l.og * .9 - l.y * .2 - (l.r ? 1.3 : 0);
        if (gr === 'GK') v += l.sv * .17 - ga * .28 + (ga ? 0 : .55) * w; else if (gr === 'DEF') v += (ga ? -.2 * (ga - 1) : .5) * w; else if (gr === 'MID') v += (ga ? -.07 * (ga - 1) : .18) * w;
        l.rt = Math.round(Math.max(3, Math.min(10, v)) * 10) / 10; l.cs = !ga && l.min >= 60 && (gr === 'GK' || gr === 'DEF');
        if (l.rt > mv) { mv = l.rt; mom = id; }
      }
      s.possPct = Math.round(s.poss / this.end); s.xg = +s.xg.toFixed(2);
    });
    this.s[1].possPct = 100 - this.s[0].possPct; this.mom = mom;
  }
  /** Compact record kept in the save file. */
  record() {
    const s = this.s; const pick = (k) => [s[0][k], s[1][k]];
    return { sc: this.score.slice(), st: { poss: pick('possPct'), sh: pick('shots'), sot: pick('sot'), xg: pick('xg'), co: pick('corners'), fo: pick('fouls'), yc: pick('yc'), rc: [s[0].sent || 0, s[1].sent || 0] }, mom: this.mom,
      ev: this.ev.filter((e) => ['goal', 'yel', 'red', 'inj', 'sub'].includes(e.t)).map((e) => [e.t, Math.min(e.m, 90) === 90 && e.m > 90 ? 90 + (e.m - 90) / 100 : e.m, e.s, e.p, e.a ?? e.o ?? null, e.k || null]),
      lu: s.map((t) => [...t.log].map(([id, l]) => [id, l.slot, l.min, l.rt, l.from ? 1 : 0])) };
  }
}
