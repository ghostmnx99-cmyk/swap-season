// Line-up editor used in set-up, on the Team page and before each match.
// Works by drag and drop (mouse or touch) or by tapping one place, then another.
import { FORMATIONS, fit, autoPick, pickBench, xiIssues, MENT, PRESS, TEMPO, LINE } from './team.js';
import { A, on, act, esc, ic, seg, sel, ovr, render, status, ticks } from './ui.js';
import { unavailable } from './season.js';
import { ink } from './badge.js';
import { roleBox, famBox } from './dugout.js';
export const E = { sel: null, view: 'xi' };
/** The team being edited: {T:{formation,xi,bench,cap,pen,tac}, squad:[players], r, col, save()} */
let ctx = null;
export const setCtx = (c) => {
  ctx = c;
};
const byId = () => new Map(ctx.squad.map((p) => [p.id, p]));
const score = (p) => p.ovr + (p.form || 0) - Math.max(0, 88 - (p.fit ?? 100)) * 0.32;
const canPlay = (p) => !ctx.r || !unavailable(p, ctx.r);
export function fixRoles(T, squad) {
  const m = new Map(squad.map((p) => [p.id, p]));
  const xs = T.xi.map((x) => m.get(x)).filter(Boolean);
  if (!xs.length) return;
  if (!T.xi.includes(T.cap)) T.cap = xs.slice().sort((a, b) => b.age + b.ovr / 4 - a.age - a.ovr / 4)[0].id;
  if (!T.xi.includes(T.pen)) T.pen = xs.slice().sort((a, b) => b.att - a.att)[0].id;
}
export function autoTeam(T, squad, r) {
  const ok = squad.filter((p) => !r || !unavailable(p, r));
  const pool = ok.length >= 11 ? ok : squad;
  const xi = autoPick(pool, T.formation, score);
  T.xi = xi.map((p) => (p ? p.id : null));
  T.bench = pickBench(pool, xi.filter(Boolean), score).map((p) => p.id);
  fixRoles(T, squad);
}
export function cleanTeam(T, squad) {
  const h = new Set(squad.map((p) => p.id));
  T.xi = T.xi.map((x) => (h.has(x) ? x : null));
  T.bench = T.bench.filter((x) => h.has(x));
  for (const id in T.roles || {}) if (!h.has(+id)) delete T.roles[id];
  fixRoles(T, squad);
}
const at = (T, l) =>
  l[0] === 'x' ? T.xi[+l.slice(1)] : l[0] === 'b' ? T.bench[+l.slice(1)] : l === 'r' ? null : +l.slice(1);
