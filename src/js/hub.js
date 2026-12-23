// The season page: your next match, what needs doing, and where you stand.
import {
  A,
  on,
  act,
  esc,
  render,
  cb,
  cname,
  nm2,
  date,
  formPills,
  ticks,
  toast,
  dialog,
  closeDialog,
  vsBar,
  $,
} from './ui.js';
import { YOU, table, zone, ord, playRound, roundDate, winOpen } from './season.js';
import { tacticRecord } from './review.js';
import { autoTeam, E } from './editor.js';
import { myFx, teamCtx, xiBad } from './matchday.js';
import { jobCard, inboxCard, trainCard, roundCard, celebrate } from './careerview.js';
import { mgrCard } from './dugout.js';
import { winText } from './market.js';
import { clubCell } from './league.js';

const ahead = (G) => {
  const T = table(G);
  const l = G.fx.filter((f) => (f.h === YOU || f.a === YOU) && !f.sc && f.r > G.round).slice(0, 4);
  return l.length
    ? `<div class="card"><h3>Coming up</h3><ul class="li">${l
        .map((f) => {
          const o = f.h === YOU ? f.a : f.h;
          const t = T.find((x) => x.id === o);
          return `<li class="row">${cb(o, 'bdg s')}<span class="grow ell"><b>${nm2(o)}</b> <span class="muted">${f.h === YOU ? 'home' : 'away'}</span></span><span class="sm muted num">${t.p ? ord(t.pos) + ' · ' : ''}${date(f.d)}</span></li>`;
        })
        .join('')}</ul></div>`
    : '';
};
// --- hub -----------------------------------------------------------------
export function hubView() {
  const G = A.G;
  const T = table(G);
  const me = T.find((t) => t.id === YOU);
  const f = myFx(G);
  const last = G.fx.filter((x) => x.rev).at(-1);
  const bad = xiBad(G);
  const i = me.pos - 1;
  const near = T.slice(Math.max(0, Math.min(i - 2, 15)), Math.max(0, Math.min(i - 2, 15)) + 5);
  const news = G.news.slice(-5).reverse();
  const done = f.sc;
  return `<div class="grid g21"><div class="stack"><div class="slab">${vsBar(f.h, f.a, done ? f.sc.join('–') : 'v')}<div class="pad"><p class="muted">Matchday ${f.r} · ${date(f.d, { weekday: 'long', day: 'numeric', month: 'long' })} · ${esc(G.clubs[f.h].std)}</p><div class="row wrap" style="margin-top:14px">${done ? `<button class="btn p big" ${act('nextRound')}>Finish matchday</button>` : G.live ? `<button class="btn p big" ${act('resume')}>Return to your match</button>` : `<button class="btn p big" ${act('prep')}>Prepare for the match</button>`}</div></div></div>
  ${bad.length && !G.live && !done ? `<div class="note err">${ticks(bad.map((b) => b.t))}<div class="row wrap"><button class="btn sml p" ${act('fixteam')}>Pick the best team for me</button><button class="btn sml" ${act('tab', 'team')}>Choose myself</button></div></div>` : ''}
  ${inboxCard(G)}
  ${last ? `<div class="card"><div class="hd"><h3>${last.rev.res === 'W' ? 'Won' : last.rev.res === 'D' ? 'Drew' : 'Lost'} ${last.sc[last.h === YOU ? 0 : 1]}–${last.sc[last.h === YOU ? 1 : 0]} against ${esc(cname(last.h === YOU ? last.a : last.h))}</h3><button class="btn sml" ${act('report', last.i)}>Full review</button></div>${ticks(last.rev.good.slice(0, 2), true)}<div style="height:8px"></div>${ticks(last.rev.bad.slice(0, 2), false)}</div>` : ''}
  ${roundCard(G)}${G.fx.filter((x) => x.rev).length > 2 ? `<details class="card"><summary class="b">Your record with each tactic</summary><div style="margin-top:10px">${record(G)}</div></details>` : ''}
  <div class="grid g2">${ahead(G)}${trainCard(G)}</div><details class="card"><summary class="b">Skip ahead</summary><p class="sm muted" style="margin:8px 0 12px">The matches are played for you with your saved team and plan.</p><div class="row wrap">${G.live || done ? '<p>Finish your current match first.</p>' : `<button class="btn" ${act('sim', 'day')}>This matchday</button><button class="btn" ${act('sim', 'month')}>One month</button><button class="btn" ${act('sim', 'end')}>Rest of the season</button>`}</div></details></div>
  <div class="stack"><div class="card"><div class="hd"><h3>${me.p ? `${ord(me.pos)} with ${me.pts} points` : 'The table'}</h3>${formPills(me.form)}</div><table><tbody>${near.map((t) => `<tr class="${t.id === YOU ? 'you ' : ''}z-${zone(t.pos)}"><td class="ps">${t.pos}</td><td class="t" style="max-width:0;width:100%">${clubCell(t.id)}</td><td>${t.gd > 0 ? '+' : ''}${t.gd}</td><td class="b">${t.pts}</td></tr>`).join('')}</tbody></table></div>
  ${mgrCard(G)}${jobCard(G)}${posChart(G)}${winOpen(G) ? `<div class="card"><h3>Transfer window open</h3><p class="muted" style="margin-bottom:10px">It closes on ${winText(G)}.</p><button class="btn" ${act('tab', 'market')}>Go to transfers</button></div>` : ''}
  <div class="card"><h3>Club news</h3><ul class="li">${news.map((n) => `<li><span class="muted sm">MD ${n.r}</span> ${esc(n.t)}</li>`).join('')}</ul></div></div></div>`;
}
export function record(G) {
  const R = tacticRecord(G);
  if (!R.formation) {
    return '<p class="muted">After each match you play, this shows how every formation and tactic has done.</p>';
  }
  const L = {
    formation: 'Formation',
    ment: 'Mentality',
    press: 'Pressing',
    line: 'Defensive line',
    build: 'Passing',
    tempo: 'Tempo',
    focus: 'Attack through',
  };
  return `<div class="tw"><table><thead><tr><th class="t">Approach at kick-off</th><th>P</th><th>W</th><th>D</th><th>L</th><th title="Expected goal difference per match">xG diff</th></tr></thead><tbody>${Object.keys(
    L,
  )
    .map((k) =>
      R[k]
        .map(
          (x, i) =>
            `<tr><td class="t" style="white-space:normal">${i ? '' : `<span class="sm muted">${L[k]}</span><br>`}<b>${esc(x.n)}</b></td><td>${x.p}</td><td>${x.W}</td><td>${x.D}</td><td>${x.L}</td><td class="${x.xd / x.p > 0.1 ? 'good' : x.xd / x.p < -0.1 ? 'bad' : ''} b">${x.xd > 0 ? '+' : '−'}${Math.abs(x.xd / x.p).toFixed(2)}</td></tr>`,
        )
        .join(''),
    )
    .join(
      '',
    )}</tbody></table></div><p class="sm muted" style="margin-top:8px">xG diff per match is a better guide than results until you have played five or more.</p>`;
}
function posChart(G) {
  const a = (G.pos[YOU] || []).map((p, i) => [i + 1, p]).filter((x) => x[1] && (G.inherit || x[0] >= G.from));
  if (a.length < 2) return '';
  const w = 340;
  const h = 170;
  const X = (r) => 30 + ((r - 1) / 37) * (w - 42);
  const Y = (p) => 10 + ((p - 1) / 19) * (h - 36);
  const l = a.at(-1);
  return `<div class="card"><h3>League position</h3><svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="League position by matchday, now ${ord(l[1])}">${[1, 5, 10, 17, 20].map((p) => `<line x1="30" x2="${w - 12}" y1="${Y(p)}" y2="${Y(p)}" stroke="var(--line)"/><text x="22" y="${Y(p) + 4}" text-anchor="end">${p}</text>`).join('')}${[1, 10, 20, 30, 38].map((r) => `<text x="${X(r)}" y="${h - 4}" text-anchor="middle">${r}</text>`).join('')}<path d="M${a.map(([r, p]) => `${X(r).toFixed(1)} ${Y(p).toFixed(1)}`).join('L')}" fill="none" stroke="var(--pos)" stroke-width="2" stroke-linejoin="round"/><circle cx="${X(l[0])}" cy="${Y(l[1])}" r="5" fill="var(--pos)" stroke="var(--card)" stroke-width="2"/>${a.map(([r, p]) => `<rect x="${X(r) - 5}" y="0" width="10" height="${h - 20}" fill="transparent" data-tip="Matchday ${r}: ${ord(p)}"/>`).join('')}</svg></div>`;
}
let simming = false;
on({
  fixteam: () => {
    E.sel = null;
    const c = teamCtx(A.G);
    autoTeam(c.T, c.squad, c.r);
    A.save();
    render();
    toast('Best available team picked.');
  },
  sim: async (v) => {
    const G = A.G;
    if (simming || G.over) return;
    simming = true;
    const n0 = G.round;
    const d0 = roundDate(G, G.round).slice(0, 7);
    let stop = false;
    on({
      simStop: () => {
        stop = true;
      },
    });
    if (v === 'day') {
      playRound(G);
    } else {
      dialog(
        'Playing matches',
        `<p id="simt" aria-live="polite">Matchday ${G.round}</p><div class="meter prog" style="margin:12px 0"><i id="simb" style="width:0"></i></div><button class="btn" ${act('simStop')}>Stop here</button>`,
        {
          onClose: () => {
            stop = true;
          },
        },
      );
      await new Promise((r) => setTimeout(r, 60));
      while (!G.over && !stop) {
        if (v === 'month' && roundDate(G, G.round).slice(0, 7) !== d0) break;
        playRound(G);
        const e = $('#simt');
        if (e) {
          e.textContent = `Matchday ${Math.min(38, G.round)}`;
          $('#simb').style.width = `${((G.round - n0) / (39 - n0)) * 100}%`;
        }
        await new Promise((r) => setTimeout(r, 12));
        if (G.jan.isNew) break;
      }
    }
    simming = false;
    closeDialog();
    A.saveNow();
    if (G.over) A.tab.main = 'end';
    render();
    scrollTo(0, 0);
    A.afterRound();
  },
});
A.afterRound = () => {
  const G = A.G;
  if (G.car.fresh?.length) {
    celebrate(G.car.fresh);
    G.car.fresh = [];
    A.save();
  }
  if (G.jan.isNew) {
    delete G.jan.isNew;
    A.save();
    if (G.jan.state === 'open') {
      dialog(
        'The January window is open',
        `<p>You can sign and sell players until 1 February. Other clubs are doing the same.</p><div class="row wrap" style="margin-top:16px"><button class="btn p" ${act('tab', 'market')}>Go to transfers</button><button class="btn" ${act('close')}>Later</button></div>`,
      );
    }
  }
};
