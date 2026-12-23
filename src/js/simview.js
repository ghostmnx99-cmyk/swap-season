// Simulate ahead: give your assistant his orders, watch the results come in, and step in when something needs you.
import { A, on, act, esc, render, toast, seg, cb, cname, nm2, pbtn, pface, ticks, date, formPills } from './ui.js';
import { YOU, table, ord, roundDate, squadOf } from './season.js';
import { ORDERS, autoRound, digest, reasonsToStop, covers } from './autopilot.js';
import { bigName, isBig } from './chapters.js';
import { lastMd } from './world.js';
import { board, fans, mor, goalText } from './career.js';
import { mailItem, mood, moral } from './careerview.js';
import { chapterCard, offerCard } from './chapterview.js';
import { arcCard } from './arcview.js';
import { posChart } from './hub.js';
import { xiBad } from './matchday.js';
import { nextFx, dueCup, cupOf, cupName, roundName } from './cups.js';

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const other = (f) => (f.h === YOU ? f.a : f.h);

/** How far to go. test(G, start) is true when the assistant should stop before the next matchday. */
const FAR = {
  day: ['This matchday', () => true],
  big: ['Up to the big match', (G) => G.ch?.now && G.round >= G.fx[G.ch.now.big].r],
  chapter: ['To the end of the chapter', (G, s) => G.round > s.to],
  month: ['One month', (G, s) => roundDate(G, G.round).slice(0, 7) !== s.month],
  end: ['Rest of the season', () => false],
};
/** What you can do about a poor run. Each one costs something. */
const SLUMP = {
  talk: [
    'Hold a team meeting',
    'Morale goes up, but the board want to know why it was needed.',
    (G) => {
      squadOf(G, YOU).forEach((p) => mor(p, 7));
      board(G, -2);
      return 'The air is cleared. The players leave in better spirits.';
    },
  ],
  rest: [
    'Give everyone three days off',
    'Fresh legs, but the fans think it looks soft.',
    (G) => {
      squadOf(G, YOU).forEach((p) => (p.fit = Math.min(100, p.fit + 12)));
      fans(G, -3);
      return 'The players come back fresher.';
    },
  ],
  faith: [
    'Back your players in public',
    'The board like it. The players feel trusted.',
    (G) => {
      board(G, 2);
      squadOf(G, YOU).forEach((p) => mor(p, 2));
      return 'A calm voice helps.';
    },
  ],
};

const start = (G) => ({
  from: G.round,
  pos0: table(G).find((t) => t.id === YOU).pos,
  order: A.pref('order') || 'steady',
  stop: A.pref('simStop') !== false,
  why: [],
  running: false,
  said: '',
});
async function run(far) {
  const G = A.G;
  const S = A.sim;
  if (S.running || G.over || G.live) return;
  const s = { to: G.ch?.now?.to ?? lastMd(G), month: roundDate(G, G.round).slice(0, 7) };
  Object.assign(S, { running: true, halt: false, why: [], said: '', far });
  render();
  while (!G.over && !S.halt) {
    const r = G.round;
    autoRound(G, S.order);
    S.why = reasonsToStop(G, r);
    delete G.jan.isNew;
    const due = G.over || FAR[far][1](G, s);
    if (A.screen !== 'sim') break;
    if (due || (S.stop && S.why.length)) break;
    render();
    await wait(far === 'end' ? 60 : 220);
    if (A.G !== G) return;
  }
  S.running = false;
  A.saveNow();
  if (A.screen !== 'sim') return;
  render();
  if (S.why.length) scrollTo({ top: 0, behavior: 'smooth' });
}

