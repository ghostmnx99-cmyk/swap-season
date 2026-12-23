import fs from 'fs';
import { scout } from '../src/js/review.js';
import { PLANS } from '../src/js/control.js';
import { look, known, face } from '../src/js/looks.js';
import assert from 'assert/strict';
import { D, makeGame } from './helpers.mjs';
import {
  newGame,
  playRound,
  table,
  audit,
  YOU,
  GONE,
  restart,
  buildMatch,
  buy,
  sell,
  buyCheck,
  summary,
  sortTable,
  clubSquad,
  roundFx,
  unavailable,
  move,
  tidyTeam,
  sellCheck,
} from '../src/js/season.js';
import { exportText, importText, upgrade, SaveError, SAVE_VERSION } from '../src/js/store.js';
import { nextSeason, offers, verdict, seasonAch } from '../src/js/newseason.js';
import { answer } from '../src/js/events.js';
import { roundUp } from '../src/js/achievements.js';
import { protectedReason, counts, MIN, POS } from '../src/js/team.js';
import '../src/js/match.js';
import { LIVE } from '../src/js/aces.js';
import { MOMENTS } from '../src/js/moments.js';
import { INCIDENTS, longShot } from '../src/js/incidents.js';
import { swing } from '../src/js/momentum.js';
import { trait } from '../src/js/traits.js';
import { ARCS, arcNow, pickArc, pressAfter, backPage } from '../src/js/arcs.js';
import { goalText, progress, takeReward, PAY } from '../src/js/chapters.js';
import { autoRound, digest, ORDERS } from '../src/js/autopilot.js';
import { MISSIONS, daily, stage, starsFor } from '../src/js/rescue.js';
import * as Cups from '../src/js/cups.js';
import { isGuest } from '../src/js/guests.js';
import { ready, rate, routine, setup, chanceAt, strike, ORDER } from '../src/js/setplay.js';
import { build, buildCheck, house, level, houseRound, shift } from '../src/js/clubhouse.js';
import { nudge, peek, friendPrice, rivalLift, RIVAL_EV } from '../src/js/rivals.js';
import { mates, unity, ROOM_EV, feuds, saidGoodbye } from '../src/js/room.js';
import { restTeam } from '../src/js/autopilot.js';
import { rng } from '../src/js/rng.js';
import { squadOf } from '../src/js/season.js';
import { DIV, divTable, farPlayers, leagueOf } from '../src/js/world.js';
// usage: node tests/unit.mjs [part] [of]   for example "0 3", "1 3" and "2 3" side by side make the whole set
const [part = 0, of = 1] = process.argv.slice(2).map(Number);
let n = 0;
let at = 0;
const t = (name, f) => {
  if (at++ % of !== part) return;
  try {
    f();
    n++;
    console.log('ok  ' + name);
  } catch (e) {
    process.exitCode = 1;
    console.log(`FAIL ${name}\n${e.stack}`);
  }
};
const finish = (G) => {
  while (!G.over) playRound(G);
  return G;
};
const clone = (x) => JSON.stringify(x);
t('data: 20 clubs, 20+ real players each, two goalkeepers, all fields, 380 valid fixtures', () => {
  assert.equal(D.clubs.length, 20);
  assert.equal(new Set(D.players.map((p) => p.id)).size, D.players.length);
  for (const c of D.clubs) {
    const s = D.players.filter((p) => p.c === c.id);
    assert(s.length >= 20, c.id);
    assert(s.filter((p) => p.pos[0] === 'GK').length >= 2, c.id);
    assert(c.mgr && c.std);
  }
  for (const p of D.players) {
    assert(p.n && p.nat && p.age >= 15 && p.age < 45 && p.pos.every((x) => POS.includes(x)), p.n);
    for (const k of ['ovr', 'att', 'mid', 'def', 'gk', 'sta', 'inj']) assert(p[k] >= 1 && p[k] <= 99, p.n + k);
    assert(p.val > 0);
  }
  assert.equal(new Set(D.fixtures.map((f) => f.h + f.a)).size, 380);
  assert.equal(D.fixtures.filter((f) => f.s).length, D.lastRound * 10);
});
for (const o of [{ start: 'md1' }, { start: 'today', inherit: true }, { start: 'today', inherit: false }]) {
  t(`season ${JSON.stringify(o)}: 38 games each, totals balance, one club per player`, () => {
    const G = makeGame({ ...o, removed: 'MUN', seed: 3 });
    const now = clone(D);
    while (!G.over) {
      playRound(G);
      assert.deepEqual(audit(G), []);
    }
    assert(G.fx.every((f) => f.sc));
    const T = table(G);
    for (const r of T) assert.equal(r.p, r.id === YOU && o.inherit === false ? 38 - D.lastRound : 38);
    assert.equal(clone(D), now, 'source data unchanged');
    for (const id of G.order) {
      if (id !== YOU) {
        const s = clubSquad(G, id);
        assert(s.length >= MIN.total, id + s.length);
        const c = counts(s);
        for (const g of ['GK', 'DEF', 'MID', 'ATT']) assert(c[g] >= MIN[g], id + g);
      }
    }
    assert(G.moves.filter((m) => m.from !== YOU && m.to !== YOU).length >= 8, 'AI transfers');
    const S = summary(G);
    assert(S.story.length >= 4 && S.tots.filter(Boolean).length === 11 && S.A.player && S.A.boot);
  });
}
t('nobody plays while injured or suspended', () => {
  const G = makeGame({ seed: 8 });
  while (!G.over) {
    const r = G.round;
    const out = new Set(G.plist.filter((p) => unavailable(p, r)).map((p) => p.id));
    playRound(G);
    for (const f of roundFx(G, r)) for (const x of f.lu.flat()) assert(!out.has(x[0]));
  }
});
t('goals credited to players match the scores', () => {
  const G = finish(makeGame({ seed: 12 }));
  const g = G.fx.reduce((s, f) => s + f.sc[0] + f.sc[1], 0);
  const og = G.fx.reduce((s, f) => s + f.ev.filter((e) => e[5] === 'og').length, 0);
  assert.equal(
    G.plist.reduce((s, p) => s + p.s.g, 0),
    g - og,
  );
});
t('same seed replays exactly, a new seed does not', () => {
  const G = finish(makeGame({ seed: 21 }));
  const k = (x) => clone(x.fx);
  assert.equal(k(finish(restart(G))), k(G));
  assert.notEqual(k(finish(restart(G, 99))), k(G));
});
t('live match, step by step, equals the instant one; tactics change it', () => {
  const G = makeGame({ seed: 4 });
  const f = G.fx.find((x) => x.r === 1 && (x.h === YOU || x.a === YOU));
  const a = buildMatch(G, f).run();
  const b = buildMatch(G, f);
  while (!b.done) b.step();
  assert.equal(clone(a.record()), clone(b.record()));
  const c = buildMatch(G, f);
  for (let i = 0; i < 20; i++) c.step();
  c.setTactics(f.h === YOU ? 0 : 1, { ment: 2, press: 2 });
  c.run();
  assert(c.seg.length >= 2);
  assert.notEqual(clone(c.record().st), clone(a.record().st));
});
t('January: buying and selling keep the rules', () => {
  const G = makeGame({ seed: 6 });
  while (G.jan.state !== 'open') playRound(G);
  const p = G.plist.find((x) => !buyCheck(G, x));
  assert.equal(buy(G, p.id), '');
  assert.equal(p.c, YOU);
  assert.notEqual(buy(G, p.id), '');
  assert.equal(sell(G, G.clubs[YOU].xi[5]), '');
  assert.deepEqual(audit(G), []);
  finish(G);
  assert.deepEqual(audit(G), []);
  assert.notEqual(sell(G, G.clubs[YOU].xi[5]), '');
});
t('tie-breakers: goal difference, goals, head-to-head points, head-to-head away goals', () => {
  const r = (id, pts, gf, ga) => ({ id, pts, gf, ga, p: 2 });
  assert.deepEqual(
    sortTable([r('A', 9, 5, 5), r('B', 9, 6, 5), r('C', 9, 7, 6)], []).map((x) => x.id),
    ['C', 'B', 'A'],
  );
  const fx = [
    { h: 'A', a: 'B', sc: [1, 0], r: 1 },
    { h: 'B', a: 'A', sc: [2, 1], r: 2 },
  ];
  assert.equal(sortTable([r('A', 9, 5, 5), r('B', 9, 5, 5)], fx)[0].id, 'A');
  assert.equal(sortTable([r('A', 9, 5, 5), r('B', 9, 5, 5)], [{ h: 'A', a: 'B', sc: [0, 2], r: 1 }])[0].id, 'B');
});
t('save file: exact round trip, still playable, damage and wrong files refused', () => {
  const G = makeGame({ seed: 2 });
  for (let i = 0; i < 9; i++) playRound(G);
  const x = exportText(G);
  const H = importText(x);
  assert.equal(clone(H), clone(G));
  assert.equal(clone(finish(H).fx), clone(finish(G).fx));
  assert.throws(() => importText(x.replace('Rovers', 'Ravers')), SaveError);
  assert.throws(() => importText(x.slice(0, -50)), SaveError);
  assert.throws(() => importText('{}'), SaveError);
});
t('updates: every old reference save still opens, audits and plays to the end', () => {
  const d = new URL('./fixtures/', import.meta.url);
  const l = fs.readdirSync(d);
  assert(l.length >= SAVE_VERSION);
  for (const f of l) {
    const G = importText(fs.readFileSync(new URL(f, d), 'utf8'));
    finish(G);
    assert.deepEqual(audit(G), []);
  }
});
t('updates: migrations run in order, newer saves are refused without harm', () => {
  const G = JSON.parse(clone(makeGame({})));
  const H = upgrade(
    JSON.parse(clone(G)),
    {
      [SAVE_VERSION]: (g) => {
        g.x = 'a';
        return g;
      },
      [SAVE_VERSION + 1]: (g) => {
        g.x += 'b';
        return g;
      },
    },
    SAVE_VERSION + 2,
  );
  assert.equal(H.x, 'ab');
  assert.equal(H.v, SAVE_VERSION + 2);
  G.v = SAVE_VERSION + 1;
  assert.throws(() => upgrade(G), /newer version/);
});
t('club protection stops a club being stripped', () => {
  let s = D.players.filter((p) => p.c === 'EVE');
  let k = 0;
  for (const p of s.slice()) {
    if (!protectedReason(s, p)) {
      s = s.filter((q) => q !== p);
      k++;
    }
  }
  assert(k > 0 && s.length === MIN.total);
});
const takeOver = (c, o = {}) =>
  newGame({ data: D, take: true, removed: c, start: 'md1', mode: 'budget', seed: 5, club: {}, ...o });
