// Simple generated badges. The game contains no official crests. Players can add their own pictures, which stay on their device.
import { hash } from './rng.js';
export const SHAPES = {
  shield: 'M50 4 92 14v38c0 24-18 37-42 45C26 89 8 76 8 52V14Z',
  round: 'M50 4a46 46 0 1 1 0 92 46 46 0 0 1 0-92Z',
  hex: 'M50 3 91 26v48L50 97 9 74V26Z',
  diamond: 'M50 2 95 50 50 98 5 50Z',
  banner: 'M12 5h76v90L50 78 12 95Z',
};
export const PATTERNS = {
  plain: '',
  halves: '<path d="M50 0h50v100H50z"/>',
  stripes: '<path d="M20 0h12v100H20zM44 0h12v100H44zM68 0h12v100H68z"/>',
  hoops: '<path d="M0 20h100v12H0zM0 44h100v12H0zM0 68h100v12H0z"/>',
  sash: '<path d="M0 8 0 36 100 96V66Z"/>',
  quarters: '<path d="M50 0h50v50H50zM0 50h50v50H0z"/>',
  chevron: '<path d="M0 68 50 32l50 36v24L50 56 0 92Z"/>',
  band: '<path d="M0 36h100v28H0z"/>',
};
export const EMBLEMS = {
  none: '',
  star: '<path d="m50 24 7.6 16.5 18 2-13.4 12.200 3.600 17.800L50 63.500 34.200 72.500l3.600-17.800L24.400 42.500l18-2Z"/>',
  ball: '<path fill-rule="evenodd" d="M50 26a24 24 0 1 1 0 48 24 24 0 0 1 0-48Zm0 13-10.500 7.600 4 12.400h13l4-12.400Zm-18 3-2.500 10 5.500 3.500 1.500-7Zm36 0-4.500 6.500 1.500 7 5.500-3.500ZM42 66l2 4.500h12l2-4.500Zm3-36.500 5 4 5-4Z"/>',
  crown: '<path d="m26 36 12 11 12-19 12 19 12-11-5 32H31Z"/>',
  tower: '<path d="M31 28h8v7h7v-7h8v7h7v-7h8v16h-5v28H56V60a6 6 0 0 0-12 0v12H36V44h-5Z"/>',
  bolt: '<path d="M56 22 32 54h15l-4 24 25-33H53Z"/>',
  tree: '<path d="M50 22 34 42h7L29 57h16v16h10V57h16L59 42h7Z"/>',
  anchor:
    '<path d="M50 23a7 7 0 0 1 3.500 13v5H63v7h-9.500v17c6-1 10-5 11-10l-5 2 6-13 9 11-4-.5C69 66 60 73 50 75c-10-2-19-9-20.500-20.500l-4 .5 9-11 6 13-5-2c1 5 5 9 11 10V48H37v-7h9.500v-5A7 7 0 0 1 50 23Z"/>',
  flame: '<path d="M52 21c3 12 18 18 18 35 0 12-9 20-20 20s-20-8-20-19c0-8 5-13 9-18 1 5 3 7 6 8 0-10 1-18 7-26Z"/>',
  waves:
    '<path d="M22 40c9-9 19 9 28 0s19 9 28 0v9c-9 9-19-9-28 0s-19-9-28 0Zm0 17c9-9 19 9 28 0s19 9 28 0v9c-9 9-19-9-28 0s-19-9-28 0Z"/>',
};
export const hexOk = (c) => /^#[0-9a-f]{6}$/i.test(c || '');
const safe = (c, d) => (hexOk(c) ? c : d);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
let uid = 0;
export function badge(b, cls = 'bdg', label = '') {
  const s = has(SHAPES, b.shape) ? SHAPES[b.shape] : SHAPES.shield;
  const id = 'b' + ++uid;
  const c1 = safe(b.c1, '#334');
  const c2 = safe(b.c2, '#fff');
  const c3 = safe(b.c3, c2);
  const t = String(b.text || '')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .slice(0, 3);
  return `<svg class="${cls}" viewBox="0 0 100 100" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><clipPath id="${id}"><path d="${s}"/></clipPath><g clip-path="url(#${id})"><path fill="${c1}" d="M0 0h100v100H0z"/><g fill="${c2}">${has(PATTERNS, b.pattern) ? PATTERNS[b.pattern] : ''}</g></g><path d="${s}" fill="none" stroke="${safe(b.rim, c2)}" stroke-width="5"/><path d="${s}" fill="none" stroke="rgba(120,130,145,.7)" stroke-width="1.500"/><g fill="${c3}" stroke="${c1}" stroke-width="${b.emblem && b.emblem !== 'none' ? 1.5 : 0}">${has(EMBLEMS, b.emblem) ? EMBLEMS[b.emblem] : ''}</g>${t ? `<text x="50" y="${b.emblem && b.emblem !== 'none' ? 90 : 62}" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="${b.emblem && b.emblem !== 'none' ? 14 : 36}" fill="${c3}" stroke="${c1}" stroke-width="3" paint-order="stroke">${t}</text>` : ''}</svg>`;
}
let own = {};
const PNG = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
/** Pictures the player has added on this device: { clubId: data URL }. */
export const setOwn = (o) => {
  own = Object.fromEntries(Object.entries(o || {}).filter(([, u]) => PNG.test(u)));
  return own;
};
export function clubBadge(c, cls) {
  const u = !c.badge && Object.prototype.hasOwnProperty.call(own, c.orig || c.id) && own[c.orig || c.id];
  if (u) return `<img class="${cls || 'bdg'}" src="${u}" alt="">`;
  if (c.badge) return badge({ ...c.badge, c1: c.c1, c2: c.c2 }, cls);
  const h = hash('badge', c.orig || c.id);
  return badge(
    {
      shape: ['shield', 'round', 'hex', 'shield', 'round'][h % 5],
      pattern: ['halves', 'stripes', 'hoops', 'sash', 'quarters', 'chevron', 'band'][(h >> 4) % 7],
      c1: c.c1,
      c2: c.c2,
    },
    cls,
  );
}
const lum = (h) => {
  const v = [1, 3, 5]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
export const contrast = (a, b) => {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
export const ink = (bg) => (contrast(bg, '#ffffff') >= contrast(bg, '#0c1118') ? '#ffffff' : '#0c1118');
