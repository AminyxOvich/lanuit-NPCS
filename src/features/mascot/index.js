// OWNER: Person 4 (feat/ai-mcp-matrix). Challenge "Faire revenir une mascotte d'antan".
// "Chrono", an original retro-futuristic robot guide from 2046.
// Context-aware, animated, sound-optional, and connected to the MCP command bridge.
//
// CONTRACT:
//   mountMascot({ root, getSnapshot, subscribe, on, EVENTS, setSetting }) -> { say(text, mood), destroy() }
// Read-only access to state (getSnapshot/subscribe). Settings go through setSetting (mascotMuted, mascotMinimized).
// Anyone can make Chrono talk with bus.emit(EVENTS.MASCOT_SAY, { text, mood }).
import { getEra, CONTENT, ERA_IDS } from '../../core/config.js';
import { getActiveAnomaly } from '../anomalies/index.js';

const CHRONO_SVG = `
  <svg class="mascot-svg" viewBox="0 0 64 64" width="46" height="46" aria-hidden="true">
    <line class="mascot-antenna" x1="32" y1="6" x2="32" y2="15" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
    <circle class="mascot-beacon" cx="32" cy="5.5" r="3" fill="currentColor"/>
    <rect x="12" y="15" width="40" height="32" rx="10" fill="#171b24" stroke="currentColor" stroke-width="2.5"/>
    <rect x="17" y="21" width="30" height="19" rx="5" fill="#0d1118" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2"/>
    <circle class="mascot-eye left" cx="25" cy="30" r="3.2" fill="currentColor"/>
    <circle class="mascot-eye right" cx="39" cy="30" r="3.2" fill="currentColor"/>
    <path class="mascot-mouth" d="M26 36 Q32 39 38 36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <rect x="24" y="49" width="16" height="5" rx="2.5" fill="currentColor" fill-opacity="0.7"/>
  </svg>`;

const MOOD_TONES = {
  neutral: [520, 660],
  happy: [587, 784, 988],
  sad: [440, 349],
  alert: [740, 520, 740],
};

/** Play a brief retro robot chirp via Web Audio when sound & mascot audio are enabled. */
function playChirp(audioRef, mood, snapshot) {
  if (snapshot.settings.mascotMuted || snapshot.settings.sound === false) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  try {
    if (!audioRef.ctx) audioRef.ctx = new Ctx();
    const ctx = audioRef.ctx;
    if (ctx.state === 'suspended') return; // respect browser autoplay rules
    const notes = MOOD_TONES[mood] || MOOD_TONES.neutral;
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = mood === 'alert' ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.035, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.065);
    });
  } catch { /* audio is strictly optional */ }
}

/** Build a non-spoiler quiz clue from the current era's exhibits. */
function buildQuizClue(era, snapshot) {
  const unseen = era.exhibits.filter((e) => !snapshot.discoveredExhibits.includes(e.id));
  if (unseen.length) {
    return `Tip: you haven't read “${unseen[0].title}” yet — inspecting all stands helps with the questions!`;
  }
  if (!era.verified) {
    return `Remember: ${era.label} contains imagined SCENARIOS, not confirmed future facts.`;
  }
  const sample = era.exhibits[Math.floor(Math.random() * era.exhibits.length)];
  return `Recall “${sample.title}” (${sample.year}): ${sample.short}.`;
}

/** Build a context-aware hint for the visitor's exact room, era, and progress. */
function buildHint(snapshot, activeOverlay) {
  const era = getEra(snapshot.currentEra) || CONTENT.eras[0];

  if (activeOverlay === 'quiz') {
    return { text: buildQuizClue(era, snapshot), mood: 'neutral' };
  }
  if (activeOverlay === 'factcheck') {
    return { text: 'Check three clues: an institutional source URL, an accurate year, and cautious wording.', mood: 'neutral' };
  }
  if (activeOverlay === 'casino') {
    return { text: 'Virtual tokens only! Winning while stuck on a failed quiz also unlocks the next era.', mood: 'neutral' };
  }

  if (snapshot.currentRoom === 'hub') {
    const nextLocked = CONTENT.eras.find((e) => !snapshot.unlockedEras.includes(e.id));
    if (!nextLocked && snapshot.quizPassed?.[ERA_IDS[ERA_IDS.length - 1]]) {
      return { text: 'All 4 eras are complete! Try the Info ou Intox terminal (west) or revisit any gallery.', mood: 'happy' };
    }
    const frontier = [...CONTENT.eras].reverse().find((e) => snapshot.unlockedEras.includes(e.id)) || era;
    return {
      text: `Era ${frontier.label} is open: walk to its portal on the north wall and press E. Casino is east, Info ou Intox is west.`,
      mood: 'neutral',
    };
  }

  const anomaly = getActiveAnomaly(era.id, snapshot);
  if (anomaly) {
    return { text: `Timeline glitch detected: ${anomaly.hint}`, mood: 'alert' };
  }

  const nearbyUnseen = (snapshot.nearbyExhibits || [])
    .map((id) => era.exhibits.find((e) => e.id === id))
    .find((e) => e && !snapshot.discoveredExhibits.includes(e.id));
  if (nearbyUnseen) {
    return { text: `You are right next to “${nearbyUnseen.title}” (${nearbyUnseen.year}) — press E to inspect it!`, mood: 'neutral' };
  }

  const unseen = era.exhibits.filter((e) => !snapshot.discoveredExhibits.includes(e.id));
  if (unseen.length) {
    return { text: `${unseen.length} exhibit${unseen.length > 1 ? 's' : ''} left in ${era.label}. Look for “${unseen[0].title}”.`, mood: 'neutral' };
  }

  if (!snapshot.quizPassed?.[era.id]) {
    return { text: 'You read every exhibit here! Walk to the knowledge check terminal at the far end of the gallery.', mood: 'happy' };
  }

  return { text: `Era ${era.label} is cleared! Head back through the entrance portal to enter the next era in the hub.`, mood: 'happy' };
}

