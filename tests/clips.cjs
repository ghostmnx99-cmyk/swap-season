// Contact sheet of clips for looking at: the seconds around each shot. usage: node tests/clips.cjs <url> <out dir>
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  const er = [];
  p.on('pageerror', (e) => er.push(e.message));
  await p.goto(process.argv[2]);
  await p.click('[data-act=new][data-v=take]');
  await p.click('[data-act=rem][data-v=LIV]');
  await p.click('[data-act=next]');
  await p.click('[data-act=next]');
  for (let i = 0; i < 6; i++) {
    await p.locator('details:has([data-act=sim]) summary').click();
    await p.click('[data-act=sim][data-v=day]');
    await p.waitForTimeout(120);
    if (await p.locator('dialog').count()) await p.keyboard.press('Escape');
  }
  const pick = await p.evaluate(() => {
    const o = {};
    for (const f of window.__swap.A.G.fx) {
      (f.sh || []).forEach((l, k) => {
        const t = (l.k ? l.k + '-' : '') + l.o;
        if (['goal', 'save', 'block'].includes(l.o)) (o[t] ||= []).push(f.i + '|' + k);
      });
    }
    return Object.entries(o).flatMap(([t, v]) =>
      t === 'goal' ? v.slice(0, 3).map((x, i) => [t + i, x]) : [[t, v[0]]],
    );
  });
  for (const [t, v] of pick) {
    await p.evaluate((v) => {
      const x = document.createElement('button');
      x.dataset.act = 'clip';
      x.dataset.v = v;
      document.body.append(x);
      x.click();
      x.remove();
    }, v);
    await p.waitForSelector('.clipcv');
    await p.waitForTimeout(80);
    for (const [i, w] of [
      [0, -900],
      [1, -120],
      [2, 0.55],
      [3, 0.85],
      [4, 1],
      [5, 1.0001],
      [6, 700],
    ].entries()) {
      await p.evaluate(
        ([, w]) => {
          const s = window.__clip;
          const c = s.c;
          if (!c) return;
          c.hold = 1;
          c.t = Math.max(
            0,
            w[1] === 700 ? c.th + 700 : w[1] < 0 ? c.ts + w[1] : w[1] > 1 ? c.th + 120 : c.ts + (c.th - c.ts) * w[1],
          );
          s.cam = null;
          s.pr = new Map();
          s.draw(c);
        },
        [i, w],
      );
      await p
        .locator('.clipcv')
        .last()
        .screenshot({ path: `${process.argv[3]}/clip-${t}-${i}.png` });
    }
    await p.click('[data-act=clipX]');
  }
  console.log(pick.map((x) => x[0]).join(' '), 'errors', er);
  await b.close();
})();
