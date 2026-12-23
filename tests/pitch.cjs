// The 2D pitch must agree with the score: whenever a goal is announced the ball is in the right net. usage: node tests/pitch.cjs <url>
const { chromium } = require('playwright');
const url = process.argv[2];
(async () => {
  const b = await chromium.launch();
  let bad = 0;
  let total = 0;
  await Promise.all(
    [
      ['fast', 'play', 'LIV'],
      ['fast', 'play', 'ARS'],
      ['normal', 'next', 'MCI'],
      ['fast', 'next', 'NEW'],
    ].map(async ([speed, mode, club]) => {
      const p = await (await b.newContext()).newPage();
      p.setDefaultTimeout(8000);
      const errs = [];
      p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(url);
      await p.locator('[data-act=new][data-v=take]').click();
      await p.locator(`[data-act=rem][data-v=${club}]`).click();
      await p.locator('[data-act=next]').click();
      await p.locator('[data-act=next]').click();
      const t0 = Date.now();
      const seen = [];
      while (Date.now() - t0 < 52000) {
        if (await p.locator('[data-act=fixteam]').count()) await p.locator('[data-act=fixteam]').click();
        // this test is about goals, so skip the clips of everything else
        await p.evaluate(() => window.__swap.A.pref('clips', 'goals'));
        await p.locator('[data-act=prep]').click();
        await p.locator('[data-act=kick]:not([data-v])').click();
        await p.locator(`[data-act=speed][data-v=${speed}]`).click();
        await p.evaluate(() => {
          window.__log = [];
          const A = window.__swap.A;
          const ban = document.querySelector('#lv-ban');
          new MutationObserver(() => {
            if (!ban.className.includes('off') && ban.textContent) {
              const L = A.live;
              const m = L.M;
              const e = [...m.ev]
                .reverse()
                .filter((x) => x.t === 'goal')
                .find((x) => ban.textContent.includes(x.sc.join('–')));
              if (!e) return;
              const at = () => ({
                d: +L.st.ball.d.toFixed(2),
                x: +L.st.ball.x.toFixed(2),
                who: L.st.c?.l.s,
                by: L.st.c?.l.p === e.p,
                s: e.s,
                k: e.k,
                m: e.m,
              });
              window.__log.push(at());
              setTimeout(() => window.__log.push({ ...at(), late: 1 }), 350);
            }
          }).observe(ban, { childList: true });
        });
        while (Date.now() - t0 < 52000 && !(await p.locator('[data-act=nextRound]').count())) {
          await p.evaluate((mode) => {
            const A = window.__swap.A;
            const L = A.live;
            const c = (s) => document.querySelector(s)?.click();
            if (!L || L.stage === 'end') return;
            if (L.M.pend) return c('.dop [data-act=call]');
            if (L.st.c || !document.querySelector('#lv-ban')?.className.includes('off')) return;
            if (mode === 'next') c('[data-act=highlight]');
            else if (L.paused) c('[data-act=play]');
          }, mode);
          await p.waitForTimeout(120);
        }
        seen.push(...(await p.evaluate(() => window.__log)));
        if (await p.locator('[data-act=nextRound]').count()) {
          await p.locator('[data-act=nextRound]').click();
          await p.waitForTimeout(150);
          if (await p.locator('dialog').count()) await p.keyboard.press('Escape');
        } else break;
      }
      const wrong = seen.filter((g) => g.d > 0.35 || Math.abs(g.x - 34) > 3.66 || g.who !== g.s || !g.by);
      total += seen.length;
      bad += wrong.length + errs.length;
      console.log(
        `${club} ${speed} ${mode}: ${seen.length} goal checks, ${wrong.length} wrong`,
        wrong
          .slice(0, 4)
          .map((g) => JSON.stringify(g))
          .join(' '),
        errs[0] || '',
      );
    }),
  );
  await b.close();
  console.log(!bad && total > 8 ? `ok  ball in the right net at all ${total} checks` : `BAD ${bad} of ${total}`);
  process.exit(!bad && total > 8 ? 0 : 1);
})();