export function mountMascot({ root, getSnapshot, subscribe, on, EVENTS, setSetting }) {
  root.innerHTML = `
    <div class="mascot" data-mood="neutral">
      <button class="mascot-face" type="button" aria-label="Chrono, your 2046 robot guide. Click to show or hide.">
        ${CHRONO_SVG}
      </button>
      <div class="mascot-bubble" role="status" aria-live="polite">
        <div class="mascot-header">
          <span class="mascot-name">CHRONO · 2046</span>
          <span class="mascot-badge" data-badge>GUIDE</span>
        </div>
        <p class="mascot-text"></p>
        <div class="row">
          <button class="btn ghost mascot-hint" type="button">Hint</button>
          <button class="btn ghost mute" type="button">Mute</button>
          <button class="btn ghost mascot-hide" type="button">Hide</button>
        </div>
      </div>
      <button class="btn ghost mascot-show" type="button" hidden style="align-self:center">Show Chrono</button>
    </div>`;

  const box = root.querySelector('.mascot');
  const textEl = root.querySelector('.mascot-text');
  const badgeEl = root.querySelector('.mascot-badge');
  const hintBtn = root.querySelector('.mascot-hint');
  const muteBtn = root.querySelector('.mute');
  const faceBtn = root.querySelector('.mascot-face');
  const bubble = root.querySelector('.mascot-bubble');
  const showBtn = root.querySelector('.mascot-show');
  // The bubble tucks itself away 10 s after Chrono speaks; Hide / Show Chrono toggle it by hand.
  let tuckTimer = 0;
  const tuck = (hide) => { bubble.style.display = hide ? 'none' : ''; showBtn.hidden = !hide || box.classList.contains('min'); };
  const tuckLater = () => { clearTimeout(tuckTimer); tuckTimer = setTimeout(() => tuck(true), 10000); };
  root.querySelector('.mascot-hide').addEventListener('click', () => { clearTimeout(tuckTimer); tuck(true); });
  showBtn.addEventListener('click', () => { tuck(false); tuckLater(); });
  const audioRef = { ctx: null };
  let activeOverlay = null;
  let lastCommandTime = 0;
  // Era 3 has its own in-world guide (ECHO), so Chrono stays hidden and silent in that gallery.
  const QUIET_ERAS = new Set(['2026-2035']);
  let quiet = false;
  const setQuiet = (q) => { quiet = q; root.style.display = q ? 'none' : ''; };

  const apply = (s) => {
    box.classList.toggle('min', !!s.settings.mascotMinimized);
    muteBtn.textContent = s.settings.mascotMuted ? 'Unmute' : 'Mute';
    muteBtn.setAttribute('aria-pressed', String(!!s.settings.mascotMuted));
  };
  apply(getSnapshot());
  const unsub = subscribe(apply);

  function say(text, mood = 'neutral', { force = false } = {}) {
    const s = getSnapshot();
    const isForced = force || mood === 'force';
    const visualMood = mood === 'force' ? 'neutral' : mood;
    if (quiet || (s.settings.mascotMuted && !isForced)) return;
    textEl.textContent = text;
    box.dataset.mood = visualMood;
    badgeEl.textContent = visualMood === 'alert' ? 'MATRIX ALERT' : visualMood === 'happy' ? 'SYNCED' : 'GUIDE';
    if (s.settings.mascotMinimized && isForced) setSetting('mascotMinimized', false);
    playChirp(audioRef, visualMood, s);
    tuck(false); tuckLater();
  }

  function unlockAudio() {
    if (audioRef.ctx?.state === 'suspended') audioRef.ctx.resume().catch(() => {});
  }

  faceBtn.addEventListener('click', () => {
    unlockAudio();
    setSetting('mascotMinimized', !getSnapshot().settings.mascotMinimized);
  });
  muteBtn.addEventListener('click', () => {
    unlockAudio();
    setSetting('mascotMuted', !getSnapshot().settings.mascotMuted);
  });
  hintBtn.addEventListener('click', () => {
    unlockAudio();
    const { text, mood } = buildHint(getSnapshot(), activeOverlay);
    say(text, mood, { force: true });
  });

  // Poll the state bridge for MCP-triggered mascot/highlight commands (gracefully disabled on static hosts).
  let bridgeDisabled = false;
  let polling = false;
  const pollTimer = setInterval(async () => {
    if (bridgeDisabled || polling) return;
    polling = true;
    try {
      const s = getSnapshot();
      const res = await fetch(`/api/commands?session=${encodeURIComponent(s.sessionId)}&types=mascot_say,highlight_exhibit`);
      if (res.status === 404 || res.status === 405) { bridgeDisabled = true; return; }
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) return;
      const data = await res.json();
      for (const cmd of data.commands || []) {
        if (cmd.type === 'mascot_say' && cmd.payload?.text) {
          say(String(cmd.payload.text).slice(0, 260), cmd.payload.mood || 'neutral', { force: true });
        } else if (cmd.type === 'highlight_exhibit' && cmd.payload?.exhibitTitle) {
          const msg = `AI Guide spotlight: look for “${cmd.payload.exhibitTitle}” (${cmd.payload.eraLabel || 'museum gallery'}).`;
          say(msg, 'happy', { force: true });
        }
      }
    } catch { /* bridge unavailable in static mode */ }
    finally { polling = false; }
  }, 2500);

  const offs = [
    on(EVENTS.MASCOT_SAY, ({ text, mood }) => say(text, mood)),
    on(EVENTS.ROOM_ENTERED, ({ roomId, eraId }) => {
      setQuiet(roomId === 'gallery' && QUIET_ERAS.has(eraId));
      if (roomId !== 'hub') return;
      const now = Date.now();
      if (now - lastCommandTime < 400) return;
      lastCommandTime = now;
      const { text, mood } = buildHint({ ...getSnapshot(), currentRoom: 'hub', currentEra: eraId }, null);
      say(text, mood);
    }),
    on(EVENTS.ERA_LOADED, ({ eraId, changed }) => {
      const era = getEra(eraId);
      if (changed) {
        say('Wait… my sensors detect a timeline glitch in this gallery! Inspect the stands closely.', 'alert');
      } else {
        say(`Welcome to ${era.label}: ${era.summary}${era.verified ? '' : ' Remember: everything here is an imagined scenario.'}`, 'neutral');
      }
    }),
    on(EVENTS.EXHIBIT_OPENED, ({ exhibit }) => {
      if (!exhibit) return;
      say(
        exhibit.historical
          ? `Archived fact (${exhibit.year}): ${exhibit.title}. Check the source link for verified details!`
          : `Scenario (${exhibit.year}): ${exhibit.title} is an imagined possibility, not a confirmed future event.`,
        'neutral'
      );
    }),
    on(EVENTS.OVERLAY_OPENED, ({ name }) => {
      activeOverlay = name;
      hintBtn.textContent = name === 'quiz' ? 'Quiz clue' : 'Hint';
      if (name === 'quiz') say('Knowledge check! Click “Quiz clue” if you want a memory nudge.', 'neutral');
      else if (name === 'factcheck') say('Info ou Intox: compare sources, dates, and cautious language.', 'neutral');
      else if (name === 'casino') say('Casino du Temps uses virtual tokens only — good luck!', 'neutral');
    }),
    on(EVENTS.OVERLAY_CLOSED, () => {
      activeOverlay = null;
      hintBtn.textContent = 'Hint';
    }),
    on(EVENTS.QUIZ_RESULT, ({ passed }) => {
      say(
        passed
          ? 'Brilliant! A new era portal just lit up in the hub.'
          : 'No worries! You can retry, hunt the matrix glitch in the gallery, or try the casino.',
        passed ? 'happy' : 'sad'
      );
    }),
    on(EVENTS.FAILURE_CHOICES, () => {
      say('Every timeline has another route: retry the quiz, explore again to find the anomaly, or visit the casino.', 'neutral');
    }),
    on(EVENTS.CASINO_RESULT, ({ won, reward = 0 }) => {
      say(
        won
          ? `Jackpot! +${reward} virtual tokens — check if the next era unlocked!`
          : 'Not this spin. You can always return to the gallery or retry the quiz.',
        won ? 'happy' : 'neutral'
      );
    }),
    on(EVENTS.ANOMALY_FOUND, () => say('You fixed the Bug dans la matrice! The timeline is restored and the next era is open.', 'happy')),
    on(EVENTS.ERA_UNLOCKED, ({ eraId }) => {
      const era = getEra(eraId);
      if (era) say(`Portal unlocked: ${era.label} (${era.title}) is now open in the hub!`, 'happy');
    }),
  ];

  say('Hi, I am Chrono! I came back from 2046 to guide you. Click the scene to look around and walk with WASD.', 'force');

  return {
    say,
    destroy() {
      clearInterval(pollTimer); clearTimeout(tuckTimer);
      unsub();
      offs.forEach((f) => f());
      try { audioRef.ctx?.close?.(); } catch {}
    },
  };
}
