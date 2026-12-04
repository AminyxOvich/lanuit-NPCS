// OWNER: Person 2 (world).
// Double doors that swing open when the player walks up (if allowed), and can be opened
// on demand (e.g. right before entering an era). Each leaf carries the same
// `userData.interact` as the thing behind it, so pressing E on a closed door still works.
import * as THREE from 'three';
import { canvasTexture } from './fx.js';

let panelTex = null;
function doorTexture() {
  panelTex ??= canvasTexture(256, 512, (g, W, H) => {
    g.fillStyle = '#4a2a17'; g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.12; g.fillStyle = '#000';
    for (let x = 0; x < W; x += 7) g.fillRect(x, 0, 2, H); // wood grain
    g.globalAlpha = 1;
    g.strokeStyle = '#2a160b'; g.lineWidth = 10;
    g.strokeRect(30, 30, W - 60, H * 0.42); g.strokeRect(30, H * 0.5, W - 60, H * 0.44);
    g.strokeStyle = '#7a4d2c'; g.lineWidth = 3;
    g.strokeRect(44, 44, W - 88, H * 0.42 - 28); g.strokeRect(44, H * 0.5 + 14, W - 88, H * 0.44 - 28);
  });
  return panelTex;
}

/**
 * Builds a double door of total width w and height h, centred on x = 0, closed in the z = 0 plane,
 * opening towards +z. Returns { group, leaves, door } — register `door` with the controller.
 */
export function doubleDoor(w, h, { interact = null, color = 0xffffff, handle = 0xc9a14a } = {}) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: doorTexture(), color, roughness: 0.6 });
  const knobMat = new THREE.MeshStandardMaterial({ color: handle, metalness: 1, roughness: 0.3 });
  const leaves = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * w / 2, 0, 0); group.add(pivot);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 0.02, h, 0.1), mat);
    leaf.position.set(-s * (w / 4), h / 2, 0); pivot.add(leaf);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), knobMat);
    knob.position.set(-s * (w / 4 - 0.15), 1.1 - h / 2, 0.08); // near the inner edge, at hand height leaf.add(knob);
    if (interact) leaf.userData.interact = interact;
    leaves.push({ pivot, side: s });
  }
  return { group, door: { leaves, angle: 0, target: 0, allow: false, center: new THREE.Vector3(), radius: 3.4 } };
}

/** Animates registered doors towards open/closed. */
export function createDoorController() {
  const doors = new Set();
  const tmp = new THREE.Vector3();
  return {
    add(door, group, { allow = true } = {}) {
      door.allow = allow;
      group.updateMatrixWorld(true);
      group.getWorldPosition(door.center);
      doors.add(door);
      return door;
    },
    remove(door) { doors.delete(door); },
    /** Opens a door now (used just before a room change). Resolves when mostly open. */
    open(door) {
      if (!door) return Promise.resolve();
      door.forced = true;
      return new Promise((r) => setTimeout(r, 420));
    },
    update(dt, camPos) {
      for (const d of doors) {
        if (camPos) tmp.set(camPos.x, d.center.y, camPos.z);
        const near = camPos && d.center.distanceTo(tmp) < d.radius;
        d.target = d.forced || (d.allow && near) ? 1 : 0;
        if (d.forced && d.angle > 0.98) d.forced = false;
        const k = Math.min(1, dt * (d.target ? 3.2 : 2.4));
        d.angle += (d.target - d.angle) * k;
        for (const { pivot, side } of d.leaves) pivot.rotation.y = side * d.angle * 1.75; // swing towards +z (into the room)
      }
    },
  };
}
