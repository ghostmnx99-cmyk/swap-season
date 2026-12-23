// Table, fixtures, statistics and the team page.
import {
  A,
  on,
  act,
  esc,
  render,
  seg,
  sel,
  ovr,
  cb,
  cname,
  nm2,
  date,
  money,
  formPills,
  pbtn,
  dialog,
  status,
  natAge,
} from './ui.js';
import { DIV, PLAYABLE, LEAGUES, divKey, divTable, leagueOf, lastMd } from './world.js';
import { YOU, GONE, squadOf, table, zone, ord, leaders, avg, unavailable, curRound, roundFx } from './season.js';
import { POS } from './team.js';
import { editor } from './editor.js';
import { teamCtx } from './matchday.js';
import { trainCard, moral } from './careerview.js';
import { shotsBox } from './viz.js';
import { posChart, record } from './hub.js';
import { cupsView } from './cupview.js';
import { cupName, cupOf } from './cups.js';
import { setPieceView } from './setview.js';
import { dressingRoom } from './roomview.js';

A.playerShots = (p) => {
  const n = [...A.G.fx, ...(A.G.cups?.fx || [])].reduce(
    (t, f) => t + (f.sh ? f.sh.filter((h) => h.p === p.id).length : 0),
    0,
  );
  return n
    ? `<details class="card" style="margin-top:14px"><summary class="b">Shot map from your matches (${n})</summary><div style="margin-top:12px">${shotsBox('p' + p.id)}</div></details>`
    : '';
};
export const tab = (k, d) => A.tab[k] || d;
export const tabs = (k, l, cur) =>
  `<div class="tabs">${l.map(([v, t]) => `<button ${act('sub', v)} data-k="${k}" ${v === cur ? 'aria-current="true"' : ''}>${t}</button>`).join('')}</div>`;
on({
  sub: (v, el) => {
    A.tab[el.dataset.k] = v;
    render();
  },
});
export const clubCell = (id) =>
  `<span class="clb">${cb(id, 'bdg s')}<button class="ell" ${act('club', id)}>${nm2(id)}</button></span>`;
