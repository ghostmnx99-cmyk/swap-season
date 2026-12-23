// The season in chapters. Each one has a target you pick yourself, one big match, and a reward at the end.
import { rng, hash } from './rng.js';
import { YOU, squadOf, lineup, table, unavailable } from './season.js';
import { strength, xgoals, xiList } from './team.js';
import { winOdds } from './control.js';
import { LIVE, NOW, HAND, reward } from './aces.js';
import { board, fans } from './career.js';
import { lastMd } from './world.js';

/** [last matchday, name] */
const PLAN = [
  [5, 'Opening weeks'],
  [10, 'Finding a rhythm'],
  [15, 'Into the cold'],
  [20, 'The busy weeks'],
  [25, 'Halfway and beyond'],
  [30, 'The long middle'],
  [34, 'The run-in'],
  [38, 'The final four'],
];
const LONG = [6, 11, 17, 23, 29, 35, 41, 46].map((r, i) => [r, i === 7 ? 'The final five' : PLAN[i][1]]);
const planOf = (G) => (lastMd(G) > 38 ? LONG : PLAN);
/** Rivalries by club name, for the clubs that have no three-letter code of their own. */
const RIVALS = `Southampton/Portsmouth/South Coast derby
Cardiff City/Swansea City/South Wales derby
Wolverhampton Wanderers/West Bromwich Albion/Black Country derby
Blackburn Rovers/Burnley/East Lancashire derby
Sheffield United/Sheffield Wednesday/Steel City derby
Barnsley/Sheffield Wednesday/South Yorkshire derby
Barnsley/Rotherham United/South Yorkshire derby
Rotherham United/Sheffield Wednesday/South Yorkshire derby
Doncaster Rovers/Rotherham United/South Yorkshire derby
Doncaster Rovers/Barnsley/South Yorkshire derby
Bristol City/Bristol Rovers/Bristol derby
Bristol City/Cardiff City/Severnside derby
Millwall/West Ham United/Dockers derby
Birmingham City/Aston Villa/Second City derby
Birmingham City/Wolverhampton Wanderers/West Midlands derby
Birmingham City/West Bromwich Albion/West Midlands derby
Aston Villa/West Bromwich Albion/West Midlands derby
Aston Villa/Wolverhampton Wanderers/West Midlands derby
Bolton Wanderers/Wigan Athletic/North West derby
Preston North End/Blackpool/West Lancashire derby
Preston North End/Blackburn Rovers/Lancashire derby
Milton Keynes Dons/AFC Wimbledon/A fixture with history
Luton Town/Watford/Beds–Herts derby
Oxford United/Reading/Thames Valley derby
Cambridge United/Peterborough United/Cambridgeshire derby
Huddersfield Town/Bradford City/West Yorkshire derby
Leeds United/Huddersfield Town/West Yorkshire derby
Leeds United/Bradford City/West Yorkshire derby
Norwich City/Ipswich Town/East Anglian derby
Derby County/Nottingham Forest/East Midlands derby
Leicester City/Nottingham Forest/East Midlands derby
Derby County/Leicester City/East Midlands derby
Notts County/Mansfield Town/Nottinghamshire derby
Notts County/Nottingham Forest/Nottingham derby
Stoke City/Port Vale/Potteries derby
Middlesbrough/Sunderland/Tees–Wear derby
Charlton Athletic/Millwall/South London derby
Queens Park Rangers/Fulham/West London derby
Queens Park Rangers/Chelsea/West London derby
Plymouth Argyle/Exeter City/Devon derby
Lincoln City/Grimsby Town/Lincolnshire derby
Stockport County/Manchester City/Greater Manchester derby
Swindon Town/Oxford United/A420 derby
Leyton Orient/West Ham United/East London derby
Wycombe Wanderers/Reading/Thames Valley derby`
  .split('\n')
  .map((x) => x.split('/'));
const DERBY = {
  'ARS-TOT': 'North London derby',
  'EVE-LIV': 'Merseyside derby',
  'MCI-MUN': 'Manchester derby',
  'NEW-SUN': 'Tyne–Wear derby',
  'CHE-FUL': 'West London derby',
  'BHA-CRY': 'Brighton against Palace',
  'LIV-MUN': 'England’s biggest rivalry',
  'LEE-MUN': 'Roses rivalry',
  'BRE-FUL': 'West London derby',
};
export const LEVEL = ['Safe', 'Bold', 'Daring'];
/** What each level of target pays: how many rewards you may pick, from how many, and experience. */
export const PAY = [
  { pick: 1, of: 2, xp: 0 },
  { pick: 1, of: 3, xp: 40 },
  { pick: 2, of: 4, xp: 80 },
];

