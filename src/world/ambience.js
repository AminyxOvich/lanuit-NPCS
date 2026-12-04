// OWNER: Person 2 (world).
// Calm generative background music, one theme per place (hub + each era), made live with
// WebAudio: no audio files, so nothing to license. Soft pads + a slow plucked melody,
// low-passed and reverberated, crossfading when you change room.
// Listens to ROOM_ENTERED; ducks while an overlay is open (the casino has its own sound).

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

// chords are semitone offsets from root; scale is used by the melody
const THEMES = {
  hub: { root: 50, chords: [[0, 7, 12, 16], [5, 12, 16, 21], [9, 12, 16, 19], [7, 11, 14, 19]], scale: [0, 2, 4, 7, 9, 12, 14, 16], pad: 'sine', pluck: 'triangle', step: 0.9, density: 0.45, cutoff: 1500, chordSec: 9 },
  '2006-2015': { root: 45, chords: [[0, 7, 12, 15], [5, 8, 12, 17], [3, 7, 10, 15], [7, 10, 14, 19]], scale: [0, 2, 3, 5, 7, 9, 10, 12, 14], pad: 'sine', pluck: 'triangle', step: 0.55, density: 0.6, cutoff: 1700, chordSec: 8 },
  '2016-2025': { root: 52, chords: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 18]], scale: [0, 2, 4, 7, 9, 11, 12, 14, 16], pad: 'sine', pluck: 'sine', step: 0.7, density: 0.5, cutoff: 2000, chordSec: 8 },
  '2026-2035': { root: 53, chords: [[0, 7, 11, 14, 18], [2, 9, 12, 16], [7, 11, 14, 18], [4, 11, 14, 19]], scale: [0, 2, 4, 6, 7, 9, 11, 12, 14], pad: 'triangle', pluck: 'sine', step: 0.45, density: 0.55, cutoff: 1300, chordSec: 10, lfo: true },
  '2036-2046': { root: 41, chords: [[0, 7, 14, 15], [-2, 5, 12, 14], [3, 10, 15, 19], [5, 12, 17, 20]], scale: [0, 2, 3, 7, 10, 12, 14, 15, 19], pad: 'sine', pluck: 'sine', step: 1.1, density: 0.35, cutoff: 1100, chordSec: 12, lfo: true },
};

export function createAmbience({ bus, EVENTS }) {
  let ctx = null, master = null, reverb = null, current = null, muted = false, ducked = false, wanted = 'hub';
  try { muted = localStorage.getItem('m2046-music') === 'off'; } catch { /* private mode */ }

  function impulse(seconds = 3.2) {
    const len = ctx.sampleRate * seconds, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return buf;
  }

  function level() { return muted ? 0 : ducked ? 0.015 : 0.09; }

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    reverb = ctx.createConvolver(); reverb.buffer = impulse();
    const wet = ctx.createGain(); wet.gain.value = 0.55;
    master.connect(comp); comp.connect(ctx.destination);
    reverb.connect(wet); wet.connect(master);
    master.gain.linearRampToValueAtTime(level(), ctx.currentTime + 3);
    play(wanted);
  }

  function voice(theme, out, freq, t, dur, type, gain, attack, release) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    o.detune.value = (Math.random() - 0.5) * 8;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.setValueAtTime(gain, t + Math.max(attack, dur - release));
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function startTheme(name) {
    const th = THEMES[name] || THEMES.hub;
    const bus = ctx.createGain(); bus.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = th.cutoff; lp.Q.value = 0.4;
    bus.connect(lp); lp.connect(master); lp.connect(reverb);
    let lfo = null;
    if (th.lfo) {
      lfo = ctx.createOscillator(); const depth = ctx.createGain();
      lfo.frequency.value = 0.05; depth.gain.value = th.cutoff * 0.35;
      lfo.connect(depth); depth.connect(lp.frequency); lfo.start();
    }
    bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 3);
    let chordIdx = 0, nextChord = ctx.currentTime + 0.1, nextNote = ctx.currentTime + 1.5, lastDeg = 3;
    const tick = () => {
      const now = ctx.currentTime, ahead = now + 0.6;
      while (nextChord < ahead) {
        const chord = th.chords[chordIdx++ % th.chords.length];
        for (const n of chord) voice(th, bus, midi(th.root + n), nextChord, th.chordSec + 2.5, th.pad, 0.05, 2.5, 3);
        voice(th, bus, midi(th.root - 12 + chord[0]), nextChord, th.chordSec + 2.5, 'sine', 0.06, 3, 3);
        nextChord += th.chordSec;
      }
      while (nextNote < ahead) {
        if (Math.random() < th.density) {
          lastDeg = Math.max(0, Math.min(th.scale.length - 1, lastDeg + Math.round((Math.random() - 0.5) * 3)));
          voice(th, bus, midi(th.root + 12 + th.scale[lastDeg]), nextNote, 2.6, th.pluck, 0.045, 0.02, 2.4);
        }
        nextNote += th.step * (Math.random() < 0.2 ? 2 : 1);
      }
    };
    const timer = setInterval(tick, 200); tick();
    return {
      stop() {
        clearInterval(timer);
        const t = ctx.currentTime;
        bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0, t + 2.5);
        setTimeout(() => { bus.disconnect(); lfo?.stop(); }, 6000);
      },
    };
  }

  function play(name) {
    wanted = name;
    if (!ctx || current?.name === name) return;
    current?.handle.stop();
    current = { name, handle: startTheme(name) };
  }

  function applyLevel() {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(level(), t + 0.8);
  }

  const unlock = () => { init(); ctx?.resume?.(); };
  window.addEventListener('pointerdown', unlock, { once: false, passive: true });
  window.addEventListener('keydown', unlock, { once: false });

  bus.on(EVENTS.ROOM_ENTERED, ({ eraId, roomId }) => play(roomId === 'gallery' ? eraId : 'hub'));
  bus.on(EVENTS.OVERLAY_OPENED, () => { ducked = true; applyLevel(); });
  bus.on(EVENTS.OVERLAY_CLOSED, () => { ducked = false; applyLevel(); });

  return {
    play,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      try { localStorage.setItem('m2046-music', muted ? 'off' : 'on'); } catch { /* ignore */ }
      init(); applyLevel();
      return muted;
    },
  };
}
