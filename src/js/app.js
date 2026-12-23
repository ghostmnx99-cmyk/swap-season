// Starts the game, draws the frame around every screen and moves between them.
import './autosave.js';
import './updates.js';
import * as store from './store.js';
import { A, on, act, esc, $, setRender, paint, dialog, closeDialog, toast, ic, cb } from './ui.js';
import { badge } from './badge.js';
import { YOU } from './season.js';
import { lastMd } from './world.js';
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
  ['hub', 'Season', 'hub'],
  ['team', 'Team', 'team'],
  ['table', 'Table', 'table'],
  ['fixtures', 'Fixtures', 'cal'],
  ['stats', 'Stats', 'bars'],
  ['market', 'Transfers', 'swap'],
  ['career', 'Career', 'career'],
  ['what', 'What if', 'what'],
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
const where = (k) => (cur() === k || (k === 'hub' && cur() === 'end') ? 'aria-current="page"' : '');
const mail = (k) => (k === 'hub' && unread(A.G) ? `<span class="cnt">${unread(A.G)}</span>` : '');
const theClub = () =>
  `${cb(YOU)}<span>${esc(A.G.clubs[YOU].name)}<small>${A.G.over ? 'Season finished' : A.G.round > lastMd(A.G) ? 'Play-offs' : `Matchday ${A.G.round} of ${lastMd(A.G)}`}</small></span>`;
/** The bar along the top: always on phones, and on pages outside a season. */
function head() {
  const G = A.G && !['home', 'saves', 'data', 'badges'].includes(A.screen);
  return `<header class="top"><div class="in"><button class="brand" ${act(G ? 'tab' : 'home', G ? 'hub' : undefined)} ${A.screen === 'live' ? 'disabled' : ''}>${G ? theClub() : `${badge({ shape: 'shield', pattern: 'sash', emblem: 'none', c1: '#ffffff', c2: '#14603d', rim: '#ffffff' })}<span>Swap Season</span>`}</button><button class="icb right" ${act('theme')} aria-label="Switch between light and dark">${ic.sun}</button></div></header>`;
}
/** Wide screens: every page of the season, one press away. */
const sidebar = () =>
  `<aside class="sidebar"><button class="brand" ${act('tab', 'hub')}>${theClub()}</button><nav aria-label="Main">${NAV.map(([k, l, i]) => `<button ${act('tab', k)} ${where(k)}>${ic[i]}${l}${mail(k)}</button>`).join('')}</nav><div class="ft"><button ${act('theme')}>${ic.sun}Light or dark</button><button ${act('menu')}>${ic.more}Menu</button></div></aside>`;
/** Phones and tablets: the four pages you use most, and the rest under More. */
const bar = () =>
  `<nav class="tabbar" aria-label="Main">${NAV.filter((x) => ['hub', 'team', 'table', 'career'].includes(x[0]))
    .map(([k, l, i]) => `<button ${act('tab', k)} ${where(k)}>${ic[i]}${l}${mail(k)}</button>`)
    .join(
      '',
    )}<button ${act('menu')} ${['fixtures', 'stats', 'market', 'what'].includes(cur()) ? 'aria-current="page"' : ''}>${ic.more}More</button></nav>`;
let shown = '';
function render() {
  if (A.screen === 'live' && A.live && liveUpdate()) return;
  const f = document.activeElement;
  const key = f?.dataset?.act ? [f.dataset.act, f.dataset.v, f.dataset.k] : f?.dataset?.ch ? ['', f.dataset.ch] : null;
  const sx = [...document.querySelectorAll('.tabs,.feed')].map((e) => [e.scrollLeft, e.scrollTop]);
  const S = A.screen;
  const body = (SCREENS[S] || V[cur()])();
  paint(inGame() ? A.G.clubs[YOU] : null);
  const side = S === 'hub' && A.G;
  const page = S + cur(); // only a change of page is animated, not every update
  document.body.className = `${side ? 'has-side' : ''} ${S === 'live' && A.live?.stage !== 'end' ? 'playing' : ''}`;
  $('#app').innerHTML =
    `${side ? sidebar() : ''}${head()}<main id="main" class="${page === shown ? '' : 'enter'}">${body}</main>${side ? bar() : ''}`;
  shown = page;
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
  menu: () => {
    const b = (l) =>
      `<div class="grid menu">${l.map(([a, v, t, i]) => `<button class="btn" ${act(a, v)}>${ic[i]}${t}</button>`).join('')}</div>`;
    dialog(
      'Menu',
      `<h3 style="margin-bottom:10px">Your season</h3>${b([
        ['tab', 'fixtures', 'Fixtures', 'cal'],
        ['tab', 'stats', 'Stats', 'bars'],
        ['tab', 'market', 'Transfers', 'swap'],
        ['tab', 'what', 'What if', 'what'],
      ])}<h3 style="margin:20px 0 10px">The game</h3>${b([
        ['saves', undefined, 'Saves, and move my save', 'grip'],
        ['badges', undefined, 'Club badges', 'star'],
        ['data', undefined, 'About the data', 'table'],
        ['home', undefined, 'Main menu', 'hub'],
      ])}`,
    );
  },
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
