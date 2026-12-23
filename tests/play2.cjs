// Take over a club, manage a live match with every new feature, then a career. usage: node tests/play2.cjs <size> <url> <shots dir>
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
  p.setDefaultTimeout(8000);
  let n = 0;
  const shot = async (k, full) => {
    await p.waitForTimeout(120);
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
    await p.screenshot({ path: `${out}/${size}-v2-${String(++n).padStart(2, '0')}-${k}.png`, fullPage: !!full });
  };
  const c = (s) => p.locator(s).first().click();
  const has = (t) => p.getByText(t, { exact: false }).first().waitFor();
  const ok = (x, m) => {
    if (!x) err.push('ASSERT ' + m);
  };
  const G = (f, a) => p.evaluate(`(${f})(window.__swap.A,${JSON.stringify(a ?? null)})`);
  const nav = async (k) => {
    const t = p.locator(`[data-act=tab][data-v=${k}]:visible`);
    if (await t.count()) await t.first().click();
    else {
      await p.locator('[data-act=menu]:visible').click();
      await p.locator(`dialog [data-act=tab][data-v=${k}]`).click();
    }
  };
  try {
    await p.goto(url);
    await shot('home');
    await c('[data-act=new][data-v=take]');
    await has('Which club do you want');
    await c('[data-act=rem][data-v=LIV]');
    await shot('pick');
    await c('[data-act=next]');
    if (size === 'tablet') await c('[data-act=start][data-v=today]');
    await p.fill('[data-k=mgr]', 'Sam Boss');
    await shot('start');
    await c('[data-act=next]');
    await has('Your job');
    await shot('hub', true);
    ok(
      await G("A=>A.G.order.length===20&&A.G.plist.every(p=>p.c!=='OUT')&&A.G.clubs.YOU.name==='Liverpool'"),
      'took over Liverpool with nobody removed',
    );
    await nav('team');
    await p.selectOption('[data-ch=train]', 'att');
    ok((await G('A=>A.G.car.train')) === 'att', 'training');
    await nav('hub');
    await c('[data-act=prep]');
    await c('[data-act=kick]:not([data-v])');
    await has('Team talk before kick-off');
    await shot('talk');
    await c('[data-act=talk][data-v=fire]');
    await p.locator('[data-act=talk]').first().waitFor({ state: 'detached' });
    await c('[data-act=speed][data-v=fast]');
    // nothing already on screen may be rebuilt or re-animated as time passes
    await p.evaluate(() => {
      window.__cv = document.querySelector('#lv-cv');
      window.__an = 0;
      document.addEventListener(
        'animationstart',
        (e) => {
          if (e.target.closest('.goal,.ban:not(.small)')) window.__an++;
        },
        true,
      );
      window.__rm = 0;
      new MutationObserver((l) =>
        l.forEach((m) =>
          m.removedNodes.forEach((x) => {
            if (x.nodeType === 1 && !x.textContent.startsWith("0'")) window.__rm++;
          }),
        ),
      ).observe(document.querySelector('#lv-feed'), { childList: true });
    });
    await c('[data-act=play]');
    await p.waitForTimeout(6000);
    await shot('live');
    let guard = 0;
    const free = async () => {
      while (guard++ < 40) {
        if (await G('A=>A.live.frozen!=null||!!A.live.st?.c')) {
          await p.evaluate(() => document.querySelector('[data-act=skip]')?.click());
          await p.waitForTimeout(150);
          continue;
        }
        if (await G('A=>!!A.live.M.pend')) {
          await c('.dop [data-act=call][data-v="0"]');
          await p.waitForTimeout(300);
          // a free kick at goal asks for the spot as well
          if (await p.locator('.aimg').count()) await c('[data-act=call][data-k=own]');
          await p.waitForTimeout(400);
          continue;
        }
        break;
      }
    };
    await free();
    const g = await G('A=>A.live.M.ev.filter(e=>e.t==="goal").length');
    const r = await p.evaluate(() => [window.__cv === document.querySelector('#lv-cv'), window.__an, window.__rm]);
    ok(r[0], 'pitch kept');
    ok(r[1] <= g * 2, `goal animations ${r[1]} for ${g} goals`);
    ok(r[2] === 0, 'feed lines rebuilt ' + r[2]);
    if (await G('A=>A.live.M.min<44')) {
      await c('[data-act=shouts]');
      await p.locator('[data-act=shout][data-v=long]').click();
      ok(await G('A=>A.live.M.ev.some(e=>e.t==="shout")'), 'shout');
    }
    // force a goal and check the banner and flash happen once
    guard = 0;
    await free();
    await p.evaluate(() => {
      const A = window.__swap.A;
      const L = A.live;
      L.paused = true;
      window.__an = 0;
    });
    const goals = await G('A=>A.live.M.ev.filter(e=>e.t==="goal").length');
    for (
      let i = 0;
      i < 40 && (await G('A=>A.live.M.ev.filter(e=>e.t==="goal").length')) === goals && (await G('A=>A.live.M.min<46'));
      i++
    ) {
      await free();
      if (await p.locator('[data-act=highlight]').count()) {
        await p.locator('[data-act=highlight]').click({ force: true });
      }
      await p.waitForTimeout(150);
    }
    await p.waitForTimeout(900);
    await shot('chance');
    guard = 0;
    await free();
    await p.waitForTimeout(500);
    await shot('goal');
    // a penalty for us and one against
    for (const us of [1, 0]) {
      if (await G('A=>A.live.stage==="end"')) break;
      guard = 0;
      await free();
      await p.evaluate((u) => {
        const L = window.__swap.A.live;
        L.paused = true;
        L.M.shot(u ? L.s : 1 - L.s, true);
      }, us);
      await p.locator('[data-act=ltab][data-v=stats]').click();
      await has(us ? 'Penalty to you' : 'Penalty against you');
      await shot('pen' + us);
      await p.waitForTimeout(300);
      await c('.dop [data-act=call][data-v="1"]');
      await p.waitForTimeout(1500);
      await shot('penkick' + us);
      await p.waitForTimeout(1500);
      if (!(await p.locator('.mopt[open]').count())) await c('[data-act=mopt]');
      await c('[data-act=clips]');
      await c('[data-act=clips]');
      await c('[data-act=rewatch]');
      await p.waitForTimeout(600);
      await c('[data-act=skip]');
      ok(!(await G('A=>!!A.live.M.pend')), 'penalty settled');
      await p.waitForTimeout(1200);
    }
    {
      const gk = await G('A=>A.live.M.s[A.live.s].on.find(o=>["CM","AM"].includes(o.slot)).p.id');
      await c('[data-act=ltab][data-v=players]');
      await c(`[data-act=lp][data-v="${gk}"]`);
      await shot('player-box');
      await c('[data-act=lrole]');
      ok(await G('(A,id)=>!!A.live.M.s[A.live.s].roles[id]', gk), 'instruction given');
      await p.waitForTimeout(200);
      await c('[data-act=ltab][data-v=stats]');
      await has('Touchline decisions');
      await shot('influence');
      await c('[data-act=ltab][data-v=plan]');
      await c('[data-act=l-plan][data-v=press]');
      ok((await G('A=>A.live.M.s[A.live.s].tac.press')) === 2, 'plan changed live');
    }
    if (await G('A=>A.live.M.min<80')) {
      await free();
      await p.evaluate(() => {
        const A = window.__swap.A;
        const M = A.live.M;
        A.live.paused = true;
        M.step = function () {
          delete M.step;
          const n = M.ev.length;
          M.aimed({
            s: A.live.s,
            p: M.s[A.live.s].on[9].p.id,
            a: null,
            x: 0.4,
            at: { x: 50, y: 12, b: 'r', ax: null, ay: null, k: 'break' },
          });
          M.decide(['corner', 'freekick', 'breakaway', 'dcorner']);
          return M.ev.slice(n);
        };
      });
      await c('[data-act=highlight]');
      await p.waitForTimeout(250);
      ok(
        !(await p.locator('.dop').count()) && (await p.locator('[data-act=skip]').count()),
        'no decision during a clip',
      );
      await c('[data-act=skip]');
      await p.locator('.dop').waitFor();
      await p.waitForTimeout(350);
      ok(
        await p.evaluate(() => {
          const r = document.querySelector('.dec').getBoundingClientRect();
          const t = document.elementFromPoint(innerWidth / 2, r.top + 20);
          return (
            r.top >= 0 &&
            r.bottom <= innerHeight + 1 &&
            r.height > 250 &&
            !!t.closest('.dec') &&
            !document.elementFromPoint(innerWidth / 2, 8).closest('button') &&
            document.body.innerText.includes('Your decision')
          );
        }),
        'decision is on screen and in front of everything',
      );
      const k0 = await G('A=>A.live.M.calls.length');
      await shot('decision');
      await c('.dop [data-act=call]');
      await p.waitForTimeout(300);
      // a free kick at goal asks for the spot as well
      if (await p.locator('.aimg').count()) await c('[data-act=call][data-k=own]');
      ok((await G('A=>A.live.M.calls.length')) === k0 + 1, 'decision accepted');
      guard = 0;
      await free();
      await p.waitForTimeout(200);
    }
    // stand still while looking round, so no new decision covers the tabs
    while (await G('A=>{A.live.paused=true;return !!A.live.M.pend}')) {
      guard = 0;
      await free();
    }
    for (const k of ['shots', 'stats', 'players', 'league', 'plan']) {
      await c(`[data-act=ltab][data-v=${k}]`);
      await shot('tab-' + k);
    }
    await c('[data-act=ltab][data-v=shots]');
    await p.locator('[data-shots] .btn', { hasText: 'Next shot' }).click();
    await p.waitForTimeout(1200);
    await shot('shot-detail');
    guard = 0;
    await free();
    if (await G('A=>A.live.M.min<46')) {
      await c('[data-act=toHt]');
      await has('Half-time team talk');
      await shot('ht');
      await c('[data-act=talk][data-v=calm]');
    }
    await p.waitForTimeout(150);
    await p.reload();
    await c('[data-act=resume]');
    await c('[data-act=toFt]');
    await c('[data-act=askYes]');
    await has('What worked');
    await has('Your influence');
    await has('Your decisions');
    await shot('review', true);
    await p.locator('[data-shots] .btn', { hasText: 'Next shot' }).click();
    await c('[data-act=clip]');
    await p.waitForTimeout(3500);
    await shot('clip');
    await c('[data-act=clipSlow]');
    await p.waitForTimeout(300);
    await c('[data-act=clipX]');
    await c('[data-act=nextRound]');
    await has('round-up');
    await shot('hub1', true);
    await c('[data-act=roundup]');
    await shot('totw');
    await p.keyboard.press('Escape');
    if (await p.locator('[data-act=gow]').count()) {
      await c('[data-act=gow]');
      await p.waitForTimeout(1200);
      await shot('gow');
      await p.keyboard.press('Escape');
    }
    // inbox
    for (let i = 0; i < 12 && !(await p.locator('[data-act=ans]').count()); i++) {
      await c('[data-act=simOpen]');
      await c('[data-act=sim][data-v=day]');
      await p.waitForFunction(() => !window.__swap.A.sim.running);
      await c('.simv [data-act=tab]');
      await p.waitForTimeout(150);
      if (await p.locator('dialog').count()) await p.keyboard.press('Escape');
    }
    await shot('inbox');
    const u = await p.locator('[data-act=ans]').count();
    await c('[data-act=ans]');
    ok((await p.locator('[data-act=ans]').count()) < u, 'inbox answered');
    await nav('stats');
    await c('[data-act=sub][data-v=map]');
    await c('[data-act=shG]');
    await shot('seasonmap');
    await nav('career');
    await shot('career', true);
    await nav('team');
    await c('.tok[data-v=x9]');
    await c('[data-act=role]');
    ok(await G('A=>Object.keys(A.G.clubs.YOU.roles).length>0'), 'team instruction');
    await shot('team', true);
    await c('[data-act=sub][data-v=x],.tok[data-v=x9]');
    await nav('stats');
    await c('[data-act=sub][data-v=you]');
    await c('td [data-act=player]');
    await c('[data-act=word][data-v=praise]');
    ok((await G('A=>A.G.mg.chat.n')) === 1, 'chat used');
    await p.evaluate(() => {
      const g = window.__swap.A.G.mg;
      g.xp = Math.max(g.xp, 70);
    });
    await nav('hub');
    if (await p.locator('[data-act=perks]').count()) {
      await c('[data-act=perks]');
      await shot('skills');
      await c('[data-act=perk]');
      ok((await G('A=>A.G.mg.perks.length')) === 1, 'skill learned');
    } else ok(false, 'a skill should be available by now');
    for (const job of [0, 1]) {
      for (let i = 0; i < 4 && !(await G('A=>A.G.over')); i++) {
        await nav('hub');
        await c('[data-act=simOpen]');
        if (await p.locator('[data-ch=simStop]').isChecked()) await c('[data-ch=simStop]');
        await c('[data-act=sim][data-v=end]');
        await p.waitForFunction(() => !window.__swap.A.sim.running, null, { timeout: 60000 });
        await c('.simv [data-act=tab]');
        await p.waitForTimeout(250);
        if (await p.locator('dialog').count()) await p.keyboard.press('Escape');
      }
      await has('Job offers');
      await shot('end' + job, !job);
      const stay = p.locator('main [data-act=season]:not([data-v])');
      if (!job && (await stay.count())) await stay.click();
      else {
        await p.locator('[data-act=season][data-v]').first().click();
        await c('[data-act=askYes]');
      }
      await has('Prepare for the match');
      await shot('season' + (job + 2), true);
      await nav('market');
      await shot('summer');
      await nav('table');
      await nav('what');
      await nav('career');
      if (job) await shot('career2', true);
      await nav('hub');
    }
    await c('[data-act=menu]:visible');
    await c('dialog [data-act=badges]');
    await has('Add several at once');
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    await p.setInputFiles('[data-ch=bdMany]', [
      { name: 'Man City.png', mimeType: 'image/png', buffer: png },
      { name: 'arsenal-fc.png', mimeType: 'image/png', buffer: png },
      { name: 'nonsense.png', mimeType: 'image/png', buffer: png },
    ]);
    await has('2 badges added');
    ok((await p.locator('main img.bdg').count()) === 2, 'own badges shown');
    await shot('badges', true);
    await p.reload();
    await has('Prepare for the match');
    await nav('table');
    ok((await p.locator('main img.bdg').count()) >= 1, 'own badges kept');
    await nav('hub');
    ok(!(await G('A=>JSON.stringify(A.G)')).includes('data:image'), 'badges stay out of the save');
    const s0 = await G('A=>JSON.stringify(A.G)');
    await p.waitForTimeout(600);
    await p.reload();
    await has('Prepare for the match');
    ok(s0 === (await G('A=>JSON.stringify(A.G)')), 'career reloads identically');
  } catch (e) {
    err.push('FAIL ' + e.message.split('\n').slice(0, 4).join(' | '));
    await p.screenshot({ path: `${out}/${size}-v2-FAIL.png` });
  }
  console.log(
    `${size} v2: ${n} screens, ${err.length ? 'PROBLEMS\n  ' + [...new Set(err)].join('\n  ') : 'no errors'}`,
  );
  await b.close();
  process.exit(err.length ? 1 : 0);
})();
