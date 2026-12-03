// OWNER: Person 4 (feat/ai-mcp-matrix). Challenge "Faire revenir une mascotte d'antan".
// "Chrono", an original robot guide. Context-aware, can be muted or minimized.
//
// CONTRACT:
//   mountMascot({ root, getSnapshot, subscribe, on, EVENTS, setSetting }) -> { say(text, mood), destroy() }
// Read-only access to state (getSnapshot/subscribe). Settings go through setSetting (mascotMuted, mascotMinimized).
// Anyone can make Chrono talk with bus.emit(EVENTS.MASCOT_SAY, { text }).
//
// TODO(Person 4): 3D model (mascot.glb) or nicer sprite, voice/sfx, more contextual hints, quiz-hint button.
import { getEra, CONTENT } from '../../core/config.js';

export function mountMascot({ root, getSnapshot, subscribe, on, EVENTS, setSetting }) {
  root.innerHTML = `
    <div class="mascot" data-state>
      <button class="mascot-face" aria-label="Chrono, your guide. Click to show or hide.">◕‿◕</button>
      <div class="mascot-bubble" role="status" aria-live="polite"><p></p>
        <div class="row"><button class="btn ghost mute">Mute</button><button class="btn ghost mascot-hint">Hint</button></div></div>
    </div>`;
  const box = root.querySelector('.mascot'), p = root.querySelector('p');
  const apply = (s) => {
    box.classList.toggle('min', s.settings.mascotMinimized);
    root.querySelector('.mute').textContent = s.settings.mascotMuted ? 'Unmute' : 'Mute';
  };
  apply(getSnapshot());
  const unsub = subscribe(apply);

  function say(text, mood = 'neutral') {
    const s = getSnapshot();
    if (s.settings.mascotMuted && mood !== 'force') return;
    p.textContent = text; box.dataset.mood = mood;
    if (s.settings.mascotMinimized && mood === 'force') setSetting('mascotMinimized', false);
  }

  function hint() {
    const s = getSnapshot();
    const era = getEra(s.currentEra);
    if (s.currentRoom === 'hub') return `Era ${era.label} is open: walk to its portal on the north wall and press E. The casino is east, Info ou Intox is west.`;
    const anomaly = CONTENT.anomalies.find((a) => a.eraId === era.id && s.failedQuiz[era.id] && !s.discoveredAnomalies.includes(a.id));
    if (anomaly) return anomaly.hint;
    const unseen = era.exhibits.filter((e) => !s.discoveredExhibits.includes(e.id));
    if (unseen.length) return `There are ${unseen.length} exhibits left to read here. Try “${unseen[0].title}”.`;
    return 'You have seen everything here. The knowledge check is at the far end of the gallery.';
  }

  root.querySelector('.mascot-face').addEventListener('click', () => setSetting('mascotMinimized', !getSnapshot().settings.mascotMinimized));
  root.querySelector('.mute').addEventListener('click', () => setSetting('mascotMuted', !getSnapshot().settings.mascotMuted));
  root.querySelector('.mascot-hint').addEventListener('click', () => say(hint(), 'force'));

  const offs = [
    on(EVENTS.MASCOT_SAY, ({ text, mood }) => say(text, mood)),
    on(EVENTS.ERA_LOADED, ({ eraId, changed }) => {
      const era = getEra(eraId);
      say(changed ?'Wait… something here changed since last time. Look closely.' :
        `Welcome to ${era.label}: ${era.summary}${era.verified ? '' : ' Remember: everything here is an imagined scenario.'}`);
    }),
    on(EVENTS.QUIZ_RESULT, ({ passed }) => say(passed ? 'Brilliant! A new portal just lit up in the hub.' : 'No worries. You can retry, explore again, or try your luck at the casino.', passed ? 'happy' : 'sad')),
    on(EVENTS.ANOMALY_FOUND, () => say('You found the glitch! The timeline is fixed, and the next era is open.', 'happy')),
  ];
  say('Hi, I am Chrono! I came back from 2046 to guide you. Click the scene to look around and walk with WASD.', 'force');

  return { say, destroy() { unsub(); offs.forEach((f) => f()); } };
}
