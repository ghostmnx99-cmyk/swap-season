// Works offline, and offers new versions when they are ready.
import { A, on, act, toast } from './ui.js';

// --- offline app and updates ------------------------------------------------------
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  const had = !!navigator.serviceWorker.controller;
  let wait = null;
  let going = false;
  const offer = (w) => {
    wait = w;
    toast(`A new version is ready. <button class="btn p sml" ${act('update')}>Update</button>`, 0);
  };
  on({
    update: async () => {
      if (A.G) await A.saveNow();
      going = true;
      wait.postMessage('skip');
    },
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (had && going) location.reload();
  });
  addEventListener('load', async () => {
    try {
      const r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
      if (r.waiting && had) offer(r.waiting);
      r.addEventListener('updatefound', () => {
        const w = r.installing;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w);
        });
      });
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) r.update().catch(() => {});
      });
    } catch {
      /* the game still works online */
    }
  });
}
