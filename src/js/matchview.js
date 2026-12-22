// The heart of the game: prepare for a match, play it live, then review it.
import { A, D, on, act, esc, render, seg, ovr, cb, club, cname, nm2, date, vsBar, ticks, formPills, dialog, closeDialog, toast, ic, sel, ask, pbtn, $ } from './ui.js';
import { YOU, squadOf, lineup, buildMatch, commit, playRound, table, unavailable, ord, zone, avg, roundFx, curRound } from './season.js';
import { scout } from './review.js';
import { FORMATIONS, fit, MENT, PRESS, TEMPO, FOCUS, xiIssues, strength, xiList, teamRating } from './team.js';
import { editor, tactics, fitBar, E } from './editor.js';
export const myFx = (G, r = G.round) => G.fx.find((f) => f.r === r && (f.h === YOU || f.a === YOU));
const side = (f) => (f.h === YOU ? 0 : 1);
const N = (id) => A.G.players[id]?.n || '';
export const teamCtx = (G) => ({ T: G.clubs[YOU], squad: squadOf(G, YOU), r: curRound(G), col: G.clubs[YOU], save: () => A.save() });
export function xiBad(G) { const T = G.clubs[YOU], m = G.players, xi = T.xi.map((x) => m[x] || null); return xiIssues(xi, T.formation, (p) => unavailable(p, G.round)).filter((i) => i.hard); }

