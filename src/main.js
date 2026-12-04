// OWNER: Person 5 ONLY. Application entry point: wires world + UI + features + progression.
// Feature owners: you should not need to edit this file. If you do, ask Person 5.
import * as THREE from 'three';
import './styles.css';
import { bus, EVENTS } from './core/events.js';
import { gameStore } from './core/gameStore.js';
import { initProgression } from './core/progression.js';
import { CONTENT, getEra } from './core/config.js';
import { createMuseum, HUB, GALLERY } from './world/museumScene.js';
import { createPlayerController } from './world/playerController.js';
import { createInteractions } from './world/interactions.js';
import { mountHud } from './ui/hud.js';
import { openOverlay, isOverlayOpen } from './ui/overlay.js';
import { mountExhibitPanel } from './ui/exhibitPanel.js';
import { mountTouchControls, isTouchDevice } from './ui/touchControls.js';
import { mountQuiz } from './features/quiz/index.js';
import { mountCasinoWing } from './features/casino/index.js';
import { mountFactCheck } from './features/factcheck/index.js';
import { mountMascot } from './features/mascot/index.js';
import { getActiveAnomaly, checkAnomaly } from './features/anomalies/index.js';

// ---------- renderer ----------
const canvas = document.querySelector('#world');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 200);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- systems ----------
initProgression();
const museum = createMuseum(scene);
const player = createPlayerController(camera, canvas);
const interactions = createInteractions(camera, scene);
const hud = mountHud(document.querySelector('#hud'));
mountMascot({
  root: document.querySelector('#mascot'),
  getSnapshot: gameStore.getSnapshot, subscribe: gameStore.subscribe,
  on: bus.on, EVENTS, setSetting: gameStore.setSetting,
});

// ---------- navigation ----------
function goHub() {
  const s = HUB.spawn;
  player.teleport(s.x, s.z, s.yaw);
  gameStore.setLocation(gameStore.getSnapshot().currentEra, 'hub');
  bus.emit(EVENTS.ROOM_ENTERED, { eraId: gameStore.getSnapshot().currentEra, roomId: 'hub' });
}

async function enterEra(eraId) {
  const anomaly = getActiveAnomaly(eraId, gameStore.getSnapshot());
  await museum.loadEra(eraId, { anomaly });
  player.setColliders(museum.colliders());
  const s = GALLERY.spawn;
  player.teleport(s.x, s.z, s.yaw);
  gameStore.setLocation(eraId, 'gallery');
  bus.emit(EVENTS.ROOM_ENTERED, { eraId, roomId: 'gallery' });
  bus.emit(EVENTS.ERA_LOADED, { eraId, changed: !!anomaly });
}

// ---------- interactions: one handler per interact type ----------
interactions.onInteract('portal', ({ eraId, locked }) => {
  if (locked) return bus.emit(EVENTS.MASCOT_SAY, { text: `${getEra(eraId).label} is still locked. Pass the knowledge check of the previous era first.`, mood: 'force' });
  enterEra(eraId);
});
interactions.onInteract('return', () => goHub());
// Chrono's hologram (hub plinth, or the guide in a gallery): pressing E makes him talk (shown in the mascot bubble).
// mood 'force': the player asked, so the line shows even when the mascot's chatter is muted.
interactions.onInteract('mascot', () => {
  const s = gameStore.getSnapshot();
  if (s.currentRoom === 'gallery') {
    return bus.emit(EVENTS.MASCOT_SAY, { text: `I'm right here with you in ${getEra(s.currentEra).label}. Aim at an exhibit and press E to read it. The knowledge check is at the far end of the hall.`, mood: 'force' });
  }
  const open = s.unlockedEras.map((id) => getEra(id).label).join(', ');
  bus.emit(EVENTS.MASCOT_SAY, { text: `I'm Chrono, a hologram sent back from 2046. Open eras: ${open}. Portals are north, the casino is east, Info ou Intox is west.`, mood: 'force' });
});

function openExhibit(exhibitId, eraId) {
  const era = getEra(eraId), exhibit = era?.exhibits.find((e) => e.id === exhibitId);
  if (!exhibit) return false;
  openOverlay('exhibit', ({ root }) => mountExhibitPanel({ root, exhibit, era }), { title: 'Exhibit' });
  bus.emit(EVENTS.EXHIBIT_OPENED, { exhibit, eraId });
  return true;
}
interactions.onInteract('exhibit', ({ exhibitId, eraId }) => openExhibit(exhibitId, eraId));

