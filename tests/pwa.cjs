// Install, go offline, then publish a changed version and check the save survives the update.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
(async () => {
  let patch = false;
  let down = false;
  const T = { html: 'text/html', js: 'text/javascript', png: 'image/png', webmanifest: 'application/manifest+json' };
  const srv = http
    .createServer((q, r) => {
      if (down) return q.socket.destroy();
      let f = decodeURIComponent(q.url.split('?')[0]).replace(/^\/game/, '');
      if (f === '/' || !f) f = '/index.html';
      const p = path.join(__dirname, '../docs', f);
      if (!fs.existsSync(p)) {
        r.writeHead(404);
        return r.end();
      }
      let b = fs.readFileSync(p);
      if (patch && /sw\.js|index\.html/.test(f)) {
        b = b.toString().replace(/(20\d\d\.\d\d\.\d\d-)[0-9a-f]{6}/g, '$1ffffff');
      }
      r.writeHead(200, { 'content-type': T[f.split('.').pop()], 'cache-control': 'max-age=600' });
      r.end(b);
    })
    .listen(0);
  const url = `http://localhost:${srv.address().port}/game/`;
  const b = await chromium.launch();
  const cx = await b.newContext();
  const p = await cx.newPage();
  const bad = [];
  p.on('pageerror', (e) => bad.push(e.message));
  const ok = (x, m) => {
    console.log((x ? 'ok  ' : 'BAD ') + m);
    if (!x) bad.push(m);
  };
  await p.goto(url);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForFunction(async () => (await caches.keys()).length === 1);
  const cd = await cx.newCDPSession(p);
  const m = await cd.send('Page.getAppManifest');
  ok(!m.errors.length && m.data.includes('Swap Season'), 'manifest valid');
  const ie = await cd.send('Page.getInstallabilityErrors');
  ok(!ie.installabilityErrors.filter((e) => e.errorId !== 'in-incognito').length, 'browser says it can be installed');
  await p.setInputFiles('input[type=file]', path.join(__dirname, 'fixtures/save-v1.json'));
  await p.getByText('Prepare for the match').waitFor();
  const id = await p.evaluate(() => window.__swap.A.G.id);
  down = true;
  await cx.setOffline(true);
  await p.reload();
  await p.getByText('Prepare for the match').waitFor();
  ok(true, 'opens offline with the save');
  await p.click('[data-act=simOpen]');
  await p.click('[data-act=sim][data-v=day]');
  await p.waitForFunction(() => !window.__swap.A.sim.running);
  await p.click('.simv [data-act=tab]');
  await p.waitForTimeout(500);
  const r1 = await p.evaluate(() => window.__swap.A.G.round);
  ok(r1 === 24, 'plays offline');
  await cx.setOffline(false);
  down = false;
  patch = true;
  await p.reload();
  await p.getByText('A new version is ready').waitFor({ timeout: 10000 });
  ok(true, 'update offered, not forced');
  await Promise.all([p.waitForNavigation(), p.click('[data-act=update]')]);
  await p.getByText('Prepare for the match').waitFor();
  const g = await p.evaluate(() => [window.__swap.A.G.id, window.__swap.A.G.round]);
  ok(g[0] === id && g[1] === r1, 'save intact after update');
  ok((await p.content()).includes('-ffffff'), 'new version running');
  ok((await p.evaluate(() => caches.keys())).length === 1, 'old files cleared');
  await b.close();
  srv.close();
  if (bad.length) {
    console.log(bad);
    process.exit(1);
  }
})();
