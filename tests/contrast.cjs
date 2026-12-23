// Is every piece of text easy to read? Checks the main screens in both themes for several clubs, against the
// WCAG AA numbers: 4.5 to 1 for normal text and 3 to 1 for large text. usage: node tests/contrast.cjs <url>
const { chromium } = require('playwright');
const url = process.argv[2];
const CLUBS = ['TOT', 'ARS', 'EVE', 'HUL', 'LEE', 'NEW', 'MCI', 'AVL'];
const scan = () => {
  const px = (c) => {
    const m = c.match(/[\d.]+/g).map(Number);
    return [m[0], m[1], m[2], m[3] ?? 1];
  };
  const lum = (c) => {
    const [r, g, b] = c.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3]));
  const bad = [];
  let n = 0;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const e = w.currentNode.parentElement;
    if (
      !w.currentNode.data.trim() ||
      !e.checkVisibility?.() ||
      e.closest('svg,canvas,[disabled],.sr,script,style,.toast,.ban')
    ) {
      continue;
    }
    const st = getComputedStyle(e);
    const l = [];
    let img = false;
    for (let p = e; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.backgroundImage !== 'none' && p.tagName !== 'SELECT') img = true;
      const c = px(s.backgroundColor);
      if (c[3]) l.push(c);
      if (c[3] === 1) break;
    }
    if (img) continue;
    let bg = l.pop() || [255, 255, 255, 1];
    while (l.length) bg = over(l.pop(), bg);
    const fg = over(px(st.color), bg);
    const [a, b] = [lum(fg), lum(bg.slice(0, 3))];
    const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const size = parseFloat(st.fontSize);
    n++;
    if (r < (size >= 24 || (size >= 18.6 && +st.fontWeight >= 700) ? 3 : 4.5)) {
      bad.push(`${r.toFixed(2)} "${w.currentNode.data.trim().slice(0, 24)}" .${e.className || e.tagName}`);
    }
  }
  return [n, [...new Set(bad)]];
};
(async () => {
  const b = await chromium.launch();
  let total = 0;
  const bad = new Set();
  const one = async (id, theme) => {
    const cx = await b.newContext({ viewport: { width: 1200, height: 900 }, colorScheme: theme });
    const p = await cx.newPage();
    p.setDefaultTimeout(9000);
    const look = async (k) => {
      await p.waitForTimeout(260);
      const [n, l] = await p.evaluate(scan);
      total += n;
      l.forEach((x) => bad.add(`${id} ${theme} ${k}: ${x}`));
    };
    const c = (s) => p.locator(s).first().click();
    await p.goto(url);
    await look('home');
    await c('[data-act=new][data-v=take]');
    await c(`[data-act=rem][data-v=${id}]`);
    await look('pick');
    await c('[data-act=next]');
    await c('[data-act=next]');
    await c('[data-act=prep]');
    await look('pre');
    await c('[data-act=kick]:not([data-v])');
    await look('live');
    for (let i = 0; i < 60; i++) {
      if (await p.locator('.dop').count()) break;
      await p.evaluate(() => document.querySelector('[data-act=skip],[data-act=highlight]')?.click());
      await p.waitForTimeout(80);
    }
    await look('decision');
    await p.waitForTimeout(300);
    await c('.dop [data-act=call]');
    await p.waitForTimeout(300);
    // a free kick at goal asks for the spot as well
    if (await p.locator('.aimg').count()) await c('[data-act=call][data-k=own]');
    for (let i = 0; i < 80 && !(await p.locator('[data-act=nextRound]').count()); i++) {
      await p.evaluate(() => {
        for (const k of [
          '[data-act=askYes]',
          '[data-act=skip]',
          '.dop [data-act=call]',
          '[data-act=toFt]',
          '[data-act=toHt]',
        ]) {
          const e = document.querySelector(k);
          if (e) return e.click();
        }
      });
      await p.waitForTimeout(120);
    }
    await look('review');
    await c('[data-act=nextRound]');
    for (const k of ['hub', 'team', 'table', 'fixtures', 'stats', 'market', 'career', 'what']) {
      await c(`.sidebar [data-act=tab][data-v=${k}]`);
      await look(k);
      const more = { team: ['set', 'room'], career: ['club', 'rivals'] }[k] || [];
      for (const v of more) {
        await c(`[data-act=sub][data-v=${v}]`);
        await look(v);
      }
      if (k === 'fixtures') {
        await c('[data-act=fxm][data-v=cups]');
        await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
        await look('cups');
      }
    }
    await cx.close();
  };
  try {
    const jobs = CLUBS.flatMap((k) => [
      [k, 'light'],
      [k, 'dark'],
    ]);
    await Promise.all(
      [0, 1, 2, 3].map(async () => {
        while (jobs.length) await one(...jobs.shift());
      }),
    );
  } catch (e) {
    bad.add('FAIL ' + e.message.split('\n').slice(0, 4).join(' '));
  }
  console.log(`${total} pieces of text checked, ${bad.size} hard to read`);
  [...bad].slice(0, 30).forEach((x) => console.log('  ' + x));
  await b.close();
  process.exit(bad.size ? 1 : 0);
})();
