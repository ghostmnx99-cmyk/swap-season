// The cups on screen: a short summary on the season page, and everything about each cup under Fixtures.
import { A, on, act, esc, render, cb, cname, nm2, date } from './ui.js';
import { YOU, ord } from './season.js';
import { N } from './matchday.js';
import { rows, PHASE, comps, cupName, standing, phaseTable, roundName, rowWinner } from './cups.js';

const other = (f) => (f.h === YOU ? f.a : f.h);
const scoreOf = (f, s) =>
  `${f.sc[s]}–${f.sc[1 - s]}${f.agg ? ` (${f.sc[s] + f.agg[s]}–${f.sc[1 - s] + f.agg[1 - s]} agg)` : ''}${f.pk ? ` (${f.pk[s]}–${f.pk[1 - s]} pens)` : f.et ? ' (extra time)' : ''}`;
/** Where you stand in each cup, on the season page. */
export function cupCard(G) {
  const l = comps(G);
  if (!l.length) return '';
  return `<div class="card"><div class="hd"><h3>Cups</h3><button class="lnk" ${act('cups')}>All matches</button></div><ul class="li">${l
    .map((t) => {
      const due = t.out === undefined && !t.win && rows(t)[t.n];
      return `<li><b>${cupName(t)}</b><br><span class="sm ${t.win === YOU ? 'good' : t.out !== undefined ? 'muted' : ''}">${esc(standing(G, t))}${due ? `, ${t.k === 'po' ? 'next' : `before matchday ${due[0]}`}` : ''}</span></li>`;
    })
    .join('')}</ul></div>`;
}
/** agg: goals from the first leg, when there was one. */
const tie = (x, agg) => {
  const [p, q] = agg || [0, 0];
  const w = x.length > 2 ? rowWinner(x) : null;
  const n = (id) => `<span class="ell ${w && w !== id ? 'muted' : ''}">${nm2(id)}</span>`;
  return `<li class="fx ${x.includes(YOU) ? 'you' : ''}"><span class="row h">${n(x[0])}${cb(x[0], 'bdg s')}</span><span class="sc num">${x.length > 2 ? `${x[2]}–${x[3]}` : 'v'}${agg ? `<small>${x[2] + p}–${x[3] + q} agg</small>` : x[4] !== undefined ? '<small>pens</small>' : ''}</span><span class="row">${cb(x[1], 'bdg s')}${n(x[1])}</span></li>`;
};
const legOf = (t, n, x) => {
  const l = /second leg/.test(rows(t)[n][1]) && t.leg.find((q) => q[1] === x[0]);
  return l && [l[3], l[2]];
};
function mine(G, t) {
  const l = G.cups.fx.filter((f) => f.cup === t.k);
  if (!l.length) return '';
  return `<ul class="sres">${l
    .map((f) => {
      const s = f.h === YOU ? 0 : 1;
      const o = other(f);
      const inner = `<span class="res ${f.sc ? f.rev.res : ''}">${f.sc ? f.rev.res : '–'}</span>${cb(o, 'bdg s')}<span class="grow ell">${nm2(o)} <small class="muted">${roundName(f).replace('League phase, m', 'M')}</small></span><b class="num">${f.sc ? scoreOf(f, s) : date(f.d)}</b>`;
      return `<li>${f.sc ? `<button class="srow" ${act('report', f.i)}>${inner}</button>` : `<div class="srow">${inner}</div>`}</li>`;
    })
    .join('')}</ul>`;
}
const table = (t) =>
  `<div class="tw"><table><thead><tr><th class="t">#</th><th class="t">Club</th><th>P</th><th>GD</th><th>Pts</th></tr></thead><tbody>${phaseTable(
    t,
  )
    .map(
      (x, i) =>
        `<tr class="${x.id === YOU ? 'you' : ''}${i === 15 ? ' cutoff' : ''}"><td class="ps">${i + 1}</td><td class="t"><span class="clb">${cb(x.id, 'bdg s')}<span class="ell">${nm2(x.id)}</span></span></td><td>${x.p}</td><td>${x.gd > 0 ? '+' : ''}${x.gd}</td><td class="b">${x.pts}</td></tr>`,
    )
    .join('')}</tbody></table></div><p class="sm muted" style="margin-top:8px">The top 16 go through.</p>`;
export function cupsView(G) {
  const l = comps(G);
  if (!l.length) {
    return '<div class="card"><p>No cups this season: they had already started when you took over. You will be in them from the start next season.</p></div>';
  }
  return `<div class="stack">${l
    .map((t) => {
      const last = t.hist.length - 1;
      const phase = t.k === 'eu';
      const at = phase && t.tab[YOU]?.[0] ? phaseTable(t).findIndex((x) => x.id === YOU) + 1 : 0;
      return `<section class="card stack"><div class="hd"><h2>${cupName(t)}</h2><b class="${t.win === YOU ? 'good' : 'muted'}">${esc(standing(G, t))}</b></div>${at && t.n < PHASE ? `<p>You are ${ord(at)} in the league phase.</p>` : ''}${mine(G, t)}${t.win && t.win !== YOU ? `<p>Won by <b>${esc(cname(t.win))}</b>.</p>` : ''}${phase ? `<details><summary class="b">League phase table</summary>${table(t)}</details>` : ''}${t.draw?.length ? `<details><summary class="b">${rows(t)[t.n][1]}: the draw</summary><ul>${t.draw.map((x) => tie(x)).join('')}</ul></details>` : ''}${last >= 0 ? `<details><summary class="b">${rows(t)[last][1]}: results</summary><ul>${t.hist[last].map((x) => tie(x, legOf(t, last, x))).join('')}</ul></details>` : ''}</section>`;
    })
    .join(
      '',
    )}<p class="sm muted">The shorter European format, prize money and dates are the game’s own. A few cup opponents, from non-League and from smaller European leagues, have invented players.</p></div>`;
}
/** A finished shootout, kick by kick, for the match report. */
export function shootList(f) {
  const of = (i) =>
    f.so
      .filter((x) => x[0] === i)
      .map(
        ([, p, ok]) =>
          `<li class="row"><span class="pkd ${ok ? 'in' : 'out'}" aria-hidden="true"></span><span class="grow ell">${esc(N(p))}</span><span class="sm ${ok ? 'good' : 'bad'}">${ok ? 'Scored' : 'Missed'}</span></li>`,
      )
      .join('');
  return `<div class="card" style="margin-top:14px"><h3>Penalty shootout, ${f.pk.join('–')}</h3><div class="grid g2"><div><p class="b">${esc(cname(f.h))}</p><ul class="li">${of(0)}</ul></div><div><p class="b">${esc(cname(f.a))}</p><ul class="li">${of(1)}</ul></div></div></div>`;
}
on({
  cups: () => {
    A.tab.main = 'fixtures';
    A.tab.fxm = 'cups';
    render();
    scrollTo(0, 0);
  },
});