for (const c of ['ARS', 'EVE', 'MUN']) {
  for (const start of ['md1', 'today']) {
    t(`take over ${c} from ${start}: same league, valid season`, () => {
      const G = takeOver(c, { start });
      assert.equal(G.order.length, 20);
      assert.equal(G.plist.filter((p) => p.c === GONE).length, 0);
      assert.equal(clubSquad(G, YOU).length, D.players.filter((p) => p.c === c).length);
      assert(!G.clubs[YOU].xi.some((x) => !x || unavailable(G.players[x], G.round)));
      finish(G);
      assert.deepEqual(audit(G), []);
      assert(table(G).every((x) => x.p === 38));
    });
  }
}
t('every shot has a place that fits its result', () => {
  const G = finish(takeOver('LIV'));
  let n = 0;
  let dg = 0;
  for (const f of G.fx) {
    if (f.sh) {
      const sc = [0, 0];
      const c = [0, 0];
      for (const h of f.sh) {
        c[h.s]++;
        assert(h.x >= 0 && h.x <= 100 && h.y > 0 && h.y < 50);
        if (h.k === 'long') assert(h.y > 21 && h.y < 40, 'long shots are long: ' + h.y);
        if (h.o === 'goal' && h.k === 'long') sc[h.s]++;
        else if (h.o === 'goal') {
          sc[h.s]++;
          dg += Math.hypot((h.x - 50) * 0.68, h.y);
          n++;
        }
        if (h.o === 'goal' || h.o === 'save') assert(Math.abs(h.gx) < 1 && h.gz < 1);
        else if (h.o === 'wide') assert(Math.abs(h.gx) > 1);
        else if (h.o === 'over') assert(h.gz > 1);
      }
      assert.deepEqual(c, f.st.sh);
      const og = f.ev.filter((e) => e[5] === 'og').length;
      assert.equal(sc[0] + sc[1] + og, f.sc[0] + f.sc[1]);
      assert.equal(f.mo.length >= 90, true);
    }
  }
  assert(dg / n > 8 && dg / n < 17.5, 'goal distance ' + dg / n);
});
t('managed match: talks, shouts and aimed penalties replay identically', () => {
  let pens = 0;
  let pg = 0;
  for (let k = 0; k < 260; k++) {
    const run = () => {
      const g = (t.g ||= takeOver('LEE'));
      const f = (t.my ||= g.fx.filter((x) => x.h === YOU || x.a === YOU))[k % 38];
      g.seed = 500 + k;
      const M = buildMatch(g, f);
      M.ask = 0;
      M.talk(0, 'fire');
      while (!M.done) {
        if (M.pend) {
          const n = M.sh.length;
          const pen = M.pend.mom?.kind === 'pen';
          M.penalty('LCR'[k % 3]);
          if (pen) {
            pens++;
            if (M.sh[n]?.o === 'goal') pg++;
          }
        } else {
          M.step();
          if (M.min === 30) M.shout(0, 'demand');
        }
      }
      return clone([M.record(), M.sh]);
    };
    assert.equal(run(), run());
  }
  assert(pens > 40 && pg / pens > 0.62 && pg / pens < 0.9, `${pg}/${pens}`);
});
t('incidents: every kind turns up, replays identically, and stops for the manager', () => {
  const seen = new Set();
  const G = takeOver('FUL');
  const mine = G.fx.filter((x) => x.h === YOU || x.a === YOU);
  for (let k = 0; k < 220; k++) {
    G.seed = 900 + k;
    const run = () => {
      const M = buildMatch(G, mine[k % 38]);
      const i = M.mg.i;
      M.ask = i;
      while (!M.done) {
        if (M.pend) {
          const q = M.pend.mom;
          seen.add(q.kind);
          assert(q.opts.length >= 2 && q.opts.length <= 4 && q.opts[q.best], q.kind);
          assert(q.title && q.say && q.hint && q.opts.every((o) => o.t && o.d), q.kind);
          assert(M.choose(k % q.opts.length), q.kind);
        } else M.step();
        for (const s of M.s) {
          assert(s.subs <= 5 && s.on.length + s.red === 11, `eleven or fewer: ${s.on.length}+${s.red}`);
          assert(s.on.filter((o) => o.slot === 'GK').length === 1, 'one goalkeeper');
          assert(new Set(s.on.map((o) => o.p.id)).size === s.on.length);
        }
      }
      return clone([M.record(), M.sh, M.calls]);
    };
    assert.equal(run(), run());
  }
  const kinds = [...Object.keys(MOMENTS), ...Object.keys(INCIDENTS), 'hurt', 'ten', 'pen'];
  assert.deepEqual(
    kinds.filter((x) => !seen.has(x)),
    [],
  );
});
t('shooting from distance: a shout, an instruction and a trait all bring more long shots', () => {
  const G = takeOver('NEW');
  const mine = G.fx.filter((x) => x.h === YOU || x.a === YOU);
  const count = (set) => {
    let n = 0;
    for (let k = 0; k < 60; k++) {
      G.seed = 40 + k;
      const M = buildMatch(G, mine[k % 38]);
      set(M);
      while (!M.done) {
        M.step();
        if (set === shout && M.min % 15 === 1) M.shout(M.mg.i, 'long');
      }
      n += M.sh.filter((h) => h.s === M.mg.i && h.k === 'long').length;
    }
    return n;
  };
  const none = () => {};
  const shout = () => {};
  const base = count(none);
  assert(count(shout) > base * 2.5, 'shout');
  assert(count((M) => (M.s[M.mg.i].roles = { [M.s[M.mg.i].on[8].p.id]: 'shoot' })) > base * 1.2, 'instruction');
  const l = D.players.filter((p) => trait(p) === 'long');
  assert(l.length > 15 && l.every((p) => longShot(p) > 55));
  assert(D.players.filter((p) => trait(p)).length > D.players.length * 0.5);
});
t('storylines: each can be won, lost or settled, and never outlives its deadline', () => {
  const seen = {};
  for (let k = 0; k < 14; k++) {
    let G = takeOver(['BHA', 'HUL', 'ARS', 'LEE'][k % 4]);
    G.seed = 70 + k;
    let open = 0;
    while (!G.over) {
      const v = arcNow(G);
      if (v && !v.on) {
        assert(v.title && v.text && v.opts.length >= 2);
        const i = (k + G.round) % 3 === 2 ? v.opts.length - 1 : 0;
        const r = pickArc(G, i);
        assert(r ? r.text && !G.car.arc : arcNow(G).on && arcNow(G).left > 0);
        (seen[v.a.k] ??= new Set()).add(r ? 'end' : 'go');
        open = 0;
      }
      const a = G.car.arc;
      playRound(G);
      if (a && !G.car.arc && G.car.told) seen[a.k].add(G.car.told.ok > 0 ? 'won' : 'lost');
      if (G.car.arc) assert(++open < 9, 'a story goes on too long: ' + G.car.arc.k);
      if (G.round === 20) G = importText(exportText(G));
    }
    assert.deepEqual(audit(G), []);
  }
  assert.deepEqual(
    Object.keys(ARCS).filter((x) => !seen[x]),
    [],
  );
  const all = Object.values(seen).flatMap((x) => [...x]);
  assert(all.includes('won') && all.includes('lost') && all.includes('end'));
});
t('back page and press: a headline and a question for every match', () => {
  const G = finish(takeOver('TOT'));
  const heads = new Set();
  for (const f of G.fx.filter((x) => x.rev)) {
    const b = backPage(G, f);
    assert(b.head && b.sub && G.players[b.p] && !/undefined|NaN/.test(b.head + b.sub), JSON.stringify(b));
    heads.add(b.head);
    const q = pressAfter(G, f);
    for (const o of q.opts) assert(!/undefined/.test(o[0] + o[1]()));
  }
  assert(heads.size >= 9, 'headlines vary: ' + heads.size);
});
t('chapters: every season is covered once, targets are fair and rewards are paid', () => {
  for (const start of ['md1', 'today']) {
    let G = newGame({ data: D, take: true, removed: 'EVE', seed: 11, start, mode: 'budget' });
    while (!G.over) {
      const c = G.ch.now;
      assert(c && c.from <= G.round && c.to >= G.round, 'a chapter covers matchday ' + G.round);
      assert(c.opts.length === 3 && c.opts.every((g) => goalText(G, c, g)), 'three targets');
      assert(G.fx[c.big].r >= c.from && G.fx[c.big].r <= c.to, 'big match inside the chapter');
      assert(c.opts[2].k !== 'pts' || c.opts[2].n > c.opts[0].n, 'the hard target is harder');
      c.pick ??= c.i % 3;
      const last = c.to === G.round;
      const g = c.opts[c.pick];
      autoRound(G);
      assert.equal(!!G.ch.offer, last);
      if (!last) continue;
      const p = progress(G, c, g);
      assert.equal(G.ch.offer.ok, p.done);
      assert(p.done !== p.lost, 'a finished chapter is won or lost');
      let n = 0;
      while (G.ch.offer?.pick && takeReward(G, G.ch.offer.list[0])) n++;
      assert.equal(n, p.done ? PAY[c.pick].pick : 0);
      G.ch.offer = null;
      G = importText(exportText(G));
    }
    assert.equal(G.ch.hist.at(-1).to, 38);
    assert.equal(G.ch.now, null);
    const N = nextSeason(G);
    assert(N.ch.now.from === 1 && N.ch.aces.length === G.ch.aces.length);
  }
});
t('aces: each works once, changes the match and replays identically', () => {
  const G = takeOver('LEE');
  const f = G.fx.find((x) => x.h === YOU);
  for (const k of Object.keys(LIVE)) {
    const run = (ace) => {
      const M = buildMatch(G, f);
      M.ask = 0;
      while (!M.done) {
        if (M.pend) M.choose(0);
        else M.step();
        if (M.min === 60 && ace && !M.aced && !M.pend) {
          assert(M.ace(k), k);
          assert(!M.ace(k), 'only one ace a match');
        }
      }
      return clone([M.record(), M.sh, M.calls, M.infl]);
    };
    assert.equal(run(true), run(true));
    assert.notEqual(run(true), run(false), k + ' does something');
  }
});
t('orders: the assistant follows them and leaves your own team sheet alone', () => {
  for (const o of Object.keys(ORDERS)) {
    const G = takeOver('BHA');
    const own = clone([G.clubs[YOU].xi, G.clubs[YOU].bench, G.clubs[YOU].tac]);
    for (let i = 0; i < 6; i++) {
      const f = autoRound(G, o);
      assert(f.sc && f.lu, o);
    }
    assert.equal(clone([G.clubs[YOU].xi, G.clubs[YOU].bench, G.clubs[YOU].tac]), own);
    const d = digest(G, 1, 6, 10);
    assert.equal(d.w + d.d + d.l, 6);
    assert.equal(d.pts, table(G).find((x) => x.id === YOU).pts);
  }
});
t('rescue missions: every one starts exactly as described, and so does a month of daily ones', () => {
  const days = Array.from({ length: 31 }, (_, i) => daily(D, `2027-03-${String(i + 1).padStart(2, '0')}`));
  for (const m of [...MISSIONS, ...days]) {
    const x = stage(D, m);
    assert(x, m.id + ' can be set up');
    const s = x.f.h === YOU ? 0 : 1;
    const M = buildMatch(x.G, x.f);
    while (M.min < m.at) M.step();
    assert.deepEqual([M.score[s], M.score[1 - s]], m.sc, m.id);
    assert.equal(M.s[s].sent || 0, m.red || 0);
    assert(!M.done && !M.pend);
  }
  const m = MISSIONS[0];
  assert.deepEqual(
    [
      [1, 2],
      [1, 1],
      [2, 1],
      [3, 1],
    ].map((sc) => starsFor(m, { h: YOU, sc })),
    [0, 1, 2, 3],
  );
});
t('career: six seasons with job changes stay valid', () => {
  let G = takeOver('BOU');
  for (let y = 0; y < 6; y++) {
    while (!G.over) {
      playRound(G);
      for (const m of G.car.inbox.slice()) {
        if (m.opts && m.res === undefined) assert(answer(G, m.id, (y + m.id) % m.opts.length));
      }
    }
    assert.deepEqual(audit(G), [], 'season ' + y);
    seasonAch(G);
    const o = offers(G);
    assert.equal(o.length, 3);
    const H = nextSeason(G, y % 2 ? o[0] : null);
    assert.deepEqual(audit(H), [], 'start of season ' + (y + 2));
    assert.equal(H.car.season, y + 2);
    assert(!H.car.inbox.some((m) => m.opts && m.res === undefined), 'old messages closed');
    assert.equal(H.plist.filter((p) => p.c === GONE && G.order.includes(p.xo) && H.order.includes(p.xo)).length, 0);
    for (const id of H.order) {
      const c = counts(clubSquad(H, id));
      assert(c.GK >= 1 && c.total >= 18, id);
    }
    G = importText(exportText(H));
  }
  assert(Object.keys(G.car.ach).length >= 5);
});
t('a custom club can go down, come back and carry on; seasons replay', () => {
  const G = makeGame({ seed: 3, strong: 1.6 });
  finish(G);
  const v = verdict(G);
  const H = nextSeason(G);
  assert.deepEqual(audit(H), []);
  if (v.down) assert.deepEqual([H.car.year, H.div], [1, 'ch']);
  const a = clone(finish(restart(H)).fx);
  const b = clone(finish(restart(H)).fx);
  assert.equal(a, b);
  assert(roundUp(G, 38).xi.length === 11);
});
t('your decisions change matches, replay exactly and add up', () => {
  const G = makeGame({ seed: 8 });
  const f = G.fx.find((x) => x.r === 1 && (x.h === YOU || x.a === YOU));
  const i = f.h === YOU ? 0 : 1;
  const play = (how) => {
    const M = buildMatch(G, f);
    const acts = [];
    M.ask = i;
    while (!M.done) {
      if (M.pend) {
        const q = M.pend.mom;
        assert(q.opts.length >= 2 && q.opts[q.best] && q.title && q.hint, 'complete decision');
        const k = how(q);
        acts.push([M.min, k]);
        M.choose(k);
        assert(!M.pend);
      } else M.step();
    }
    return { M, acts, k: clone([M.score, M.ev, M.infl]) };
  };
  const a = play((q) => q.best);
  const b = play((q) => q.best);
  const c = play((q) => (q.best + 1) % q.opts.length);
  assert.equal(a.k, b.k);
  assert.notEqual(a.k, c.k);
  assert(a.acts.length >= 5);
  assert(a.M.infl.calls > c.M.infl.calls, 'better answers are worth more');
  assert(
    a.M.calls.every((x) => x.g === 2),
    'the best answer is always judged right',
  );
  for (const M of [a.M, c.M]) {
    assert.equal(
      M.score.reduce((x, y) => x + y),
      M.ev.filter((e) => e.t === 'goal').length,
    );
  }
});
t('a match started before this version finishes on the old rules', () => {
  const G = makeGame({ seed: 8 });
  const f = G.fx.find((x) => x.r === 1 && (x.h === YOU || x.a === YOU));
  G.live = { i: f.i, acts: [], min: 20 };
  assert.equal(buildMatch(G, f).mg, null);
  G.live.mg = 1;
  assert(buildMatch(G, f).mg);
});
t('instructions, plans and repeated tactics have an effect', () => {
  const G = makeGame({ seed: 8 });
  const f = G.fx.find((x) => x.r === 3 && (x.h === YOU || x.a === YOU));
  const i = f.h === YOU ? 0 : 1;
  const y = G.clubs[YOU];
  const gd = () => {
    const M = buildMatch(G, f);
    return (M.out.x - M.out.y) * (i ? -1 : 1);
  };
  const a = gd();
  y.tac.press = 0;
  y.tac.line = 2;
  const b = gd();
  assert.notEqual(a.toFixed(3), b.toFixed(3));
  y.roles[y.xi[y.xi.length - 1]] = 'easy';
  assert(gd() !== b);
  assert.equal(buildMatch(G, f).s[1 - i].studied, 0);
  G.mg.hab = Array(5).fill([0, 2, 1, 1, 1].join(''));
  assert.equal(buildMatch(G, f).s[1 - i].studied, 2);
});
t('scouts give the same advice whichever plan is picked', () => {
  const G = makeGame({ seed: 8 });
  const y = G.clubs[YOU];
  const P = { control: 0, press: 0, counter: 0, direct: 0, siege: 0, wall: 0 };
  for (let r = 0; r < 6; r++) playRound(G);
  for (let r = 6; r < 38; r += 3) {
    const f = G.fx.find((x) => x.r === r + 1 && (x.h === YOU || x.a === YOU));
    const i = f.h === YOU ? 0 : 1;
    const seen = new Set();
    for (const k in P) {
      Object.assign(y.tac, PLANS[k][2]);
      const M = buildMatch(G, f);
      seen.add(JSON.stringify([scout(M, i, []).adv, M.s[1 - i].tac]));
    }
    assert.equal(seen.size, 1);
  }
});
t('every real player has a look, and invented players keep theirs', () => {
  for (const p of D.players) assert(known(p.id), p.n);
  assert.deepEqual([look(411).h, look(411).c, look(411).s], ['l', 'w', '1']);
  assert.deepEqual([look(432).c, look(432).s], ['k', '5']);
  for (const p of D.players) assert(face(p.id).startsWith('<svg'));
  assert.deepEqual(look(900123), look(900123));
});
t('momentum: a shot or goal always tips the graph towards the side that had it', () => {
  const calm = Array(60).fill(0.9);
  const at = (sh, goals = []) => swing(calm, sh, goals);
  assert(at([])[30] > 0);
  assert(at([{ m: 31, s: 1, g: 0.03, o: 'wide' }])[30] <= -0.3);
  assert(at([{ m: 31, s: 1, g: 0.3, o: 'goal' }], [{ m: 31, s: 1 }])[30] <= -0.7);
  assert(at([], [{ m: 31, s: 1 }])[30] <= -0.7, 'own goals count too');
  assert(at([{ m: 31, s: 1, g: 0.3, o: 'goal' }], [{ m: 31, s: 1 }])[33] < 0, 'and it lasts');
  assert(Math.max(...at(Array.from({ length: 50 }, (_, i) => ({ m: i + 1, s: 0, g: 0.5, o: 'save' })))) <= 1);
});
const take = (id, seed = 1, o = {}) =>
  newGame({ data: D, take: true, removed: id, start: 'md1', mode: 'budget', seed, club: { mgr: 'You' }, ...o });
