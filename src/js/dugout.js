// The manager's view: tactics board, touchline decisions, influence, game plan, skills and one-to-one chats.
import { A, on, act, esc, render, dialog, closeDialog, toast, ovr, pface } from './ui.js';
import { YOU } from './season.js';
import { FORMATIONS, fit } from './team.js';
import {
  PLANS,
  ROLES,
  PREP,
  PERKS,
  GROUPS,
  NAMES,
  level,
  familiarity,
  reasons,
  outlook,
  planWorth,
  changes,
  tname,
} from './control.js';
import { tactics, fitBar } from './editor.js';
import { trait, traitName, TRAITS } from './traits.js';
import { kits } from './highlight.js';
import { hash } from './rng.js';
import { mn } from './viz.js';
import { aimBox } from './setview.js';
import { spotName } from './setplay.js';
export const sgn = (v, d = 2) => `${+v.toFixed(d) === 0 ? '' : v > 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}`;
const tone = (v) => (v > 0.03 ? 'good' : v < -0.03 ? 'bad' : 'muted');
export const MAXROLES = 4;
/** Which preset, if any, matches the current settings. */
export const activePlan = (t) =>
  Object.keys(PLANS).find((k) => Object.entries(PLANS[k][2]).every(([a, b]) => t[a] === b));
export const presets = (t, a) => {
  const k = activePlan(t);
  const near =
    !k && Object.keys(PLANS).find((q) => Object.entries(PLANS[q][2]).filter(([a, b]) => t[a] === b).length >= 3);
  return `<div class="plans" role="group" aria-label="Ready-made plans">${Object.entries(PLANS)
    .map(([id, p]) => `<button ${act(a, id)} aria-pressed="${k === id}">${p[0]}</button>`)
    .join(
      '',
    )}</div><p class="sm muted plansay">${k ? PLANS[k][1] : near ? `${PLANS[near][0]}, with your own changes.` : 'Your own plan.'}</p>`;
};
const why = (l) =>
  `<ul class="why">${l.map((e) => `<li><b class="num ${e.v > 0 ? 'good' : 'bad'}">${sgn(e.v)}</b><span>${esc(e.t)}</span></li>`).join('')}</ul>`;
/** What the plan is worth, and why. All numbers come from the match engine. */
export const worthBox = (x, y, home, q, see) => {
  const w = planWorth(x, y, home);
  const g = (q.x + q.y) / 2;
  const b = see && changes(x, y, home)[0];
  return `<div class="worth"><b class="num ${tone(w)}">${sgn(w)}</b><span>goals a match, compared with standard settings</span></div>${why(reasons(q, 6).map((e) => ({ ...e, v: e.v * g })))}${b && b.d > 0.04 ? `<p class="note" style="margin-top:12px">Your analyst suggests <b>${NAMES[b.k][0].toLowerCase()}: ${tname(b.k, b.v).toLowerCase()}</b> (about ${sgn(b.d)}).</p>` : ''}`;
};
/** The scouts' plan for this opponent, setting by setting, and whether yours matches it. */
export const adviceBox = (adv, t, tips) => {
  const hit = adv.filter((e) => t[e.k] === e.v).length;
  return `<div class="card"><div class="hd"><h3>What your scouts suggest</h3>${adv.length ? `${hit < adv.length ? `<button class="btn sml p" ${act('allAdv', adv.map((e) => e.k + e.v).join())}>Use all of it</button>` : '<span class="sm b good">All in your plan</span>'}` : ''}</div>${
    adv.length
      ? `<ul class="adv">${adv
          .map((e) => {
            const on2 = t[e.k] === e.v;
            return `<li class="${on2 ? 'on' : ''}"><span><b>${NAMES[e.k][0]}: ${tname(e.k, e.v).toLowerCase()}</b>${e.why ? `<small>${esc(e.why)}</small>` : ''}</span>${on2 ? '<span class="sm b good">In your plan</span>' : `<button class="btn sml" ${act(e.k, e.v)} aria-label="Use ${NAMES[e.k][0].toLowerCase()} ${tname(e.k, e.v).toLowerCase()}">Use</button>`}</li>`;
          })
          .join('')}</ul>`
      : '<p>No obvious weakness. Play to your own strengths.</p>'
  }${tips.map((x) => `<p class="sm" style="margin-top:8px">${esc(x)}</p>`).join('')}</div>`;
};
export const inflBox = (inf) => {
  const m = Math.max(0.3, ...Object.values(inf).map(Math.abs));
  return `<div class="ibx">${Object.entries(GROUPS)
    .map(([k, t]) => {
      const v = inf[k] || 0;
      const w = (Math.abs(v) / m) * 50;
      return `<div><span>${t}</span><span class="ib"><i class="${v >= 0 ? '' : 'neg'}" style="left:${v >= 0 ? 50 : 50 - w}%;width:${w}%"></i></span><b class="num ${tone(v)}">${sgn(v)}</b></div>`;
    })
    .join(
      '',
    )}</div><p class="sm muted" style="margin-top:10px">In goals, compared with standard settings and average decisions. How good your players are is left out.</p>`;
};
// --- touchline decisions ------------------------------------------------------------
const mk = (n, x, y) =>
  `<g class="mk" ${act('call', n - 1)}><circle cx="${x}" cy="${y}" r="7" fill="transparent"/><circle cx="${x}" cy="${y}" r="4.3" fill="#fff" stroke="#161616" stroke-width=".7"/><text x="${x}" y="${y + 2.1}">${n}</text></g>`;
