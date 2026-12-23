// Cups, extra time and shootouts, the free-kick aim, the set-piece board, the dressing room, the club and the rivals,
// used the way a player would. usage: node tests/cups.cjs <url> <width> <height> [shots dir] [light|dark] [quick]
const { chromium } = require('playwright');
const [, , url, w = 390, h = 844, dir, theme = 'light', quick] = process.argv;
if (dir) require('fs').mkdirSync(dir, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const phone = +w < 1000;
  const c = await b.newContext({
    viewport: { width: +w, height: +h },
    hasTouch: phone,
    isMobile: phone,
    colorScheme: theme,
  });
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  const bad = [];
  p.on('pageerror', (e) => bad.push(e.stack.split('\n').slice(0, 4).join(' ')));
  const ok = (v, t) => v || bad.push(t);
  const shot = async (n, full = true) => {
    await p.waitForTimeout(250);
    const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (o > 1) bad.push(`${n} is ${o}px too wide`);
    if (dir) await p.screenshot({ path: `${dir}/${n}.png`, fullPage: full });
  };
  const go = (s) => p.locator(s).first().click();
  const text = (s) => p.locator(s).first().innerText();
  const nav = async (k) => {
    const t = p.locator(`[data-act=tab][data-v=${k}]:visible`);
    if (await t.count()) return t.first().click();
    await go('[data-act=menu]:visible');
    await go(`dialog [data-act=tab][data-v=${k}]`);
  };
  /** Skip clips and answer nothing: wait until the match needs an answer, stops or ends. */
  const settle = () =>
    p.waitForFunction(
      () => {
        const L = window.__swap.A.live;
        if (L.stage === 'end') return true;
        if (L.frozen) document.querySelector('[data-act=skip]')?.click();
        return !L.frozen && !L.cel && (!!L.M.pend || L.paused);
      },
      null,
      { timeout: 20000, polling: 60 },
    );
  const play = async (min) => {
    for (let i = 0; i < 200; i++) {
      const s = await p.evaluate((m) => {
        const L = window.__swap.A.live;
        if (L.stage === 'end') return 'end';
        if (L.frozen) {
          document.querySelector('[data-act=skip]')?.click();
          return 'wait';
        }
        if (L.M.pend?.so) return 'so';
        if (L.M.pend) return 'pend';
        if (L.M.min >= m && L.M.min < 190) return 'there';
        if (L.M.min >= 190 && L.paused) return 'et';
        document.querySelector('[data-act=highlight]')?.click();
        return 'wait';
      }, min);
      if (['end', 'so', 'et', 'there'].includes(s)) return s;
      if (s === 'pend') {
        await p.waitForTimeout(280);
        await p.evaluate(() =>
          (
            document.querySelector('.dop [data-act=call]:enabled') || document.querySelector('[data-act=spot]')
          )?.click(),
        );
      }
      await p.waitForTimeout(60);
    }
    return 'stuck';
  };
  // eight times faster, so that whole matches fit in the test
  await p.addInitScript(() => {
    const now = performance.now.bind(performance);
    const st = window.setTimeout.bind(window);
    performance.now = () => now() * 8;
    window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / 8, ...a);
  });
  const kick = async () => {
    if (await p.locator('[data-act=preTab][data-v=team]').count()) {
      await go('[data-act=preTab][data-v=team]');
      await go('[data-act=auto]');
    }
    await go('[data-act=kick]:not([data-v])');
  };
  try {
    await p.goto(url);
    await go('[data-act=new][data-v=take]');
    await go('[data-act=rem][data-v=ARS]');
    await go('[data-act=next]');
    await go('[data-act=start][data-v=md1]');
    await go('[data-act=next]');
    await shot('01-hub');
    ok((await text('#main')).includes('Champions League'), 'no Champions League on the season page');
    // set pieces
    await nav('team');
    await go('[data-act=sub][data-v=set]');
    await go('[data-act=spR][data-v=near]');
    await shot('02-setpieces');
    const p0 = await p.evaluate(() => JSON.stringify(window.__swap.A.G.clubs.YOU.sp.cor.p));
    await go('.spl [data-act=spP]');
    await go('[data-act=zone][data-v=edge]');
    ok(
      p0 !== (await p.evaluate(() => JSON.stringify(window.__swap.A.G.clubs.YOU.sp.cor.p))),
      'the board did not change',
    );
    await go('[data-act=spT][data-v=far]');
    await p.locator('[data-ch=spTk]').selectOption({ index: 3 });
    await go('[data-act=spK][data-v=fk]');
    await go('[data-act=spR][data-v=crowd]');
    await shot('03-widefk');
    await go('[data-act=sub][data-v=room]');
    await shot('04-room');
    ok(/Togetherness/.test(await text('#main')), 'no dressing room');
    await nav('career');
    await go('[data-act=sub][data-v=club]');
    const f0 = await p.evaluate(() => window.__swap.A.G.car.club.fund);
    await go('[data-act=raise][data-v=trn]');
    ok((await p.evaluate(() => window.__swap.A.G.car.club.fund)) === f0 - 12, 'building cost the wrong amount');
    await shot('05-club');
    await go('[data-act=sub][data-v=rivals]');
    await shot('06-rivals');
    // first European night
    await nav('hub');
    await go('[data-act=simOpen]');
    await p.evaluate(() => {
      const A = window.__swap.A;
      A.sim.stop = false;
    });
    while (await p.evaluate(() => window.__swap.A.G.round < 5)) {
      await go('[data-act=sim][data-v=day]');
      await p.waitForFunction(() => !window.__swap.A.sim.running);
    }
    await nav('hub');
    await shot('07-hub-europe');
    ok(/league phase/i.test(await text('.flag')), 'no European match waiting');
    await go('[data-act=prep]');
    await shot('08-pre-europe');
    await kick();
    ok(await p.evaluate(() => window.__swap.A.live.f.cup === 'eu'), 'that was not the European match');
    // a free kick at goal
    await p.evaluate(() => (window.__swap.A.live.M.slots = [[8, ['freekick']]]));
    await go('[data-act=play]');
    for (let i = 0; i < 40; i++) {
      await settle();
      const k = await p.evaluate(() => window.__swap.A.live.M.pend?.mom?.kind);
      if (k === 'freekick') break;
      if (k) {
        // something else, such as an injury, took that minute: set up another
        await go('.dop [data-act=call]');
        await p.evaluate(() => {
          const M = window.__swap.A.live.M;
          M.slots = [[M.min + 3, ['freekick']]];
        });
      } else await go('[data-act=highlight]');
    }
    await shot('09-freekick', false);
    await p.waitForTimeout(300);
    await go('.dop [data-act=call][data-v="0"]');
    await p.waitForSelector('.aimg');
    ok(await p.locator('.aimgo').isDisabled(), 'the shot could be taken without a target');
    await p.locator('.aimg').click({ position: { x: (await p.locator('.aimg').boundingBox()).width * 0.22, y: 45 } });
    await shot('10-aim', false);
    if (!phone) {
      const a = await p.evaluate(() => window.__swap.A.live.aim.at[0]);
      await p.locator('.aimg').focus();
      await p.keyboard.press('ArrowRight');
      ok((await p.evaluate(() => window.__swap.A.live.aim.at[0])) > a, 'arrow keys do not move the aim');
    }
    await go('.aimgo');
    ok(await p.evaluate(() => window.__swap.A.live.M.calls.at(-1).aim?.length === 2), 'the aim was not used');
    await settle();
    await shot('11-after-aim', false);
    // finish it, and carry on to the League Cup tie, forced level twice
    await play(89);
    await p.evaluate(() => window.__swap.A.live.stage !== 'end' && document.querySelector('[data-act=toFt]')?.click());
    if (await p.locator('dialog [data-act=askYes]').count()) await go('dialog [data-act=askYes]');
    if ((await play(999)) !== 'end') bad.push('the European match did not end');
    await shot('12-review');
    await go('[data-act=nextRound]');
    ok(
      await p.evaluate(
        () => window.__swap.A.G.round === 5 && window.__swap.A.G.cups.fx.find((f) => f.cup === 'eu').done === 1,
      ),
      'cup round not closed',
    );
    await go('[data-act=cups]');
    await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
    await shot('13-cups');
    await nav('hub');
    await go('[data-act=simOpen]');
    await p.evaluate(() => (window.__swap.A.sim.stop = false));
    await go('[data-act=sim][data-v=day]');
    await p.waitForFunction(() => window.__swap.A.G.round === 6 && !window.__swap.A.sim.running);
    await nav('hub');
    ok(/league cup/i.test(await text('.flag')), 'no League Cup tie waiting');
    {
      await go('[data-act=prep]');
      await go('[data-act=restxi]').catch(() => {});
      ok(
        await p.evaluate(() => !!window.__swap.A.G.clubs.YOU.keep || !document.querySelector('[data-act=restxi]')),
        'resting failed',
      );
      await kick();
      await go('[data-act=play]');
      await play(80);
      // reload in the middle: the match has to come back exactly as it was
      const was = await p.evaluate(async () => {
        const A = window.__swap.A;
        // stop the clock first, or it moves on while the save is written
        if (!A.live.paused) document.querySelector('[data-act=play]')?.click();
        await A.saveNow();
        if (!A.live.paused) return 'still running';
        return [A.live.M.min, A.live.M.score.join(), A.live.M.sh.length, A.live.M.calls.length].join('|');
      });
      await p.reload();
      await go('[data-act=resume]');
      const now = await p.evaluate(() => {
        const M = window.__swap.A.live.M;
        return [M.min, M.score.join(), M.sh.length, M.calls.length].join('|');
      });
      ok(was === now, `resumed at ${now}, was ${was}`);
      const level = () =>
        p.evaluate(() => {
          const M = window.__swap.A.live.M;
          M.score = [1, 1];
          for (const s of M.s) s.gl = 1;
          M.r = Object.assign(() => 0.999, { int: M.r.int, norm: M.r.norm, pois: M.r.pois });
          M.mg.r = Object.assign(() => 0.999, { int: () => 0, norm: () => 0, pois: () => 0 });
          M.slots = [];
        });
      await level();
      const e = await play(999);
      ok(e === 'et', `level after 90 minutes gave ${e}`);
      await shot('14-extratime');
      ok(/Level after ninety/.test(await text('#main')), 'no word about extra time');
      await level();
      let g;
      if (quick) {
        // the rest as a quick match
        await go('.mopt summary');
        await go('[data-act=toQuick]');
        ok(/Start extra time/.test(await text('#qk-act')), 'the quick match does not know about extra time');
        await shot('14-quick-et');
        await go('[data-act=qgo]');
        for (let i = 0; i < 100 && g !== 'so'; i++) {
          await p.waitForTimeout(100);
          g = await p.evaluate(() => (window.__swap.A.live.M.pend?.so ? 'so' : 'wait'));
          if (g === 'wait') await p.evaluate(() => document.querySelector('.dop [data-act=call]')?.click());
        }
      } else {
        await go('[data-act=play]');
        g = await play(999);
      }
      ok(g === 'so', `level after extra time gave ${g}`);
      await p.waitForSelector('.pkl');
      await shot('15-order', false);
      for (let i = 0; i < 5; i++) {
        await p
          .locator('.pkl button')
          .nth(i + 1)
          .click();
      }
      await shot('16-order5', false);
      await p.evaluate(() => {
        // the dice are real again for the shootout
        const M = window.__swap.A.live.M;
        M.mg.r = Object.assign(() => Math.random(), {
          int: (n) => (Math.random() * n) | 0,
          norm: () => 0,
          pois: () => 0,
        });
      });
      await p.waitForTimeout(300);
      await go('[data-act=so][data-v=five]');
      for (let i = 0; i < 40; i++) {
        await p.waitForTimeout(300);
        await settle();
        if (await p.evaluate(() => window.__swap.A.live.stage === 'end')) break;
        if (i === 3) await shot('17-kick', false);
        await go(`[data-act=so][data-v=${'LCR'[i % 3]}]`);
        if (i === 1) {
          await p.waitForTimeout(700);
          await shot('18-kickclip', false);
        }
      }
      ok(
        await p.evaluate(() => !!window.__swap.A.live.f.pk && !!window.__swap.A.live.f.win),
        'no winner of the shootout',
      );
      await shot('19-shootreview');
      ok(/Penalty shootout/.test(await text('#main')), 'no shootout in the report');
      ok(await p.evaluate(() => !window.__swap.A.G.clubs.YOU.keep), 'the rested team did not go back');
      await go('[data-act=nextRound]');
      await shot('20-hub');
    }
    await nav('fixtures');
    await go('[data-act=fxm][data-v=mine]');
    await shot('21-mine');
  } catch (e) {
    bad.push(e.message.slice(0, 400));
    if (dir) await p.screenshot({ path: `${dir}/FAIL.png` });
  }
  console.log(`${w} ${theme}: ${bad.length ? bad.join('\n  ') : 'all clean'}`);
  await b.close();
  process.exit(bad.length ? 1 : 0);
})();
