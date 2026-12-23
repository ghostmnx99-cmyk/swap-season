// Shared interface helpers: state, events, dialogs and small components.
import {
  winOpen,
  unavailable,
  avg,
  askingPrice,
  buyCheck,
  sellCheck,
  sellOffer,
  GONE,
  YOU,
  curRound,
} from './season.js';
import { clubBadge, ink, contrast } from './badge.js';
import { face } from './looks.js';
import { POS_NAME } from './team.js';
import { trait, traitName, TRAITS } from './traits.js';
import data from '../data/league.json';
import world from '../data/world.json';
import { setWorld, everyone, lastMd, leagueList } from './world.js';
setWorld(world, data);
export const D = data;
export const A = { screen: 'home', G: null, draft: null, tab: {}, live: null };
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const $ = (s, r = document) => r.querySelector(s);
const H = {};
/** Give buttons something to do. Names are shared by every screen, so a new one must not be taken already. */
export const on = (o) => Object.assign(H, o);
export let render = () => {};
export const setRender = (f) => {
  render = f;
};
export const act = (a, v, extra = '') => `data-act="${a}"${v === undefined ? '' : ` data-v="${esc(v)}"`} ${extra}`;
const fire = (e, attr) => {
  const t = e.target.closest?.(`[${attr}]`);
  if (!t || t.disabled) return;
  const f = H[t.getAttribute(attr)];
  if (f) f(t.dataset.v ?? t.value, t, e);
};
document.addEventListener('click', (e) => {
  if (Date.now() < A.noClick) return;
  fire(e, 'data-act');
});
document.addEventListener('input', (e) => fire(e, 'data-in'));
document.addEventListener('change', (e) => fire(e, 'data-ch'));
export const money = (v) => (v >= 1000 ? `£${(v / 1000).toFixed(2)}bn` : `£${v % 1 ? v.toFixed(1) : v}m`);
export const date = (d, o = { day: 'numeric', month: 'short' }) =>
  new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-GB', o);
const I = (p, f) =>
  `<svg viewBox="0 0 24 24" fill="${f ? 'currentColor' : 'none'}" stroke="${f ? 'none' : 'currentColor'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const ic = {
  hub: I('<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>'),
  team: I('<path d="M8 4 3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>'),
  table: I('<path d="M4 6h16M4 12h16M4 18h16M9 4v16"/>'),
  cal: I('<path d="M4 6h16v14H4zM4 11h16M8 3v5M16 3v5"/>'),
  bars: I('<path d="M5 20v-8M12 20V5M19 20v-5"/>'),
  swap: I('<path d="M4 8h15l-4-4M20 16H5l4 4"/>'),
  tac: I('<path d="M4 4l5 5M9 4 4 9M15 15l5 5M20 15l-5 5M7 20c0-7 9-5 10-14"/>'),
  sub: I('<path d="M7 20V5M3 9l4-4 4 4M17 4v15M13 15l4 4 4-4"/>'),
  horn: I('<path d="M4 10v4h3l9 4V6L7 10zM19 9.500a4 4 0 0 1 0 5M8 14l1 5h3"/>'),
  go: I('<path d="M7 4.500v15l13-7.500z"/>', 1),
  hold: I('<path d="M6 4.500h4.500v15H6zM13.500 4.500H18v15h-4.500z"/>', 1),
  what: I('<circle cx="12" cy="12" r="9"/><path d="M9 9.500a3 3 0 1 1 3 3.500v1M12 17v.01"/>'),
  more: I('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="4"/>'),
  x: I('<path d="M6 6l12 12M18 6 6 18"/>'),
  ok: I('<path d="m4 13 5 5L20 7" stroke-width="3"/>'),
  no: I('<path d="M6 6l12 12M18 6 6 18" stroke-width="3"/>'),
  arr: I('<path d="M4 12h15M13 6l6 6-6 6" stroke-width="2.500"/>'),
  star: I(
    '<path d="M12 3l2.6 5.700 6.200.700-4.600 4.200 1.300 6.100L12 16.600 6.500 19.700l1.300-6.100L3.200 9.400l6.200-.700z"/>',
    1,
  ),
  grip: I('<path d="M4 8h16M4 12h16M4 16h16"/>'),
  cup: I('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4M12 14v4M8 20h8"/>'),
  career: I('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4M12 14v4M8 20h8"/>'),
  snd: I('<path d="M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>'),
  mute: I('<path d="M4 9v6h4l5 4V5L8 9zM17 9.500l5 5M22 9.500l-5 5"/>'),
  sun: I(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  ),
};
export const ticks = (l, good) =>
  `<ul class="tick${good == null ? ' plain' : ''}">${l.map((t) => `<li><span class="${good === true ? 'good' : good === false ? 'bad' : 'warn'}">${good === true ? ic.ok : good === false ? ic.no : ''}</span>${esc(t)}</li>`).join('')}</ul>`;
export const ovr = (n) =>
  `<span class="ov ${n >= 85 ? 'a' : n >= 78 ? 'bb' : ''}" title="Overall rating (estimate)">${n}</span>`;
export const seg = (a, opts, cur, label, mark) =>
  `<div class="seg" role="group" aria-label="${esc(label)}">${opts.map(([v, t]) => `<button ${act(a, v)} aria-pressed="${String(v) === String(cur)}" ${mark !== undefined && String(v) === String(mark) ? 'class="mkd" title="Your scouts suggest this"' : ''}>${esc(t)}</button>`).join('')}</div>`;
export const sel = (a, opts, cur, label, cls = '') =>
  `<select class="${cls}" data-ch="${a}" aria-label="${esc(label)}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
