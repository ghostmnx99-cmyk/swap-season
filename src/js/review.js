// Scouting before a match and an honest review afterwards. Everything here is read from the same
// numbers the match engine used, so "what worked" is what really moved the expected goals.
import { xgoals, focusEdge, strength, xiList, fit, FORMATIONS, MENT, PRESS, TEMPO, FOCUS, autoPick, GROUP } from './team.js';
const YOU = 'YOU';
const NAMES = { ment: MENT, press: PRESS, tempo: TEMPO, focus: FOCUS };
const nm = (k, v) => (k === 'ment' ? MENT[v + 2] : NAMES[k][v]).toLowerCase();
const net = (S, tac, opp, s) => { const x = s ? xgoals(S[1], S[0], opp, tac) : xgoals(S[0], S[1], tac, opp); return s ? [x[1], x[0]] : x; };
const WHY = {
  press: { 2: ['Your high press choked their build-up', 'Your high press was played through'], 1: ['', ''], 0: ['Sitting off kept your shape against quick passing', 'Sitting off gave them time on the ball'] },
  tempo: { 2: ['Your fast tempo hurt them before they were set', 'Your fast tempo made the game too open'], 1: ['', ''], 0: ['Playing patiently kept their chances down', 'Playing patiently made you easy to press'] },
  focus: { 2: ['Attacking down the wings found their weaker side', 'Attacking down the wings ran into their stronger defenders'], 1: ['', ''], 0: ['Playing through the middle found their weaker side', 'Playing through the middle ran into their stronger defenders'] },
};
export function review(G, f, M) {
  const s = f.h === YOU ? 0 : 1, o = 1 - s, me = M.s[s], op = M.s[o], S = M.str0, seg = M.seg, t0 = seg[0].tac[s], ot = seg[0].tac[o], good = [], bad = [], next = [];
  const gf = M.score[s], ga = M.score[o], xf = me.xg, xa = op.xg, P = (id) => G.players[id].n;
  if (xf - xa > .6 && gf <= ga) good.push(`You created the better chances (${xf.toFixed(1)} xG to ${xa.toFixed(1)}). The result was harsh, so do not tear up the plan.`);
  else if (xa - xf > .6 && gf >= ga) bad.push(`They had the better chances (${xa.toFixed(1)} xG to your ${xf.toFixed(1)}). You got away with one.`);
  else if (gf > ga) good.push(`A deserved win: ${xf.toFixed(1)} xG to ${xa.toFixed(1)}.`); else if (gf < ga) bad.push(`They were the better side: ${xa.toFixed(1)} xG to your ${xf.toFixed(1)}.`);
  const dm = S[s].M - S[o].M; if (dm > 3 && me.possPct > 52) good.push(`You won midfield and had ${me.possPct}% of the ball.`); else if (dm < -3 && me.possPct < 47) { bad.push(`You were outplayed in midfield and had ${me.possPct}% of the ball.`); next.push('Strengthen midfield: pick your best passers, or use a shape with an extra midfielder.'); }
  // how much each tactical choice helped, compared with the standard setting
  const base = net(S, t0, ot, s), val = (x) => x[0] - x[1], eff = {};
  for (const k of ['press', 'tempo', 'focus', 'ment']) {
    const std = k === 'ment' ? 0 : 1, all = (k === 'ment' ? [-2, -1, 0, 1, 2] : [0, 1, 2]).map((v) => [v, val(net(S, { ...t0, [k]: v }, ot, s))]), cur = val(base), d = cur - all.find((x) => x[0] === std)[1], best = all.slice().sort((a, b) => b[1] - a[1])[0];
    eff[k] = +d.toFixed(2);
    if (t0[k] !== std && Math.abs(d) >= .035) { const w = k === 'ment' ? [`A ${nm(k, t0[k])} approach suited this game`, `A ${nm(k, t0[k])} approach did not suit this game`] : WHY[k][t0[k]]; (d > 0 ? good : bad).push(`${w[d > 0 ? 0 : 1]} (worth about ${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(2)} goals).`); }
    if (k !== 'ment' && best[0] !== t0[k] && best[1] - cur > .07) next.push(`Against a side like this, "${nm(k, best[0])}" would have worked better than "${nm(k, t0[k])}".`);
  }
  // spells between tactical changes
  if (seg.length > 1) { const ends = seg.slice(1).concat([{ m: M.end, xg: M.s.map((x) => x.xg), sc: M.score }]); const sp = seg.map((x, i) => { const e = ends[i], m = Math.max(1, e.m - x.m); return { m: x.m, len: m, f: (e.xg[s] - x.xg[s]) / m * 90, a: (e.xg[o] - x.xg[o]) / m * 90, t: x.tac[s], g: [e.sc[s] - x.sc[s], e.sc[o] - x.sc[o]] }; });
    for (let i = 1; i < sp.length; i++) { const a = sp[i - 1], b = sp[i]; if (a.len < 12 || b.len < 12) continue; const ch = ['formation', 'ment', 'press', 'tempo', 'focus'].filter((k) => a.t[k] !== b.t[k]).map((k) => (k === 'formation' ? b.t[k] : nm(k, b.t[k]))); if (!ch.length) continue; const d = (b.f - b.a) - (a.f - a.a);
      if (Math.abs(d) > .5) (d > 0 ? good : bad).push(`After you changed to ${ch.join(', ')} on ${b.m}', the balance of chances moved ${d > 0 ? 'your' : 'their'} way.`); } }
  const L = [...me.log.values()], subs = L.filter((l) => l.from > 0);
  for (const l of subs) if (l.g + l.a > 0) good.push(`${l.p.n} made a difference from the bench (${[l.g && `${l.g} goal${l.g > 1 ? 's' : ''}`, l.a && `${l.a} assist${l.a > 1 ? 's' : ''}`].filter(Boolean).join(', ')}).`);
  const rk = L.filter((l) => l.min >= 25).sort((a, b) => b.rt - a.rt); if (rk[0]?.rt >= 7.3) good.push(`${rk[0].p.n} was your best player (${rk[0].rt.toFixed(1)}).`); const low = rk[rk.length - 1]; if (low && low.rt < 6.1) bad.push(`${low.p.n} had a poor game (${low.rt.toFixed(1)}).`);
  if (!ga) good.push('A clean sheet.'); else if (ga >= 3) bad.push(`Conceding ${ga} is a concern at the back.`);
  if (me.sent) bad.push(`The red card left you short${t0.press === 2 ? '. Pressing high brings more bookings' : ''}.`);
  const oop = L.filter((l) => !l.from && fit(l.p, l.slot) < .95); if (oop.length) { bad.push(`${oop.map((l) => `${l.p.n} (${l.slot})`).join(', ')} played out of position.`); next.push('Use players in their natural positions where you can.'); }
  const tired = me.on.filter((x) => x.e < 58 && x.slot !== 'GK').map((x) => x.p.n); if (tired.length) next.push(`${tired.slice(0, 4).join(', ')} finished exhausted. Consider rest${t0.press === 2 ? ', or press less' : ''}.`);
  if (me.subs < 3 && tired.length) next.push(`You used ${me.subs} of 5 substitutions. Fresh legs would have helped late on.`);
  if (xf > gf + 1.2) next.push('You are making chances but missing them. A stronger finisher up front would help.');
  if (!next.length) next.push(gf > ga ? 'Keep this set-up unless the next opponent asks a different question.' : 'Small margins. Check the scouting report before changing much.');
  return { good: good.slice(0, 5), bad: bad.slice(0, 5), next: next.slice(0, 4), tac: { ...t0 }, eff, res: gf > ga ? 'W' : gf === ga ? 'D' : 'L', xg: [xf, xa] };
}
/** Results grouped by each tactical choice, for the season-long "what has worked" table. */
export function tacticRecord(G) {
  const out = {}; for (const f of G.fx) { if (!f.rev) continue; const t = f.rev.tac; for (const k of ['formation', 'ment', 'press', 'tempo', 'focus']) { const n = k === 'formation' ? t[k] : k === 'ment' ? MENT[t[k] + 2] : NAMES[k][t[k]]; const x = ((out[k] ||= {})[n] ||= { n, p: 0, W: 0, D: 0, L: 0, xd: 0 }); x.p++; x[f.rev.res]++; x.xd += f.rev.xg[0] - f.rev.xg[1]; } }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Object.values(v).sort((a, b) => b.p - a.p)]));
}
export function scout(mine, opp, home, league) {
  // mine/opp: {xi:[players], formation, tac, adj}
  const st = (t) => strength(xiList(t.xi, t.formation), t.adj || 0), a = st(mine), b = st(opp), tips = [], rank = (k) => league.filter((x) => x[k] > b[k] + .001).length + 1;
  const S = home ? [a, b] : [b, a], x = home ? xgoals(a, b, mine.tac, opp.tac) : xgoals(b, a, opp.tac, mine.tac).reverse();
  if (opp.tac.press === 2) tips.push(['tempo', 2, 'They press high. A fast tempo can play straight through it, while patient passing invites trouble.']); else if (opp.tac.press === 0) tips.push(['tempo', 1, 'They sit off and wait. You will have time on the ball.']);
  if (opp.tac.tempo === 0) tips.push(['press', 2, 'They build slowly. A high press can smother them, if your legs can take it.']); else if (opp.tac.tempo === 2) tips.push(['press', 0, 'They move the ball fast, so pressing high risks being played through. Sitting off is safer.']);
  const w = focusEdge(a, b, 2); if (w > .018) tips.push(['focus', 2, 'Their full-backs are weaker than their middle. Attack down the wings.']); else if (w < -.018) tips.push(['focus', 0, 'The middle is their softer spot for your players. Attack through the centre.']);
  if (b.M - a.M > 3) tips.push(['', 0, 'Their midfield is stronger. An extra midfielder would help you compete.']);
  if (x[0] - x[1] > .7) tips.push(['ment', 1, 'You are clear favourites. An attacking mentality makes the most of that.']); else if (x[1] - x[0] > .7) tips.push(['ment', -1, 'They are clear favourites. A cautious approach keeps the score down.']);
  const l = Math.exp(-x[0]), m = Math.exp(-x[1]), pf = [], pa = []; let u = l, v = m; for (let i = 0; i < 9; i++) { pf.push(u); pa.push(v); u *= x[0] / (i + 1); v *= x[1] / (i + 1); } let W = 0, Dr = 0, Lo = 0; pf.forEach((p, i) => pa.forEach((q, j) => { if (i > j) W += p * q; else if (i === j) Dr += p * q; else Lo += p * q; }));
  return { a, b, x, tips, rank: { A: rank('A'), M: rank('M'), D: rank('D') }, odds: [W, Dr, Lo].map((q) => q / (W + Dr + Lo)) };
}
