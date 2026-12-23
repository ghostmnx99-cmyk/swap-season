// What each player looks like: skin, hairstyle, hair colour and beard, kept simple enough to read at a distance.
// The table is src/data/looks.json. One code of four letters per player, for example "1ly0":
//   skin 1 (lightest) to 6 (darkest) · hair b bald, z shaved, s short, m swept or longer on top, c curls, a afro,
//   t high top or twists, d braids or locs, l long, p tied back · colour k n r d y w g e · beard 0 none, 1 short, 2 full
import table from '../data/looks.json' with { type: 'json' };
import { rng, hash } from './rng.js';
export const SKIN = { 1: '#f3cdb0', 2: '#e3b18c', 3: '#c98f64', 4: '#a26a42', 5: '#7a4b2d', 6: '#53321f' };
const SHADE = { 1: '#dda988', 2: '#c78f69', 3: '#a87048', 4: '#80502f', 5: '#5d3720', 6: '#3b2215' };
export const HAIR = { k: '#17130f', n: '#38261a', r: '#6a4427', d: '#a57c46', y: '#dcb457', w: '#f1e3ae', g: '#b5562a', e: '#8f8d89' };
const map = new Map(); for (const [code, ids] of Object.entries(table.codes)) for (const id of ids) map.set(id, code);
/** Real players come from the table. Players the game invented get a look of their own, always the same one. */
export function look(id) {
  let c = map.get(+id) || (/^\d\D\D\d$/.test(id) ? id : null); if (!c) { if (id >= 900000) { const r = rng(hash('look', id)), s = 1 + r.int(6), q = s > 4 ? 'zzstdac' : s > 2 ? 'zsscm' : 'zssmmc'; c = s + q[r.int(q.length)] + (s > 2 ? 'k' : 'knnrrdyg'[r.int(8)]) + (r() < .3 ? 1 : 0); } else c = '3sk0'; map.set(+id, c); }
  return { s: c[0], h: c[1], c: c[2], b: +c[3], skin: SKIN[c[0]], shade: SHADE[c[0]], hair: HAIR[c[2]] };
}
export const known = (id) => map.has(+id) || table.none.includes(+id), code = (id) => map.get(+id) || '';
/** Draws a head on the match canvas. Centre 0,0, radius R. back: seen from behind. */
export function head(g, R, l, back) {
  const ell = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x * R, y * R, a * R, b * R, 0, 0, 7); g.fill(); }, cap = (r0, y, from, to, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, y * R, r0 * R, Math.PI * from, Math.PI * to); g.closePath(); g.fill(); }, H = l.hair;
  if (l.h === 'l') { g.fillStyle = H; g.beginPath(); g.moveTo(-1.12 * R, -.2 * R); g.quadraticCurveTo(-1.45 * R, 1.3 * R, -.95 * R, 1.85 * R); g.lineTo(.95 * R, 1.85 * R); g.quadraticCurveTo(1.45 * R, 1.3 * R, 1.12 * R, -.2 * R); g.closePath(); g.fill(); }
  if (l.h === 'd') { g.strokeStyle = H; g.lineWidth = R * .3; g.lineCap = 'round'; for (const x of [-1, -.62, .62, 1]) { g.beginPath(); g.moveTo(x * .9 * R, -.2 * R); g.lineTo(x * 1.12 * R, 1.35 * R); g.stroke(); } }
  if (l.h === 'a') ell(0, -.42, 1.5, 1.32, H);
  ell(0, 0, .92, 1.06, l.skin); ell(-.93, .1, .17, .24, l.skin); ell(.93, .1, .17, .24, l.skin);
  if (!back && l.b) { g.fillStyle = H; g.globalAlpha *= l.b > 1 ? .95 : .5; g.beginPath(); g.arc(0, .04 * R, 1.02 * R, Math.PI * .1, Math.PI * .9); g.quadraticCurveTo(0, .62 * R, .93 * R, .36 * R); g.fill(); g.globalAlpha /= l.b > 1 ? .95 : .5; }
  if (l.h === 'b') return;
  if (back) { const f = { z: [.98, .16], s: [1.06, .3], m: [1.14, .45], c: [1.2, .42], a: [1.25, .3], t: [1.03, .2], d: [1.12, .5], l: [1.14, .8], p: [1.08, .35] }[l.h]; g.globalAlpha *= l.h === 'z' ? .72 : 1; ell(0, -.16, f[0], .9 + f[1] * .4, H); g.globalAlpha /= l.h === 'z' ? .72 : 1; }
  else if (l.h === 'z') { g.globalAlpha *= .72; cap(.98, -.2, 1.06, 1.94, H); g.globalAlpha /= .72; } else cap({ s: 1.05, m: 1.14, c: 1.2, a: 1.15, t: 1.04, d: 1.1, l: 1.13, p: 1.06 }[l.h], -.22, 1.07, 1.93, H);
  if (l.h === 't') { g.fillStyle = H; g.fillRect(-.82 * R, -1.45 * R, 1.64 * R, .9 * R); }
  if (l.h === 'm') { g.fillStyle = H; g.beginPath(); g.ellipse(.15 * R, -1.02 * R, 1 * R, .42 * R, -.18, 0, 7); g.fill(); }
  if (l.h === 'c') for (const [x, y] of [[-.85, -.75], [-.35, -1.18], [.3, -1.2], [.85, -.75]]) ell(x, y, .46, .42, H);
  if (l.h === 'p') { ell(0, back ? -.55 : -1.3, .48, .44, H); if (back) ell(0, .55, .26, .95, H); }
}
/** A small portrait for the match centre and player cards. */
export function face(id, c1 = '#555', c2 = '#fff', cls = 'face') {
  const l = look(id), H = l.hair, k = l.h, t = [];
  if (k === 'l') t.push(`<path fill="${H}" d="M15 30C13 8 51 8 49 30c0 10 3 17 1 23H14c-2-6 1-13 1-23Z"/>`); if (k === 'a') t.push(`<ellipse cx="32" cy="22" rx="22" ry="19" fill="${H}"/>`); if (k === 'p') t.push(`<circle cx="32" cy="7" r="6" fill="${H}"/>`);
  if (k === 'd') t.push(`<g stroke="${H}" stroke-width="4" stroke-linecap="round"><path d="M17 26 14 46M21 24 19 49M47 26l3 20M43 24l2 25"/></g>`);
  t.push(`<path fill="${c1}" d="M4 64c1-10 10-14 20-15h16c10 1 19 5 20 15Z"/><path fill="${c2}" d="M23 49.500 32 57l9-7.500-3-1H26Z"/><path fill="${l.shade}" d="M26 40h12v10l-6 5-6-5Z"/><ellipse cx="17.500" cy="31" rx="2.600" ry="4" fill="${l.skin}"/><ellipse cx="46.500" cy="31" rx="2.600" ry="4" fill="${l.skin}"/><path fill="${l.skin}" d="M18 26C18 9 46 9 46 26v7c0 9-7 15-14 15s-14-6-14-15Z"/>`);
  if (l.b) t.push(`<path fill="${H}" opacity="${l.b > 1 ? 1 : .42}" d="M18 31v3c0 9 7 14.500 14 14.500S46 43 46 34v-3c-1 4-3 7-6 7-2-1.500-5-2-8-2s-6 .500-8 2c-3 0-5-3-6-7Zm10 9.500c2-1 6-1 8 0-1 2-7 2-8 0Z" fill-rule="evenodd"/>`);
  t.push(`<g fill="#1a1512"><ellipse cx="26" cy="30" rx="1.500" ry="1.800"/><ellipse cx="38" cy="30" rx="1.500" ry="1.800"/></g><g fill="none" stroke-linecap="round"><path stroke="${'yw'.includes(l.c) ? '#a07c3e' : H}" stroke-width="1.700" d="M22.700 26.300c2-1.200 4.300-1.200 6-.300M35.300 26c1.700-.900 4-.900 6 .300"/><path stroke="${l.shade}" stroke-width="1.500" d="M32 31v4.500l-1.700.500"/><path stroke="${+l.s > 4 ? '#3b1d16' : '#94513f'}" stroke-width="1.500" d="M28.500 41c2 1.200 5 1.200 7 0"/></g>`);
  const top = { z: ['M18 25C17 10 47 10 46 25c-2-6-5-9-14-9s-12 3-14 9Z', .75], s: ['M17.500 27C14 7 50 7 46.500 27c-1-5-3-8-5-9-6 1.500-13 1.500-19 0-2 1-4 4-5 9Z'], m: ['M17 28C11 9 27 5 35 7c10-1 16 7 12 21-1-5-3-8-6-10-6 3-13 1-17-1-3 2-6 6-7 11Z'], p: ['M17.500 27C14 7 50 7 46.500 27c-2-7-6-11-14.500-11S19.500 20 17.500 27Z'], l: ['M16 32C12 6 52 6 48 32c-1-8-6-14-14-16-8 2-16 6-18 16Z'], a: ['M18 26c0-9 28-9 28 0-2-4-5-6-14-6s-12 2-14 6Z'], d: ['M17 29C13 7 51 7 47 29c-1-6-3-10-7-11.500-5-1.500-11-1.500-16 0C20 19 18 23 17 29Z'], t: ['M17.500 26C16.500 19 16.500 11 20 8.500c7-3 17-3 24 0 3.500 2.500 3.500 10.500 2.500 17.500-1-5-2-7-4.500-8-6 1-14 1-20 0-2.500 1-3.500 3-4.500 8Z'] }[k];
  if (top) t.push(`<path fill="${H}" opacity="${top[1] || 1}" d="${top[0]}"/>`); if (k === 'c') t.push(`<g fill="${H}"><path d="M17.500 27C14 9 50 9 46.500 27c-1-5-3-8-5-9H22.500c-2 1-4 4-5 9Z"/>${[[19, 18], [23, 12], [29, 9.500], [35, 9.500], [41, 12], [45, 18], [27, 16], [36, 16]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.600"/>`).join('')}</g>`);
  return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true">${t.join('')}</svg>`;
}
