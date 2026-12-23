// Home, saves and data pages, and everything you can do with a save.
/* global APP_VERSION */
import * as store from './store.js';
import { A, D, on, act, esc, render, toast, ask, date } from './ui.js';
import { badge, clubBadge } from './badge.js';
import { worldNotes, leagueData, LEAGUES } from './world.js';
import { YOU, table, ord, curRound } from './season.js';
import { rescueCard } from './rescueview.js';
import { savesDone } from './autosave.js';

/** What the home and saves pages show. */
export const shelf = { games: [], draft: false };
on({
  load: async (id) => {
    try {
      A.live = null;
      A.G = await store.loadGame(id);
      A.tab = {};
      A.screen = 'hub';
      await store.put('last', id);
      render();
      scrollTo(0, 0);
    } catch (e) {
      toast(esc(e instanceof store.SaveError ? e.message : 'That save could not be opened.'), 6000);
    }
  },
  del: async (id) => {
    const g = shelf.games.find((x) => x.id === id);
    if (
      await ask(
        'Delete this save?',
        `${g.club} will be removed from this device. This cannot be undone.`,
        'Delete save',
        true,
      )
    ) {
      if (A.G?.id === id) A.G = null;
      await savesDone();
      await store.deleteGame(id);
      shelf.games = await store.listGames();
      render();
    }
  },
  copy: async (id) => {
    const g = await store.loadGame(id);
    const t = table(g).find((x) => x.id === YOU).pos;
    g.id = 's' + Date.now().toString(36) + 'c';
    g.label = `Copy at matchday ${curRound(g)}`;
    await store.saveGame(g, t);
    if (A.G) await store.put('last', A.G.id);
    shelf.games = await store.listGames();
    render();
    toast('Copy saved.');
  },
  exp: async (id) => {
    try {
      if (A.G?.id === id) await A.saveNow();
      const G = await store.loadGame(id);
      const txt = store.exportText(G);
      const name = `swap-season-${
        G.clubs[YOU].name
          .normalize('NFD')
          .replace(/[^\w]+/g, '-')
          .toLowerCase()
          .replace(/^-|-$/g, '') || 'club'
      }-md${curRound(G)}.json`;
      const file = new File([txt], name, { type: 'application/json' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: 'Swap Season save' });
          return;
        } catch (e) {
          if (e.name === 'AbortError') return;
        }
      }
      const u = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = u;
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 60000);
      toast('Save file downloaded.');
    } catch (e) {
      toast('The save could not be exported.');
    }
  },
  imp: async (_, el) => {
    const f = el.files?.[0];
    el.value = '';
    if (!f) return;
    try {
      const G = store.importText(await f.text());
      if (await store.get('game:' + G.id)) {
        if (
          !(await ask(
            'You already have this save',
            'This device already has a version of this season. Keep both? The imported one will be added as a separate save.',
            'Keep both',
          ))
        ) {
          return;
        }
        G.id = 's' + Date.now().toString(36) + 'i';
        G.label = 'Imported';
      }
      if (A.G) await A.saveNow();
      A.G = G;
      A.live = null;
      A.tab = {};
      await A.saveNow();
      A.screen = 'hub';
      render();
      scrollTo(0, 0);
      toast('Save imported.');
    } catch (e) {
      toast(esc(e instanceof store.SaveError ? e.message : 'This file could not be read.'), 7000);
    }
  },
});
const impBtn = (c = 'btn') =>
  `<label class="${c}" style="cursor:pointer;position:relative">Import a save<input type="file" accept=".json,application/json,text/plain" data-ch="imp" aria-label="Import a save file" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px"></label>`;
const gRow = (g, full) =>
  `<li class="row wrap"><span>${g.orig ? clubBadge({ id: g.orig, c1: g.badge.c1, c2: g.badge.c2 }, 'bdg l') : badge(g.badge, 'bdg l')}</span><div class="grow" style="min-width:170px"><b>${esc(g.club)}</b><div class="sm muted">${g.season > 1 ? `Season ${g.season}, ` : ''}${g.over ? 'Season finished' : `Matchday ${g.round}`}${g.pos ? `, ${ord(g.pos)}` : ''}${g.gone && !(g.season > 1) ? ` · replaced ${esc(g.gone)}` : ''}</div><div class="sm muted">${g.label ? esc(g.label) + ' · ' : ''}Saved ${new Date(g.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div></div><div class="row wrap"><button class="btn p sml" ${act('load', g.id)}>Play</button>${full ? `<button class="btn sml" ${act('exp', g.id)}>Export</button><button class="btn sml" ${act('copy', g.id)}>Copy</button><button class="btn sml dang" ${act('del', g.id)}>Delete</button>` : ''}</div></li>`;
