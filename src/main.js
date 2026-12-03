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
import { mountQuiz } from './features/quiz/index.js';
import { mountCasino } from './features/casino/index.js';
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

interactions.onInteract('exhibit', ({ exhibitId, eraId }) => {
  const era = getEra(eraId), exhibit = era.exhibits.find((e) => e.id === exhibitId);
  openOverlay('exhibit', ({ root }) => mountExhibitPanel({ root, exhibit, era }), { title: 'Exhibit' });
  bus.emit(EVENTS.EXHIBIT_OPENED, { exhibit, eraId });
});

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

function openCasino() {
  const eraId = gameStore.getSnapshot().currentEra;
  openOverlay('casino', ({ root }) => mountCasino({
    root, eraId, getCoins: () => gameStore.getSnapshot().coins,
    onCasinoResult: (r) => bus.emit(EVENTS.CASINO_RESULT, r),
  }), { title: 'Casino du temps' });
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

bus.on(EVENTS.OVERLAY_OPENED, () => { player.setEnabled(false); interactions.setEnabled(false); });
bus.on(EVENTS.OVERLAY_CLOSED, ({ name }) => {
  player.setEnabled(true); interactions.setEnabled(true);
  const s = gameStore.getSnapshot();
  // Casino closed while still stuck on a failed quiz -> offer the choices again.
  if (name === 'casino' && s.failedQuiz[s.currentEra] && !s.unlockedEras.includes(CONTENT.eras[CONTENT.eras.findIndex((e) => e.id === s.currentEra) + 1]?.id)) {
    bus.emit(EVENTS.FAILURE_CHOICES, { eraId: s.currentEra });
  } else if (name === 'anomaly') {
    enterEra(s.currentEra); // rebuild without the glitch
  } else player.lock();
});

player.controls.addEventListener('unlock', () => {
  if (!isOverlayOpen()) hud.showStart(() => player.lock(), 'Resume');
});

// ---------- boot ----------
await museum.buildHub(gameStore.getSnapshot().unlockedEras);
player.setColliders(museum.colliders());
const saved = gameStore.getSnapshot();
if (saved.currentRoom === 'gallery') await enterEra(saved.currentEra); else goHub();
hud.showStart(() => player.lock());

const clock = new THREE.Clock();
let nearbyTimer = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  player.update(dt);
  interactions.update();
  museum.update(dt);
  if ((nearbyTimer += dt) > 0.5) { nearbyTimer = 0; gameStore.setNearby(museum.nearbyExhibits(camera.position)); }
  renderer.render(scene, camera);
});

if (import.meta.env.DEV) Object.assign(window, { museum2046: { gameStore, bus, EVENTS, enterEra, goHub, player, camera } });
