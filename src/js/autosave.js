// Saves the season as you play, and once more when the page is hidden or closed.
import * as store from './store.js';
import { A, toast } from './ui.js';
import { YOU, table } from './season.js';

// --- autosave ---------------------------------------------------------------
let st;
let busy = Promise.resolve();
let failed = false;
A.saveNow = () => {
  clearTimeout(st);
  const G = A.G;
  if (!G || G.temp) return busy; // a rescue mission is never saved
  let pos = null;
  try {
    pos = table(G).find((t) => t.id === YOU).pos;
  } catch {
    /* no table yet */
  }
  busy = busy
    .then(() => store.saveGame(G, pos))
    .then(
      () => {
        failed = false;
      },
      () => {
        if (!failed) {
          toast('Your progress could not be saved on this device. Export your save from the Saves page.', 7000);
        }
        failed = true;
      },
    );
  return busy;
};
/** Drops a save that is still waiting and lets one in progress finish. */
export function savesDone() {
  clearTimeout(st);
  return busy;
}
A.save = () => {
  clearTimeout(st);
  st = setTimeout(A.saveNow, 350);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && A.G) A.saveNow();
});
addEventListener('pagehide', () => {
  if (A.G) A.saveNow();
});
