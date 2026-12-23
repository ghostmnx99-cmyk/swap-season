// The chapter card on the season page: your target, the big match, your aces, and the reward when it is done.
import { A, on, act, esc, render, toast, cb, cname, dialog, ic } from './ui.js';
import { YOU } from './season.js';
import { goalText, progress, goalOf, takeReward, bigName, LEVEL, PAY } from './chapters.js';
import { reward, LIVE, HAND } from './aces.js';

export const aceCard = (k, a) => {
  const c = reward(k);
  return `<${a ? 'button' : 'div'} class="acec ${LIVE[k] ? 'live' : ''}" ${a || ''}><span class="sm">${LIVE[k] ? `${ic.star}Ace` : 'Straight away'}</span><b>${c.name}</b><span class="sm">${c.text}</span></${a ? 'button' : 'div'}>`;
};
const pays = (i) =>
  `${PAY[i].pick === 2 ? 'Two rewards' : 'One reward'} from ${PAY[i].of}${PAY[i].xp ? `, +${PAY[i].xp} experience` : ''}`;
/** One dot for each match in the chapter, coloured by result. */
const dots = (G, c) =>
  `<ol class="dots" aria-label="Matches in this chapter">${G.fx
    .filter((f) => (f.h === YOU || f.a === YOU) && f.r >= c.from && f.r <= c.to)
    .map((f) => {
      const o = f.h === YOU ? f.a : f.h;
      return `<li class="${f.rev?.res || ''} ${f.i === c.big ? 'big' : ''}" title="Matchday ${f.r}: ${esc(cname(o))}">${cb(o, 'bdg s')}<small>${f.rev ? { W: 'Won', D: 'Drew', L: 'Lost' }[f.rev.res] : f.r === G.round ? 'Next' : f.h === YOU ? 'Home' : 'Away'}</small></li>`;
    })
    .join('')}</ol>`;
export function goalBar(G, c) {
  const g = goalOf(c);
  const p = progress(G, c, g);
  return `<div class="gbar"><div class="row"><b class="grow">${esc(goalText(G, c, g))}</b><span class="num b ${p.done ? 'good' : p.lost ? 'bad' : ''}">${p.done ? 'Done' : p.lost ? 'Out of reach' : g.k === 'big' || g.k === 'hold' ? 'Still to come' : `${p.now} of ${p.need}`}</span></div><div class="meter"><i style="width:${Math.min(100, (p.now / Math.max(1, p.need)) * 100)}%"></i></div></div>`;
}
export function offerCard(G) {
  const o = G.ch?.offer;
  if (!o) return '';
  if (!o.ok) {
    return `<div class="card chap"><div class="hd"><h3>${esc(o.name)}: target missed</h3><button class="btn sml" ${act('offerX')}>Move on</button></div><p>${esc(o.text)}. You got to ${o.now} of ${o.need}. The next chapter is a fresh start.</p></div>`;
  }
  return `<div class="card chap won"><h3>${esc(o.name)}: target met</h3><p>${esc(o.text)}. Pick ${o.pick === 1 ? 'your reward' : `${o.pick} rewards`}.</p><div class="acel">${o.list.map((k) => aceCard(k, act('take', k))).join('')}</div></div>`;
}
export function chapterCard(G) {
  const S = G.ch;
  const c = S?.now;
  const hand = S?.aces.length
    ? `<button class="btn sml ace" ${act('hand')}>${ic.star}Your aces <span class="cnt">${S.aces.length}</span></button>`
    : '';
  if (!c) return '';
  const head = `<div class="hd"><h3>Chapter ${c.i + 1}: ${esc(c.name)}</h3>${hand}</div>`;
  if (c.pick === null) {
    return `<div class="card chap">${head}${dots(G, c)}<p>Pick a target for these matches. The harder it is, the better the reward.</p><div class="tgts">${c.opts.map((g, i) => `<button class="choice" ${act('target', i)}><span class="sm lv${i}">${LEVEL[i]}</span><b>${esc(goalText(G, c, g))}</b><span class="sm muted">${pays(i)}</span></button>`).join('')}</div></div>`;
  }
  const big = G.fx[c.big];
  return `<div class="card chap">${head}${dots(G, c)}${goalBar(G, c)}${big.rev ? '' : `<p class="sm muted">${esc(bigName(G, big))}: ${esc(cname(big.h === YOU ? big.a : big.h))}, matchday ${big.r}.</p>`}</div>`;
}
on({
  target: (i) => {
    const c = A.G.ch.now;
    if (!c || c.pick !== null) return;
    c.pick = +i;
    A.save();
    render();
    toast(`Target set: ${esc(goalText(A.G, c, c.opts[+i]))}.`);
  },
  take: (k) => {
    if (LIVE[k] && A.G.ch.aces.length >= HAND) return void toast(`You can hold ${HAND} aces. Play one first.`);
    const t = takeReward(A.G, k);
    if (!t) return;
    A.save();
    render();
    toast(esc(t), 3600);
  },
  offerX: () => {
    A.G.ch.offer = null;
    A.save();
    render();
  },
  hand: () =>
    dialog(
      'Your aces',
      `<p class="muted">Play one during a match. One a match.</p><div class="acel">${A.G.ch.aces.map((k) => aceCard(k)).join('')}</div>`,
    ),
});