export const formPills = (f) =>
  `<span class="fm">${
    f
      .slice(-5)
      .map((x) => `<b class="${x}">${x}</b>`)
      .join('') || ''
  }</span>`;
export const club = (id) =>
  (A.G && A.G.clubs[id]) ||
  (A.G && A.G.gone && A.G.gone.id === id ? A.G.gone : null) ||
  everyone().clubs.get(id) || { id, name: 'Outside the league', c1: '#667788', c2: '#ffffff' };
export const cb = (id, cls = 'bdg') => clubBadge(club(id), cls);
export const cname = (id) => (id === GONE ? 'Outside the league' : club(id).name);
const SHORT = {
  MCI: 'Man City',
  MUN: 'Man Utd',
  TOT: 'Spurs',
  NFO: 'Nott’m Forest',
  NEW: 'Newcastle',
  COV: 'Coventry',
  IPS: 'Ipswich',
  LEE: 'Leeds',
  HUL: 'Hull',
  CRY: 'Palace',
};
const BRIEF = {
  'Wolverhampton Wanderers': 'Wolves',
  'West Bromwich Albion': 'West Brom',
  'Queens Park Rangers': 'QPR',
  'Sheffield United': 'Sheff Utd',
  'Sheffield Wednesday': 'Sheff Wed',
  'Nottingham Forest': 'Nott’m Forest',
  'Manchester City': 'Man City',
  'Manchester United': 'Man Utd',
  'Preston North End': 'Preston',
};
/** The part of a long name that everyone uses: Peterborough, not Peterborough United. */
const brief = (n) =>
  BRIEF[n] ||
  (n.length > 12
    ? n.replace(
        /^(?!Bristol|Notts)(.{4,}) (United|City|Town|Wanderers|Rovers|Albion|Athletic|County|Argyle|Alexandra|Orient)$/,
        '$1',
      )
    : n);