on({
  club: (id) => {
    const G = A.G;
    const c = G.clubs[id];
    if (!c) return;
    const sq = squadOf(G, id)
      .slice()
      .sort((a, b) => POS.indexOf(a.pos[0]) - POS.indexOf(b.pos[0]) || b.ovr - a.ovr);
    const k = leagueOf(G, id);
    const t = (DIV[k] && G.w ? divTable(G, k) : table(G)).find((x) => x.id === id);
    dialog(
      c.name,
      `<div class="row">${cb(id, 'bdg l')}<div><p>${esc(c.std)}</p>${/^their /.test(c.mgr || 'their ') ? '' : `<p class="muted">Manager: ${esc(c.mgr)}</p>`}<p class="muted">${[k && k !== divKey(G) ? LEAGUES[k] : '', t ? (t.p ? `${ord(t.pos)}, ${t.pts} points` : 'Season not started') : ''].filter(Boolean).join(': ')}</p></div></div><ul style="margin-top:14px">${sq.map((p) => `<li class="pl"><span class="ptag">${p.pos[0]}</span><div class="grow">${pbtn(p)}<div class="sm muted">${natAge(p)}${!p.far && status(p, curRound(G)) ? ` · <span class="bad">${status(p, curRound(G))}</span>` : ''}</div></div>${ovr(p.ovr)}<span class="sm num">${money(p.val)}</span></li>`).join('')}</ul>`,
    );
  },
});
// --- table, fixtures, stats ----------------------------------------------
export function tableView() {
  const G = A.G;
  const k = tab('tdiv', divKey(G));
  const own = k === divKey(G);
  const d = DIV[k];
  const v = own ? tab('ven', '') : '';
  const T = own ? table(G, 99, v) : divTable(G, k);
  const N = d.size;
  const key = d.up
    ? [
        ['#1c9e7a', `Promoted (1–${d.up})`],
        ['#f08c1c', `Play-offs (${d.up + 1}–${d.po})`],
        ['#d5433f', `Relegation (${N - d.drop + 1}–${N})`],
      ]
    : [
        ['#2370cd', 'Champions League (1–4)'],
        ['#f08c1c', 'Europa League (5–6)'],
        ['#1c9e7a', 'Conference League (7)'],
        ['#d5433f', 'Relegation (18–20)'],
      ];
  return `<div class="stack"><div class="hd"><h1>Table</h1>${
    own
      ? `<div style="min-width:240px">${seg(
          'ven',
          [
            ['', 'All'],
            ['h', 'Home'],
            ['a', 'Away'],
          ],
          v,
          'Matches counted',
        )}</div>`
      : ''
  }</div>${tabs(
    'tdiv',
    PLAYABLE.map((x) => [x, LEAGUES[x]]),
    k,
  )}<div class="card tw" style="padding:8px 10px"><table><thead><tr><th class="t">#</th><th class="t">Club</th><th>P</th><th class="hs">W</th><th class="hs">D</th><th class="hs">L</th><th class="hs">GF</th><th class="hs">GA</th><th>GD</th><th>Pts</th><th class="t">Form</th></tr></thead><tbody>${T.map((t) => `<tr class="${t.id === YOU ? 'you ' : ''}${v ? '' : 'z-' + zone(t.pos, d)}"><td class="ps">${t.pos}</td><td class="t" style="max-width:0;width:100%;min-width:132px">${clubCell(t.id)}</td><td>${t.p}</td><td class="hs">${t.w}</td><td class="hs">${t.d}</td><td class="hs">${t.l}</td><td class="hs">${t.gf}</td><td class="hs">${t.ga}</td><td>${t.gd > 0 ? '+' : ''}${t.gd}</td><td class="b">${t.pts}</td><td class="t">${formPills(t.form)}</td></tr>`).join('')}</tbody></table></div>
  <div class="key">${key.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div><p class="sm muted">Level on points: goal difference, then goals scored, then head-to-head points, then head-to-head away goals. ${d.up ? 'The top two go up. The play-offs decide the third place.' : 'Sixth and seventh place assume the domestic cups are won by clubs already in Europe.'}${!own ? (G.w.res[k].real ? ' Results up to 22 December are real. Later ones are worked out from the strength of the squads.' : ' Results here are worked out from the strength of the squads.') : ''}${own && G.start === 'today' && !G.inherit ? ` You started on 0, so results ${esc(G.gone.name)} had before the swap count only for their opponents.` : ''}</p>${own ? posChart(G) : ''}</div>`;
}
on({
  ven: (v) => {
    A.tab.ven = v;
    render();
  },
  fxr: (v) => {
    A.tab.fxr = Math.max(1, Math.min(lastMd(A.G), +v));
    render();
  },
  fxm: (v) => {
    A.tab.fxm = v;
    render();
  },
});
const fxRow = (f) =>
  `<li><button class="fx ${f.h === YOU || f.a === YOU ? 'you' : ''}" ${f.sc ? act('report', f.i) : 'disabled style="cursor:default"'} ><span class="row h"><span class="ell">${nm2(f.h)}</span>${cb(f.h, 'bdg s')}</span><span class="sc num">${f.sc ? f.sc.join('–') : `<span class="sm">${f.d.slice(11, 16)}</span>`}</span><span class="row">${cb(f.a, 'bdg s')}<span class="ell">${nm2(f.a)}</span></span></button></li>`;
