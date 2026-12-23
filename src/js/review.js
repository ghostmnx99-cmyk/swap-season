// Scouting before a match and an honest review afterwards. Everything here is read from the same
// numbers the match engine used, so "what worked" is what really moved the expected goals.
import { fit, FORMATIONS, strength, xiList } from './team.js';
import { view, outlook, reasons, changes, winOdds, tname, planWorth, familiarity, studied, GROUPS } from './control.js';
const YOU = 'YOU', low = (s) => s[0].toLowerCase() + s.slice(1), sg = (v) => `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}`;
export function review(G, f, M) {
  const s = f.h === YOU ? 0 : 1, o = 1 - s, me = M.s[s], op = M.s[o], seg = M.seg, t0 = seg[0].tac[s], good = [], bad = [], next = [], V = M.v0 || M.s.map((x, i) => view({ on: x.on, formation: x.formation, tac: seg[0].tac[i], adj: x.adj || 0 }));
  const gf = M.score[s], ga = M.score[o], xf = me.xg, xa = op.xg;
  if (xf - xa > .6 && gf <= ga) good.push(`You created the better chances (${xf.toFixed(1)} xG to ${xa.toFixed(1)}). The result was harsh, so do not tear up the plan.`);
  else if (xa - xf > .6 && gf >= ga) bad.push(`They had the better chances (${xa.toFixed(1)} xG to your ${xf.toFixed(1)}). You got away with one.`);
  else if (gf > ga) good.push(`A deserved win: ${xf.toFixed(1)} xG to ${xa.toFixed(1)}.`); else if (gf < ga) bad.push(`They were the better side: ${xa.toFixed(1)} xG to your ${xf.toFixed(1)}.`);
  // the biggest reasons, from the plan you started with
  const x = V[s], y = V[o], q = outlook(x, y, s === 0), R = reasons(q, 9).filter((e) => !['call', 'shout', 'talk'].includes(e.k)), g0 = (q.x + q.y) / 2;
  for (const e of R.filter((e) => e.v > 0).slice(0, 2)) good.push(`${e.t} (about ${sg(e.v * g0)} goals).`); for (const e of R.filter((e) => e.v < 0).slice(0, 2)) bad.push(`${e.t} (about ${sg(e.v * g0)} goals).`);
  const best = changes(x, y, s === 0)[0]; if (best && best.d > .1) next.push(`Against a side like this, ${low(best.k === 'focus' ? 'attacking' : { press: 'pressing', line: 'a defensive line', build: 'passing', tempo: 'a tempo' }[best.k])} set to "${tname(best.k, best.v).toLowerCase()}" would have been worth about ${sg(best.d)} goals more.`);
  if (M.mg) {
    const miss = M.calls.filter((c) => c.g === 0), hit = M.calls.filter((c) => c.g === 2); if (hit.length) good.push(`${hit.length} of your ${M.calls.length} touchline decisions were the right call.`); const scored = M.calls.find((c) => c.r === 'goal' && c.g === 2 && !/to them|against/.test(c.t)); if (scored) good.push(`Your call on ${scored.m}' led to a goal: ${low(scored.o)}.`);
    if (miss.length) bad.push(`On ${miss[0].m}' ("${miss[0].t}") the better answer was: ${low(miss[0].b)}.`); if (x.fam < 45) next.push('The players do not know this plan well yet. Use it more often, or rehearse it before a match.'); if (op.studied) next.push('They had studied your recent matches. Change something in your plan to surprise the next opponent.');
  }
  if (seg.length > 1) { const ends = seg.slice(1).concat([{ m: M.end, xg: M.s.map((z) => z.xg), sc: M.score }]), sp = seg.map((z, i) => { const e = ends[i], m = Math.max(1, e.m - z.m); return { m: z.m, len: m, f: (e.xg[s] - z.xg[s]) / m * 90, a: (e.xg[o] - z.xg[o]) / m * 90, t: z.tac[s] }; });
    for (let i = 1; i < sp.length; i++) { const a = sp[i - 1], b = sp[i]; if (a.len < 12 || b.len < 12) continue; const ch = ['formation', 'ment', 'press', 'line', 'build', 'tempo', 'focus'].filter((k) => a.t[k] !== b.t[k]).map((k) => (k === 'formation' ? b.t[k] : tname(k, b.t[k]).toLowerCase())); if (!ch.length) continue; const d = (b.f - b.a) - (a.f - a.a); if (Math.abs(d) > .5) (d > 0 ? good : bad).push(`After you changed to ${ch.join(', ')} on ${b.m}', the balance of chances moved ${d > 0 ? 'your' : 'their'} way.`); } }
  const L = [...me.log.values()], subs = L.filter((l) => l.from > 0);
  for (const l of subs) if (l.g + l.a > 0) good.push(`${l.p.n} made a difference from the bench (${[l.g && `${l.g} goal${l.g > 1 ? 's' : ''}`, l.a && `${l.a} assist${l.a > 1 ? 's' : ''}`].filter(Boolean).join(', ')}).`);
  const rk = L.filter((l) => l.min >= 25).sort((a, b) => b.rt - a.rt); if (rk[0]?.rt >= 7.3) good.push(`${rk[0].p.n} was your best player (${rk[0].rt.toFixed(1)}).`); const lo = rk[rk.length - 1]; if (lo && lo.rt < 6.1) bad.push(`${lo.p.n} had a poor game (${lo.rt.toFixed(1)}).`);
  if (!ga) good.push('A clean sheet.'); else if (ga >= 3) bad.push(`Conceding ${ga} is a concern at the back.`); if (me.sent) bad.push(`The red card left you short${t0.press === 2 ? '. Pressing high brings more bookings' : ''}.`);
  const oop = L.filter((l) => !l.from && fit(l.p, l.slot) < .95); if (oop.length) { bad.push(`${oop.map((l) => `${l.p.n} (${l.slot})`).join(', ')} played out of position.`); next.push('Use players in their natural positions where you can.'); }
  const tired = me.on.filter((z) => z.e < 58 && z.slot !== 'GK').map((z) => z.p.n); if (tired.length) next.push(`${tired.slice(0, 4).join(', ')} finished exhausted. Consider rest${t0.press === 2 ? ', or press less' : ''}.`);
  if (me.subs < 3 && tired.length) next.push(`You used ${me.subs} of 5 substitutions. Fresh legs would have helped late on.`);
  if (!next.length) next.push(gf > ga ? 'Keep this set-up unless the next opponent asks a different question.' : 'Small margins. Check the game plan before changing much.');
  return { good: good.slice(0, 6), bad: bad.slice(0, 5), next: next.slice(0, 4), tac: { ...t0 }, res: gf > ga ? 'W' : gf === ga ? 'D' : 'L', xg: [xf, xa] };
}
/** Results grouped by each tactical choice, for the season-long "what has worked" table. */
export function tacticRecord(G) {
  const out = {}; for (const f of G.fx) { if (!f.rev) continue; const t = { line: 1, build: 1, ...f.rev.tac }; for (const k of ['formation', 'ment', 'press', 'line', 'build', 'tempo', 'focus']) { const n = k === 'formation' ? t[k] : tname(k, t[k]); const x = ((out[k] ||= {})[n] ||= { n, p: 0, W: 0, D: 0, L: 0, xd: 0 }); x.p++; x[f.rev.res]++; x.xd += f.rev.xg[0] - f.rev.xg[1]; } }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Object.values(v).sort((a, b) => b.p - a.p)]));
}
/** Everything the pre-match page needs, read from the match exactly as it will start. */
export function scout(M, s, league) {
  const V = M.views(), a = V[s], b = V[1 - s], home = s === 0, q = outlook(a, b, home, M.s[s].form || 0, M.s[1 - s].form || 0), rank = (k) => league.filter((z) => z[k] > b.str[k] + .001).length + 1, tips = [], T = b.tac;
  if (T.press === 2) tips.push('They press high. Direct passing or a fast tempo goes past it. Short, slow passing plays into it.'); else if (T.press === 0) tips.push('They sit off and wait. You will have time to pass the ball.');
  if (T.line === 2) tips.push('Their defence plays a high line. There is space behind for a fast tempo and direct passing.'); else if (T.line === 0) tips.push('Their defence sits deep. Be patient and pass short; long balls and rushing will not work.');
  if (T.build === 0) tips.push('They pass short from the back. A high press can win the ball close to their goal.'); else if (T.build === 2) tips.push('They go long. Pressing high is wasted energy, and a high line is a risk.');
  if (T.tempo === 2 && T.line !== 2) tips.push('They attack at speed, so a high line is dangerous.'); const d = b.S.mid - a.S.mid; if (d > 0) tips.push(`They have ${d} more in midfield than you. Another shape would even that up.`);
  if (M.s[1 - s].studied) tips.push('They have studied your last few matches and prepared for your usual plan. Change something.');
  return { a, b, q, tips, why: reasons(q, 8), rank: { A: rank('A'), M: rank('M'), D: rank('D') }, odds: winOdds(q.x, q.y), worth: planWorth(a, b, home), best: changes(a, b, home)[0] };
}
