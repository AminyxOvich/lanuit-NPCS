// Tiny synthesized sound effects (WebAudio). No audio files, so no licensing to track.
// Each era shifts the waveform: era 1 bells, era 2 bright chiptune, era 3 soft sine, era 4 detuned "organic".

let ctx = null;
let muted = false;
let era = 1;
const WAVES = { 1: 'triangle', 2: 'square', 3: 'sine', 4: 'sawtooth' };

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.12, { when = 0, gain = 0.08, type, slide = 0 } = {}) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t = a.currentTime + when;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type || WAVES[era];
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  if (era === 4) o.detune.setValueAtTime((Math.random() - 0.5) * 40, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain * (era === 4 ? 0.5 : 1), t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  setEra(e) { era = e; },
  setMuted(m) { muted = m; },
  get muted() { return muted; },
  unlock() { ac(); },
  click() { tone(880, 0.05, { gain: 0.04 }); },
  chip() { tone(1400, 0.04, { gain: 0.05 }); tone(2100, 0.05, { when: 0.03, gain: 0.03 }); },
  tick() { tone(1200 + Math.random() * 300, 0.025, { gain: 0.025, type: 'square' }); },
  reelStop(i = 0) { tone(220 + i * 40, 0.08, { gain: 0.06 }); },
  card() { tone(500, 0.05, { gain: 0.03, type: 'triangle', slide: -200 }); },
  lose() { tone(330, 0.18, { gain: 0.05 }); tone(247, 0.3, { when: 0.15, gain: 0.05 }); },
  win(big = false) {
    const notes = big ? [523, 659, 784, 1047, 1319, 1568] : [523, 659, 784, 1047];
    notes.forEach((n, i) => tone(n, 0.16, { when: i * 0.09, gain: 0.07 }));
    if (big) notes.forEach((n, i) => tone(n * 1.5, 0.2, { when: 0.6 + i * 0.07, gain: 0.05 }));
  },
  jackpot() {
    for (let k = 0; k < 3; k++) [523, 659, 784, 1047, 784, 1047, 1319].forEach((n, i) => tone(n, 0.14, { when: k * 0.7 + i * 0.09, gain: 0.07 }));
  },
  unlock2() { [392, 523, 659, 784, 1047].forEach((n, i) => tone(n, 0.3, { when: i * 0.12, gain: 0.06, type: 'sine' })); },
};