/** Full name on wide screens, familiar short name on phones. */
export const nm2 = (id) => {
  const n = cname(id);
  const s = SHORT[id] || (id === YOU && !A.G?.take ? n : brief(n));
  return s === n ? esc(n) : `<span class="nmF">${esc(n)}</span><span class="nmS">${esc(s)}</span>`;
};
export const vsBar = (h, a, mid) => {
  const x = club(h);
  const y = club(a);
  return `<div class="vs" style="--h1:${x.c1};--h2:${x.c2};--a1:${y.c1};--a2:${y.c2}"><div class="hm">${cb(h, 'bdg l')}<h2>${esc(x.name)}</h2></div><div class="mid">${mid}</div><div class="aw">${cb(a, 'bdg l')}<h2>${esc(y.name)}</h2></div></div>`;
};
const mixHex = (a, b, t) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const lively = (c) => {
  const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return Math.max(...v) - Math.min(...v) > 50;
};
/** A club's own colour, made lighter or darker only as far as it takes to stand out on the background. */
export function clubColour(c, bg, dark) {
  const l = [c.c1, c.c2].filter(Boolean);
  const seen = l.find((x) => contrast(x, bg) > 3);
  // a navy that would have to turn lilac to be seen on a dark page gives way to the second colour
  let k = l.find((x) => lively(x) && (contrast(x, bg) > 1.45 || !seen)) || seen || l[0];
  for (let i = 0; i < 24 && (contrast(k, bg) < 3.3 || contrast(k, ink(k)) < 4.6); i++) {
    k = mixHex(k, dark ? '#ffffff' : '#000000', 0.08);
  }
  return k;
}
/** The page wears the colours of the club you manage. */
export function paint(c) {
  const e = document.documentElement;
  const dark = e.dataset.theme === 'dark';
  const card = dark ? '#18242e' : '#ffffff';
  const k = clubColour(c || { c1: dark ? '#3aa873' : '#14603d' }, card, dark);
  const side = mixHex('#101d27', clubColour(c || { c1: '#14603d' }, '#ffffff', false), 0.2);
  for (const [n, v] of [
    ['--club', k],
    ['--clubink', ink(k)],
    ['--you', mixHex(card, k, dark ? 0.17 : 0.12)],
    ['--side', side],
    ['--bg', mixHex(dark ? '#0c141b' : '#e9eef1', k, dark ? 0.03 : 0.035)],
  ]) {
    e.style.setProperty(n, v);
  }
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', side);
}
export const pface = (p, cls) => {
  const c = club(p.c === GONE ? p.c0 : p.c);
  return face(p.id, c.c1, c.c2, cls);
};
// dialogs
let dlg = null;
export function dialog(title, body, { onClose, cls = '' } = {}) {
  closeDialog();
  dlg = document.createElement('dialog');
  dlg.className = cls;
  dlg.setAttribute('aria-labelledby', 'dt');
  dlg.innerHTML = `<div class="dh"><h2 id="dt">${esc(title)}</h2><button class="icb" ${act('close')} aria-label="Close">${ic.x}</button></div><div class="db">${body}</div>`;
  document.body.append(dlg);
  const d = dlg;
  d.addEventListener('click', (e) => {
    if (e.target === d) closeDialog();
  });
  d.addEventListener('close', () => {
    d.remove();
    if (dlg === d) dlg = null;
    onClose?.();
  });
  d.showModal();
  return d;
}
export function closeDialog() {
  if (dlg) {
    const d = dlg;
    dlg = null;
    d.close();
  }
}
on({ close: closeDialog });
export const ask = (title, text, yes = 'Continue', danger = false) =>
  new Promise((ok) => {
    let r = false;
    on({
      askYes: () => {
        r = true;
        closeDialog();
      },
    });
    dialog(
      title,
      `<p>${esc(text)}</p><div class="row wrap" style="margin-top:18px"><button class="btn ${danger ? 'dang' : 'p'}" ${act('askYes')}>${esc(yes)}</button><button class="btn" ${act('close')}>Cancel</button></div>`,
      { onClose: () => ok(r) },
    );
  });
let tt;
export function toast(html, ms = 2400) {
  $('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.innerHTML = html;
  (dlg || document.body).append(t);
  clearTimeout(tt);
  if (ms) tt = setTimeout(() => t.remove(), ms);
  return t;
}
// chart tooltip, shared by every [data-tip]
let tip;
const showTip = (e) => {
  const t = e.target.closest?.('[data-tip]');
  if (!t) {
    tip?.remove();
    tip = null;
    return;
  }
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'tip';
    document.body.append(tip);
  }
  tip.textContent = t.dataset.tip;
  const w = tip.offsetWidth;
  tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, e.clientX - w / 2)) + 'px';
  tip.style.top = Math.max(6, e.clientY - tip.offsetHeight - 14) + 'px';
};
document.addEventListener('pointermove', showTip);
document.addEventListener('pointerdown', showTip);
document.addEventListener(
  'scroll',
  () => {
    tip?.remove();
    tip = null;
  },
  true,
);
// player card
export const natAge = (p) =>
  `${p.un?.includes('age') ? 'age not verified' : p.age}${p.un?.includes('nationality') ? '' : ' · ' + esc(p.nat)}`;
