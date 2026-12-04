// OWNER: Person 2 (world).
// Background music: one real recording per place (public domain / CC0 / CC BY, see docs/ASSET_CREDITS.md),
// streamed from public/assets/audio/world/ only when that room is entered, looped, crossfaded.
// Routed through WebAudio gain nodes so volume/mute also works on iOS.
// Listens to ROOM_ENTERED; ducks while an overlay is open (the casino has its own sound).

const DIR = `${import.meta.env.BASE_URL}assets/audio/world/`;
const TRACKS = {
  hub: { file: 'hub-gymnopedie1-alciatore.mp3', title: 'Satie · Gymnopédie No. 1 (Robin Alciatore)' },
  '2006-2015': { file: 'era1-bach-air-usaf-strings.mp3', title: 'Bach · Air (U.S. Air Force Strings)' },
  '2016-2025': { file: 'era2-debussy-clair-de-lune.mp3', title: 'Debussy · Clair de lune (Laurens Goedhart)' },
  '2026-2035': { file: 'era3-infinite-perspective-macleod.mp3', title: 'Kevin MacLeod · Infinite Perspective (CC BY 4.0)' },
  '2036-2046': { file: 'era4-dreams-become-real-macleod.mp3', title: 'Kevin MacLeod · Dreams Become Real (CC BY 4.0)' },
};
const VOLUME = 0.5, DUCKED = 0.08, FADE = 2.5;

export function createAmbience({ bus, EVENTS }) {
  let ctx = null, master = null, current = null, muted = false, ducked = false, voiceDuck = false, wanted = 'hub';
  const players = new Map(); // name -> { el, gain }
  const listeners = new Set();
  try { muted = localStorage.getItem('m2046-music') === 'off'; } catch { /* private mode */ }

  const level = () => (muted ? 0 : ducked ? DUCKED : voiceDuck ? VOLUME * 0.35 : VOLUME);

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = level();
    master.connect(ctx.destination);
    play(wanted, true);
  }

  function player(name) {
    if (players.has(name)) return players.get(name);
    const t = TRACKS[name] || TRACKS.hub;
    const el = new Audio(DIR + t.file);
    el.loop = true; el.preload = 'auto'; el.crossOrigin = 'anonymous';
    const gain = ctx.createGain(); gain.gain.value = 0;
    ctx.createMediaElementSource(el).connect(gain); gain.connect(master);
    const p = { el, gain, title: t.title };
    players.set(name, p);
    return p;
  }

  function ramp(param, to, secs) {
    const now = ctx.currentTime;
    param.cancelScheduledValues(now); param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(to, now + secs);
  }

  function play(name, force = false) {
    wanted = TRACKS[name] ? name : 'hub';
    if (!ctx || (!force && current === wanted)) return;
    const prevName = current, prev = prevName && players.get(prevName);
    if (prev) { ramp(prev.gain.gain, 0, FADE); setTimeout(() => { if (current !== prevName) prev.el.pause(); }, FADE * 1000 + 100); }
    current = wanted;
    const p = player(wanted);
    p.el.play().catch(() => { /* waits for a user gesture */ });
    ramp(p.gain.gain, 1, FADE);
    listeners.forEach((fn) => fn(p.title));
  }

  function applyLevel() { if (ctx) ramp(master.gain, level(), 0.8); }

  const unlock = () => { init(); ctx?.resume?.(); const p = current && players.get(current); if (p?.el.paused) p.el.play().catch(() => {}); };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);

  bus.on(EVENTS.ROOM_ENTERED, ({ eraId, roomId }) => play(roomId === 'gallery' ? eraId : 'hub'));
  bus.on(EVENTS.OVERLAY_OPENED, () => { ducked = true; applyLevel(); });
  bus.on(EVENTS.OVERLAY_CLOSED, () => { ducked = false; applyLevel(); });

  return {
    play,
    get muted() { return muted; },
    get title() { return current ? players.get(current)?.title : TRACKS[wanted].title; },
    onTrack(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** Lower the music while the guide speaks. */
    duckForVoice(on) { voiceDuck = !!on; applyLevel(); },
    toggleMute() {
      muted = !muted;
      try { localStorage.setItem('m2046-music', muted ? 'off' : 'on'); } catch { /* ignore */ }
      init(); applyLevel();
      return muted;
    },
  };
}
