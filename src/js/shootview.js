// The penalty shootout: you pick the five takers, choose where each one goes, and choose which way to dive.
import { A, on, act, esc, render, pface, cname } from './ui.js';
import { calm } from './moments.js';
import { N } from './matchday.js';

const nerve = (v) =>
  v >= 86 ? 'Ice cold' : v >= 78 ? 'Calm' : v >= 68 ? 'Fairly calm' : v >= 58 ? 'Nervous' : 'Shaky';
/** Five spots for each side: scored, missed or still to come. */
const row = (L, i) => {
  const k = L.M.so.k[i];
  const n = Math.max(5, k.length, L.M.so.k[1 - i].length);
  return `<div class="pkr"><span class="ell b">${esc(cname(i ? L.f.a : L.f.h))}</span><span class="pks" role="img" aria-label="${k.filter(Boolean).length} scored from ${k.length}">${Array.from({ length: n }, (_, j) => `<i class="pkd ${k[j] === undefined ? '' : k[j] ? 'in' : 'out'}"></i>`).join('')}</span><b class="num">${k.reduce((t, x) => t + x, 0)}</b></div>`;
};
const last = (L) => {
  const e = L.M.ev.filter((x) => x.t === 'sk').at(-1);
  if (!e) return '';
  const us = e.s === L.s;
  return `<p class="note ${e.ok === us ? 'ok' : 'err'}" role="status"><b>${esc(N(e.p))}</b> ${e.ok ? 'scored' : e.l.o === 'save' ? 'had it saved' : 'missed'}.</p>`;
};
const frame = (body) =>
  `<div class="dec so" role="alertdialog" aria-modal="true" aria-label="Penalty shootout" tabindex="-1"><div class="dtop"><b>Penalty shootout</b></div><div class="dbody">${body}</div></div>`;
export function shootBox(L) {
  const M = L.M;
  const q = M.pend;
  const me = M.s[L.s];
  if (q.so === 'order') {
    const five = (L.five ||= []);
    const l = me.on
      .slice()
      .sort((a, b) => (a.slot === 'GK') - (b.slot === 'GK') || calm(b.p) - calm(a.p))
      .map((o) => {
        const k = five.indexOf(o.p.id);
        return `<li><button ${act('five', o.p.id)} aria-pressed="${k >= 0}"><span class="pko num">${k >= 0 ? k + 1 : ''}</span>${pface(o.p)}<span class="grow ell"><b>${esc(o.p.n)}</b><small>${nerve(calm(o.p))}${o.e < 50 ? ', exhausted' : o.e < 65 ? ', tired' : ''}</small></span></button></li>`;
      })
      .join('');
    return frame(
      `<h2>Who takes them?</h2><p>Tap five players in the order they should go. Calm players score more often, and tired legs miss.</p><ul class="pkl">${l}</ul><div class="row wrap pkgo"><button class="btn p" ${five.length < 5 ? 'disabled' : act('so', 'five')}>${five.length < 5 ? `Pick ${5 - five.length} more` : 'These five'}</button><button class="btn" ${act('so', 'auto')}>Let your assistant choose</button></div>`,
    );
  }
  const us = q.i === L.s;
  const p = A.G.players[q.p];
  return frame(
    `${row(L, 0)}${row(L, 1)}${last(L)}<div class="who2">${pface(p)}<h2>${us ? `${esc(p.n)} for you` : `${esc(p.n)} for them`}</h2></div><p>${us ? `${nerve(calm(p))} from the spot. Where does he put it?` : 'Which way does your goalkeeper go?'}</p><div class="pgoal">${[
      ['L', 'Left'],
      ['C', 'Middle'],
      ['R', 'Right'],
    ]
      .map(([v, t]) => `<button ${act('so', v)}>${t}</button>`)
      .join('')}</div><button class="lnk" ${act('so', 'rest')}>Leave the rest to the players</button>`,
  );
}
on({
  five: (id) => {
    const L = A.live;
    if (L?.M.pend?.so !== 'order') return;
    const l = (L.five ||= []);
    const k = l.indexOf(+id);
    if (k >= 0) l.splice(k, 1);
    else if (l.length < 5) l.push(+id);
    render();
  },
});