/** A small map of the situation, with the options marked where they would happen. */
export function scene(L) {
  const q = L.M.pend.mom;
  const ours = q.side === L.s;
  const G = A.G;
  const k = kits(G.clubs[L.f.h], G.clubs[L.f.a]);
  const at = k[q.side];
  const df = k[1 - q.side];
  const r = (i) => (hash(L.M.min, q.title, i) % 1000) / 1000;
  const P = (x, y) => [x, 6 + (y / 52) * (q.scene === 'long' ? 60 : 95)];
  if (q.scene === 'pen') {
    return `<svg class="scn" viewBox="0 0 100 62" aria-hidden="true"><rect width="100" height="62" fill="#1f6341"/><rect width="100" height="12" fill="#0b1018"/><g stroke="#fff" stroke-opacity=".28" stroke-width=".25">${Array.from({ length: 15 }, (_, i) => `<path d="M${22 + i * 4} 10V40"/>`).join('')}${Array.from({ length: 8 }, (_, i) => `<path d="M20 ${10 + i * 4}H80"/>`).join('')}</g><path d="M20 40V10H80V40" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M0 40H100" stroke="#fff" stroke-width=".7"/><g transform="translate(50 40)"><path d="M-3 -10V0M3 -10V0" stroke="#1b1f2a" stroke-width="3"/><path d="M-5 -20H5L4 -9H-4Z" fill="#c7f464"/><path d="M-5 -19L-10 -12M5 -19L10 -12" stroke="#c7f464" stroke-width="2.4"/><circle cy="-23" r="3" fill="#c99b78"/></g><circle cx="50" cy="55" r="1.8" fill="#fff"/>${ours ? '' : q.opts.map((_, i) => mk(i + 1, [30, 50, 70][i], i === 1 ? 14.5 : 26)).join('')}</svg>`;
  }
  const shots = q.opts.map((o) => o.eff.shot || null);
  const a0 = (shots.find((o) => o?.at.k === q.scene) || shots.find(Boolean))?.at;
  const ball =
    q.scene === 'corner'
      ? [a0.ax, 0.6]
      : q.scene === 'fk'
        ? [shots[0].at.x, shots[0].at.y]
        : q.scene === 'long'
          ? [a0.x, a0.y]
          : ours
            ? [50, 37]
            : [47, 31];
  const dot = (x, y, c) => `<circle cx="${x}" cy="${y}" r="2.1" fill="${c.f}" stroke="${c.r}" stroke-width=".9"/>`;
  const A2 = [];
  const D2 = [];
  if (q.scene === 'long') {
    D2.push([38, 15], [47, 14], [57, 15], [66, 17], [44, 24], [58, 24]);
    A2.push([36, 21], [62, 18]);
  } else if (q.scene === 'break') {
    D2.push([44, 24], [57, 25], [72, 33]);
    A2.push([33, 32], [58, 35]);
  } else {
    for (let i = 0; i < 7; i++) D2.push([36 + r(i) * 28, 4 + r(i + 9) * 9]);
    for (let i = 0; i < 5; i++) A2.push([36 + r(i + 20) * 28, 6 + r(i + 30) * 11]);
    if (q.scene === 'fk') {
      const [bx, by] = ball;
      for (let i = 0; i < 4; i++) D2.push([bx + (50 - bx) * 0.42 + (i - 1.5) * 3.1, by - 9]);
    }
  }
  const bp = P(...ball);
  return `<svg class="scn" viewBox="0 0 100 74" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><rect width="100" height="74" fill="#1f6341"/>${[0, 1, 2, 3].map((i) => `<rect y="${6 + i * 20}" width="100" height="10" fill="#24704a"/>`).join('')}<g fill="none" stroke="#fff" stroke-opacity=".7" stroke-width=".5"><path d="M0 6H100M20.4 6V${q.scene === 'long' ? 25 : 36}H79.6V6M36.5 6V${q.scene === 'long' ? 12.4 : 16}H63.5V6${q.scene === 'long' ? 'M39 25a13 6 0 0 0 22 0' : 'M39 36a13 8 0 0 0 22 0'}"/></g><rect x="44.6" y="2" width="10.8" height="4" fill="#fff" fill-opacity=".25" stroke="#fff" stroke-width=".8"/>${dot(50, 7.5, { f: '#c7f464', r: '#1b1f2a' })}${D2.map(([x, y]) => dot(...P(x, y), df)).join('')}${A2.map(([x, y]) => dot(...P(x, y), at)).join('')}${
    ours
      ? shots
          .map((o, i) => {
            if (!o) return '';
            const [x, y] = P(o.at.x, Math.max(o.at.y, 5));
            const own = (q.scene === 'fk' || q.scene === 'long') && !i;
            return `${own ? '' : `<path d="M${bp[0]} ${bp[1]}L${x} ${y}" stroke="#fff" stroke-width=".7" stroke-dasharray="2 1.6"/>`}${own ? `${q.scene === 'long' ? `<path d="M${bp[0]} ${bp[1]}L50 7" stroke="#ffd84a" stroke-width=".9" stroke-dasharray="2 1.6"/>` : ''}${mk(1, x + 8, Math.min(y, q.scene === 'long' ? 46 : 44))}` : mk(i + 1, x, y)}`;
          })
          .join('')
      : ''
  }<circle cx="${bp[0]}" cy="${bp[1]}" r="1.3" fill="#fff" stroke="#10151f" stroke-width=".4"/></svg>`;
}
export function decision(L) {
  const q = L.M.pend.mom;
  if (L.aim && q.opts[L.aim.k]?.aim) return aimBox(L);
  const i = L.s;
  const see = L.M.mg.see;
  const pc = (x) => Math.round(x * 100);
  const odds = (o) => {
    const e = o.eff;
    if (e.pen) {
      return `${pc(e.pen.s === i ? e.pen.x : 1 - e.pen.x)}% ${e.pen.s === i ? 'to score' : 'to keep it out'}`;
    }
    if (e.shot) {
      return e.shot.s === i
        ? `${pc(e.shot.x)}% to score`
        : `${pc(1 - e.shot.x)}% to keep it out${e.then ? `, then ${pc(e.then.shot.x)}% to score yourself` : ''}`;
    }
    return `about ${sgn(e.val || 0)} goals`;
  };
  return `<div class="dec" role="alertdialog" aria-modal="true" aria-label="Your decision: ${esc(q.title)}" tabindex="-1"><div class="dtop"><b>Your decision</b><span class="num">${mn(L.M.min)} · ${L.M.score.join('–')}</span></div>${q.board ? '' : `<div class="scw">${scene(L)}</div>`}<div class="dbody">${q.p && A.G.players[q.p] ? `<div class="who2">${pface(A.G.players[q.p])}<h2>${esc(q.title)}</h2></div>` : `<h2>${esc(q.title)}</h2>`}<p>${esc(q.say)}</p><p class="hint">${esc(q.hint)}</p><div class="dop">${q.opts.map((o, k) => `<button ${act('call', k)}><i>${k + 1}</i><span><b>${esc(o.t)}</b><small>${esc(o.d)}${see ? ` · ${odds(o)}` : ''}${o.aim ? '. You choose where he aims' : ''}</small></span></button>`).join('')}</div><button class="lnk" ${act('call', 'auto')}>Leave it to your assistant</button></div></div>`;
}
const GR = [
  ['Wrong call', 'err'],
  ['Fair call', ''],
  ['Right call', 'ok'],
];
const RS = {
  goal: 'It ended in a goal.',
  save: 'The goalkeeper saved it.',
  block: 'It was blocked.',
  wide: 'It went wide.',
  over: 'It went over the bar.',
  post: 'It hit the post.',
};
const aimSaid = (c) =>
  `You asked for the ${spotName(...c.aim)}${c.off < 0.35 ? ' and he put it right there' : c.off < 1 ? `, and he was ${c.off} metres away from it` : `, but he missed that by ${c.off} metres`}. `;
