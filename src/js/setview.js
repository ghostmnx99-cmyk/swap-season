// Set pieces on screen: the board where you draw your own routines, and the goal you aim at from a free kick.
import { A, on, act, esc, render, seg, sel, pface, toast } from './ui.js';
import { YOU, squadOf } from './season.js';
import { N } from './matchday.js';
import { dead } from './moments.js';
import {
  ZONES,
  ORDER,
  TARGETS,
  KINDS,
  READY,
  ready,
  routine,
  rate,
  skill,
  skillName,
  taker,
  used,
  spread,
  setup,
  chanceAt,
  spotName,
} from './setplay.js';

// --- the aim of a free kick, during a match -----------------------------------
const W = 7.32;
const H = 2.44;
const X = (gx) => 50 + gx * (W / 2) * 10;
const Y = (gz) => 34 - gz * H * 10;
const words = (x) =>
  x >= 0.22 ? 'A real chance' : x >= 0.14 ? 'Worth a go' : x >= 0.08 ? 'Difficult' : 'Very difficult';
export function aimBox(L) {
  const M = L.M;
  const o = M.pend.mom.opts[L.aim.k];
  const tk = A.G.players[o.aim.p];
  const gk = M.s[1 - L.s].on.find((z) => z.slot === 'GK');
  const q = setup(o.aim.x, o.aim.open);
  const at = L.aim.at;
  const sd = spread(tk);
  const kx = X(q.keep);
  const w = q.wall.map((v) => X(v * q.s)).sort((a, b) => a - b);
  const n = Math.max(3, Math.round((w[1] - w[0]) / 6.5));
  const men = Array.from({ length: n }, (_, i) => {
    const x = w[0] + ((i + 0.5) / n) * (w[1] - w[0]);
    return `<g transform="translate(${x.toFixed(1)} 0)"><circle cx="0" cy="20.500" r="2.200"/><path d="M-3 38V26q0-2.600 3-2.600t3 2.600v12z"/></g>`;
  }).join('');
  const k = A.G.clubs[L.s ? L.f.h : L.f.a];
  const x = at ? chanceAt(at[0], at[1], tk, q, gk ? gk.p.gk : 40) : 0;
  const say = at
    ? `<b>${spotName(...at)[0].toUpperCase() + spotName(...at).slice(1)}.</b> ${words(x)}${M.mg.see ? `, about ${Math.round(x * 100)}% to score` : ''}. ${sd < 0.75 ? 'He usually lands it close to where he aims' : sd < 1.05 ? 'He will be somewhere near it' : 'He is not very accurate, so it could go anywhere near the ring'}.`
    : 'Tap the goal where he should aim.';
  const net = `${Array.from({ length: 11 }, (_, i) => `<path d="M${13.4 + (i + 1) * 6.1} 9.600V34"/>`).join('')}${[14, 19, 24, 29].map((y) => `<path d="M13.400 ${y}H86.600"/>`).join('')}`;
  return `<div class="dec" role="alertdialog" aria-modal="true" aria-label="Aim the free kick" tabindex="-1"><div class="dtop"><b>Aim the free kick</b><span class="num">${M.score.join('–')}</span></div>
  <svg class="aimg" ${act('aimAt')} tabindex="0" viewBox="0 0 100 44" role="application" aria-label="The goal. Tap to aim, or use the arrow keys. ${at ? `Aiming at the ${spotName(...at)}` : 'No spot chosen yet'}"><rect width="100" height="44" fill="#1f6341"/><rect width="100" height="34" fill="#12303a"/><g stroke="#fff" stroke-opacity=".22" stroke-width=".3">${net}</g><g fill="#c7f464" stroke="#10151f" stroke-width=".4"><circle cx="${kx}" cy="15.500" r="2.300"/><path d="M${kx - 3.4} 34V21.500q0-3 3.400-3t3.400 3V34z"/></g><path d="M13.400 34V9.600H86.600V34" fill="none" stroke="#fff" stroke-width="1.500"/><g fill="${k.c1}" stroke="${k.c2}" stroke-width=".5" fill-opacity=".93">${men}</g>${at ? `<ellipse cx="${X(at[0])}" cy="${Y(at[1])}" rx="${(sd * 10).toFixed(1)}" ry="${(sd * 8.5).toFixed(1)}" fill="#ffd84a" fill-opacity=".2" stroke="#ffd84a" stroke-width=".5" stroke-dasharray="1.600 1.100"/><path d="M${X(at[0]) - 3} ${Y(at[1])}h6M${X(at[0])} ${Y(at[1]) - 3}v6" stroke="#ffd84a" stroke-width=".9"/>` : ''}</svg>
  <div class="dbody"><div class="who2">${pface(tk)}<h2>${esc(tk.n)}</h2><span class="muted sm">Free kicks ${dead(tk)}</span></div><p role="status">${say}</p><p class="sm muted">The ring shows where he usually puts it. ${q.open ? 'The wall is badly lined up and the goalkeeper cannot see much.' : 'The wall covers one side, and the goalkeeper stands towards the other.'}</p><div class="dop two2"><button class="aimgo" ${at ? act('call', L.aim.k, 'data-k="aim"') : 'disabled'}><b>Take it</b></button><button ${act('call', L.aim.k, 'data-k="own"')}><b>Let him pick his spot</b></button></div><button class="lnk" ${act('aimX')}>Back to the other choices</button></div></div>`;
}
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const aimTo = (gx, gz) => {
  A.live.aim.at = [+cl(gx, -1.05, 1.05).toFixed(2), +cl(gz, 0.04, 1.02).toFixed(2)];
  render();
};
on({
  aimAt: (_, el, e) => {
    if (!A.live?.aim) return;
    const b = el.getBoundingClientRect();
    if (!e.detail && !e.clientX) return; // a key press, not a tap
    const x = ((e.clientX - b.left) / b.width) * 100;
    const y = ((e.clientY - b.top) / b.height) * 44;
    aimTo((x - 50) / ((W / 2) * 10), (34 - y) / (H * 10));
  },
  aimX: () => {
    A.live.aim = null;
    A.live.asked = Date.now();
    render();
  },
});
document.addEventListener('keydown', (e) => {
  const d = { ArrowLeft: [-0.08, 0], ArrowRight: [0.08, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
  if (!d || !A.live?.aim || !document.activeElement?.classList.contains('aimg')) return;
  e.preventDefault();
  const [x, z] = A.live.aim.at || [0, 0.5];
  aimTo(x + d[0], z + d[1]);
});

// --- drawing your own routines --------------------------------------------------
const st = { kind: 'cor', sel: null };
const team = (G) => {
  const xi = new Set(G.clubs[YOU].xi);
  return squadOf(G, YOU).filter((p) => xi.has(p.id));
};
/** The routine as it stands, ready to be changed. */
const book = (G) => (G.clubs[YOU].sp ||= {});
function edit(G) {
  const sp = book(G);
  const ps = team(G);
  const r = routine(sp, st.kind, ps);
  sp[st.kind] = { tk: r.tk.id, to: r.to, p: r.p };
  return sp[st.kind];
}
// the board is a sketch of half a pitch; each place is [left, top, width, height] in percent
const BOX = {
  near: [15, 7, 22, 21],
  mid: [39, 7, 22, 21],
  far: [63, 7, 22, 21],
  spot: [23, 30, 54, 13],
  edge: [15, 46, 70, 15],
  back: [8, 74, 84, 21],
};
const mid = (z) => [BOX[z][0] + BOX[z][2] / 2, (BOX[z][1] + BOX[z][3] / 2) * 0.74];
const tag = (p) => {
  const l = p.n.split(' ');
  return l.at(-1).length > 2 ? l.at(-1) : p.n;
};
export function setPieceView(G) {
  const ps = team(G);
  const field = ps.filter((p) => p.pos[0] !== 'GK');
  if (ps.length < 11) {
    return '<div class="card"><p>Pick eleven players first, then come back to draw your set pieces.</p></div>';
  }
  const sp = G.clubs[YOU].sp;
  const r = routine(sp, st.kind, ps);
  const v = rate(r, ps, used(G, st.kind, r.to));
  const own = !!sp?.[st.kind]?.p;
  const by = Object.fromEntries(ORDER.map((z) => [z, field.filter((p) => r.p[p.id] === z)]));
  const pick = st.sel && field.find((p) => p.id === st.sel && p.id !== r.tk.id);
  const c = G.clubs[YOU];
  const from = st.kind === 'cor' ? [1, 4] : [6, 30];
  const zones = ORDER.map((z) => {
    const [x, y, w, h] = BOX[z];
    const t = z === r.to;
    return `<button class="zn ${t ? 'to' : ''}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%" ${act('zone', z)} ${pick ? '' : 'data-idle="1"'} aria-label="${ZONES[z][0]}, ${by[z].length} players${t ? ', the ball goes here' : ''}">${by[z].map((p) => `<span class="zp ${p.id === pick?.id ? 'on' : ''}" style="--k1:${c.c1};--k2:${c.c2}">${esc(tag(p))}</span>`).join('')}</button>`;
  }).join('');
  const [tx, ty] = mid(r.to);
  const board = `<div class="spb"><svg viewBox="0 0 100 74" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="74" fill="var(--turf)"/>${[0, 1, 2].map((i) => `<rect y="${4 + i * 24}" width="100" height="12" fill="var(--turf2)"/>`).join('')}<g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".5"><path d="M0 4H100M20 4V29.6H80V4M36.500 4V12.5H63.500V4"/></g><path d="M44.600 1.500h10.800V4H44.600z" fill="#fff" fill-opacity=".5"/></svg>${zones}<svg class="ball" viewBox="0 0 100 74" preserveAspectRatio="none" aria-hidden="true"><path d="M${from[0]} ${from[1]}Q${(from[0] + tx) / 2} ${Math.max(1, ty - 12)} ${tx} ${ty}" fill="none" stroke="#ffd84a" stroke-width=".8" stroke-dasharray="2 1.400"/></svg></div>`;
  const pc = Math.round(v.x * 100);
  const list = `<ul class="spl">${field
    .filter((p) => p.id !== r.tk.id)
    .map(
      (p) =>
        `<li><button ${act('spP', p.id)} aria-pressed="${pick?.id === p.id}"><span class="grow ell"><b>${esc(p.n)}</b><small>${ZONES[r.p[p.id]][0]}</small></span><span class="sm num" title="How good he is at what this spot needs">${r.p[p.id] === 'back' ? '' : skill(r.p[p.id], p)}</span></button></li>`,
    )
    .join('')}</ul>`;
  const people = field.map((p) => [p.id, `${p.n} (${dead(p)})`]);
  const dfk = taker(ps, sp?.dfk);
  return `<div class="stack">${seg('spK', Object.entries(KINDS), st.kind, 'Kind of set piece')}
  <div class="grid g21"><div class="stack"><div class="card stack"><p>${pick ? `<b>${esc(pick.n)}</b> is chosen. Now tap where he should run.` : 'Tap a player in the list, then tap the place he should run to.'}</p>${board}
  <div class="fld"><span>Where the ball goes</span>${seg(
    'spT',
    TARGETS.map((z) => [
      z,
      z === 'mid' ? 'Keeper' : ZONES[z][0].replace('Edge of the area', 'Edge').replace('Penalty spot', 'Spot'),
    ]),
    r.to,
    'Where the ball goes',
  )}</div><p class="sm muted">Best players there: ${skillName[r.to]}.</p></div>
  <div class="card"><h3>Who runs where</h3>${list}</div></div>
  <div class="stack"><div class="card"><div class="hd"><h3>How good is it?</h3><b class="big num ${v.x >= 0.1 ? 'good' : v.x < 0.06 ? 'bad' : ''}">${pc}%</b></div><p class="sm muted">Most corners come to nothing. This is the chance of a goal when your plan comes off, which is about once a match.</p><ul class="why2">${v.why.map(([t, g]) => `<li class="${g > 0 ? 'up' : g < 0 ? 'dn' : ''}">${esc(t)}</li>`).join('')}</ul></div>
  <div class="card stack"><h3>Start from a ready-made one</h3>${Object.entries(READY)
    .map(
      ([k, [t, x]]) => `<button class="choice" ${act('spR', k)}><b>${t}</b><span class="sm muted">${x}</span></button>`,
    )
    .join('')}${own ? `<button class="lnk" ${act('spX')}>Forget my routine</button>` : ''}</div>
  <div class="card stack"><h3>Takers</h3><label class="fld"><span>${KINDS[st.kind]}</span>${sel('spTk', people, r.tk.id, KINDS[st.kind])}</label><label class="fld"><span>Free kicks at goal</span>${sel('spD', people, dfk.id, 'Free kicks at goal')}</label><p class="sm muted">The number is how good he is with a dead ball. When you get a free kick at goal, you choose the spot he aims for.</p></div></div></div></div>`;
}
const save = () => {
  A.save();
  render();
};
on({
  spK: (k) => {
    st.kind = k;
    render();
  },
  spP: (id) => {
    st.sel = st.sel === +id ? null : +id;
    render();
    // on a phone the board is above the list
    if (st.sel && innerWidth < 900) {
      document.querySelector('.spb')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  },
  zone: (z) => {
    const G = A.G;
    if (!st.sel || !team(G).some((p) => p.id === st.sel)) {
      toast('First choose a player from the list.');
      return;
    }
    edit(G).p[st.sel] = z;
    toast(`${esc(N(st.sel))}: ${ZONES[z][0].toLowerCase()}.`);
    st.sel = null;
    save();
  },
  spT: (z) => {
    edit(A.G).to = z;
    save();
  },
  spR: (k) => {
    const G = A.G;
    const e = edit(G);
    Object.assign(e, ready(k, team(G), e.tk));
    st.sel = null;
    save();
    toast(`${READY[k][0]} set up. Change anything you like.`);
  },
  spX: () => {
    delete book(A.G)[st.kind];
    st.sel = null;
    save();
  },
  spTk: (id) => {
    const G = A.G;
    const e = edit(G);
    const old = e.tk;
    e.tk = +id;
    // they swap jobs
    e.p[old] = e.p[id] || 'back';
    delete e.p[id];
    st.sel = null;
    save();
  },
  spD: (id) => {
    book(A.G).dfk = +id;
    save();
  },
});
