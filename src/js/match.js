// Minute-by-minute match. Shots arrive as a Poisson process whose rate and quality come from the
// expected-goals model, and each shot is scored with probability equal to its xG. That makes goals
// Poisson distributed, and guarantees the score, scorers, shots and xG all agree.
// The manager's own matches (this.mg) add the control layer: plans, instructions and touchline decisions
// from control.js and moments.js decide how often each side creates chances, and finishing luck evens out faster.
import { rng } from './rng.js';
import { strength, xgoals, FORMATIONS, fit, GROUP, autoPick } from './team.js';
import { view, outlook, influence, familiarity, GROUPS } from './control.js';
import { LIVE } from './aces.js';
import { MOMENTS, SLOTS, worth, penalty, calm } from './moments.js';
import { INCIDENTS, STAGES, AMBIENT, YD, hurt, ten, longShot, longOdds } from './incidents.js';
import { has } from './traits.js';
import { routine, rate, shotAt, setup, chanceAt, strike, spotName } from './setplay.js';
const SHOOT = { GK: 0, CB: 0.35, RB: 0.4, LB: 0.4, DM: 0.5, CM: 0.85, AM: 1.5, RW: 1.75, LW: 1.75, ST: 2.45 };
const MAKE = { GK: 0.05, CB: 0.25, RB: 0.95, LB: 0.95, DM: 0.7, CM: 1.25, AM: 1.9, RW: 1.8, LW: 1.8, ST: 0.95 };
const FOUL = { GK: 0.15, CB: 1.2, RB: 1.15, LB: 1.15, DM: 1.5, CM: 1.1, AM: 0.7, RW: 0.7, LW: 0.7, ST: 0.75 };
export class Match {
  /** side: {id, name, xi:[player], bench:[player], formation, tac, cap, pen, adj, form, autoSubs} */
  constructor(home, away, r, r2, mg, { ko = false, agg = null } = {}) {
    this.mg = mg || null;
    this.ko = ko; // a cup tie: somebody has to win
    this.agg = agg; // goals from the first leg, home club first
    this.r = r;
    this.r2 = r2 || rng(7);
    this.sh = [];
    this.mo = [];
    this.ask = null;
    this.pend = null;
    this.min = 0;
    this.done = false;
    this.ev = [];
    this.score = [0, 0];
    this.stop = [1 + r.int(4), 3 + r.int(6)];
    this.end = 90 + this.stop[1];
    this.s = [home, away].map((t) => ({
      ...t,
      tac: { ...t.tac },
      bench: t.bench.slice(),
      subs: 0,
      windows: 0,
      red: 0,
      shots: 0,
      sot: 0,
      xg: 0,
      poss: 0,
      yc: 0,
      corners: 0,
      fouls: 0,
      on: t.xi.map((p, i) => ({
        p,
        slot: FORMATIONS[t.formation][i].p,
        i,
        e: Math.min(100, (p.fit ?? 100) + (t.lift || 0)),
        from: 0,
      })),
      log: new Map(
        t.xi.map((p) => [p.id, { p, from: 0, to: null, g: 0, a: 0, y: 0, r: 0, og: 0, sv: 0, kp: 0, slot: null }]),
      ),
    }));
    this.s.forEach((s) =>
      s.on.forEach((o) => {
        s.log.get(o.p.id).slot = o.slot;
      }),
    );
    if (mg) {
      this.mods = [];
      this.infl = { plan: 0, people: 0, words: 0, prep: 0, calls: 0 };
      this.calls = [];
      this.react = 0;
      // mg.life: incidents, long shots and traits. Matches begun before they existed are replayed without them.
      this.slots = (mg.life ? STAGES : SLOTS).map(([a, b, k]) => [a + mg.r.int(b - a + 1), k]);
      this.used = [];
      this.last = '';
      this.routines = [];
    }
    // a crowd favourite in the starting team lifts the home side
    if (mg?.life && this.s[0].on.some((o) => o.p && has(o.p, 'fans'))) this.s[0].adj = (this.s[0].adj || 0) + 0.3;
    this.recalc();
    this.str0 = this.str;
    this.seg = [this.mark()];
    if (mg) {
      const v = this.views();
      this.v0 = v.map((x) => ({ ...x, on: x.on.map((o) => ({ ...o })) }));
    }
  }
  /** Start of a spell with unchanged tactics, so the review can compare spells. */
  mark() {
    return {
      m: this.min,
      tac: this.s.map((s) => ({ ...s.tac, formation: s.formation })),
      xg: this.s.map((s) => s.xg),
      sc: this.score.slice(),
    };
  }
  cut() {
    const l = this.seg[this.seg.length - 1];
    const n = this.mark();
    if (l.m === this.min) this.seg[this.seg.length - 1] = n;
    else this.seg.push(n);
  }
  /** Both teams as the control layer sees them. */
  views() {
    const m = this.mg;
    return this.s.map((s, i) =>
      view({
        on: s.on,
        formation: s.formation,
        tac: s.tac,
        adj: s.adj || 0,
        name: s.name,
        talk: s.talk || 0,
        boost: s.boost || 0,
        boostK: s.boostK,
        guard: s.guard,
        mods: this.mods.filter((x) => x.i === i),
        ...(i === m.i
          ? {
              roles: s.roles || {},
              fam: Math.min(100, familiarity(m, s.formation, s.tac) + (m.now || 0)),
              mot: m.mot,
              spirit: m.spirit,
            }
          : { roles: {} }),
      }),
    );
  }
  recalc() {
    if (this.mg) return this.recalcM();
    const [h, a] = this.s;
    this.str = this.s.map((s) => strength(s.on, (s.adj || 0) + (s.boost || 0) + (s.talk || 0)));
    const ten = (s) => Math.pow(0.8, s.red);
    const l = xgoals(this.str[0], this.str[1], h.tac, a.tac, [h.form || 0, a.form || 0]);
    this.lam = [(l[0] * ten(h)) / Math.pow(0.84, a.red), (l[1] * ten(a)) / Math.pow(0.84, h.red)];
    const d =
      (this.str[0].M - this.str[1].M) * 1.15 +
      (h.tac.press - a.tac.press) * 2 -
      (h.tac.tempo - a.tac.tempo) * 2 +
      1.5 -
      (h.red - a.red) * 9;
    this.p0 = Math.max(24, Math.min(76, 50 + d));
  }
  recalcM() {
    const [h, a] = this.s;
    const V = (this.v = this.views());
    const ten = (s) => Math.pow(0.8, s.red);
    const i = this.mg.i;
    this.str = V.map((v) => v.str);
    this.out = outlook(V[0], V[1], true, h.form || 0, a.form || 0);
    const cut = 0.87;
    // your designed set pieces are played as chances of their own, so the general rate gives way to them
    const own = (k) => cut * (this.mg.life && k === i ? (this.mg.pro ? 0.856 : 0.905) : 1);
    this.lam = [
      (this.out.x * own(0) * ten(h)) / Math.pow(0.84, a.red),
      (this.out.y * own(1) * ten(a)) / Math.pow(0.84, h.red),
    ];
    this.now = influence(V[i], V[1 - i], i === 0, this.s[i].form || 0, this.s[1 - i].form || 0);
    const t = (s) => (s.tac.press - 1) * 2.2 - (s.tac.tempo - 1) * 2.4 + (s.tac.line - 1) * 1.6 - (s.tac.build - 1) * 4;
    const d =
      (V[0].str.M - V[1].str.M) * 0.8 + (V[0].S.mid - V[1].S.mid) * 1.8 + t(h) - t(a) + 1.5 - (h.red - a.red) * 9;
    this.p0 = Math.max(22, Math.min(78, 50 + d));
  }
  /** Total influence so far, in goals. */
  influence() {
    return Object.values(this.infl).reduce((a, b) => a + b, 0);
  }
  /** Give one player an instruction (or take it away). */
  setRole(i, id, role) {
    const s = this.s[i];
    s.roles ||= {};
    if (role) s.roles[id] = role;
    else delete s.roles[id];
    const o = s.on.find((x) => x.p.id === id);
    this.recalc();
    if (o) this.add({ t: 'role', s: i, p: id, k: role || '' });
  }
  /** A decision for the manager. Returns true if one was found. */
  decide(kinds) {
    const m = this.mg;
    const i = m.i;
    for (const k of kinds) {
      if (k === this.last) continue;
      if (m.life && this.used.includes(k)) continue;
      const d = (MOMENTS[k] || INCIDENTS[k])(this, i, m.r);
      if (!d) continue;
      this.last = k;
      this.used.push(k);
      d.kind = k;
      if (d.ai) {
        Object.assign(this.s[1 - i].tac, d.ai);
        this.recalc();
        this.cut();
      }
      this.pend = { mom: d };
      this.add({ t: 'mom', s: d.side, k, ti: d.title, w: d.say });
      return true;
    }
    return false;
  }
  /** Kinds not met in recent matches come first. The state of the match late on beats everything. */
  fresh(l) {
    const seen = this.mg.seen || [];
    const w = (k) => (k === 'ahead' || k === 'behind' ? -99 : k === 'gkup' ? -99 : seen.filter((x) => x === k).length);
    return l.slice().sort((a, b) => w(a) - w(b));
  }
  /** A pause to take stock: the most useful question about how the match is going. */
  brief(late) {
    if (this.pend || this.done || !this.mg) return false;
    return this.decide(
      late
        ? ['behind', 'ahead', 'pressure', 'tired', 'target', 'react']
        : ['pressure', 'react', 'target', 'tired', 'behind'],
    );
  }
  /** Play an ace: one per match. */
  ace(k) {
    const m = this.mg;
    if (!m || this.pend || this.done || this.aced || !LIVE[k]) return false;
    this.add({ t: 'ace', s: m.i, k, o: LIVE[k].name });
    if (LIVE[k].use(this, m.i) === false) {
      this.ev.pop();
      return false;
    }
    this.aced = k;
    this.recalc();
    return true;
  }
  /** Answer the waiting decision with option k, or 'auto' for the assistant. */
  choose(k, spot) {
    const q = this.pend?.mom;
    if (!q) return false;
    const m = this.mg;
    const i = m.i;
    const n0 = this.ev.length;
    const au = k === 'auto';
    if (au && ['hurt', 'ten'].includes(q.kind)) k = q.best;
    else if (au) k = m.r() < 0.15 ? q.best : m.r.int(q.opts.length);
    const o = q.opts[k];
    if (!o) return false;
    this.pend = null;
    const e = o.eff;
    const aim = spot && o.aim ? this.aimAt(o.aim, spot) : null;
    if (aim) e.shot.x = aim.x;
    const W = q.opts.map((z) => (z.eff.pen ? (z.eff.pen.s === i ? 1 : -1) * z.eff.pen.x : worth(z, i)));
    const avg = W.reduce((a, b) => a + b, 0) / W.length;
    const mx = Math.max(...W);
    const mn = Math.min(...W);
    const g = mx - W[k] < 0.012 ? 2 : W[k] - mn > (mx - mn) * 0.45 ? 1 : 0;
    const call = {
      m: this.min,
      k: q.kind,
      t: q.title,
      o: o.t,
      g,
      b: q.opts[W.indexOf(mx)].t,
      v: +(W[k] - avg).toFixed(3),
      x: q.opts.map((z) => (z.eff.pen ? z.eff.pen.x : z.eff.shot ? z.eff.shot.x : null)),
    };
    if (au) call.au = 1;
    if (aim) call.aim = [spot[0], spot[1]];
    if (o.rt) this.routines.push(o.rt);
    this.calls.push(call);
    if (!e.mod) this.infl.calls += W[k] - avg;
    this.add({ t: 'call', s: i, k: q.kind, o: o.t, g, ti: q.title, au });
    if (e.tac) {
      Object.assign(this.s[i].tac, e.tac);
      this.recalc();
      this.cut();
    }
    if (e.mod) {
      this.mods.push({ i, ...e.mod, end: this.min + e.mod.min });
      this.recalc();
    }
    if (e.sub) this.sub(i, e.sub[0], e.sub[1]);
    e.run?.(this, i);
    if (e.role) this.setRole(i, e.role[0], e.role[1]);
    if (e.push && m.r() < 0.22) {
      const z = this.s[i].on.find((x) => x.p.id === e.push);
      if (z) {
        const hurt = 1 + m.r.int(3);
        this.s[i].log.get(z.p.id).inj = hurt;
        this.add({ t: 'inj', s: i, p: z.p.id, n: hurt });
        const b = this.s[i].bench
          .filter((p) => p.pos[0] !== 'GK')
          .sort((a, c) => c.ovr * fit(c, z.slot) - a.ovr * fit(a, z.slot))[0];
        if (b && this.s[i].subs < 5) this.sub(i, z.p.id, b.id, 'inj');
        else {
          this.off(i, z);
          this.s[i].red++;
          this.recalc();
        }
      }
    }
    if (e.card) this.card(i, e.card);
    if (e.pen) this.spot(e.pen);
    if (e.shot && aim) {
      const h = this.hitIt(e.shot, aim);
      call.off = h.off;
      call.where = spotName(h.x, h.z);
    } else if (e.shot) {
      const a = this.aimed(e.shot);
      if (e.then && a !== 'goal') this.aimed(e.then.shot);
    }
    if (this.late) this.whistle();
    call.r =
      this.ev
        .slice(n0 + 1)
        .filter((z) => z.l)
        .map((z) => z.l.o)
        .at(-1) || null;
    return this.ev[n0];
  }
  /** Finishing evens out: a side that keeps missing good chances is more likely to take the next one. */
  chance(i, x) {
    const s = this.s[i];
    return Math.min(0.96, x * Math.max(0.55, Math.min(1.5, 1 + 0.3 * (s.xg - (s.gl || 0)))));
  }
  /** A direct free kick with a chosen spot: the real chance, given the taker, the wall and the goalkeeper. */
  aimAt(a, [gx, gz]) {
    const s = this.s[this.mg.i];
    const tk = s.on.find((z) => z.p.id === a.p).p;
    const g = this.s[1 - this.mg.i].on.find((z) => z.slot === 'GK');
    const q = setup(a.x, a.open);
    return { gx, gz, tk, q, gk: g ? g.p.gk : 40, x: +chanceAt(gx, gz, tk, q, g ? g.p.gk : 40).toFixed(3) };
  }
  hitIt(q, a) {
    const s = this.s[q.s];
    const o = s.on.find((z) => z.p.id === q.p);
    const h = strike(a.gx, a.gz, a.tk, a.q, a.gk, this.mg.r);
    this.at = { ...q.at, hit: h, aim: [a.gx, a.gz] };
    this.settle(q.s, o, null, q.x, false, h.o === 'goal', h.o === 'goal' || h.o === 'save');
    this.at = null;
    return h;
  }
  /** Your own corner or wide free kick, played the way you drew it. */
  setPiece(i) {
    const r = this.mg.r;
    const s = this.s[i];
    const kind = r() < 0.66 ? 'cor' : 'fk';
    const ps = s.on.map((o) => o.p);
    const rt = routine(this.mg.sp, kind, ps);
    const v = rate(rt, ps, this.seenRt(kind + rt.to));
    if (!v.who) return;
    this.routines.push(kind + rt.to);
    const at = shotAt(rt, kind, r() < 0.5);
    this.aimed({ s: i, p: v.who.id, a: rt.tk.id, x: v.x, at });
    if (v.risk && r() < v.risk * 1.6) {
      // too few stayed at home
      const j = 1 - i;
      const o = this.s[j].on.filter((z) => z.slot !== 'GK').sort((a, b) => b.p.att - a.p.att)[0];
      if (o) {
        this.aimed({ s: j, p: o.p.id, a: null, x: 0.2, at: { x: 48, y: 14, b: 'r', ax: null, ay: null, k: 'break' } });
      }
    }
  }
  seenRt(k) {
    return (this.mg.rt || []).filter((x) => x === k).length + this.routines.filter((x) => x === k).length;
  }
  /** The ninety minutes are up. A level cup tie goes to extra time, and then to penalties. */
  whistle() {
    const [x, y] = this.agg || [0, 0];
    if (this.ko && this.score[0] + x === this.score[1] + y) {
      if (!this.et) {
        this.et = this.mo.length;
        // extra time has its own numbers, so 91 is never confused with stoppage time: 191 is shown as 91
        this.min = 190;
        this.end = 220;
        this.late = false;
        for (const s of this.s) {
          s.boost = 0;
          s.boostK = '';
          s.cardMul = 1;
          s.shoutOk = 0;
        }
        if (this.mg) {
          this.slots.push([203 + this.mg.r.int(9), ['tired', 'corner', 'freekick', 'long', 'breakaway']]);
          this.used = this.used.filter((k) => !['tired', 'corner', 'freekick', 'long', 'breakaway'].includes(k));
          this.last = '';
        }
        this.recalc();
        this.add({ t: 'et' });
        return;
      }
      if (!this.so) return this.shootout();
      if (!this.pk) return;
    }
    this.done = true;
    this.finish();
  }
  /** Penalties. You name your five, choose where each one goes, and choose which way your goalkeeper dives. */
  shootout() {
    const r = this.mg ? this.mg.r : this.r;
    this.so = { k: [[], []], f: r.int(2), order: this.s.map((s) => this.nerve(s).map((o) => o.p.id)) };
    this.late = false;
    this.add({ t: 'so' });
    if (this.ask !== null && this.mg) this.pend = { so: 'order', i: this.mg.i };
    else this.nextKick();
  }
  nerve(s) {
    const v = (o) => (o.slot === 'GK' ? 0 : calm(o.p) + (o.e - 60) * 0.08);
    return s.on.slice().sort((a, b) => v(b) - v(a));
  }
  /** Chance that a taker hits the target, before the goalkeeper is asked. */
  sure(o) {
    return Math.max(0.78, Math.min(0.97, 0.915 + (calm(o.p) - 78) * 0.0035 - (o.e < 50 ? 0.03 : 0)));
  }
  nextKick() {
    const S = this.so;
    for (;;) {
      const [a, b] = S.k.map((l) => l.reduce((t, x) => t + x, 0));
      const [m, n] = S.k.map((l) => l.length);
      const out = m > 5 || n > 5 ? m === n && a !== b : a > b + 5 - n || b > a + 5 - m;
      if (out || m + n > 60) {
        this.pk = a === b ? [a + 1, b] : [a, b];
        this.pend = null;
        return this.whistle();
      }
      const i = m === n ? S.f : 1 - S.f;
      const l = S.order[i];
      const o = this.s[i].on.find((z) => z.p.id === l[S.k[i].length % l.length]);
      this.pend = { so: 'kick', i, p: o.p.id };
      if (this.ask !== null && this.mg) return;
      this.kick('auto');
    }
  }
  /** One answer in a shootout: your order of takers, or a direction. */
  penaltyKick(v) {
    const q = this.pend;
    if (!q?.so) return false;
    if (q.so === 'order') {
      if (Array.isArray(v)) {
        const l = this.so.order[q.i];
        const five = v.filter((id) => l.includes(id));
        this.so.order[q.i] = [...five, ...l.filter((id) => !five.includes(id))];
      }
      this.pend = null;
      this.nextKick();
      return true;
    }
    const e = this.kick(v);
    this.nextKick();
    return e;
  }
  kick(dir) {
    const q = this.pend;
    const r = this.mg ? this.mg.r : this.r;
    const i = q.i;
    const o = this.s[i].on.find((z) => z.p.id === q.p);
    const g = this.s[1 - i].on.find((z) => z.slot === 'GK');
    const mine = this.mg && i === this.mg.i;
    const fav = 'LCR'[o.p.id % 7 < 3 ? 0 : o.p.id % 7 < 6 ? 2 : 1];
    const any = (l, c) => ((u) => (u < l ? 'L' : u < l + c ? 'C' : 'R'))(r());
    const his = () => (r() < 0.5 ? fav : any(0.42, 0.16));
    const auto = dir === 'auto';
    const kick = mine && !auto ? dir : his();
    const dive = mine || auto ? any(0.42, 0.14) : dir;
    const on = r() < this.sure(o) + (kick === 'C' ? 0.04 : 0);
    const held = kick === dive && r() < (kick === 'C' ? 0.82 : 0.56) + ((g?.p.gk ?? 40) - 80) * 0.008;
    const ok = on && !held;
    this.pend = null;
    this.so.k[i].push(ok ? 1 : 0);
    const l = this.locate(i, o, null, 0.76, true, ok ? 'goal' : on ? 'save' : 'miss');
    this.sh.pop();
    const c = { L: -1, C: 0, R: 1 }[kick];
    if (on) {
      l.gx = +(c * (0.52 + r() * 0.3) + (c ? 0 : (r() - 0.5) * 0.2)).toFixed(2);
      l.gz = +(0.1 + r() * 0.6).toFixed(2);
    } else if (l.o !== 'over' && c) l.gx = Math.abs(l.gx) * c;
    l.dive = dive;
    return this.add({
      t: 'sk',
      s: i,
      p: o.p.id,
      g: g?.p.id,
      k: 'pen',
      x: 0.76,
      ok,
      l,
      so: this.so.k.map((z) => z.reduce((t, x) => t + x, 0)),
    });
  }
  /** A shot set up by a decision, at a known place. */
  aimed(q) {
    const s = this.s[q.s];
    const o = s.on.find((z) => z.p.id === q.p) || s.on.at(-1);
    const mk = q.a ? s.on.find((z) => z.p.id === q.a) || null : null;
    const r = this.mg.r;
    const goal = r() < this.chance(q.s, q.x);
    const on = goal || r() < 0.45;
    this.at = q.at;
    this.settle(q.s, o, mk, q.x, false, goal, on);
    this.at = null;
    return goal ? 'goal' : 'no';
  }
  spot(q) {
    // a penalty: x is the real chance of scoring
    const r = this.mg.r;
    const i = q.s;
    const o = this.s[i].on.find((z) => z.p.id === q.p) || this.s[i].on.at(-1);
    const goal = r() < q.x;
    const D = 'LCR';
    const fav = q.fav ?? r.int(3);
    const kick =
      q.dive != null
        ? goal
          ? q.dive === fav
            ? r() < 0.5
              ? (fav + 1) % 3
              : fav
            : fav
          : r() < 0.75
            ? q.dive
            : fav
        : r.int(3);
    const on = goal || r() < 0.75;
    const dive = q.dive ?? (goal ? (kick + 1 + r.int(2)) % 3 : on ? kick : r.int(3));
    this.settle(i, o, null, 0.78, true, goal, on);
    const l = this.ev[this.ev.length - 1].l;
    const c = [-1, 0, 1][on && !goal ? dive : kick];
    if (l) {
      if (on) {
        l.gx = +(c * (0.5 + r() * 0.32) + (c ? 0 : (r() - 0.5) * 0.24)).toFixed(2);
        l.gz = +(0.08 + r() * 0.55).toFixed(2);
      }
      l.dive = D[dive];
    }
  }
  /** A deliberate foul. */
  card(i, id) {
    const s = this.s[i];
    const o = s.on.find((z) => z.p.id === id);
    if (!o) return;
    const l = s.log.get(id);
    l.y++;
    s.yc++;
    s.fouls++;
    if (l.y > 1) {
      l.r = 1;
      s.red++;
      s.sent = (s.sent || 0) + 1;
      this.off(i, o);
      this.add({ t: 'red', s: i, p: id, k: 'second' });
      this.fixGK(i);
      this.recalc();
    } else this.add({ t: 'yel', s: i, p: id });
  }
  /** Manager's team talk, before kick-off or at half-time. Returns how it went down (about -1 to 1). */
  talk(i, kind) {
    const d = this.score[i] - this.score[1 - i];
    const o = this.str[1 - i];
    const m = this.str[i];
    const fav = m.A + m.M + m.D - o.A - o.M - o.D > 4;
    const dog = m.A + m.M + m.D - o.A - o.M - o.D < -4;
    const pre = !this.min;
    const v = pre
      ? {
          fire: fav ? 0.2 : 0.6,
          calm: fav ? 0.55 : 0.2,
          praise: dog ? 0.6 : 0.2,
          demand: fav ? 0.5 : dog ? -0.45 : 0.15,
        }
      : d > 0
        ? { fire: 0.05, calm: 0.5, praise: 0.55, demand: d === 1 && fav ? 0.5 : -0.25 }
        : d === 0
          ? { fire: 0.55, calm: 0.25, praise: dog ? 0.5 : 0, demand: fav ? 0.65 : -0.2 }
          : { fire: 0.6, calm: 0.3, praise: dog && d === -1 ? 0.4 : -0.35, demand: fav ? 0.75 : -0.35 };
    const s = this.s[i];
    s.talk = +(v[kind] + (this.r2() - 0.5) * 0.4).toFixed(2);
    s.talked = this.min ? 2 : 1;
    this.recalc();
    this.add({ t: 'talk', s: i, k: kind, v: s.talk });
    return s.talk;
  }
  /** Touchline shout: lasts about 12 minutes, then needs a rest. */
  shout(i, kind) {
    const s = this.s[i];
    if (this.min < (s.shoutOk || 0)) return false;
    const d = this.score[i] - this.score[1 - i];
    const x = this.r2();
    s.cardMul = 1;
    const v =
      kind === 'encourage'
        ? d <= 0
          ? 0.9
          : 0.4
        : kind === 'demand'
          ? x < 0.3
            ? -0.7
            : 1.3
          : kind === 'stuckin'
            ? 1
            : kind === 'long'
              ? 0
              : 0.35;
    if (kind === 'stuckin') s.cardMul = 1.8;
    if (kind === 'calm') s.cardMul = 0.35;
    s.boost = v;
    s.boostK = kind;
    s.shoutEnd = this.min + 12;
    s.shoutOk = this.min + 15;
    this.recalc();
    this.add({ t: 'shout', s: i, k: kind, v });
    return true;
  }
  /** Where a shot was hit from and where it went. Consistent with its xG; drawn from its own random stream. */
  locate(i, o, mk, x, pen, out) {
    const at = this.at;
    const r = this.r2;
    const wide = (z) => (z === 'RW' || z === 'RB' ? 1 : z === 'LW' || z === 'LB' ? -1 : 0);
    const side = wide(o.slot);
    let X = 50;
    let y = 11;
    let b = r() < (o.p.id % 4 === 0 ? 0.78 : 0.2) ? 'l' : 'r';
    let ax = null;
    let ay = null;
    if (at) {
      X = at.x + (r() - 0.5) * 3;
      y = at.y * (0.94 + r() * 0.12);
      b = at.b === 'h' ? 'h' : b;
      ax = at.ax;
      ay = at.ay;
    } else if (!pen) {
      const head =
        r() < (mk && wide(mk.slot) ? (['ST', 'CB'].includes(o.slot) ? 0.42 : 0.16) : o.slot === 'CB' ? 0.5 : 0.06);
      let d = Math.max(3.5, -Math.log(Math.min(x, 0.8) / 0.92) / 0.122) * (0.9 + r() * 0.2);
      if (head) {
        d = Math.max(3, Math.min(13, d * 0.52));
        b = 'h';
      }
      const an = Math.max(-1.1, Math.min(1.1, r.norm() * 0.42 + side * 0.3));
      d = Math.min(d, 38);
      X = 50 + (Math.max(-30, Math.min(30, d * Math.sin(an))) / 68) * 100;
      y = Math.max(2, d * Math.cos(an));
      if (mk) {
        const w = wide(mk.slot);
        ax = Math.max(3, Math.min(97, w ? 50 + w * (28 + r() * 17) : X + r.norm() * 16));
        ay = Math.max(2, w && head ? 3 + r() * 12 : y + (r() * 18 - 3));
      }
    }
    let gx = (r() * 2 - 1) * 0.92;
    let gz = r() < 0.62 ? 0.04 + r() * 0.4 : 0.4 + r() * 0.52;
    let how = out;
    if (at?.hit) {
      const h = at.hit;
      gx = h.x;
      gz = h.z;
      how = h.o;
    } else if (out === 'save') {
      gx *= 0.75;
      gz *= 0.85;
    } else if (out === 'miss') {
      const q = r();
      how = pen ? (q < 0.5 ? 'wide' : 'over') : q < 0.37 ? 'block' : q < 0.68 ? 'wide' : q < 0.94 ? 'over' : 'post';
      if (how === 'wide') gx = (gx < 0 ? -1 : 1) * (1.12 + r() * 0.7);
      else if (how === 'over') gz = 1.12 + r() * 0.8;
      else if (how === 'post') {
        gx = gx < 0 ? -1 : 1;
      }
    }
    const f = (v) => (v == null ? null : +v.toFixed(1));
    const l = {
      m: this.min,
      s: i,
      p: o.p.id,
      a: mk ? mk.p.id : null,
      x: f(X),
      y: f(y),
      ax: f(ax),
      ay: f(ay),
      g: +x.toFixed(2),
      o: how,
      b,
      gx: +gx.toFixed(2),
      gz: +gz.toFixed(2),
    };
    if (pen) l.k = 'pen';
    else if (at) l.k = at.k;
    if (at?.rt) l.rt = at.rt;
    if (at?.aim) l.aim = at.aim;
    this.sh.push(l);
    return l;
  }
  /** Settle a penalty that was waiting for the manager. dir: 'L' | 'C' | 'R', or 'auto'. */
  penalty(dir) {
    const q = this.pend;
    if (!q) return false;
    if (q.mom) return this.choose('auto');
    if (q.so) return this.penaltyKick(dir);
    this.pend = null;
    const r = this.r2;
    const i = q.i;
    const mine = i === this.ask;
    const o = this.s[i].on.find((z) => z.p.id === q.p) || this.s[i].on.slice().sort((a, b) => b.p.att - a.p.att)[0];
    const pick = (l, c) => {
      const v = r();
      return v < l ? 'L' : v < l + c ? 'C' : 'R';
    };
    if (dir === 'auto') dir = pick(0.4, 0.2);
    const kick = mine ? dir : pick(0.4, 0.2);
    const dive = mine ? pick(0.35, 0.3) : dir;
    const hit = r() < (kick === 'C' ? 0.98 : 0.935);
    const saved = kick === dive && r() < (kick === 'C' ? 0.75 : 0.5);
    const goal = hit && !saved;
    this.settle(i, o, null, 0.78, true, goal, hit);
    const e = this.ev[this.ev.length - 1];
    e.kick = kick;
    e.dive = dive;
    if (e.l) {
      const c = { L: -1, C: 0, R: 1 }[kick];
      if (hit) {
        e.l.gx = +(c * (0.55 + r() * 0.3) + (c ? 0 : (r() - 0.5) * 0.3)).toFixed(2);
        e.l.gz = +(0.1 + r() * 0.6).toFixed(2);
      }
      e.l.dive = dive;
    }
    if (this.late) this.whistle();
    return e;
  }
  add(e) {
    e.m = this.min;
    e.sc = this.score.slice();
    this.ev.push(e);
    return e;
  }
  setTactics(i, t) {
    Object.assign(this.s[i].tac, t);
    this.recalc();
    this.add({ t: 'tac', s: i });
    this.cut();
  }
  setFormation(i, f) {
    const s = this.s[i];
    const ps = s.on.map((o) => o.p);
    const xi = autoPick(ps, f);
    const from = new Map(s.on.map((o) => [o.p, o]));
    s.formation = f;
    s.on = xi.map((p, k) => p && Object.assign(from.get(p), { slot: FORMATIONS[f][k].p, i: k })).filter(Boolean);
    this.recalc();
    this.add({ t: 'tac', s: i });
    this.cut();
  }
  canSub(i) {
    return this.s[i].subs < 5 && this.s[i].bench.length > 0;
  }
  sub(i, outId, inId, why) {
    const s = this.s[i];
    const o = s.on.find((x) => x.p.id === outId);
    const k = s.bench.findIndex((p) => p.id === inId);
    if (!o || k < 0 || s.subs >= 5) return false;
    const p = s.bench.splice(k, 1)[0];
    s.subs++;
    s.log.get(outId).to = this.min;
    s.log.set(p.id, { p, from: this.min, to: null, g: 0, a: 0, y: 0, r: 0, og: 0, sv: 0, kp: 0, slot: o.slot });
    this.add({ t: 'sub', s: i, p: inId, o: outId, why });
    o.p = p;
    o.e = p.fit ?? 100;
    o.from = this.min;
    if (this.mg?.life && has(p, 'sub') && this.min > 45) {
      this.mods.push({ i, f: 0.12, a: 0, end: this.min + 20, t: `${p.n} comes on with a point to prove` });
    }
    this.recalc();
    return true;
  }
  off(i, o) {
    const s = this.s[i];
    s.on.splice(s.on.indexOf(o), 1);
    s.log.get(o.p.id).to = this.min;
  }
  autoSub(i) {
    const s = this.s[i];
    if (!this.canSub(i)) return;
    const diff = this.score[i] - this.score[1 - i];
    let best = null;
    let bv = 0;
    for (const o of s.on) {
      if (o.slot === 'GK' || o.from > 0) continue;
      for (const p of s.bench) {
        if (p.pos[0] === 'GK') continue;
        const tired = (100 - o.e) * 0.42 + (s.log.get(o.p.id).y ? 3 : 0);
        const g = GROUP[p.pos[0]];
        const v =
          p.ovr * fit(p, o.slot) -
          o.p.ovr * fit(o.p, o.slot) +
          tired +
          (diff < 0 && g === 'ATT' ? 2 : 0) +
          (diff > 0 && g === 'DEF' ? 1 : 0);
        if (v > bv) {
          bv = v;
          best = [o, p];
        }
      }
    }
    if (best) this.sub(i, best[0].p.id, best[1].id);
  }
  /** Stop the match for something that has just happened to the manager's team. */
  halt(q) {
    this.pend = { mom: q };
    this.add({ t: 'mom', s: q.side, k: q.kind, ti: q.title, w: q.say, p: q.p });
  }
  /** The manager is watching, so what happens next is up to them. */
  asks(i) {
    return this.mg?.life && i === this.mg.i && this.ask !== null && !this.pend;
  }
  /** A try from 28 to 40 yards. */
  long(i) {
    const r = this.mg.r;
    const s = this.s[i];
    const roles = i === this.mg.i ? s.roles || {} : {};
    const o = r.pick(
      s.on.filter((z) => z.slot !== 'GK'),
      (z) =>
        SHOOT[z.slot === 'ST' ? 'AM' : z.slot] *
        Math.pow(longShot(z.p) / 70, 5) *
        (has(z.p, 'long') ? 3 : 1) *
        (roles[z.p.id] === 'shoot' ? 4 : 1),
    );
    if (!o) return;
    const yd = 28 + r() * r() * 12;
    const x = longOdds(o.p, yd);
    const goal = r() < x;
    this.at = { x: 32 + r() * 36, y: yd * YD, b: 'r', ax: null, ay: null, k: 'long' };
    this.settle(i, o, null, x, false, goal, goal || r() < 0.4);
    this.at = null;
  }
  injury(i) {
    const s = this.s[i];
    const r = this.r;
    const o = r.pick(s.on, (x) => (x.p.inj + 10) * (1.6 - x.e / 125));
    if (!o) return;
    const q = r();
    let n = q < 0.52 ? 1 + r.int(2) : q < 0.82 ? 3 + r.int(3) : q < 0.95 ? 6 + r.int(7) : 13 + r.int(13);
    if (this.mg?.life && this.mg.r() < 0.55) n = this.mg.r() < 0.6 ? 0 : 1;
    if (this.asks(i)) return this.halt(hurt(this, i, o, n, this.mg.r));
    if (!n) return void this.add({ t: 'fine', s: i, p: o.p.id });
    s.log.get(o.p.id).inj = n;
    this.add({ t: 'inj', s: i, p: o.p.id, n });
    let b = null;
    let bv = 0;
    for (const p of s.bench) {
      const v = p.ovr * fit(p, o.slot);
      if (v > bv) {
        bv = v;
        b = p;
      }
    }
    if (b && s.subs < 5) this.sub(i, o.p.id, b.id, 'inj');
    else {
      this.off(i, o);
      s.red++;
      this.fixGK(i);
      this.recalc();
    }
  }
  fixGK(i) {
    const s = this.s[i];
    if (s.on.some((o) => o.slot === 'GK')) return;
    const k = s.bench.find((p) => p.pos[0] === 'GK');
    const out = s.on.filter((o) => o.slot !== 'GK').sort((a, b) => a.p.ovr - b.p.ovr)[0];
    if (!out) return;
    out.slot = 'GK';
    if (k && s.subs < 5) this.sub(i, out.p.id, k.id);
  }
  shot(i, pen) {
    const r = this.r;
    const s = this.s[i];
    const d = this.s[1 - i];
    const L = this.lam[i];
    let x;
    if (pen) x = 0.78;
    else {
      const q = Math.min(0.3, (L * 0.925) / this.rate(i));
      x = Math.min(0.85, q * -Math.log(1 - r()) * 0.55 + q * 0.45);
    }
    const o = pen
      ? s.on.find((z) => z.p.id === s.pen) || r.pick(s.on, (z) => z.p.att * SHOOT[z.slot])
      : r.pick(s.on, (z) => SHOOT[z.slot] * Math.pow(z.p.att / 75, 2.9) * this.pull(i, z, 'shoot'));
    if (!o) return;
    const maker =
      !pen && r() < 0.74
        ? r.pick(
            s.on.filter((z) => z !== o),
            (z) => MAKE[z.slot] * Math.pow((z.p.mid * 0.6 + z.p.att * 0.4) / 75, 3.4) * this.pull(i, z, 'maker'),
          )
        : null;
    const goal = r() < (this.mg && !pen ? this.chance(i, x) : x);
    // a small share of goals are own goals: no shot, no xG and no scorer credit for the attackers
    if (pen && this.mg) {
      if (this.pend) return;
      const d = penalty(this, this.mg.i, { i, p: o.p.id });
      this.pend = { mom: d };
      this.add({ t: 'mom', s: i, k: 'pen', ti: d.title, w: d.say, p: o.p.id });
      if (this.ask === null) this.choose('auto');
      return;
    }
    if (pen && this.ask !== null && !this.pend) {
      this.pend = { i, p: o.p.id };
      this.add({ t: 'pen', s: i, p: o.p.id });
      return;
    }
    if (goal && !pen && this.mg?.life && this.mg.r() < 0.05) {
      // celebrated, checked, and taken away again
      const e = this.add({ t: 'var', s: i, p: o.p.id, k: ['offside', 'foul', 'hand'][this.mg.r.int(3)] });
      if (this.mg.flow) {
        // worth seeing, but it does not count as a shot
        e.clip = this.locate(i, o, maker, x, false, 'goal');
        this.sh.pop();
      }
      return;
    }
    if (goal && !pen && r() < 0.03) {
      const w = r.pick(d.on, (z) => (GROUP[z.slot] === 'DEF' ? 3 : 0.3));
      this.score[i]++;
      d.log.get(w.p.id).og++;
      this.add({ t: 'goal', s: i, p: w.p.id, k: 'og' });
      return;
    }
    this.settle(i, o, maker, x, pen, goal, goal || r() < (pen ? 0.75 : 0.27));
  }
  /** Player instructions change who the chances fall to. */
  pull(i, z, k) {
    if (!this.mg) return 1;
    const w = this.s[this.mg.i].roles || {};
    const my = i === this.mg.i ? w[z.p.id] : '';
    let v = my === k ? 2 : my === 'free' ? 1.4 : my === 'hold' || my === 'easy' ? 0.5 : my === 'forward' ? 1.5 : 1;
    if (i !== this.mg.i && Object.values(w).includes('mark') && this.v?.[i].star?.p.id === z.p.id) v *= 0.45;
    return v;
  }
  settle(i, o, maker, x, pen, goal, on) {
    const r = this.r;
    const s = this.s[i];
    const d = this.s[1 - i];
    const gk = d.on.find((z) => z.slot === 'GK');
    const l = this.locate(i, o, maker, x, pen, goal ? 'goal' : on ? 'save' : 'miss');
    s.shots++;
    s.xg += x;
    if (maker) s.log.get(maker.p.id).kp++;
    if (goal) {
      s.sot++;
      s.gl = (s.gl || 0) + 1;
      this.score[i]++;
      s.log.get(o.p.id).g++;
      if (maker) s.log.get(maker.p.id).a++;
      this.add({
        t: 'goal',
        s: i,
        p: o.p.id,
        a: maker ? maker.p.id : null,
        x: +x.toFixed(2),
        k: pen ? 'pen' : null,
        l,
      });
      if (this.mg?.life && d.on.some((z) => has(z.p, 'lead'))) {
        this.mods.push({ i: 1 - i, f: 0, a: -0.12, end: this.min + 10, t: 'Your leader calms everyone down' });
        this.recalc();
      }
    } else {
      if (on) {
        s.sot++;
        if (gk) d.log.get(gk.p.id).sv++;
      }
      if (r() < 0.35) s.corners++;
      this.add({
        t: on ? 'save' : 'miss',
        s: i,
        p: o.p.id,
        a: maker ? maker.p.id : null,
        g: gk ? gk.p.id : null,
        x: +x.toFixed(2),
        k: pen ? 'pen' : null,
        l,
      });
    }
  }
  /** Long-range tries a match: about one and a half, and many more when you ask for them. */
  longRate(i) {
    const s = this.s[i];
    const mine = i === this.mg.i;
    const asked = mine && (this.longs > this.min || s.boostK === 'long');
    return 1.5 * (asked ? 6 : 1) * (mine && Object.values(s.roles || {}).includes('shoot') ? 1.7 : 1);
  }
  rate(i) {
    return 12.6 * Math.pow(this.lam[i] / 1.4, 0.6);
  }
  book(i) {
    const r = this.r;
    const s = this.s[i];
    const straight = r() < 0.018;
    const o = r.pick(
      s.on,
      (z) => FOUL[z.slot] * (s.log.get(z.p.id).y ? 0.33 : 1) * (this.mg?.life && has(z.p, 'tough') ? 1.5 : 1),
    );
    if (!o) return;
    const l = s.log.get(o.p.id);
    if (!straight) {
      l.y++;
      s.yc++;
    }
    if (straight || l.y > 1) {
      l.r = straight ? 2 : 1;
      s.red++;
      s.sent = (s.sent || 0) + 1;
      this.off(i, o);
      this.add({ t: 'red', s: i, p: o.p.id, k: straight ? 'straight' : 'second' });
      this.fixGK(i);
      this.recalc();
      if (this.asks(i)) this.halt(ten(this, i));
    } else this.add({ t: 'yel', s: i, p: o.p.id });
  }
  step() {
    if (this.done || this.pend) return [];
    const n0 = this.ev.length;
    const r = this.r;
    this.min++;
    const m = this.min;
    if (m === 46) {
      this.add({ t: 'ht' });
      let ch = 0;
      for (const s of this.s) {
        if (s.talk) {
          s.talk = 0;
          ch = 1;
        }
      }
      if (ch) this.recalc();
    }
    for (const s of this.s) {
      if (s.shoutEnd === m) {
        s.boost = 0;
        s.boostK = '';
        s.cardMul = 1;
        this.recalc();
      }
    }
    if (this.mg) {
      const k = this.mods.length;
      this.mods = this.mods.filter((q) => q.end > m);
      if (k !== this.mods.length) this.recalc();
      for (const g in GROUPS) this.infl[g] += (this.now[g] * 0.87) / (this.et ? 94 : this.end);
    }
    const x0 = this.s[0].xg;
    const x1 = this.s[1].xg;
    const late = m > 75 ? 1.16 : m <= 15 ? 0.82 : 1;
    const norm = 1 / ((this.et ? 94 : this.end) * 0.996);
    for (let i = 0; i < 2; i++) {
      const s = this.s[i];
      const w = 1;
      if (r() < this.rate(i) * norm * late * w) this.shot(i, false);
      if (r() < ((this.lam[i] * 0.075) / 0.78) * norm * late) this.shot(i, true);
      if (
        r() <
        (1.75 + 0.3 * (s.tac.press - 1) + (this.s[1 - i].tac.tempo - 1) * 0.1) *
          norm *
          (m > 25 ? 1.2 : 0.55) *
          (s.cardMul || 1)
      ) {
        this.book(i);
      }
      if (
        r() <
        (this.mg?.life ? 0.4 : 0.125) *
          (this.mg?.pro && i === this.mg.i ? this.mg.med : 1) *
          norm *
          (1 + 0.12 * (s.tac.press - 1))
      ) {
        this.injury(i);
      }
      if (this.mg?.life && this.mg.r() < this.longRate(i) * norm) this.long(i);
      if (this.mg?.pro && i === this.mg.i && !this.pend && this.mg.r() < 0.85 * norm) this.setPiece(i);
      if (r() < 10.5 * norm) s.fouls++;
      const drain = 0.3 * (1 + 0.16 * (s.tac.press - 1) + 0.06 * (s.tac.tempo - 1) + 0.03 * s.tac.ment);
      const mine = this.mg?.i === i;
      for (const o of s.on) {
        o.e -=
          o.slot === 'GK'
            ? 0.06
            : drain *
              (1.75 - o.p.sta / 100) *
              (mine
                ? (this.mg.tire || 1) * ({ easy: 0.55, forward: 1.15, free: 1.08, mark: 1.12 }[s.roles?.[o.p.id]] || 1)
                : 1) *
              (this.mg ? 1.12 + 0.1 * (s.tac.press - 1) : 1) *
              (this.mg?.life && has(o.p, 'iron') ? 0.72 : 1);
      }
      if (s.autoSubs !== false && m >= 56 && m <= 88 && r() < 0.125) this.autoSub(i);
      if (s.ai && (m === 62 || m === 76)) {
        const d = this.score[i] - this.score[1 - i];
        const t = s.base0 ?? (s.base0 = s.tac.ment);
        const w2 = Math.max(-2, Math.min(2, d < 0 ? t + 1 : d > 0 && m > 70 ? t - 1 : t));
        if (w2 !== s.tac.ment) {
          s.tac.ment = w2;
          this.recalc();
          this.add({ t: 'aitac', s: i, k: w2 > (d < 0 ? t : t - 1) && d < 0 ? 'push' : 'hold' });
        }
      }
    }
    const p = Math.max(12, Math.min(88, this.p0 + r.norm() * 14));
    this.s[0].poss += p;
    this.s[1].poss += 100 - p;
    this.mo.push(
      +Math.max(
        -1,
        Math.min(
          1,
          (this.mo[this.mo.length - 1] || 0) * 0.8 +
            ((p - 50) / 50) * 0.3 +
            (this.s[0].xg - x0 - this.s[1].xg + x1) * 1.7,
        ),
      ).toFixed(2),
    );
    if (m % (this.mg ? 5 : 12) === 0) this.recalc();
    if (this.mg && !this.pend && m !== 46 && m < this.end - (this.mg.life ? 0 : 2)) {
      const q = this.slots.find((z) => z[0] === m);
      if (q) {
        const k = q[1]
          .map((z) => [this.mg.r(), z])
          .sort((a, b) => a[0] - b[0])
          .map((z) => z[1]);
        if (this.mg.life) this.decide(this.fresh(k));
        else {
          this.decide(q[1].includes('ahead') || (q[1].includes('react') && m < 60) || q[1][0] === 'tired' ? q[1] : k);
        }
        if (this.pend && this.ask === null) this.choose('auto');
      }
    }
    if (this.mg?.life && m % 9 === 4 && m > 5 && !this.pend && this.mg.r() < 0.42) {
      this.add({ t: 'amb', k: this.mg.r.int(AMBIENT.length) });
    }
    if (this.pend) this.late = m >= this.end;
    else if (m >= this.end) this.whistle();
    return this.ev.slice(n0);
  }
  run() {
    this.ask = null;
    while (!this.done) {
      if (this.pend) this.penalty('auto');
      else this.step();
    }
    return this;
  }
  finish() {
    const r = this.r;
    this.ratings = {};
    let mom = null;
    let mv = -1;
    this.s.forEach((s, i) => {
      const gf = this.score[i];
      const ga = this.score[1 - i];
      const res = Math.sign(gf - ga);
      for (const [id, l] of s.log) {
        const mins = Math.min(90, l.to ?? 90) - Math.min(90, l.from);
        l.min = Math.max(1, mins);
        const gr = GROUP[l.slot];
        const w = Math.min(1, l.min / 60);
        let v = 6.45 + (l.p.ovr - 78) * 0.018 + r.norm() * 0.32 + res * 0.28 * w;
        v += l.g * 0.95 + l.a * 0.55 + l.kp * 0.08 - l.og * 0.9 - l.y * 0.2 - (l.r ? 1.3 : 0);
        if (gr === 'GK') v += l.sv * 0.17 - ga * 0.28 + (ga ? 0 : 0.55) * w;
        else if (gr === 'DEF') v += (ga ? -0.2 * (ga - 1) : 0.5) * w;
        else if (gr === 'MID') v += (ga ? -0.07 * (ga - 1) : 0.18) * w;
        l.rt = Math.round(Math.max(3, Math.min(10, v)) * 10) / 10;
        l.cs = !ga && l.min >= 60 && (gr === 'GK' || gr === 'DEF');
        if (l.rt > mv) {
          mv = l.rt;
          mom = id;
        }
      }
      s.possPct = Math.round(s.poss / Math.max(1, this.mo.length));
      s.xg = +s.xg.toFixed(2);
    });
    this.s[1].possPct = 100 - this.s[0].possPct;
    this.mom = mom;
  }
  /** Compact record kept in the save file. */
  record() {
    const s = this.s;
    const pick = (k) => [s[0][k], s[1][k]];
    return {
      sc: this.score.slice(),
      ...(this.et ? { et: this.et } : {}),
      ...(this.pk ? { pk: this.pk, so: this.ev.filter((e) => e.t === 'sk').map((e) => [e.s, e.p, e.ok ? 1 : 0]) } : {}),
      st: {
        poss: pick('possPct'),
        sh: pick('shots'),
        sot: pick('sot'),
        xg: pick('xg'),
        co: pick('corners'),
        fo: pick('fouls'),
        yc: pick('yc'),
        rc: [s[0].sent || 0, s[1].sent || 0],
      },
      mom: this.mom,
      ev: this.ev
        .filter((e) => ['goal', 'yel', 'red', 'inj', 'sub'].includes(e.t))
        .map((e) => [
          e.t,
          e.m > 90 && e.m < 190 ? 90 + (e.m - 90) / 100 : e.m,
          e.s,
          e.p,
          e.a ?? e.o ?? null,
          e.k || null,
          ...(e.t === 'goal' && e.l ? [e.l] : []),
        ]),
      lu: s.map((t) => [...t.log].map(([id, l]) => [id, l.slot, l.min, l.rt, l.from ? 1 : 0])),
    };
  }
}
