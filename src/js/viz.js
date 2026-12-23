// Match pictures: shot maps, goal-mouth view, momentum and expected-goals charts.
import { fxAt, cupName, cupOf } from './cups.js';
import { swing } from './momentum.js';
import { A, on, act, esc, cname } from './ui.js';
import { YOU } from './season.js';
import { dist } from './achievements.js';
const N = (id) => A.G.players[id]?.n || 'A former player';
/** Minutes as people say them. Extra time is stored as 190 to 220 so that it is never confused with stoppage time. */
export const mn = (m) => (m >= 190 ? m - 100 : m > 90 ? `90+${m - 90}` : m) + "'";
/** A minute from a stored event, where stoppage time is written as 90.03. */
export const fromRec = (m) => (m > 90 && m < 190 ? 90 + Math.round((m - 90) * 100) : m);
/** Where a minute falls on a graph that runs from the first whistle to the last. et: minutes played before extra time. */
export const along = (m, et) => (m >= 190 && et ? et + m - 190 : m);
const FOOT = { l: 'left foot', r: 'right foot', h: 'header' };
const OUT = { goal: 'Goal', save: 'Saved', block: 'Blocked', wide: 'Wide', over: 'Over the bar', post: 'Hit the post' };
export const yards = (l) => Math.max(1, Math.round(dist(l)));
/** Plain words for where a shot went in. */
export const corner = (l) =>
  `${l.gz > 0.6 ? 'top' : l.gz < 0.3 ? 'bottom' : 'middle'} ${Math.abs(l.gx) < 0.3 ? 'centre' : l.gx < 0 ? 'left' : 'right'}`;
