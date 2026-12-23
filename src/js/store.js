// Saves. Each game is its own record in IndexedDB, with localStorage as a fallback.
// RULES FOR FUTURE UPDATES (so players never lose a save):
//  1. Never rename DB, STORE or LS below.
//  2. If the shape of a game changes, raise SAVE_VERSION and add a step to MIGRATIONS.
//  3. Saves carry their own copy of players and clubs, so new league data never alters a running season.
import { hash } from './rng.js';
import { hydrate, audit, YOU } from './season.js';
import { openChapter } from './chapters.js';
import { startCups } from './cups.js';
import { addWorld } from './world.js';
import { startCareer, potential } from './career.js';
export const SAVE_VERSION = 5;
const DB = 'swap-season';
const STORE = 'games';
const LS = 'swap-season:';
/** MIGRATIONS[n] turns a version n game into version n+1. */
export const MIGRATIONS = {
  // version 2 added careers: morale, potential, the board, inbox and achievements
  1: (g) => {
    for (const p of Object.values(g.players)) {
      p.mor = 65;
      p.pot = potential(p);
    }
    g.maxSq = 25;
    g.take = false;
    hydrate(g);
    startCareer(g);
    return g;
  },
  // version 3 added the manager's control layer: plan familiarity, preparation, instructions and skills (hydrate fills them in)
  2: (g) => hydrate(g),
  // version 4 added season chapters and aces. The first chapter starts at the matchday the save has reached.
  3: (g) => {
    hydrate(g);
    openChapter(g);
    return g;
  },
  // version 5 added the other divisions and four leagues abroad. Nothing in your own league changes.
  4: (g) => {
    hydrate(g);
    addWorld(g, g.start === 'today');
    return hydrate(g);
  },
};
export class SaveError extends Error {}
export function upgrade(raw, migrations = MIGRATIONS, target = SAVE_VERSION) {
  if (!raw || raw.app !== 'swap-season' || !raw.players || !raw.fx || !raw.clubs) {
    throw new SaveError('This is not a Swap Season save.');
  }
  if (raw.v > target) {
    throw new SaveError(
      'This save was made by a newer version of the game. Update the game here first, then import it again.',
    );
  }
  let g = raw;
  while (g.v < target) {
    const f = migrations[g.v];
    if (!f) throw new SaveError('This save is too old to open.');
    g = f(g);
    g.v++;
  }
  // tolerate fields added later within the same version
  g.moves ||= [];
  g.news ||= [];
  g.pos ||= {};
  g.jan ||= { state: 'before', done: [] };
  const y = g.clubs[YOU];
  y.tac = { ment: 0, press: 1, tempo: 1, focus: 1, line: 1, build: 1, ...y.tac };
  hydrate(g);
  // cups arrived within version 4. A match already under way is finished first.
  if (!g.cups && g.car) startCups(g, !!g.live);
  return g;
}
let dbp = null;
const open = () =>
  dbp ||
  (dbp = new Promise((ok, no) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
      r.onblocked = () => no(new Error('blocked'));
      setTimeout(() => no(new Error('slow')), 4000);
    } catch (e) {
      no(e);
    }
  }));
async function tx(mode, fn) {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction(STORE, mode);
    const q = fn(t.objectStore(STORE));
    t.oncomplete = () => ok(q && q.result);
    t.onerror = t.onabort = () => no(t.error);
  });
}
const ls = {
  get: (k) => localStorage.getItem(LS + k),
  set: (k, v) => localStorage.setItem(LS + k, v),
  del: (k) => localStorage.removeItem(LS + k),
  keys: () =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith(LS))
      .map((k) => k.slice(LS.length)),
};
export async function put(k, v) {
  const s = JSON.stringify(v);
  try {
    await tx('readwrite', (o) => o.put(s, k));
  } catch {
    ls.set(k, s);
  }
}
export async function get(k) {
  let s;
  try {
    s = await tx('readonly', (o) => o.get(k));
  } catch {
    /* fall back */
  }
  if (s == null) {
    try {
      s = ls.get(k);
    } catch {
      /* none */
    }
  }
  return s == null ? null : JSON.parse(s);
}
export async function del(k) {
  try {
    await tx('readwrite', (o) => o.delete(k));
  } catch {
    /* fall back */
  }
  try {
    ls.del(k);
  } catch {
    /* none */
  }
}
export async function keys() {
  let a = [];
  try {
    a = await tx('readonly', (o) => o.getAllKeys());
  } catch {
    /* fall back */
  }
  try {
    a = a.concat(ls.keys());
  } catch {
    /* none */
  }
  return [...new Set(a)];
}
const meta = (G, pos) => ({
  id: G.id,
  v: G.v,
  club: G.clubs[YOU].name,
  badge: { ...G.clubs[YOU].badge, c1: G.clubs[YOU].c1, c2: G.clubs[YOU].c2 },
  gone: G.take ? '' : G.gone?.name || '',
  orig: G.clubs[YOU].orig,
  season: G.car.season,
  year: G.car.year,
  round: G.round,
  over: G.over,
  pos,
  label: G.label || '',
  at: new Date().toISOString(),
});
export async function saveGame(G, pos) {
  await put('game:' + G.id, G);
  await put('meta:' + G.id, meta(G, pos));
  await put('last', G.id);
}
export async function listGames() {
  const k = (await keys()).filter((x) => x.startsWith('meta:'));
  return (await Promise.all(k.map(get))).filter(Boolean).sort((a, b) => (a.at < b.at ? 1 : -1));
}
export async function loadGame(id) {
  const raw = await get('game:' + id);
  if (!raw) throw new SaveError('That save could not be found.');
  if (raw.v < SAVE_VERSION) await put('backup:' + id, raw); // keep the original until the player deletes the save
  return upgrade(raw);
}
export async function deleteGame(id) {
  for (const p of ['game:', 'meta:', 'backup:']) await del(p + id);
  if ((await get('last')) === id) await del('last');
}
export function exportText(G) {
  const game = JSON.stringify(G);
  return JSON.stringify({
    app: 'swap-season',
    kind: 'save',
    v: G.v,
    exported: new Date().toISOString(),
    sum: hash(game),
    game,
  });
}
export function importText(text) {
  let f;
  try {
    f = JSON.parse(text);
  } catch {
    throw new SaveError('This file could not be read. Choose the .json file made by "Export save".');
  }
  if (!f || f.app !== 'swap-season' || typeof f.game !== 'string') {
    throw new SaveError('This is not a Swap Season save.');
  }
  if (hash(f.game) !== f.sum) {
    throw new SaveError('This save file is damaged or incomplete. Export it again on the other device.');
  }
  const G = upgrade(JSON.parse(f.game));
  const e = audit(G);
  if (e.length) throw new SaveError('This save file has a problem: ' + e[0] + '.');
  return G;
}
export function pref(k, v) {
  try {
    if (v === undefined) return JSON.parse(ls.get('pref.' + k));
    ls.set('pref.' + k, JSON.stringify(v));
  } catch {
    return null;
  }
}
