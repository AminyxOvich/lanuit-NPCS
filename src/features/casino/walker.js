// First-person walking on the casino floor, with the same feel as the museum rooms
// (src/world/playerController.js: same speeds, eye height, WASD/ZQSD + Shift, arrows turn,
// click to lock the mouse, drag-to-look when pointer lock is refused).
// It is a separate copy because the casino has its own renderer and key routing: this one only
// moves while the casino says so, takes its keys from casino.js (which stops them reaching the
// museum underneath) and removes every listener on dispose().
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export const EYE = 1.65;
const WALK = 4.2, SPRINT = 7.5, TURN = 2.2, RADIUS = 0.35;

export function createWalker(camera, dom, { bounds, colliders = () => [] }) {
  const plc = new PointerLockControls(camera, dom);
  const keys = new Set();
  let enabled = false, dragging = false, face = null, auto = null;
  const fwd = new THREE.Vector3(), right = new THREE.Vector3();

  const onDown = (e) => { dragging = enabled && !plc.isLocked && e.button === 0; };
  const onUp = () => { dragging = false; };
  const onMove = (e) => {
    if (!dragging || !enabled || plc.isLocked) return;
    face = null;
    camera.rotation.order = 'YXZ';
    camera.rotation.y -= e.movementX * 0.004;
    camera.rotation.x = Math.max(-1.4, Math.min(1.4, camera.rotation.x - e.movementY * 0.004));
  };
  dom.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', onUp);
  dom.addEventListener('pointermove', onMove);
  plc.addEventListener('change', () => { face = null; });

  function blocked(x, z) {
    if (x < bounds.minX + RADIUS || x > bounds.maxX - RADIUS || z < bounds.minZ + RADIUS || z > bounds.maxZ - RADIUS) return true;
    for (const c of colliders()) if (x + RADIUS > c.minX && x - RADIUS < c.maxX && z + RADIUS > c.minZ && z - RADIUS < c.maxZ) return true;
    return false;
  }

  return {
    get enabled() { return enabled; },
    get locked() { return plc.isLocked; },
    setEnabled(v) {
      enabled = v; keys.clear(); dragging = false; face = null;
      if (!v && plc.isLocked) plc.unlock();
      if (v) { camera.rotation.order = 'YXZ'; camera.rotation.z = 0; }
    },
    lock() {
      if (!enabled) return;
      try { dom.requestPointerLock?.()?.catch?.(() => {}); } catch { /* refused: drag to look instead */ }
    },
    key(code, down) { if (down) keys.add(code); else keys.delete(code); },
    clearKeys() { keys.clear(); },
    /** Turn smoothly to look at a world point (the "face the table" option). */
    faceTo(point) {
      const m = new THREE.Matrix4().lookAt(camera.position, point, camera.up);
      face = { q: new THREE.Quaternion().setFromRotationMatrix(m) };
    },
    /** Walk on rails to a point (the entrance), then hand control back. */
    walkTo(point, sec) { auto = { from: camera.position.clone(), to: point.clone(), t: 0, sec }; },
    get busy() { return !!auto; },
    update(dt) {
      if (!enabled) return;
      if (face) {
        camera.quaternion.slerp(face.q, Math.min(1, dt * 7));
        if (camera.quaternion.angleTo(face.q) < 0.01) { camera.quaternion.copy(face.q); face = null; }
        camera.rotation.setFromQuaternion(camera.quaternion, 'YXZ'); camera.rotation.z = 0;
      }
      if (auto) {
        auto.t = Math.min(1, auto.t + dt / auto.sec);
        const e = auto.t < 0.5 ? 2 * auto.t * auto.t : 1 - Math.pow(-2 * auto.t + 2, 2) / 2;
        camera.position.lerpVectors(auto.from, auto.to, e);
        if (auto.t >= 1) auto = null;
        return;
      }
      const k = (...codes) => codes.some((c) => keys.has(c));
      if (k('ArrowLeft')) { camera.rotation.y += TURN * dt; face = null; }
      if (k('ArrowRight')) { camera.rotation.y -= TURN * dt; face = null; }
      const f = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0);
      const s = (k('KeyD') ? 1 : 0) - (k('KeyA', 'KeyQ') ? 1 : 0); // KeyQ = A on AZERTY, like the museum
      const p = camera.position;
      p.y += (EYE - p.y) * Math.min(1, dt * 10);
      if (!f && !s) return;
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      right.crossVectors(fwd, camera.up).normalize();
      const move = fwd.multiplyScalar(f).add(right.multiplyScalar(s)).normalize().multiplyScalar((k('ShiftLeft', 'ShiftRight') ? SPRINT : WALK) * dt);
      const stuck = blocked(p.x, p.z); // already overlapping (a table just appeared): let you walk out
      if (stuck || !blocked(p.x + move.x, p.z)) p.x += move.x; // slide along walls and tables
      if (stuck || !blocked(p.x, p.z + move.z)) p.z += move.z;
    },
    dispose() {
      if (plc.isLocked) plc.unlock();
      plc.dispose();
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('pointermove', onMove);
    },
  };
}
