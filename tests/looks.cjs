// A sheet of portraits and match heads to look at. usage: node tests/looks.cjs <out.png> [club id | codes]
const { chromium } = require('playwright');
const { build } = require('esbuild');
(async () => {
  const out = process.argv[2];
  const sel = process.argv[3] || 'codes';
  const js = (
    await build({
      stdin: {
        contents: `import * as K from './src/js/looks.js'; import D from './src/data/league.json'; Object.assign(window, { K, D });`,
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
      format: 'iife',
    })
  ).outputFiles[0].text;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1240, height: 900 }, deviceScaleFactor: 1.5 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.setContent(
    '<body style="margin:8px;font:12px sans-serif;background:#fff"><div id=o style="display:grid;grid-template-columns:repeat(12,1fr);gap:6px"></div>',
  );
  await p.addScriptTag({ content: js });
  await p.evaluate((sel) => {
    const C = window.D.clubs.find((c) => c.id === sel);
    const l = C
      ? window.D.players.filter((x) => x.c === sel).map((x) => [x.id, x.n])
      : [...'bzsmcatdlp'].flatMap((h, i) =>
          [
            ['1', 'y'],
            ['3', 'n'],
            ['5', 'k'],
          ].map(([s, c], j) => [s + h + c + (j % 3), s + h + c + j]),
        );
    for (const [id, n] of l) {
      const d = document.createElement('div');
      d.style.textAlign = 'center';
      if (!C) window.K.force?.(id);
      d.innerHTML = `<div style="width:64px;margin:auto">${window.K.face(id, C?.c1 || '#c8102e', C?.c2 || '#fff')}</div>`;
      const c = document.createElement('canvas');
      c.width = 90;
      c.height = 48;
      const g = c.getContext('2d');
      g.fillStyle = '#24704a';
      g.fillRect(0, 0, 90, 48);
      for (const [x, bk] of [
        [24, false],
        [64, true],
      ]) {
        g.save();
        g.translate(x, 24);
        window.K.head(g, 9, window.K.look(id), bk);
        g.restore();
      }
      d.append(c, document.createElement('br'), n + ' ' + (C ? window.K.code(id) : ''));
      document.querySelector('#o').append(d);
    }
  }, sel);
  await p.screenshot({ path: out, fullPage: true });
  await b.close();
})();