export const verdict = (c) =>
  `<p class="note ${GR[c.g][1]}" role="status"><b>${GR[c.g][0]}:</b> ${esc(c.o)}. ${c.aim ? aimSaid(c) : ''}${c.r ? RS[c.r] : ''} ${c.g < 2 ? `Better was: ${esc(c.b)}.` : ''}</p>`;
export const callList = (l) =>
  `<ul class="li">${l.map((c) => `<li class="row"><span class="mn2 num">${mn(c.m)}</span><span class="grow"><b>${esc(c.t)}</b><br><span class="sm muted">${c.au ? 'Assistant: ' : ''}${esc(c.o)}${c.g < 2 ? `. Better: ${esc(c.b)}` : ''}</span></span><span class="sm ${['bad', 'muted', 'good'][c.g]}">${['Wrong', 'Fair', 'Right'][c.g]}</span></li>`).join('')}</ul>`;
export const mgReview = (f) =>
  f.mg
    ? `<div class="grid g2"><div class="card"><div class="hd"><h3>Your influence</h3><b class="big num ${tone(f.mg.tot)}">${sgn(f.mg.tot)}</b></div>${inflBox(f.mg.inf)}</div><div class="card"><div class="hd"><h3>Your decisions</h3><span class="muted">+${f.mg.xp} experience</span></div>${f.mg.calls.length ? callList(f.mg.calls) : '<p class="muted">No big decisions today.</p>'}</div></div>`
    : '';