const setAt = (T, l, id) => {
  if (l[0] === 'x') T.xi[+l.slice(1)] = id;
  else if (l[0] === 'b') {
    if (id == null) T.bench.splice(+l.slice(1), 1);
    else T.bench[+l.slice(1)] = id;
  }
};
export function swap(a, b) {
  const { T, squad } = ctx;
  if (a === b) return;
  const p = at(T, a);
  const q = at(T, b);
  if (p === q) return;
  if (a[0] === 'r' && b[0] === 'r') return;
  if (b === 'bench+') {
    if (a[0] === 'x') T.xi[+a.slice(1)] = null;
    if (a[0] !== 'b' && p && T.bench.length < 9) T.bench.push(p);
  } else {
    // write bench removals last so indexes stay valid
    const ops = [
      [a, q ?? null],
      [b, p ?? null],
    ].sort((x) => (x[0][0] === 'b' && x[1] == null ? 1 : -1));
    ops.forEach(([l, id]) => setAt(T, l, id));
  }
  fixRoles(T, squad);
  ctx.save();
}
on({
  loc: (v) => {
    if (E.sel == null) {
      E.sel = v;
    } else {
      const a = E.sel;
      E.sel = null;
      swap(a, v);
    }
    render();
  },
  form: (v) => {
    const m = byId();
    const T = ctx.T;
    const ps = T.xi.map((x) => m.get(x)).filter(Boolean);
    T.formation = v;
    T.xi = autoPick(ps, v, score).map((p) => (p ? p.id : null));
    ctx.save();
    E.sel = null;
    render();
  },
  auto: () => {
    autoTeam(ctx.T, ctx.squad, ctx.r);
    ctx.save();
    E.sel = null;
    render();
  },
  cap: (v) => {
    ctx.T.cap = +v;
    ctx.save();
    render();
  },
  pen: (v) => {
    ctx.T.pen = +v;
    ctx.save();
    render();
  },
  ment: (v) => {
    ctx.T.tac.ment = +v;
    ctx.save();
    render();
  },
  press: (v) => {
    ctx.T.tac.press = +v;
    ctx.save();
    render();
  },
  tempo: (v) => {
    ctx.T.tac.tempo = +v;
    ctx.save();
    render();
  },
  focus: (v) => {
    ctx.T.tac.focus = +v;
    ctx.save();
    render();
  },
  line: (v) => {
    ctx.T.tac.line = +v;
    ctx.save();
    render();
  },
  build: (v) => {
    ctx.T.tac.build = +v;
    ctx.save();
    render();
  },
});
export const tactics = (t, pre = '', mark = {}) =>
  `<div class="tac"><div><label>Mentality</label>${seg(
    pre + 'ment',
    MENT.map((x, i) => [i - 2, x]),
    t.ment,
    'Mentality',
  )}</div><div><label>Pressing</label>${seg(
    pre + 'press',
    PRESS.map((x, i) => [i, x]),
    t.press,
    'Pressing',
    mark.press,
  )}</div><div><label>Defensive line</label>${seg(
    pre + 'line',
    LINE.map((x, i) => [i, x]),
    t.line ?? 1,
    'Defensive line',
    mark.line,
  )}</div><div><label>Passing</label>${seg(
    pre + 'build',
    ['Short', 'Mixed', 'Direct'].map((x, i) => [i, x]),
    t.build ?? 1,
    'Passing',
    mark.build,
  )}</div><div><label>Tempo</label>${seg(
    pre + 'tempo',
    TEMPO.map((x, i) => [i, x]),
    t.tempo,
    'Tempo',
    mark.tempo,
  )}</div><div><label>Attack through</label>${seg(
    pre + 'focus',
    [
      [3, 'Left'],
      [0, 'Middle'],
      [4, 'Right'],
      [2, 'Wings'],
      [1, 'Mixed'],
    ],
    t.focus,
    'Attacking focus',
    mark.focus,
  )}</div></div>`;
export const fitBar = (v) =>
  `<span class="fit" data-tip="Fitness ${Math.round(v)}%"><i class="${v < 65 ? 'lo' : ''}" style="width:${v}%"></i><span class="sr">Fitness ${Math.round(v)}%</span></span>`;
