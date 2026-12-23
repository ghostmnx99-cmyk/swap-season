// The home screen plays goals from the real squads, using the same clips as the matches.
import { D } from './ui.js';
import { FORMATIONS, autoPick } from './team.js';
import { Stage, kits, still } from './highlight.js';
const team = (id) => { const f = '4-3-3', l = D.players.filter((p) => p.c === id); return autoPick(l, f).map((p, i) => p && { id: p.id, n: p.n, slot: FORMATIONS[f][i].p, a: p.att }).filter(Boolean); };
const PAIRS = [['MCI', 'LIV'], ['ARS', 'TOT'], ['LIV', 'MUN'], ['CHE', 'ARS'], ['MUN', 'MCI'], ['NEW', 'SUN']];
export function demo(cv, tag) {
  let n = Math.floor(Math.random() * PAIRS.length); const st = new Stage(cv, () => setTimeout(next, 500));
  function next() {
    if (!cv.isConnected) return; const [x, y] = PAIRS[n++ % PAIRS.length], h = D.clubs.find((c) => c.id === x), a = D.clubs.find((c) => c.id === y), att = team(x), k = kits(h, a), r = Math.random, f = att.filter((p) => ['ST', 'LW', 'RW'].includes(p.slot)).sort((p, q) => q.a - p.a), p = f[r() < .6 ? 0 : 1], s = att.filter((q) => q !== p && ['AM', 'CM', 'LW', 'RW'].includes(q.slot)), as = s[Math.floor(r() * s.length)];
    const X = 38 + r() * 24, l = { m: 12 + Math.floor(r() * 75), s: 0, p: p.id, a: as.id, x: X, y: 9 + r() * 11, ax: X > 50 ? 18 + r() * 14 : 68 + r() * 14, ay: 14 + r() * 12, g: .25, o: 'goal', b: r() < .5 ? 'l' : 'r', gx: (r() < .5 ? -1 : 1) * (.55 + r() * .3), gz: .2 + r() * .55 };
    st.play({ l, att, def: team(y), home: k[0], kit: k, name: h.name, min: `${l.m}'`, pn: p.n, an: as.n, seed: l.m }, .9); if (still()) st.onIdle = null; if (tag) tag.textContent = `${p.n}, ${h.name}`;
  } next();
}
