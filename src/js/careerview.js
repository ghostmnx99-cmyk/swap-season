// Career screens: job security, inbox, training, round-ups, achievements and moving on.
import { A, on, act, esc, render, cb, cname, nm2, money, pbtn, toast, dialog, ask, ic, sel } from './ui.js';
import { YOU, squadOf, table, ord, roundFx } from './season.js';
import { mgrCard } from './dugout.js';
import { ACH, roundUp } from './achievements.js';
import { TRAIN, goalText, seasonName } from './career.js';
import { answer } from './events.js';
import { verdict, offers, nextSeason, seasonAch } from './newseason.js';
import { badge, clubBadge } from './badge.js';
import { pitch } from './editor.js';
import { shotsBox, openShot, yards } from './viz.js';
import { clubHouse } from './clubview.js';
import { rivalsView } from './rivalview.js';
import { NAME } from './cups.js';
import { lastMd, LEAGUES, finalRanks, leagueOf, strengthOf } from './world.js';
const low = (s) => s[0].toLowerCase() + s.slice(1);
const word = (v) => (v >= 80 ? 'Delighted' : v >= 62 ? 'Happy' : v >= 45 ? 'Content' : v >= 28 ? 'Worried' : 'Angry');
const tone = (v) => (v >= 62 ? 'good' : v >= 40 ? '' : 'bad');
export const mood = (G) =>
  Math.round(squadOf(G, YOU).reduce((s, p) => s + (p.mor ?? 65), 0) / Math.max(1, squadOf(G, YOU).length));
export const moral = (v) =>
  v >= 80 ? 'Very happy' : v >= 60 ? 'Happy' : v >= 45 ? 'Fine' : v >= 28 ? 'Unhappy' : 'Wants out';
const bar = (l, v, w = word(v)) =>
  `<div class="att"><span>${l}</span><span class="meter"><i class="${v < 40 ? 'over' : ''}" style="width:${v}%"></i></span><b class="sm ${tone(v)}">${w}</b></div>`;
export function jobCard(G) {
  const c = G.car;
  const T = table(G).find((t) => t.id === YOU);
  const ok = T.pos <= c.goal;
  return `<div class="card job"><div class="hd"><h3>Your job</h3><button class="lnk" ${act('tab', 'career')}>Career</button></div>${bar('Board', c.board)}${bar('Fans', c.fans)}${bar('Players', mood(G), moral(mood(G)))}<p style="margin-top:12px"><span class="sm muted">Target</span><br><b>${esc(goalText(G))}</b></p>${T.p ? `<p class="sm ${ok ? 'good' : 'bad'}">${ok ? 'On course' : `${T.pos - c.goal} place${T.pos - c.goal > 1 ? 's' : ''} short`} at the moment.</p>` : ''}</div>`;
}
export const mailItem = (G, m) => {
  const p = m.p && G.players[m.p];
  return `<li class="mail"><div class="row"><span class="sm muted grow">${esc(m.from)}${m.r ? ` · MD ${Math.min(lastMd(G), m.r)}` : ''}</span>${p ? pbtn(p, 'Player details') : ''}</div><b>${esc(m.subj)}</b><p>${esc(m.text)}</p>${m.opts ? (m.res === undefined ? `<div class="opt">${m.opts.map((o, i) => `<button class="btn sml" ${act('ans', i)} data-k="${m.id}">${esc(o)}</button>`).join('')}</div>` : `<p class="note" style="margin-top:8px">${m.pick ? `<b>${esc(m.pick)}.</b> ` : ''}${esc(m.res)}</p>`) : ''}</li>`;
};
export function inboxCard(G) {
  const l = G.car.inbox;
  const open = l.filter((m) => m.opts && m.res === undefined);
  const rec = l
    .filter((m) => m.r >= G.round - 1 && m.s === G.car.season && !open.includes(m))
    .slice(0, open.length ? 1 : 2);
  const show = [...open, ...rec];
  return show.length
    ? `<div class="card"><div class="hd"><h3>Inbox${open.length ? ` <span class="cnt">${open.length}</span>` : ''}</h3><span class="row">${open.length ? `<button class="lnk" ${act('ansAll')}>Leave it to my assistant</button>` : ''}<button class="lnk" ${act('inbox')}>All messages</button></span></div><ul class="li">${show.map((m) => mailItem(G, m)).join('')}</ul></div>`
    : '';
}
export const trainCard = (G) =>
  `<div class="card"><h3>Training this week</h3>${sel(
    'train',
    Object.entries(TRAIN).map(([k, v]) => [k, v[0]]),
    G.car.train,
    'Training focus',
  )}<p class="sm muted" style="margin-top:8px">${esc(TRAIN[G.car.train][1])}</p></div>`;
