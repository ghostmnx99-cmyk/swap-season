// Optional crowd and whistle sounds, made in the browser. Off until the player turns them on.
import { pref } from './store.js';
let cx = null;
export const soundOn = () => pref('sound') === 'on';
export const setSound = (v) => {
  pref('sound', v ? 'on' : 'off');
  if (v) play('whistle');
};
function noise(sec, f, vol, up = 0.15) {
  const b = cx.createBuffer(1, cx.sampleRate * sec, cx.sampleRate);
  const d = b.getChannelData(0);
  let l = 0;
  for (let i = 0; i < d.length; i++) {
    l = l * 0.93 + (Math.random() * 2 - 1) * 0.07;
    d[i] = l * 6;
  }
  const s = cx.createBufferSource();
  const g = cx.createGain();
  const q = cx.createBiquadFilter();
  const t = cx.currentTime;
  s.buffer = b;
  q.type = 'bandpass';
  q.frequency.value = f;
  q.Q.value = 0.5;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + up);
  g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
  s.connect(q).connect(g).connect(cx.destination);
  s.start();
}
function peep(at, len) {
  const o = cx.createOscillator();
  const v = cx.createOscillator();
  const vg = cx.createGain();
  const g = cx.createGain();
  const t = cx.currentTime + at;
  o.type = 'square';
  o.frequency.value = 2350;
  v.frequency.value = 38;
  vg.gain.value = 90;
  v.connect(vg).connect(o.frequency);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.035, t + 0.02);
  g.gain.setValueAtTime(0.035, t + len - 0.03);
  g.gain.linearRampToValueAtTime(0, t + len);
  o.connect(g).connect(cx.destination);
  o.start(t);
  v.start(t);
  o.stop(t + len);
  v.stop(t + len);
}
export function play(k) {
  if (!soundOn()) return;
  try {
    cx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (cx.state === 'suspended') cx.resume();
    if (k === 'goal') noise(3.2, 850, 0.5);
    else if (k === 'against') noise(1.6, 380, 0.2);
    else if (k === 'ooh') noise(1.1, 620, 0.22, 0.25);
    else if (k === 'whistle') peep(0, 0.45);
    else if (k === 'end') {
      peep(0, 0.3);
      peep(0.42, 0.3);
      peep(0.84, 0.8);
    }
  } catch {
    /* sound is optional */
  }
}
