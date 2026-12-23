// The live match: the clock, the clips, the controls and the panels.
import {
  A,
  on,
  act,
  esc,
  render,
  seg,
  cb,
  cname,
  nm2,
  vsBar,
  ticks,
  dialog,
  closeDialog,
  toast,
  ic,
  sel,
  ask,
  pface,
  $,
} from './ui.js';
import { YOU, buildMatch, commit, playRound, table, zone, roundFx } from './season.js';
import { divOf } from './world.js';
import { fxAt, nextFx, cupDone, dueCup } from './cups.js';
import { shootBox } from './shootview.js';
import { FORMATIONS } from './team.js';
import { tactics, E } from './editor.js';
import { shotsBox, flow, mn, along } from './viz.js';
import { swingOf } from './momentum.js';
import { Stage } from './highlight.js';
import { decision, verdict, worthBox, presets, playerBox, inflBox, callList } from './dugout.js';
import { PLANS, ROLES, outlook } from './control.js';
import { play, soundOn, setSound } from './sound.js';
import { side, N, xiBad } from './matchday.js';
import { sceneLive } from './clips.js';
import { trait, traitName } from './traits.js';
import { SHOUT, say } from './commentary.js';
import { cmp, review } from './report.js';
import { LIVE } from './aces.js';
import { covers } from './autopilot.js';
import { aceCard } from './chapterview.js';
import { quickView, quickUpdate, quickTick, quickAfter, quickResume } from './quickview.js';
import { missionDone } from './rescueview.js';

// --- live ---------------------------------------------------------------
const SPEED = { slow: 1500, normal: 750, fast: 240 };
const RATE = { slow: 0.8, normal: 1, fast: 1.4 };
const HT = 'Half-time. Look at the numbers and make your changes.';
const ET = (M) =>
  `Level ${M.agg ? 'on aggregate ' : ''}after ninety minutes, so there are thirty more to play. Who still has the legs for it?`;
