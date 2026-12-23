// The quick match: the same engine and the same decisions as the full one, seen from above. It runs in three parts
// and stops at half-time and after 70 minutes with an overview and a few choices. Takes about a minute.
import { A, on, act, esc, render, cname, vsBar, $ } from './ui.js';
import { mn } from './viz.js';
import { say } from './commentary.js';
import { sceneLive, playClip } from './clips.js';
import { decision, verdict } from './dugout.js';
import { play } from './sound.js';
import { shootBox } from './shootview.js';
import {
  TALK,
  slot,
  step,
  record,
  later,
  stopTimer,
  finish,
  scorers,
  flush,
  onTop,
  acesBtn,
  through,
  aggOf,
} from './matchview.js';

const PACE = 55;
const LATE = 70;
const part = (min) => (min < 46 ? 0 : min < LATE ? 1 : min < 190 ? 2 : 3);
const NAMES = ['First half', 'Second half', 'The last twenty', 'Extra time'];

/** One question from the match in each part, and always for penalties. Your assistant answers the rest. */
function isMine(L) {
  const M = L.M;
  if (M.pend.mom?.kind === 'pen' || M.pend.so) return true;
  return !A.G.live.acts.some((x) => x[1] === 'call' && x[2] !== 'auto' && part(x[0]) === part(M.min));
}
export function quickTick() {
  const L = A.live;
  const M = L.M;
  const n = M.ev.length;
  step();
  if (M.pend) {
    const stop = M.min === 46 || M.min === LATE;
    if (isMine(L) && (!stop || M.pend.mom?.kind === 'pen')) return pause(L);
    record('call', 'auto');
    if (M.pend) return pause(L);
  }
  const ev = M.ev.slice(n);
  if (M.done) return finish();
  if (ev.some((e) => e.t === 'et')) return extra(L);
  if (M.min === 46 || M.min === LATE) return takeStock(L);
  const goal = ev.filter((e) => e.t === 'goal').at(-1);
  if (goal) cheer(L, goal);
  render();
  later(goal ? 1300 : PACE);
}
function cheer(L, e) {
  L.goal = e;
  play(e.s === L.s ? 'goal' : 'against');
}
function pause(L) {
  L.paused = true;
  play('whistle');
  A.saveNow();
  render();
}
/** Half-time or 70 minutes: the picture so far and one question about it. */
function takeStock(L) {
  L.paused = true;
  L.stop = L.M.min === 46 ? 'ht' : 'late';
  L.goal = null;
  record('brief', L.stop === 'late');
  play('whistle');
  A.saveNow();
  render();
}
/** Level after ninety minutes in a cup tie. */
function extra(L) {
  L.paused = true;
  L.stop = 'et';
  L.goal = null;
  play('whistle');
  A.saveNow();
  render();
}
/** After an answer: show what came of it, then carry on, or stay at the stop. */
export function quickAfter(ev) {
  const L = A.live;
  const M = L.M;
  if (M.done) return finish();
  const goal = ev.filter((e) => e.t === 'goal').at(-1);
  if (goal) cheer(L, goal);
  if (ev.some((e) => e.t === 'et')) return extra(L);
  L.paused = !!M.pend || !!L.stop || L.stage === 'pre';
  render();
  if (!L.paused) later(1700);
}
/** A reloaded match stands where it stood. */
export function quickResume(L) {
  L.stop = L.M.min === 46 ? 'ht' : L.M.min === LATE ? 'late' : L.M.min === 190 ? 'et' : '';
}