const mine = (f) => f.h === YOU || f.a === YOU;
const rival = (f) => (f.h === YOU ? f.a : f.h);
const real = (G, id) => (id === YOU ? G.clubs[YOU].orig : id);
export const derby = (G, f) =>
  DERBY[[real(G, f.h), real(G, f.a)].sort().join('-')] ||
  RIVALS.find((x) => [f.h, f.a].every((id) => x.slice(0, 2).includes(G.clubs[id].name)))?.[2] ||
  '';
const fixtures = (G, a, b) => G.fx.filter((f) => mine(f) && f.r >= a && f.r <= b);
const played = (G, c) => fixtures(G, c.from, c.to).filter((f) => f.rev);

/** My chances in one fixture, from the squads alone: [win, draw, lose, my goals, their goals]. */
function guess(G, f) {
  const s = (id) => {
    const l = lineup(G, id, f.r);
    return strength(xiList(l.xi, l.formation), G.clubs[id].adj);
  };
  const l = xgoals(s(f.h), s(f.a), G.clubs[f.h].tac, G.clubs[f.a].tac);
  const [x, y] = f.h === YOU ? l : [l[1], l[0]];
  return [...winOdds(x, y), x, y];
}

function bigMatch(G, list) {
  const T = table(G);
  const me = T.find((t) => t.id === YOU);
  const heat = (f) => {
    const t = T.find((x) => x.id === rival(f));
    const near = me.p > 4 ? Math.max(0, 6 - Math.abs(t.pos - me.pos)) : 0;
    const top = me.p > 4 ? Math.max(0, 7 - t.pos) : 0;
    return (derby(G, f) ? 12 : 0) + near + top + (hash(G.seed, 'big', f.i) % 100) / 50;
  };
  return list.slice().sort((a, b) => heat(b) - heat(a))[0];
}

/** Three targets for the matches ahead: one likely, one harder, one long shot. */
function targets(G, list, big) {
  const r = rng(hash(G.seed, 'targets', list[0].r, G.car.season));
  const O = list.map((f) => guess(G, f));
  const n = list.length;
  const mean = O.reduce((t, o) => t + 3 * o[0] + o[1], 0);
  const sd = Math.sqrt(O.reduce((t, o) => t + 9 * o[0] + o[1] - (3 * o[0] + o[1]) ** 2, 0));
  const pts = (z) => Math.max(1, Math.min(3 * n, Math.round(mean + z * sd)));
  const safe = { k: 'pts', n: pts(-0.35) };
  const xg = O.reduce((t, o) => t + o[3], 0);
  const cs = O.reduce((t, o) => t + Math.exp(-o[4]), 0);
  const kids = squadOf(G, YOU).filter((p) => p.age <= 21 && !unavailable(p, G.round)).length;
  const bold = [
    { k: 'goals', n: Math.max(2, Math.round(xg + 0.5)) },
    { k: 'clean', n: Math.max(1, Math.round(cs + 0.15)) },
    { k: O[list.indexOf(big)][0] > 0.33 ? 'big' : 'hold' },
  ];
  if (kids > 2 && n > 2) bold.push({ k: 'kids', n });
  const lose = O.reduce((t, o) => t * (1 - o[2]), 1);
  const hard = [{ k: 'pts', n: Math.max(safe.n + 2, pts(1.35)) }];
  if (lose > 0.04 && lose < 0.25) hard.push({ k: 'unbeaten' });
  const h = hard[r.int(hard.length)];
  if (h.n > 3 * n) h.n = 3 * n;
  return [safe, bold[r.int(bold.length)], h];
}

/** Start the chapter that covers this matchday, if none is running. */
export function openChapter(G) {
  const S = (G.ch ||= { now: null, hist: [], aces: [], offer: null });
  if (S.now || G.over || G.round > lastMd(G)) return S;
  const plan = planOf(G);
  let i = plan.findIndex((p) => p[0] >= G.round);
  // joining late: too few matches left for a fair target, so run on into the next one
  if (i < plan.length - 1 && plan[i][0] - G.round < 2) i++;
  const [to, name] = plan[i];
  const list = fixtures(G, G.round, to).filter((f) => !f.sc);
  if (!list.length) return S;
  const big = bigMatch(G, list);
  S.now = { from: G.round, to, i, name, big: big.i, opts: targets(G, list, big), pick: null };
  return S;
}

export const goalText = (G, c, g) =>
  ({
    pts: `Take ${g.n} point${g.n === 1 ? '' : 's'}`,
    goals: `Score ${g.n} goals`,
    clean: `Keep ${g.n} clean sheet${g.n === 1 ? '' : 's'}`,
    kids: `Give ${g.n} starts to players aged 21 or under`,
    unbeaten: 'Do not lose a match',
    big: `Beat ${G.clubs[rival(G.fx[c.big])].name}`,
    hold: `Do not lose to ${G.clubs[rival(G.fx[c.big])].name}`,
  })[g.k];

