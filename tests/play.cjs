// Plays the full flow. usage: node tests/play.cjs <phone|tablet|desktop> <url> <shots dir>
const { chromium } = require('playwright');
const [, , size, url, out] = process.argv;
const fs = require('fs');
fs.mkdirSync(out, { recursive: true });
const V = {
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  small: { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true },
  tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true },
  desktop: { viewport: { width: 1360, height: 860 } },
}[size];
(async () => {
  const b = await chromium.launch();
  const cx = await b.newContext({ ...V, colorScheme: size === 'desktop' ? 'dark' : 'light', acceptDownloads: true });
  const p = await cx.newPage();
  const err = [];
  p.on('pageerror', (e) => err.push('PAGE ' + e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') err.push('CON ' + m.text());
  });
  p.setDefaultTimeout(7000);
  let n = 0;
  const shot = async (k) => {
    await p.waitForTimeout(80);
    const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (w > 1) err.push(`overflow ${w}px at ${k}`);
    const small = await p.evaluate(() =>
      [...document.querySelectorAll('button,select,input:not([type=file])')]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width && (r.height < 24 || r.width < 24);
        })
        .map((e) => e.textContent.slice(0, 20) + e.className)
        .slice(0, 3),
    );
    if (small.length) err.push(`tiny targets at ${k}: ${small}`);
    await p.screenshot({ path: `${out}/${size}-${String(++n).padStart(2, '0')}-${k}.png` });
  };
  const c = (s) => p.locator(s).first().click();
  const has = (t) => p.getByText(t, { exact: false }).first().waitFor();
  const ok = (x, m) => {
    if (!x) err.push('ASSERT ' + m);
  };
  const next = () => c('[data-act=next]');
  const G = (f) => p.evaluate(`(${f})(window.__swap.A)`);
  try {
    await p.goto(url);
    await has('Swap Season 26/27');
    await shot('home');
    await c('[data-act=new][data-v=swap]');
    await next();
    await has('Choose a club');
    await c('[data-act=rem][data-v=SUN]');
    await shot('club-out');
    await next();
    await p.fill('[data-k=name]', 'Northgate <b>Athletic');
    await p.fill('[data-k=short]', 'nga');
    await p.fill('[data-k=std]', 'The Foundry');
    await c('[data-act=bs][data-v=hex]');
    await c('[data-act=bs][data-v=chevron]');
    await c('[data-act=bs][data-v=flame]');
    await shot('club');
    await next();
    if (size === 'phone' || size === 'small') {
      await c('[data-act=start][data-v=today]');
      if (size === 'small') await c('[data-act=inh][data-v=n]');
    }
    await shot('start');
    await next();
    await p.fill('[data-in=fq]', 'saka');
    await p.waitForTimeout(100);
    await c('#plist [data-act=add]');
    await p.fill('[data-in=fq]', '');
    await p.selectOption('[data-k=pos]', 'ST');
    await p.selectOption('[data-k=sort]', 'val');
    await p.selectOption('[data-k=pos]', '');
    await c('[data-act=fill]');
    await p.waitForTimeout(150);
    await shot('squad');
    await c('[data-act=sv][data-v=impact]');
    await has('What your signings');
    await shot('impact');
    await c('[data-act=sv][data-v=mine]');
    await shot('mine');
    ok(await G('A=>A.draft.squad.length>=18'), 'squad filled');
    await c('[data-act=player]');
    await has('estimates, not official');
    await shot('player');
    await p.keyboard.press('Escape');
    await next();
    await has('Pick your team');
    // tap swap, then drag bench to pitch
    const x0 = await G('A=>A.draft.team.xi.slice()');
    await c('[data-act=loc][data-v=x5]');
    await c('[data-act=loc][data-v=x7]');
    const x1 = await G('A=>A.draft.team.xi.slice()');
    ok(x0[5] === x1[7] && x0[7] === x1[5], 'tap swap');
    await shot('team');
    const drag = async (from, to) => {
      await p.locator(to).scrollIntoViewIfNeeded();
      const A = await p.locator(from).boundingBox();
      const B = await p.locator(to).boundingBox();
      const s = [A.x + A.width / 2, A.y + 18];
      const e = [B.x + B.width / 2, B.y + 18];
      if (V.hasTouch) {
        const cd = await cx.newCDPSession(p);
        const t = (type, q) =>
          cd.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] });
        await t('touchStart', s);
        for (let i = 1; i <= 8; i++) {
          await t('touchMove', [s[0] + ((e[0] - s[0]) * i) / 8, s[1] + ((e[1] - s[1]) * i) / 8]);
        }
        await t('touchEnd');
      } else {
        await p.mouse.move(...s);
        await p.mouse.down();
        await p.mouse.move(...e, { steps: 8 });
        await p.mouse.up();
      }
      await p.waitForTimeout(150);
    };
    await drag('.tok[data-drag=x5]', '.tok[data-drag=x7]');
    const x2 = await G('A=>A.draft.team.xi.slice()');
    ok(x2[5] === x0[5] && x2[7] === x0[7], 'drag swap');
    await p.selectOption('[data-ch=form]', '3-5-2');
    await c('[data-act=auto]');
    await p.selectOption('[data-ch=form]', '4-3-3');
    await c('[data-act=auto]');
    await next();
    await has('Prepare for the match');
    await shot('hub0');
    ok(
      (await G("A=>A.G.clubs.YOU.name==='Northgate <b>Athletic'")) && !(await p.locator('h2 b').count()),
      'name escaped',
    );
    await c('[data-act=prep]');
    await has('What your scouts suggest');
    await shot('scout');
    for (const [k, v] of [
      ['ment', 1],
      ['press', 0],
      ['line', 0],
      ['build', 2],
      ['tempo', 2],
      ['focus', 3],
      ['press', 2],
    ]) {
      await c(`.tac [data-act=${k}][data-v="${v}"]`);
      ok((await G(`A=>A.G.clubs.YOU.tac.${k}`)) === v, `game plan sets ${k}`);
    }
    {
      const seen = new Set();
      for (const k of ['control', 'press', 'counter', 'direct', 'siege', 'wall']) {
        await c(`[data-act=plan][data-v=${k}]`);
        seen.add((await p.locator('.adv li b').allTextContents()).join());
      }
      ok(seen.size === 1, 'scouts keep the same advice whatever the plan');
      await c('.adv .btn');
      if (await p.locator('[data-act=allAdv]').count()) await c('[data-act=allAdv]');
      ok(!(await p.locator('.adv .btn').count()), 'all advice taken in one go');
      ok(await p.locator('.adv li.on').count(), 'advice can be followed');
    }
    await c('.tac [data-act=press][data-v="2"]');
    await c('[data-act=preTab][data-v=team]');
    await shot('preteam');
    await c('[data-act=kick]:not([data-v])');
    await c('[data-act=speed][data-v=fast]');
    await c('[data-act=play]');
    await p.waitForTimeout(2600);
    await shot('live');
    for (
      let q = 0;
      q < 12 && ((await p.locator('.dop').count()) || (await p.locator('[data-act=skip]').count()));
      q++
    ) {
      await p.waitForTimeout(300);
      await p.evaluate(() =>
        (document.querySelector('.dop [data-act=call]') || document.querySelector('[data-act=skip]'))?.click(),
      );
    }
    await c('[data-act=ltab][data-v=plan]');
    await c('[data-act=l-ment][data-v="1"]');
    await c('[data-act=l-tempo][data-v="2"]');
    const bm = await G('A=>A.live.M.min');
    await p.waitForTimeout(700);
    await p.reload();
    await has('Return to your match');
    await c('[data-act=resume]');
    const am = await G('A=>[A.live.M.min,A.live.M.s[A.live.s].tac.ment]');
    ok(am[0] === bm && am[1] === 1, `resume ${bm} -> ${am}`);
    if (await p.locator('.dop [data-act=call]').count()) {
      await c('.dop [data-act=call]');
      await p.waitForTimeout(300);
      // a free kick at goal asks for the spot as well
      if (await p.locator('.aimg').count()) await c('[data-act=call][data-k=own]');
      await p.waitForTimeout(300);
      if (await p.locator('[data-act=skip]').count()) await c('[data-act=skip]');
      await p.waitForTimeout(200);
    }
    await c('[data-act=toHt]');
    await has('Half-time. Look');
    await c('[data-act=ltab][data-v=plan]');
    await c('[data-act=ltab][data-v=players]');
    await p.locator('[data-act=lp]').nth(9).click();
    await shot('subs');
    await c('[data-act=lsub]');
    ok((await G('A=>A.live.M.s[A.live.s].subs')) >= 1, 'sub made');
    await c('[data-act=toFt]');
    await c('[data-act=askYes]');
    await has('What worked');
    await shot('review');
    await p.evaluate(() => scrollTo(0, 700));
    await shot('review2');
    await c('[data-act=nextRound]');
    await has('round-up');
    await shot('hub1');
    ok((await G('A=>A.G.fx.filter(f=>f.sc&&f.r===A.G.round-1).length')) === 10, 'round complete');
    const nav = async (k) => {
      const t = p.locator(`[data-act=tab][data-v=${k}]:visible`);
      if (await t.count()) await t.first().click();
      else {
        await p.locator('[data-act=menu]:visible').click();
        await p.locator(`dialog [data-act=tab][data-v=${k}]`).click();
      }
    };
    await c('[data-act=simOpen]');
    await c('[data-ch=simStop]');
    await c('[data-act=sim][data-v=month]');
    await p.waitForFunction(() => !window.__swap.A.sim.running);
    await c('[data-act=tab][data-v=hub]');
    for (const k of ['table', 'fixtures', 'stats', 'team', 'market']) {
      await nav(k);
      await shot(k);
    }
    await nav('stats');
    for (const s of ['a', 'cs', 'avg', 'y', 'out', 'you']) await c(`[data-act=sub][data-v=${s}]`);
    await nav('fixtures');
    await c('[data-act=fxm][data-v=mine]');
    await c('.fx:not([disabled])');
    await p.waitForTimeout(80);
    await p.keyboard.press('Escape');
    await nav('table');
    await c('.clb [data-act=club]');
    await p.waitForTimeout(80);
    await p.keyboard.press('Escape');
    await nav('what');
    await c('[data-act=wi]');
    await p.locator('#wib').waitFor();
    await shot('whatrun');
    await p.locator('[data-act=sub][data-v=cmp]').waitFor({ timeout: 60000 });
    await shot('what');
    await c('[data-act=sub][data-v=pos]');
    await shot('whatpos');
    await c('[data-act=sub][data-v=cmp]');
    await shot('whatcmp');
    await c('[data-act=scope][data-v=now]');
    await c('[data-act=wi]');
    await p.waitForFunction(() => window.__swap.A.G.wi?.scope === 'now', null, { timeout: 60000 });
    for (let i = 0; i < 4 && !(await G('A=>A.G.over')); i++) {
      await nav('hub');
      if ((await G('A=>A.G.jan.state==="open"')) && !(await G('A=>A.bought'))) {
        await nav('market');
        await c('[data-act=sub][data-v=buy]');
        await p.selectOption('[data-ch=ms]', 'can');
        await shot('window');
        const sq = await G('A=>A.G.plist.filter(p=>p.c==="YOU").length');
        if (sq >= 19) {
          await c('[data-act=sub][data-v=sell]');
          await c('[data-act=sell]:not([disabled])');
          await c('[data-act=askYes]');
          await p.waitForTimeout(100);
          ok((await G('A=>A.G.plist.filter(p=>p.c==="YOU").length')) === sq - 1, 'sold');
          await c('[data-act=sub][data-v=buy]');
          await c('#mlist [data-act=buy]:not([disabled])');
          await c('[data-act=askYes]');
          await p.waitForTimeout(100);
          ok((await G('A=>A.G.plist.filter(p=>p.c==="YOU").length')) === sq, 'bought');
        }
        await p.evaluate(() => {
          window.__swap.A.bought = 1;
        });
        await nav('hub');
      }
      if (await p.locator('[data-act=tab][data-v=hub]:visible').count()) await nav('hub');
      await c('[data-act=simOpen]');
      const till = (await G('A=>A.G.jan.state')) === 'before' ? 'month' : 'end';
      do {
        await c(`[data-act=sim][data-v=${till}]`);
        await p.waitForFunction(() => !window.__swap.A.sim.running, null, { timeout: 60000 });
      } while (till === 'month' && (await G('A=>A.G.jan.state')) === 'before');
      await c('.simv [data-act=tab]');
      if (await p.locator('dialog').count()) await p.keyboard.press('Escape');
    }
    await has('champions 2026/27');
    await shot('end');
    await p.screenshot({ path: `${out}/${size}-end-full.png`, fullPage: true });
    // export, delete, import
    const goSaves = async () => {
      await p.locator('[data-act=menu]:visible').click();
      await c('dialog [data-act=saves]');
      await has('On this device');
    };
    await goSaves();
    await shot('saves');
    const before = await G('A=>JSON.stringify(A.G)');
    await p.evaluate(() => {
      navigator.canShare = undefined;
    });
    const [dl] = await Promise.all([p.waitForEvent('download'), c('[data-act=exp]')]);
    const f = `${out}/${size}-save.json`;
    await dl.saveAs(f);
    await c('[data-act=del]');
    await c('[data-act=askYes]');
    await has('No saves yet');
    await p.setInputFiles('input[type=file]', f);
    await has('champions 2026/27');
    ok(before === (await G('A=>JSON.stringify(A.G)')), 'import identical');
    await p.reload();
    await has('champions 2026/27');
    ok(before === (await G('A=>JSON.stringify(A.G)')), 'reload identical');
    fs.writeFileSync(out + '/bad.json', fs.readFileSync(f, 'utf8').replace('Northgate', 'Southgate'));
    await goSaves();
    await p.setInputFiles('input[type=file]', out + '/bad.json');
    await has('damaged');
    await c('main [data-act=tab]');
    await p.waitForTimeout(200);
    if (await p.locator('[data-act=again]').count()) {
      await c('[data-act=again][data-v=same]');
      await has('Prepare for the match');
    }
    await c('[data-act=theme]:visible');
    await shot('theme');
    await p.locator('[data-act=menu]:visible').click();
    await c('dialog [data-act=data]');
    await has('Sources');
    await shot('data');
  } catch (e) {
    err.push('FAIL ' + e.message.split('\n').slice(0, 3).join(' | '));
    await p.screenshot({ path: `${out}/${size}-FAIL.png` });
  }
  console.log(`${size}: ${n} screens, ${err.length ? 'PROBLEMS\n  ' + [...new Set(err)].join('\n  ') : 'no errors'}`);
  await b.close();
  process.exit(err.length ? 1 : 0);
})();
