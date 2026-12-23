// The season page: your next match, what needs doing, and where you stand.
import { A, on, act, esc, render, cname, date, formPills, ticks, toast, dialog, vsBar, ic } from './ui.js';
import { divOf, lastMd } from './world.js';
import { YOU, table, zone, ord, winOpen } from './season.js';
import { tacticRecord } from './review.js';
import { autoTeam, E } from './editor.js';
import { teamCtx, xiBad } from './matchday.js';
import { jobCard, inboxCard, roundCard, celebrate } from './careerview.js';
import { mgrCard } from './dugout.js';
import { level } from './control.js';
import { isBig, bigName } from './chapters.js';
import { chapterCard, offerCard } from './chapterview.js';
import { arcCard, paperCard } from './arcview.js';
import { winText } from './market.js';
import { clubCell } from './league.js';
import { nextFx, dueCup, cupOf, cupName, roundName, venue } from './cups.js';
import { cupCard } from './cupview.js';
import { restTeam } from './autopilot.js';

// --- hub -----------------------------------------------------------------
export function hubView() {
  const G = A.G;
  const T = table(G);
  const me = T.find((t) => t.id === YOU);
  const f = nextFx(G);
  const cup = !!dueCup(G);
  const last = G.fx.filter((x) => x.rev).at(-1);
  const bad = xiBad(G);
  const i = me.pos - 1;
  const near = T.slice(Math.max(0, Math.min(i - 2, T.length - 5)), Math.max(0, Math.min(i - 2, T.length - 5)) + 5);
  const news = G.news.slice(-5).reverse();
  const done = f.sc;
  const o = f.h === YOU ? f.a : f.h;
  const big = !done && (cup || isBig(G, f));
  const at = T.find((t) => t.id === o);
  const ways = done
    ? `<button class="btn p big" ${act('nextRound')}>Finish matchday</button>`
    : G.live
      ? `<button class="btn p big" ${act('resume')}>Return to your match</button>`
      : `<div class="ways"><button class="way p" ${act('prep')}><b>Prepare for the match</b><span>Plan it and play it live</span></button><button class="way" ${act('kick', 'quick')}><b>Quick match</b><span>A minute, big calls only</span></button><button class="way" ${act('simOpen')}><b>Simulate ahead</b><span>Your assistant takes over</span></button></div>`;
  return `<div class="grid g21"><div class="stack"><div class="slab ${big ? 'bigm' : ''}">${big ? `<p class="flag">${ic.star}${cup ? esc(`${cupName(cupOf(G, f))}, ${roundName(f).toLowerCase()}`) : esc(bigName(G, f))}</p>` : ''}${vsBar(f.h, f.a, done ? f.sc.join('–') : 'v')}<div class="pad"><p class="muted">${f.cup === 'po' ? 'Play-offs' : cup ? `Before matchday ${f.r}` : `Matchday ${f.r}`} · ${date(f.d, { weekday: 'long', day: 'numeric', month: 'long' })} · ${esc(venue(G, f))}${at?.p ? ` · ${esc(cname(o))} are ${ord(at.pos)}` : ''}</p>${ways}</div></div>
  ${bad.length && !G.live && !done ? `<div class="note err">${ticks(bad.map((b) => b.t))}<div class="row wrap"><button class="btn sml p" ${act('fixteam')}>Pick the best team for me</button><button class="btn sml" ${act('tab', 'team')}>Choose myself</button></div></div>` : ''}
  ${offerCard(G)}${arcCard(G)}${last ? paperCard(G, last) : ''}${inboxCard(G)}${chapterCard(G)}
  ${roundCard(G)}</div>
  <div class="stack"><div class="card"><div class="hd"><h3>${me.p ? `${ord(me.pos)} with ${me.pts} points` : 'The table'}</h3>${formPills(me.form)}</div><table><tbody>${near.map((t) => `<tr class="${t.id === YOU ? 'you ' : ''}z-${zone(t.pos, divOf(G))}"><td class="ps">${t.pos}</td><td class="t" style="max-width:0;width:100%">${clubCell(t.id)}</td><td>${t.gd > 0 ? '+' : ''}${t.gd}</td><td class="b">${t.pts}</td></tr>`).join('')}</tbody></table></div>
  ${cupCard(G)}${level(G.mg).free > 0 ? mgrCard(G) : ''}${jobCard(G)}${winOpen(G) ? `<div class="card"><h3>Transfer window open</h3><p class="muted" style="margin-bottom:10px">It closes on ${winText(G)}.</p><button class="btn" ${act('tab', 'market')}>Go to transfers</button></div>` : ''}
  <details class="card"><summary class="b">Club news</summary><ul class="li" style="margin-top:10px">${news.map((n) => `<li><span class="muted sm">MD ${n.r}</span> ${esc(n.t)}</li>`).join('')}</ul></details></div></div>`;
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
export function posChart(G) {
  const a = (G.pos[YOU] || []).map((p, i) => [i + 1, p]).filter((x) => x[1] && (G.inherit || x[0] >= G.from));
  if (a.length < 2) return '';
  const w = 340;
  const h = 170;
  const n = G.order.length;
  const R = lastMd(G);
  const X = (r) => 30 + ((r - 1) / (R - 1)) * (w - 42);
  const Y = (p) => 10 + ((p - 1) / (n - 1)) * (h - 36);
  const l = a.at(-1);
  return `<div class="card"><h3>League position</h3><svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="League position by matchday, now ${ord(l[1])}">${(n > 20 ? [1, 6, 12, 18, 24] : [1, 5, 10, 17, 20]).map((p) => `<line x1="30" x2="${w - 12}" y1="${Y(p)}" y2="${Y(p)}" stroke="var(--line)"/><text x="22" y="${Y(p) + 4}" text-anchor="end">${p}</text>`).join('')}${[1, 10, 20, 30, ...(R > 38 ? [38] : []), R].map((r) => `<text x="${X(r)}" y="${h - 4}" text-anchor="middle">${r}</text>`).join('')}<path d="M${a.map(([r, p]) => `${X(r).toFixed(1)} ${Y(p).toFixed(1)}`).join('L')}" fill="none" stroke="var(--pos)" stroke-width="2" stroke-linejoin="round"/><circle cx="${X(l[0])}" cy="${Y(l[1])}" r="5" fill="var(--pos)" stroke="var(--card)" stroke-width="2"/>${a.map(([r, p]) => `<rect x="${X(r) - 5}" y="0" width="10" height="${h - 20}" fill="transparent" data-tip="Matchday ${r}: ${ord(p)}"/>`).join('')}</svg></div>`;
}
on({
  restxi: () => {
    const G = A.G;
    if (!restTeam(G)) {
      toast('You do not have enough fit players to change the team.');
      return;
    }
    A.save();
    render();
    toast('Fresh legs for this one. Your usual team comes back afterwards.', 4000);
  },
  fixteam: () => {
    E.sel = null;
    const c = teamCtx(A.G);
    autoTeam(c.T, c.squad, c.r);
    A.save();
    render();
    toast('Best available team picked.');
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
