// First-person walking on the casino floor, with the same feel as the museum rooms
// (src/world/playerController.js: same speeds, eye height, WASD/ZQSD + Shift, arrows turn,
// click to lock the mouse, drag-to-look when pointer lock is refused).
// It is a separate copy because the casino has its own renderer and key routing: this one only
// moves while the casino says so, takes its keys from casino.js (which stops them reaching the
// museum underneath) and removes every listener on dispose().
import * as THREE from 'three';

export const EYE = 1.65;
const WALK = 4.2, SPRINT = 7.5, TURN = 2.2, RADIUS = 0.35;

export function createWalker(camera, dom, { bounds, colliders = () => [], external = null }) {
  // external: the museum's own player controller walks and looks (casino as a museum wing);
  // then this only does the scripted moves (face the table, walk through the doors).
  const keys = new Set();
  const isLocked = () => document.pointerLockElement === dom;
  let enabled = false, dragging = false, face = null, auto = null;
  const fwd = new THREE.Vector3(), right = new THREE.Vector3();

  const onDown = (e) => { dragging = enabled && !isLocked() && e.button === 0; };
  const onUp = () => { dragging = false; };
  // Mouse look. Browsers sometimes report one huge movementX right after locking or when the
  // frame rate drops: those spikes are what made the view "jump", so they are clamped.
  const look = (mx, my, k) => {
    if (Math.abs(mx) > 400 || Math.abs(my) > 400) return; // a bogus spike: ignore it
    mx = Math.max(-120, Math.min(120, mx)); my = Math.max(-120, Math.min(120, my));
    face = null;
    camera.rotation.order = 'YXZ';
    camera.rotation.y -= mx * k;
    camera.rotation.x = Math.max(-1.4, Math.min(1.4, camera.rotation.x - my * k));
    camera.rotation.z = 0;
  };
  const onMove = (e) => {
    if (!enabled || isLocked() || !dragging) return;
    look(e.movementX, e.movementY, 0.004);
  };
  const onLockedMove = (e) => { if (enabled && isLocked()) look(e.movementX, e.movementY, 0.0022); };
  if (!external) document.addEventListener('mousemove', onLockedMove);
  if (!external) {
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('pointermove', onMove);
  }

  function blocked(x, z) {
    if (x < bounds.minX + RADIUS || x > bounds.maxX - RADIUS || z < bounds.minZ + RADIUS || z > bounds.maxZ - RADIUS) return true;
    for (const c of colliders()) if (x + RADIUS > c.minX && x - RADIUS < c.maxX && z + RADIUS > c.minZ && z - RADIUS < c.maxZ) return true;
    return false;
  }

  return {
    get enabled() { return enabled; },
    get locked() { return isLocked(); },
    setEnabled(v, keepLock = false) {
      enabled = v; keys.clear(); dragging = false; face = null;
      if (!v) auto = null; // a scripted walk (the entrance) never resumes after you sat down
      if (!v && !keepLock && isLocked() && !external) document.exitPointerLock?.(); // seated: the table keeps the mouse
      if (v) { camera.rotation.order = 'YXZ'; camera.rotation.z = 0; }
    },
    lock() {
      if (!enabled) return;
      if (external) return external.lock?.();
      // unadjustedMovement: raw mouse deltas, no OS acceleration (smoother, fewer spikes) where supported
      try {
        const r = dom.requestPointerLock?.({ unadjustedMovement: true });
        r?.catch?.(() => { try { dom.requestPointerLock?.()?.catch?.(() => {}); } catch { /* refused */ } });
      } catch { try { dom.requestPointerLock?.(); } catch { /* refused: drag to look instead */ } }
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
      if (external) return;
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
      if (isLocked()) document.exitPointerLock?.();
      document.removeEventListener('mousemove', onLockedMove);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('pointermove', onMove);
    },
  };
}
