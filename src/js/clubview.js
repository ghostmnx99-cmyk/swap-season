// Building the club: what each part does, what the next level costs, and the money to pay for it.
import { A, on, act, esc, render, money, toast } from './ui.js';
import { PARTS, costOf, TIME, TOP, house, buildCheck, build, shift, gate, report } from './clubhouse.js';
import { YOU } from './season.js';
import { purse } from './career.js';

/** What the scouts say about a player at another club. */
A.scoutSays = (p) => (p.c === YOU || p.guest ? '' : esc(report(A.G, p)));

export function clubHouse(G) {
  const h = house(G);
  const STEP = purse(G, 10);
  const one = (k) => {
    const [n, what, does] = PARTS[k];
    const l = h.lv[k];
    const no = buildCheck(G, k);
    const busy = h.job?.k === k;
    return `<div class="card stack part"><div class="hd"><h3>${n}</h3><span class="lvl" role="img" aria-label="Level ${l} of ${TOP}">${Array.from({ length: TOP }, (_, i) => `<i class="${i < l ? 'on' : busy && i === l ? 'bld' : ''}"></i>`).join('')}</span></div><p>${what}</p><p class="sm"><b>Now:</b> ${l ? esc(does(l)) : 'nothing extra yet'}.${l < TOP ? `<br><b>Next level:</b> ${esc(does(l + 1))}.` : ''}</p>${busy ? `<p class="note"><b>Being built.</b> Ready in ${h.job.left} matchday${h.job.left > 1 ? 's' : ''}.</p>` : l < TOP ? `<button class="btn ${no ? '' : 'p'}" ${no ? 'disabled' : ''} ${act('raise', k)}>Build level ${l + 1} for ${money(costOf(G, k))}</button><p class="sm muted">${no ? `${no}.` : `Takes ${TIME[l]} matchdays.`}</p>` : '<p class="good b">Finished</p>'}</div>`;
  };
  return `<div class="stack"><div class="card stack"><div class="hd"><h3>Club fund</h3><b class="big num">${money(h.fund)}</b></div><p>Gate money from home matches (about ${money(gate(G))} each at the moment) and cup prize money go in here. Happier fans pay more.</p>${G.bank === null ? '' : `<div class="row wrap"><button class="btn sml" ${act('shift', STEP)} ${G.bank < STEP ? 'disabled' : ''}>Move ${money(STEP)} in from transfers</button><button class="btn sml" ${act('shift', -STEP)} ${h.fund < STEP ? 'disabled' : ''}>Move ${money(STEP)} out to transfers</button></div><p class="sm muted">Transfer money: ${money(G.bank)}.</p>`}</div><div class="grid g2">${Object.keys(PARTS).map(one).join('')}</div><p class="sm muted">One building job at a time. Costs and effects are the game’s own.</p></div>`;
}
on({
  raise: (k) => {
    const w = build(A.G, k);
    if (w) return;
    A.save();
    render();
    toast(`Work has started: ${PARTS[k][0].toLowerCase()}.`);
  },
  shift: (v) => {
    if (!shift(A.G, +v)) return;
    A.save();
    render();
  },
});
