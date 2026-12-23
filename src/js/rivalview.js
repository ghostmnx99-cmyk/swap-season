// The other managers on screen: a card before a match, and the full list on the career page.
import { esc, cb, cname } from './ui.js';
import { YOU } from './season.js';
import { KIND, kindOf, peek, feeling } from './rivals.js';

const tone = (v) => (v >= 18 ? 'good' : v <= -18 ? 'bad' : 'muted');
const record = (h) => {
  const n = (k) => h.filter((x) => Math.sign(x[2] - x[3]) === k).length;
  return h.length ? `You: won ${n(1)}, drawn ${n(0)}, lost ${n(-1)}` : '';
};
/** What to expect from the manager in the other dugout. */
export function bossCard(G, id) {
  const [n, what] = KIND[kindOf(G, id)];
  const q = peek(G, id);
  return `<div class="card"><div class="hd"><h3>Their manager</h3><b class="${tone(q.v)}">${feeling(q.v)}</b></div><p><b>${n}.</b> ${what}</p>${q.why ? `<p class="sm" style="margin-top:6px">${esc(q.why)}</p>` : ''}${q.v <= -18 ? '<p class="sm bad" style="margin-top:6px">His players will have an extra edge.</p>' : ''}<p class="sm muted" style="margin-top:6px">The character is invented by the game and is not the real manager.</p></div>`;
}
export function rivalsView(G) {
  const l = G.order.filter((id) => id !== YOU).map((id) => ({ id, q: peek(G, id), k: KIND[kindOf(G, id)] }));
  l.sort((a, b) => Math.abs(b.q.v) - Math.abs(a.q.v) || (cname(a.id) < cname(b.id) ? -1 : 1));
  return `<div class="stack"><div class="card"><p>Every manager remembers how you treated him. Friends sell to you for less. Those with a grudge ask for more, come for your players, and send out a side with a point to prove.</p><ul class="li" style="margin-top:12px">${l.map(({ id, q, k }) => `<li class="row">${cb(id)}<div class="grow"><b>${esc(cname(id))}</b><br><span class="sm muted">${k[0]}${record(q.h) ? `. ${record(q.h)}` : ''}${q.why ? `. ${esc(q.why)}` : ''}</span></div><b class="sm ${tone(q.v)}" style="text-align:right">${feeling(q.v)}</b></li>`).join('')}</ul></div><p class="sm muted">These characters belong to the club and are invented by the game. They do not describe the real managers.</p></div>`;
}
