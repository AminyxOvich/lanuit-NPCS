// OWNER: Person 1 (casino). The people at the card tables:
//   - Chrono's hologram as the DEALER, standing behind the table, facing the player
//   - stylised, low-poly NPC players seated around it (3 by default) + an empty seat for you
// Seats are computed from the table's real felt shape, in the station's local space,
// so rotated stations and the swapped-in poker GLB (fitted to the same footprint) both work.
// The poker station runs single-player video poker: the NPCs are atmosphere, not opponents.
//
//   const crew = addTableCrew(room, 'blackjack', { npcs: 3 });
//   crew.playerSeat  -> { eye: Vector3 (world), look: Vector3 (world) }  for the seated camera
//   crew.dealer      -> hologram API (gesture('deal'), lookAt(v))
// Optional: drop public/assets/models/casino_npc.glb (a SEATED character, ~1.25 m) to replace
// the code-drawn people.
import * as THREE from 'three';
import { createHologram } from '../mascot/hologram.js';
import { loadModel } from '../../world/assetLoader.js';

const SKIN = [0xf1c27d, 0x8d5524, 0xe0ac69, 0xc68642, 0xffdbac, 0x5c3a21];
const HAIR = [0x2b1b10, 0x0f0f0f, 0x6b4423, 0xd6b370, 0x7a1f1f, 0x3a3a3a];
const SHIRT = [0x2f5d8a, 0x7a2e3b, 0x2e6b4f, 0x5b4a8a, 0x8a6a2e, 0x333944, 0xb0b6c2];
const pick = (arr, i) => arr[i % arr.length];

/** Table felt footprint in the station's local space. */
function feltBox(station) {
  const saved = { p: station.position.clone(), r: station.rotation.clone() };
  station.position.set(0, 0, 0); station.rotation.set(0, 0, 0); station.updateMatrixWorld(true);
  // cardTable() in CasinoRoom.js adds the felt top first: measure it.
  const box = new THREE.Box3();
  if (station.children[0]?.isMesh) box.expandByObject(station.children[0]);
  if (box.isEmpty()) station.children.forEach((c) => c.isMesh && box.expandByObject(c));
  station.position.copy(saved.p); station.rotation.copy(saved.r); station.updateMatrixWorld(true);
  return box;
}

/** Seat layout (local space): dealer spot, player seat, NPC seats. Every seat faces the table centre. */
function layout(kind, box) {
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const y = box.max.y; // table top
  if (kind === 'blackjack') {
    // half-disc: the flat edge is the bbox side nearest the arc centre.
    const r = Math.max(size.x, size.z * 2) / 2;
    const arcDir = Math.abs(box.max.z) < Math.abs(box.min.z) ? -1 : 1; // arc extends towards this z sign
    const flatZ = arcDir < 0 ? box.max.z : box.min.z;
    const centre = new THREE.Vector3(c.x, y, flatZ);
    const at = (deg, d) => { const a = THREE.MathUtils.degToRad(deg); return new THREE.Vector3(c.x + Math.sin(a) * d, 0, flatZ + Math.cos(a) * d * arcDir); };
    return {
      top: y, look: centre.clone().add(new THREE.Vector3(0, 0, arcDir * r * 0.35)),
      dealer: new THREE.Vector3(c.x, 0, flatZ - arcDir * 0.55),
      player: at(0, r + 0.42),
      npcs: [-64, 32, 64, -32].map((d) => at(d, r + 0.38)),
    };
  }
  // poker: oval, long axis on x
  const a = size.x / 2, b = size.z / 2;
  const at = (deg, pad) => { const t = THREE.MathUtils.degToRad(deg); return new THREE.Vector3(c.x + Math.cos(t) * (a + pad), 0, c.z + Math.sin(t) * (b + pad)); };
  return {
    top: y, look: new THREE.Vector3(c.x, y, c.z),
    dealer: new THREE.Vector3(c.x, 0, c.z - b - 0.5),
    player: at(90, 0.45),
    npcs: [180, 0, 140, 40].map((d) => at(d, 0.4)),
  };
}