export function homeView() {
  return `<div class="stack"><div class="hero"><div class="demo"><canvas id="demo" aria-hidden="true"></canvas><span id="demot" class="sm"></span></div><h1>Swap Season 26/27</h1><p>Manage a club in the Premier League, the Championship or League One from the touchline, one match at a time.</p></div><div class="grid g2"><button class="choice big" ${act('new', 'take')}><b>Take over a club</b><span class="muted">Any of 68 clubs in three divisions, with its real squad.</span></button><button class="choice big" ${act('new', 'swap')}><b>Create your own club</b><span class="muted">Sign real players and take another club’s place.</span></button></div><div class="row wrap">${shelf.draft ? `<button class="btn big" ${act('draft')}>Continue set-up</button>` : ''}</div>
  ${
    shelf.games.length
      ? `<div class="card" style="margin-top:22px"><div class="hd"><h3>Your seasons</h3><button class="lnk" ${act('saves')}>Manage saves</button></div><ul class="li">${shelf.games
          .slice(0, 4)
          .map((g) => gRow(g))
          .join('')}</ul></div>`
      : ''
  }
  ${rescueCard()}
  <div class="grid g2" style="margin-top:22px"><div class="card stack"><h3>Move my save</h3><p class="muted">Your seasons are kept on this device. Export one here and import it on another.</p><div class="row wrap">${shelf.games.length ? `<button class="btn" ${act('saves')}>Export a save</button>` : ''}${impBtn()}</div></div><div class="card stack"><h3>About the data</h3><p class="muted">Squads, fixtures and results as of ${date(D.asOf, { day: 'numeric', month: 'long', year: 'numeric' })}. Ratings and values are our own estimates.</p><button class="btn" ${act('data')}>Sources</button><button class="btn" ${act('badges')}>Add club badges</button></div></div>
  <p class="sm muted" style="margin-top:18px">Unofficial fan-made game. Not connected with any league or club. Version ${APP_VERSION}.</p></div>`;
}
export function savesView() {
  return `<div class="stack"><div class="hd"><h1>Saves</h1><button class="btn" ${act(A.G ? 'tab' : 'home', A.G ? 'hub' : undefined)}>${A.G ? 'Back to your season' : 'Main menu'}</button></div><div class="card"><h3>On this device</h3>${shelf.games.length ? `<ul class="li">${shelf.games.map((g) => gRow(g, true)).join('')}</ul>` : '<p class="muted">No saves yet. Every season you start saves itself here as you play.</p>'}</div><div class="card stack"><h3>Move my save to another device</h3><ol style="list-style:decimal;padding-left:22px"><li>Press Export next to a save. You get a small file.</li><li>Send that file to your other device, for example by email, AirDrop or a cloud drive.</li><li>Open the game there, come to this page, and press Import a save.</li></ol><div>${impBtn('btn p')}</div><p class="sm muted">Importing never replaces a save you already have. On iPhone, the Home Screen app and Safari keep separate saves, so move your save if you switch between them. Clearing your browser’s website data deletes saves, so export one now and then as a backup.</p></div></div>`;
}
export function dataView() {
  const un = D.players.filter((p) => p.un);
  return `<div class="stack"><div class="hd"><h1>About the data</h1><button class="btn" ${act(A.G ? 'tab' : 'home', A.G ? 'hub' : undefined)}>${A.G ? 'Back to your season' : 'Main menu'}</button></div><p>Checked on <b>${date(D.asOf, { day: 'numeric', month: 'long', year: 'numeric' })}</b>: ${D.clubs.length} clubs, ${D.players.length} players, ${D.fixtures.length} fixtures and ${D.fixtures.filter((f) => f.s).length} results in the Premier League. Beyond it: ${worldNotes().clubs.length} clubs and ${worldNotes().players.toLocaleString('en-GB')} players in seven more leagues, with fixtures and results for the Championship and League One.</p><div class="grid g2"><div class="card"><h3>Estimated or uncertain</h3><ul style="list-style:disc;padding-left:20px">${[
    ...D.notes,
    'Player portraits are simple drawings. Skin, hair and beard were set by eye from the official player photos. Players without a photo have a plain drawing. For Spain, France, Italy and Germany the colours were read from the photos by computer, so a few will be a little off.',
    ...worldNotes().notes,
    'The cups use a shorter format than real life, and prize money, neutral grounds and dates are approximate. A few opponents from non-League and smaller European leagues have invented players.',
    'The characters of rival managers, friendships, leaders and rows in the dressing room are invented. They do not describe real people.',
    'The game has no official club badges, because they belong to the clubs. You can add your own pictures under Club badges.',
  ]
    .map((n) => `<li style="margin-top:7px">${esc(n)}</li>`)
    .join(
      '',
    )}</ul></div><div class="card"><h3>Sources</h3><ul class="li">${[...D.sources, ...worldNotes().sources].map((s) => `<li><a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.t)}</a></li>`).join('')}</ul></div></div>${[
    'pl',
    'ch',
    'l1',
  ]
    .map(
      (k) =>
        `<div class="card"><h3>${LEAGUES[k]} clubs</h3><div class="tw"><table><thead><tr><th class="t">Club</th><th class="t">Manager</th><th class="t">Stadium</th><th>Capacity (approx.)</th></tr></thead><tbody>${leagueData(
          k,
        )
          .clubs.map(
            (c) =>
              `<tr><td class="t"><span class="clb">${clubBadge(c, 'bdg s')}${esc(c.name)}</span></td><td class="t">${esc(c.mgr)}</td><td class="t">${esc(c.std)}</td><td>${c.cap ? c.cap.toLocaleString('en-GB') : '–'}</td></tr>`,
          )
          .join('')}</tbody></table></div></div>`,
    )
    .join('')}<div class="card"><h3>Players with details we could not verify</h3><ul>${un
    .map(
      (p) =>
        `<li class="row" style="padding:4px 0">${clubBadge(
          D.clubs.find((c) => c.id === p.c),
          'bdg s',
        )}<span class="grow">${esc(p.f)}</span><span class="sm muted">${p.un.join(', ')}</span></li>`,
    )
    .join('')}</ul></div></div>`;
}
