// OWNER: Person 2 (world). First-person controls with simple wall collision.
//   WASD / ZQSD move · Shift sprint · mouse look (click to lock) · arrows turn
// Colliders are axis-aligned boxes on the XZ plane: { minX, maxX, minZ, maxZ }.
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const WALK = 4.2, SPRINT = 7.5, TURN = 2.2, RADIUS = 0.35, EYE = 1.65;

// Floor height under the player (steps, landings). The museum sets it; default is flat.
let groundAt = () => 0;
export function setGroundHeight(fn) { groundAt = typeof fn === 'function' ? fn : () => 0; }

export function createPlayerController(camera, domElement) {
  const controls = new PointerLockControls(camera, domElement);
  const keys = new Set();
  let colliders = [];
  let enabled = true;

  const down = (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    keys.add(e.code);
  };
  const up = (e) => keys.delete(e.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => keys.clear());
  // Pointer lock can be refused (iframes, some embedded browsers): catch it and fall back to drag-to-look.
  function safeLock() {
    if (!enabled) return;
    try { domElement.requestPointerLock?.()?.catch?.(() => {}); } catch { /* unsupported */ }
  }
  domElement.addEventListener('click', safeLock);
  let dragging = false;
  domElement.addEventListener('pointerdown', () => { dragging = !controls.isLocked; });
  window.addEventListener('pointerup', () => { dragging = false; });
  domElement.addEventListener('pointermove', (e) => {
    if (!dragging || !enabled || controls.isLocked) return;
    camera.rotation.order = 'YXZ';
    camera.rotation.y -= e.movementX * 0.004;
    camera.rotation.x = Math.max(-1.4, Math.min(1.4, camera.rotation.x - e.movementY * 0.004));
  });

  const fwd = new THREE.Vector3(), right = new THREE.Vector3();

  function blocked(x, z) {
    for (const c of colliders) {
      if (x + RADIUS > c.minX && x - RADIUS < c.maxX && z + RADIUS > c.minZ && z - RADIUS < c.maxZ) return true;
    }
    return false;
  }

  return {
    controls,
    get isLocked() { return controls.isLocked; },
    setColliders(list) { colliders = list; },
    setEnabled(v, keepLock = false) { enabled = v; keys.clear(); if (!v && !keepLock) controls.unlock(); }, // keepLock: e.g. seated at a casino table, the mouse still looks around
    lock: safeLock,
    teleport(x, z, yaw = 0) {
      camera.position.set(x, EYE + groundAt(x, z), z);
      camera.rotation.set(0, yaw, 0, 'YXZ');
    },
    update(dt) {
      if (!enabled) return;
      const p = camera.position;
      p.y += (EYE + groundAt(p.x, p.z) - p.y) * Math.min(1, dt * 14); // smooth step up/down
      const k = (...codes) => codes.some((c) => keys.has(c));
      if (k('ArrowLeft')) camera.rotation.y += TURN * dt;
      if (k('ArrowRight')) camera.rotation.y -= TURN * dt;
      const f = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0);
      const s = (k('KeyD') ? 1 : 0) - (k('KeyA', 'KeyQ') ? 1 : 0); // KeyQ = A on AZERTY
      if (!f && !s) return;
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      right.crossVectors(fwd, camera.up).normalize();
      const speed = (k('ShiftLeft', 'ShiftRight') ? SPRINT : WALK) * dt;
      const move = fwd.multiplyScalar(f).add(right.multiplyScalar(s)).normalize().multiplyScalar(speed);
      if (!blocked(p.x + move.x, p.z)) p.x += move.x;   // slide along walls
      if (!blocked(p.x, p.z + move.z)) p.z += move.z;
    },
  };
}