const row = (f) => {
  const s = f.h === YOU ? 0 : 1;
  return `<li><button class="srow" ${act('report', f.i)}><span class="res ${f.rev.res}">${f.rev.res}</span>${cb(other(f), 'bdg s')}<span class="grow ell">${nm2(other(f))} <small class="muted">${f.cup ? cupName(cupOf(A.G, f)) : s ? 'away' : 'home'}</small></span><b class="num">${f.sc[s]}–${f.sc[1 - s]}</b><small class="muted num">${f.cup === 'po' ? '' : `MD ${f.r}`}</small></button></li>`;
};
/** The questions waiting for you, one card each. */
function needs(G, S) {
  const o = [];
  if (G.ch?.offer) o.push(offerCard(G));
  if (S.why.includes('window')) {
    o.push(
      `<div class="card need"><h3>The January window is open</h3><p>You can buy and sell until 1 February.</p><button class="btn p" ${act('tab', 'market')}>Go to transfers</button></div>`,
    );
  }
  const mail = G.car.inbox.filter((m) => m.opts && m.res === undefined);
  if (mail.length) {
    o.push(
      `<div class="card need"><h3>Waiting for your answer</h3><ul class="li">${mail.map((m) => mailItem(G, m)).join('')}</ul></div>`,
    );
  }
  if (S.why.includes('slump')) {
    o.push(
      `<div class="card need"><h3>Results have dipped</h3>${
        S.said
          ? `<p class="note ok">${esc(S.said)}</p>`
          : `<p>No win in three. What do you do?</p><div class="tgts">${Object.entries(SLUMP)
              .map(
                ([k, [t, x]]) =>
                  `<button class="choice" ${act('slump', k)}><b>${t}</b><span class="sm muted">${x}</span></button>`,
              )
              .join('')}</div>`
      }</div>`,
    );
  }
  const f = !G.over && nextFx(G);
  const cup = !!dueCup(G);
  if (f && (cup ? S.why.includes('cup') : isBig(G, f))) {
    o.push(
      `<div class="card need bigm"><div class="row">${cb(other(f), 'bdg l')}<div class="grow"><span class="sm">${esc(cup ? `${cupName(cupOf(G, f))}, ${roundName(f).toLowerCase()}` : bigName(G, f))}</span><h3>${esc(cname(other(f)))} ${f.neu ? '' : f.h === YOU ? 'at home' : 'away'}, next</h3></div></div><p>A win here lifts the fans and earns experience. Do you want this one yourself?</p><div class="row wrap"><button class="btn p" ${act('prep')}>Prepare and play</button><button class="btn" ${act('kick', 'quick')}>Quick match</button></div></div>`,
    );
  }
  return o.join('');
}
export function simView() {
  const G = A.G;
  const S = (A.sim ||= start(G));
  const d = digest(G, S.from, G.round - 1, S.pos0);
  const T = table(G);
  const me = T.find((t) => t.id === YOU);
  const any = d.list.length;
  const bad = !G.over && xiBad(G).length ? covers(G) : [];
  const far = Object.entries(FAR).filter(
    ([k]) => k !== 'day' && (k !== 'big' || (G.ch?.now && G.fx[G.ch.now.big].r > G.round)),
  );
  const orders = `<div class="card"><h3>Orders for your assistant</h3>${seg(
    'order',
    Object.entries(ORDERS).map(([k, v]) => [k, v[0]]),
    S.order,
    'Orders',
  )}<p class="sm muted" style="margin-top:8px">${ORDERS[S.order][1]}</p><label class="chk"><input type="checkbox" data-ch="simStop" ${S.stop ? 'checked' : ''}> Stop when something needs me</label></div>`;
  const go = G.over
    ? `<button class="btn p big" ${act('tab', 'end')}>See how the season ended</button>`
    : S.running
      ? `<div class="row"><button class="btn p big" ${act('simStop')}>Stop here</button><span class="muted" role="status" id="simt">${G.round > lastMd(G) ? 'Play-offs' : `Matchday ${G.round}`}</span></div>`
      : `<div class="fars"><button class="btn" ${act('sim', 'day')}>This matchday</button>${far.map(([k, v]) => `<button class="btn ${k === 'chapter' ? 'p' : ''}" ${act('sim', k)}>${v[0]}</button>`).join('')}</div>`;
  const move = d.pos0 - d.pos;
  const over = any
    ? `<div class="kpis"><div><b class="num">${d.w}–${d.d}–${d.l}</b><span>Won, drawn, lost</span></div><div><b class="num">${d.pts}</b><span>Points from ${any * 3}</span></div><div><b class="num">${d.gf}–${d.ga}</b><span>Goals</span></div><div><b class="num ${move > 0 ? 'good' : move < 0 ? 'bad' : ''}">${ord(d.pos)}</b><span>${move ? `${move > 0 ? 'Up' : 'Down'} ${Math.abs(move)} place${Math.abs(move) > 1 ? 's' : ''}` : 'No change'}</span></div></div>`
    : '';
  const state = `<div class="card"><h3>The state of things</h3>${d.best ? `<div class="row" style="margin-bottom:12px">${pface(G.players[d.best.id])}<p class="grow"><span class="sm muted">Your best player</span><br>${pbtn(G.players[d.best.id])}</p><b class="num">${(d.best.t / d.best.n).toFixed(1)}</b></div>` : ''}${[
    [
      'Fitness',
      Math.round(
        squadOf(G, YOU)
          .filter((p) => G.clubs[YOU].xi.includes(p.id))
          .reduce((t, p) => t + p.fit, 0) / 11,
      ),
      (v) => v + '%',
    ],
    ['Morale', mood(G), moral],
    ['Board', Math.round(G.car.board), (v) => v + '%'],
    ['Fans', Math.round(G.car.fans), (v) => v + '%'],
  ]
    .map(
      ([l, v, w]) =>
        `<div class="att"><span>${l}</span><span class="meter"><i class="${v < 40 ? 'over' : ''}" style="width:${v}%"></i></span><b class="sm">${w(v)}</b></div>`,
    )
    .join(
      '',
    )}${d.out.length ? `<p class="sm" style="margin-top:12px"><b>Not available:</b> ${d.out.map((p) => esc(p.n)).join(', ')}.</p>` : ''}${
    bad.length
      ? `<div style="margin-top:8px">${ticks(
          bad.map(([a, b]) => `${b.n} comes in for ${a.n}.`),
          null,
        )}</div>`
      : ''
  }<p class="sm muted" style="margin-top:12px">Season target: ${esc(goalText(G))}.</p></div>`;
  const next = !G.over && nextFx(G);
  return `<div class="stack simv"><div class="hd"><h1>${any ? `Matchday${any > 1 ? 's' : ''} ${d.list[0].r}${any > 1 ? ` to ${d.list.at(-1).r}` : ''}` : 'Simulate ahead'}</h1><button class="btn" ${act('tab', G.over ? 'end' : 'hub')} ${S.running ? 'disabled' : ''}>Back to your season</button></div>
  ${any ? over : `<p>Your assistant takes the team. You see every result, and he stops when he needs you.</p>`}
  ${S.running ? '' : needs(G, S)}${go}
  <div class="grid g2"><div class="stack">${
    any
      ? `<div class="card"><div class="hd"><h3>Results</h3>${formPills(me.form)}</div><ol class="sres">${[
          ...d.list,
          ...d.cups,
        ]
          .sort((x, y) => (x.d < y.d ? 1 : -1))
          .map(row)
          .join('')}</ol></div>`
      : ''
  }${next ? `<p class="sm muted">Next: ${esc(cname(other(next)))} ${next.h === YOU ? 'at home' : 'away'}, ${date(next.d)}.</p>` : ''}${S.running ? '' : orders}</div><div class="stack">${S.running ? '' : arcCard(G)}${chapterCard(G)}${any ? state : ''}${any ? posChart(G) : ''}</div></div></div>`;
}
on({
  simOpen: () => {
    A.sim = start(A.G);
    A.screen = 'sim';
    render();
    scrollTo(0, 0);
  },
  sim: run,
  simStop: (_, el) => {
    if (el.type === 'checkbox') {
      A.sim.stop = el.checked;
      A.pref('simStop', el.checked);
    } else if (A.sim) A.sim.halt = true;
  },
  order: (k) => {
    A.sim.order = k;
    A.pref('order', k);
    render();
  },
  slump: (k) => {
    if (!SLUMP[k] || A.sim.said) return;
    A.sim.said = SLUMP[k][2](A.G);
    A.save();
    render();
    toast(esc(A.sim.said));
  },
});
