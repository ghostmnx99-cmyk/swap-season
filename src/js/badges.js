// The player's own club badge pictures. They never leave the device.
import * as store from './store.js';
import { A, on, act, esc, render, toast } from './ui.js';
import { clubBadge, setOwn } from './badge.js';
import { everyone, leagueList } from './world.js';

// --- the player's own badge pictures ------------------------------------------------
let own = {};
const WORD = {
  ARS: 'arsenal',
  AVL: 'villa',
  BOU: 'bournemouth',
  BRE: 'brentford',
  BHA: 'brighton',
  CHE: 'chelsea',
  COV: 'coventry',
  CRY: 'palace',
  EVE: 'everton',
  FUL: 'fulham',
  HUL: 'hull',
  IPS: 'ipswich',
  LEE: 'leeds',
  LIV: 'liverpool',
  MCI: 'man[a-z]*[^a-z]*city|mcfc',
  MUN: 'man[a-z]*[^a-z]*u|mufc',
  NEW: 'newcastle',
  NFO: 'forest',
  SUN: 'sunderland',
  TOT: 'tottenham|spurs',
};
const bare = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z]/g, '');
/** The club a picture belongs to, from its file name: a full club name first, then the usual short ones. */
export function whose(file) {
  const l = [...everyone().clubs.values()].map((c) => [c.id, bare(c.name)]).sort((a, b) => b[1].length - a[1].length);
  const f = bare(file.replace(/\.\w+$/, ''));
  const full = l.find((x) => f.includes(x[1]));
  if (full) return full[0];
  const word = Object.keys(WORD).find(
    (k) => new RegExp(WORD[k], 'i').test(file) || file.toUpperCase().startsWith(k + '.'),
  );
  if (word) return word;
  const part = f.length > 3 ? l.filter((x) => x[1].includes(f)) : [];
  return part.length === 1 ? part[0][0] : undefined;
}
const small = (f) =>
  new Promise((ok, no) => {
    const u = URL.createObjectURL(f);
    const i = new Image();
    i.onload = () => {
      const c = document.createElement('canvas');
      const w = i.naturalWidth || 128;
      const h = i.naturalHeight || 128;
      const k = 128 / Math.max(w, h);
      c.width = c.height = 128;
      c.getContext('2d').drawImage(i, (128 - w * k) / 2, (128 - h * k) / 2, w * k, h * k);
      URL.revokeObjectURL(u);
      ok(c.toDataURL('image/png'));
    };
    i.onerror = () => {
      URL.revokeObjectURL(u);
      no();
    };
    i.src = u;
  });
export async function loadBadges() {
  own = setOwn(await store.get('badges'));
}
const keep = async () => {
  own = setOwn(own);
  await store.put('badges', own);
  render();
};
on({
  bdOne: async (_, el) => {
    const f = el.files?.[0];
    if (!f) return;
    try {
      own[el.dataset.k] = await small(f);
      await keep();
    } catch {
      toast('That picture could not be opened.');
    }
  },
  bdDel: async (id) => {
    delete own[id];
    await keep();
  },
  bdMany: async (_, el) => {
    let n = 0;
    const miss = [];
    for (const f of [...(el.files || [])]) {
      const id = whose(f.name);
      try {
        if (!id) throw 0;
        own[id] = await small(f);
        n++;
      } catch {
        miss.push(f.name);
      }
    }
    await keep();
    toast(
      `${n} badge${n === 1 ? '' : 's'} added.${miss.length ? ` Not matched to a club: ${esc(miss.slice(0, 3).join(', '))}.` : ''}`,
      6000,
    );
  },
});
const pick = (k, t, many) =>
  `<label class="btn sml ${many ? 'p' : ''}" style="position:relative;cursor:pointer">${t}<input type="file" accept="image/*" ${many ? 'multiple' : ''} data-ch="${many ? 'bdMany' : 'bdOne'}" data-k="${k}" aria-label="${t}" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px"></label>`;
export function badgesView() {
  return `<div class="stack"><div class="hd"><h1>Club badges</h1><button class="btn" ${act(A.G ? 'tab' : 'home', A.G ? 'hub' : undefined)}>${A.G ? 'Back to your season' : 'Main menu'}</button></div><p>The real badges belong to the clubs, so the game cannot include them. You can add pictures you have saved yourself. They stay on this device and show everywhere in the game.</p><div class="row wrap">${pick('', 'Add several at once', true)}<span class="sm muted grow" style="min-width:200px">Name each file after its club, such as arsenal.png or real-madrid.png.</span></div>${leagueList()
    .map(
      ([k, n]) =>
        `<details class="card" ${k === 'pl' ? 'open' : ''}><summary class="b">${n}</summary><ul class="li" style="margin-top:10px">${[
          ...everyone().clubs.values(),
        ]
          .filter((c) => c.lg === k)
          .map(
            (c) =>
              `<li class="row">${clubBadge(c, 'bdg m')}<b class="grow">${esc(c.name)}</b>${own[c.id] ? `<button class="btn sml" ${act('bdDel', c.id)} aria-label="Remove the ${esc(c.name)} picture">Remove</button>` : ''}${pick(c.id, own[c.id] ? 'Change' : 'Add')}</li>`,
          )
          .join('')}</ul></details>`,
    )
    .join('')}</div>`;
}