// --- before the match ---------------------------------------------------
let lg = null; const leagueStr = (G) => { const k = G.id + G.round + G.moves.length; if (lg?.k !== k) lg = { k, v: G.order.map((id) => { const l = lineup(G, id, G.round), c = G.clubs[id]; return { id, ...strength(xiList(l.xi, l.formation), c.adj) }; }) }; return lg.v; };
export function preMatch() {
  const G = A.G, f = myFx(G), s = side(f), o = s ? f.h : f.a, oc = G.clubs[o], T = table(G), pos = (id) => T.find((t) => t.id === id), ol = lineup(G, o, G.round), me = G.clubs[YOU], ml = lineup(G, YOU, G.round);
  const M = buildMatch(G, f), ot = M.s[1 - s].tac, sc = scout({ xi: ml.xi, formation: me.formation, tac: me.tac, adj: me.adj }, { xi: ol.xi, formation: ol.formation, tac: ot, adj: oc.adj }, !s, leagueStr(G));
  const out = squadOf(G, o).filter((p) => unavailable(p, G.round)).sort((a, b) => b.ovr - a.ovr).slice(0, 5), star = ol.xi.filter(Boolean).slice().sort((a, b) => b.ovr + b.form - a.ovr - a.form).slice(0, 3), tab = A.tab.pre || 'scout', pc = (x) => Math.round(x * 100);
  const last = G.fx.filter((x) => x.rev && x.r < G.round).at(-1), prevMeet = G.fx.find((x) => x.sc && x.ev && x.r < G.round && ((x.h === o && x.a === YOU) || (x.a === o && x.h === YOU)));
  const cur = { tempo: TEMPO[me.tac.tempo], press: PRESS[me.tac.press], focus: FOCUS[me.tac.focus], ment: MENT[me.tac.ment + 2] };
  return `<div class="stack nobar"><div class="slab">${vsBar(f.h, f.a, 'v')}<div class="pad" style="padding-top:12px;padding-bottom:12px"><span class="muted">Matchday ${f.r} · ${date(f.d, { weekday: 'long', day: 'numeric', month: 'long' })} · ${esc(G.clubs[f.h].std)}</span></div></div>
  <div class="tabs">${[['scout', 'Scouting report'], ['team', 'Your team']].map(([k, l]) => `<button ${act('preTab', k)} ${tab === k ? 'aria-current="true"' : ''}>${l}</button>`).join('')}</div>
  ${tab === 'team' ? editor(teamCtx(G)) : `<div class="grid g2"><div class="stack"><div class="card"><div class="row">${cb(o)}<h3 class="grow">${esc(oc.name)}</h3><b>${pos(o).p ? ord(pos(o).pos) : ''}</b></div><div class="row wrap" style="margin:10px 0">${formPills(pos(o).form)}<span class="muted">${esc(ol.formation)}, managed by ${esc(oc.mgr)}</span></div>
    <p>They <b>${['sit off', 'press normally', 'press high'][ot.press]}</b>, play at a <b>${['patient', 'standard', 'fast'][ot.tempo]}</b> tempo, and attack <b>${ot.focus === 1 ? 'from all areas' : FOCUS[ot.focus].toLowerCase()}</b>.</p>
    <ul class="li" style="margin-top:12px">${[['Attack', 'A'], ['Midfield', 'M'], ['Defence and goalkeeper', 'D']].map(([l, k]) => `<li class="row"><span class="grow">${l}</span><b>${ord(sc.rank[k])} best</b><span class="${sc.a[k] - sc.b[k] > 1.5 ? 'good' : sc.a[k] - sc.b[k] < -1.5 ? 'bad' : 'muted'} sm" style="min-width:104px;text-align:right">${Math.abs(sc.a[k] - sc.b[k]) <= 1.5 ? 'level with yours' : sc.a[k] > sc.b[k] ? 'yours is stronger' : 'theirs is stronger'}</span></li>`).join('')}</ul></div>
    <div class="card"><h3>Players to watch</h3><ul class="li">${star.map((p) => `<li class="row"><span class="ptag">${p.pos[0]}</span><span class="grow">${pbtn(p)}</span><span class="sm muted">${p.pos[0] === 'GK' ? `${p.s.cs} clean sheet${p.s.cs === 1 ? '' : 's'}` : `${p.s.g} goal${p.s.g === 1 ? '' : 's'}, ${p.s.a} assist${p.s.a === 1 ? '' : 's'}`}</span>${ovr(p.ovr)}</li>`).join('')}</ul>${out.length ? `<p class="sm muted" style="margin-top:10px">Missing: ${out.map((p) => esc(p.n)).join(', ')}.</p>` : ''}</div></div>
    <div class="stack"><div class="card"><h3>What your scouts suggest</h3>${sc.tips.length ? ticks(sc.tips.map((t) => t[2])) : '<p>No obvious weakness. Play to your own strengths.</p>'}</div>
    <div class="card"><h3>Your plan</h3>${tactics(me.tac)}<p class="sm muted" style="margin-top:12px">Formation ${me.formation}. Change it under Your team.</p></div>
    <div class="card"><h3>Your chances with this plan</h3><div class="cmp" style="margin-top:0"><b class="num">${pc(sc.odds[0])}%</b><span>win · draw ${pc(sc.odds[1])}% · lose</span><b class="num">${pc(sc.odds[2])}%</b><span class="br"><i class="me" style="flex:${sc.odds[0]}"></i><i style="flex:${sc.odds[1]};opacity:.45"></i><i style="flex:${sc.odds[2]}"></i></span></div><p class="sm muted" style="margin-top:10px">Expected goals: ${sc.x[0].toFixed(1)} for you, ${sc.x[1].toFixed(1)} for them. Updates as you change tactics or players.</p></div>
    ${last ? `<div class="card"><h3>From your last match</h3>${ticks(last.rev.next, null)}</div>` : ''}${prevMeet ? `<p class="sm muted">Earlier this season: ${esc(cname(prevMeet.h))} ${prevMeet.sc.join('–')} ${esc(cname(prevMeet.a))}.</p>` : ''}</div></div>`}
  <div class="bar"><button class="btn" ${act('tab', 'hub')}>Back</button><button class="btn p" ${act('kick')}>Kick off</button></div></div>`;
}
// --- live ---------------------------------------------------------------
const SPEED = { slow: 1500, normal: 800, fast: 280 };
let timer = null;
export function startLive(resume) {
  const G = A.G, f = G.fx[resume ? G.live.i : myFx(G).i], M = buildMatch(G, f), s = side(f); M.s[s].autoSubs = resume ? G.live.auto : true;
  const others = roundFx(G, f.r).filter((x) => x !== f && !x.sc).map((x) => ({ f: x, M: buildMatch(G, x) }));
  A.live = { f, M, s, others, paused: true, speed: A.pref('speed') || 'normal', tab: 'feed', sub: null, stage: 'pre' };
  if (!resume) { G.live = { i: f.i, acts: [], min: 0, auto: true }; A.save(); }
  else { const q = G.live.acts.slice(); const to = G.live.min; while (M.min < to && !M.done) { while (q.length && q[0][0] === M.min) doAct(M, s, q.shift()); M.step(); others.forEach((x) => x.M.step()); } while (q.length) doAct(M, s, q.shift()); A.live.stage = M.min ? 'play' : 'pre'; }
  A.screen = 'live'; render(); scrollTo(0, 0);
}
function doAct(M, s, [, k, a, b]) { if (k === 'tac') M.setTactics(s, { [a]: b }); else if (k === 'form') M.setFormation(s, a); else if (k === 'sub') return M.sub(s, a, b); else if (k === 'auto') M.s[s].autoSubs = a; }
function record(k, a, b) { const L = A.live; const x = [L.M.min, k, a, b]; const r = doAct(L.M, L.s, x); if (r === false) return false; A.G.live.acts.push(x); A.G.live.min = L.M.min; A.save(); return true; }
export function stopTimer() { clearTimeout(timer); timer = null; }
function tick() {
  const L = A.live; if (!L || L.paused || A.screen !== 'live') return; const ev = L.M.step(); L.others.forEach((x) => x.M.step()); A.G.live.min = L.M.min; if (L.M.min % 10 === 0) A.save();
  let hold = 0; const mine = ev.filter((e) => e.s === L.s);
  if (ev.some((e) => e.t === 'goal')) hold = SPEED[L.speed] * 2;
  if (ev.some((e) => e.t === 'ht')) { L.paused = true; L.stop = 'Half-time. Look at the numbers and make your changes.'; L.tab = 'plan'; }
  else if (mine.some((e) => e.t === 'red')) { L.paused = true; L.stop = 'You are down to ten men. Do you want to change anything?'; L.tab = 'plan'; }
  else if (mine.some((e) => e.t === 'inj')) { L.paused = true; L.stop = 'You have an injured player. Your bench has reacted; check you are happy with it.'; L.tab = 'plan'; }
  if (L.M.done) { finish(); return; } render(); if (!L.paused) timer = setTimeout(tick, SPEED[L.speed] + hold);
}
function finish() { const L = A.live, G = A.G; stopTimer(); L.others.forEach((x) => x.M.run()); commit(G, L.f, L.M); G.live = null; L.stage = 'end'; L.paused = true; A.saveNow(); render(); scrollTo(0, 0); }
function runTo(min) { const L = A.live; stopTimer(); while (L.M.min < min && !L.M.done) { L.M.step(); L.others.forEach((x) => x.M.step()); } A.G.live.min = L.M.min; if (L.M.done) finish(); else { L.paused = true; L.stop = L.M.min === 46 ? 'Half-time. Look at the numbers and make your changes.' : ''; L.tab = 'plan'; A.save(); render(); } }
on({
  preTab: (v) => { A.tab.pre = v; E.sel = null; render(); },
  prep: () => { A.screen = 'pre'; A.tab.pre = 'scout'; render(); scrollTo(0, 0); },
  kick: () => { const b = xiBad(A.G); if (b.length) { A.tab.pre = 'team'; render(); toast(esc(b[0].t)); return; } startLive(false); },
  play: () => { const L = A.live; L.paused = !L.paused; L.stop = ''; if (L.stage === 'pre') L.stage = 'play'; if (!L.paused && L.tab === 'plan') L.tab = 'feed'; stopTimer(); render(); if (!L.paused) timer = setTimeout(tick, 250); },
  speed: (v) => { A.live.speed = v; A.pref('speed', v); render(); }, ltab: (v) => { A.live.tab = v; A.live.sub = null; if (v === 'plan' && !A.live.paused) { A.live.paused = true; A.live.stop = 'Paused while you make changes.'; stopTimer(); } render(); },
  toHt: () => runTo(46), toFt: async () => { const L = A.live; const was = L.paused; L.paused = true; stopTimer(); if (await ask('Skip to full time?', 'The rest of the match is played with your current tactics. You will not be able to make more changes.', 'Skip to full time')) runTo(200); else { L.paused = was; render(); if (!was) timer = setTimeout(tick, 200); } },
  'l-ment': (v) => { record('tac', 'ment', +v); render(); }, 'l-press': (v) => { record('tac', 'press', +v); render(); }, 'l-tempo': (v) => { record('tac', 'tempo', +v); render(); }, 'l-focus': (v) => { record('tac', 'focus', +v); render(); },
  lform: (v) => { record('form', v); render(); }, lauto: (v) => { record('auto', v === 'y'); render(); },
  subOut: (v) => { A.live.sub = A.live.sub === +v ? null : +v; render(); }, subIn: (v) => { const L = A.live, o = L.sub; if (!o) return; L.sub = null; if (record('sub', o, +v)) toast(`${esc(N(+v))} replaces ${esc(N(o))}.`); render(); },
  nextRound: () => { const G = A.G; A.live = null; playRound(G); A.saveNow(); A.screen = 'hub'; A.tab.main = G.over ? 'end' : 'hub'; render(); scrollTo(0, 0); A.afterRound?.(); },
});
const pickT = (e, l) => l[(e.m * 7 + (e.p || 0)) % l.length];
export function say(e, M) {
  const t = M.s[e.s], p = esc(N(e.p)), a = e.a ? esc(N(e.a)) : '', tn = esc(t?.name || ''), g = e.g ? esc(N(e.g)) : 'the goalkeeper';
  switch (e.t) {
    case 'goal': return (e.k === 'og' ? `Own goal! ${p} turns it into the wrong net and ${tn} benefit.` : e.k === 'pen' ? `Goal! ${p} scores the penalty for ${tn}.` : pickT(e, [`Goal for ${tn}! ${p} finishes${a ? ` after good work from ${a}` : ' on his own'}.`, `Goal! ${a ? `${a} picks out ${p}, who scores` : `${p} makes the chance himself and scores`} for ${tn}.`, `${p} scores for ${tn}!${a ? ` ${a} with the assist.` : ''}`])) + ` ${M.s[0].name && ''}${e.sc.join('–')}.`;
    case 'save': return e.k === 'pen' ? `Penalty saved! ${g} denies ${p}.` : e.x > .22 ? `Big chance! ${p} is through, but ${g} makes a superb save.` : pickT(e, [`${p} shoots, ${g} saves.`, `${a ? `${a} finds ${p}, but ` : `${p} tries his luck, but `}${g} is equal to it.`, `${g} holds a shot from ${p}.`]);
    case 'miss': return e.k === 'pen' ? `${p} misses the penalty!` : e.x > .22 ? `What a miss! ${p} should have scored for ${tn}.` : pickT(e, [`${p} shoots wide.`, `${a ? `${a} sets up ${p}, whose shot` : `A shot from ${p}`} is blocked.`, `${p} fires over the bar for ${tn}.`]);
    case 'yel': return `Yellow card for ${p} (${tn}).`; case 'red': return e.k === 'second' ? `Second yellow! ${p} is sent off. ${tn} are a player short.` : `Straight red card for ${p}! ${tn} are a player short.`;
    case 'inj': return `${p} is hurt and cannot continue for ${tn}.`; case 'sub': return `${tn} change: ${p} on, ${esc(N(e.o))} off.`; case 'ht': return `Half-time: ${esc(M.s[0].name)} ${e.sc.join('–')} ${esc(M.s[1].name)}.`;
    case 'tac': return `${tn} change their approach.`; case 'aitac': return e.k === 'push' ? `${tn} push more players forward.` : `${tn} drop deeper to protect the lead.`;
  } return '';
}
const mn = (m) => (m > 90 ? `90+${m - 90}` : m) + "'";
export const cmp = (l, a, b, s, f = (x) => x) => `<div class="cmp"><b class="num">${f(a)}</b><span>${l}</span><b class="num">${f(b)}</b><span class="br"><i class="${s === 0 ? 'me' : ''}" style="flex:${a || .02}"></i><i class="${s === 1 ? 'me' : ''}" style="flex:${b || .02}"></i></span></div>`;
function stats(M, s) { const [a, b] = M.s, p = Math.round(a.poss / Math.max(1, M.min)); return cmp('Possession', M.min ? p : 50, M.min ? 100 - p : 50, s, (x) => x + '%') + cmp('Expected goals', a.xg, b.xg, s, (x) => x.toFixed(2)) + cmp('Shots', a.shots, b.shots, s) + cmp('On target', a.sot, b.sot, s) + cmp('Corners', a.corners, b.corners, s) + cmp('Fouls', a.fouls, b.fouls, s) + cmp('Yellow cards', a.yc, b.yc, s); }
function plan(L) {
  const M = L.M, me = M.s[L.s], T = { ...me.tac }, left = 5 - me.subs;
  return `${tactics(T, 'l-')}<div class="grid" style="grid-template-columns:1fr 1fr;margin-top:14px"><label class="fld"><span>Formation</span>${sel('lform', Object.keys(FORMATIONS).map((f) => [f, f]), me.formation, 'Formation')}</label><div class="fld"><span>Subs by assistant</span>${seg('lauto', [['y', 'On'], ['n', 'Off']], me.autoSubs === false ? 'n' : 'y', 'Assistant makes substitutions')}</div></div>
  <h3 style="margin:18px 0 4px">Substitutions <span class="muted">${left} left</span></h3><p class="sm muted">${L.sub ? `Now choose who replaces <b>${esc(N(L.sub))}</b>.` : 'Choose who comes off.'}</p>
  <ul>${me.on.slice().sort((a, b) => a.i - b.i).map((o) => { const l = me.log.get(o.p.id); return `<li><button class="brow ${L.sub === o.p.id ? 'sel' : ''}" style="grid-template-columns:36px minmax(0,1fr) auto auto;background:none;border-width:1px 0 0;text-align:left;min-height:44px" ${act('subOut', o.p.id)} aria-pressed="${L.sub === o.p.id}" ${left ? '' : 'disabled'}><span class="ptag">${o.slot}</span><span class="b">${esc(o.p.n)}${l.g ? ` <span class="sm muted">${l.g} goal${l.g > 1 ? 's' : ''}</span>` : ''}${l.y ? ' <span class="sm warn">booked</span>' : ''}</span>${fitBar(Math.max(5, o.e))}${ovr(o.p.ovr)}</button></li>`; }).join('')}</ul>
  ${L.sub ? `<h3 style="margin:16px 0 4px">Bench</h3><ul>${me.bench.map((p) => [p, me.on.find((x) => x.p.id === L.sub)]).filter(([p, o]) => (p.pos[0] === 'GK') === (o.slot === 'GK') || (o.slot === 'GK')).sort(([a, o], [b]) => b.ovr * fit(b, o.slot) - a.ovr * fit(a, o.slot)).map(([p, o]) => { const f = fit(p, o.slot); return `<li><button class="brow" style="grid-template-columns:36px minmax(0,1fr) auto auto;background:none;border-width:1px 0 0;text-align:left;min-height:44px" ${act('subIn', p.id)}><span class="ptag">${p.pos[0]}</span><span class="b">${esc(p.n)}${f < .95 ? ` <span class="sm warn">out of position at ${o.slot}</span>` : ''}</span>${fitBar(p.fit)}${ovr(p.ovr)}</button></li>`; }).join('')}</ul>` : ''}`;
}
const feed = (L) => { const l = L.M.ev.slice().reverse(); return `<ol class="feed" aria-label="Commentary">${l.map((e) => `<li class="${e.t === 'goal' ? 'goal ' + (e.s === L.s ? '' : 'them') : ''}"><span class="mn num">${mn(e.m)}</span><span class="${['tac', 'aitac', 'sub'].includes(e.t) ? 'muted' : ''}">${say(e, L.M)}</span></li>`).join('') || `<li><span class="mn">0'</span><span>The teams are out at ${esc(A.G.clubs[L.f.h].std)}. ${esc(cname(L.f.h))} line up in a ${L.M.s[0].formation}, ${esc(cname(L.f.a))} in a ${L.M.s[1].formation}.</span></li>`}</ol>`; };
const scores = (L) => `<ul class="li">${L.others.map((x) => `<li class="fx" style="border-top:0;padding:4px 0"><span class="h ell">${nm2(x.f.h)}</span><span class="sc num">${x.M.score.join('–')}</span><span class="ell">${nm2(x.f.a)}</span></li>`).join('')}</ul>`;
const sideBox = (L, k) => (k === 'feed' ? `<div class="card"><h3>Commentary</h3>${feed(L)}</div>` : k === 'plan' ? `<div class="card"><h3>Tactics</h3>${plan(L)}</div>` : k === 'stats' ? `<div class="card"><h3>Match stats</h3>${stats(L.M, L.s)}</div>` : `<div class="card"><h3>Other matches</h3>${scores(L)}</div>`);
export function liveView() {
  const L = A.live, M = L.M; if (L.stage === 'end') return review(L.f, true);
  const pre = L.stage === 'pre', wide = innerWidth >= 900; const tabs = wide ? [['plan', 'Tactics and subs'], ['stats', 'Stats'], ['scores', 'Other matches']] : [['feed', 'Commentary'], ['plan', 'Tactics and subs'], ['stats', 'Stats'], ['scores', 'Other matches']]; const tab = wide && L.tab === 'feed' ? 'stats' : L.tab;
  const gl = (i) => M.ev.filter((e) => e.t === 'goal' && e.s === i).map((e) => `${esc(N(e.p))} ${mn(e.m)}${e.k === 'og' ? ' (og)' : e.k === 'pen' ? ' (pen)' : ''}`).join(', ');
  return `<div class="stack nobar"><div class="slab">${vsBar(L.f.h, L.f.a, `${M.score.join('–')}<small>${pre ? 'Ready' : M.min === 46 && L.paused ? 'HT' : mn(M.min)}</small>`)}<div class="clock"><i style="width:${Math.min(100, M.min / M.end * 100)}%"></i></div>
  ${gl(0) || gl(1) ? `<div class="pad sm" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:10px 14px"><span>${gl(0)}</span><span style="text-align:right">${gl(1)}</span></div>` : ''}
  <div class="ctl"><button class="btn p" ${act('play')} style="min-width:112px">${pre ? 'Start match' : L.paused ? 'Resume' : 'Pause'}</button>${seg('speed', [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']], L.speed, 'Match speed')}${M.min < 45 ? `<button class="btn" ${act('toHt')}>To half-time</button>` : `<button class="btn" ${act('toFt')}>To full time</button>`}</div></div>
  ${L.stop ? `<p class="note" role="status">${esc(L.stop)}</p>` : ''}
  <div class="${wide ? 'grid g2' : ''}">${wide ? sideBox(L, 'feed') : ''}<div><div class="tabs">${tabs.map(([k, l]) => `<button ${act('ltab', k)} ${tab === k ? 'aria-current="true"' : ''}>${l}</button>`).join('')}</div>${sideBox(L, tab)}</div></div></div>`;
}
// --- after the match -----------------------------------------------------
const rated = (G, f, i) => `<table><thead><tr><th class="t">${esc(cname(i ? f.a : f.h))}</th><th>Mins</th><th>Rating</th></tr></thead><tbody>${f.lu[i].map(([id, sl, min, rt, sub]) => { const ev = f.ev.filter((e) => (e[0] === 'goal' && e[3] === id && e[5] !== 'og' && e[2] === i)).length, as = f.ev.filter((e) => e[0] === 'goal' && e[4] === id).length, y = f.ev.some((e) => e[0] === 'yel' && e[3] === id), r = f.ev.some((e) => e[0] === 'red' && e[3] === id), o = f.ev.some((e) => e[0] === 'goal' && e[5] === 'og' && e[3] === id); return `<tr><td class="t" style="white-space:normal"><span class="sm muted">${sub ? 'Sub' : sl}</span> ${pbtn(G.players[id])}${f.mom === id ? ' <span class="sm warn">best player</span>' : ''}<span class="sm muted">${[ev && `${ev} goal${ev > 1 ? 's' : ''}`, as && `${as} assist${as > 1 ? 's' : ''}`, o && 'own goal', r ? 'sent off' : y && 'booked'].filter(Boolean).map((x) => ' · ' + x).join('')}</span></td><td>${min}</td><td class="b">${rt.toFixed(1)}</td></tr>`; }).join('')}</tbody></table>`;
export function report(f) {
  const G = A.G, s = f.h === YOU ? 0 : f.a === YOU ? 1 : -1; if (!f.ev) return `<div class="slab">${vsBar(f.h, f.a, f.sc.join('–'))}</div><p class="note" style="margin-top:14px">This is a real result from before your season started, so there is no match detail.</p>`;
  const g = (i) => f.ev.filter((e) => e[0] === 'goal' && e[2] === i).map((e) => `<li>${esc(N(e[3]))} ${e[1] > 90 ? '90+' + Math.round((e[1] - 90) * 100) : e[1]}'${e[5] === 'og' ? ' (og)' : e[5] === 'pen' ? ' (pen)' : ''}${e[4] && e[5] !== 'og' ? `<span class="muted"> assist ${esc(N(e[4]))}</span>` : ''}</li>`).join(''), t = f.st;
  return `<div class="slab">${vsBar(f.h, f.a, `${f.sc.join('–')}<small>FT</small>`)}${f.sc[0] + f.sc[1] ? `<div class="pad sm" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:10px 14px"><ul>${g(0)}</ul><ul style="text-align:right">${g(1)}</ul></div>` : ''}</div>
  <div class="card" style="margin-top:14px"><h3>Match stats</h3>${cmp('Possession', ...t.poss, s, (x) => x + '%')}${cmp('Expected goals', ...t.xg, s, (x) => x.toFixed(2))}${cmp('Shots', ...t.sh, s)}${cmp('On target', ...t.sot, s)}${cmp('Corners', ...t.co, s)}${cmp('Fouls', ...t.fo, s)}${cmp('Yellow cards', ...t.yc, s)}${t.rc[0] + t.rc[1] ? cmp('Red cards', ...t.rc, s) : ''}</div><div class="grid g2" style="margin-top:14px"><div class="card">${rated(G, f, 0)}</div><div class="card">${rated(G, f, 1)}</div></div>`;
}
export const revBox = (v) => `<div class="grid g3"><div class="card"><h3>What worked</h3>${v.good.length ? ticks(v.good, true) : '<p class="muted">Not much today.</p>'}</div><div class="card"><h3>What did not</h3>${v.bad.length ? ticks(v.bad, false) : '<p class="muted">No real problems.</p>'}</div><div class="card"><h3>For next time</h3>${ticks(v.next, null)}</div></div>`;
export function review(f, end) { const v = f.rev, w = v.res === 'W' ? 'You won' : v.res === 'D' ? 'Honours even' : 'You lost'; return `<div class="stack nobar"><h1>${w}</h1>${revBox(v)}${report(f)}${end ? `<div class="bar"><span class="sm muted">Your next line-up and tactics are up to you.</span><button class="btn p" ${act('nextRound')}>Continue</button></div>` : ''}</div>`; }
on({ report: (i) => { const f = A.G.fx[+i]; if (!f.sc) return; dialog(`Matchday ${f.r}`, f.rev ? `<div class="stack">${revBox(f.rev).replace('grid g3', 'grid')}${report(f)}</div>` : report(f)); } });