function chair(color = 0x3a1f14) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.44), m); seat.position.y = 0.5;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.55, 0.06), m); back.position.set(0, 0.8, -0.2);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.8, roughness: 0.3 }));
  leg.position.y = 0.25;
  g.add(seat, back, leg);
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return g;
}

/** A seated, stylised person (local +Z = facing). Returns { group, update(t) }. */
function person(i, tableTop) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: pick(SKIN, i * 7 + 1), roughness: 0.65 });
  const shirt = new THREE.MeshStandardMaterial({ color: pick(SHIRT, i * 3 + 2), roughness: 0.8 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x1e2230, roughness: 0.9 });
  const hairM = new THREE.MeshStandardMaterial({ color: pick(HAIR, i * 5 + 3), roughness: 0.9 });
  const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };

  // legs (thighs forward, shins down), hips
  [-0.1, 0.1].forEach((x) => {
    add(new THREE.CapsuleGeometry(0.07, 0.3, 4, 8), pants, x, 0.58, 0.12).rotation.x = Math.PI / 2;
    add(new THREE.CapsuleGeometry(0.06, 0.36, 4, 8), pants, x, 0.3, 0.3);
    add(new THREE.BoxGeometry(0.1, 0.06, 0.2), new THREE.MeshStandardMaterial({ color: 0x111111 }), x, 0.04, 0.36);
  });
  add(new THREE.BoxGeometry(0.32, 0.14, 0.24), pants, 0, 0.6, -0.02);
  // torso + shoulders
  const torso = add(new THREE.CapsuleGeometry(0.16, 0.32, 6, 12), shirt, 0, 0.92, -0.04);
  torso.scale.z = 0.75;
  // arms resting forward on the table edge
  const armY = Math.min(tableTop + 0.06, 1.0);
  [-1, 1].forEach((s) => {
    const upper = add(new THREE.CapsuleGeometry(0.05, 0.22, 4, 8), shirt, 0.2 * s, 0.98, 0.04);
    upper.rotation.x = 0.7; upper.rotation.z = 0.15 * s;
    const fore = add(new THREE.CapsuleGeometry(0.045, 0.22, 4, 8), skin, 0.15 * s, armY, 0.3);
    fore.rotation.x = Math.PI / 2; fore.rotation.y = -0.25 * s;
    add(new THREE.SphereGeometry(0.05, 10, 8), skin, 0.11 * s, armY, 0.44);
  });
  // head: neck, face, eyes, hair (a few styles)
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 10), skin, 0, 1.2, -0.03);
  const head = new THREE.Group(); head.position.set(0, 1.33, -0.02); g.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 14), skin); face.scale.set(0.92, 1.08, 1); face.castShadow = true; head.add(face);
  const eyeM = new THREE.MeshStandardMaterial({ color: 0x141414 });
  [-0.04, 0.04].forEach((x) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), eyeM); e.position.set(x, 0.02, 0.11); head.add(e); });
  const style = i % 3;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.128, 18, 12, 0, Math.PI * 2, 0, style === 1 ? Math.PI * 0.62 : Math.PI * 0.5), hairM);
  cap.position.y = 0.02; cap.rotation.x = -0.25; head.add(cap);
  if (style === 1) { const bun = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), hairM); bun.position.set(0, 0.08, -0.12); head.add(bun); }
  if (style === 2) { const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.12, 4, 10), hairM); back.position.set(0, -0.04, -0.06); back.scale.z = 0.6; head.add(back); }

  const phase = i * 1.7;
  // reactions for the poker bots: gesture('nod'|'shake'|'cheer'|'fold'|'think'), look(worldPoint, seconds)
  let gest = null, gt = 0, lastT = null, lookAt = null, lookLeft = 0;
  const env = (d) => Math.sin(Math.min(1, gt / d) * Math.PI);
  return {
    group: g,
    head,
    gesture(kind) { gest = kind; gt = 0; },
    look(worldPoint, seconds = 2) { lookAt = worldPoint ? worldPoint.clone() : null; lookLeft = seconds; },
    update(t) {
      const dt = lastT === null ? 0 : Math.min(0.1, t - lastT); lastT = t;
      torso.scale.y = 1 + Math.sin(t * 1.4 + phase) * 0.015;                 // breathing
      head.rotation.y = Math.sin(t * 0.35 + phase) * 0.35;                    // looks around the table
      head.rotation.x = 0.12 + Math.max(0, Math.sin(t * 0.5 + phase * 2)) * 0.12; // glances at the cards
      head.rotation.z = 0; torso.rotation.x = 0; g.position.y = 0;
      if (lookLeft > 0 && lookAt) {
        lookLeft -= dt;
        const p = g.worldToLocal(lookAt.clone());
        head.rotation.y = THREE.MathUtils.clamp(Math.atan2(p.x, p.z), -1.2, 1.2);
        head.rotation.x = 0.05;
      }
      if (gest) {
        gt += dt;
        if (gest === 'nod') { head.rotation.x += Math.sin(gt * 14) * 0.22 * env(0.9); if (gt > 0.9) gest = null; }
        else if (gest === 'shake') { head.rotation.y += Math.sin(gt * 16) * 0.35 * env(0.9); if (gt > 0.9) gest = null; }
        else if (gest === 'cheer') { g.position.y = Math.abs(Math.sin(gt * 11)) * 0.035 * env(1.2); head.rotation.x = -0.25 * env(1.2); if (gt > 1.2) gest = null; }
        else if (gest === 'fold') { torso.rotation.x = -0.22 * env(1.6); head.rotation.x = -0.1 * env(1.6); if (gt > 1.6) gest = null; }
        else if (gest === 'think') { head.rotation.z = 0.22 * env(1.4); head.rotation.x = 0.25; if (gt > 1.4) gest = null; }
        else gest = null;
      }
    },
  };
}