export function fixturesView() {
  const G = A.G;
  const m = tab('fxm', 'round');
  const r = +tab('fxr', curRound(G));
  let b;
  if (m === 'cups') b = cupsView(G);
  else if (m === 'mine') {
    b = `<div class="card"><ul>${[...(G.cups?.fx || []), ...G.fx]
      .filter((f) => f.h === YOU || f.a === YOU)
      .sort((x, y) => (x.d < y.d ? -1 : 1))
      .map(
        (f) =>
          `<li class="row" style="gap:6px"><span class="sm muted" style="width:74px">${date(f.d)}${f.cup ? `<br><b>${cupName(cupOf(G, f)).replace(' League', '').replace('Champions', 'Champs')}</b>` : ''}</span><ul class="grow" style="min-width:0">${fxRow(f)}</ul></li>`,
      )
      .join('')}</ul></div>`;
  } else {
    const l = roundFx(G, r);
    const by = {};
    l.slice()
      .sort((a, x) => (a.d < x.d ? -1 : 1))
      .forEach((f) => (by[f.d.slice(0, 10)] ||= []).push(f));
    b = `<div class="row"><button class="btn" ${act('fxr', r - 1)} ${r < 2 ? 'disabled' : ''}>Earlier</button><div class="grow">${sel(
      'fxr',
      Array.from({ length: lastMd(G) }, (_, i) => [i + 1, `Matchday ${i + 1}`]),
      r,
      'Matchday',
    )}</div><button class="btn" ${act('fxr', r + 1)} ${r >= lastMd(G) ? 'disabled' : ''}>Later</button></div><div class="card">${Object.keys(
      by,
    )
      .map(
        (d) =>
          `<h3 style="margin:10px 0 4px">${date(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h3><ul>${by[d].map(fxRow).join('')}</ul>`,
      )
      .join('')}</div>`;
  }
  return `<div class="stack"><div class="hd"><h1>Fixtures</h1><div style="min-width:240px">${seg(
    'fxm',
    [
      ['round', 'By matchday'],
      ['mine', 'Your club'],
      ['cups', 'Cups'],
    ],
    m,
    'Show',
  )}</div></div>${b}<p class="sm muted">Tap a played match for the report. Later dates may move in real life.</p></div>`;
}
export function statsView() {
  const G = A.G;
  const k = tab('st', 'g');
  const r = curRound(G);
  const L = {
    g: 'Goals',
    a: 'Assists',
    cs: 'Clean sheets',
    avg: 'Ratings',
    y: 'Cards',
    out: 'Injuries and bans',
    you: 'Your squad',
    map: 'Shot map',
  };
  let b;
  if (k === 'map') b = shotsBox('season');
  else if (k === 'out') {
    const l = G.plist
      .filter((p) => p.c !== GONE && unavailable(p, r))
      .sort((a, x) => (x.c === YOU) - (a.c === YOU) || x.ovr - a.ovr);
    b = `<ul>${l.map((p) => `<li class="pl ${p.c === YOU ? 'sel' : ''}">${cb(p.c)}<div class="grow">${pbtn(p)}<div class="sm muted">${esc(cname(p.c))}</div></div><span class="sm" style="text-align:right;white-space:normal;max-width:140px">${status(p, r)}</span>${ovr(p.ovr)}</li>`).join('') || '<li>Everyone is available.</li>'}</ul>`;
  } else {
    const l =
      k === 'you'
        ? squadOf(G, YOU)
            .slice()
            .sort((a, x) => x.s.min - a.s.min)
        : k === 'y'
          ? G.plist
              .filter((p) => p.c !== GONE && p.s.y + p.s.r)
              .sort((a, x) => x.s.y + x.s.r * 3 - a.s.y - a.s.r * 3)
              .slice(0, 30)
          : leaders(G, k, 30, k === 'cs' ? (p) => p.pos[0] === 'GK' : undefined);
    const C =
      k === 'you'
        ? [
            ['Mins', (p) => p.s.min],
            ['G', (p) => p.s.g],
            ['A', (p) => p.s.a],
            ['Rating', (p) => (p.s.rn ? avg(p).toFixed(2) : '–')],
            ['Mood', (p) => moral(p.mor)],
            ['Fit', (p) => p.fit + '%'],
          ]
        : k === 'y'
          ? [
              ['Yellow', (p) => p.s.y],
              ['Red', (p) => p.s.r],
            ]
          : [
              ['Mins', (p) => p.s.min],
              [L[k] === 'Ratings' ? 'Average' : L[k], (p) => (k === 'avg' ? avg(p).toFixed(2) : p.s[k])],
            ];
    b = l.length
      ? `<div class="tw"><table><thead><tr><th class="t">Player</th>${C.map((c) => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${l.map((p) => `<tr class="${p.c === YOU && k !== 'you' ? 'you' : ''}"><td class="t"><span class="clb">${cb(p.c, 'bdg s')}${pbtn(p)}</span></td>${C.map((c, i) => `<td class="${i === C.length - 1 ? 'b' : ''}">${c[1](p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
      : '<p class="muted">Nothing yet. Play some matches first.</p>';
  }
  return `<div class="stack"><h1>Stats</h1>${tabs('st', Object.entries(L), k)}<div class="card">${b}</div>${k === 'map' ? '<p class="sm muted">Every shot from the matches you have managed. Tap one for details.</p>' : ''}${G.start === 'today' ? '<p class="sm muted">Goals, assists, minutes and cards include each player’s real season up to 21 December. Ratings count only matches played in the game.</p>' : ''}</div>`;
}
export function teamView() {
  const G = A.G;
  const k = tab('team', 'team');
  const body =
    k === 'set'
      ? setPieceView(G)
      : k === 'room'
        ? dressingRoom(G)
        : `${trainCard(G)}${editor(teamCtx(G))}${G.fx.filter((x) => x.rev).length > 2 ? `<details class="card"><summary class="b">Your record with each tactic</summary><div style="margin-top:10px">${record(G)}</div></details>` : ''}`;
  return `<div class="stack"><h1>Your team</h1>${tabs(
    'team',
    [
      ['team', 'Team and tactics'],
      ['set', 'Set pieces'],
      ['room', 'Dressing room'],
    ],
    k,
  )}${body}</div>`;
}
