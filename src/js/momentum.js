// Who is on top, minute by minute. Having the ball counts a little; shots and goals count a lot, so the graph can never
// show one side in charge while the other side does all the shooting.
const KICK = 0.4;
// extra time is numbered from 190 (see match.js)
const flat = (m, et) => (m >= 190 && et ? et + m - 190 : m);
const lim = (v, m) => Math.max(-m, Math.min(m, v));
/**
 * mo: the engine's own minute-by-minute record (mostly possession). sh: every shot. goals: [{m, s}], own goals included.
 * Returns one number a minute: above zero the home side is on top, below zero the away side.
 */
export function swing(mo, sh, goals) {
  const at = new Map();
  const put = (m, x) => at.set(m, [...(at.get(m) || []), x]);
  const GOAL = { v: 0.9, least: 0.7 };
  const left = (goals || []).slice();
  for (const x of sh || []) {
    if (x.o !== 'goal') put(x.m, { s: x.s, v: KICK + x.g * 1.2, least: 0.3 });
    else {
      put(x.m, { s: x.s, ...GOAL });
      const k = left.findIndex((q) => q.m === x.m && q.s === x.s);
      if (k >= 0) left.splice(k, 1);
    }
  }
  // own goals have no shot
  for (const x of left) put(x.m, { s: x.s, ...GOAL });
  let v = 0;
  return mo.map((q, i) => {
    v = v * 0.85 + lim(q - (mo[i - 1] || 0) * 0.8, 0.12) * 0.5;
    for (const e of at.get(i + 1) || []) {
      const d = e.s ? -1 : 1;
      v = d * Math.min(1, Math.max(e.least, v * d + e.v));
    }
    return +v.toFixed(2);
  });
}
/** The same for a match in progress. */
export const swingOf = (M) =>
  swing(
    M.mo,
    M.et ? M.sh.map((x) => ({ ...x, m: flat(x.m, M.et) })) : M.sh,
    M.ev.filter((e) => e.t === 'goal').map((e) => ({ m: flat(e.m, M.et), s: e.s })),
  );
