// Quick matches, simulating ahead, chapters, aces and rescue missions. usage: node tests/play3.cjs <size> <url> <shots dir>
const { chromium } = require('playwright');
const [, , size, url, out] = process.argv;
require('fs').mkdirSync(out, { recursive: true });
const V = {
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  small: { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true },
  tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true },
  desktop: { viewport: { width: 1360, height: 860 } },
}[size];
(async () => {
  const b = await chromium.launch();
  const cx = await b.newContext({ ...V, colorScheme: size === 'tablet' ? 'dark' : 'light' });
  const p = await cx.newPage();
  const err = [];
  p.on('pageerror', (e) => err.push('PAGE ' + e.message + (e.stack || '').split('\n')[1]));
  p.on('console', (m) => {
    if (m.type() === 'error') err.push('CON ' + m.text());
  });
  p.setDefaultTimeout(9000);
  let n = 0;
  const shot = async (k) => {
    await p.waitForTimeout(150);
    const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (w > 1) err.push(`overflow ${w}px at ${k}`);
    const small = await p.evaluate(() =>
      [...document.querySelectorAll('button,select')]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width && (r.height < 24 || r.width < 24);
        })
        .map((e) => e.textContent.slice(0, 20))
        .slice(0, 3),
    );
    if (small.length) err.push(`tiny targets at ${k}: ${small}`);
    await p.screenshot({ path: `${out}/${size}-v3-${String(++n).padStart(2, '0')}-${k}.png`, fullPage: true });
  };
  const c = (s) => p.locator(s).first().click();
  const has = (t) => p.getByText(t, { exact: false }).first().waitFor();
  const ok = (x, m) => {
    if (!x) err.push('ASSERT ' + m);
  };
  const G = (f) => p.evaluate(`(${f})(window.__swap.A)`);
  const until = (f) => p.waitForFunction(`(${f})(window.__swap.A)`, null, { timeout: 30000 });
  /** Play a quick match to the end, answering whatever comes up. */
  const quick = async (tag) => {
    for (let i = 0; i < 40; i++) {
      await until('A=>!A.live||A.live.stage==="end"||A.live.paused||!!A.live.M.pend');
      const s = await G('A=>A.live.stage==="end"?"end":A.live.M.pend?(A.live.stop?"stock":"call"):A.live.stop||"run"');
      if (s === 'end') return;
      if (tag && (s === 'call' || s === 'stock')) await shot(`${tag}-${s}-${i}`);
      if (s === 'call' || s === 'stock') {
        await p.waitForTimeout(300);
        await c('.dop [data-act=call]');
        await p.waitForTimeout(300);
        // a free kick at goal asks for the spot as well
        if (await p.locator('.aimg').count()) await c('[data-act=call][data-k=own]');
        await p.waitForTimeout(100);
      } else if (await p.locator('[data-act=qgo]').count()) await c('[data-act=qgo]');
      else if (await G('A=>A.live.paused')) await c('[data-act=play]');
      else await p.waitForTimeout(150);
    }
    err.push('ASSERT quick match never ended');
  };
  try {
    await p.goto(url);
    await has('Rescue missions');
    await shot('home');
    // a rescue mission, live and quick, that must not touch any save
    await c('.missl [data-act=mission]');
    await shot('mission');
    await c('[data-act=missionGo]:not([data-k])');
    ok((await G('A=>A.live.M.min')) === 75, 'mission starts at its minute');
    ok((await G('A=>A.live.M.score.join("-")')) === '1-1', 'mission starts at its score');
    await shot('mission-live');
    await c('[data-act=aces]');
    await shot('aces');
    await c('[data-act=ace][data-v=crowd]');
    ok(await G('A=>A.live.M.aced==="crowd"&&A.G.ch.aces.length===2'), 'ace played once');
    ok(!(await p.locator('[data-act=aces]').count()), 'one ace a match');
    await c('[data-act=toFt]');
    await c('[data-act=askYes]');
    await has('Try again');
    await shot('mission-end');
    const won = await p.locator('.chap .stars .on').count();
    await c('[data-act=missionEnd]');
    await has('Today’s mission');
    ok(!(await G('A=>A.G')), 'mission leaves no season behind');
    ok((await p.locator('.missl .miss').first().locator('.stars .on').count()) === won, 'stars kept');
    await c('.miss.day');
    await c('[data-act=missionGo][data-k=quick]');
    await shot('mission-quick');
    await quick();
    await has('Back to the start page');
    await c('[data-act=missionEnd]');
    // a season
    await c('[data-act=new][data-v=take]');
    await c('[data-act=rem][data-v=BHA]');
    await c('[data-act=next]');
    await c('[data-act=next]');
    await has('Chapter 1');
    await shot('hub');
    await c('[data-act=target][data-v="1"]');
    ok((await G('A=>A.G.ch.now.pick')) === 1, 'target set');
    await c('[data-act=kick][data-v=quick]');
    await has('Kick off');
    await shot('quick-start');
    await c('[data-act=talk][data-v=calm]');
    await c('[data-act=qgo]');
    await until('A=>A.live.paused||A.live.stage==="end"');
    // close the page in the middle and come back to the same place
    const was = await G('A=>[A.live.M.min,A.live.M.score.join(),A.live.M.ev.length,!!A.live.M.pend]');
    await p.waitForTimeout(500);
    await p.reload();
    await c('[data-act=resume]');
    const now = await G('A=>[A.live.M.min,A.live.M.score.join(),A.live.M.ev.length,!!A.live.M.pend]');
    ok(was.join() === now.join(), `quick match resumes: ${was} -> ${now}`);
    ok(await G('A=>A.live.quick'), 'still a quick match');
    await quick('quick');
    await has('What worked');
    await c('[data-act=nextRound]');
    await has('round-up');
    // quick to live in the middle
    const hurt = await G('A=>{const p=A.G.players[A.G.clubs.YOU.xi[8]];p.hurt=A.G.round+1;return p.id}');
    await c('[data-act=kick][data-v=quick]');
    await c('[data-act=qgo]');
    ok(
      await G(`A=>!A.live.M.s.some(s=>s.on.some(o=>o.p&&o.p.id===${JSON.stringify(hurt)}))`),
      'an unavailable player is covered',
    );
    await until('A=>A.live.paused');
    if (await G('A=>!!A.live.M.pend')) {
      await p.waitForTimeout(300);
      await c('.dop [data-act=call]');
      await p.waitForTimeout(300);
      // a free kick at goal asks for the spot as well
      if (await p.locator('.aimg').count()) await c('[data-act=call][data-k=own]');
    }
    if (await G('A=>A.live.stage!=="end"')) {
      await c('[data-act=toLive]');
      await p.locator('#lv-cv').waitFor({ state: 'attached' });
      ok(await G('A=>!A.live.quick&&A.live.paused'), 'taken over live');
      await c('[data-act=toFt]').catch(() => c('[data-act=toHt]'));
      if (await p.locator('[data-act=askYes]').count()) await c('[data-act=askYes]');
      else {
        await has('Half-time');
        await c('[data-act=toFt]');
        await c('[data-act=askYes]');
      }
    }
    await has('What worked');
    await c('[data-act=nextRound]');
    // simulate ahead
    await c('[data-act=simOpen]');
    await has('Orders for your assistant');
    await shot('sim-start');
    await c('[data-act=order][data-v=fresh]');
    let chapters = 0;
    let slumps = 0;
    for (let i = 0; i < 60 && !(await G('A=>A.G.over')); i++) {
      await c('[data-act=sim][data-v=chapter]');
      await until('A=>!A.sim||!A.sim.running');
      const why = await G('A=>A.sim.why.join()');
      if (i < 3 || (/slump/.test(why) && !slumps) || (/chapter/.test(why) && chapters < 2)) {
        await shot(`sim-${why.replace(/,/g, '-') || 'done'}`);
      }
      if (/slump/.test(why) && (await p.locator('[data-act=slump]').count())) {
        slumps++;
        await c('[data-act=slump]');
      }
      while (await p.locator('[data-act=take]').count()) {
        const h = await G('A=>A.G.ch.aces.length');
        await c('[data-act=take]');
        await p.waitForTimeout(60);
        if (h === 5 && (await G('A=>!!A.G.ch.offer'))) {
          await p.evaluate(() => {
            window.__swap.A.G.ch.aces.pop();
          });
        }
      }
      if (await p.locator('[data-act=offerX]').count()) await c('[data-act=offerX]');
      while (await p.locator('[data-act=ans]').count()) await c('[data-act=ans]');
      if (/chapter/.test(why)) {
        chapters++;
        if (await p.locator('[data-act=target]').count()) await c('[data-act=target][data-v="0"]');
      }
    }
    ok(await G('A=>A.G.over'), 'season finished by simulating');
    ok(chapters >= 6, `chapters closed: ${chapters}`);
    await shot('sim-over');
    await c('[data-act=tab][data-v=end]');
    await has('champions 2026/27');
    await shot('end');
    await c('[data-act=season]');
    if (await p.locator('[data-act=askYes]').count()) await c('[data-act=askYes]');
    await has('Chapter 1');
    await shot('hub2');
  } catch (e) {
    err.push('FAIL ' + e.message.split('\n').slice(0, 3).join(' | '));
    await p.screenshot({ path: `${out}/${size}-v3-FAIL.png` });
  }
  console.log(
    `${size} v3: ${n} screens, ${err.length ? 'PROBLEMS\n  ' + [...new Set(err)].join('\n  ') : 'no errors'}`,
  );
  await b.close();
  process.exit(err.length ? 1 : 0);
})();
