// Builds docs/ (the website) and dist/index.html (the double-click version). Run: npm run build
import { build } from 'esbuild';
import fs from 'fs';
import { createHash } from 'crypto';
const js = async (f, define) =>
  (
    await build({
      entryPoints: [f],
      bundle: true,
      minify: true,
      write: false,
      format: 'iife',
      target: ['safari15', 'chrome100', 'firefox100'],
      charset: 'utf8',
      define,
    })
  ).outputFiles[0].text
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<!--/g, '<\\!--');
const day = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
const font = (fam, w, sub, range) => {
  const p = `node_modules/@fontsource/${fam}/files/${fam}-${sub}-${w}-normal.woff2`;
  return `@font-face{font-family:"${fam === 'libre-franklin' ? 'Libre Franklin' : 'Archivo Narrow'}";font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(p).toString('base64')}) format("woff2");unicode-range:${range}}`;
};
const LAT =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215';
const EXT = 'U+0100-02BA,U+02BD-02C5,U+1E00-1E9F,U+1EF2-1EFF';
const fonts = [
  ['libre-franklin', 400],
  ['libre-franklin', 600],
  ['libre-franklin', 800],
  ['archivo-narrow', 700],
]
  .flatMap(([f, w]) => [font(f, w, 'latin', LAT), font(f, w, 'latin-ext', EXT)])
  .join('');
const css = (await build({ entryPoints: ['src/css/app.css'], minify: true, write: false, target: ['safari15'] }))
  .outputFiles[0].text;
const worker = await js('src/js/worker.js');
const raw = await js('src/js/app.js', { APP_VERSION: '"@@V@@"' });
const ver = `${day}-${createHash('sha1')
  .update(raw + css + worker + fs.readFileSync('static/sw.js') + fs.readFileSync('static/manifest.webmanifest'))
  .digest('hex')
  .slice(0, 6)}`;
const app = raw.replaceAll('@@V@@', ver);
const html = `<!DOCTYPE html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Swap Season 26/27</title>
<meta name="description" content="Manage a club in the Premier League, the Championship or League One from the touchline, one match at a time."><meta name="theme-color" content="#14603d"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Swap Season"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="format-detection" content="telephone=no">
<script>if(/^http/.test(location.protocol))document.write('<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><link rel="icon" type="image/png" href="icons/icon-192.png">')</script>
<style>${fonts}${css}</style></head><body><div id="app"></div><noscript>This game needs JavaScript.</noscript><script type="text/plain" id="worker-src">${worker}</script><script>${app}</script></body></html>`;
fs.mkdirSync('docs/icons', { recursive: true });
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('docs/index.html', html);
fs.writeFileSync('dist/index.html', html);
fs.writeFileSync('docs/.nojekyll', '');
fs.writeFileSync('docs/sw.js', fs.readFileSync('static/sw.js', 'utf8').replace('__VERSION__', ver));
fs.copyFileSync('static/manifest.webmanifest', 'docs/manifest.webmanifest');
for (const f of fs.readdirSync('static/icons')) fs.copyFileSync('static/icons/' + f, 'docs/icons/' + f);
console.log(`Built version ${ver}, ${(html.length / 1024).toFixed(0)} KB`);