interactions.onInteract('anomaly', ({ anomalyId, eraId }) => {
  const anomaly = checkAnomaly(eraId, anomalyId);
  if (!anomaly) return;
  openOverlay('anomaly', ({ root }) => { root.innerHTML = `<h3>Bug dans la matrice!</h3><p>${anomaly.description}</p>`; }, { title: anomaly.title });
  bus.emit(EVENTS.ANOMALY_FOUND, { anomaly, eraId });
});

function startQuiz(eraId) {
  openOverlay('quiz', ({ root, close }) => mountQuiz({
    root, eraId, questions: CONTENT.quizzes[eraId] || [], onClose: close,
    onQuizResult: (r) => bus.emit(EVENTS.QUIZ_RESULT, r),
  }), { title: `Knowledge check · ${getEra(eraId).label}` });
}
interactions.onInteract('quiz', ({ eraId }) => {
  if (gameStore.getSnapshot().quizPassed[eraId]) return bus.emit(EVENTS.TOAST, { text: 'Already passed. The next era is open in the hub.' });
  startQuiz(eraId);
});

// The casino is a room of the museum (east wing, built in this same scene by the casino module):
// walk through its doors in the rotunda, walk back out through them. Seated at a table, the player
// controller is paused (the casino looks around with the mouse itself); losing the mouse there is not a pause.
let casinoSeated = false;
const casinoWing = mountCasinoWing({
  scene, camera, renderer, uiRoot: document.body,
  eraId: gameStore.getSnapshot().currentEra,
  getCoins: () => gameStore.getSnapshot().coins,
  onCasinoResult: (r) => bus.emit(EVENTS.CASINO_RESULT, r),
  player: {
    setEnabled(on, keepLock) { casinoSeated = !on; player.controls.enabled = on; player.setEnabled(on, keepLock); interactions.setEnabled(on); },
    lock: () => player.lock(),
    setColliders: (list) => player.setColliders(list),
  },
  onExit: () => {
    casinoSeated = false;
    player.setColliders(museum.colliders());
    player.teleport(9.4, 0, Math.PI / 2); // back in the rotunda, in front of the casino doors
    const s = gameStore.getSnapshot();
    bus.emit(EVENTS.ROOM_ENTERED, { eraId: s.currentEra, roomId: 'hub' });
    // left the casino while still stuck on a failed quiz -> offer the choices again
    if (s.failedQuiz[s.currentEra] && !s.unlockedEras.includes(CONTENT.eras[CONTENT.eras.findIndex((e) => e.id === s.currentEra) + 1]?.id)) bus.emit(EVENTS.FAILURE_CHOICES, { eraId: s.currentEra });
  },
});
function openCasino() {
  if (isOverlayOpen()) document.querySelector('.overlay-close')?.click(); // e.g. from the failure choices
  casinoWing.enter(gameStore.getSnapshot().currentEra);
}
interactions.onInteract('casino', openCasino);

interactions.onInteract('factcheck', () => openOverlay('factcheck', ({ root }) => mountFactCheck({
  root, claims: CONTENT.factchecks, exhibits: CONTENT.eras.flatMap((e) => e.exhibits),
}), { title: 'Info ou intox ?' }));

// ---------- progression reactions ----------
bus.on(EVENTS.FAILURE_CHOICES, ({ eraId }) => {
  openOverlay('choices', ({ root, close }) => {
    root.innerHTML = `<p>You didn't pass this time. There's always a way forward:</p>
      <div class="choices">
        <button class="btn choice" data-c="retry">🔁 Retry the knowledge check</button>
        <button class="btn choice" data-c="explore">🔍 Explore the era again — something has changed</button>
        <button class="btn choice" data-c="casino">🎰 Try the casino (virtual tokens)</button>
      </div>`;
    root.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => {
      close();
      if (b.dataset.c === 'retry') startQuiz(eraId);
      if (b.dataset.c === 'explore') enterEra(eraId);
      if (b.dataset.c === 'casino') openCasino();
    }));
  }, { title: 'Choose your path' });
});

bus.on(EVENTS.ERA_UNLOCKED, () => museum.refreshPortals(gameStore.getSnapshot().unlockedEras));

// ---------- touch screens: move pad + E button ----------
let touch = null;
if (isTouchDevice()) {
  const el = document.createElement('div');
  el.className = 'touch-controls';
  document.body.append(el);
  touch = mountTouchControls(el);
}

