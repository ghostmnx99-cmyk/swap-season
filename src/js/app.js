// Starts the game, draws the frame around every screen and moves between them.
import './autosave.js';
import './updates.js';
import * as store from './store.js';
import { A, on, act, esc, $, setRender, paint, dialog, closeDialog, toast, ic, cb } from './ui.js';
import { badge } from './badge.js';
import { YOU } from './season.js';
import { setupView, blankDraft } from './setup.js';
import { preMatch } from './prematch.js';
import { liveView, liveUpdate, liveMount, startLive, stopTimer } from './matchview.js';
import { hubView } from './hub.js';
import { tableView, fixturesView, statsView, teamView } from './league.js';
import { marketView } from './market.js';
import { whatView } from './whatview.js';
import { endView } from './endview.js';
import { simView } from './simview.js';
import { loadMissions } from './rescueview.js';
import { E } from './editor.js';
import { careerView } from './careerview.js';
import { demo } from './demo.js';
import { unread } from './career.js';
import { shelf, homeView, savesView, dataView } from './home.js';
import { loadBadges, badgesView } from './badges.js';

A.pref = store.pref;
// --- theme --------------------------------------------------------------------
const theme = (t) => {
  document.documentElement.dataset.theme = t;
  paint(inGame() ? A.G.clubs[YOU] : null);
};
const inGame = () => A.G && !['home', 'saves', 'data', 'badges', 'setup'].includes(A.screen);
const mq = matchMedia('(prefers-color-scheme: dark)');
theme(store.pref('theme') || (mq.matches ? 'dark' : 'light'));
mq.addEventListener?.('change', () => {
  if (!store.pref('theme')) theme(mq.matches ? 'dark' : 'light');
});
on({
  theme: () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    store.pref('theme', t);
    theme(t);
  },
});
// --- screens -------------------------------------------------------------------
const NAV = [
  ['hub', 'Season'],
  ['team', 'Team'],
  ['table', 'Table'],
  ['fixtures', 'Fixtures'],
  ['stats', 'Stats'],
  ['market', 'Transfers'],
  ['career', 'Career'],
  ['what', 'What if'],
];
const V = {
  hub: () => (A.G.over ? endView() : hubView()),
  end: () => endView(),
  team: teamView,
  table: tableView,
  fixtures: fixturesView,
  stats: statsView,
  market: marketView,
  career: careerView,
  what: whatView,
};
/** Screens outside the season's own tabs. */
const SCREENS = {
  home: homeView,
  setup: setupView,
  pre: preMatch,
  live: liveView,
  sim: simView,
  saves: savesView,
  data: dataView,
  badges: badgesView,
};
const cur = () => (A.screen === 'hub' ? A.tab.main || 'hub' : '');
function head() {
  const G = A.G && !['home', 'saves', 'data', 'badges'].includes(A.screen);
  const c = cur();
  const nav = G && A.screen === 'hub';
  return `<header class="top"><div class="in"><button class="brand" ${act(G ? 'tab' : 'home', G ? 'hub' : undefined)} ${A.screen === 'live' ? 'disabled' : ''}>${G ? `${cb(YOU)}<span>${esc(A.G.clubs[YOU].name)}</span>` : `${badge({ shape: 'shield', pattern: 'sash', emblem: 'none', c1: '#ffffff', c2: '#14603d', rim: '#ffffff' })}<span>Swap Season</span>`}</button>${nav ? `<nav class="nav" aria-label="Main">${NAV.map(([k, l]) => `<button ${act('tab', k)} ${c === k || (k === 'hub' && c === 'end') ? 'aria-current="page"' : ''}>${l}${k === 'hub' && unread(A.G) ? `<span class="cnt">${unread(A.G)}</span>` : ''}</button>`).join('')}<button ${act('menu')}>Menu</button></nav>` : ''}<button class="icb ${nav ? '' : 'right'}" ${act('theme')} aria-label="Switch between light and dark">${ic.sun}</button></div></header>`;
}
const bar = () => {
  const c = cur();
  const l = [
    ['hub', 'Season', ic.hub],
    ['team', 'Team', ic.team],
    ['table', 'Table', ic.table],
    ['career', 'Career', ic.career],
  ];
  return `<nav class="tabbar" aria-label="Main">${l.map(([k, t, i]) => `<button ${act('tab', k)} ${c === k || (k === 'hub' && c === 'end') ? 'aria-current="page"' : ''}>${i}${t}${k === 'hub' && unread(A.G) ? `<span class="cnt">${unread(A.G)}</span>` : ''}</button>`).join('')}<button ${act('menu')} ${['fixtures', 'stats', 'market', 'what'].includes(c) ? 'aria-current="page"' : ''}>${ic.more}More</button></nav>`;
};
function render() {
  if (A.screen === 'live' && A.live && liveUpdate()) return;
  const f = document.activeElement;
  const key = f?.dataset?.act ? [f.dataset.act, f.dataset.v, f.dataset.k] : f?.dataset?.ch ? ['', f.dataset.ch] : null;
  const sx = [...document.querySelectorAll('.tabs,.feed')].map((e) => [e.scrollLeft, e.scrollTop]);
  const S = A.screen;
  const body = (SCREENS[S] || V[cur()])();
  paint(inGame() ? A.G.clubs[YOU] : null);
  $('#app').innerHTML = `${head()}<main id="main">${body}</main>${S === 'hub' && A.G ? bar() : ''}`;
  if (S === 'live') liveMount();
  if (S === 'home') demo($('#demo'), $('#demot'));
  document.querySelectorAll('.tabs').forEach((e, i) => {
    if (sx[i]) e.scrollLeft = sx[i][0];
    const c = e.querySelector('[aria-current]');
    if (c && (c.offsetLeft + c.offsetWidth > e.scrollLeft + e.clientWidth || c.offsetLeft < e.scrollLeft)) {
      e.scrollLeft = c.offsetLeft - 20;
    }
  });
  if (key) {
    const q = key[0]
      ? [...document.querySelectorAll(`[data-act="${key[0]}"]`)].find(
          (e) => e.dataset.v === key[1] && e.dataset.k === key[2],
        )
      : document.querySelector(`[data-ch="${key[1]}"]`);
    q?.focus({ preventScroll: true });
  }
}
setRender(render);
const goHome = async () => {
  stopTimer();
  if (A.live) A.live.paused = true;
  if (A.G) await A.saveNow();
  shelf.games = await store.listGames();
  A.screen = 'home';
  A.live = null;
  closeDialog();
  render();
  scrollTo(0, 0);
};
const goto = async (s) => {
  stopTimer();
  closeDialog();
  if (A.G) await A.saveNow();
  shelf.games = await store.listGames();
  A.live = null;
  A.screen = s;
  render();
  scrollTo(0, 0);
};
A.home = goHome;
on({
  tab: (k) => {
    closeDialog();
    stopTimer();
    A.sim = null;
    E.sel = null;
    A.screen = 'hub';
    A.tab.main = k;
    render();
    scrollTo(0, 0);
  },
  home: goHome,
  saves: () => goto('saves'),
  data: () => goto('data'),
  badges: () => goto('badges'),
  resume: () => startLive(true),
  menu: () =>
    dialog(
      'Menu',
      `<div class="stack">${[
        ['fixtures', 'Fixtures and results'],
        ['stats', 'Stats and injuries'],
        ['market', 'Transfers'],
        ['what', 'What if'],
      ]
        .map(([k, l]) => `<button class="btn" style="width:100%" ${act('tab', k)}>${l}</button>`)
        .join(
          '',
        )}<button class="btn" style="width:100%" ${act('saves')}>Saves, and move my save</button><button class="btn" style="width:100%" ${act('badges')}>Club badges</button><button class="btn" style="width:100%" ${act('data')}>About the data</button><button class="btn" style="width:100%" ${act('home')}>Main menu</button></div>`,
    ),
  new: async (mode) => {
    if (A.G) await A.saveNow();
    A.G = null;
    A.live = null;
    A.tab = {};
    A.draft = blankDraft(mode === 'take' ? 'take' : 'swap');
    A.screen = 'setup';
    render();
    scrollTo(0, 0);
  },
  draft: async () => {
    A.G = null;
    A.tab = {};
    A.draft = A.draft || (await store.get('draft'));
    A.screen = 'setup';
    render();
    scrollTo(0, 0);
  },
});
// used by the automated tests
window.__swap = { A, store };
(async () => {
  try {
    navigator.storage?.persist?.();
  } catch {
    /* optional */
  }
  const extras = Promise.allSettled([loadBadges(), loadMissions()]); // the game opens without them if need be
  try {
    const [games, dr, last] = await Promise.all([store.listGames(), store.get('draft'), store.get('last')]);
    shelf.games = games;
    shelf.draft = !!dr;
    if (last && shelf.games.some((g) => g.id === last)) {
      A.G = await store.loadGame(last);
      A.screen = 'hub';
    } else if (dr) {
      A.draft = dr;
    }
  } catch (e) {
    toast(esc(e instanceof store.SaveError ? e.message : 'Your last season could not be opened.'), 6000);
    A.G = null;
    A.screen = 'home';
  }
  await extras;
  render();
})();
