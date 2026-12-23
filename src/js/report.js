// After the match: what worked, what did not, and the full numbers.
import { A, on, act, esc, cname, vsBar, ticks, dialog, pbtn } from './ui.js';
import { YOU } from './season.js';
import { shotsBox, flow, mn, fromRec } from './viz.js';
import { fxAt, cupOf, cupName, roundName } from './cups.js';
import { shootList } from './cupview.js';
import { mgReview } from './dugout.js';
import { N } from './matchday.js';
import { pressCard } from './arcview.js';
import { missionResult } from './rescueview.js';

export const cmp = (l, a, b, s, f = (x) => x) =>
  `<div class="cmp"><b class="num">${f(a)}</b><span>${l}</span><b class="num">${f(b)}</b><span class="br"><i class="${s === 0 ? 'me' : ''}" style="flex:${a || 0.02}"></i><i class="${s === 1 ? 'me' : ''}" style="flex:${b || 0.02}"></i></span></div>`;
// --- after the match -----------------------------------------------------
const rated = (G, f, i) =>
  `<table><thead><tr><th class="t">${esc(cname(i ? f.a : f.h))}</th><th>Mins</th><th>Rating</th></tr></thead><tbody>${f.lu[
    i
  ]
    .map(([id, sl, min, rt, sub]) => {
      const ev = f.ev.filter((e) => e[0] === 'goal' && e[3] === id && e[5] !== 'og' && e[2] === i).length;
      const as = f.ev.filter((e) => e[0] === 'goal' && e[4] === id).length;
      const y = f.ev.some((e) => e[0] === 'yel' && e[3] === id);
      const r = f.ev.some((e) => e[0] === 'red' && e[3] === id);
      const o = f.ev.some((e) => e[0] === 'goal' && e[5] === 'og' && e[3] === id);
      return `<tr><td class="t" style="white-space:normal"><span class="sm muted">${sub ? 'Sub' : sl}</span> ${pbtn(G.players[id])}${f.mom === id ? ' <span class="sm warn">best player</span>' : ''}<span class="sm muted">${[
        ev && `${ev} goal${ev > 1 ? 's' : ''}`,
        as && `${as} assist${as > 1 ? 's' : ''}`,
        o && 'own goal',
        r ? 'sent off' : y && 'booked',
      ]
        .filter(Boolean)
        .map((x) => ' · ' + x)
        .join('')}</span></td><td>${min}</td><td class="b">${rt.toFixed(1)}</td></tr>`;
    })
    .join('')}</tbody></table>`;
export function report(f) {
  const G = A.G;
  const s = f.h === YOU ? 0 : f.a === YOU ? 1 : -1;
  if (!f.ev) {
    return `<div class="slab">${vsBar(f.h, f.a, f.sc.join('–'))}</div><p class="note" style="margin-top:14px">This is a real result from before your season started, so there is no match detail.</p>`;
  }
  const g = (i) =>
    f.ev
      .filter((e) => e[0] === 'goal' && e[2] === i)
      .map(
        (e) =>
          `<li>${esc(N(e[3]))} ${mn(fromRec(e[1]))}${e[5] === 'og' ? ' (og)' : e[5] === 'pen' ? ' (pen)' : ''}${e[4] && e[5] !== 'og' ? `<span class="muted"> assist ${esc(N(e[4]))}</span>` : ''}</li>`,
      )
      .join('');
  const t = f.st;
  return `<div class="slab">${vsBar(f.h, f.a, `${f.sc.join('–')}<small>${f.pk ? `${f.pk.join('–')} on penalties` : f.et ? 'After extra time' : 'FT'}${f.agg ? `<br>${f.sc.map((x, k) => x + f.agg[k]).join('–')} on aggregate` : ''}</small>`)}${f.sc[0] + f.sc[1] ? `<div class="pad sm" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:10px 14px"><ul>${g(0)}</ul><ul style="text-align:right">${g(1)}</ul></div>` : ''}</div>
  ${f.so ? shootList(f) : ''}<div class="card" style="margin-top:14px"><h3>Match stats</h3>${cmp('Possession', ...t.poss, s, (x) => x + '%')}${cmp('Expected goals', ...t.xg, s, (x) => x.toFixed(2))}${cmp('Shots', ...t.sh, s)}${cmp('On target', ...t.sot, s)}${cmp('Corners', ...t.co, s)}${cmp('Fouls', ...t.fo, s)}${cmp('Yellow cards', ...t.yc, s)}${t.rc[0] + t.rc[1] ? cmp('Red cards', ...t.rc, s) : ''}</div>${
    f.sh || f.ev.some((e) => e[0] === 'goal' && e[6])
      ? `<div class="grid ${f.mo ? 'g2' : ''}" style="margin-top:14px"><div class="card"><h3>${f.sh ? 'Shot map' : 'Where the goals came from'}</h3>${shotsBox(f.i)}</div>${
          f.mo
            ? `<div class="card">${flow(
                f.mo,
                f.sh,
                Math.max(94, f.mo.length),
                s,
                [cname(f.h), cname(f.a)],
                f.ev
                  .filter((e) => e[0] === 'goal')
                  .map((e) => ({
                    m: fromRec(e[1]),
                    s: e[2],
                    t: 'goal: ' + N(e[3]),
                  })),
                f.et,
              )}</div>`
            : ''
        }</div>`
      : ''
  }<div class="grid g2" style="margin-top:14px"><div class="card">${rated(G, f, 0)}</div><div class="card">${rated(G, f, 1)}</div></div>`;
}
export const revBox = (v) =>
  `<div class="grid g3"><div class="card"><h3>What worked</h3>${v.good.length ? ticks(v.good, true) : '<p class="muted">Not much today.</p>'}</div><div class="card"><h3>What went wrong</h3>${v.bad.length ? ticks(v.bad, false) : '<p class="muted">No real problems.</p>'}</div><div class="card"><h3>For next time</h3>${ticks(v.next, null)}</div></div>`;
export function review(f, end) {
  const v = f.rev;
  const i = f.h === YOU ? 0 : 1;
  const w = `${v.res === 'W' ? 'Won' : v.res === 'D' ? 'Drew' : 'Lost'} ${f.sc[i]}–${f.sc[1 - i]}${f.pk ? `, ${f.pk[i]}–${f.pk[1 - i]} on penalties` : f.et ? ' after extra time' : ''}${f.agg ? `. ${f.win === YOU ? 'Through' : 'Out'}, ${f.sc[i] + f.agg[i]}–${f.sc[1 - i] + f.agg[1 - i]} on aggregate` : ''}`;
  return `<div class="stack nobar"><h1>${w}</h1>${end && A.G.temp ? missionResult(f) : ''}${end ? pressCard(A.G, f) : ''}${revBox(v)}${mgReview(f)}${report(f)}${end && !A.G.temp ? `<div class="bar"><span></span><button class="btn p" ${act('nextRound')}>Continue</button></div>` : ''}</div>`;
}
on({
  report: (i) => {
    const f = fxAt(A.G, +i);
    if (!f?.sc) return;
    dialog(
      f.cup ? `${cupName(cupOf(A.G, f))}: ${roundName(f).toLowerCase()}` : `Matchday ${f.r}`,
      f.rev
        ? `<div class="stack">${revBox(f.rev).replace('grid g3', 'grid')}${mgReview(f).replace('grid g2', 'grid')}${report(f)}</div>`
        : report(f),
    );
  },
});
