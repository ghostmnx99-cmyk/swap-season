// A save from the first version, stopped in the middle of a live match, must open and carry on. usage: node tests/oldsave.cjs <url>
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const err = [];
  p.on('pageerror', (e) => err.push(e.message));
  p.setDefaultTimeout(8000);
  await p.goto(process.argv[2]);
  await p.setInputFiles('input[type=file]', path.join(__dirname, 'fixtures/save-v1.json'));
  await p.getByText('Your job').waitFor();
  const a = await p.evaluate(async () => {
    const { A } = window.__swap;
    const G = A.G;
    const f = G.fx.find((x) => x.r === G.round && (x.h === 'YOU' || x.a === 'YOU'));
    G.live = { i: f.i, acts: [[12, 'tac', 'ment', 1]], min: 52, auto: true };
    await A.saveNow();
    return [G.v, G.round];
  });
  await p.reload();
  await p.locator('[data-act=resume]').click();
  const m = await p.evaluate(() => {
    const L = window.__swap.A.live;
    return [L.M.min, L.M.s[L.s].tac.ment, L.M.pend, !!L.M.mg];
  });
  await p.locator('[data-act=toFt]').click();
  await p.locator('[data-act=askYes]').click();
  await p.locator('[data-act=nextRound]').click();
  await p.getByText('round-up').first().waitFor();
  const r = await p.evaluate(() => window.__swap.A.G.round);
  const ok = a[0] === 5 && m[0] === 52 && m[1] === 1 && !m[2] && !m[3] && r === a[1] + 1 && !err.length;
  console.log(ok ? 'ok  version 1 save opens mid-match and carries on' : 'BAD ' + JSON.stringify([a, m, r, err]));
  await b.close();
  process.exit(ok ? 0 : 1);
})().catch((e) => {
  console.log('FAIL', e.message);
  process.exit(1);
});
