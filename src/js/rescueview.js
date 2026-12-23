// Rescue missions on screen: pick one, play it, see your stars. Nothing here touches a saved season.
import { A, D, on, act, esc, render, toast, dialog, closeDialog, ic } from './ui.js';
import * as store from './store.js';
import { clubBadge } from './badge.js';
import { MISSIONS, daily, stage, starsFor } from './rescue.js';
import { startLive, stopTimer } from './matchview.js';

const KEY = 'missions';
/** Best stars for each mission: {id: n}. */
let best = {};
let cur = null;
export async function loadMissions() {
  best = (await store.get(KEY)) || {};
}
const today = () => {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
};
const find = (id) => MISSIONS.find((m) => m.id === id) || daily(D, id);
const stars = (n, of = 3) =>
  `<span class="stars" role="img" aria-label="${n} of ${of} stars">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}">${ic.star}</i>`).join('')}</span>`;
const badgeOf = (id) => clubBadge(D.clubs.find((c) => c.id === id));
const total = () => MISSIONS.reduce((t, m) => t + (best[m.id] || 0), 0);
/** How many days in a row, ending today or yesterday, the daily mission has been won. */
function streak() {
  const d = new Date(today() + 'T12:00:00');
  const key = () => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
  let n = 0;
  if (!best[key()]) d.setDate(d.getDate() - 1);
  while (best[key()]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
const card = (m) =>
  `<button class="miss" ${act('mission', m.id)}><span class="row">${badgeOf(m.me)}<span class="scl num">${m.sc.join('–')}</span>${badgeOf(m.them)}<span class="sm muted num right">${m.at}'</span></span><b>${esc(m.name)}</b>${stars(best[m.id] || 0)}</button>`;

export function rescueCard() {
  const m = daily(D, today());
  const s = streak();
  return `<div class="card rescue"><div class="hd"><h3>Rescue missions</h3><span class="sm muted">${total()} of ${MISSIONS.length * 3} stars</span></div><p>Take over a match that is already in trouble. A few minutes each, and your season is not affected.</p><button class="miss day" ${act('mission', m.id)}><span class="row">${badgeOf(m.me)}<span class="scl num">${m.sc.join('–')}</span>${badgeOf(m.them)}<span class="grow"><b>Today’s mission</b><span class="sm">${esc(m.text)}</span></span></span><span class="row">${stars(best[m.id] || 0)}${s ? `<span class="sm right">${s} day${s > 1 ? 's' : ''} in a row</span>` : ''}</span></button><div class="missl">${MISSIONS.map(card).join('')}</div></div>`;
}
const goals = (m, list = null) =>
  `<ul class="mst">${m.stars.map((s, i) => `<li class="${list?.[i] ? 'on' : ''}">${ic.star}<span>${esc(s.t)}</span></li>`).join('')}</ul>`;
on({
  mission: (id) => {
    const m = find(id);
    const c = (k) => D.clubs.find((x) => x.id === k).name;
    dialog(
      m.name,
      `<p><b>${esc(c(m.me))}</b> ${m.sc.join('–')} ${esc(c(m.them))}, ${m.at} minutes, ${m.home ? 'at home' : 'away'}.</p><p style="margin:8px 0 14px">${esc(m.text)}</p>${goals(m)}<p class="sm muted" style="margin:12px 0">You have one ace to play, from three.</p><div class="row wrap"><button class="btn p" ${act('missionGo', id)}>Take over</button><button class="btn" ${act('missionGo', id)} data-k="quick">Play it as a quick match</button></div>`,
    );
  },
  missionGo: async (id, el) => {
    const quick = el.dataset.k === 'quick';
    if (A.G && !A.G.temp) await A.saveNow();
    const m = find(id);
    const x = stage(D, m);
    if (!x) return void toast('That mission could not be set up.');
    closeDialog();
    cur = m;
    x.G.ch = { now: null, hist: [], aces: ['legs', 'crowd', 'gamble'], offer: null };
    x.G.live.quick = quick;
    A.G = x.G;
    A.tab = {};
    startLive(true);
    A.live.tab = 'plan';
    render();
  },
  missionEnd: async () => {
    stopTimer();
    A.live = null;
    A.G = null;
    const last = await store.get('last');
    try {
      if (last) A.G = await store.loadGame(last);
    } catch {
      /* the season can still be opened from the home screen */
    }
    A.home();
  },
});
/** Called when a mission's match ends. */
export function missionDone(f) {
  const n = starsFor(cur, f);
  if (n > (best[cur.id] || 0)) {
    best[cur.id] = n;
    store.put(KEY, best);
  }
}
export function missionResult(f) {
  const s = f.h === 'YOU' ? 0 : 1;
  const [gf, ga] = [f.sc[s], f.sc[1 - s]];
  const got = cur.stars.map((x) => x.ok(gf - ga, gf, ga, cur.sc));
  const n = got.filter(Boolean).length;
  return `<div class="card chap ${n ? 'won' : ''}"><div class="hd"><h2>${esc(cur.name)}</h2>${stars(n)}</div><p>${['Not this time. The same match is waiting if you want another go.', 'A start. There is more in it.', 'Very good. One star still out there.', 'Perfect. Nobody could have asked for more.'][n]}</p>${goals(cur, got)}<div class="row wrap" style="margin-top:14px"><button class="btn p" ${act('mission', cur.id)}>Try again</button><button class="btn" ${act('missionEnd')}>Back to the start page</button></div></div>`;
}