/** The score over both legs, for the second leg of a play-off. */
export const aggOf = (M) => (M.agg ? ` · ${M.score.map((x, i) => x + M.agg[i]).join('–')} agg` : '');
/** 46 and 190 are the two breaks. */
const atBreak = (M) => M.min === 46 || M.min === 190;
const breakSay = (M) => (M.min === 46 ? HT : M.min === 190 ? ET(M) : '');
/** Minutes of football still to come, and how far along we are. */
export const through = (M) => Math.min(100, (M.mo.length / (M.et ? M.et + 30 : M.end)) * 100);
let timer = null;
export function startLive(resume, quick = false) {
  const G = A.G;
  const f = resume ? fxAt(G, G.live.i) : nextFx(G);
  const M = buildMatch(G, f);
  const s = side(f);
  M.s[s].autoSubs = resume ? G.live.auto : true;
  const others = f.cup
    ? []
    : roundFx(G, f.r)
        .filter((x) => x !== f && !x.sc)
        .map((x) => ({ f: x, M: buildMatch(G, x) }));
  const L = (A.live = { f, M, s, others, paused: true, speed: A.pref('speed') || 'normal', tab: 'feed', stage: 'pre' });
  L.quick = resume ? !!G.live.quick : quick;
  if (!resume) {
    G.live = { i: f.i, acts: [], min: 0, auto: true, askAt: 0, mg: 5, quick };
    M.ask = s;
    A.save();
  } else {
    const q = G.live.acts.slice();
    const to = G.live.min;
    G.live.askAt ??= to;
    const due = () => {
      while (q.length && q[0][0] === M.min) doAct(M, s, q.shift());
    };
    while (M.min < to && !M.done) {
      due();
      if (M.pend) M.penalty('auto');
      if (M.done) break;
      M.ask = M.min >= G.live.askAt ? s : null;
      M.step();
      others.forEach((x) => x.M.step());
    }
    while (q.length) doAct(M, s, q.shift());
    M.ask = s;
    L.stage = M.min ? 'play' : 'pre';
    if (atBreak(M)) L.stop = breakSay(M);
    if (L.quick) quickResume(L);
    if (M.done) {
      finish();
      return;
    }
  }
  A.screen = 'live';
  render();
  scrollTo(0, 0);
}
function doAct(M, s, [, k, a, b]) {
  if (k === 'tac') M.setTactics(s, { [a]: b });
  else if (k === 'form') M.setFormation(s, a);
  else if (k === 'sub') return M.sub(s, a, b);
  else if (k === 'auto') M.s[s].autoSubs = a;
  else if (k === 'talk') return M.talk(s, a);
  else if (k === 'shout') return M.shout(s, a);
  else if (k === 'pen') return M.penalty(a);
  else if (k === 'call') return M.choose(a, b);
  else if (k === 'so') return M.penaltyKick(a);
  else if (k === 'brief') return M.brief(a);
  else if (k === 'ace') return M.ace(a);
  else if (k === 'role') M.setRole(s, a, b);
  else if (k === 'plan') M.setTactics(s, PLANS[a][2]);
}
export function record(k, a, b) {
  const L = A.live;
  const x = [L.M.min, k, a, b];
  const r = doAct(L.M, L.s, x);
  if (r === false) return false;
  A.G.live.acts.push(x);
  A.G.live.min = L.M.min;
  A.save();
  return r ?? true;
}
export function stopTimer() {
  clearTimeout(timer);
  timer = null;
}
export const later = (ms, f = tick) => {
  stopTimer();
  timer = setTimeout(f, ms);
};
export function step() {
  const L = A.live;
  const ev = L.M.step();
  const sc = L.others.map((x) => x.M.score.join());
  L.others.forEach((x) => x.M.step());
  L.others.forEach((x, i) => {
    if (x.M.score.join() !== sc[i]) {
      const g = x.M.ev.filter((e) => e.t === 'goal').at(-1);
      L.tick = `${mn(L.M.min)} ${cname(x.f.h)} ${x.M.score.join('–')} ${cname(x.f.a)}${g ? ` (${N(g.p)})` : ''}`;
    }
  });
  A.G.live.min = L.M.min;
  if (L.M.min % 10 === 0) A.save();
  return ev;
}
function tick() {
  const L = A.live;
  if (!L || L.paused || A.screen !== 'live') return;
  if (L.quick) return quickTick();
  handle(step());
}
const CLIPS = { all: 'every shot', good: 'good chances', goals: 'goals only' };
const clips = () => (CLIPS[A.pref('clips')] ? A.pref('clips') : 'all');
const GOOD = { slow: 0.07, normal: 0.12, fast: 0.22 };
/** Anything that can be shown on the pitch: shots, own goals and goals the video check took away. */
const seen = (e) => !!e.l || !!e.clip || e.t === 'goal';
/** Whether you have asked to see this one. By default that is every shot by either side. */
const wanted = (e) => {
  if (!seen(e)) return false;
  const c = clips();
  if (c === 'all' || e.t === 'goal' || e.t === 'var' || e.t === 'sk') return true;
  return c === 'good' && (e.k === 'pen' || e.l.o === 'post' || e.x >= GOOD[A.live.speed]);
};
/** Show shots as clips before the score and commentary give them away. */
function handle(ev) {
  const L = A.live;
  const q = ev.filter(wanted);
  if (!q.length || !L.st) return after(ev);
  L.shown = L.M.sh.length - ev.filter((e) => e.l).length;
  show(q, ev);
}
/** If the scoreboard is covering part of the pitch, bring the pitch back into view. Someone reading further down is left alone. */
function uncover() {
  const z = $('#lv-pz')?.getBoundingClientRect();
  const top = $('.board')?.getBoundingClientRect().bottom;
  if (z && z.top < top - 4 && z.bottom > top + 60) scrollBy({ top: z.top - top - 10, behavior: 'smooth' });
}
function show(q, ev) {
  const L = A.live;
  const e = q.shift();
  L.frozen = ev;
  L.queue = q;
  L.clip = sceneLive(L, e);
  L.clipT = `${mn(e.m)} ${N(e.p)}`;
  // small chances start at the last pass, so that seeing them all does not slow the match down
  const c = L.st.play(L.clip, RATE[L.speed], e.t !== 'goal' && !(e.x >= 0.12) && e.t !== 'var' && L.speed !== 'slow');
  render();
  uncover();
  later(c.hit + 40, () => {
    reveal(e);
    if (q.length) later(c.end - c.hit, () => show(q, ev));
    else after(ev, c.end - c.hit);
  });
}
const HOW = { save: 'Saved', wide: 'Wide', over: 'Over the bar', block: 'Blocked', post: 'Off the post' };
const OUT = { offside: 'Offside', foul: 'Foul', hand: 'Handball' };
function reveal(e) {
  const L = A.live;
  const us = e.s === L.s;
  if (e.t === 'goal') {
    banner(
      us ? 'us' : 'them',
      `${G2(e.p)}<b>${e.k === 'og' ? 'Own goal' : 'Goal'}</b><span>${esc(N(e.p))} ${mn(e.m)}</span><span class="num">${e.sc.join('–')}</span>`,
      2100,
    );
    play(us ? 'goal' : 'against');
    return;
  }
  const t = e.t === 'sk' && e.ok ? 'Scored' : e.t === 'var' ? `No goal. ${OUT[e.k]}` : HOW[e.l.o];
  banner(
    'small ' + (us ? 'us' : 'them'),
    `<b>${t}</b><span>${esc(N(e.p))}, ${esc(cname(e.s ? L.f.a : L.f.h))}</span>`,
    1500,
  );
  play(e.ok ? (us ? 'goal' : 'against') : 'ooh');
}
function after(ev, hold = 0) {
  const L = A.live;
  if (!L) return;
  L.frozen = null;
  L.queue = null;
  L.cel = false;
  L.shown = null;
  if (L.quick) return quickAfter(ev);
  const mine = ev.filter((e) => e.s === L.s);
  if (ev.some((e) => e.t === 'ht')) {
    play('whistle');
    L.paused = true;
    L.stop = HT;
    L.tab = 'plan';
  } else if (ev.some((e) => e.t === 'et')) {
    play('whistle');
    L.paused = true;
    L.stop = ET(L.M);
    L.tab = 'plan';
  } else if (L.M.mg?.life) {
    // injuries and red cards have already asked for a decision
  } else if (mine.some((e) => e.t === 'red')) {
    L.paused = true;
    L.stop = 'You are down to ten men. Do you want to change anything?';
    L.tab = 'plan';
  } else if (mine.some((e) => e.t === 'inj')) {
    L.paused = true;
    L.stop = 'You have an injured player. Your bench has reacted; check you are happy with it.';
    L.tab = 'plan';
  }
  if (L.M.pend && hold > 200) {
    L.cel = true;
    render();
    L.frozen = [];
    later(hold, () => after([]));
    return;
  } // let the celebration finish first
  if (L.M.pend) {
    const m = !!L.M.pend.mom || !!L.M.pend.so;
    if (!L.M.pend.so) play('whistle');
    L.verdict = null;
    render();
    if (!m) $('#lv-note')?.scrollIntoView({ block: 'nearest' });
    if (m) A.saveNow();
    return;
  }
  if (L.paused) A.saveNow();
  if (L.M.done) {
    render();
    if (hold) later(hold, finish);
    else finish();
    return;
  }
  render();
  if (!L.paused) later(SPEED[L.speed] + hold);
}
export function finish() {
  const L = A.live;
  const G = A.G;
  stopTimer();
  play('end');
  L.others.forEach((x) => x.M.run());
  // in a rescue mission, only the decisions since you took over are yours
  if (G.temp) L.M.calls = L.M.calls.filter((c) => c.m >= G.live.askAt);
  commit(G, L.f, L.M);
  if (L.f.cup) cupDone(G, L.f);
  if (G.temp) missionDone(L.f);
  G.live = null;
  L.stage = 'end';
  L.paused = true;
  A.screen = 'live';
  A.saveNow();
  render();
  scrollTo(0, 0);
}
/** Settle a chance that is still being shown. Returns true if that ended the match. */
export function flush(pause) {
  const L = A.live;
  if (pause) L.paused = true;
  L.st?.stop();
  if (L.frozen) {
    stopTimer();
    const e = L.frozen;
    const g = e.filter((x) => x.t === 'goal').at(-1);
    if (g) reveal(g);
    after(e);
  }
  if (L.stage === 'end') return true;
  if (L.M.done) {
    finish();
    return true;
  }
  return false;
}
/** Play on without stopping. A level cup tie still stops before extra time, and again before penalties. */
function runTo(min) {
  const L = A.live;
  const et = !!L.M.et;
  const bn = $('#lv-ban');
  if (bn) bn.className = 'ban off';
  stopTimer();
  L.stage = 'play';
  const auto = () => record(L.M.pend.mom ? 'call' : 'pen', 'auto');
  const wait = () => (!et && L.M.et) || L.M.pend?.so;
  while (L.M.min < min && !L.M.done && !wait()) {
    if (L.M.pend) auto();
    else step();
  }
  if (L.M.pend && !wait()) auto();
  L.verdict = null;
  if (L.M.done) finish();
  else {
    L.paused = true;
    L.stop = L.M.pend?.so ? '' : breakSay(L.M);
    L.tab = 'plan';
    A.saveNow();
    render();
  }
}
document.addEventListener('visibilitychange', () => {
  const L = A.live;
  if (document.hidden && L && A.screen === 'live' && L.stage === 'play' && !L.paused) {
    L.paused = true;
    if (!L.frozen) stopTimer();
    render();
  }
});
document.addEventListener('keydown', (e) => {
  const L = A.live;
  if (
    e.code !== 'Space' ||
    !L ||
    A.screen !== 'live' ||
    L.stage === 'end' ||
    L.M.pend ||
    document.querySelector('dialog') ||
    /^(BUTTON|INPUT|SELECT|SUMMARY)$/.test(document.activeElement?.tagName)
  ) {
    return;
  }
  e.preventDefault();
  $('[data-act=play]')?.click();
});
export const TALK = {
  fire: ['Fire them up', 'Passion and energy'],
  calm: ['Keep calm', 'Trust the plan'],
  praise: ['Show belief', 'Tell them how good they are'],
  demand: ['Demand more', 'High standards, no excuses'],
};
const mood = (v) =>
  v >= 0.5
    ? 'They loved that. The dressing room is buzzing.'
    : v > 0.15
      ? 'It went down well.'
      : v > -0.15
        ? 'It made little difference.'
        : 'It went down badly. Some heads dropped.';
