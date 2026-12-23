// Life around the matches: the storyline you are in, the back page of the paper, and the question from the press.
import { A, on, act, esc, render, toast, cname, cb, pface } from './ui.js';
import { YOU } from './season.js';
import { arcNow, pickArc, pressAfter, backPage } from './arcs.js';
import { hash } from './rng.js';

/** The storyline: a choice to make, a target you are chasing, or how it ended. */
export function arcCard(G) {
  const t = G.car?.told;
  const done = t
    ? `<div class="card arc"><p class="kick">${t.ok > 0 ? 'Storyline: you did it' : 'Storyline: not this time'}</p><h3 class="${t.ok > 0 ? 'good' : ''}">${esc(t.title)}</h3><p>${esc(t.text)}</p></div>`
    : '';
  const v = arcNow(G);
  if (!v) return done;
  const p = v.a.p && G.players[v.a.p];
  const who = p ? pface(p) : v.a.o ? cb(v.a.o, 'bdg l') : '';
  const head = `<div class="q">${who}<div class="grow"><p class="kick">Storyline</p><h3>${esc(v.title)}</h3></div></div>`;
  if (!v.on) {
    return `${done}<div class="card arc need">${head}<p>${esc(v.text)}</p><div class="answers">${v.opts.map(([l, d], i) => `<button class="choice" ${act('arc', i)}><b>${esc(l)}</b><span class="sm muted">${esc(d)}</span></button>`).join('')}</div></div>`;
  }
  return `${done}<div class="card arc">${head}<div class="gbar"><div class="row"><b class="grow">${esc(v.what)}</b><span class="num b">${v.n} of ${v.of}</span></div><div class="meter"><i style="width:${(v.n / Math.max(1, v.of)) * 100}%"></i></div></div><p class="sm muted">${v.left > 1 ? `${v.left} matches left` : 'Your next match decides it'}.</p></div>`;
}
/** The morning after: the paper's back page, for your latest match. */
export function paperCard(G, f) {
  const b = backPage(G, f);
  const s = f.h === YOU ? 0 : 1;
  const p = G.players[b.p];
  return `<article class="paper" aria-label="Back page of the paper"><p class="mast"><span>The Back Page</span><span>Matchday ${f.r}</span></p><div class="story"><div><h3>${esc(b.head)}</h3><p>${esc(b.sub)}</p></div>${p ? pface(p) : ''}</div><div class="row wrap"><b class="grow">${['Lost', 'Drew', 'Won'][Math.sign(f.sc[s] - f.sc[1 - s]) + 1]} ${f.sc[s]}–${f.sc[1 - s]} against ${esc(cname(s ? f.h : f.a))}</b><button class="btn sml" ${act('report', f.i)}>Full review</button></div></article>`;
}
let asked = null; // the question on screen: its answers are functions, so it is kept here and not in the save
/** After about half of your matches, and always after a big win or defeat. */
export function pressCard(G, f) {
  if (G.temp || f.cup) return '';
  const said = G.car.press?.i === f.i && G.car.press.s === G.car.season ? G.car.press.x : null;
  if (said) return `<div class="card"><h3>The press</h3><p class="note ok">${esc(said)}</p></div>`;
  if (Math.abs(f.sc[0] - f.sc[1]) < 3 && hash(G.seed, f.i, 'press?') % 2) return '';
  asked = pressAfter(G, f);
  if (!asked) return '';
  return `<div class="card stack"><h3>A question from the press</h3><p>“${esc(asked.q)}”</p><div class="answers">${asked.opts.map(([l], i) => `<button class="choice" ${act('press2', f.i)} data-k="${i}">${esc(l)}</button>`).join('')}</div></div>`;
}
on({
  arc: (i) => {
    const G = A.G;
    const r = pickArc(G, +i);
    if (r) G.car.told = null;
    A.save();
    render();
    toast(esc(r ? r.text : `Noted. ${arcNow(G)?.what || ''}.`), 4600);
  },
  press2: (i, el) => {
    const G = A.G;
    const o = asked?.opts[+el.dataset.k];
    if (!o || (G.car.press?.i === +i && G.car.press.s === G.car.season)) return;
    G.car.press = { i: +i, s: G.car.season, x: o[1]() };
    A.save();
    render();
  },
});