export function addTableCrew(room, kind, { npcs = 3 } = {}) {
  const station = room.stations[kind];
  const L = layout(kind, feltBox(station));
  const crew = new THREE.Group(); crew.name = `crew:${kind}`;
  crew.userData.keepOnSwap = true; // the GLB table swap in CasinoRoom must not measure or hide us
  station.add(crew);
  const faceCentre = (obj, p) => { obj.position.copy(p); obj.lookAt(L.look.x, obj.position.y, L.look.z); };

  // the dealer: Chrono's hologram, a bit taller than a seated player
  const dealer = createHologram({ scale: 1.12, intensity: 2.2, withBase: true });
  faceCentre(dealer.group, L.dealer);
  crew.add(dealer.group);

  // your empty chair
  const yours = chair(0x5a2a18); faceCentre(yours, L.player); crew.add(yours);

  // NPC players
  const people = [];
  L.npcs.slice(0, npcs).forEach((p, i) => {
    const seat = new THREE.Group(); faceCentre(seat, p); crew.add(seat);
    const ch = chair(); ch.position.z = -0.05; seat.add(ch);
    const who = person(i + (kind === 'poker' ? 3 : 0), L.top); seat.add(who.group); people.push({ seat, who });
  });

  // optional real character model (seated pose), same swap idea as the other casino_*.glb files
  loadModel('casino_npc.glb').then((model) => {
    if (!model || room.disposed) return;
    people.forEach(({ seat, who }) => {
      const m = model.clone(true);
      const h = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).y || 1;
      m.scale.multiplyScalar(1.3 / h);
      who.group.visible = false; seat.add(m);
    });
  });

  room.animated.push((dt, t) => {
    dealer.update(dt, t);
    people.forEach(({ who }) => who.update(t));
  });

  crew.updateMatrixWorld(true);
  const eyeLocal = L.player.clone().setY(1.28);
  // look at the dealer, just above the felt: his head and the cards both stay in the top half (the game panel docks below)
  const lookLocal = L.dealer.clone().setY(L.top + 0.3);
  return {
    dealer,
    // seated NPCs: { seat (Group, faces the table), who (gesture/look API) }, used by the poker bots
    npcs: people,
    playerSeat: { eye: station.localToWorld(eyeLocal), look: station.localToWorld(lookLocal) },
  };
}
