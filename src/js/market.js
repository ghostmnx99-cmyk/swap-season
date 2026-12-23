// Transfers.
import { A, on, act, esc, render, sel, ovr, cb, cname, money, pbtn, toast, ask, natAge, $ } from './ui.js';
import { YOU, GONE, squadOf, askingPrice, buyCheck, buy, sell, sellCheck, sellOffer, winOpen } from './season.js';
import { POS, POS_NAME } from './team.js';
import { tab, tabs } from './league.js';
import { farPlayers, leagueOf, leagueList, divKey } from './world.js';

export const winText = (G) => (G.jan.state === 'summer' ? '1 September' : '1 February');
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
// --- transfers ------------------------------------------------------------
const mf = { q: '', pos: '', lg: '', club: '', sort: 'ovr', n: 30 };
const mList = () => {
  const G = A.G;
  const q = plain(mf.q.trim());
  const at = {}; // which league each club is in
  const inLg = (p) => (at[p.c] ??= p.c === GONE ? divKey(G) : leagueOf(G, p.c)) === mf.lg;
  const l = [...G.plist, ...farPlayers(G)]
    .filter(
      (p) =>
        p.c !== YOU &&
        (!q || plain(p.n).includes(q) || plain(p.f).includes(q)) &&
        (!mf.lg || inLg(p)) &&
        (!mf.club || p.c === mf.club) &&
        (!mf.pos || p.pos.includes(mf.pos)) &&
        (mf.sort !== 'can' || !buyCheck(G, p)),
    )
    .sort((a, b) =>
      mf.sort === 'cheap' ? a.val - b.val : mf.sort === 'pot' ? b.pot - a.pot || a.val - b.val : b.ovr - a.ovr,
    );
  return `<ul>${l
    .slice(0, mf.n)
    .map((p) => {
      const w = buyCheck(G, p);
      return `<li class="pl">${cb(p.c === GONE ? p.xo || G.gone?.id : p.c)}<div class="grow">${pbtn(p)}<div class="sm muted">${p.pos.join(', ')} · ${natAge(p)}${p.c === GONE ? ' · club outside the league' : ''}</div><div class="sm muted ell">${p.c === GONE ? '' : esc(cname(p.c))}</div>${w ? `<div class="sm warn">${esc(w)}</div>` : ''}</div><div style="text-align:right">${ovr(p.ovr)}<div class="sm num">${money(askingPrice(G, p))}</div></div><button class="btn sml ${w ? '' : 'p'}" ${w ? 'disabled' : ''} ${act('buy', p.id)}>Sign</button></li>`;
    })
    .join(
      '',
    )}</ul>${l.length > mf.n ? `<button class="btn" style="width:100%;margin-top:10px" ${act('mmore')}>Show more players</button>` : ''}`;
};
const mRef = () => {
  const e = $('#mlist');
  if (e) e.innerHTML = mList();
};
on({
  mq: (v) => {
    mf.q = v;
    mRef();
  },
  mp: (v) => {
    mf.pos = v;
    mRef();
  },
  ml: (v) => {
    mf.lg = v;
    mf.club = '';
    mf.n = 30;
    render();
  },
  mc: (v) => {
    mf.club = v;
    mRef();
  },
  ms: (v) => {
    mf.sort = v;
    mRef();
  },
  mmore: () => {
    mf.n += 40;
    mRef();
  },
  buy: async (id) => {
    const G = A.G;
    const p = G.players[id];
    const w = buyCheck(G, p);
    if (w) return toast(esc(w));
    if (
      !(await ask(
        `Sign ${p.n}?`,
        `${cname(p.c)} want ${money(askingPrice(G, p))}.${G.bank !== null ? ` You have ${money(G.bank)}.` : ''}`,
        'Sign player',
      ))
    ) {
      return;
    }
    const e = buy(G, id);
    A.save();
    render();
    toast(e ? esc(e) : `${esc(p.n)} joins your club.`);
  },
  sell: async (id) => {
    const G = A.G;
    const p = G.players[id];
    const w = sellCheck(G, p);
    if (w) return toast(esc(w));
    const o = sellOffer(G, p);
    if (!(await ask(`Sell ${p.n}?`, `${cname(o.to)} offer ${money(o.fee)}.`, 'Sell player', true))) return;
    const e = sell(G, id);
    A.save();
    render();
    toast(e ? esc(e) : `${esc(p.n)} has left for ${esc(cname(o.to))}.`);
  },
});
export function marketView() {
  const G = A.G;
  const open = winOpen(G);
  const k = tab('mk', open ? 'buy' : 'log');
  const mv = G.moves.slice().reverse();
  const sq = squadOf(G, YOU)
    .slice()
    .sort((a, b) => b.ovr - a.ovr);
  return `<div class="stack"><h1>Transfers</h1><p class="note">${open ? `The window is open until ${winText(G)}.${G.bank !== null ? ` You have <b>${money(G.bank)}</b> to spend.` : ''} You have ${sq.length} of ${G.maxSq || 25} players.` : G.jan.state === 'before' ? `The window opens in January${G.bank !== null ? `. You have <b>${money(G.bank)}</b> left from your budget` : ''}.` : 'The window has closed for this season.'}</p>
  ${tabs(
    'mk',
    [
      ...(open
        ? [
            ['buy', 'Sign players'],
            ['sell', 'Sell players'],
          ]
        : []),
      ['log', `Completed moves (${mv.length})`],
    ],
    open || k === 'log' ? k : 'log',
  )}
  <div class="card">${
    open && k === 'buy'
      ? `<div class="filters" style="grid-template-columns:1fr 1fr"><input class="inp w" style="grid-column:1/-1" type="search" placeholder="Search name" value="${esc(mf.q)}" data-in="mq" aria-label="Search players" autocomplete="off">${sel('mp', [['', 'Any position'], ...POS.map((p) => [p, POS_NAME[p]])], mf.pos, 'Position')}${sel(
          'ms',
          [
            ['ovr', 'Best first'],
            ['can', 'Only ones you can sign'],
            ['cheap', 'Cheapest first'],
            ['pot', 'Most potential'],
          ],
          mf.sort,
          'Sort',
        )}${sel('ml', [['', 'All leagues'], ...leagueList()], mf.lg, 'League')}${sel(
          'mc',
          [
            ['', 'Any club'],
            ...[...G.order, ...Object.keys(G.far?.clubs || {})]
              .filter((x) => x !== YOU && (!mf.lg || leagueOf(G, x) === mf.lg))
              .map((x) => [x, cname(x)])
              .sort((a, b) => a[1].localeCompare(b[1])),
          ],
          mf.club,
          'Club',
        )}</div><div id="mlist" style="margin-top:10px">${mList()}</div><p class="sm muted" style="margin-top:10px">Clubs ask for 25% above our estimated value.</p>`
      : open && k === 'sell'
        ? `<ul>${sq
            .map((p) => {
              const w = sellCheck(G, p);
              const o = sellOffer(G, p);
              return `<li class="pl"><span class="ptag">${p.pos[0]}</span><div class="grow">${pbtn(p)}<div class="sm muted">${w ? esc(w) : `${esc(cname(o.to))} offer ${money(o.fee)}`}</div></div>${ovr(p.ovr)}<button class="btn sml" ${w ? 'disabled' : ''} ${act('sell', p.id)}>Sell</button></li>`;
            })
            .join('')}</ul>`
        : mv.length
          ? `<ul class="li">${mv.map((m) => `<li class="row">${cb(m.to)}<div class="grow">${G.players[m.p] ? pbtn(G.players[m.p]) : esc(m.n || 'Player')}<div class="sm muted">${esc(m.from === GONE ? (G.car.season === 1 && G.gone?.name) || 'Outside the league' : cname(m.from))} to ${esc(cname(m.to))} · before matchday ${m.r}</div></div><span class="num">${money(m.fee)}</span></li>`).join('')}</ul>`
          : '<p class="muted">No moves yet.</p>'
  }</div></div>`;
}