const rows = (L) => {
  const M = L.M;
  const l = M.ev
    .map((e, i) => [e, i])
    .filter(
      ([e]) =>
        ['goal', 'red', 'inj', 'ht', 'ace', 'et', 'so', 'sk'].includes(e.t) ||
        (e.t === 'call' && !e.au) ||
        (e.l && (e.x >= 0.2 || e.k === 'pen')) ||
        (e.t === 'sub' && e.s === L.s && e.why !== 'inj'),
    )
    .reverse()
    .slice(0, 14);
  return l.length
    ? `<ol class="kev">${l
        .map(
          ([e, i]) =>
            `<li class="${e.t === 'goal' ? (e.s === L.s ? 'us' : 'them') : ''}"><span class="mn2 num">${mn(e.m)}</span><span class="grow">${say(e, M)}</span>${e.l ? `<button class="btn sml" ${act('qclip', i)}>Watch</button>` : ''}</li>`,
        )
        .join('')}</ol>`
    : '<p class="muted">Nothing to report yet.</p>';
};
function action(L) {
  const M = L.M;
  const me = M.s[L.s];
  const pre = L.stage === 'pre';
  const canTalk = (pre && !me.talked) || (L.stop === 'ht' && me.talked !== 2);
  const talk = canTalk
    ? `<h3>${pre ? 'Team talk before kick-off' : 'Half-time team talk'}</h3><div class="talk">${Object.entries(TALK)
        .map(
          ([k, [t, x]]) =>
            `<button class="choice" ${act('talk', k)}><b>${t}</b><span class="sm muted">${x}</span></button>`,
        )
        .join('')}</div>`
    : (pre || L.stop === 'ht') && L.mood
      ? `<p class="note ok">${esc(L.mood)}</p>`
      : '';
  const tools = `<div class="row wrap qtools">${pre ? '' : acesBtn(L)}<button class="btn sml" ${act('toLive')}>${pre ? 'Play it live instead' : 'Take over live from here'}</button></div>`;
  if (pre) {
    return `<div class="card stack">${talk}<button class="btn p big" ${act('qgo')}>Kick off</button>${tools}</div>`;
  }
  if (L.stop) {
    const d = M.score[L.s] - M.score[1 - L.s];
    const how = d > 0 ? 'You are in front.' : d < 0 ? 'You are behind.' : 'All square.';
    return `<div class="card stack"><div class="hd"><h2>${{ ht: 'Half-time', late: 'Twenty to go', et: 'Extra time' }[L.stop]}</h2><span class="muted">${how}</span></div>${talk}${M.pend ? decision(L) : L.verdict ? verdict(L.verdict) : ''}<button class="btn p big" ${act('qgo')}>${{ ht: 'Start the second half', late: 'Play to the end', et: 'Start extra time' }[L.stop]}</button>${tools}</div>`;
  }
  if (M.pend) return '';
  const e = L.goal && M.min - L.goal.m < 4 ? L.goal : null;
  return `<div class="card stack ${e ? (e.s === L.s ? 'qg us' : 'qg them') : ''}"><div class="hd"><h2>${e ? (e.k === 'og' ? 'Own goal' : 'Goal') : NAMES[part(M.min)]}</h2><span class="muted num">${mn(M.min)}</span></div>${e ? `<p>${say(e, M)}</p>` : L.verdict && M.min - L.verdict.m < 12 ? verdict(L.verdict) : `<p>${lastWord(L)}</p>`}<div class="row wrap"><button class="btn ${L.paused ? 'p' : ''}" ${act('play')}>${L.paused ? 'Carry on' : 'Pause'}</button>${tools}</div></div>`;
}
const lastWord = (L) => {
  const e = L.M.ev.filter((x) => !['tac', 'role', 'call'].includes(x.t)).at(-1);
  return e ? say(e, L.M) : 'The match is under way.';
};
export const quickView = (L) =>
  `<div class="nobar live quick"><div class="slab">${vsBar(L.f.h, L.f.a, '<span id="lv-mid"></span><small id="lv-clk"></small>')}<div class="clock"><i id="lv-pct"></i></div><div id="lv-sc"></div></div><div id="qk-act"></div><div class="grid g2"><div class="card"><h3>How it is going</h3><div id="qk-mo"></div></div><div class="card"><h3>Key moments</h3><div id="qk-ev"></div></div></div><div id="lv-dec"></div></div>`;
export function quickUpdate(L) {
  if (L.stage === 'end' || !$('#qk-act')) return false;
  const M = L.M;
  slot(
    'lv-mid',
    M.score.join('–') +
      (M.so ? `<em class="pk">${M.so.k.map((l) => l.reduce((t, x) => t + x, 0)).join('–')} pens</em>` : ''),
  );
  slot(
    'lv-clk',
    (L.stage === 'pre' ? 'Ready' : M.so ? 'Pens' : L.stop === 'ht' ? 'HT' : L.stop === 'et' ? 'ET' : mn(M.min)) +
      aggOf(M),
  );
  $('#lv-pct').style.width = through(M) + '%';
  slot('lv-sc', scorers(M));
  slot('qk-act', action(L));
  slot('qk-mo', M.min > 2 ? onTop(L) : `<p class="muted">${esc(cname(L.f.h))} against ${esc(cname(L.f.a))}.</p>`);
  slot('qk-ev', rows(L));
  const pop = M.pend?.so ? shootBox(L) : M.pend && !L.stop ? decision(L) : '';
  if (pop && !$('#lv-dec')._h) L.asked = Date.now();
  slot('lv-dec', pop);
  if (pop) $('#lv-dec .dec').focus({ preventScroll: true });
  return true;
}
on({
  qgo: () => {
    const L = A.live;
    if (L.M.pend) record('call', 'auto');
    if (L.M.done) return finish();
    L.stage = 'play';
    L.stop = '';
    L.verdict = null;
    L.paused = false;
    play('whistle');
    render();
    scrollTo({ top: 0, behavior: 'smooth' });
    later(350);
  },
  qclip: (i) => {
    const L = A.live;
    const e = L.M.ev[+i];
    if (!e?.l && !e?.clip) return;
    if (!L.quick && L.stage !== 'end' && !L.paused && flush(true)) return;
    stopTimer();
    if (!L.stop && !L.M.pend) L.paused = true;
    render();
    playClip(e.l || e.clip, sceneLive(L, e));
  },
});