const st = { key: null, team: null, sel: null, goals: false };
function source(key) {
  const G = A.G;
  const k = String(key);
  const mine = () =>
    [...G.fx, ...(G.cups?.fx || [])]
      .filter((f) => f.sh)
      .flatMap((f) => f.sh.map((h) => ({ ...h, us: h.s === (f.h === YOU ? 0 : 1), f })));
  if (k === 'season') {
    const l = mine();
    return {
      teams: [
        ['us', 'Your shots'],
        ['them', 'Shots against you'],
      ],
      get: (t) => l.filter((h) => h.us === (t === 'us')),
      many: true,
    };
  }
  if (k[0] === 'p') {
    const l = mine().filter((h) => h.p === +k.slice(1));
    return { teams: null, get: () => l, many: true };
  }
  const f = fxAt(G, +k);
  const L = A.live?.f === f && A.live.stage !== 'end' ? A.live : null;
  const sh = L
    ? L.M.sh.slice(0, L.shown ?? undefined)
    : f.sh || (f.ev || []).filter((e) => e[0] === 'goal' && e[6]).map((e) => e[6]);
  return {
    teams: [
      ['0', cname(f.h)],
      ['1', cname(f.a)],
    ],
    get: (t) => sh.filter((h) => h.s === +t),
    only: !L && !f.sh,
  };
}
const P = (l) => [l.x * 0.68, 2 + l.y];
function goalMouth(l) {
  if (l.o === 'block') return '<p class="sm muted">Blocked before it reached the goal.</p>';
  const X = 50 + l.gx * 36.6;
  const Y = 34 - l.gz * 24.4;
  return `<svg class="gm" viewBox="0 0 100 40" role="img" aria-label="${esc(OUT[l.o])}, ${corner(l)}"><g stroke="var(--line)" stroke-width=".4">${Array.from({ length: 13 }, (_, i) => `<path d="M${13.4 + i * 6.1} 9.600V34"/>`).join('')}${[14, 19, 24, 29].map((y) => `<path d="M13.400 ${y}H86.600"/>`).join('')}</g><path d="M13.400 34V9.600H86.600V34" fill="none" stroke="var(--ink)" stroke-width="1.600"/><path d="M0 34.500h100" stroke="var(--ink3)" stroke-width=".6"/><circle class="pop" cx="${X.toFixed(1)}" cy="${Math.max(3, Y).toFixed(1)}" r="2.500" fill="${l.o === 'goal' ? '#ffb81c' : 'var(--card)'}" stroke="var(--ink)" stroke-width="1"/></svg>`;
}
const listOf = (f) => f.sh || (f.ev || []).filter((e) => e[0] === 'goal' && e[6]).map((e) => e[6]);
A.shotAt = (f, k) => listOf(f)[k];
const clipBtn = (key, h) => {
  const f = h.f || fxAt(A.G, +key);
  if (!f?.lu) return '';
  const k = listOf(f).findIndex((x) => x.m === h.m && x.p === h.p && x.x === h.x && x.s === h.s);
  return k < 0
    ? ''
    : `<button class="btn p sml" style="width:100%;margin-top:10px" ${act('clip', `${f.i}|${k}`)}>Watch the clip</button>`;
};
function inner(key) {
  const S = source(key);
  if (st.key !== String(key)) {
    Object.assign(st, {
      key: String(key),
      sel: null,
      goals: false,
      team: String(key) === 'season' ? 'us' : S.teams ? (fxAt(A.G, +key)?.a === YOU ? '1' : '0') : null,
    });
  }
  let l = S.get(st.team);
  if (st.goals) l = l.filter((h) => h.o === 'goal');
  const h = l[st.sel];
  const goals = l.filter((x) => x.o === 'goal').length;
  const xg = l.reduce((a, b) => a + b.g, 0);
  const i = st.sel ?? -1;
  const dot = (x, k) => {
    const [cx, cy] = P(x);
    const r = 0.95 + Math.sqrt(x.g) * 1.9;
    const on2 = x.o === 'goal' || x.o === 'save';
    return `<g ${act('shot', k)} data-key="${esc(key)}" class="sd" data-tip="${esc(`${mn(x.m)} ${N(x.p)}: ${OUT[x.o]}, ${x.g.toFixed(2)} xG`)}"><circle cx="${cx}" cy="${cy}" r="2.800" fill="transparent"/><circle cx="${cx}" cy="${cy}" r="${r.toFixed(2)}" fill="${x.o === 'goal' ? '#ffb81c' : on2 ? '#8ec5ff' : 'rgba(255,255,255,.12)'}" stroke="${on2 ? '#0e131c' : '#fff'}" stroke-width="${st.sel === k ? 0.1 : 0.32}"/>${st.sel === k ? `<circle cx="${cx}" cy="${cy}" r="${(r + 0.9).toFixed(2)}" fill="none" stroke="#fff" stroke-width=".55"/>` : ''}</g>`;
  };
  let path = '';
  if (h) {
    const [x, y] = P(h);
    const gx = 34 + h.gx * 3.66;
    const end =
      h.o === 'block' ? [x + (gx - x) * 0.3, y + (2 - y) * 0.3] : [gx, h.o === 'wide' || h.o === 'over' ? 0.4 : 1.6];
    path = `${h.ax != null ? `<path class="ln a" pathLength="1" d="M${h.ax * 0.68} ${2 + h.ay}L${x} ${y}" stroke="#fff" stroke-width=".45" opacity=".85"/><circle cx="${h.ax * 0.68}" cy="${2 + h.ay}" r=".9" fill="#fff"/>` : ''}<path class="ln" pathLength="1" d="M${x} ${y}L${end[0]} ${end[1]}" stroke="#ffb81c" stroke-width=".7"/>`;
  }
  const dF = [...l].map((x, k) => k).sort((a, b) => l[b].g - l[a].g);
  return `${S.teams ? `<div class="seg" role="group" aria-label="Whose shots">${S.teams.map(([v, t]) => `<button ${act('shT', v)} data-key="${esc(key)}" aria-pressed="${st.team === v}" class="ell">${esc(t)}</button>`).join('')}</div>` : ''}
  <div class="hd" style="margin:10px 0"><p class="sm num">${l.length} ${S.only ? 'goal' : 'shot'}${l.length === 1 ? '' : 's'}${S.only ? '' : `, ${goals} goal${goals === 1 ? '' : 's'}, ${xg.toFixed(2)} xG`}</p>${S.many ? `<button class="btn sml" ${act('shG')} data-key="${esc(key)}" aria-pressed="${st.goals}">${st.goals ? 'Show all shots' : 'Goals only'}</button>` : ''}</div>
  <svg class="smap" viewBox="0 0 68 42" role="group" aria-label="Shot map. The goal is at the top."><rect width="68" height="42" fill="var(--turf)"/>${[0, 2, 4].map((k) => `<rect y="${2 + k * 8}" width="68" height="8" fill="var(--turf2)"/>`).join('')}<g fill="none" stroke="rgba(255,255,255,.55)" stroke-width=".25"><path d="M0 2h68M13.840 2v16.500h40.320V2M24.840 2v5.500h18.320V2M26.700 18.500a9.150 9.150 0 0 0 14.600 0"/><path d="M30.340 2V.5h7.320V2" stroke="#fff" stroke-width=".5"/></g><circle cx="34" cy="13" r=".3" fill="#fff"/>${path}${dF.map((k) => dot(l[k], k)).join('')}</svg>
  <div class="key" style="margin-top:8px"><span><i style="background:#ffb81c;border-radius:50%"></i>Goal</span>${S.only ? '' : '<span><i style="background:#8ec5ff;border-radius:50%"></i>Saved</span><span><i style="border:1.500px solid var(--ink3);border-radius:50%"></i>Off target or blocked</span><span>Bigger dot, better chance</span>'}</div>
  ${l.length ? `<div class="shd" aria-live="polite">${h ? `<div class="grow"><p class="b">${mn(h.m)} ${esc(N(h.p))}: ${OUT[h.o].toLowerCase()}</p><p class="sm muted">${h.f ? `${h.f.cup ? cupName(cupOf(A.G, h.f)) : `Matchday ${h.f.r}`} against ${esc(cname(h.f.h === YOU ? h.f.a : h.f.h))}. ` : ''}${h.k === 'pen' ? 'Penalty' : `${yards(h)} yards, ${FOOT[h.b]}`}, ${h.g.toFixed(2)} xG${h.a ? `. ${h.o === 'goal' ? 'Assist' : 'Set up'} by ${esc(N(h.a))}` : ''}.${h.o === 'goal' ? ` Into the ${corner(h)}.` : ''}</p>${goalMouth(h)}${clipBtn(key, h)}</div>` : '<p class="sm muted grow">Tap a dot to see the shot, or step through them.</p>'}<div class="row"><button class="btn sml" ${act('shot', (i - 1 + l.length) % l.length)} data-key="${esc(key)}">Previous</button><button class="btn sml" ${act('shot', (i + 1) % l.length)} data-key="${esc(key)}">Next shot</button></div></div>` : '<p class="muted" style="margin-top:10px">No shots yet.</p>'}`;
}
export const shotsBox = (key) => `<div class="shots" data-shots="${esc(key)}">${inner(key)}</div>`;
export const shotsInner = inner;
export const openShot = (key, team, sel) =>
  Object.assign(st, { key: String(key), team: String(team), sel, goals: false });