on({
  ans: (v, el) => {
    const G = A.G;
    const inD = !!el.closest('dialog');
    const r = answer(G, el.dataset.k, +v);
    A.save();
    render();
    if (inD) openInbox();
    if (r) toast(esc(r), 4200);
  },
  ansAll: () => {
    const G = A.G;
    for (const m of G.car.inbox) if (m.opts && m.res === undefined) answer(G, m.id, m.opts.length - 1);
    A.save();
    render();
    toast('Your assistant has answered your messages. He plays it safe.');
  },
  inbox: () => openInbox(),
  train: (v) => {
    A.G.car.train = v;
    A.save();
    render();
  },
});
const openInbox = () =>
  dialog(
    'Inbox',
    `<ul class="li">${A.G.car.inbox.map((m) => mailItem(A.G, m)).join('') || '<li>No messages yet.</li>'}</ul>`,
  );
// --- round-up ---------------------------------------------------------------
export function roundCard(G) {
  const r = Math.min(lastMd(G), G.round - 1);
  const fx = roundFx(G, r).filter((f) => f.lu);
  if (!fx.length) return '';
  const U = roundUp(G, r);
  const T = table(G);
  return `<div class="card"><div class="hd"><h3>Matchday ${r} round-up</h3><button class="btn sml" ${act('roundup', r)}>Team of the week</button></div>${U.star ? `<div class="row">${cb(U.club[U.star.id])}<p class="grow"><span class="sm muted">Player of the week</span><br>${pbtn(G.players[U.star.id])}</p><b class="num">${U.star.rt.toFixed(1)}</b></div>` : ''}${U.best ? `<div class="row" style="margin-top:10px">${cb(U.best.l.s ? U.best.f.a : U.best.f.h)}<p class="grow"><span class="sm muted">Goal of the week</span><br><b>${esc(G.players[U.best.l.p]?.n || '')}</b> from ${yards(U.best.l)} yards</p><button class="btn sml" ${act('gow', U.best.f.i)} data-m="${U.best.l.m}" data-p="${U.best.l.p}" data-s="${U.best.l.s}">Watch</button></div>` : ''}<p class="sm muted" style="margin-top:10px">Top: ${T.slice(
    0,
    3,
  )
    .map((t) => `${nm2(t.id)} ${t.pts}`)
    .join(', ')}.</p></div>`;
}
on({
  roundup: (r) => {
    const G = A.G;
    const U = roundUp(G, +r);
    if (!U) return;
    const m = new Map(
      U.xi.filter(Boolean).map((p) => [p.id, { ...p, ovr: p.rt.toFixed(1), pos: G.players[p.id].pos }]),
    );
    dialog(
      `Team of the week, matchday ${r}`,
      `${pitch({ formation: '4-3-3', xi: U.xi.map((p) => p?.id) }, m, { c1: '#f3f1ec', c2: '#161616' }, { locs: false })}<ul class="li" style="margin-top:14px">${U.xi
        .filter(Boolean)
        .map(
          (p) =>
            `<li class="row">${cb(U.club[p.id], 'bdg s')}<span class="grow">${pbtn(G.players[p.id])}</span><b class="num">${p.rt.toFixed(1)}</b></li>`,
        )
        .join('')}</ul>`,
    );
  },
  gow: (i, el) => {
    const f = A.G.fx[+i];
    const { m, p, s } = el.dataset;
    const l = (f.sh || f.ev.filter((e) => e[0] === 'goal' && e[6]).map((e) => e[6])).filter((h) => h.s === +s);
    dialog(
      'Goal of the week',
      `<p style="margin-bottom:10px">${esc(cname(f.h))} ${f.sc.join('–')} ${esc(cname(f.a))}</p>${
        (openShot(
          i,
          s,
          l.findIndex((h) => h.m === +m && h.p === +p && h.o === 'goal'),
        ),
        shotsBox(i))
      }`,
    );
  },
});
export const crest = (b) =>
  b.badge ? badge({ ...b.badge, c1: b.c1, c2: b.c2 }) : clubBadge({ id: b.orig, c1: b.c1, c2: b.c2 }, 'bdg');