export function pitch(T, m, c, { r, locs = true } = {}) {
  const sl = FORMATIONS[T.formation];
  return `<div class="pitch" style="--k1:${c.c1};--k2:${c.c2};--ki:${ink(c.c1)}">${sl
    .map((s, i) => {
      const p = m.get(T.xi[i]);
      const u = p && r ? unavailable(p, r) : '';
      const off = locs && p && fit(p, s.p) < 0.95;
      const l = 'x' + i;
      return `<button class="tok ${p ? '' : 'empty'} ${E.sel === l && locs ? 'sel' : ''}" style="left:${s.x}%;bottom:${s.y * 0.9 + 3.5}%" ${locs ? `${act('loc', l)} data-drop="${l}" ${p ? `data-drag="${l}" data-name="${esc(p.n)}"` : ''}` : p ? act('player', p.id) : ''} aria-label="${s.p}: ${p ? esc(p.n) + ', rated ' + p.ovr : 'empty'}${off ? ', out of position' : ''}${u ? ', ' + u : ''}"><span class="sh">${p ? p.ovr : s.p}${p && (u || off) ? `<span class="fl no">!</span>` : ''}${p && T.cap === p.id ? '<span class="fl">C</span>' : p && T.pen === p.id ? '<span class="fl">P</span>' : ''}</span><span class="nm">${p ? esc(p.n) : 'Empty'}</span></button>`;
    })
    .join('')}</div>`;
}
export function editor(c) {
  setCtx(c);
  const { T, squad, r, col } = c;
  const m = byId();
  const xi = T.xi.map((x) => m.get(x) || null);
  const used = new Set([...T.xi, ...T.bench]);
  const rest = squad.filter((p) => !used.has(p.id)).sort((a, b) => b.ovr - a.ovr);
  const iss = xiIssues(xi, T.formation, (p) => (r ? unavailable(p, r) : ''));
  const row = (p, l) =>
    `<li class="brow ${E.sel === l ? 'sel' : ''} ${canPlay(p) ? '' : 'na'}" data-drop="${l}" data-drag="${l}" data-name="${esc(p.n)}"><span class="grip" title="Drag">${ic.grip}</span><span class="ptag">${p.pos[0]}</span><button class="pick" ${act('loc', l)} aria-pressed="${E.sel === l}"><span class="b">${esc(p.n)}</span><span class="sm muted"> ${p.pos.slice(1).join(', ')}</span>${r && status(p, r) ? `<br><span class="sm bad">${status(p, r)}</span>` : ''}</button>${r ? fitBar(p.fit) : '<span></span>'}${ovr(p.ovr)}</li>`;
  const opts = xi.filter(Boolean).map((p) => [p.id, p.n]);
  const e = E.sel != null ? at(T, E.sel) : null;
  return `<div class="grid g2"><div class="stack"><div class="row"><div class="grow">${sel(
    'form',
    Object.keys(FORMATIONS).map((f) => [f, f]),
    T.formation,
    'Formation',
  )}</div><button class="btn" ${act('auto')}>Pick best team</button></div>
  <p class="sm muted" aria-live="polite">${E.sel != null ? `<b>${esc(e ? m.get(e)?.n : 'Empty place')}</b> selected. Tap where to move or swap.` : 'Drag a player, or tap two places to swap them.'}</p>${pitch(T, m, col, { r })}
  <div class="grid g2" style="grid-template-columns:1fr 1fr"><label class="fld"><span>Captain</span>${sel('cap', opts, T.cap, 'Captain')}</label><label class="fld"><span>Penalty taker</span>${sel('pen', opts, T.pen, 'Penalty taker')}</label></div>
  ${iss.length ? `<div class="note ${iss.some((x) => x.hard) ? 'err' : ''}">${ticks(iss.map((x) => x.t))}</div>` : ''}</div>
  <div class="stack"><div class="card"><h3>Tactics</h3>${tactics(T.tac)}${T.roles ? `<div style="margin-top:14px">${famBox(A.G, T)}</div>` : ''}</div>${roleBox(T, m, E.sel?.[0] === 'x' ? T.xi[+E.sel.slice(1)] : null)}<div class="card"><h3>Bench (${T.bench.length} of 9)</h3><ul>${T.bench.map((x, i) => (m.get(x) ? row(m.get(x), 'b' + i) : '')).join('')}</ul>${T.bench.length < 9 ? `<button class="btn sml" style="width:100%;margin-top:8px" data-drop="bench+" ${act('loc', 'bench+')} ${E.sel ? '' : 'disabled'}>Move selected player to the bench</button>` : ''}</div>
  ${rest.length ? `<div class="card"><h3>Not in the matchday squad</h3><ul>${rest.map((p) => row(p, 'r' + p.id)).join('')}</ul></div>` : ''}</div></div>`;
}
// pointer-based drag so it works the same with touch, pen and mouse
let d = null;
const overEl = (x, y) => document.elementFromPoint(x, y)?.closest('[data-drop]');
document.addEventListener('pointerdown', (e) => {
  const t = e.target.closest?.('[data-drag]');
  if (!t || e.button > 0 || (e.pointerType !== 'mouse' && t.classList.contains('brow') && !e.target.closest('.grip'))) {
    return;
  }
  d = { from: t.dataset.drag, name: t.dataset.name, x: e.clientX, y: e.clientY, id: e.pointerId };
});
document.addEventListener('pointermove', (e) => {
  if (!d || e.pointerId !== d.id) return;
  if (!d.g) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
    d.g = document.createElement('div');
    d.g.className = 'ghost';
    d.g.textContent = d.name;
    document.body.append(d.g);
    getSelection()?.removeAllRanges();
  }
  d.g.style.left = e.clientX + 'px';
  d.g.style.top = e.clientY + 'px';
  const o = overEl(e.clientX, e.clientY);
  if (o !== d.o) {
    d.o?.classList.remove('over');
    o?.classList.add('over');
    d.o = o;
  }
  if (e.clientY < 90) scrollBy(0, -9);
  else if (e.clientY > innerHeight - 90) scrollBy(0, 9);
});
const end = (e) => {
  if (!d || e.pointerId !== d.id) return;
  const x = d;
  d = null;
  if (!x.g) return;
  x.g.remove();
  x.o?.classList.remove('over');
  A.noClick = Date.now() + 80;
  if (e.type === 'pointerup') {
    const o = overEl(e.clientX, e.clientY);
    E.sel = null;
    if (o) swap(x.from, o.dataset.drop);
    render();
  }
};
document.addEventListener('pointerup', end);
document.addEventListener('pointercancel', end);
document.addEventListener('dragstart', (e) => e.preventDefault());
