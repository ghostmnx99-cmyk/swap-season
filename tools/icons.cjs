const { chromium } = require('playwright');
const path = require('path');
const art = (pad, r) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%"><rect width="512" height="512" rx="${r}" fill="#0e131c"/><g transform="translate(256 256) scale(${pad}) translate(-256 -256)"><clipPath id="c"><path d="M256 62 432 112v150c0 112-82 162-176 190C162 424 80 374 80 262V112Z"/></clipPath><g clip-path="url(#c)"><path fill="#ffb81c" d="M0 0h512v512H0z"/><path fill="#0e131c" d="M0 330 512 98v84L0 414Z"/></g><path fill="none" stroke="#fff" stroke-width="18" stroke-linejoin="round" d="M256 62 432 112v150c0 112-82 162-176 190C162 424 80 374 80 262V112Z"/></g></svg>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [n, s, pad, r] of [
    ['icon-192', 192, 1, 96],
    ['icon-512', 512, 1, 96],
    ['maskable-512', 512, 0.74, 0],
    ['apple-touch-icon', 180, 0.9, 0],
  ]) {
    await p.setViewportSize({ width: s, height: s });
    await p.setContent(`<body style="margin:0;background:transparent">${art(pad, r)}</body>`);
    await p.screenshot({ path: path.join(__dirname, '../static/icons/' + n + '.png'), omitBackground: true });
  }
  await b.close();
})();
