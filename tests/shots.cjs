// Plays whole matches at speed and checks that you see what the commentary tells you: every shot by either side gets a
// clip, the momentum graph leans towards whoever just shot, and nothing gets stuck. Then presses buttons at random.
// usage: node tests/shots.cjs <url>
const { chromium } = require('playwright');
const url = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const bad = [];
  const sum = { shots: 0, shown: 0, matches: 0, presses: 0 };
  const start = async (club) => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => bad.push(`${club} error ${e.stack.split('\n').slice(0, 4).join(' ')}`));
    const c = (s) => p.locator(s).first().click();
    // make timers and clips run about eight times faster, so a full match fits in the test
    await p.addInitScript(() => {
      const now = performance.now.bind(performance);
      const st = window.setTimeout.bind(window);
      performance.now = () => now() * 8;
      window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / 8, ...a);
    });
    await p.goto(url);
    await c('[data-act=new][data-v=take]');
    await c(`[data-act=rem][data-v=${club}]`);
    await c('[data-act=next]');
    await c('[data-act=next]');
    await c('[data-act=prep]');
    await c('[data-act=kick]:not([data-v])');
    return p;
  };
  const watch = async (club, mode) => {
    const p = await start(club);
    const r = await p.evaluate(async (mode) => {
      const A = window.__swap.A;
      const L = A.live;
      const got = [];
      const lean = [];
      const play = L.st.play.bind(L.st);
      L.st.play = (sc, ...a) => {
        got.push(sc.l);
        return play(sc, ...a);
      };
      const q = (s) => document.querySelector(s);
      const wait = (ms) => new Promise((f) => setTimeout(f, ms));
      const t0 = Date.now();
      let last = 0;
      while (L.stage !== 'end' && Date.now() - t0 < 75000) {
        await wait(200);
        const M = L.M;
        if (!L.frozen && M.ev.length !== last && !M.done) {
          last = M.ev.length;
          const x = M.ev.filter((e) => e.l || e.t === 'goal').at(-1);
          const e = q('.mo svg rect:last-of-type');
          if (x && x.m === M.min && e) lean.push([e.classList.contains('us'), x.s === L.s, x.t, x.m]);
          if (q('#lv-mid').textContent !== M.score.join('–')) {
            return { fail: 'score on screen is ' + q('#lv-mid').textContent };
          }
        }
        if (M.pend && !L.frozen && !L.cel) q('.dop [data-act=call]')?.click();
        else if (mode === 'next' && !L.st.c && !L.frozen) q('[data-act=highlight]')?.click();
        else if (L.paused && !L.frozen) q('#lv-dock [data-act=play]')?.click();
      }
      if (got.some((g) => !g?.o)) return { fail: 'a clip of something that was not a shot' };
      const l = L.M.ev.filter((e) => e.l || e.clip || e.t === 'goal');
      return {
        done: L.stage === 'end',
        min: L.M.min,
        n: l.length,
        miss: l
          .filter((e) => !got.some((g) => g === (e.l || e.clip) || (e.k === 'og' && g.p === e.p)))
          .map((e) => `${e.m}' ${e.t}`),
        lean: lean.filter((x) => x[0] !== x[1]).map(String),
        leans: lean.length,
      };
    }, mode);
    const id = `${club} ${mode}`;
    if (r.fail) bad.push(`${id}: ${r.fail}`);
    else {
      if (!r.done) bad.push(`${id}: stuck at ${r.min}'`);
      if (r.miss.length) bad.push(`${id}: not shown: ${r.miss.join(', ')}`);
      if (r.lean.length) bad.push(`${id}: momentum the wrong way: ${r.lean.join(' | ')}`);
      if (r.leans < 5) bad.push(`${id}: momentum hardly checked (${r.leans})`);
      sum.shots += r.n;
      sum.shown += r.n - r.miss.length;
      sum.matches++;
    }
    await p.close();
  };
  const press = async (club, seed) => {
    const p = await start(club);
    const r = await p.evaluate(async (seed) => {
      const A = window.__swap.A;
      const wait = (ms) => new Promise((f) => setTimeout(f, ms));
      let s = seed;
      const rnd = (n) => (s = (s * 48271) % 2147483647) % n;
      const log = [];
      const t0 = Date.now();
      const no = /^(theme|menu|home|leave|toFt|import|export|reset|del|nextRound|undo)$/;
      let same = 0;
      let mark = '';
      while (A.live && A.live.stage !== 'end' && Date.now() - t0 < 50000) {
        const top = document.querySelector('dialog[open]') || document.querySelector('.dop') || document;
        const l = [...top.querySelectorAll('[data-act]')].filter(
          (e) => e.checkVisibility() && !e.disabled && !no.test(e.dataset.act),
        );
        const go = l.filter((e) => /^(play|highlight|call|qgo|spot|skip|askYes)$/.test(e.dataset.act));
        const e = go.length && rnd(3) ? go[rnd(go.length)] : l[rnd(l.length)];
        if (e) {
          log.push(e.dataset.act + (e.dataset.v ? ':' + e.dataset.v : ''));
          e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        } else document.querySelector('dialog[open]')?.close();
        await wait(150 + rnd(500));
        const L = A.live;
        if (!L) break;
        const m = `${L.M.min}/${L.M.ev.length}`;
        same = m === mark ? same + 1 : 0;
        mark = m;
        if (same > 140) return { fail: `stuck at ${m} after ${log.slice(-14).join(' ')}`, n: log.length };
      }
      return { n: log.length };
    }, seed);
    sum.presses += r.n;
    if (r.fail) bad.push(`${club} random: ${r.fail}`);
    await p.close();
  };
  const jobs = [
    () => watch('LIV', 'play'),
    () => watch('HUL', 'play'),
    () => watch('TOT', 'next'),
    () => watch('EVE', 'next'),
    () => press('ARS', 11),
    () => press('LEE', 222),
    () => press('BHA', 3333),
    () => press('NFO', 44444),
  ];
  await Promise.all(
    [0, 1, 2, 3].map(async () => {
      while (jobs.length) {
        try {
          await jobs.shift()();
        } catch (e) {
          bad.push('FAIL ' + e.message.split('\n').slice(0, 3).join(' '));
        }
      }
    }),
  );
  console.log(`${sum.shown} of ${sum.shots} chances shown in ${sum.matches} matches, ${sum.presses} random presses`);
  bad.forEach((x) => console.log('BAD ' + x));
  await b.close();
  process.exit(bad.length ? 1 : 0);
})();