/** Where a target stands: {now, need, done, lost}. lost = it can no longer be met. */
export function progress(G, c, g) {
  const l = played(G, c);
  const left = fixtures(G, c.from, c.to).filter((f) => !f.rev && f.r >= G.round).length;
  const s = (f) => (f.h === YOU ? 0 : 1);
  const sum = (fn) => l.reduce((t, f) => t + fn(f, s(f)), 0);
  if (g.k === 'pts') {
    const now = sum((f) => ({ W: 3, D: 1, L: 0 })[f.rev.res]);
    return { now, need: g.n, done: now >= g.n, lost: now + left * 3 < g.n };
  }
  if (g.k === 'goals') {
    const now = sum((f, i) => f.sc[i]);
    return { now, need: g.n, done: now >= g.n, lost: !left && now < g.n };
  }
  if (g.k === 'clean') {
    const now = sum((f, i) => (f.sc[1 - i] ? 0 : 1));
    return { now, need: g.n, done: now >= g.n, lost: now + left < g.n };
  }
  if (g.k === 'kids') {
    const now = sum((f, i) => f.lu[i].filter((x) => !x[4] && G.players[x[0]]?.age <= 21).length);
    return { now, need: g.n, done: now >= g.n, lost: now + left * 11 < g.n };
  }
  if (g.k === 'unbeaten') {
    const lost = l.some((f) => f.rev.res === 'L');
    return { now: lost ? 0 : l.length, need: l.length + left, done: !left && !lost, lost };
  }
  const f = G.fx[c.big];
  const won = f.rev?.res === 'W' || (g.k === 'hold' && f.rev?.res === 'D');
  return { now: won ? 1 : 0, need: 1, done: won, lost: !!f.rev && !won };
}

export const goalOf = (c) => c.opts[c.pick ?? 0];

/** After each matchday: settle the big match, and close the chapter when its last match is done. */
export function chapterRound(G, r) {
  const S = openChapter(G);
  const c = S.now;
  if (!c) return;
  const big = G.fx[c.big];
  if (big.r === r && big.rev) {
    const w = big.rev.res;
    fans(G, w === 'W' ? 5 : w === 'L' ? -3 : 0);
    if (w === 'W') {
      board(G, 2);
      G.mg.xp += 25;
      G.news.push({
        r,
        t: `You won the big one against ${G.clubs[rival(big)].name}. The fans will not forget it.`,
        k: 'good',
      });
    }
  }
  if (r < c.to) return;
  const g = goalOf(c);
  const lv = c.pick ?? 0;
  const p = progress(G, c, g);
  S.hist.push({ n: c.name, t: goalText(G, c, g), lv, ok: p.done, from: c.from, to: c.to, s: G.car.season });
  S.offer = { ok: p.done, name: c.name, text: goalText(G, c, g), now: p.now, need: p.need, lv, pick: 0, list: [] };
  if (p.done) {
    G.mg.xp += PAY[lv].xp;
    S.offer.pick = PAY[lv].pick;
    S.offer.list = draw(G, PAY[lv].of, S.aces);
  }
  S.now = null;
  if (r < lastMd(G)) openChapter(G);
}

function draw(G, n, held) {
  const r = rng(hash(G.seed, 'draw', G.round, G.car.season));
  const live = Object.keys(LIVE).filter((k) => !held.includes(k));
  const now = Object.keys(NOW).filter((k) => NOW[k].ok(G));
  const out = [];
  while (out.length < n) {
    const from = out.length === 1 && now.length ? now : live.length ? live : now;
    if (!from.length) break;
    out.push(from.splice(r.int(from.length), 1)[0]);
  }
  return out;
}

/** Take a reward. Live aces go into your pocket, the others work at once. */
export function takeReward(G, k) {
  const o = G.ch.offer;
  if (!o?.pick || !o.list.includes(k)) return '';
  const a = reward(k);
  if (LIVE[k]) {
    if (G.ch.aces.length >= HAND) return '';
    G.ch.aces.push(k);
  } else a.use(G);
  o.list = o.list.filter((x) => x !== k);
  o.pick--;
  if (!o.pick || !o.list.length) G.ch.offer = null;
  return LIVE[k] ? `${a.name} is in your pocket. Play it during a match.` : `${a.name}: done.`;
}

export const isBig = (G, f) => G.ch?.now?.big === f.i;
export const bigName = (G, f) => derby(G, f) || 'Big match';
