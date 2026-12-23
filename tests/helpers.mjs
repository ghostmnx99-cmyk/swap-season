import fs from 'fs';
import { newGame } from '../src/js/season.js';
import { autoPick, pickBench, protectedReason, bestFormation, GROUP } from '../src/js/team.js';
import { setWorld, leagueData } from '../src/js/world.js';
import { rng } from '../src/js/rng.js';
export const D0 = JSON.parse(fs.readFileSync(new URL('../src/data/league.json', import.meta.url)));
export const D = D0;
setWorld(JSON.parse(fs.readFileSync(new URL('../src/data/world.json', import.meta.url))), D0);
export function makeGame(opts = {}) {
  const D = leagueData(opts.div);
  const {
    removed = opts.div ? D.clubs[11].id : 'SUN',
    start = 'md1',
    inherit = true,
    seed = 1,
    strong = 0.5,
    keep = false,
  } = opts;
  const r = rng(seed * 77 + 5);
  const by = {};
  D.players.forEach((p) => (by[p.c] ||= []).push(p));
  const sq = [];
  if (keep) {
    sq.push(
      ...by[removed]
        .slice()
        .sort((a, b) => b.ovr - a.ovr)
        .filter((p, i, l) => p.pos[0] !== 'GK' || l.filter((q) => q.pos[0] === 'GK').indexOf(p) < 2)
        .slice(0, 25),
    );
  } else {
    const need = { GK: 2, DEF: 8, MID: 6, ATT: 7 };
    for (const g in need) {
      const pool = D.players.filter((p) => GROUP[p.pos[0]] === g).sort((a, b) => b.ovr - a.ovr);
      let i = Math.floor(pool.length * strong * 0.5);
      while (need[g] > 0 && i < pool.length) {
        const p = pool[i++];
        if (r() < 0.4) continue;
        if (p.c !== removed && protectedReason(by[p.c], p)) continue;
        by[p.c] = by[p.c].filter((q) => q !== p);
        sq.push(p);
        need[g]--;
      }
    }
  }
  const f = bestFormation(sq);
  const xi = autoPick(sq, f);
  const b = pickBench(sq, xi);
  return newGame({
    data: D,
    removed,
    start,
    inherit,
    seed,
    mode: 'unlimited',
    squad: sq.map((p) => p.id),
    club: { name: 'Test Rovers', short: 'TST', c1: '#ff8800', c2: '#112233', std: 'Test Park', badge: {} },
    team: {
      formation: f,
      xi: xi.map((p) => p.id),
      bench: b.map((p) => p.id),
      cap: xi[3].id,
      pen: xi[9].id,
      tac: opts.tac || {},
    },
  });
}