on({
  preTab: (v) => {
    A.tab.pre = v;
    E.sel = null;
    render();
  },
  prep: () => {
    A.screen = 'pre';
    A.tab.pre = 'scout';
    render();
    scrollTo(0, 0);
  },
  kick: (v) => {
    const quick = v === 'quick';
    const b = xiBad(A.G);
    const ins = quick ? covers(A.G) : [];
    if (b.length && !quick) {
      A.screen = 'pre';
      A.tab.pre = 'team';
      render();
      toast(esc(b[0].t));
      return;
    }
    startLive(false, quick);
    if (ins.length) toast(esc(ins.map(([out, p]) => `${p.n} comes in for ${out.n}`).join('. ') + '.'), 4500);
  },
  play: () => {
    const L = A.live;
    if (L.M.pend) return;
    L.paused = !L.paused;
    L.stop = '';
    if (L.stage === 'pre') {
      L.stage = 'play';
      play('whistle');
    }
    if (!L.paused && L.tab === 'plan') L.tab = 'feed';
    if (!L.frozen) {
      stopTimer();
      if (!L.paused) later(250);
    }
    render();
  },
  speed: (v) => {
    A.live.speed = v;
    A.pref('speed', v);
    render();
  },
  ltab: (v, el) => {
    const L = A.live;
    if (el.dataset.k && L.tab === v && !L.paused) v = 'feed';
    if (v === 'plan') {
      const was = !L.paused;
      if (flush(true)) return;
      if (was && !L.stop) L.stop = 'Paused while you make changes.';
      if (!L.frozen) stopTimer();
    }
    L.tab = v;
    render();
    // from the dock, bring the panel to the player
    if (el.dataset.k && innerWidth < 900 && v !== 'feed') {
      $('#lv-tabs').scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  },
  sound: () => {
    setSound(!soundOn());
    render();
  },
  highlight: () => {
    const L = A.live;
    if (flush(true) || L.M.pend) return;
    L.stage = 'play';
    L.stop = '';
    if (L.tab === 'plan') L.tab = 'feed';
    L.paused = false;
    stopTimer();
    for (;;) {
      const ev = step();
      if (
        L.M.done ||
        L.M.pend ||
        ev.some((e) => wanted(e) || e.t === 'ht' || e.t === 'et' || (e.s === L.s && ['red', 'inj'].includes(e.t)))
      ) {
        handle(ev);
        return;
      }
    }
  },
  toHt: () => {
    if (!flush(true) && !A.live.M.pend) runTo(46);
  },
  toFt: async () => {
    if (flush(true) || A.live.M.pend) return;
    stopTimer();
    if (
      await ask(
        'Skip to full time?',
        (A.live.M.ko ? 'If it is level you will still be asked about extra time and penalties. ' : '') +
          'The rest of the match is played with your current tactics. You will not be able to make more changes.',
        'Skip to full time',
      )
    ) {
      runTo(999);
    } else render();
  },
  talk: (v) => {
    const L = A.live;
    const r = record('talk', v);
    L.mood = mood(+r);
    A.saveNow();
    render();
  },
  shout: (v) => {
    if (record('shout', v) === false) return;
    const L = A.live;
    L.sh = false;
    const x = L.M.ev.at(-1).v;
    L.shoutSay = x < 0 ? 'Some of them did not like that.' : 'The players respond.';
    render();
    toast(v === 'long' ? 'They will shoot from distance for the next ten minutes.' : L.shoutSay);
  },
  spot: (v) => {
    const L = A.live;
    const n = L.M.ev.length;
    const e = record('pen', v);
    if (!e) return;
    L.stop = '';
    L.shown = L.M.sh.length - 1;
    if (L.st) show([e], L.M.ev.slice(n));
    else after(L.M.ev.slice(n));
  },
  call: (v, el) => {
    const L = A.live;
    const M = L?.M;
    if (!M?.pend?.mom || L.frozen || Date.now() - (L.asked || 0) < 260) return;
    const how = el?.dataset.k;
    if (M.pend.mom.opts[v]?.aim && !how) {
      // a free kick at goal: first choose the spot
      L.aim = { k: +v };
      L.asked = Date.now();
      render();
      $('#lv-dec .aimg, #qk-act .aimg')?.focus({ preventScroll: true });
      return;
    }
    const spot = how === 'aim' && L.aim?.at ? L.aim.at : undefined;
    L.aim = null;
    const n = M.ev.length;
    if (record('call', v === 'auto' ? 'auto' : +v, spot) === false) return;
    L.stop = '';
    L.verdict = M.calls.at(-1);
    const ev = M.ev.slice(n);
    const sh = ev.filter(seen);
    if (sh.length && L.st) {
      L.shown = M.sh.length - ev.filter((e) => e.l).length;
      show(sh, ev);
    } else after(ev);
  },
  so: (v) => kickOff(v),
  shouts: () => {
    A.live.sh = !A.live.sh;
    render();
  },
  mopt: (_, el, e) => {
    e.preventDefault();
    A.live.opts = !A.live.opts;
    render();
  },
  leave: () => {
    if (!flush(true)) A.home();
  },
  aces: () => {
    const L = A.live;
    if (L.M.pend || flush(true)) return;
    stopTimer();
    dialog(
      'Play an ace',
      `<p class="muted">One a match. Once it is played, it is gone.</p><div class="acel">${A.G.ch.aces.map((k) => aceCard(k, act('ace', k))).join('')}</div>`,
      { onClose: render },
    );
  },
  ace: (k) => {
    const L = A.live;
    const n = L.M.ev.length;
    if (!A.G.ch.aces.includes(k) || !record('ace', k)) {
      closeDialog();
      toast('You cannot play that one right now.');
      return;
    }
    A.G.ch.aces.splice(A.G.ch.aces.indexOf(k), 1);
    closeDialog();
    toast(`<span><b>${LIVE[k].name}.</b> ${LIVE[k].text}</span>`, 4000);
    A.saveNow();
    after(L.M.ev.slice(n));
  },
  toQuick: () => {
    const L = A.live;
    if (flush(true)) return;
    stopTimer();
    L.quick = A.G.live.quick = true;
    L.st = null;
    const stopped = !!L.stop;
    L.stop = '';
    if (stopped) quickResume(L);
    L.paused = true;
    render();
  },
  lp: (id) => {
    const L = A.live;
    if (L.M.pend) return;
    const run = !L.paused;
    if (L.stage !== 'pre' && flush(true)) return;
    stopTimer();
    render();
    if (L.M.pend || !L.M.s[L.s].on.some((o) => o.p.id === +id)) return;
    dialog(N(+id), playerBox(L, +id), {
      onClose: () => {
        if (run && A.live === L && A.screen === 'live' && L.paused && L.stage === 'play' && !L.M.pend && !L.stop) {
          L.paused = false;
          later(300);
        }
        render();
      },
    });
  },
  lrole: (v, el) => {
    const id = +el.dataset.k;
    record('role', id, v || null);
    closeDialog();
    render();
    toast(v ? `${esc(N(id))}: ${ROLES[v][0].toLowerCase()}.` : `${esc(N(id))} plays his normal game.`);
  },
  lsub: (v, el) => {
    const o = +el.dataset.k;
    const ok = record('sub', o, +v);
    closeDialog();
    if (ok) toast(`${esc(N(+v))} replaces ${esc(N(o))}.`);
    render();
  },
  'l-plan': (v) => {
    record('plan', v);
    render();
  },
  'l-line': (v) => {
    record('tac', 'line', +v);
    render();
  },
  'l-build': (v) => {
    record('tac', 'build', +v);
    render();
  },
  skip: () => {
    const L = A.live;
    stopTimer();
    const e = L.frozen;
    L.st.stop();
    if (e && L.queue?.length) {
      // two shots in the same minute: this one is over, now the other
      show(L.queue, e);
    } else if (e) {
      const g = e.filter((x) => x.t === 'goal').at(-1);
      if (g) reveal(g);
      after(e);
    } else if (L.M.done) finish();
    else {
      render();
      if (!L.paused) later(150);
    }
  },
  clips: () => {
    const k = Object.keys(CLIPS);
    A.pref('clips', k[(k.indexOf(clips()) + 1) % k.length]);
    render();
  },
  rewatch: () => {
    const L = A.live;
    if (!L.clip || L.frozen || L.M.pend) return;
    stopTimer();
    L.paused = true;
    L.st.play(L.clip, 0.8);
    render();
  },
  'l-ment': (v) => {
    record('tac', 'ment', +v);
    render();
  },
  'l-press': (v) => {
    record('tac', 'press', +v);
    render();
  },
  'l-tempo': (v) => {
    record('tac', 'tempo', +v);
    render();
  },
  'l-focus': (v) => {
    record('tac', 'focus', +v);
    render();
  },
  lform: (v) => {
    record('form', v);
    render();
  },
  lauto: (v) => {
    record('auto', v === 'y');
    A.G.live.auto = v === 'y';
    render();
  },
  toLive: () => {
    const L = A.live;
    stopTimer();
    L.quick = A.G.live.quick = false;
    L.stop = L.stop ? breakSay(L.M) : '';
    L.paused = true;
    render();
  },
  nextRound: () => {
    const G = A.G;
    const cup = A.live ? !!A.live.f.cup : !!dueCup(G);
    A.live = null;
    if (!cup) playRound(G);
    A.saveNow();
    A.screen = 'hub';
    A.tab.main = G.over ? 'end' : 'hub';
    render();
    scrollTo(0, 0);
    A.afterRound?.();
  },
});
/** One answer in a shootout. Each kick is shown, then the next question comes. */
function kickOff(v) {
  const L = A.live;
  const M = L?.M;
  if (!M?.pend?.so || L.frozen || Date.now() - (L.asked || 0) < 260) return;
  const n = M.ev.length;
  if (M.pend.so === 'order' && v === 'five') v = L.five;
  if (v === 'rest') {
    while (M.pend?.so) record('so', 'auto');
    L.five = null;
    return after(M.ev.slice(n));
  }
  if (record('so', v) === false) return;
  L.five = null;
  L.asked = Date.now();
  const ev = M.ev.slice(n);
  const sh = ev.filter(seen);
  L.stop = '';
  if (sh.length && L.st && !L.quick) show(sh, ev);
  else after(ev);
}
const G2 = (id) => (A.G.players[id] ? pface(A.G.players[id], 'face') : '');
let bt;
function banner(cls, html, ms) {
  const b = $('#lv-ban');
  if (!b) return;
  b.className = 'ban ' + cls;
  b.innerHTML = html;
  clearTimeout(bt);
  bt = setTimeout(() => {
    b.className = 'ban off';
  }, ms);
}
function stats(M, s) {
  const [a, b] = M.s;
  const p = Math.round(a.poss / Math.max(1, M.mo.length));
  return (
    cmp('Possession', M.min ? p : 50, M.min ? 100 - p : 50, s, (x) => x + '%') +
    cmp('Expected goals', a.xg, b.xg, s, (x) => x.toFixed(2)) +
    cmp('Shots', a.shots, b.shots, s) +
    cmp('On target', a.sot, b.sot, s) +
    cmp('Corners', a.corners, b.corners, s) +
    cmp('Fouls', a.fouls, b.fouls, s) +
    cmp('Yellow cards', a.yc, b.yc, s)
  );
}
function plan(L) {
  const M = L.M;
  const me = M.s[L.s];
  const T = { ...me.tac };
  return `${M.mg ? presets(T, 'l-plan') : ''}${tactics(T, 'l-')}<div class="grid" style="grid-template-columns:1fr 1fr;margin-top:14px"><label class="fld"><span>Formation</span>${sel(
    'lform',
    Object.keys(FORMATIONS).map((f) => [f, f]),
    me.formation,
    'Formation',
  )}</label><div class="fld"><span>Subs by assistant</span>${seg(
    'lauto',
    [
      ['y', 'On'],
      ['n', 'Off'],
    ],
    me.autoSubs === false ? 'n' : 'y',
    'Assistant makes substitutions',
  )}</div></div>`;
}
const lvCls = (e, L) =>
  e.t === 'goal'
    ? 'goal ' + (e.s === L.s ? '' : 'them')
    : e.t === 'mom'
      ? 'big'
      : e.t === 'amb'
        ? 'amb'
        : ['tac', 'aitac', 'sub', 'talk', 'shout', 'call', 'role', 'fine'].includes(e.t)
          ? 'muted'
          : ['pen', 'var', 'inj', 'red'].includes(e.t) || (e.l && (e.x > 0.22 || e.l.k === 'long'))
            ? 'big'
            : '';
const feedLi = (e, L, fresh) =>
  `<li class="${lvCls(e, L)}${fresh ? ' new' : ''}"><span class="mn num">${mn(e.m)}</span><span>${say(e, L.M)}</span>${e.l || e.clip ? `<button class="lnk" ${act('qclip', L.M.ev.indexOf(e))} aria-label="Watch ${esc(N(e.p))} ${mn(e.m)}">Watch</button>` : ''}</li>`;
/** Only new lines are added, so nothing already on screen is redrawn. */
function syncFeed(L) {
  const el = $('#lv-feed');
  if (!el) return;
  const all = L.M.ev;
  const n = el._n || 0;
  if (!n && !all.length) {
    el.innerHTML = `<li><span class="mn">0'</span><span>The teams are out at ${esc(A.G.clubs[L.f.h].std)}. ${esc(cname(L.f.h))} line up in a ${L.M.s[0].formation}, ${esc(cname(L.f.a))} in a ${L.M.s[1].formation}.</span></li>`;
    return;
  }
  if (all.length <= n) return;
  if (!n) el.innerHTML = '';
  el.insertAdjacentHTML(
    'afterbegin',
    all
      .slice(n)
      .reverse()
      .map((e) => feedLi(e, L, n > 0 || all.length < 3))
      .join(''),
  );
  el._n = all.length;
  el.scrollTop = 0;
}
const liveRt = (l, M, i) => {
  const gk = l.slot === 'GK';
  const ga = M.score[1 - i];
  return Math.max(
    3,
    Math.min(
      10,
      6.5 +
        (l.p.ovr - 78) * 0.018 +
        l.g * 0.95 +
        l.a * 0.55 +
        l.kp * 0.08 -
        l.og * 0.9 -
        l.y * 0.2 -
        (l.r ? 1.3 : 0) +
        Math.sign(M.score[i] - ga) * 0.2 +
        (gk ? l.sv * 0.17 - ga * 0.28 : 0),
    ),
  );
};
const players = (L) => {
  const me = L.M.s[L.s];
  const out = L.M.done || L.M.pend;
  return `<div class="hd"><h3>Your team</h3><span class="sm b num">${5 - me.subs} substitution${me.subs === 4 ? '' : 's'} left</span></div><p class="sm muted">Tap a player to give him an instruction or take him off.</p><ul class="sq">${me.on
    .slice()
    .sort((a, b) => a.i - b.i)
    .map((o) => {
      const l = me.log.get(o.p.id);
      const r = me.roles?.[o.p.id];
      const e = Math.round(o.e);
      const x = [
        l.g && `${l.g} goal${l.g > 1 ? 's' : ''}`,
        l.a && `${l.a} assist${l.a > 1 ? 's' : ''}`,
        l.y && 'booked',
        e < 62 && o.slot !== 'GK' && 'tired',
        r && ROLES[r][0].toLowerCase(),
        !r && traitName(o.p).toLowerCase(),
      ]
        .filter(Boolean)
        .join(', ');
      return `<li><button ${act('lp', o.p.id)} ${out ? 'disabled' : ''}>${pface(o.p)}<span class="ell"><b>${esc(o.p.n)}</b><small>${o.slot}${x ? ' · ' + x : ''}</small></span><span class="sm num ${e < 62 ? 'bad' : 'muted'}">${e}%</span><b class="num rt">${liveRt(l, L.M, L.s).toFixed(1)}</b></button></li>`;
    })
    .join(
      '',
    )}</ul><p class="sm muted key"><span>% is energy left</span><span>The last number is his match rating</span></p>`;
};
const league = (L) => {
  const G = A.G;
  const m = new Map([[L.f, L.M.score], ...L.others.map((x) => [x.f, x.M.score])]);
  const T = table({ order: G.order, inherit: G.inherit, fx: G.fx.map((f) => (m.has(f) ? { ...f, sc: m.get(f) } : f)) });
  return `<ul class="li">${L.others.map((x) => `<li class="fx" style="border-top:0;padding:4px 0;min-height:34px"><span class="h ell">${nm2(x.f.h)}</span><span class="sc num">${x.M.score.join('–')}</span><span class="ell">${nm2(x.f.a)}</span></li>`).join('')}</ul><h3 style="margin:16px 0 6px">Table as it stands</h3><table><tbody>${T.map((t) => `<tr class="${t.id === YOU ? 'you ' : ''}z-${zone(t.pos, divOf(A.G))}"><td class="ps">${t.pos}</td><td class="t">${nm2(t.id)}</td><td>${t.gd > 0 ? '+' : ''}${t.gd}</td><td class="b">${t.pts}</td></tr>`).join('')}</tbody></table>`;
};
function assistant(L) {
  const M = L.M;
  const me = M.s[L.s];
  const op = M.s[1 - L.s];
  const d = M.score[L.s] - M.score[1 - L.s];
  const o = [];
  const out = me.on.filter((x) => x.slot !== 'GK');
  const t = out.filter((x) => x.e < 62).sort((a, b) => a.e - b.e);
  const y = out.filter((x) => me.log.get(x.p.id).y && ['CB', 'RB', 'LB', 'DM'].includes(x.slot));
  if (!M.min) return [];
  if (t.length && me.subs < 5) {
    o.push(
      `${t
        .slice(0, 3)
        .map((x) => x.p.n)
        .join(', ')} ${t.length > 1 ? 'are' : 'is'} tiring. Think about a change.`,
    );
  }
  if (y.length) o.push(`${y[0].p.n} is on a yellow card in a risky position.`);
  if (d < 0 && M.min > 60 && me.tac.ment < 1) {
    o.push('We are behind and running out of time. Push more players forward.');
  }
  if (d > 0 && M.min > 70 && me.tac.ment > 0) o.push('We are ahead. There is no need to keep attacking like this.');
  if (op.xg - me.xg > 0.6) o.push('They are making better chances. Something needs to change.');
  else if (me.xg - op.xg > 0.6 && d <= 0) o.push('We are making the better chances. Keep going.');
  if (op.red > me.red) o.push('They are a player short. Use the width and attack them.');
  if (!o.length) o.push('It is an even game. No need to change much yet.');
  return o.slice(0, 3);
}
const liveWorth = (L) => {
  const V = L.M.views();
  const a = V[L.s];
  const b = V[1 - L.s];
  const home = L.s === 0;
  const q = outlook(a, b, home, L.M.s[L.s].form || 0, L.M.s[1 - L.s].form || 0);
  return `<div class="card" style="margin-bottom:14px"><h3>Is it working?</h3>${worthBox(a, b, home, q, L.M.mg.see)}</div>`;
};
const evDots = (M) => M.ev.filter((e) => e.t === 'goal').map((e) => ({ m: e.m, s: e.s, t: 'goal: ' + N(e.p) }));
const panel = (L, k) => {
  const M = L.M;
  const as = k === 'plan' ? assistant(L) : [];
  return k === 'feed'
    ? '<div class="card"><h3>Commentary</h3><ol class="feed" id="lv-feed" aria-label="Commentary"></ol></div>'
    : k === 'plan'
      ? `${as.length ? `<div class="card" style="margin-bottom:12px"><h3>Your assistant</h3>${ticks(as, null)}</div>` : ''}${M.mg ? liveWorth(L) : ''}<div class="card"><h3>Your plan</h3>${plan(L)}</div>`
      : k === 'shots'
        ? `<div class="card"><h3>Shot map</h3>${shotsBox(L.f.i)}</div>`
        : k === 'stats'
          ? `<div class="card"><h3>Match stats</h3>${stats(M, L.s)}</div>${M.mg ? `<div class="card" style="margin-top:14px"><h3>Your influence</h3>${inflBox(M.infl)}${M.calls.length ? `<h3 style="margin:18px 0 8px">Your decisions</h3>${callList(M.calls)}` : ''}</div>` : ''}${M.mo.length > 4 ? `<div class="card" style="margin-top:12px">${flow(M.mo, M.sh, Math.max(M.mo.length, 10), L.s, [cname(L.f.h), cname(L.f.a)], evDots(M), M.et)}</div>` : ''}`
          : k === 'players'
            ? `<div class="card">${players(L)}</div>`
            : `<div class="card"><h3>Other matches</h3>${league(L)}</div>`;
};
/** The aces you can still play in this match. */
export const acesBtn = (L, dock) => {
  const n = A.G.ch?.aces.length || 0;
  return n && !L.M.aced && L.M.mg
    ? dock
      ? `<button ${act('aces')}>${ic.star}Ace<span class="cnt">${n}</span></button>`
      : `<button class="btn sml ace" ${act('aces')}>${ic.star}Play an ace <span class="cnt">${n}</span></button>`
    : '';
};
/** Who scored for each side. */
export function scorers(M) {
  const l = [0, 1].map((i) =>
    M.ev
      .filter((e) => e.t === 'goal' && e.s === i)
      .map((e) => `${esc(N(e.p))} ${mn(e.m)}${e.k === 'og' ? ' (og)' : e.k === 'pen' ? ' (pen)' : ''}`)
      .join(', '),
  );
  return l[0] || l[1] ? `<div class="pad sm two"><span>${l[0]}</span><span>${l[1]}</span></div>` : '';
}
function parts(L) {
  const M = L.M;
  const pre = L.stage === 'pre';
  const T = [
    ['feed', 'Commentary'],
    ['plan', 'Plan'],
    ['players', 'Your team'],
    ['shots', 'Shots'],
    ['stats', 'Stats'],
    ['league', 'League'],
  ];
  const tab = L.tab;
  const me = M.s[L.s];
  const cool = Math.max(0, (me.shoutOk || 0) - M.min);
  const canTalk = (pre && !me.talked) || (M.min === 46 && L.paused && me.talked !== 2);
  const said = me.talked && L.mood && (pre || M.min === 46);
  let note = L.stop && !M.pend ? `<p class="note" role="status">${esc(L.stop)}</p>` : '';
  if (M.pend?.mom || M.pend?.so) note = '';
  else if (M.pend) {
    const us = M.pend.i === L.s;
    note = `<div class="card pen" role="alertdialog" aria-label="Penalty"><h2>Penalty ${us ? 'to you' : 'against you'}</h2><p>${us ? `${esc(N(M.pend.p))} puts the ball on the spot. Where should he aim?` : `${esc(N(M.pend.p))} steps up. Which way should your goalkeeper go?`}</p><div class="pgoal">${[
      ['L', 'Left'],
      ['C', 'Middle'],
      ['R', 'Right'],
    ]
      .map(([v, t]) => `<button ${act('spot', v)}>${t}</button>`)
      .join(
        '',
      )}</div><button class="lnk" ${act('spot', 'auto')}>Let ${us ? 'him' : 'the goalkeeper'} decide</button></div>`;
  } else if (canTalk) {
    note += `<div class="card"><h3>${pre ? 'Team talk before kick-off' : 'Half-time team talk'}</h3><div class="talk">${Object.entries(
      TALK,
    )
      .map(
        ([k, [t, x]]) =>
          `<button class="choice" ${act('talk', k)}><b>${t}</b><span class="sm muted">${x}</span></button>`,
      )
      .join('')}</div></div>`;
  } else if (said) note += `<p class="note ok">${esc(L.mood)}</p>`;
  const rest = {
    mid: `${M.score.join('–')}${tally(M)}`,
    sc: scorers(M),
    tk: L.f.cup ? '' : `<p class="ltk sm ell">${L.tick ? `Elsewhere: ${esc(L.tick)}` : 'No goals elsewhere yet'}</p>`,
    pan: panel(L, tab),
  };
  const so = !L.frozen && !L.cel && M.pend?.so;
  const mom = !L.frozen && !L.cel && (M.pend?.mom || so);
  const vd = !mom && !M.pend && L.verdict && !L.stop && M.min - L.verdict.m < 6 ? verdict(L.verdict) : '';
  const itools =
    pre || M.pend
      ? ''
      : `<details class="mopt" ${L.opts ? 'open' : ''}><summary ${act('mopt')}>More options</summary><div><button class="btn sml" ${act('clips')}>Clips: ${CLIPS[clips()]}</button><button class="btn sml" ${act('toQuick')}>Switch to quick match</button>${L.clip ? `<button class="btn sml" ${act('rewatch')}>Watch ${esc(L.clipT)} again</button>` : ''}${A.G.temp ? '' : `<button class="btn sml" ${act('leave')}>Save and leave</button>`}</div></details>`;
  return {
    idle: story(L, pre),
    dec: so ? shootBox(L) : mom ? decision(L) : '',
    more: itools,
    live: { ...rest, tk: `${vd}${pre ? '' : rest.tk}` },
    tab,
    clock:
      (pre ? 'Ready' : M.so ? 'Pens' : atBreak(M) && L.paused ? (M.min === 46 ? 'HT' : 'ET') : mn(M.min)) + aggOf(M),
    pct: through(M),
    ctl: mom
      ? '<p class="muted">The match is stopped while you decide.</p>'
      : M.pend && (L.frozen || L.cel)
        ? `<button class="btn" ${act('skip')}>Skip clip</button><p class="sm muted">Your decision comes next</p>`
        : M.pend
          ? '<p class="b" style="padding:10px 0">Waiting for your penalty decision</p>'
          : `${L.st?.c ? `<button class="btn" ${act('skip')}>Skip clip</button>` : `<button class="btn" ${act('highlight')}>Next chance</button>`}${M.min < 45 ? `<button class="btn" ${act('toHt')}>Half-time</button>` : `<button class="btn" ${act('toFt')}>Full time</button>`}${seg(
              'speed',
              [
                ['slow', 'Slow'],
                ['normal', 'Normal'],
                ['fast', 'Fast'],
              ],
              L.speed,
              'Match speed',
            )}<button class="btn snd" ${act('sound')} aria-pressed="${soundOn()}" aria-label="Sound" title="Sound ${soundOn() ? 'on' : 'off'}">${soundOn() ? ic.snd : ic.mute}</button>`,
    dock: M.pend
      ? ''
      : `<button class="p" ${act('play')}>${L.paused ? ic.go : ic.hold}${pre ? 'Start match' : L.paused ? 'Resume' : 'Pause'}</button><button ${act('ltab', 'players')} data-k="d" aria-pressed="${tab === 'players'}">${ic.sub}Subs<span class="cnt q">${5 - me.subs}</span></button><button ${act('ltab', 'plan')} data-k="d" aria-pressed="${tab === 'plan'}">${ic.tac}Tactics</button>${pre ? '' : `<button ${act('shouts')} aria-expanded="${!!L.sh}" aria-pressed="${!!L.sh}">${ic.horn}${cool ? `Shout in ${cool}'` : 'Shout'}</button>${acesBtn(L, 1)}`}`,
    sh:
      pre || M.pend || !L.sh
        ? ''
        : `<span class="sm muted">${cool ? `${L.shoutSay || ''} They need ${cool} more minute${cool > 1 ? 's' : ''} before you shout again.` : 'What do you shout from the touchline?'}</span><div>${Object.entries(
            SHOUT,
          )
            .filter(([k]) => k !== 'long' || M.mg?.life)
            .map(
              ([k, t]) =>
                `<button class="btn sml" ${act('shout', k)} ${cool || (M.min === 46 && L.paused) ? 'disabled' : ''}>${t}</button>`,
            )
            .join('')}</div>`,
    note,
    tabs: T.filter(([k]) => k !== 'league' || !L.f.cup)
      .map(([k, l]) => `<button ${act('ltab', k)} ${tab === k ? 'aria-current="true"' : ''}>${l}</button>`)
      .join(''),
  };
}
/** Who has been on top, minute by minute, with the three numbers that matter most. */
export function onTop(L) {
  const M = L.M;
  const [a, b] = M.s;
  const nm = [cname(L.f.h), cname(L.f.a)];
  const us = L.s;
  const mo = swingOf(M);
  const W = Math.max(94, mo.length);
  const bars = mo
    .map(
      (v, i) =>
        `<rect x="${i + 0.1}" y="${v > 0 ? 20 - v * 18 : 20}" width=".8" height="${Math.max(0.3, Math.abs(v) * 18)}" class="${(v > 0 ? 0 : 1) === us ? 'us' : 'op'}"/>`,
    )
    .join('');
  const goals = M.ev
    .filter((x) => x.t === 'goal')
    .map(
      (x) =>
        `<i class="gl ${x.s ? 'dn' : ''}" style="left:${Math.min(99, (along(x.m, M.et) / W) * 100)}%" title="${esc(N(x.p))} ${mn(x.m)}"></i>`,
    )
    .join('');
  const p = Math.round(a.poss / Math.max(1, M.mo.length));
  return `<div class="top2"><div class="lb"><span>${esc(nm[0])} on top</span><span class="num">${M.min >= 190 ? M.min - 100 : Math.min(90, M.min)} min</span></div><div class="mo"><svg viewBox="0 0 ${W} 40" preserveAspectRatio="none" role="img" aria-label="Who has been on top, minute by minute">${bars}<path d="M0 20H${W}" class="ax"/></svg>${goals}<i class="ht" style="left:${(4600 / W).toFixed(1)}%"></i></div><div class="lb"><span>${esc(nm[1])} on top</span></div></div>
  <dl class="tri">${[
    ['Shots', a.shots, b.shots],
    ['On target', a.sot, b.sot],
    ['Possession', (M.min ? p : 50) + '%', (M.min ? 100 - p : 50) + '%'],
  ]
    .map(([l, x, y]) => `<div><dt>${l}</dt><dd class="num">${x}–${y}</dd></div>`)
    .join('')}</dl>`;
}
/** Between clips: the latest moment, who made it, and who is on top minute by minute. */
function story(L, pre) {
  const M = L.M;
  const G = A.G;
  const us = L.s;
  if (pre) {
    const op = M.s[1 - us].on
      .filter((o) => o.slot !== 'GK')
      .sort((x, y) => y.p.ovr - x.p.ovr)
      .slice(0, 3);
    return `<div class="sty pre"><p class="lead">Watch these three</p><div class="trio">${op.map((o) => `<div>${pface(o.p, 'face xl')}<b>${esc(o.p.n)}</b><small>${o.slot}, rated ${o.p.ovr}</small>${trait(o.p) ? `<small>${traitName(o.p)}</small>` : ''}</div>`).join('')}</div></div>`;
  }
  const e = M.ev.filter((x) => !['tac', 'role', 'call', 'shout'].includes(x.t)).at(-1);
  const pl = e?.p && G.players[e.p];
  return `<div class="sty"><div class="now">${pl ? pface(pl, 'face xl') : e?.s != null ? cb(e.s ? L.f.a : L.f.h, 'bdg l') : ''}<p>${e ? `<b class="num">${mn(e.m)}</b> ${say(e, M)}` : 'Kick-off.'}</p></div>
  ${onTop(L)}</div>`;
}
/** The shootout score, once there is one. */
const tally = (M) =>
  M.so ? `<em class="pk">${M.so.k.map((l) => l.reduce((t, x) => t + x, 0)).join('–')} pens</em>` : '';
export function liveView() {
  const L = A.live;
  if (L.stage === 'end') return review(L.f, true);
  if (L.quick) return quickView(L);
  return `<div class="nobar live"><div class="slab board">${vsBar(L.f.h, L.f.a, '<span id="lv-mid"></span><small id="lv-clk"></small>')}<div id="lv-sc"></div><div class="clock"><i id="lv-pct"></i></div></div>
  <div class="lvg"><div class="lcol"><div class="slab stage"><div class="pz" id="lv-pz"><canvas id="lv-cv" role="img" aria-label="Close-up clip of the latest chance"></canvas><div class="idle"><div id="lv-idle"></div></div><div id="lv-ban" class="ban off" role="status"></div></div><div id="lv-tk"></div><div class="ctl" id="lv-ctl"></div><div id="lv-more"></div></div><div class="dock"><div class="shout" id="lv-sh"></div><div class="dkr" id="lv-dock"></div></div></div>
  <div class="rcol"><div id="lv-note" class="stack"></div><div class="tabs" id="lv-tabs"></div><div id="lv-pan"></div></div></div><div id="lv-dec"></div></div>`;
}
export function slot(id, html) {
  const e = $('#' + id);
  if (!e || e._h === html) return;
  const a = document.activeElement;
  const k = a && e.contains(a) ? [a.dataset.act, a.dataset.v, a.dataset.ch] : null;
  e._h = html;
  e.innerHTML = html;
  if (k) {
    [...e.querySelectorAll(k[2] ? '[data-ch]' : '[data-act]')]
      .find((b) => (k[2] ? b.dataset.ch === k[2] : b.dataset.act === k[0] && b.dataset.v === k[1]))
      ?.focus({ preventScroll: true });
  }
}
/** Update the live screen in place. Returns false when the page has to be built first. */
export function liveUpdate() {
  const L = A.live;
  if (L.quick) return quickUpdate(L);
  if (!$('#lv-cv') || L.stage === 'end' || $('#lv-cv')._f !== L.f) return false;
  const p = parts(L);
  const z = !!L.frozen;
  $('.live').classList.toggle('deciding', !!(L.M.pend?.mom || L.M.pend?.so) && !z);
  slot('lv-clk', p.clock);
  $('#lv-pct').style.width = p.pct + '%';
  slot('lv-ctl', p.ctl);
  const dq = z ? '' : p.dec;
  if (dq && !$('#lv-dec')._h) {
    L.asked = Date.now();
    play('whistle');
    navigator.vibrate?.(60);
    slot('lv-dec', dq);
    $('#lv-dec .dec').focus({ preventScroll: true });
  } else slot('lv-dec', dq);
  slot('lv-tabs', p.tabs);
  const pan = $('#lv-pan');
  if (!z) {
    slot('lv-sh', p.sh);
    slot('lv-dock', p.dock);
    $('.dock').hidden = !p.dock;
    slot('lv-note', p.note);
    slot('lv-mid', p.live.mid);
    slot('lv-sc', p.live.sc);
    slot('lv-tk', p.live.tk);
    slot('lv-idle', p.idle);
    slot('lv-more', p.more);
  } else if (L.stop === '') slot('lv-note', '');
  if (!z || pan._t !== p.tab) {
    pan._t = p.tab;
    slot('lv-pan', p.live.pan);
  }
  if (!z) syncFeed(L);
  $('#lv-pz').classList.toggle('on', !!L.st?.c);
  return true;
}
export function liveMount() {
  const L = A.live;
  if (L.quick && L.stage !== 'end') return void quickUpdate(L);
  const cv = $('#lv-cv');
  if (!cv) return;
  cv._f = L.f;
  L.st = new Stage(cv, () => {
    if (A.live === L && L.stage !== 'end') render();
  });
  liveUpdate();
}
