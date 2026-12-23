// Before the match: the opponent, the scouts' advice, your plan and your chances.
import { A, act, esc, ovr, cb, cname, date, vsBar, ticks, formPills, pbtn, pface, ic } from './ui.js';
import { isBig, bigName } from './chapters.js';
import { YOU, squadOf, lineup, buildMatch, table, unavailable, ord } from './season.js';
import { trait, traitName } from './traits.js';
import { scout } from './review.js';
import { strength, xiList } from './team.js';
import { editor, setCtx } from './editor.js';
import { worthBox, planBox, prepBox, famBox, adviceBox } from './dugout.js';
import { side, teamCtx } from './matchday.js';
import { nextFx, cupOf, cupName, roundName, venue, weary } from './cups.js';
import { bossCard } from './rivalview.js';

// --- before the match ---------------------------------------------------
let lg = null;
const leagueStr = (G) => {
  const k = G.id + G.round + G.moves.length;
  if (lg?.k !== k) {
    lg = {
      k,
      v: G.order.map((id) => {
        const l = lineup(G, id, G.round);
        const c = G.clubs[id];
        return { id, ...strength(xiList(l.xi, l.formation), c.adj) };
      }),
    };
  }
  return lg.v;
};
export function preMatch() {
  const G = A.G;
  const f = nextFx(G);
  const s = side(f);
  const o = s ? f.h : f.a;
  const oc = G.clubs[o];
  const T = table(G);
  const at = T.find((t) => t.id === o); // clubs from outside the league have no place in the table
  const big = f.cup || isBig(G, f);
  const tired = weary(G);
  const ol = lineup(G, o, G.round);
  const me = G.clubs[YOU];
  const M = buildMatch(G, f);
  const ot = M.s[1 - s].tac;
  const sc = scout(M, s, leagueStr(G));
  const out = squadOf(G, o)
    .filter((p) => unavailable(p, G.round))
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 5);
  const star = ol.xi
    .filter(Boolean)
    .slice()
    .sort((a, b) => b.ovr + b.form - a.ovr - a.form)
    .slice(0, 3);
  const tab = A.tab.pre === 'team' ? 'team' : 'scout';
  const pc = (x) => Math.round(x * 100);
  setCtx(teamCtx(G));
  const last = G.fx.filter((x) => x.rev && x.r < G.round).at(-1);
  const prevMeet = G.fx.find(
    (x) => x.sc && x.ev && x.r < G.round && ((x.h === o && x.a === YOU) || (x.a === o && x.h === YOU)),
  );
  return `<div class="stack nobar"><div class="slab ${big ? 'bigm' : ''}">${big ? `<p class="flag">${ic.star}${f.cup ? esc(`${cupName(cupOf(G, f))}, ${roundName(f).toLowerCase()}`) : esc(bigName(G, f))}</p>` : ''}${vsBar(f.h, f.a, 'v')}<div class="pad" style="padding-top:12px;padding-bottom:12px"><span class="muted">${f.cup === 'po' ? 'Play-offs' : f.cup ? `Before matchday ${f.r}` : `Matchday ${f.r}`} · ${date(f.d, { weekday: 'long', day: 'numeric', month: 'long' })} · ${esc(venue(G, f))}${f.agg ? ` · First leg: ${esc(cname(f.a))} ${f.agg[1]}–${f.agg[0]} ${esc(cname(f.h))}. Extra time and penalties if level on aggregate` : f.ko ? ' · Extra time and penalties if level' : ''}</span></div></div>
  <div class="tabs">${[
    ['scout', 'Game plan'],
    ['team', 'Your team'],
  ]
    .map(([k, l]) => `<button ${act('preTab', k)} ${tab === k ? 'aria-current="true"' : ''}>${l}</button>`)
    .join('')}</div>
  ${
    tab === 'team'
      ? editor(teamCtx(G))
      : `<div class="grid g2"><div class="stack"><div class="card"><div class="row">${cb(o)}<h3 class="grow">${esc(oc.name)}</h3><b>${at?.p ? ord(at.pos) : ''}</b></div><div class="row wrap" style="margin:10px 0">${at ? formPills(at.form) : ''}<span class="muted">${esc(ol.formation)}${oc.guest ? '. Strength and players are the game’s own invention' : `, managed by ${esc(oc.mgr)}`}</span></div>
    <p>They <b>${['sit off', 'press normally', 'press high'][ot.press]}</b> with a <b>${['deep', 'normal', 'high'][ot.line]}</b> defensive line, <b>${['pass it short', 'mix their passing', 'go long'][ot.build]}</b> at a <b>${['patient', 'standard', 'fast'][ot.tempo]}</b> tempo, and attack <b>${['through the middle', 'from all areas', 'down the wings', 'down their left', 'down their right'][ot.focus]}</b>.</p>
    <ul class="li" style="margin-top:12px">${[
      ['Attack', 'A'],
      ['Midfield', 'M'],
      ['Defence and goalkeeper', 'D'],
    ]
      .map(
        ([l, k]) =>
          `<li class="row"><span class="grow">${l}</span><b>${sc.rank[k] > 20 ? 'below the league' : `${ord(sc.rank[k])} best`}</b><span class="${sc.a.str[k] - sc.b.str[k] > 1.5 ? 'good' : sc.a.str[k] - sc.b.str[k] < -1.5 ? 'bad' : 'muted'} sm" style="min-width:104px;text-align:right">${Math.abs(sc.a.str[k] - sc.b.str[k]) <= 1.5 ? 'level with yours' : sc.a.str[k] > sc.b.str[k] ? 'yours is stronger' : 'theirs is stronger'}</span></li>`,
      )
      .join('')}</ul></div>
    ${adviceBox(sc.adv, me.tac, sc.tips)}${oc.guest ? '' : bossCard(G, o)}</div>
    <div class="stack">${
      tired.length > 2
        ? `<div class="note"><b>Tired legs:</b> ${esc(tired.map((p) => p.n).join(', '))}. ${f.cup ? 'The league match follows a few days later.' : 'They have played a lot lately.'}<div class="row wrap" style="margin-top:8px"><button class="btn sml" ${act('restxi')}>Rest them</button><button class="btn sml" ${act('preTab', 'team')}>Choose myself</button></div></div>`
        : ''
    }<div class="card"><h3>Your plan</h3>${planBox(me, sc.adv)}</div>
    <div class="card"><h3>Your chances</h3><div class="cmp" style="margin-top:0"><b class="num">${pc(sc.odds[0])}%</b><span>win · draw ${pc(sc.odds[1])}% · lose</span><b class="num">${pc(sc.odds[2])}%</b><span class="br"><i class="me" style="flex:${sc.odds[0]}"></i><i style="flex:${sc.odds[1]};opacity:.45"></i><i style="flex:${sc.odds[2]}"></i></span></div>${worthBox(sc.a, sc.b, !s, sc.q)}<div style="margin-top:14px">${famBox(G, me, M.mg.now)}</div></div></div></div>
  <div class="grid g3"><div class="card"><h3>Last training session</h3>${prepBox(G)}</div><div class="card"><h3>Players to watch</h3><ul class="li">${star.map((p) => `<li class="row">${pface(p)}<span class="grow">${pbtn(p)}<br><span class="sm muted">${p.pos[0]}, ${p.pos[0] === 'GK' ? `${p.s.cs} clean sheet${p.s.cs === 1 ? '' : 's'}` : `${p.s.g} goal${p.s.g === 1 ? '' : 's'}, ${p.s.a} assist${p.s.a === 1 ? '' : 's'}`}</span>${trait(p) ? `<br><span class="trait">${traitName(p)}</span>` : ''}</span>${ovr(p.ovr)}</li>`).join('')}</ul>${out.length ? `<p class="sm muted" style="margin-top:10px">Missing: ${out.map((p) => esc(p.n)).join(', ')}.</p>` : ''}</div>${last ? `<div class="card"><h3>From your last match</h3>${ticks(last.rev.next, null)}</div>` : ''}</div>${prevMeet ? `<p class="sm muted">Earlier this season: ${esc(cname(prevMeet.h))} ${prevMeet.sc.join('–')} ${esc(cname(prevMeet.a))}.</p>` : ''}`
  }
  <div class="bar"><button class="btn" ${act('tab', 'hub')}>Back</button><span class="row"><button class="btn" ${act('kick', 'quick')}>Quick match</button><button class="btn p" ${act('kick')}>Kick off</button></span></div></div>`;
}
