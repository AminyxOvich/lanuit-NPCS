// DEV ONLY: jump straight into any era and any of its chambers, locked or not.
// Loaded from main.js inside `if (import.meta.env.DEV)`, so it never ships in `npm run build`.
//
//   URL:   ?era=2016-2025&room=right      (era can also be its number: ?era=2)
//   Keys:  Alt+1..9  enter era N          Alt+0  back to the hub
//          Alt+H  main hall   Alt+R  right room (through the door)
//          Alt+L  first raised room (front stairs)   Alt+K  second raised room (back stairs)
import { ERA_IDS } from '../core/config.js';

const GZ = -60; // same as museumScene.js; every era wing uses this footprint
// yaw 0 faces -z, PI/2 faces -x, -PI/2 faces +x
export const ROOMS = {
  hall: { x: 0, z: GZ + 13.4, yaw: 0 },
  right: { x: 11, z: GZ + 2, yaw: -Math.PI / 2 },
  left1: { x: -11, z: GZ + 8, yaw: Math.PI / 2 },
  left2: { x: -11, z: GZ - 4, yaw: Math.PI / 2 },
};
// eras whose rooms sit elsewhere (era 3: right doors lead through corridors; 'right' = the Quantum Room)
const ERA_ROOMS = {
  '2026-2035': { right: { x: 14, z: GZ + 8, yaw: -Math.PI / 2 } },
  // era 4: R = Star Room, L = Moon & Mars, K = Memory Vault; ?room=healing|gates|gatea|star|trials|mars|replay also work
  '2036-2046': { right: { x: 14, z: GZ + 8, yaw: -Math.PI / 2 }, healing: { x: 14, z: GZ - 4, yaw: -Math.PI / 2 }, left1: { x: -14, z: GZ + 8, yaw: Math.PI / 2 }, left2: { x: -14, z: GZ - 4, yaw: Math.PI / 2 }, gates: { x: 0, z: GZ - 4.5, yaw: 0 }, gatea: { x: -4, z: GZ - 7.4, yaw: 0 }, star: { x: 13.3, z: GZ + 5, yaw: -Math.PI / 2 }, trials: { x: 13.3, z: GZ - 1, yaw: -Math.PI / 2 }, mars: { x: -13.3, z: GZ + 5, yaw: Math.PI / 2 }, replay: { x: -13.3, z: GZ - 1.3, yaw: Math.PI / 2 } },
};
const ROOM_ALIASES = { r: 'right', telescope: 'right', quantum: 'right', l1: 'left1', darkstar: 'left1', l2: 'left2', cabinet: 'left2' };
const KEY_ROOMS = { KeyH: 'hall', KeyR: 'right', KeyL: 'left1', KeyK: 'left2' };

const toEra = (v) => (ERA_IDS.includes(v) ? v : ERA_IDS[Number(v) - 1]);
const ERA4_SPOTS = ['healing', 'gates', 'gatea', 'star', 'trials', 'mars', 'replay'];
const toRoom = (v) => (ROOMS[v] || ERA4_SPOTS.includes(v) ? v : ROOM_ALIASES[v]);

export async function installDevJump({ enterEra, goHub, player, gameStore }) {
  let busy = false;
  async function go(eraId, room = 'hall') {
    if (busy || !eraId) return;
    busy = true;
    try {
      const s = gameStore.getSnapshot();
      if (s.currentRoom !== 'gallery' || s.currentEra !== eraId) await enterEra(eraId);
      const p = ERA_ROOMS[eraId]?.[room] || ROOMS[room] || ROOMS.hall;
      player.teleport(p.x, p.z, p.yaw);
      console.info(`[dev] ${eraId} / ${room}`);
    } finally { busy = false; }
  }

  addEventListener('keydown', (e) => {
    if (!e.altKey || e.repeat) return;
    const n = /^Digit(\d)$/.exec(e.code)?.[1];
    if (n === '0') { e.preventDefault(); goHub(); return; }
    if (n) { e.preventDefault(); go(toEra(n)); return; }
    const room = KEY_ROOMS[e.code];
    if (room) { e.preventDefault(); go(gameStore.getSnapshot().currentEra, room); }
  });

  const badge = document.createElement('div');
  badge.textContent = `DEV · Alt+1-${ERA_IDS.length} era · Alt+H hall · R right · L/K upper rooms · Alt+0 hub`;
  badge.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;font:11px monospace;color:#9fe;background:#000a;padding:3px 6px;border-radius:4px;pointer-events:none';
  document.body.appendChild(badge);

  const q = new URLSearchParams(location.search);
  if (q.has('era')) await go(toEra(q.get('era')), toRoom(q.get('room')) || 'hall');

  window.devJump = go; // console: devJump('2016-2025', 'left2')
}