/** One player during a match: his state, an instruction for him, or a substitution. */
export function playerBox(L, id) {
  const M = L.M;
  const me = M.s[L.s];
  const o = me.on.find((x) => x.p.id === id);
  const l = me.log.get(id);
  const cur = me.roles?.[id];
  const n = Object.keys(me.roles || {}).filter((x) => me.on.some((z) => z.p.id === +x)).length;
  const V = M.mg ? M.views() : null;
  const home = L.s === 0;
  const w = (r) => {
    const ro = { ...me.roles };
    delete ro[id];
    const f = (roles) => {
      const q = outlook({ ...V[L.s], roles }, V[1 - L.s], home);
      return q.x - q.y;
    };
    return f({ ...ro, [id]: r }) - f(ro);
  };
  const subs =
    me.subs < 5
      ? me.bench
          .filter((p) => (p.pos[0] === 'GK') === (o.slot === 'GK'))
          .sort((a, b) => b.ovr * fit(b, o.slot) - a.ovr * fit(a, o.slot))
          .slice(0, 5)
      : [];
  return `<div class="row">${pface(o.p, 'face')}<div class="grow"><b>${o.slot}</b> <span class="muted">${[`${Math.round(o.e)}% energy`, l.g && `${l.g} goal${l.g > 1 ? 's' : ''}`, l.y && 'on a yellow card'].filter(Boolean).join(', ')}</span></div>${ovr(o.p.ovr)}</div>${trait(o.p) ? `<p class="sm" style="margin-top:10px"><span class="trait">${traitName(o.p)}</span> ${TRAITS[trait(o.p)][1]}</p>` : ''}
  ${
    V && o.slot !== 'GK'
      ? `<h3 style="margin:18px 0 8px">Instruction <span class="muted sm">${n} of ${MAXROLES} used</span></h3><div class="rls">${Object.entries(
          ROLES,
        )
          .filter(([, r]) => r[2].includes(o.slot))
          .map(([k, r]) => {
            const v = w(k);
            return `<button ${act('lrole', cur === k ? '' : k)} data-k="${id}" aria-pressed="${cur === k}" ${!cur && n >= MAXROLES ? 'disabled' : ''}><b>${r[0]}</b><small>${r[1]}</small><span class="num ${tone(v)}">${sgn(v)}</span></button>`;
          })
          .join('')}</div>`
      : ''
  }
  <h3 style="margin:18px 0 4px">Replace him <span class="muted sm">${5 - me.subs} left</span></h3>${subs.length ? `<ul>${subs.map((p) => `<li><button class="brow" style="grid-template-columns:36px minmax(0,1fr) auto auto;background:none;border-width:1px 0 0;text-align:left;min-height:46px" ${act('lsub', p.id)} data-k="${id}"><span class="ptag">${p.pos[0]}</span><span class="b">${esc(p.n)}${trait(p) === 'sub' ? ' <span class="trait">Super sub</span>' : ''}${fit(p, o.slot) < 0.95 ? ' <span class="sm warn">out of position</span>' : ''}</span>${fitBar(p.fit)}${ovr(p.ovr)}</button></li>`).join('')}</ul>` : '<p class="muted">No changes available.</p>'}`;
}
// --- before the match ------------------------------------------------------------
export const famBox = (G, T, extra = 0) => {
  const v = Math.min(100, familiarity(G.mg, T.formation, T.tac) + extra);
  return `<div class="att"><span>Know the plan</span><span class="meter"><i class="${v < 45 ? 'over' : ''}" style="width:${v}%"></i></span><b class="num">${v}%</b></div><p class="sm muted" style="margin-top:6px">${v < 45 ? 'New to them, so it will cost you at first.' : v < 72 ? 'Still learning it. It gets better every match.' : 'They know it inside out.'}</p>`;
};
export const prepBox = (G) =>
  `<div class="preps">${Object.entries(PREP)
    .map(
      ([k, p]) =>
        `<button class="choice" ${act('prepFor', k)} aria-pressed="${G.mg.prep === k}"><b>${p[0]}</b><span class="sm muted">${p[1]}</span></button>`,
    )
    .join('')}</div>`;
