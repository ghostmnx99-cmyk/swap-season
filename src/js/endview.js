// The end of a season: champions, awards and what happens next.
import { A, on, act, esc, render, cb, club, cname, pbtn, toast } from './ui.js';
import { YOU, avg, summary, restart } from './season.js';
import { pitch } from './editor.js';
import { endCard } from './careerview.js';
import { seasonName } from './career.js';
import { record } from './hub.js';
import { DIV, PLAYABLE, LEAGUES, divOf, divKey, finalRanks } from './world.js';
import { comps, cupName, standing, europeNext } from './cups.js';

// --- end of season ----------------------------------------------------------
export function endView() {
  const G = A.G;
  const S = summary(G);
  const ch = S.T[0];
  const d = divOf(G);
  const k = divKey(G);
  const N = d.size;
  const rel = S.T.slice(N - d.drop);
  const { rank, up } = finalRanks(G);
  const row = (id, x = '') =>
    `<li class="row">${cb(id)}<b class="grow">${esc(cname(id))}</b><span class="num sm muted">${x}</span></li>`;
  const others = PLAYABLE.filter((x) => x !== k)
    .map(
      (x) =>
        `<p style="margin-top:8px"><b>${LEAGUES[x]}:</b> won by ${esc(cname(rank[x][0]))}.${
          up[x]
            ? ` Also up: ${up[x]
                .slice(1)
                .map((id) => esc(cname(id)))
                .join(', ')}.`
            : ''
        } Down: ${rank[x]
          .slice(-DIV[x].drop)
          .map((id) => esc(cname(id)))
          .join(', ')}.</p>`,
    )
    .join('');
  const pl = (id) => G.players[id];
  const aw = (t, id, v) =>
    id
      ? `<li class="row">${cb(pl(id).c)}<div class="grow"><span class="sm muted">${t}</span><br>${pbtn(pl(id))}</div><b class="num">${v}</b></li>`
      : '';
  const boss = G.clubs[S.A.boss];
  const T = { formation: '4-3-3', xi: S.tots };
  const c = club(ch.id);
  const eu = europeNext(G);
  const list = (k) =>
    S.T.filter((t) => eu[t.id] === k)
      .map((t) => esc(cname(t.id)))
      .join(', ');
  const cups = comps(G).filter((t) => t.win && t.k !== 'po');
  return `<div class="stack"><div class="slab"><div class="pad row wrap" style="gap:20px">${cb(ch.id, 'bdg xl')}<div class="grow" style="min-width:220px"><p class="muted">${LEAGUES[k]} champions ${seasonName(G)}</p><h1>${esc(c.name)}</h1><p style="margin-top:8px">${ch.pts} points, ${ch.w} wins, ${ch.pts - S.T[1].pts} ahead of ${esc(cname(S.T[1].id))}.</p></div></div></div>
  ${endCard(G)}
  <div class="grid g2"><div class="card"><h3>The story of ${esc(cname(YOU))}</h3>${S.story.map((p) => `<p style="margin-top:10px">${esc(p)}</p>`).join('')}</div><div class="card"><h3>Awards</h3><ul class="li">${aw('Player of the season', S.A.player, S.A.player && avg(pl(S.A.player)).toFixed(2))}${aw('Young player of the season (23 or under)', S.A.young, S.A.young && avg(pl(S.A.young)).toFixed(2))}${aw('Top scorer', S.A.boot, S.A.boot && pl(S.A.boot).s.g + ' goals')}${aw('Most assists', S.A.assist, S.A.assist && pl(S.A.assist).s.a + ' assists')}${aw('Most clean sheets', S.A.glove, S.A.glove && pl(S.A.glove).s.cs)}<li class="row">${cb(S.A.boss)}<div class="grow"><span class="sm muted">Manager of the season</span><br><b>${esc(S.A.boss === YOU ? (boss.mgr === 'You' ? 'You' : boss.mgr) : boss.mgr)}</b></div><span class="sm muted">${esc(boss.name)}</span></li></ul></div></div>
  <div class="grid g2"><div class="card"><h3>Team of the season</h3>${pitch(T, new Map(G.plist.map((p) => [p.id, p])), { c1: '#ffb81c', c2: '#0e131c' }, { locs: false })}</div><div class="stack"><div class="card"><h3>Relegated</h3><ul class="li">${rel.map((t) => `<li class="row">${cb(t.id)}<b class="grow">${esc(cname(t.id))}</b><span class="num">${t.pts} pts</span></li>`).join('')}</ul></div>${d.up ? `<div class="card"><h3>Promoted</h3><ul class="li">${up[k].map((id, i) => row(id, i > 1 ? 'Through the play-offs' : '')).join('')}</ul></div>` : `<div class="card"><h3>European places</h3><p>Champions League: ${list('ucl')}.</p><p style="margin-top:8px">Europa League: ${list('uel')}.</p><p style="margin-top:8px">Conference League: ${list('uecl')}.</p></div>`}<div class="card"><h3>Elsewhere in England</h3>${others}</div>${cups.length ? `<div class="card"><h3>Cup winners</h3><ul class="li">${cups.map((t) => `<li class="row">${cb(t.win)}<div class="grow"><span class="sm muted">${cupName(t)}</span><br><b>${esc(cname(t.win))}</b></div>${t.win === YOU ? '' : `<span class="sm muted">You: ${esc(standing(G, t)).toLowerCase()}</span>`}</li>`).join('')}</ul></div>` : ''}<div class="card"><h3>What worked over the season</h3>${record(G)}</div></div></div>
  <div class="card stack"><h3>Play this season again</h3><p class="muted">Season seed: <b class="num">${G.seed}</b>. The same seed with the same decisions gives the same results.</p><div class="row wrap"><button class="btn" ${act('again', 'new')}>Same squad, new results</button><button class="btn" ${act('again', 'same')}>Replay this seed</button><button class="btn" ${act('home')}>Main menu</button></div></div></div>`;
}
on({
  again: (v) => {
    A.G = restart(A.G, v === 'same' ? undefined : (Math.random() * 1e9) | 0);
    A.tab = {};
    A.screen = 'hub';
    A.saveNow();
    render();
    scrollTo(0, 0);
    toast('A fresh season. Your finished one is still in your saves.');
  },
});
