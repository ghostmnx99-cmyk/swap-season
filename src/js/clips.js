// Turns a chance into the scene that the 2D stage plays, live or from a finished match.
import { A, on, act, esc, club, ic } from './ui.js';
import { mn } from './viz.js';
import { Stage, kits } from './highlight.js';
import { N } from './matchday.js';
import { fxAt } from './cups.js';

/** The eleven to draw. The scorer and the maker are always there, even if one of them came on or went off that minute. */
function cast(all, l) {
  const must = (p) => p.id === l.p || p.id === l.a;
  const out = all.filter((p) => p.on || must(p));
  while (out.length > 11) {
    const k = out.map((p) => p.edge && !must(p)).lastIndexOf(true);
    const n = k >= 0 ? k : out.map((p) => !must(p) && p.slot !== 'GK').lastIndexOf(true);
    out.splice(n, 1);
  }
  const gk = out.filter((p) => p.slot === 'GK').sort((a, b) => (b.gk || 0) - (a.gk || 0))[0];
  return out.map((p) => ({ id: p.id, n: p.n, slot: p.slot === 'GK' && p !== gk ? 'CB' : p.slot || 'CM' }));
}
/** Everything a clip needs, from the live match. */
export function sceneLive(L, e) {
  const G = A.G;
  const h = G.clubs[L.f.h];
  const a = G.clubs[L.f.a];
  const k = kits(h, a);
  const og = !e.l && !e.clip;
  const l = e.l ||
    e.clip || {
      m: e.m,
      s: e.s,
      p: e.p,
      a: null,
      x: 45 + (e.p % 10),
      y: 5,
      ax: null,
      ay: null,
      g: 0.5,
      o: 'goal',
      b: 'r',
      gx: e.p % 2 ? 0.35 : -0.35,
      gz: 0.2,
    };
  // whoever was on the pitch at the time, which may not be who is on it now
  const on2 = (i) =>
    cast(
      [...L.M.s[i].log.values()].map((q) => ({
        id: q.p.id,
        n: q.p.n,
        slot: q.slot,
        on: (!q.from || q.from < l.m) && (q.to == null || q.to >= l.m),
        edge: q.to === l.m || q.from === l.m,
        gk: q.p.pos[0] === 'GK',
      })),
      l,
    );
  return {
    l,
    og,
    att: on2(e.s),
    def: on2(1 - e.s),
    home: k[0],
    kit: e.s ? [k[1], k[0]] : k,
    name: (e.s ? a : h).name,
    min: mn(l.m),
    pn: N(l.p),
    an: N(l.a),
    seed: L.f.i,
  };
}
/** The same clip from a finished match. */
export function sceneFx(f, l) {
  const G = A.G;
  const h = G.clubs[f.h] || club(f.h);
  const a = G.clubs[f.a] || club(f.a);
  const k = kits(h, a);
  const on2 = (i) =>
    cast(
      f.lu[i].map(([id, slot, min, , sub]) => ({
        id,
        n: N(id),
        slot,
        on: sub ? l.m > 90 - min : l.m <= min || min >= 90,
        edge: l.m === (sub ? 90 - min : min),
      })),
      l,
    );
  return {
    l,
    att: on2(l.s),
    def: on2(1 - l.s),
    home: k[0],
    kit: l.s ? [k[1], k[0]] : k,
    name: (l.s ? a : h).name,
    min: mn(l.m),
    pn: N(l.p),
    an: N(l.a),
    seed: f.i,
  };
}
// --- watch any recorded shot again ---------------------------------------
/** Show one shot in its own window. */
export function playClip(l, sc) {
  const d = document.createElement('dialog');
  d.setAttribute('aria-label', `Clip: ${mn(l.m)} ${N(l.p)}`);
  d.innerHTML = `<div class="dh"><h2>${mn(l.m)} ${esc(N(l.p))}</h2><button class="icb" ${act('clipX')} aria-label="Close clip">${ic.x}</button></div><div class="db"><div class="pz on solo"><canvas class="clipcv" role="img" aria-label="Clip of the shot"></canvas></div><div class="row wrap" style="margin-top:12px"><button class="btn p" ${act('clipGo')}>Play again</button><button class="btn" ${act('clipSlow')}>Slow motion</button></div><p class="sm muted" style="margin-top:10px">The shot, the assist and the finish are from the match. The build-up is illustrated.</p></div>`;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  });
  d.showModal();
  const st = (window.__clip = new Stage(d.querySelector('canvas')));
  const go = (r) => {
    st.c = null;
    requestAnimationFrame(() => st.play(sc, r));
  };
  on({ clipGo: () => go(1), clipSlow: () => go(0.45), clipX: () => d.close() });
  go(0.9);
}
on({
  clip: (v) => {
    const [i, k] = v.split('|').map(Number);
    const f = fxAt(A.G, i);
    const l = A.shotAt(f, k);
    if (l) playClip(l, sceneFx(f, l));
  },
});
