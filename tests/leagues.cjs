// The Championship, League One, transfers from abroad and the play-offs, used the way a player would.
// usage: node tests/leagues.cjs <url> <width> <height> [shots dir] [light|dark]
const { chromium } = require('playwright');
const run = require('util').promisify(require('child_process').execFile);
const fs = require('fs');
const os = require('os');
const path = require('path');
const [, , url, w = 390, h = 844, dir, theme = 'light'] = process.argv;
if (dir) fs.mkdirSync(dir, { recursive: true });
/** A save that is about to play its first play-off match. */
const playoffSave = async (div) => {
  const js = `
    import { makeGame } from './helpers.mjs';
    import { playRound, YOU } from '../src/js/season.js';
    import { exportText } from '../src/js/store.js';
    import { lastMd } from '../src/js/world.js';
    for (let seed = 1; seed < 40; seed++) {
      const G = makeGame({ div: '${div}', seed, strong: 0.1 });
      while (!G.over && G.round <= lastMd(G)) playRound(G);
      if (G.over) continue;
      process.stdout.write(exportText(G));
      break;
    }`;
  const f = path.join(__dirname, `.po-${process.pid}-${div}.mjs`);
  fs.writeFileSync(f, js);
  try {
    const out = path.join(os.tmpdir(), `po-${process.pid}-${div}.json`);
    fs.writeFileSync(out, (await run('node', [f], { maxBuffer: 1e8 })).stdout);
    return out;
  } finally {
    fs.unlinkSync(f);
  }
};
const bad = [];
/** One part of the check, in a browser of its own so that parts can run side by side. */
async function part(b, steps) {
  const phone = +w < 1000;
  const c = await b.newContext({
    viewport: { width: +w, height: +h },
    hasTouch: phone,
    isMobile: phone,
    colorScheme: theme,
  });
  const p = await c.newPage();
  p.setDefaultTimeout(20000);
  p.on('pageerror', (e) => bad.push(e.stack.split('\n').slice(0, 4).join(' ')));
  const ok = (v, t) => v || bad.push(t);
  const shot = async (n) => {
    await p.waitForTimeout(250);
    const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (o > 1) bad.push(`${n} is ${o}px too wide`);
    if (/undefined|NaN|\[object/.test(await p.locator('body').innerText())) bad.push(`${n} shows a broken value`);
    if (dir) await p.screenshot({ path: `${dir}/${n}.png`, fullPage: true });
  };
  const go = (s) => p.locator(s).first().click();
  const text = (s) => p.locator(s).first().innerText();
  const nav = async (k) => {
    const t = p.locator(`[data-act=tab][data-v=${k}]:visible`);
    if (await t.count()) return t.first().click();
    await go('[data-act=menu]:visible');
    await go(`dialog [data-act=tab][data-v=${k}]`);
  };
  const G = (f, a) => p.evaluate(`(${f})(window.__swap.A.G, ${JSON.stringify(a ?? null)})`);
  try {
    await p.goto(url);
    await steps({ p, ok, shot, go, text, nav, G });
  } catch (e) {
    bad.push(e.message.split('\n').slice(0, 3).join(' '));
    if (dir) await p.screenshot({ path: `${dir}/zz-error-${steps.name}.png` });
  }
  await c.close();
}
async function pages({ shot, go }) {
  await shot('home');
  await go('[data-act=data]');
  await shot('data');
  await go('[data-act=home]');
  await go('[data-act=badges]');
  await shot('badges');
  await go('[data-act=home]');
}
async function championship({ p, ok, shot, go, text, nav, G }) {
  // take over a Championship club from today
  await go('[data-act=new][data-v=take]');
  ok((await p.locator('.club').count()) === 20, '20 clubs to begin with');
  await go('[data-act=sdiv][data-v=ch]');
  ok((await p.locator('.club').count()) === 24, '24 Championship clubs');
  await shot('ch-clubs');
  await p.locator('.club', { hasText: 'Wrexham' }).click();
  await go('[data-act=next]');
  ok(/all 46 matches/.test(await text('.stack')), '46 matches');
  await go('[data-act=start][data-v=today]');
  await shot('ch-start');
  await go('[data-act=next]');
  await p.waitForSelector('.ways');
  await shot('ch-hub');
  ok(await G((g) => g.div === 'ch' && g.order.length === 24 && g.bank > 0), 'a Championship game');
  await nav('team');
  await shot('ch-team');
  await nav('table');
  ok((await p.locator('main tbody tr').count()) === 24, 'own table has 24 rows');
  await shot('ch-table');
  await go('[data-act=sub][data-k=tdiv][data-v=l1]');
  ok(/Stockport|Huddersfield/.test(await text('main table')), 'League One table');
  await shot('l1-table');
  await p.locator('main .clb button').first().click();
  await shot('l1-club');
  await p.locator('dialog .pn').first().click();
  await shot('l1-player');
  await go('dialog [data-act=close]');
  await go('[data-act=sub][data-k=tdiv][data-v=pl]');
  ok((await p.locator('main tbody tr').count()) === 20, 'Premier League table');
  await nav('fixtures');
  await shot('ch-fixtures');
  await go('[data-act=fxm][data-v=cups]');
  await shot('ch-cups');

  // buy from Spain, sell to anyone
  await G((g) => {
    g.jan.state = 'open';
    g.bank = 500;
  });
  await nav('market');
  await p.locator('[data-ch=ml]').selectOption('es');
  ok((await p.locator('[data-ch=mc] option').count()) === 21, '20 Spanish clubs to filter by');
  await shot('market-spain');
  const own = await G((g) => g.plist.filter((x) => x.c === 'YOU').length);
  const max = await G((g) => g.maxSq || 25);
  if (own >= max) await G((g) => (g.maxSq = 60));
  await p.locator('[data-in=mq]').fill('');
  await p.locator('[data-ch=ms]').selectOption('can');
  const id = await p.locator('#mlist [data-act=buy]:enabled').first().getAttribute('data-v');
  await go('#mlist [data-act=buy]:enabled');
  await go('[data-act=askYes]');
  await p.waitForTimeout(200);
  ok(await G((g, x) => g.players[x].c === 'YOU' && !g.players[x].far && g.bank < 500, +id), 'signed from Spain');
  await go('[data-act=sub][data-k=mk][data-v=sell]');
  await shot('market-sell');
  const sid = await p.locator('main [data-act=sell]:enabled').first().getAttribute('data-v');
  await go('main [data-act=sell]:enabled');
  await go('[data-act=askYes]');
  await p.waitForTimeout(200);
  ok(await G((g, x) => g.players[x].c !== 'YOU', +sid), 'sold a player');
  await go('[data-act=sub][data-k=mk][data-v=log]');
  await shot('market-log');
  await G((g) => (g.jan.state = 'before'));
  // it is all still there after closing the game
  await p.evaluate(() => window.__swap.A.saveNow());
  await p.reload();
  await p.waitForSelector('.ways, [data-act=load]');
  if (!(await p.locator('.ways').count())) await go('[data-act=load]');
  ok(await G((g, x) => g.players[x].c === 'YOU' && g.far.list.length > 2000, +id), 'the signing survives a reload');
  await nav('what');
  await go('[data-act=wi]');
  await p.waitForSelector('.heat, .tabs [data-k=wv]', { timeout: 60000 });
  await shot('ch-what');
  // the rest of the season through the assistant
  await nav('hub');
  await go('[data-act=simOpen]');
  if (await p.locator('[data-ch=simStop]').isChecked()) await p.locator('[data-ch=simStop]').click();
  await go('[data-act=sim][data-v=end]');
  await p.waitForFunction(() => window.__swap.A.G.over, null, { timeout: 90000 });
  await p.waitForTimeout(400);
  await shot('ch-sim');
  await go('main [data-act=tab][data-v=end]');
  await shot('ch-end');
  ok(/Championship champions/i.test(await text('main')), 'Championship champions');
  await go('main [data-act=season]');
  if (await p.locator('[data-act=askYes]').count()) await go('[data-act=askYes]');
  await p.waitForFunction(() => window.__swap.A.G.car.season === 2);
  await shot('ch-season2');
  await nav('career');
  await shot('ch-career');
}
async function ownClub({ p, ok, shot, go, G }) {
  // a club of your own in League One, with a signing from the Championship
  await go('[data-act=new][data-v=swap]');
  await go('[data-act=sdiv][data-v=l1]');
  await p.locator('.club', { hasText: 'Bromley' }).click();
  await go('[data-act=next]');
  await p.locator('[data-k=name]').fill('Northgate Athletic');
  await p.locator('[data-k=short]').fill('NGA');
  await p.locator('[data-k=std]').fill('The Foundry');
  await go('[data-act=next]');
  await go('[data-act=next]');
  await p.locator('[data-ch=ff][data-k=lg]').selectOption('ch');
  await p.locator('[data-ch=ff][data-k=sort]').selectOption('cheap');
  await shot('l1-squad');
  const far = await p.locator('#plist [data-act=add]:enabled').first().getAttribute('data-v');
  await go('#plist [data-act=add]:enabled');
  await go('[data-act=fill]');
  await go('[data-act=next]');
  await shot('l1-pick');
  await go('[data-act=next]');
  await p.waitForSelector('.ways');
  await shot('l1-hub');
  ok(await G((g, x) => g.div === 'l1' && g.players[x].c === 'YOU', +far), 'League One club with a Championship man');
}
const playOffs = (div) =>
  async function playOffs({ p, ok, shot, go, text, nav, G }) {
    // the play-offs, live
    const f = saves[div];
    await p.locator('input[data-ch=imp]').first().setInputFiles(f);
    await p.waitForSelector('.ways');
    fs.unlinkSync(f); // only now: the browser reads the file in its own time
    ok(/Play-offs/.test(await text('.slab')), 'play-offs on the season page');
    await shot(`${div}-po-hub`);
    let n = 0;
    while (!(await G((g) => g.over)) && n++ < 5) {
      await go('[data-act=prep]');
      await shot(`${div}-po-pre${n}`);
      await go('[data-act=kick]:not([data-v])');
      for (let i = 0; i < 400; i++) {
        const end = await p.evaluate(() => {
          const click = (q) => {
            const e = document.querySelector(q);
            if (e) e.click();
            return !!e;
          };
          if (window.__swap.A.live.stage === 'end') return true;
          void (
            click('dialog [data-act=askYes]') ||
            click('[data-act=skip]') ||
            click('[data-act=so][data-v=five]:enabled') ||
            click('[data-act=so][data-v=C]:enabled') ||
            click('.dop [data-act=call]:enabled') ||
            click('[data-act=spot]') ||
            click('[data-act=toFt]:enabled') ||
            click('[data-act=toHt]:enabled') ||
            (window.__swap.A.live.paused && click('[data-act=play]'))
          );
          return false;
        });
        if (end) break;
        await p.waitForTimeout(120);
      }
      ok(await p.evaluate(() => window.__swap.A.live?.stage === 'end'), 'the play-off match never ended');
      await shot(`${div}-po-ft${n}`);
      await go('[data-act=nextRound]');
      await p.waitForTimeout(200);
      if (!(await G((g) => g.over))) {
        await nav('fixtures');
        await go('[data-act=fxm][data-v=cups]');
        await shot(`${div}-po-cups${n}`);
        await nav('hub');
      }
    }
    ok(await G((g) => g.over && !!g.cups.po.win), 'the play-offs finish');
    await shot(`${div}-po-end`);
  };
/** Made before the browser starts, so that nothing waits for them. */
const saves = {};
(async () => {
  [saves.ch, saves.l1] = await Promise.all(['ch', 'l1'].map(playoffSave));
  const b = await chromium.launch();
  await Promise.all([pages, championship, ownClub, playOffs('ch'), playOffs('l1')].map((f) => part(b, f)));
  await b.close();
  console.log(bad.length ? 'FAILED\n' + bad.join('\n') : `Leagues at ${w}x${h}: all good`);
  process.exit(bad.length ? 1 : 0);
})();
