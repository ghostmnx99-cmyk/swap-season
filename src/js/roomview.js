// The dressing room on screen: how close the team is, who leads, who is friends with whom, and who is not speaking.
import { A, act, esc, pbtn, pface } from './ui.js';
import { YOU } from './season.js';
import { roomView, unityWord, unityLift } from './room.js';
import { moral } from './careerview.js';

export function dressingRoom(G) {
  const R = roomView(G);
  const xi = new Set(G.clubs[YOU].xi);
  const P = (id) => G.players[id];
  const lift = unityLift(R.v);
  const who = ([id, l]) =>
    `<li><button class="mate ${xi.has(id) ? 'in' : ''}" ${act('player', id)}>${pface(P(id))}<span class="ell">${esc(P(id).n)} <small class="in1">${moral(P(id).mor)}</small></span><small>${l.map((x) => esc(P(x).n)).join(', ')}</small></button></li>`;
  const all = [...R.mates].sort((x, y) => xi.has(y[0]) - xi.has(x[0]) || y[1].length - x[1].length);
  const pals = all.filter(([, l]) => l.length);
  const alone = all.filter(([, l]) => !l.length).map(([id]) => P(id));
  return `<div class="stack"><div class="grid g2"><div class="card"><div class="hd"><h3>Togetherness</h3><b class="big">${unityWord(R.v)}</b></div><div class="meter prog"><i class="${R.v < 46 ? 'over' : ''}" style="width:${R.v}%"></i></div><p style="margin-top:10px">${lift > 0.05 ? 'They run for each other, and it lifts the team in matches.' : lift < -0.05 ? 'It is holding the team back in matches.' : 'It neither helps nor hurts in matches.'}</p><p class="sm muted">It goes up with good spirits, friends playing together and leaders in the team. Fallings-out bring it down.</p></div>
  <div class="card"><h3>The leaders</h3><ul class="li">${R.leaders.map((p) => `<li class="row">${pface(p)}<div class="grow">${pbtn(p)}<br><span class="sm muted">${p.id === G.clubs[YOU].cap ? 'Captain. ' : ''}${moral(p.mor)}${xi.has(p.id) ? '' : ', not in your team'}</span></div></li>`).join('')}</ul><p class="sm muted" style="margin-top:10px">Leave one of them out when he is fit and the whole squad notices.</p></div></div>
  ${R.feuds.length ? `<div class="card need"><h3>Not speaking</h3><ul class="li">${R.feuds.map((q) => `<li><b>${esc(P(q.a).n)} and ${esc(P(q.b).n)}</b><br><span class="sm">They fell out over ${esc(q.w)}. ${xi.has(q.a) && xi.has(q.b) ? 'Both are in your team, which makes it worse.' : 'It should pass in time.'}</span></li>`).join('')}</ul></div>` : ''}
  <div class="card"><h3>Who is close to whom</h3><ul class="mates">${pals.map(who).join('')}</ul>${alone.length ? `<p style="margin-top:12px"><b>Keep to themselves:</b> ${alone.map((p) => esc(p.n)).join(', ')}.</p>` : ''}<p class="sm muted" style="margin-top:10px">The names under each player are his friends. A coloured frame means he is in your team. Friends play better together, and they mind when one of them is dropped or sold.</p></div>
  <p class="sm muted">Friendships, leaders and rows are invented by the game. They say nothing about the real players.</p></div>`;
}
/** One line for a player's own card. */
A.friends = (p) => {
  const l = roomView(A.G).mates.get(p.id) || [];
  return l.length ? `Friends in the squad: ${l.map((x) => esc(A.G.players[x].n)).join(', ')}.` : 'He keeps to himself.';
};
