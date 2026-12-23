// New game: five steps from choosing a club to picking a team.
import { A, on, act, esc, render, seg, ovr, money, natAge, pbtn, ticks, toast, ic, ask, $ } from './ui.js';
import { badge, clubBadge, SHAPES, PATTERNS, EMBLEMS } from './badge.js';
import {
  squadIssues,
  protectedReason,
  counts,
  GROUP,
  POS,
  POS_NAME,
  autoPick,
  bestFormation,
  teamRating,
  xiIssues,
} from './team.js';
import { editor, autoTeam, cleanTeam, E } from './editor.js';
import { sortTable, newGame } from './season.js';
import { put, del } from './store.js';
import { PLAYABLE, LEAGUES, leagueData, everyone, leagueList, reach } from './world.js';
// The division you start in. Everything on these pages follows from it.
let D;
let RT;
let P;
let by;
/** What a new club of your own can spend: [least, most, step, usual], in millions. */
const FUNDS = { pl: [100, 1500, 25, 600], ch: [20, 400, 10, 120], l1: [5, 100, 5, 25] };
function use(k = 'pl') {
  if (D && (D.div || 'pl') === k) return;
  D = leagueData(k);
  RT = realTable();
  ({ players: P, by } = everyone());
}
const matches = () => 2 * D.clubs.length - 2;
const short = (c) => c.short || c.id;
export const blankDraft = (kind = 'swap') => ({
  kind,
  div: 'pl',
  lift: 0,
  step: 0,
  removed: null,
  club: {
    name: '',
    short: '',
    c1: '#f2602b',
    c2: '#14213d',
    std: '',
    mgr: '',
    badge: { shape: 'shield', pattern: 'sash', emblem: 'star', c3: '#ffffff', text: '' },
  },
  start: 'md1',
  inherit: true,
  mode: 'budget',
  budget: 600,
  squad: [],
  team: {
    formation: '4-3-3',
    xi: Array(11).fill(null),
    bench: [],
    cap: null,
    pen: null,
    tac: { ment: 0, press: 1, tempo: 1, focus: 1 },
  },
  seed: '',
});
const F = { q: '', pos: '', lg: '', club: '', min: 0, age: 0, val: 0, sort: 'ovr', n: 40, view: 'market' };
let t;
const saveDraft = () => {
  clearTimeout(t);
  t = setTimeout(() => put('draft', A.draft), 250);
};
const d = () => A.draft;
const spent = () => d().squad.reduce((s, x) => s + P.get(x).val, 0);
const left = () => +(d().budget - spent()).toFixed(1);
const remaining = (c) => by[c].filter((p) => !d().squad.includes(p.id));
const why = (p) => {
  if (d().squad.length >= 25) return 'Your squad is full (25)';
  if (d().mode === 'budget' && p.val > left() + 1e-6) return 'Over budget';
  if (d().mode === 'budget' && p.ovr > reach(d().div || 'pl')) return 'Wants to play at a higher level';
  if (p.c !== d().removed) {
    const w = protectedReason(remaining(p.c), p);
    if (w) return 'Protected: ' + w;
  }
  return '';
};
const STEPS = ['Club out', 'Your club', 'Start point', 'Squad', 'Team'];
const take = () => d().kind === 'take';
const path = () => (take() ? [0, 2] : [0, 1, 2, 3, 4]);
const nextStep = (s) => path()[path().indexOf(s) + 1];
const label = (s) => (take() ? ['Your club', '', 'Start point'][s] : STEPS[s]);
export function problems(step) {
  const x = d();
  use(x.div);
  const o = [];
  if (step === 0 && !x.removed) o.push(take() ? 'Choose a club to manage.' : 'Choose a club to remove.');
  if (step === 1) {
    if (x.club.name.trim().length < 2) o.push('Give your club a name.');
    if (!/^[\p{L}\p{N}]{2,4}$/u.test(x.club.short)) o.push('The short name needs 2 to 4 letters or numbers.');
    else if (D.clubs.some((c) => short(c) === x.club.short.toUpperCase() && c.id !== x.removed)) {
      o.push('Another club already uses that short name.');
    }
    if (!x.club.std.trim()) o.push('Name your stadium.');
  }
  if (step === 3) {
    squadIssues(x.squad.map((i) => P.get(i)))
      .filter((i) => i.hard)
      .forEach((i) => o.push(i.t));
    if (x.mode === 'budget' && left() < 0) o.push(`You are ${money(-left())} over budget.`);
  }
  if (step === 4) {
    xiIssues(
      x.team.xi.map((i) => P.get(i)),
      x.team.formation,
    )
      .filter((i) => i.hard)
      .forEach((i) => o.push(i.t));
  }
  return o;
}
const firstBad = (upto) => {
  for (const i of path()) if (i < upto && problems(i).length) return i;
  return -1;
};
function go(s) {
  const b = firstBad(s);
  if (b >= 0) {
    d().step = b;
    toast(esc(problems(b)[0]));
  } else {
    if (s >= 4 && d().step < 4) {
      cleanTeam(
        d().team,
        d().squad.map((i) => P.get(i)),
      );
      if (d().team.xi.some((x) => !x)) {
        d().team.formation = bestFormation(d().squad.map((i) => P.get(i)));
        autoTeam(
          d().team,
          d().squad.map((i) => P.get(i)),
        );
      }
    }
    d().step = s;
  }
  E.sel = null;
  saveDraft();
  render();
  scrollTo(0, 0);
}
on({
  step: (v) => go(+v),
  next: () => {
    const p = problems(d().step);
    if (p.length) {
      toast(esc(p[0]));
      return;
    }
    const n = nextStep(d().step);
    if (n !== undefined) go(n);
    else kickoff();
  },
  lift: (v) => {
    d().lift = +v;
    saveDraft();
    render();
  },
  back: () => (d().step ? go(path()[path().indexOf(d().step) - 1]) : ((A.screen = 'home'), render())),
  sdiv: (v) => {
    if (v === d().div) return;
    d().div = v;
    d().removed = null;
    d().budget = FUNDS[v][3];
    F.lg = F.club = '';
    saveDraft();
    render();
  },
  rem: (v) => {
    d().removed = v;
    saveDraft();
    render();
  },
  cl: (v, el) => {
    const k = el.dataset.k;
    const val = k === 'short' ? el.value.toUpperCase() : el.value;
    d().club[k] = val;
    saveDraft();
    prev();
  },
  clc: (v, el) => {
    const k = el.dataset.k;
    if (k === 'c3') d().club.badge.c3 = v;
    else d().club[k] = v;
    saveDraft();
    prev();
  },
  bs: (v, el) => {
    d().club.badge[el.dataset.k] = v;
    saveDraft();
    render();
  },
  btx: (v) => {
    d().club.badge.text = v.toUpperCase();
    saveDraft();
    prev();
  },
  start: (v) => {
    d().start = v;
    saveDraft();
    render();
  },
  inh: (v) => {
    d().inherit = v === 'y';
    saveDraft();
    render();
  },
  seed: (v) => {
    d().seed = v;
    saveDraft();
  },
  mode: (v) => {
    d().mode = v;
    saveDraft();
    render();
  },
  bud: (v) => {
    d().budget = +v;
    saveDraft();
    render();
  },
  add: (v) => {
    const p = P.get(+v);
    const w = why(p);
    if (w) return toast(esc(w));
    d().squad.push(p.id);
    saveDraft();
    render();
  },
  rmv: (v) => {
    d().squad = d().squad.filter((x) => x !== +v);
    cleanTeam(
      d().team,
      d().squad.map((i) => P.get(i)),
    );
    saveDraft();
    render();
  },
  fq: (v) => {
    F.q = v;
    F.n = 40;
    list();
  },
  ff: (v, el) => {
    const k = el.dataset.k;
    F[k] = ['min', 'age', 'val'].includes(k) ? +v : v;
    F.n = 40;
    if (k === 'lg') {
      F.club = '';
      render();
    } else list();
  },
  more: () => {
    F.n += 60;
    list();
  },
  sv: (v) => {
    F.view = v;
    render();
  },
  clearsq: async () => {
    if (await ask('Empty your squad?', 'This removes all the players you have picked.', 'Empty squad', true)) {
      d().squad = [];
      d().team.xi = Array(11).fill(null);
      d().team.bench = [];
      saveDraft();
      render();
    }
  },
  fill,
});
function prev() {
  const e = $('#prev');
  if (e) e.innerHTML = preview();
}
/** Complete the squad sensibly within whatever budget is left. */
function fill() {
  const plan = [
    'GK',
    'CB',
    'ST',
    'CM',
    'RB',
    'LB',
    'DM',
    'RW',
    'LW',
    'CB',
    'CM',
    'GK',
    'AM',
    'ST',
    'CB',
    'RB',
    'LB',
    'DM',
    'RW',
    'LW',
    'CM',
    'CB',
    'AM',
  ];
  const todo = plan.slice();
  let n = 0;
  for (const i of d().squad) {
    const p = P.get(i);
    let k = todo.indexOf(p.pos[0]);
    if (k < 0) k = todo.findIndex((x) => p.pos.includes(x));
    if (k < 0) k = todo.findLastIndex ? todo.findLastIndex((x) => GROUP[x] === GROUP[p.pos[0]]) : -1;
    if (k >= 0) todo.splice(k, 1);
    else todo.pop();
  }
  for (const pos of todo) {
    const slots = 23 - d().squad.length;
    if (slots <= 0) break;
    const cap =
      d().mode === 'budget' ? Math.max(0.3, (left() / slots) * (slots > 14 ? 2.1 : slots > 5 ? 1.5 : 1)) : 1e9;
    const can = D.players.filter((p) => p.pos.includes(pos) && !d().squad.includes(p.id) && !why(p));
    const first = can
      .filter((p) => p.pos[0] === pos && p.val <= cap && !p.out)
      .sort((x, y) => y.ovr - x.ovr || x.age - y.age);
    const p = first[0] || can.sort((x, y) => x.val - y.val)[0];
    if (p) {
      d().squad.push(p.id);
      n++;
    }
  }
  saveDraft();
  render();
  toast(n ? `Added ${n} player${n === 1 ? '' : 's'}.` : 'No suitable players fit your remaining budget.');
}
/** The division's own players, plus any you have signed from other leagues. */
function withOthers(squad) {
  const own = new Set(D.players.map((p) => p.id));
  return { ...D, players: [...D.players, ...squad.filter((id) => !own.has(id)).map((id) => P.get(id))] };
}
async function kickoff() {
  const x = d();
  const b = firstBad(5);
  if (b >= 0) return go(b);
  const G = take()
    ? newGame({
        data: D,
        take: true,
        removed: x.removed,
        club: { mgr: x.club.mgr.trim() },
        start: x.start,
        mode: x.mode,
        budget: 0,
        lift: x.lift,
        seed: /^\d+$/.test(x.seed) ? +x.seed : undefined,
      })
    : newGame({
        data: withOthers(x.squad),
        lift: x.lift || 0,
        removed: x.removed,
        club: {
          ...x.club,
          name: x.club.name.trim(),
          short: x.club.short.toUpperCase(),
          std: x.club.std.trim(),
          mgr: x.club.mgr.trim(),
        },
        start: x.start,
        inherit: x.start === 'md1' || x.inherit,
        mode: x.mode,
        budget: x.budget,
        squad: x.squad,
        team: JSON.parse(JSON.stringify(x.team)),
        seed: /^\d+$/.test(x.seed) ? +x.seed : undefined,
      });
  A.G = G;
  A.draft = null;
  clearTimeout(t);
  await del('draft');
  A.screen = 'hub';
  A.saveNow();
  render();
  scrollTo(0, 0);
}
const realTable = () => {
  const r = {};
  D.clubs.forEach((c) => {
    r[c.id] = { id: c.id, p: 0, pts: 0, gf: 0, ga: 0 };
  });
  D.fixtures.forEach((f) => {
    if (!f.s) return;
    const [a, b] = f.s;
    const h = r[f.h];
    const w = r[f.a];
    h.p++;
    w.p++;
    h.gf += a;
    h.ga += b;
    w.gf += b;
    w.ga += a;
    h.pts += a > b ? 3 : a === b ? 1 : 0;
    w.pts += b > a ? 3 : a === b ? 1 : 0;
  });
  return sortTable(
    Object.values(r),
    D.fixtures.filter((f) => f.s).map((f) => ({ ...f, sc: f.s })),
  );
};
const preview = () => {
  const c = d().club;
  return `<div style="display:grid;justify-items:center;gap:10px;text-align:center">${badge({ ...c.badge, c1: c.c1, c2: c.c2 }, 'bdg xl', 'Your badge')}<h2 style="overflow-wrap:anywhere">${esc(c.name || 'Your club')}</h2><p class="muted">${esc(c.short || 'ABC')} · ${esc(c.std || 'Your stadium')}</p></div>`;
};
const badgeOpts = (k, o, cur) =>
  `<div class="opts">${Object.keys(o)
    .map(
      (x) =>
        `<button ${act('bs', x)} data-k="${k}" aria-pressed="${cur === x}" aria-label="${x}">${badge({ shape: 'round', pattern: 'plain', emblem: 'none', ...{ [k]: x }, c1: d().club.c1, c2: d().club.c2, c3: d().club.badge.c3 }, '')}</button>`,
    )
    .join('')}</div>`;
