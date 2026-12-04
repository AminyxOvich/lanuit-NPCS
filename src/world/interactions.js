// OWNER: Person 2 + 5. Crosshair raycast + "E to interact".
// Any mesh becomes interactive by setting:
//   mesh.userData.interact = { type: 'exhibit' | 'portal' | 'quiz' | 'casino' | 'factcheck' | 'anomaly' | 'return', label: 'Read', ...data }
// The world can also make a prop usable on its own: { type: 'world', label, use(info, target) } (no handler needed).
// main.js registers one handler per type with onInteract(type, fn).
import * as THREE from 'three';
import { bus, EVENTS } from '../core/events.js';

const MAX_DISTANCE = 4.5;

// Handlers of the live instance, so the world can fire an interaction without the crosshair
// (e.g. walking through an open portal). Additive: E / Enter still work exactly as before.
let liveHandlers = null;
/** Runs the registered handler for `info.type` as if E was pressed. Returns false if none. */
export function triggerInteract(info, target = null) {
  const fn = liveHandlers?.get(info.type);
  if (!fn) return false;
  fn(info, target);
  return true;
}

export function createInteractions(camera, scene) {
  const ray = new THREE.Raycaster();
  ray.far = MAX_DISTANCE;
  const center = new THREE.Vector2(0, 0);
  const handlers = new Map();
  liveHandlers = handlers;
  let focused = null;
  let enabled = true;

  function findTarget(obj) {
    for (let o = obj; o; o = o.parent) if (o.userData?.interact) return o;
    return null;
  }

  window.addEventListener('keydown', (e) => {
    if (!enabled || (e.code !== 'KeyE' && e.code !== 'Enter') || !focused) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const info = focused.userData.interact;
    const fn = handlers.get(info.type) || (info.type === 'world' && info.use);
    if (fn) fn(info, focused); else console.warn(`[interact] no handler for type "${info.type}"`);
  });

  return {
    onInteract(type, fn) { handlers.set(type, fn); },
    setEnabled(v) { enabled = v; if (!v) this.clear(); },
    clear() { if (focused) { focused = null; bus.emit(EVENTS.EXHIBIT_FOCUSED, { target: null }); } },
    update() {
      if (!enabled) return;
      ray.setFromCamera(center, camera);
      const hit = ray.intersectObjects(scene.children, true).find((h) => h.object.visible);
      const target = hit ? findTarget(hit.object) : null;
      if (target !== focused) {
        focused = target;
        bus.emit(EVENTS.EXHIBIT_FOCUSED, { target: target ? target.userData.interact : null });
      }
    },
  };
}
