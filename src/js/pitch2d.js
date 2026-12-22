// The live 2D pitch. It illustrates the match: every shot, goal and pass before a shot is taken from the
// engine's own record, and the play in between is drawn to match possession.
import { FORMATIONS } from './team.js';
import { ink } from './badge.js';
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), far = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(...x.map((v, i) => v - y[i])); };
export const kits = (h, a) => { const o = [a.c1, a.c2, '#ffffff', '#1b1f2a'].find((c) => far(c, h.c1) > 130 && far(c, '#2a734c') > 70) || '#ffffff'; return [{ f: h.c1, r: h.c2 }, { f: o, r: o === a.c1 ? a.c2 : a.c1 }]; };
const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
export class Pitch2D {
  constructor(cv, M, h, a) { this.cv = cv; this.M = M; this.k = kits(h, a); this.pl = new Map(); this.ball = { x: 52.5, y: 34 }; this.own = { s: 0, id: null }; this.next = 0; this.t = 0; this.run = false; this.kick(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop); }
  kick() { this.ball = { x: 52.5, y: 34 }; this.from = null; this.next = 0; }
  spot(s, x, y) { return s ? { x: y, y: 68 - x * .68 } : { x: 105 - y, y: x * .68 }; }
  home(s, o) { const f = FORMATIONS[this.M.s[s].formation][o.i], b = s ? 105 - this.ball.x : this.ball.x, has = this.own.s === s; let d = o.slot === 'GK' ? 4 + b * .06 : 8 + f.y * (has ? .62 : .5) + (b - 45) * (has ? .36 : .42) - (has ? 0 : 3), w = 50 + (f.x - 50) * (has ? 1 : .8), n = o.p.id * 1.7 + this.t / 1700; d = Math.max(3, Math.min(101, d + Math.sin(n) * 1.6)); let y = w * .68 + Math.cos(n * 1.3) * 1.5; const by = s ? 68 - this.ball.y : this.ball.y; if (o.slot !== 'GK') y += (by - 34) * .16; return s ? { x: 105 - d, y: 68 - y } : { x: d, y }; }
  /** Animate one shot from the match record. */
  shot(l, ms) { this.an = { l, t0: performance.now(), ms, a: { ...this.ball } }; this.own = { s: l.s, id: l.a || l.p }; }
  end() { if (this.an) { const g = this.an.l.o === 'goal'; this.an = null; if (g) this.kick(); else this.own = { s: 1 - (this.own.s || 0), id: null }; } }
  loop(ts) { if (!this.cv.isConnected) return; const dt = Math.min(60, ts - (this.ts || ts)); this.ts = ts; if (this.run || this.an) this.move(dt); this.draw(); if (!still() || this.an || this.run) requestAnimationFrame(this.loop); else setTimeout(() => requestAnimationFrame(this.loop), 250); }
  move(dt) {
    this.t += dt; const { M, an } = this, all = M.s.flatMap((s, i) => s.on.map((o) => [i, o])), k = still() ? 1 : 1 - Math.pow(.0012, dt / 1000); let force = {};
    if (an) {
      const l = an.l, q = (performance.now() - an.t0) / an.ms, S = this.spot(l.s, l.x, l.y), pen = l.k === 'pen', T = l.a && l.ax != null ? this.spot(l.s, l.ax, l.ay) : null, gy = l.s ? 34 - l.gx * 3.66 : 34 + l.gx * 3.66, dir = l.s ? -1 : 1, gl = l.s ? 0 : 105; let E = { x: gl + dir * (l.o === 'goal' ? 1.6 : l.o === 'save' || l.o === 'post' ? -.8 : 2.5), y: gy }; if (l.o === 'block') E = { x: lerp(S.x, gl, .3), y: lerp(S.y, gy, .3) };
      const p1 = T ? .3 : 0, p2 = pen ? .5 : .62, p3 = .8; if (T && q < p1) this.ball = { x: lerp(an.a.x, T.x, q / p1), y: lerp(an.a.y, T.y, q / p1) }; else if (q < p2) { const f = T || an.a, u = Math.min(1, (q - p1) / (p2 - p1) * 1.15); this.ball = { x: lerp(f.x, S.x, u), y: lerp(f.y, S.y, u) }; } else { const u = (q - p2) / (p3 - p2); this.ball = { x: lerp(S.x, E.x, u), y: lerp(S.y, E.y, u) }; an.hit = u >= 1; an.line = [S, { ...this.ball }]; }
      force[l.p] = S; if (T && q < p2) force[l.a] = T; const gk = M.s[1 - l.s].on.find((o) => o.slot === 'GK'); if (gk) force[gk.p.id] = { x: gl - dir * 1.4, y: q > p2 ? (pen && l.dive ? 34 + (l.s ? -1 : 1) * { L: -2.6, C: 0, R: 2.6 }[l.dive] : l.o === 'save' ? gy : lerp(34, gy, .45)) : lerp(34, S.y, .12) }; this.fast = true;
    } else {
      this.next -= dt; const mo = M.mo[M.mo.length - 1] || 0; let c = all.find(([i, o]) => i === this.own.s && o.p.id === this.own.id);
      if (this.next <= 0 || !c) { const keep = c && Math.random() < .84, s = keep ? this.own.s : Math.random() < .5 + (M.p0 - 50) / 120 + mo * .28 ? 0 : 1, opts = M.s[s].on.filter((o) => o.p.id !== this.own.id), me = this.ball, w = opts.map((o) => { const p = this.pl.get(o.p.id) || me, d = Math.hypot(p.x - me.x, p.y - me.y), fwd = (s ? me.x - p.x : p.x - me.x); return Math.exp(-Math.abs(d - 14) / 9) * (1 + Math.max(-.6, fwd / 22)) * (o.slot === 'GK' ? .12 : 1) + .001; }); let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while (i < w.length - 1 && (r -= w[i]) > 0) i++; this.own = { s, id: opts[i]?.p.id ?? null }; this.next = 500 + Math.random() * 900; c = opts[i] && [s, opts[i]]; }
      const p = c && this.pl.get(c[1].p.id); if (p) { const u = still() ? 1 : 1 - Math.pow(.004, dt / 1000); this.ball.x += (p.x + (this.own.s ? -.9 : .9) - this.ball.x) * u; this.ball.y += (p.y - this.ball.y) * u; }
    }
    const ids = new Set(); for (const [i, o] of all) { const id = o.p.id, t = force[id] || this.home(i, o); ids.add(id); let p = this.pl.get(id); if (!p) this.pl.set(id, p = { ...t }); const g = force[id] ? Math.min(1, k * 2.4) : k * .55; p.x += (t.x - p.x) * g; p.y += (t.y - p.y) * g; p.s = i; p.n = o.p.n; p.gk = o.slot === 'GK'; } for (const id of this.pl.keys()) if (!ids.has(id)) this.pl.delete(id);
  }
  draw() {
    const cv = this.cv, W = cv.clientWidth, H = cv.clientHeight, dp = Math.min(2.5, devicePixelRatio || 1); if (!W) return; if (cv.width !== Math.round(W * dp) || cv.height !== Math.round(H * dp)) { cv.width = Math.round(W * dp); cv.height = Math.round(H * dp); } if (!this.pl.size) this.move(0);
    const c = cv.getContext('2d'), z = Math.min(W / 111, H / 72), ox = (W - 105 * z) / 2, oy = (H - 68 * z) / 2, X = (x) => ox + x * z, Y = (y) => oy + y * z; c.setTransform(dp, 0, 0, dp, 0, 0); c.fillStyle = '#1d5c3c'; c.fillRect(0, 0, W, H); c.fillStyle = '#226645'; for (let i = 0; i < 10; i += 2) c.fillRect(X(i * 10.5), Y(0), 10.5 * z, 68 * z);
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.2; const R = (x, y, w, h) => c.strokeRect(X(x), Y(y), w * z, h * z), arc = (x, y, r, a, b) => { c.beginPath(); c.arc(X(x), Y(y), r * z, a, b); c.stroke(); }; R(0, 0, 105, 68); R(0, 13.84, 16.5, 40.32); R(88.5, 13.84, 16.5, 40.32); R(0, 24.84, 5.5, 18.32); R(99.5, 24.84, 5.5, 18.32); R(-1.8, 30.34, 1.8, 7.32); R(105, 30.34, 1.8, 7.32); c.beginPath(); c.moveTo(X(52.5), Y(0)); c.lineTo(X(52.5), Y(68)); c.stroke(); arc(52.5, 34, 9.15, 0, 7); arc(11, 34, 9.15, -.925, .925); arc(94, 34, 9.15, Math.PI - .925, Math.PI + .925);
    if (this.an?.line) { const [a, b] = this.an.line; c.strokeStyle = '#ffb81c'; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(X(a.x), Y(a.y)); c.lineTo(X(b.x), Y(b.y)); c.stroke(); c.setLineDash([]); }
    const r = Math.max(4.2, 1.45 * z), tag = (n, x, y) => { c.font = `600 ${Math.max(11, 2.6 * z)}px "Barlow Condensed",sans-serif`; const w = c.measureText(n).width + 8, h = Math.max(15, 3.4 * z), lx = Math.max(2, Math.min(W - w - 2, x - w / 2)), ly = y - r - h - 3 < 2 ? y + r + 3 : y - r - h - 3; c.fillStyle = 'rgba(14,19,28,.88)'; c.fillRect(lx, ly, w, h); c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(n, lx + 4, ly + h / 2 + .5); }; const lab = this.an ? [this.an.l.p, this.an.l.a] : [this.own.id];
    for (const p of this.pl.values()) { const k = this.k[p.s]; c.beginPath(); c.arc(X(p.x), Y(p.y), r, 0, 7); c.fillStyle = p.gk ? (p.s ? '#c7f464' : '#ff9ecb') : k.f; c.fill(); c.lineWidth = Math.max(1.4, r * .3); c.strokeStyle = p.gk ? '#1b1f2a' : k.r; c.stroke(); }
    for (const [id, p] of this.pl) if (lab.includes(id)) tag(p.n, X(p.x), Y(p.y)); c.beginPath(); c.arc(X(this.ball.x), Y(this.ball.y), Math.max(2.8, .8 * z), 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1; c.strokeStyle = '#0e131c'; c.stroke();
  }
}