export const status = (p, r) => {
  const u = unavailable(p, r);
  if (!u) return '';
  const b = u === 'injured' ? p.hurt : p.sus;
  return `${u === 'injured' ? 'Injured' : 'Suspended'}, ${b > (A.G ? lastMd(A.G) : 38) ? 'out for the season' : 'back matchday ' + b}`;
};
/** The league of a player who is not in yours. */
const lgName = (p) => {
  const k = club(p.c).lg;
  return A.G && !A.G.order.includes(p.c) && k
    ? leagueList()
        .find((x) => x[0] === k)?.[1]
        .replace(/^(Prem|Champ)/, 'the $1')
    : '';
};
on({
  player: (id) => {
    const G = A.G;
    const p = G ? G.players[id] : everyone().players.get(+id) && { ...everyone().players.get(+id) };
    if (!p) return;
    if (!G) p.c0 = p.c;
    const att = [
      ['Attack', p.att],
      ['Midfield', p.mid],
      ['Defence', p.def],
      ['Goalkeeping', p.gk],
      ['Stamina', p.sta],
      ['Injury risk', p.inj],
    ];
    const s = G && !p.far && !p.guest ? p.s : null;
    const st = G && status(p, curRound(G));
    let mk = '';
    if (G && winOpen(G)) {
      if (p.c === YOU) {
        const w = sellCheck(G, p);
        const o = sellOffer(G, p);
        mk = `<button class="btn" ${w ? 'disabled' : ''} ${act('sell', p.id)}>Sell to ${esc(cname(o.to))} for ${money(o.fee)}</button>${w ? `<p class="sm muted">${esc(w)}.</p>` : ''}`;
      } else {
        const w = buyCheck(G, p);
        mk = `<button class="btn p" ${w ? 'disabled' : ''} ${act('buy', p.id)}>Sign for ${money(askingPrice(G, p))}</button>${w ? `<p class="sm muted">${esc(w)}.</p>` : ''}`;
      }
    }
    dialog(
      p.f || p.n,
      `<div class="row wrap">${pface(p, 'face l')}<div class="grow"><p class="b row" style="gap:6px">${cb(p.c === GONE ? p.c0 : p.c, 'bdg s')}${esc(cname(p.c))}</p><p class="muted">${p.pos.map((x) => POS_NAME[x]).join(', ')}</p><p class="muted">${natAge(p)}</p>${lgName(p) ? `<p class="muted">Plays in ${esc(lgName(p))}</p>` : ''}${trait(p) ? `<p style="margin-top:6px"><span class="trait">${traitName(p)}</span></p>` : ''}</div><div style="text-align:center">${ovr(p.ovr)}<p class="b num">${money(p.val)}</p></div></div>
  ${st ? `<p class="note err" style="margin-top:14px">${esc(st)}.</p>` : ''}<div style="margin-top:14px">${att.map(([n, v]) => `<div class="att"><span>${n}</span><span class="meter"><i style="width:${v}%"></i></span><b class="num">${v}</b></div>`).join('')}</div>
  <p class="sm muted" style="margin-top:10px">Ratings, positions and value are this game’s estimates, not official figures.${trait(p) ? ` <b>${traitName(p)}:</b> ${TRAITS[trait(p)][1]}` : ''}${p.un ? ` Not verified: ${p.un.join(', ')}.` : ''}</p>
  ${G && A.scoutSays?.(p) ? `<p class="note" style="margin-top:12px"><b>Your scouts:</b> ${A.scoutSays(p)}</p>` : ''}${s ? `<div class="tw" style="margin-top:14px"><table><thead><tr><th>Mins</th><th>Goals</th><th>Assists</th><th>Clean sheets</th><th>Yellow</th><th>Red</th><th>Avg rating</th></tr></thead><tbody><tr><td>${s.min}</td><td>${s.g}</td><td>${s.a}</td><td>${s.cs}</td><td>${s.y}</td><td>${s.r}</td><td>${s.rn ? avg(p).toFixed(2) : '–'}</td></tr></tbody></table></div>${p.cu ? `<p class="sm muted" style="margin-top:6px">In the cups: ${p.cu.n} match${p.cu.n > 1 ? 'es' : ''}, ${p.cu.g} goal${p.cu.g === 1 ? '' : 's'}, ${p.cu.a} assist${p.cu.a === 1 ? '' : 's'}.</p>` : ''}` : ''}${G && p.c === YOU ? `<div class="card" style="margin-top:14px"><div class="att"><span>Morale</span><span class="meter"><i class="${p.mor < 40 ? 'over' : ''}" style="width:${p.mor}%"></i></span><b class="num">${p.mor}</b></div><div class="att"><span>Fitness</span><span class="meter"><i style="width:${p.fit}%"></i></span><b class="num">${p.fit}</b></div><p class="sm" style="margin-top:8px">${p.pot > p.ovr + 1 ? `Coaches think he could reach about <b>${p.pot}</b>. Regular matches speed that up.` : p.age >= 32 ? 'Past his peak. His ratings will slowly drop.' : 'Close to his best level.'}</p><p class="sm" style="margin-top:6px">${A.friends?.(p) || ''}</p></div>` : ''}${G && p.c === YOU && A.playerTalk ? A.playerTalk(p) : ''}${G && A.playerShots ? A.playerShots(p) : ''}${mk ? `<div class="stack" style="margin-top:16px">${mk}</div>` : ''}`,
    );
  },
});
export const pbtn = (p, t) => `<button class="pn ell" ${act('player', p.id)}>${esc(t || p.n)}</button>`;