const redraw = (key) =>
  document.querySelectorAll('[data-shots]').forEach((e) => {
    if (e.dataset.shots === key) {
      const a = document.activeElement;
      const k = a && e.contains(a) ? a.textContent : '';
      e.innerHTML = inner(key);
      if (k) [...e.querySelectorAll('button')].find((b) => b.textContent === k)?.focus({ preventScroll: true });
    }
  });
const claim = (el) => {
  if (st.key !== el.dataset.key) inner(el.dataset.key);
};
on({
  shot: (v, el) => {
    claim(el);
    st.sel = +v;
    redraw(el.dataset.key);
  },
  shT: (v, el) => {
    claim(el);
    st.team = v;
    st.sel = null;
    redraw(el.dataset.key);
  },
  shG: (_, el) => {
    claim(el);
    st.goals = !st.goals;
    st.sel = null;
    redraw(el.dataset.key);
  },
});
/** Momentum by minute: above the line is the home side. */
export function momentum(mo, s, evs, names) {
  if (!mo?.length) return '';
  const n = Math.max(95, mo.length);
  const w = 360;
  const h = 96;
  const bw = w / n;
  const m = h / 2;
  return `<svg class="chart" viewBox="0 0 ${w} ${h + 16}" role="img" aria-label="Momentum by minute. ${esc(names[0])} above the line, ${esc(names[1])} below."><path d="M0 ${m}H${w}" stroke="var(--ink3)" stroke-width=".7"/><path d="M${bw * 45} 0V${h}" stroke="var(--line)"/>${mo.map((v, i) => `<rect x="${(i * bw + 0.4).toFixed(1)}" width="${(bw - 0.8).toFixed(1)}" y="${(v > 0 ? m - v * 42 : m).toFixed(1)}" height="${Math.max(0.8, Math.abs(v) * 42).toFixed(1)}" rx=".8" fill="${v > 0 === (s !== 1) ? 'var(--club)' : 'var(--opp)'}" data-tip="${mn(i + 1)} ${esc(v > 0 ? names[0] : names[1])} on top"/>`).join('')}${evs.map((e) => `<g data-tip="${esc(`${mn(e.mm ?? e.m)} ${e.t}`)}"><circle cx="${(Math.min(e.m, n) - 0.5) * bw}" cy="${e.s ? h - 6 : 6}" r="5" fill="var(--card)" stroke="var(--ink)" stroke-width="1.500"/><circle cx="${(Math.min(e.m, n) - 0.5) * bw}" cy="${e.s ? h - 6 : 6}" r="1.800" fill="var(--ink)"/></g>`).join('')}${[
    [1, "1'"],
    [45, 'Half-time'],
    [90, "90'"],
  ]
    .map(
      ([k, t]) =>
        `<text x="${k === 1 ? 0 : k * bw}" y="${h + 13}" text-anchor="${k === 1 ? 'start' : k > 60 ? 'end' : 'middle'}">${t}</text>`,
    )
    .join('')}</svg>`;
}
/** Running expected goals for both sides. */
export function xgRace(sh, end, s, names) {
  const w = 360;
  const h = 120;
  const top = Math.max(1, ...[0, 1].map((i) => sh.filter((x) => x.s === i).reduce((a, b) => a + b.g, 0))) * 1.1;
  const X = (m) => 24 + (Math.min(m, end) / end) * (w - 66);
  const Y = (v) => h - (v / top) * (h - 10);
  const line = (i) => {
    let v = 0;
    let d = `M${X(0)} ${Y(0)}`;
    const g = [];
    for (const x of sh.filter((q) => q.s === i)) {
      d += `H${X(x.m).toFixed(1)}`;
      v += x.g;
      d += `V${Y(v).toFixed(1)}`;
      if (x.o === 'goal') {
        g.push(
          `<circle cx="${X(x.m).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="4.500" fill="${col(i)}" stroke="var(--card)" stroke-width="2" data-tip="${esc(`${mn(x.mm ?? x.m)} goal: ${N(x.p)}`)}"/>`,
        );
      }
    }
    return { v, h: `<path d="${d}H${X(end)}" fill="none" stroke="${col(i)}" stroke-width="2"/>${g.join('')}` };
  };
  const col = (i) => (i === (s === 1 ? 1 : 0) ? 'var(--club)' : 'var(--opp)');
  const a = line(0);
  const b = line(1);
  const close = Math.abs(Y(a.v) - Y(b.v)) < 14;
  const off = (x, y) => (close ? (x.v >= y.v ? -5 : 11) : 4);
  const t = top > 2.4 ? 1 : 0.5;
  return `<svg class="chart" viewBox="0 0 ${w} ${h + 18}" role="img" aria-label="Expected goals over the match: ${esc(names[0])} ${a.v.toFixed(2)}, ${esc(names[1])} ${b.v.toFixed(2)}">${Array.from(
    { length: Math.floor(top / t) + 1 },
    (_, i) => i * t,
  )
    .map(
      (v) =>
        `<path d="M24 ${Y(v)}H${w - 42}" stroke="var(--line)"/><text x="18" y="${Y(v) + 4}" text-anchor="end">${v % 1 ? v.toFixed(1) : v}</text>`,
    )
    .join(
      '',
    )}${b.h}${a.h}<text class="b" x="${w - 38}" y="${Y(a.v) + off(a, b)}">${a.v.toFixed(2)}</text><text class="b" x="${w - 38}" y="${Y(b.v) + (close ? (off(a, b) < 0 ? 11 : -5) : 4)}">${b.v.toFixed(2)}</text><text x="24" y="${h + 15}">0'</text>${end > 65 ? `<text x="${X(45)}" y="${h + 15}" text-anchor="middle">Half-time</text>` : ''}<text x="${w - 42}" y="${h + 15}" text-anchor="end">${end > 90 ? 'Full time' : mn(Math.round(end))}</text></svg>`;
}
export function flow(mo, sh, end, s, names, evs, et) {
  if (!mo?.length) return '';
  const flat = (l) => (et ? l.map((x) => ({ ...x, m: along(x.m, et), mm: x.m })) : l);
  sh = flat(sh || []);
  evs = flat(evs);
  const y = s === 1 ? 1 : 0;
  const key = `<div class="key"><span><i style="background:var(--club)"></i>${esc(names[y])}</span><span><i style="background:var(--opp)"></i>${esc(names[1 - y])}</span></div>`;
  return `<h3>Momentum</h3>${key}${momentum(
    swing(
      mo,
      sh,
      evs.filter((e) => e.t.startsWith('goal')),
    ),
    s,
    evs,
    names,
  )}<h3 style="margin-top:18px">Expected goals over time</h3>${xgRace(sh, end, s, names)}`;
}