export function careerView() {
  const G = A.G;
  const k = A.tab.career || 'you';
  const top = `<h1>Career</h1><div class="tabs">${[
    ['you', 'You'],
    ['club', 'Build the club'],
    ['rivals', 'Rival managers'],
  ]
    .map(([v, t]) => `<button ${act('sub', v)} data-k="career" ${v === k ? 'aria-current="true"' : ''}>${t}</button>`)
    .join('')}</div>`;
  if (k !== 'you') return `<div class="stack">${top}${k === 'club' ? clubHouse(G) : rivalsView(G)}</div>`;
  const c = G.car;
  const me = table(G).find((t) => t.id === YOU);
  const got = Object.keys(ACH).filter((k) => c.ach[k]);
  const left = Object.keys(ACH).filter((k) => !c.ach[k]);
  const cups = (c.cupsWon || []).slice().reverse();
  const titles = c.hist.filter((h) => h.pos === 1).length;
  return `<div class="stack">${top}<div class="grid g2"><div class="stack">${jobCard(G).replace(/<button class="lnk".*?<\/button>/, '')}${mgrCard(G)}<div class="card seas"><h3>Seasons</h3><div class="tw"><table><thead><tr><th class="t">Season</th><th class="t">Club</th><th>Place</th><th>Pts</th><th class="t">Target</th></tr></thead><tbody><tr class="you"><td class="t">${seasonName(G)}</td><td class="t"><span class="clb">${cb(YOU, 'bdg s')}<span class="ell">${esc(cname(YOU))}</span></span></td><td>${me.p ? ord(me.pos) : '–'}</td><td>${me.pts}</td><td class="t muted">${G.over ? '' : 'Now'}</td></tr>${c.hist
    .slice()
    .reverse()
    .map(
      (h) =>
        `<tr><td class="t">${h.s}</td><td class="t"><span class="clb">${crest(h.badge).replace('class="bdg"', 'class="bdg s"')}<span class="ell">${esc(h.club)}</span></span></td><td class="${h.pos === 1 ? 'b good' : ''}">${ord(h.pos)}${h.div ? `<br><span class="sm muted">${LEAGUES[h.div]}</span>` : ''}</td><td>${h.pts}</td><td class="t ${h.met ? 'good' : 'bad'}">${h.met ? 'Met' : 'Missed'}</td></tr>`,
    )
    .join(
      '',
    )}</tbody></table></div>${titles ? `<p style="margin-top:10px"><b>${titles}</b> league title${titles > 1 ? 's' : ''}.</p>` : ''}${cups.length ? `<h3 style="margin:16px 0 6px">Cups won</h3><ul class="li">${cups.map((x) => `<li class="row"><span class="cupi">${ic.cup}</span><b class="grow">${NAME[x.k]}</b><span class="muted">${x.y}</span></li>`).join('')}</ul>` : ''}</div>
  ${
    c.hist.length
      ? `<div class="card"><h3>Roll of honour</h3><ul class="li">${c.hist
          .slice()
          .reverse()
          .map(
            (h) =>
              `<li><b>${h.s}</b><br><span class="sm">${h.div ? `${LEAGUES[h.div]} champions` : 'Champions'}: ${esc(h.champ)}. Top scorer: ${esc(h.boot)} (${h.bootN}). Player of the season: ${esc(h.poty)}.</span></li>`,
          )
          .join('')}</ul></div>`
      : ''
  }</div>
  <div class="card"><h3>Achievements <span class="muted">${got.length} of ${Object.keys(ACH).length}</span></h3>${got.length ? '' : '<p class="muted">None yet.</p>'}<ul class="ach">${got.map((k) => `<li class="on">${ic.cup}<div><b>${ACH[k][0]}</b><p class="sm">${ACH[k][1]}</p><p class="sm muted">${esc(c.ach[k])}</p></div></li>`).join('')}</ul><details style="margin-top:12px"><summary class="b">Still to win (${left.length})</summary><ul class="ach" style="margin-top:10px">${left.map((k) => `<li><div><b>${ACH[k][0]}</b><p class="sm">${ACH[k][1]}</p></div></li>`).join('')}</ul></details></div></div></div>`;
}
export const celebrate = (keys) => {
  if (keys?.length) {
    toast(`${ic.cup}<span>Achievement: ${keys.map((k) => `<b>${ACH[k][0]}</b>`).join(', ')}</span>`, 5500);
  }
};
// --- end of a season ---------------------------------------------------------
export function endCard(G) {
  const c = G.car;
  if (!c.closed) {
    const n = seasonAch(G);
    if (n.length) setTimeout(() => celebrate(n), 400);
    A.save();
  }
  const v = verdict(G);
  const jobs = offers(G, v.sacked);
  const { rank } = finalRanks(G);
  // League Two is not played, so a club that goes down there is away for a year
  const away = v.to === 'l2';
  const nx = seasonName(G, away ? 2 : 1);
  const the = (k) => (k === 'l1' || k === 'l2' ? LEAGUES[k] : `the ${LEAGUES[k]}`);
  const say = v.sacked
    ? 'The board have decided to make a change. You have lost your job, but other clubs are interested.'
    : v.down
      ? `Relegated. The board ${c.board < 40 ? 'are furious, but' : 'still believe in you and'} want you to lead the club straight back up. ${away ? `If you stay, the next season you play is ${nx}, after a year in League Two.` : `If you stay, you play next season in ${the(v.to)}.`}`
      : v.up
        ? `Promoted! Next season you play in ${the(v.to)}, against bigger clubs and with more money to spend.`
        : v.met
          ? `Target met: ${low(goalText(G))}. The board are pleased.`
          : `The target was missed (${low(goalText(G))}), but the board are giving you another season.`;
  return `<div class="card stack"><h2>${v.sacked ? 'You have been sacked' : 'What next?'}</h2><p>${esc(say)}</p>${v.sacked ? '' : `<button class="btn p big" ${act('season')}>Start ${nx}</button>${G.bank !== null ? `<p class="sm muted">Prize money for finishing ${ord(v.pos)}: ${money(v.prize)}.${v.extra ? ` ${v.up ? `Promotion is worth another ${money(v.extra)}` : `Clubs that go down get ${money(v.extra)} to soften the blow`}.` : ''} You also keep half of any money left over. Players get a year older, clubs go up and down, and the summer window opens.</p>` : ''}`}<h3 style="margin-top:18px">Job offers</h3><ul class="li">${jobs.map((id) => `<li class="row">${cb(id)}<div class="grow"><b>${esc(cname(id))}</b><div class="sm muted">Finished ${ord(rank[leagueOf(G, id)].indexOf(id) + 1)} in ${the(leagueOf(G, id))}, squad rating ${strengthOf(G, id).toFixed(0)}</div></div><button class="btn sml ${v.sacked ? 'p' : ''}" ${act('season', id)}>Take job</button></li>`).join('')}</ul></div>`;
}
on({
  season: async (id) => {
    const G = A.G;
    if (
      id &&
      !(await ask(
        `Take over at ${cname(id)}?`,
        `You will leave ${cname(YOU)} and start next season with your new squad.`,
        'Take the job',
      ))
    ) {
      return;
    }
    const N = nextSeason(G, id || null);
    A.G = N;
    A.tab = {};
    A.screen = 'hub';
    A.saveNow();
    render();
    scrollTo(0, 0);
    toast(`Welcome to ${seasonName(N)}.`);
  },
});
