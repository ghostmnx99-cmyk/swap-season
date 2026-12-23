// What if: the season played a thousand times, with and without your club.
import { A, on, act, esc, render, seg, cb, cname, nm2, $ } from './ui.js';
import { YOU, ord, xgAdj, style } from './season.js';
import { teamRating } from './team.js';
import { simMany } from './whatif.js';
import { divOf } from './world.js';
import { tab, tabs, clubCell } from './league.js';

const cmpOk = (G) => G.gone && !G.take && G.car.season === 1;
// --- what if ---------------------------------------------------------------
let W = null;
function jobs(G, scope) {
  const slim = (p) => ({ id: p.id, ovr: p.ovr, att: p.att, mid: p.mid, def: p.def, gk: p.gk, pos: p.pos, inj: p.inj });
  const P = G.plist;
  const y = G.clubs[YOU];
  const ix = (l) => Object.fromEntries(l.map((c, i) => [c.id, i]));
  const now = scope === 'now';
  const d = divOf(G);
  const zones = { drop: d.drop, top: d.up || 4 };
  const mk = G.order.map((id) => ({
    id,
    adj: G.clubs[id].adj,
    tac: G.clubs[id].tac,
    formation: id === YOU ? y.formation : undefined,
    squad: P.filter((p) => (now ? p.c : p.cs) === id).map(slim),
  }));
  const a = ix(mk);
  const out = [];
  out.push({
    zones,
    clubs: mk,
    fx: G.fx.map((f) => ({
      h: a[f.h],
      a: a[f.a],
      ...(f.sc && (now || f.real) ? { sc: f.sc } : {}),
      ...(f.real && !G.inherit ? { skip: a[YOU] } : {}),
    })),
  });
  if (!now && cmpOk(G)) {
    const g = G.gone;
    const og = G.order.map((id) => {
      const c =
        id === YOU
          ? {
              id: g.id,
              adj: +xgAdj(
                g,
                teamRating(
                  P.filter((p) => p.c0 === g.id),
                  '4-3-3',
                ),
              ).toFixed(2),
              tac: style(g.id),
            }
          : { id, adj: G.clubs[id].adj, tac: G.clubs[id].tac };
      return { ...c, squad: P.filter((p) => p.c0 === c.id).map(slim) };
    });
    const b = ix(og);
    const m = (x) => (x === YOU ? g.id : x);
    out.push({
      zones,
      clubs: og,
      fx: G.fx.map((f) => ({ h: b[m(f.h)], a: b[m(f.a)], ...(f.real ? { sc: f.sc } : {}) })),
    });
  }
  return out;
}
const src = () => (typeof document !== 'undefined' && document.getElementById('worker-src')?.textContent) || '';
on({
  scope: (v) => {
    A.tab.scope = v;
    render();
  },
  wiStop: () => {
    W?.stop();
  },
  wi: () => {
    const G = A.G;
    const scope = tab('scope', 'start');
    const n = 1000;
    const J = jobs(G, scope);
    const seed = (Math.random() * 1e9) | 0;
    let w;
    let dead = false;
    const fin = (out) => {
      if (dead) return;
      w?.terminate();
      W = null;
      const r = (o) => ({
        rows: o.rows.map((x) => ({
          id: x.id,
          title: +x.title.toFixed(4),
          top4: +x.top4.toFixed(4),
          rel: +x.rel.toFixed(4),
          pts: +x.pts.toFixed(2),
          pos: +x.pos.toFixed(2),
          dist: x.dist.map((v) => +v.toFixed(3)),
        })),
      });
      G.wi = { scope, n, at: G.round, out: out.map(r) };
      A.save();
      render();
    };
    const slow = async () => {
      const { simMany: run } = { simMany };
      const out = [];
      for (let j = 0; j < J.length; j++) {
        const parts = [];
        for (let k = 0; k < 20 && !dead; k++) {
          parts.push(run(J[j].clubs, J[j].fx, n / 20, seed + k, null, J[j].zones));
          if (W) W.set((j * 20 + k + 1) / (J.length * 20));
          await new Promise((r) => setTimeout(r));
        }
        if (dead) return;
        const m = parts[0];
        m.rows.forEach((row, i) => {
          for (const f of ['title', 'top4', 'rel', 'pts', 'pos']) {
            row[f] = parts.reduce((t, p) => t + p.rows[i][f], 0) / 20;
          }
          row.dist = row.dist.map((_, q) => parts.reduce((t, p) => t + p.rows[i].dist[q], 0) / 20);
        });
        out.push(m);
      }
      fin(out);
    };
    W = {
      p: 0,
      set: (p) => {
        W.p = p;
        const b = $('#wib');
        if (b) {
          b.style.width = p * 100 + '%';
          $('#wit').textContent = `${Math.round(p * n)} of ${n} seasons`;
        }
      },
      stop: () => {
        dead = true;
        w?.terminate();
        W = null;
        render();
      },
    };
    render();
    try {
      const u = URL.createObjectURL(new Blob([src()], { type: 'text/javascript' }));
      w = new Worker(u);
      let ok = false;
      w.onmessage = (e) => {
        ok = true;
        if (e.data.out) fin(e.data.out);
        else W?.set(e.data.p);
      };
      w.onerror = () => {
        if (!ok) {
          w.terminate();
          w = null;
          slow();
        }
      };
      w.postMessage({ jobs: J, n, seed });
      setTimeout(() => URL.revokeObjectURL(u), 5000);
    } catch {
      w = null;
      slow();
    }
  },
});
const pct = (x) => (x === 0 ? '0%' : x < 0.01 ? '<1%' : x > 0.99 && x < 1 ? '>99%' : Math.round(x * 100) + '%');
export function whatView() {
  const G = A.G;
  const R = G.wi;
  const scope = tab('scope', R?.scope || 'start');
  const v = tab('wv', 'chance');
  let b = '';
  if (W) {
    b = `<div class="card"><h3>Simulating</h3><div class="meter prog" role="progressbar" aria-label="Simulation progress"><i id="wib" style="width:${W.p * 100}%"></i></div><div class="hd" style="margin-top:10px"><span id="wit" class="num">${Math.round(W.p * 1000)} of 1000 seasons</span><button class="btn sml" ${act('wiStop')}>Cancel</button></div></div>`;
  } else if (R && R.out[0].rows.every((x) => G.clubs[x.id]) && (R.out.length < 2 || cmpOk(G))) {
    const [now, old] = R.out;
    const rows = now.rows.slice().sort((a, q) => a.pos - q.pos);
    const O = old && Object.fromEntries(old.rows.map((x) => [x.id, x]));
    const me = now.rows.find((x) => x.id === YOU);
    const diff = old
      ? rows
          .filter((x) => O[x.id])
          .map((x) => ({ id: x.id, d: x.pts - O[x.id].pts, p: O[x.id].pos - x.pos, x, o: O[x.id] }))
          .sort((a, q) => q.d - a.d)
      : [];
    const mx = Math.max(2, ...diff.map((x) => Math.abs(x.d)));
    const og = old && O[G.gone.id];
    const s1 = (d) => (Math.abs(d) < 0.05 ? '' : d > 0 ? '+' : '−') + Math.abs(d).toFixed(1);
    b = `<div class="slab"><div class="pad"><div class="row">${cb(YOU, 'bdg l')}<div><h2>${esc(cname(YOU))}: about ${Math.round(me.pts)} points</h2><p class="muted">Average finish ${me.pos.toFixed(1)}. Title ${pct(me.title)}, ${divOf(G).up ? 'automatic promotion' : 'top four'} ${pct(me.top4)}, relegated ${pct(me.rel)}.</p></div></div></div></div>${R.at !== G.round && R.scope === 'now' ? `<p class="note">These results are from before matchday ${R.at}. Run it again for the latest.</p>` : ''}
    ${tabs('wv', [['chance', 'Chances'], ['pos', 'Finishing positions'], ...(old ? [['cmp', 'Compared with the original league']] : [])], v === 'cmp' && !old ? 'chance' : v)}
    ${
      v === 'pos'
        ? `<div class="card"><h3>How often each club finishes in each place</h3><div class="tw"><table><thead><tr><th class="t">Club</th><th class="t" style="min-width:230px"><span style="display:flex;justify-content:space-between"><span>1st</span><span>${ord(G.order.length / 2)}</span><span>${ord(G.order.length)}</span></span></th><th>Avg</th></tr></thead><tbody>${rows.map((x) => `<tr class="${x.id === YOU ? 'you' : ''}"><td class="t" style="max-width:150px">${clubCell(x.id)}</td><td><div class="heat">${x.dist.map((q, i) => `<i ${q ? `style="background:rgba(var(--seq),${Math.min(1, 0.1 + q * 2.4).toFixed(2)})"` : ''} data-tip="${esc(cname(x.id))}, ${ord(i + 1)}: ${pct(q)}"></i>`).join('')}</div></td><td class="b">${x.pos.toFixed(1)}</td></tr>`).join('')}</tbody></table></div><p class="sm muted" style="margin-top:8px">Darker blue means more often. Tap or hover over a square for the figure.</p></div>`
        : v === 'cmp' && old
          ? `<div class="grid g2"><div class="card"><h3>Who gained and lost most</h3><p class="sm muted" style="margin-bottom:10px">Change in average points once ${esc(G.gone.name)} are replaced and your signings have left their clubs.</p>${diff.map((x) => `<div class="dv" data-tip="${esc(cname(x.id))}: ${x.o.pts.toFixed(1)} to ${x.x.pts.toFixed(1)} points"><span class="ell">${nm2(x.id)}</span><span class="tr"><i style="${x.d >= 0 ? 'left:50%;border-radius:0 4px 4px 0;background:var(--pos)' : 'right:50%;border-radius:4px 0 0 4px;background:var(--neg)'};width:${(Math.abs(x.d) / mx) * 50}%"></i></span><b class="num" style="text-align:right">${s1(x.d)}</b></div>`).join('')}</div>
      <div class="stack"><div class="card"><h3>The swap itself</h3><table><thead><tr><th class="t">Same fixtures</th><th>Avg pts</th><th>Avg finish</th></tr></thead><tbody><tr><td class="t">${esc(G.gone.name)} (original)</td><td>${og.pts.toFixed(1)}</td><td>${og.pos.toFixed(1)}</td></tr><tr class="you"><td class="t">${esc(cname(YOU))}</td><td>${me.pts.toFixed(1)}</td><td>${me.pos.toFixed(1)}</td></tr></tbody></table></div><div class="card"><h3>Before and after</h3><div class="tw"><table><thead><tr><th class="t">Club</th><th>Pts before</th><th>After</th><th>Title before</th><th>After</th><th>Relegated before</th><th>After</th></tr></thead><tbody>${diff.map((x) => `<tr><td class="t" style="max-width:130px">${clubCell(x.id)}</td><td>${x.o.pts.toFixed(1)}</td><td class="b">${x.x.pts.toFixed(1)}</td><td>${pct(x.o.title)}</td><td class="b">${pct(x.x.title)}</td><td>${pct(x.o.rel)}</td><td class="b">${pct(x.x.rel)}</td></tr>`).join('')}</tbody></table></div></div></div></div>`
          : `<div class="card tw"><table><thead><tr><th class="t">Club</th><th>Title</th><th>Top ${divOf(G).up || 4}</th><th>Relegated</th><th>Avg pts</th><th>Avg pos</th></tr></thead><tbody>${rows.map((x) => `<tr class="${x.id === YOU ? 'you' : ''}"><td class="t" style="max-width:0;width:100%;min-width:110px">${clubCell(x.id)}</td><td>${pct(x.title)}</td><td>${pct(x.top4)}</td><td>${pct(x.rel)}</td><td class="b">${x.pts.toFixed(1)}</td><td>${x.pos.toFixed(1)}</td></tr>`).join('')}</tbody></table></div>`
    }`;
  }
  return `<div class="stack"><h1>What if</h1><p class="muted" style="max-width:44em">Plays the season 1,000 times and counts what happens. It uses the same goals model as your matches, with injuries and rotation sampled for each club, and does not affect your season.</p>${
    W
      ? ''
      : `<div class="card"><div class="grid g2"><div>${seg(
          'scope',
          [
            ['start', 'From the start'],
            ['now', 'From today’s position'],
          ],
          scope,
          'Starting point',
        )}<p class="sm muted" style="margin-top:8px">${scope === 'start' ? (cmpOk(G) ? 'Your original squad and starting point, compared with the league as it really is.' : 'Squads as they were at the start of this season.') : 'Results so far count, with current squads. '}</p></div><button class="btn p big" ${act('wi')} ${G.over && scope === 'now' ? 'disabled' : ''}>Run 1,000 seasons</button></div></div>`
  }${b}</div>`;
}
