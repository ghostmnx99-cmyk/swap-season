// Makes the reference save for the current save version. Run once per SAVE_VERSION and never overwrite old ones.
import fs from 'fs';
import { makeGame } from './helpers.mjs';
import { playRound } from '../src/js/season.js';
import { exportText, SAVE_VERSION } from '../src/js/store.js';
const f = new URL(`./fixtures/save-v${SAVE_VERSION}.json`, import.meta.url);
if (fs.existsSync(f)) {
  console.log('Already exists, left alone.');
} else {
  const G = makeGame({ seed: 5, start: 'today', removed: 'FUL' });
  for (let i = 0; i < 6; i++) playRound(G);
  fs.writeFileSync(f, exportText(G));
  console.log('Written.');
}