export const planBox = (T, adv = []) =>
  `${presets(T.tac, 'plan')}${tactics(T.tac, '', Object.fromEntries(adv.map((e) => [e.k, e.v])))}${adv.length ? '<p class="sm muted mkkey">What your scouts suggest</p>' : ''}`;
/** Instructions for named players, on the Team page. Nothing to show while a new club is being set up. */
export function roleBox(T, m, sel) {
  if (!T.roles) return '';
  const xi = T.xi.map((x, i) => [m.get(x), FORMATIONS[T.formation][i].p]).filter(([p, s]) => p && s !== 'GK');
  const has = xi.filter(([p]) => T.roles[p.id]);
  const z = xi.find(([p]) => p.id === sel) || null;
  const n = has.length;
  return `<div class="card"><h3>Player instructions <span class="muted sm">${n} of ${MAXROLES}</span></h3>${
    z
      ? `<p style="margin-bottom:8px"><b>${esc(z[0].n)}</b>, ${z[1]}</p><div class="rls">${Object.entries(ROLES)
          .filter(([, r]) => r[2].includes(z[1]))
          .map(
            ([k, r]) =>
              `<button ${act('role', T.roles[z[0].id] === k ? '' : k)} data-k="${z[0].id}" aria-pressed="${T.roles[z[0].id] === k}" ${!T.roles[z[0].id] && n >= MAXROLES ? 'disabled' : ''}><b>${r[0]}</b><small>${r[1]}</small></button>`,
          )
          .join('')}</div>`
      : '<p class="muted">Tap a player on the pitch to give him an instruction.</p>'
  }${has.length ? `<ul class="li" style="margin-top:12px">${has.map(([p]) => `<li class="row"><span class="grow"><b>${esc(p.n)}</b>: ${ROLES[T.roles[p.id]][0].toLowerCase()}</span><button class="btn sml" ${act('role', '')} data-k="${p.id}">Remove</button></li>`).join('')}</ul>` : ''}</div>`;
}
on({
  role: (v, el) => {
    const T = A.G.clubs[YOU];
    const id = +el.dataset.k;
    if (v) T.roles[id] = v;
    else delete T.roles[id];
    A.save();
    render();
  },
  plan: (v) => {
    Object.assign(A.G.clubs[YOU].tac, PLANS[v][2]);
    A.save();
    render();
  },
  allAdv: (v) => {
    for (const x of v.split(',')) A.G.clubs[YOU].tac[x.slice(0, -1)] = +x.slice(-1);
    A.save();
    render();
  },
  prepFor: (v) => {
    A.G.mg.prep = v;
    A.save();
    render();
  },
});
// --- manager ------------------------------------------------------------
export function mgrCard(G) {
  const mg = G.mg;
  const l = level(mg);
  const left = Object.keys(PERKS).filter((k) => !mg.perks.includes(k));
  return `<div class="card"><div class="hd"><h3>${esc(!G.clubs[YOU].mgr || G.clubs[YOU].mgr === 'You' ? 'Manager' : G.clubs[YOU].mgr)}</h3><b>Level ${l.l}</b></div><div class="att"><span>Experience</span><span class="meter"><i style="width:${(l.x / l.need) * 100}%"></i></span><b class="num">${l.x}</b></div>${mg.n ? `<p style="margin-top:12px"><span class="sm muted">Your choices this season</span><br><b class="num ${tone(mg.tot)}">${sgn(mg.tot, 1)} goals</b> over ${mg.n} match${mg.n > 1 ? 'es' : ''}</p>` : '<p class="sm muted" style="margin-top:10px">Good decisions and results earn experience. Each level gives you a new skill.</p>'}${mg.perks.length ? `<p style="margin-top:10px"><span class="sm muted">Skills</span><br>${mg.perks.map((k) => PERKS[k][0]).join(', ')}</p>` : ''}${l.free > 0 && left.length ? `<button class="btn p" style="width:100%;margin-top:14px" ${act('perks')}>Choose a new skill</button>` : ''}<div style="margin-top:14px">${famBox(G, G.clubs[YOU])}</div></div>`;
}
on({
  perks: () => {
    const mg = A.G.mg;
    dialog(
      'Choose a skill',
      `<div class="preps">${Object.entries(PERKS)
        .filter(([k]) => !mg.perks.includes(k))
        .map(
          ([k, p]) =>
            `<button class="choice" ${act('perk', k)}><b>${p[0]}</b><span class="sm muted">${p[1]}</span></button>`,
        )
        .join('')}</div>`,
    );
  },
  perk: (k) => {
    const mg = A.G.mg;
    if (level(mg).free < 1 || mg.perks.includes(k)) return;
    mg.perks.push(k);
    A.save();
    closeDialog();
    render();
    toast(`New skill: ${PERKS[k][0]}.`);
  },
});
// --- a word in private: two a matchday ----------------------------------------
const TYPE = [
  ['needs confidence', 'He plays best when he feels trusted.'],
  ['likes a challenge', 'He plays best with something to prove.'],
  ['is level-headed', 'Little gets to him, good or bad.'],
];
const typ = (p) => hash('char', p.id) % 3;
const left = (G) => 2 - (G.mg.chat?.r === G.round ? G.mg.chat.n : 0);
A.playerTalk = (p) => {
  const G = A.G;
  const know = G.mg.know?.[p.id];
  const n = left(G);
  return `<div class="card" style="margin-top:14px"><h3>Have a word</h3><p class="sm muted">${know ? `${esc(p.n)} ${TYPE[typ(p)][0]}. ${TYPE[typ(p)][1]}` : 'You do not know him well yet. Listen first to find out what drives him.'}</p><div class="row wrap" style="margin-top:10px">${[
    ['listen', 'Listen'],
    ['praise', 'Praise him'],
    ['push', 'Challenge him'],
  ]
    .map(
      ([k, t]) =>
        `<button class="btn sml" ${act('word', k)} data-k="${p.id}" ${n > 0 && !G.live ? '' : 'disabled'}>${t}</button>`,
    )
    .join(
      '',
    )}</div><p class="sm muted" style="margin-top:8px">${G.live ? 'Not while a match is on.' : `${n} of 2 chats left this matchday.`}</p></div>`;
};
on({
  word: (k, el) => {
    const G = A.G;
    const p = G.players[+el.dataset.k];
    const t = typ(p);
    const mg = G.mg;
    if (left(G) < 1 || p.c !== YOU) return;
    mg.chat = { r: G.round, n: 3 - left(G) };
    (mg.know ||= {})[p.id] = 1;
    const [m, f, say] =
      k === 'listen'
        ? p.mor < 50
          ? [11, 0, 'was glad somebody asked. He feels better.']
          : [3, 0, `${TYPE[t][0]}. Good to know.`]
        : k === 'praise'
          ? [
              [8, 0.3, 'needed to hear that.'],
              [1, -0.1, 'shrugs. He wants to be pushed, not patted on the back.'],
              [4, 0.1, 'nods and gets on with it.'],
            ][t]
          : [
              [-8, -0.3, 'takes it badly. His head drops.'],
              [3, 0.5, 'wants to prove you right.'],
              [0, 0.25, 'says fair enough, and trains harder.'],
            ][t];
    p.mor = Math.max(5, Math.min(100, Math.round((p.mor ?? 65) + m)));
    p.form = +Math.max(-2, Math.min(2, (p.form || 0) + f)).toFixed(2);
    A.save();
    closeDialog();
    render();
    toast(`<span><b>${esc(p.n)}</b> ${say}</span>`, 4200);
  },
});