const euroSeason = take('ARS', 4);
while (!euroSeason.over) playRound(euroSeason);
t('cups: every cup is played to the end beside a normal league season', () => {
  const G = euroSeason;
  assert.deepEqual(audit(G), []);
  assert.equal(G.fx.length, 380);
  const l = Cups.comps(G);
  assert.equal(l.length, 3);
  for (const c of l) {
    assert(c.win, Cups.cupName(c));
    c.hist.forEach((L, i) => {
      const ids = L.flatMap((x) => x.slice(0, 2));
      assert.equal(new Set(ids).size, ids.length, 'a club plays once a round');
      const left = Cups.PLAN[c.k][i][2];
      if (left) assert.equal(ids.length, left);
    });
    assert.equal(Cups.rowWinner(c.hist.at(-1)[0]), c.win);
  }
  assert(G.cups.fx.length >= 8);
  for (const f of G.cups.fx) {
    assert(f.sc && f.done);
    if (f.ko) assert([f.h, f.a].includes(f.win));
    if (f.ko && f.sc[0] === f.sc[1]) assert(f.pk && f.pk[0] !== f.pk[1]);
    else assert(!f.pk);
  }
  const lu = G.cups.eu.hist.slice(0, 6).flat();
  assert.equal(new Set(lu.map((x) => x.slice(0, 2).sort().join())).size, 72, 'nobody meets twice in the league phase');
});
t('cups: visitors are never stored in a save or sold, and come back the same', () => {
  const G = euroSeason;
  const f = G.cups.fx.find((x) => isGuest(G, x.h === YOU ? x.a : x.h));
  const id = f.h === YOU ? f.a : f.h;
  const N = importText(exportText(G));
  assert(!Object.keys(N.players).some((x) => +x >= 700000));
  assert(!Object.keys(N.clubs).some((x) => isGuest(N, x)));
  assert(!N.plist.some((p) => p.guest));
  assert.deepEqual(
    squadOf(N, id).map((p) => [p.id, p.n, p.ovr]),
    squadOf(G, id).map((p) => [p.id, p.n, p.ovr]),
  );
  assert(squadOf(N, id)[0].far ? !N.plist.includes(squadOf(N, id)[0]) : buyCheck(N, squadOf(N, id)[0]));
  assert.equal(table(N).length, 20);
});
t('Europe: real places in the first season, then earned by the table and the cups', () => {
  assert.equal(take('BRE').euq[YOU], undefined);
  assert.equal(take('CRY').cups.eu.eu, 'uel');
  assert.equal(take('BRE').cups.eu, undefined);
  const q = Cups.europeNext(euroSeason);
  const T = table(euroSeason);
  for (const x of T.slice(0, 4)) assert.equal(q[x.id], 'ucl');
  const N = nextSeason(importText(exportText(euroSeason)));
  assert.equal(!!N.cups.eu, !!q[YOU]);
  assert.equal(
    N.cups.fx.every((f) => !f.sc),
    true,
  );
  while (!N.over) playRound(N);
  assert.deepEqual(audit(N), []);
});
/** Play one of your matches the way the screen does, noting every answer. */
const live = (G, f, pick) => {
  const M = buildMatch(G, f);
  const acts = [];
  M.ask = M.mg.i;
  while (!M.done) {
    if (!M.pend) {
      M.step();
      continue;
    }
    const a = pick(M);
    acts.push([M.min, ...a]);
    if (a[0] === 'so') M.penaltyKick(a[1]);
    else M.choose(a[1], a[2]);
  }
  return { M, acts };
};
const replay = (G, f, acts) => {
  const M = buildMatch(G, f);
  const q = acts.slice();
  M.ask = M.mg.i;
  while (!M.done) {
    while (q.length && q[0][0] === M.min && !M.done) {
      const [, k, a, b] = q.shift();
      if (k === 'so') M.penaltyKick(a);
      else M.choose(a, b);
    }
    if (!M.done) M.step();
  }
  return M;
};
const answer1 = (M) => {
  if (M.pend.so === 'order') return ['so', M.s[M.mg.i].on.slice(3, 8).map((o) => o.p.id)];
  if (M.pend.so) return ['so', 'LCR'[M.min % 3]];
  const k = M.pend.mom.opts.findIndex((o) => o.aim);
  return k >= 0 ? ['call', k, [0.8, 0.85]] : ['call', M.min % M.pend.mom.opts.length];
};
t('cup ties: extra time, shootouts and aimed free kicks replay exactly', () => {
  let et = 0;
  let pk = 0;
  let aim = 0;
  for (let s = 1; s < 60 && !(et > 2 && pk > 2 && aim > 2); s++) {
    const G = take('ARS', s);
    const f = { ...G.cups.fx[0], ko: 1 };
    const { M, acts } = live(G, f, answer1);
    const r = M.record();
    if (r.et) {
      et++;
      assert.equal(M.mo.length, r.et + 30);
      assert(M.ev.every((e) => e.m <= r.et || e.m >= 190));
    }
    if (r.pk) {
      pk++;
      const n2 = [0, 1].map((i) => r.so.filter((x) => x[0] === i));
      assert.deepEqual(
        r.pk,
        n2.map((l) => l.filter((x) => x[2]).length),
      );
      assert(Math.abs(n2[0].length - n2[1].length) <= 1);
      assert(!M.sh.some((h) => M.ev.some((e) => e.t === 'sk' && e.l === h)), 'shootout kicks are not shots');
      if (M.mg.i === 0 || M.mg.i === 1) {
        const mine = n2[M.mg.i].slice(0, 5).map((x) => x[1]);
        assert.deepEqual(mine, acts.find((a) => Array.isArray(a[2]))[2].slice(0, mine.length));
      }
    } else assert.notEqual(r.sc[0], r.sc[1]);
    if (acts.some((a) => a[1] === 'call' && a[3])) {
      aim++;
      assert(M.calls.some((c) => c.aim && c.where));
    }
    const R = replay(G, f, acts);
    assert.equal(JSON.stringify([R.record(), R.calls]), JSON.stringify([r, M.calls]));
  }
  assert(et > 2 && pk > 2 && aim > 2, [et, pk, aim].join());
});
t('free-kick aim: the odds shown are the odds you get, and the taker matters', () => {
  const by = D.players.filter((p) => p.pos[0] !== 'GK').sort((a, b) => b.mid + b.att - a.mid - a.att);
  const r = rng(5);
  const at = [];
  for (const tk of [by[0], by[260]]) {
    const q = setup(44, false);
    const x = chanceAt(0.8, 0.9, tk, q, 80);
    let g = 0;
    for (let i = 0; i < 20000; i++) g += strike(0.8, 0.9, tk, q, 80, r).o === 'goal';
    assert(Math.abs(g / 20000 - x) < 0.02, `${g / 20000} against ${x}`);
    at.push(x);
    assert(x < 0.35);
    assert(chanceAt(0, 0.4, tk, q, 80) < x, 'straight at the goalkeeper is worse');
  }
  assert(at[0] > at[1]);
});
t('set pieces: ready-made routines beat no plan, and leaving nobody back is a risk', () => {
  const G = take('ARS');
  const ps = G.clubs[YOU].xi.map((id) => G.players[id]);
  const tk = routine(null, 'cor', ps).tk;
  for (const k of ['near', 'crowd', 'far', 'edge']) {
    const q = ready(k, ps, tk.id);
    assert(Object.values(q.p).every((z) => ORDER.includes(z)));
    const v = rate(routine({ cor: { tk: tk.id, ...q } }, 'cor', ps), ps);
    assert(v.x > 0.05 && v.x <= 0.24 && !v.risk, `${k} ${v.x}`);
    assert(rate(routine({ cor: { tk: tk.id, ...q } }, 'cor', ps), ps, 6).x < v.x, 'they learn it');
  }
  const all = Object.fromEntries(ps.map((p) => [p.id, 'mid']));
  assert(rate({ to: 'mid', p: all, tk }, ps).risk > 0);
  assert.equal(rate({ to: 'far', p: all, tk }, ps).who, null);
});
t('building the club: costs money, takes time, one job at a time', () => {
  const G = take('BHA');
  const h = house(G);
  assert.equal(build(G, 'med'), '');
  assert.equal(h.fund, 3);
  assert(buildCheck(G, 'std'));
  const f = G.fx.find((x) => x.a === YOU);
  for (let i = 0; i < 3; i++) houseRound(G, f);
  assert.equal(level(G, 'med'), 1);
  assert.equal(h.job, null);
  const b = G.bank;
  assert(shift(G, 10));
  assert.equal(G.bank, +(b - 10).toFixed(1));
  assert(!shift(G, -500));
});
t('rival managers remember, and every answer to them works', () => {
  const G = take('BHA');
  nudge(G, 'ARS', -60);
  assert(friendPrice(G, 'ARS') > 1 && rivalLift(G, 'ARS') > 0);
  nudge(G, 'ARS', 130);
  assert(friendPrice(G, 'ARS') < 1 && rivalLift(G, 'ARS') === 0);
  G.clubs.ARS.mgr = 'Someone new';
  assert.equal(peek(G, 'ARS').v, 0, 'a new manager has no history');
  const p = squadOf(G, YOU)[0];
  for (const k in RIVAL_EV) {
    for (const [, go] of RIVAL_EV[k].opts) assert(go(G, { p: p.id, o: 'CHE', id: 'x' }));
  }
});
t('dressing room: friends go both ways, rows hurt, and a sale upsets his friends', () => {
  const G = take('BHA');
  const m = mates(G);
  for (const [id, l] of m) for (const x of l) assert(m.get(x).includes(id) && x !== id);
  const [a, b] = G.clubs[YOU].xi;
  const v = unity(G);
  G.car.feud = [{ a, b, w: 'music', r: 1, until: 9 }];
  assert.equal(feuds(G).length, 1);
  assert(unity(G) < v);
  for (const k in ROOM_EV) {
    for (const [, go] of ROOM_EV[k].opts) assert(go(G, { p: a, p2: b, id: 'y' }));
  }
  const [id, l] = [...m].find((x) => x[1].length);
  const was = G.players[l[0]].mor;
  saidGoodbye(G, G.players[id], l);
  assert(G.players[l[0]].mor < was);
});
t('resting players for a cup tie never changes your usual team', () => {
  const G = take('ARS', 3);
  while (G.round < 5) playRound(G);
  const T = G.clubs[YOU];
  const xi = T.xi.slice();
  assert(restTeam(G));
  assert(T.xi.join() !== xi.join());
  const f = Cups.dueCup(G);
  Cups.cupTick(G);
  assert(f.sc);
  assert.equal(T.keep, undefined);
  assert.deepEqual(new Set(T.xi), new Set(xi));
});
t('old saves join only the cups that have not started, and a match under way is left alone', () => {
  for (const v of [1, 2, 3, 4]) {
    const G = importText(fs.readFileSync(new URL(`fixtures/save-v${v}.json`, import.meta.url), 'utf8'));
    if (!G.car || G.over) continue;
    for (const f of G.cups.fx) assert(f.r >= G.round, `v${v}`);
    assert(!G.cups.eu);
    while (!G.over) playRound(G);
    assert.deepEqual(audit(G), []);
  }
});
/** Play a whole season, cups and play-offs included. */
const whole = (G) => {
  for (let n = 0; !G.over; n++) {
    assert(n < 80, 'the season never ends');
    playRound(G);
  }
  return G;
};
t('Championship and League One: full seasons balance, with sensible scores', () => {
  for (const [div, start] of [
    ['ch', 'md1'],
    ['l1', 'today'],
  ]) {
    const G = whole(makeGame({ div, start, keep: true, seed: 3 }));
    assert.deepEqual(audit(G), []);
    assert.equal(G.order.length, 24);
    assert.equal(G.fx.length, 552);
    const g = G.fx.reduce((x, f) => x + f.sc[0] + f.sc[1], 0) / G.fx.length;
    assert(g > 2.2 && g < 3.1, `${div}: ${g} goals a match`);
    assert(G.cups.po.win && table(G).findIndex((x) => x.id === G.cups.po.win) > 1);
    // the divisions you are not in are complete as well
    for (const k of Object.keys(G.w.res)) {
      const T = divTable(G, k);
      assert.equal(T.length, DIV[k].size);
      assert(T.every((x) => x.p === 2 * DIV[k].size - 2));
    }
  }
});
t('the wider world: every league is there, nobody is in two places, saves stay a sensible size', () => {
  const G = makeGame({});
  const ids = [...G.plist.map((p) => p.id), ...farPlayers(G).map((p) => p.id)];
  assert.equal(new Set(ids).size, ids.length);
  for (const k of ['ch', 'l1', 'l2', 'es', 'fr', 'it', 'de']) {
    const l = Object.values(G.far.clubs).filter((c) => c.lg === k);
    assert(l.length >= 18, k);
    assert(
      l.every((c) => squadOf(G, c.id).length >= 18 && c.lv > 50),
      k,
    );
  }
  assert(exportText(G).length < 1.6e6);
  assert.equal(clone(importText(exportText(G))), clone(G));
});
t('transfers abroad: a signing stays signed, a sale leaves, and the summer keeps both', () => {
  let G = makeGame({ start: 'today', div: 'ch', keep: true, seed: 8 });
  G.jan.state = 'open';
  G.maxSq = 36;
  const p = farPlayers(G).find((x) => leagueOf(G, x.c) === 'it' && !buyCheck(G, x));
  const from = p.c;
  assert.equal(buy(G, p.id), '');
  assert.equal(G.players[p.id].c, YOU);
  assert(!squadOf(G, from).some((x) => x.id === p.id) && !farPlayers(G).some((x) => x.id === p.id));
  const s = squadOf(G, YOU).find((x) => x.id !== p.id && x.age < 28 && !sellCheck(G, x));
  move(G, s, from, 1);
  assert(squadOf(G, from).includes(s));
  tidyTeam(G);
  G.jan.state = 'closed';
  G = importText(exportText(G));
  assert.equal(G.players[p.id].c, YOU);
  assert(squadOf(G, from).some((x) => x.id === s.id));
  whole(G);
  assert.deepEqual(audit(G), []);
  const N = nextSeason(G);
  assert(squadOf(N, from).some((x) => x.id === s.id) || s.age > 34);
  const ids = [...N.plist.map((x) => x.id), ...farPlayers(N).map((x) => x.id)];
  assert.equal(new Set(ids).size, ids.length);
});
t('promotion and relegation: up from League One, down from the Premier League, divisions always full', () => {
  const sizes = (G) => {
    const n = { [G.div || 'pl']: G.order.length };
    for (const id in G.w.clubs) n[G.w.clubs[id].lg] = (n[G.w.clubs[id].lg] || 0) + 1;
    assert.deepEqual([n.pl, n.ch, n.l1], [20, 24, 24]);
    assert(n.l2 >= 24);
  };
  const first = (G, top) => {
    // hand yourself the best or the worst of the results
    for (const f of G.fx) {
      if (f.h === YOU || f.a === YOU) f.sc = (f.h === YOU) === top ? [5, 0] : [0, 5];
    }
    G.cups.po = undefined;
  };
  let G = makeGame({ div: 'l1', keep: true });
  for (const want of ['ch', 'pl', 'pl']) {
    whole(G);
    first(G, true);
    assert.equal(verdict(G).up, want !== (G.div || 'pl'));
    G = nextSeason(G);
    assert.equal(G.div || 'pl', want);
    assert.equal(G.fx.length, G.order.length * (G.order.length - 1));
    sizes(G);
  }
  assert(G.car.season === 4);
  for (const want of ['ch', 'l1', 'l1']) {
    whole(G);
    first(G, false);
    assert(verdict(G).down);
    G = nextSeason(G);
    assert.equal(G.div || 'pl', want);
    sizes(G);
  }
  assert.deepEqual(audit(whole(G)), []);
});
t('play-offs: two legs count together, and one of the clubs that should be there goes up', () => {
  let legs = 0;
  let final = 0;
  for (let seed = 1; seed < 9; seed++) {
    const div = seed % 2 ? 'ch' : 'l1';
    const G = whole(makeGame({ div, seed, strong: 0.12 }));
    const T = table(G).map((x) => x.id);
    assert(T.slice(DIV[div].up, DIV[div].po).includes(G.cups.po.win));
    for (const f of G.cups.fx.filter((x) => x.cup === 'po')) {
      if (f.agg) {
        const [x, y] = f.sc.map((v, i) => v + f.agg[i]);
        assert.equal(f.win, x > y || (x === y && f.pk[0] > f.pk[1]) ? f.h : f.a);
        assert(!f.et || f.sc);
        legs++;
      }
      if (f.neu) final++;
    }
    assert.deepEqual(audit(G), []);
  }
  assert(legs > 1, `${legs} second legs`);
  assert(final >= 0);
});
t('an older save gets the wider world, and its own league is left exactly as it was', () => {
  const x = fs.readFileSync(new URL('./fixtures/save-v4.json', import.meta.url), 'utf8');
  const g = JSON.parse(JSON.parse(x).game);
  const G = importText(x);
  assert.deepEqual(Object.keys(G.players), Object.keys(g.players));
  assert.equal(clone(G.fx), JSON.stringify(g.fx));
  assert.equal(Object.values(G.far.clubs).filter((c) => c.lg === 'es').length, 20);
  assert(!Object.values(G.far.clubs).some((c) => G.order.some((id) => G.clubs[id].name === c.name)));
  const H = whole(importText(exportText(G)));
  const N = nextSeason(H);
  assert.deepEqual(audit(whole(N)), []);
});
t('no two screens use the same name for a button', () => {
  const dir = new URL('../src/js/', import.meta.url);
  const seen = {};
  for (const f of fs.readdirSync(dir)) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8');
    for (const m of src.matchAll(/^on\(\{\n([\s\S]*?)^\}\);/gm)) {
      for (const [, k] of m[1].matchAll(/^ {2}(?:'([^']+)'|(\w+)): /gm)) if (k) (seen[k] ||= []).push(f);
      for (const [, k] of m[1].matchAll(/^ {2}(\w+)(?::|,$)/gm)) (seen[k] ||= []).push(f);
    }
  }
  assert(Object.keys(seen).length > 80);
  for (const k in seen) assert.equal(seen[k].length, 1, `${k}: ${seen[k]}`);
});
console.log(`${n} tests passed`);