// ---------- AI assistant commands (MCP -> /api/commands -> game) ----------
// The game stays in charge: commands that would skip progression are refused and explained.
const COMMAND_HANDLERS = {
  go_to_era: ({ eraId }) => {
    const era = getEra(eraId);
    if (!era) return `Unknown era "${eraId}".`;
    if (!gameStore.getSnapshot().unlockedEras.includes(eraId)) return `${era.label} is still locked: it has to be earned in the game.`;
    enterEra(eraId); return `Taking you to ${era.label}.`;
  },
  teleport_to_era: (args) => COMMAND_HANDLERS.go_to_era(args), // Person 4's MCP name, same rules
  go_to_hub: () => { goHub(); return 'Back to the hub.'; },
  open_exhibit: ({ exhibitId }) => {
    const era = CONTENT.eras.find((e) => e.exhibits.some((x) => x.id === exhibitId));
    if (!era) return `No exhibit "${exhibitId}" in the museum.`;
    if (!gameStore.getSnapshot().unlockedEras.includes(era.id)) return 'That exhibit is in an era you have not unlocked yet.';
    openExhibit(exhibitId, era.id); return null;
  },
};
// Only navigation here. mascot_say / highlight_exhibit are taken by the mascot's own poller (Person 4),
// so each reader asks the bridge for its own types and they never steal each other's commands.
const COMMAND_TYPES = Object.keys(COMMAND_HANDLERS).join(',');
let commandFailures = 0;
async function pollCommands() {
  try {
    const r = await fetch(`/api/commands?session=${encodeURIComponent(gameStore.getSnapshot().sessionId)}&types=${COMMAND_TYPES}`, { cache: 'no-store' });
    if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw new Error('no bridge');
    commandFailures = 0;
    for (const cmd of (await r.json()).commands || []) {
      const fn = COMMAND_HANDLERS[cmd.action];
      if (!fn) continue;
      const note = fn(cmd.args || {});
      if (note) bus.emit(EVENTS.TOAST, { text: `AI assistant: ${note}` });
    }
  } catch { commandFailures++; }
  // Static hosting has no bridge: stop asking after a few failures.
  if (commandFailures < 5) setTimeout(pollCommands, 1500);
}

bus.on(EVENTS.OVERLAY_OPENED, () => { player.setEnabled(false); interactions.setEnabled(false); touch?.setVisible(false); });
bus.on(EVENTS.OVERLAY_CLOSED, ({ name }) => {
  player.setEnabled(true); interactions.setEnabled(true); touch?.setVisible(true);
  const s = gameStore.getSnapshot();
  // Casino closed while still stuck on a failed quiz -> offer the choices again.
  if (name === 'casino' && s.failedQuiz[s.currentEra] && !s.unlockedEras.includes(CONTENT.eras[CONTENT.eras.findIndex((e) => e.id === s.currentEra) + 1]?.id)) {
    bus.emit(EVENTS.FAILURE_CHOICES, { eraId: s.currentEra });
  } else if (name === 'anomaly') {
    enterEra(s.currentEra); // rebuild without the glitch
  } else player.lock();
});

player.controls.addEventListener('unlock', () => {
  if (!isOverlayOpen() && !casinoSeated) hud.showStart(() => player.lock(), 'Resume');
});

// ---------- boot ----------
await museum.buildHub(gameStore.getSnapshot().unlockedEras);
player.setColliders(museum.colliders());
const saved = gameStore.getSnapshot();
if (saved.currentRoom === 'gallery') await enterEra(saved.currentEra); else goHub();
// dev only: jump to any era/room with ?era=2&room=right or Alt+1..9 / Alt+H,R,L,K (stripped from the build)
if (import.meta.env.DEV) await (await import('./dev/devJump.js')).installDevJump({ enterEra, goHub, player, gameStore });
hud.showStart(() => player.lock());
pollCommands();

const clock = new THREE.Clock();
let nearbyTimer = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  player.update(dt);
  interactions.update();
  museum.update(dt, clock.elapsedTime);
  museum.chronoLookAt(camera.position);
  casinoWing.update();
  if ((nearbyTimer += dt) > 0.5) { nearbyTimer = 0; gameStore.setNearby(museum.nearbyExhibits(camera.position)); }
  renderer.render(scene, camera);
});

if (import.meta.env.DEV) Object.assign(window, { museum2046: { gameStore, bus, EVENTS, enterEra, goHub, player, camera, casinoWing } });
