// Chrono comes along: a second hologram of the guide that lives in the gallery.
// He stays away until the player calls him with E (with nothing in the crosshair). Then he beams into
// the player's room and from there on is already standing in each room the player walks into
// (main hall, the right room, the two raised rooms). Aim at him and press E to talk (main.js).
// Going back to the hub sends him home: the hub keeps its own Chrono on the welcome plinth.
//
//   const guide = createGuide(scene, groundAt);
//   guide.setSpots(layout?.guideSpots)     // optional per-wing spots, else the shared footprint's
//   guide.update(dt, t, camPos, inGallery) // each frame
import * as THREE from 'three';
import { createHologram } from '../features/mascot/hologram.js';
import { bus, EVENTS } from '../core/events.js';
import { isOverlayOpen } from '../ui/overlay.js';

const GZ = -60; // gallery centre (same as museumScene.js); every era wing shares this footprint

// Which room a position is in. Side rooms only exist in wings that have them (eras 1 to 3);
// elsewhere these areas are outside the walls, so the player is never there.
function roomAt(x, z) {
  if (x > 8.1) return 'right'; // the room(s) behind the right-hand door(s), corridors included (era 3)
  if (x < -8.1 && z > GZ + 3 && z < GZ + 13) return 'left1';
  if (x < -8.1 && z > GZ - 9 && z < GZ + 1) return 'left2';
  return 'hall';
}

/** Free spots on the floor, out of the walkways. The hall has one by each door; the nearest is used. */
export const DEFAULT_SPOTS = {
  hall: [{ x: 2.2, z: GZ + 9.5 }, { x: -2.2, z: GZ + 8 }, { x: -2.2, z: GZ - 4 }, { x: 2.2, z: GZ + 2 }],
  right: [{ x: 9.8, z: GZ - 1.0 }],
  left1: [{ x: -12.6, z: GZ + 9.9 }],
  left2: [{ x: -12.2, z: GZ - 6.0 }],
};

/** Wings whose right-hand room is not where eras 1 and 2 have it, by gallery style kind. */
export const SPOTS_BY_KIND = {
  // era 3: two right-hand rooms behind corridors; the nearer one is used (Quantum, then Compute & Energy)
  labs: { right: [{ x: 14.4, z: GZ + 6.2 }, { x: 13.6, z: GZ - 5.2 }] },
  // era 4: four rooms behind corridors (Star and Healing on the right, Moon & Mars and the Memory Vault on the left)
  station: { right: [{ x: 13.4, z: GZ + 9.6 }, { x: 13.6, z: GZ - 5.6 }], left1: [{ x: -13.4, z: GZ + 9.6 }], left2: [{ x: -13.6, z: GZ - 5.6 }] },
};

export function createGuide(scene, groundAt) {
  const holo = createHologram({ scale: 0.95 });
  const g = holo.group;
  g.name = 'chrono-guide';
  g.userData.interact = { type: 'mascot', label: 'Talk to Chrono' };
  g.visible = false;
  scene.add(g);

  let spots = DEFAULT_SPOTS, room = null, beam = 1;
  let called = false, inside = false, aimed = null;

  // E with nothing in the crosshair calls Chrono (E on an exhibit, a door or Chrono himself does its own thing)
  bus.on(EVENTS.EXHIBIT_FOCUSED, ({ target }) => { aimed = target; });
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyE' || e.repeat || called || !inside || aimed || isOverlayOpen()) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    called = true; room = null; // placed on the next update, in the player's room
    bus.emit(EVENTS.MASCOT_SAY, { text: "You called? I'll come with you from room to room. Aim at me and press E if you want to talk.", mood: 'force' });
  });

  function place(id, camPos) {
    const list = spots[id] || DEFAULT_SPOTS[id] || DEFAULT_SPOTS.hall;
    let best = list[0], bd = Infinity;
    for (const s of list) { // nearest spot, but not right on top of the player
      const d = Math.hypot(s.x - camPos.x, s.z - camPos.z), score = d < 1.6 ? d + 100 : d;
      if (score < bd) { bd = score; best = s; }
    }
    g.position.set(best.x, groundAt(best.x, best.z), best.z);
    g.rotation.y = Math.atan2(camPos.x - best.x, camPos.z - best.z); // already facing the player
    beam = 0; // play the beam-in
  }

  return {
    group: g,
    /** Per-wing spots: { hall: [{x,z}...], right: [...], left1: [...], left2: [...] } (any subset). */
    setSpots(s) { spots = { ...DEFAULT_SPOTS, ...(s || {}) }; room = null; },
    update(dt, t, camPos, inGallery) {
      inside = inGallery;
      if (!inGallery) { g.visible = false; room = null; called = false; return; }
      if (!called) { g.visible = false; return; }
      const now = roomAt(camPos.x, camPos.z);
      if (now !== room) { room = now; place(now, camPos); }
      g.visible = true;
      if (beam < 1) { beam = Math.min(1, beam + dt / 0.45); const k = 1 - (1 - beam) ** 3; g.scale.set(0.6 + 0.4 * k, Math.max(0.02, k), 0.6 + 0.4 * k); }
      // turn the body slowly toward the player, the head follows faster (hologram.js)
      const want = Math.atan2(camPos.x - g.position.x, camPos.z - g.position.z);
      let d = want - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      g.rotation.y += d * Math.min(1, dt * 2.5);
      holo.lookAt(camPos);
      holo.update(dt, t);
    },
  };
}