function filtered() {
  const q = F.q.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const n = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const at = everyone().clubs;
  const o = [...P.values()].filter(
    (p) =>
      (!F.lg || at.get(p.c).lg === F.lg) &&
      (!q || n(p.n).includes(q) || n(p.f).includes(q) || n(p.nat).includes(q)) &&
      (!F.pos || p.pos.includes(F.pos) || GROUP[p.pos[0]] === F.pos) &&
      (!F.club || p.c === F.club) &&
      p.ovr >= F.min &&
      (!F.age || p.age <= F.age) &&
      (!F.val || p.val <= F.val),
  );
  const s = {
    ovr: (a, b) => b.ovr - a.ovr,
    val: (a, b) => b.val - a.val,
    cheap: (a, b) => a.val - b.val,
    age: (a, b) => a.age - b.age,
    old: (a, b) => b.age - a.age,
    name: (a, b) => a.n.localeCompare(b.n),
    pos: (a, b) => POS.indexOf(a.pos[0]) - POS.indexOf(b.pos[0]),
    club: (a, b) => at.get(a.c).name.localeCompare(at.get(b.c).name),
  }[F.sort];
  return o.sort((a, b) => s(a, b) || b.ovr - a.ovr || a.id - b.id);
}
const prow = (p) => {
  const inn = d().squad.includes(p.id);
  const w = inn ? '' : why(p);
  return `<li class="pl ${inn ? 'sel' : ''}"><span class="ptag">${p.pos[0]}</span><div class="grow">${pbtn(p)}<div class="sm muted ell row" style="gap:6px">${clubBadge(
    everyone().clubs.get(p.c),
    'bdg s',
  )}<span class="ell">${esc(short(everyone().clubs.get(p.c)))} · ${natAge(p)}${p.pos[1] ? ' · also ' + p.pos.slice(1).join(', ') : ''}</span></div>${w && 'PW'.includes(w[0]) ? `<div class="sm warn">${esc(w)}</div>` : ''}</div><div style="text-align:right">${ovr(p.ovr)}<div class="sm num">${money(p.val)}</div></div>${inn ? `<button class="btn sml" ${act('rmv', p.id)} aria-label="Remove ${esc(p.n)}">${ic.x.replace('<svg', '<svg width="18" height="18"')}</button>` : `<button class="btn sml ${w ? '' : 'p'}" ${act('add', p.id)} ${w ? `disabled title="${esc(w)}"` : ''} aria-label="Sign ${esc(p.n)}">Sign</button>`}</li>`;
};
function list() {
  const e = $('#plist');
  if (e) e.innerHTML = listHtml();
}
const listHtml = () => {
  const l = filtered();
  return `<p class="sm muted" style="padding:10px 0">${l.length} player${l.length === 1 ? '' : 's'}</p><ul>${l.slice(0, F.n).map(prow).join('')}</ul>${l.length > F.n ? `<button class="btn" style="width:100%;margin-top:10px" ${act('more')}>Show more players</button>` : ''}${l.length ? '' : '<p>No players match. Loosen a filter.</p>'}`;
};
const fs = (k, o, l) =>
  `<select data-ch="ff" data-k="${k}" aria-label="${l}">${o.map(([v, x]) => `<option value="${v}" ${String(F[k]) === String(v) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
function impact() {
  const cs = [...new Set(d().squad.map((i) => P.get(i).c))];
  if (!cs.length) return '<p class="muted">Sign players to see how it changes the clubs they leave.</p>';
  return `<ul class="li">${cs
    .map((c) => {
      const a = by[c];
      const b = remaining(c);
      const f = bestFormation(a);
      const out = a.filter((p) => !b.includes(p));
      const C = everyone().clubs.get(c);
      if (c === d().removed) {
        return `<li class="row">${clubBadge(C)}<div class="grow"><b>${esc(C.name)}</b> <span class="muted">is leaving the league</span><div class="sm">You keep ${out.map((p) => esc(p.n)).join(', ')}</div></div></li>`;
      }
      const x = autoPick(a, f);
      const y = autoPick(b, f);
      const nw = y.filter((p) => p && !x.includes(p));
      const r0 = teamRating(a, f);
      const r1 = teamRating(b, f);
      return {
        h: `<li class="row">${clubBadge(C)}<div class="grow"><b>${esc(C.name)}</b><div class="sm">Lose ${out.map((p) => esc(p.n)).join(', ')}</div><div class="sm muted">${nw.length ? 'Come into the team: ' + nw.map((p) => esc(p.n)).join(', ') : 'First team unchanged'}</div></div><span class="num ${r1 - r0 < -0.05 ? 'bad' : 'muted'}">${(r1 - r0).toFixed(1).replace('-', '−')}</span></li>`,
        d: r1 - r0,
      };
    })
    .map((x) => (typeof x === 'string' ? { h: x, d: -99 } : x))
    .sort((a, b) => a.d - b.d)
    .map((x) => x.h)
    .join('')}</ul>`;
}
export function setupView() {
  const x = d();
  use(x.div);
  const s = x.step;
  let b = '';
  if (s === 0) {
    b = `<h1>${take() ? 'Which club do you want?' : 'Who is out?'}</h1><p class="muted">${take() ? 'Nobody leaves the league. You become this club’s manager and keep its squad.' : 'Your team takes this club’s place and fixtures.'} Positions are the real table on ${date2(D.asOf)}.</p>${seg(
      'sdiv',
      PLAYABLE.map((k) => [k, LEAGUES[k]]),
      x.div || 'pl',
      'Division',
    )}<div class="clubs">${RT.map((t) => {
      const c = D.clubs.find((q) => q.id === t.id);
      return `<button class="club" ${act('rem', c.id)} aria-pressed="${x.removed === c.id}">${clubBadge(c, 'bdg')}<span class="grow">${esc(c.name)}<br><span class="sm muted num">${t.pos}. ${t.pts} pts${take() ? ` · rated ${teamRating(by[c.id], '4-3-3').toFixed(0)}` : ''}</span></span></button>`;
    }).join('')}</div>`;
  }
  if (s === 1) {
    const c = x.club;
    const inp = (k, l, m, ph) =>
      `<label class="fld"><span>${l}</span><input class="inp" data-in="cl" data-k="${k}" maxlength="${m}" value="${esc(c[k])}" placeholder="${ph}" autocomplete="off" ${k === 'short' ? 'autocapitalize="characters" style="text-transform:uppercase"' : ''}></label>`;
    const col = (k, l, v) =>
      `<label class="fld"><span>${l}</span><input type="color" data-in="clc" data-k="${k}" value="${v}"></label>`;
    b = `<h1>Create your club</h1><div class="grid g2"><div class="stack">${inp('name', 'Club name', 26, 'e.g. Northgate Athletic')}<div class="grid" style="grid-template-columns:1fr 2fr">${inp('short', 'Short name', 4, 'NGA')}${inp('std', 'Stadium', 34, 'e.g. The Foundry')}</div>${inp('mgr', 'Your name as manager (optional)', 26, 'You')}<div class="grid" style="grid-template-columns:1fr 1fr 1fr">${col('c1', 'Main', c.c1)}${col('c2', 'Second', c.c2)}${col('c3', 'Emblem', c.badge.c3)}</div></div><div class="card" id="prev">${preview()}</div></div>
    <div class="card stack"><h3>Badge</h3><div><p class="b sm">Shape</p>${badgeOpts('shape', SHAPES, c.badge.shape)}</div><div><p class="b sm">Pattern</p>${badgeOpts('pattern', PATTERNS, c.badge.pattern)}</div><div><p class="b sm">Emblem</p>${badgeOpts('emblem', EMBLEMS, c.badge.emblem)}</div><label class="fld" style="max-width:220px"><span>Letters (optional)</span><input class="inp" data-in="btx" maxlength="3" value="${esc(c.badge.text)}" placeholder="NGA" autocomplete="off"></label></div>`;
  }
  if (s === 2) {
    const o = RT.find((t) => t.id === x.removed);
    const on2 = D.clubs.find((c) => c.id === x.removed).name;
    b = `<h1>Where do you start?</h1><div class="grid g2"><button class="choice" ${act('start', 'md1')} aria-pressed="${x.start === 'md1'}"><b>Matchday 1</b><span class="muted">Play all ${matches()} matches from August. Everyone starts on 0, using ${D.div ? 'the latest squads we have' : 'the December squads'}.</span></button><button class="choice" ${act('start', 'today')} aria-pressed="${x.start === 'today'}"><b>Today’s real table</b><span class="muted">Real results up to ${date2(D.asOf)}, then the ${matches() - D.lastRound} matchdays still to play.${D.div ? '' : ' Current injuries apply.'}</span></button></div>
    ${
      take()
        ? `<div class="grid g2"><label class="fld"><span>Your name as manager (optional)</span><input class="inp" data-in="cl" data-k="mgr" maxlength="26" value="${esc(x.club.mgr)}" placeholder="You" autocomplete="off"></label><div class="fld"><span>Transfer money</span>${seg(
            'mode',
            [
              ['budget', 'Realistic'],
              ['unlimited', 'Unlimited'],
            ],
            x.mode,
            'Transfer money',
          )}</div></div>`
        : ''
    }<div class="fld" style="max-width:560px"><span>Difficulty</span>${seg(
      'lift',
      [
        [1.5, 'Easier'],
        [0, 'Normal'],
        [-1.5, 'Harder'],
      ],
      x.lift || 0,
      'Difficulty',
    )}</div>${x.start === 'today' && !take() ? `<h2>Points at the start</h2><div class="grid g2"><button class="choice" ${act('inh', 'y')} aria-pressed="${x.inherit}"><b>Inherit ${o.pts} points</b><span class="muted">Take over ${esc(on2)}’s record in ${o.pos}${['th', 'st', 'nd', 'rd'][o.pos % 10 > 3 || (o.pos > 10 && o.pos < 14) ? 0 : o.pos % 10]} place.</span></button><button class="choice" ${act('inh', 'n')} aria-pressed="${!x.inherit}"><b>Start on 0 points</b><span class="muted">A ${matches() - D.lastRound}-match survival mission. Other clubs keep the results they had against ${esc(on2)}.</span></button></div>` : ''}
    <details class="card"><summary class="b">Season seed (optional)</summary><p class="sm muted" style="margin:8px 0">The same number with the same decisions gives the same season. Leave it empty for a random one.</p><input class="inp" style="max-width:220px" inputmode="numeric" pattern="[0-9]*" maxlength="9" data-in="seed" value="${esc(x.seed)}" aria-label="Season seed"></details>`;
  }
  if (s === 3) {
    const sq = x.squad.map((i) => P.get(i));
    const c = counts(sq);
    const iss = squadIssues(sq);
    const pct = x.mode === 'budget' ? (spent() / x.budget) * 100 : 0;
    const vw = [
      ['market', 'Find players'],
      ['mine', `My squad (${sq.length})`],
      ['impact', 'Effect on clubs'],
    ];
    b = `<h1>Build your squad</h1><div class="card stack"><div class="grid g2"><div>${seg(
      'mode',
      [
        ['budget', 'Budget'],
        ['unlimited', 'Unlimited'],
      ],
      x.mode,
      'Squad mode',
    )}</div>${x.mode === 'budget' ? `<label class="row"><span class="b num" style="min-width:74px">${money(x.budget)}</span><input type="range" min="${FUNDS[x.div || 'pl'][0]}" max="${FUNDS[x.div || 'pl'][1]}" step="${FUNDS[x.div || 'pl'][2]}" value="${x.budget}" data-ch="bud" aria-label="Transfer budget in millions"></label>` : '<p class="muted">Sign anyone, whatever they cost.</p>'}</div>
    ${x.mode === 'budget' ? `<div><div class="meter"><i class="${left() < 0 ? 'over' : ''}" style="width:${Math.min(100, pct)}%"></i></div><p class="sm num" style="margin-top:5px">${money(+spent().toFixed(1))} spent, <b class="${left() < 0 ? 'bad' : ''}">${left() < 0 ? money(-left()) + ' over' : money(left()) + ' left'}</b></p></div>` : ''}<p class="sm num">${sq.length} of 18–25 players: ${c.GK} GK, ${c.DEF} DEF, ${c.MID} MID, ${c.ATT} ATT</p>${sq.length && iss.length ? `<div class="note">${ticks(iss.map((i) => i.t))}</div>` : ''}<div class="row wrap"><button class="btn sml" ${act('fill')}>Fill the gaps for me</button>${sq.length ? `<button class="btn sml dang" ${act('clearsq')}>Empty squad</button>` : ''}</div></div>
    <div class="tabs">${vw.map(([k, l]) => `<button ${act('sv', k)} ${F.view === k ? 'aria-current="true"' : ''}>${l}</button>`).join('')}</div>
    ${
      F.view === 'market'
        ? `<div class="card"><div class="filters"><input class="inp w" type="search" placeholder="Search name or country" value="${esc(F.q)}" data-in="fq" aria-label="Search players" autocomplete="off">${fs('pos', [['', 'Any position'], ['DEF', 'All defenders'], ['MID', 'All midfielders'], ['ATT', 'All attackers'], ...POS.map((p) => [p, POS_NAME[p]])], 'Position')}${fs('lg', [['', 'All leagues'], ...leagueList()], 'League')}${fs(
            'club',
            [
              ['', 'Any club'],
              ...[...everyone().clubs.values()]
                .filter((c) => !F.lg || c.lg === F.lg)
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((c) => [c.id, c.name + (c.id === x.removed ? ' (leaving)' : '')]),
            ],
            'Club',
          )}${fs(
            'min',
            [
              [0, 'Any rating'],
              [85, '85+'],
              [80, '80+'],
              [75, '75+'],
              [70, '70+'],
              [65, '65+'],
              [60, '60+'],
            ],
            'Minimum rating',
          )}${fs(
            'age',
            [
              [0, 'Any age'],
              [21, '21 or under'],
              [23, '23 or under'],
              [27, '27 or under'],
              [30, '30 or under'],
            ],
            'Maximum age',
          )}${fs(
            'val',
            [
              [0, 'Any value'],
              [1, 'Up to £1m'],
              [5, 'Up to £5m'],
              [15, 'Up to £15m'],
              [30, 'Up to £30m'],
              [60, 'Up to £60m'],
            ],
            'Maximum value',
          )}${fs(
            'sort',
            [
              ['ovr', 'Best first'],
              ['val', 'Most expensive'],
              ['cheap', 'Cheapest'],
              ['age', 'Youngest'],
              ['old', 'Oldest'],
              ['pos', 'By position'],
              ['club', 'By club'],
              ['name', 'A to Z'],
            ],
            'Sort by',
          )}</div><div id="plist">${listHtml()}</div></div>`
        : F.view === 'mine'
          ? `<div class="card">${
              sq.length
                ? `<ul>${sq
                    .slice()
                    .sort((a, q) => POS.indexOf(a.pos[0]) - POS.indexOf(q.pos[0]) || q.ovr - a.ovr)
                    .map(prow)
                    .join('')}</ul>`
                : '<p class="muted">Nobody signed yet. Search for players, or let the game fill the gaps.</p>'
            }</div>`
          : `<div class="card"><h3>What your signings do to other clubs</h3>${impact()}</div>`
    }
    <p class="sm muted">Ratings, positions and values are estimates made for this game. Clubs keep at least 18 players with cover in every department.</p>`;
  }
  if (s === 4) {
    b = `<h1>Pick your team</h1>${editor({ T: x.team, squad: x.squad.map((i) => P.get(i)), col: x.club, save: saveDraft })}`;
  }
  return `<div class="nobar"><nav class="steps" aria-label="Set-up steps">${path()
    .map(
      (i) =>
        `<button ${act('step', i)} ${i === s ? 'aria-current="step"' : ''} class="${i < s ? 'done' : ''}">${label(i)}</button>`,
    )
    .join(
      '',
    )}</nav><div class="stack">${b}</div><div class="bar"><button class="btn" ${act('back')}>Back</button><button class="btn p" ${act('next')}>${nextStep(s) !== undefined ? 'Next: ' + label(nextStep(s)).toLowerCase() : 'Start the season'}</button></div></div>`;
}
const date2 = (s) => new Date(s + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
