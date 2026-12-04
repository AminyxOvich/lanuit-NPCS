// OWNER: Person 2 (world) — Person 5 wires it in main.js.
// Builds the museum:  Hub (entrance + rotunda + 4 era portals + casino door + Info-ou-Intox terminal)
//                     Gallery (one reusable room, re-themed and re-filled per era from eras.json)
// Everything here is procedural placeholder geometry. When Blender GLBs land in
// public/assets/models/ (museum-hub.glb, era-gallery.glb) they replace the shells
// automatically — interactables keep working because they're added on top.
import * as THREE from 'three';
import { loadModel, extractMarkers } from './assetLoader.js';
import { CONTENT, getEra } from '../core/config.js';
import { createHologram } from '../features/mascot/hologram.js';

export const HUB = { spawn: { x: 0, z: 9, yaw: 0 } };
const GZ = -60; // gallery sits far from the hub; we teleport between them
export const GALLERY = { spawn: { x: 0, z: GZ + 12, yaw: 0 } };

const PALETTE = { coral: 0xff7a5c, blue: 0x5ab0ff, lilac: 0xb48cff, gold: 0xe0a458, green: 0x4fe0a8 };

// ---------- helpers ----------
function labelTexture(lines, { width = 512, height = 256, bg = '#111319', fg = '#f4efe6', accent = '#e0a458' } = {}) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, width, height);
  g.strokeStyle = accent; g.lineWidth = 6; g.strokeRect(10, 10, width - 20, height - 20);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const step = height / (lines.length + 1);
  lines.forEach((l, i) => {
    const [text, size = 34, color = fg] = Array.isArray(l) ? l : [l];
    g.fillStyle = color; g.font = `600 ${size}px system-ui, sans-serif`;
    g.fillText(text, width / 2, step * (i + 1), width - 40);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function sign(lines, w, h, opts) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: labelTexture(lines, opts), toneMapped: false }));
}

function box(w, h, d, color, opts = {}) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts }));
}

/** Adds a wall mesh + its collider. */
function wall(group, colliders, cx, cz, w, d, h, color) {
  const m = box(w, h, d, color);
  m.position.set(cx, h / 2, cz);
  group.add(m);
  colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
  return m;
}

function room(group, colliders, { x0, x1, z0, z1, h, wallColor, floorColor, ceilColor = 0x1a1c22 }) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, t = 0.4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.35, metalness: 0.1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0, cz); group.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: ceilColor }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, h, cz); group.add(ceil);
  wall(group, colliders, cx, z0, w, t, h, wallColor);
  wall(group, colliders, cx, z1, w, t, h, wallColor);
  wall(group, colliders, x0, cz, t, d, h, wallColor);
  wall(group, colliders, x1, cz, t, d, h, wallColor);
}

// ---------- hub ----------
function buildHubShell(group, colliders) {
  room(group, colliders, { x0: -12, x1: 12, z0: -12, z1: 12, h: 9, wallColor: 0xd9cbb0, floorColor: 0x8a7a66 });
  // Rotunda: ring of pillars + a dome
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2, x = Math.cos(a) * 6, z = Math.sin(a) * 6;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 7, 16), new THREE.MeshStandardMaterial({ color: 0xefe6d6, roughness: 0.5 }));
    p.position.set(x, 3.5, z); group.add(p);
    colliders.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 });
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(6.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2b2f3a, side: THREE.BackSide, emissive: 0x111522 }));
  dome.position.y = 7; dome.scale.y = 0.35; group.add(dome);
}

function buildHubFixtures(group, colliders, interactables) {
  const title = sign([['MUSEUM 2046', 64, '#e0a458'], ['The achievements of humanity', 30], ['Walk to a portal · press E', 24, '#9aa3b5']], 6, 3);
  title.position.set(0, 6.2, -11.75); group.add(title);

  // Welcome plinth in the centre (mascot / guided tour anchor)
  const plinth = box(1.4, 1.1, 1.4, 0x2b2f3a); plinth.position.set(0, 0.55, 0); group.add(plinth);
  colliders.push({ minX: -0.7, maxX: 0.7, minZ: -0.7, maxZ: 0.7 });
  // Chrono, the hologram guide, stands on the welcome plinth (src/features/mascot/hologram.js)
  const chrono = createHologram({ scale: 1.05 });
  chrono.group.position.set(0, 1.1, 0);
  chrono.group.userData.interact = { type: 'mascot', label: 'Talk to Chrono' };
  group.add(chrono.group); interactables.push(chrono.group);

  // Casino door (east wall) and Info ou Intox terminal (west wall)
  const casino = sign([['CASINO DU TEMPS', 44, '#ff7a5c'], ['Virtual tokens only', 24]], 2.6, 1.3, { accent: '#ff7a5c' });
  casino.position.set(11.75, 2.2, 0); casino.rotation.y = -Math.PI / 2;
  casino.userData.interact = { type: 'casino', label: 'Enter the casino' };
  group.add(casino); interactables.push(casino);

  const fact = sign([['INFO OU INTOX ?', 44, '#4fe0a8'], ['Test a claim', 26]], 2.6, 1.3, { accent: '#4fe0a8' });
  fact.position.set(-11.75, 2.2, 0); fact.rotation.y = Math.PI / 2;
  fact.userData.interact = { type: 'factcheck', label: 'Check a claim' };
  group.add(fact); interactables.push(fact);
  return chrono;
}

function buildPortals(group, unlockedEras) {
  const portals = [];
  CONTENT.eras.forEach((era, i) => {
    const x = -7.5 + i * 5, open = unlockedEras.includes(era.id);
    const frame = box(2.6, 4, 0.3, open ? 0xe0a458 : 0x555a66); frame.position.set(x, 2, -11.6); group.add(frame);
    const face = sign(
      [[`ERA ${era.index}`, 40, open ? '#e0a458' : '#777'], [era.label, 44], [open ? era.title : 'LOCKED', 26, open ? '#cfd6e4' : '#777']],
      2.1, 3.4, { bg: open ? '#162033' : '#1a1a1a', accent: open ? era.theme.accent : '#444', width: 320, height: 512 });
    face.position.set(x, 2, -11.44);
    face.userData.interact = { type: 'portal', eraId: era.id, locked: !open, label: open ? `Enter ${era.label}` : `${era.label} — locked` };
    group.add(face); portals.push(face);
  });
  return portals;
}

// ---------- gallery ----------
function exhibitStand(exhibit, color, { anomaly = false } = {}) {
  const g = new THREE.Group();
  const base = box(1.2, 1, 1.2, 0x23262e); base.position.y = 0.5; g.add(base);
  const geo = anomaly ? new THREE.TorusKnotGeometry(0.28, 0.09, 64, 8) : new THREE.IcosahedronGeometry(0.38, 0);
  const obj = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: anomaly ? 0.9 : 0.35, flatShading: true }));
  obj.position.y = 1.55; obj.userData.spin = anomaly ? 2.5 : 0.7; g.add(obj);
  const plaque = sign([[exhibit.year, 26, '#e0a458'], [exhibit.title, 30], [exhibit.short || '', 22, '#9aa3b5']], 1.6, 0.8);
  plaque.position.set(0, 2.5, 0); g.add(plaque);
  return g;
}

async function buildGallery(group, colliders, interactables, eraId, { anomaly } = {}) {
  const era = getEra(eraId);
  const t = era.theme;
  const model = await loadModel('era-gallery.glb');
  let slots = null;
  if (model) {
    const m = extractMarkers(model);
    model.position.set(0, 0, 0); group.add(model); colliders.push(...m.colliders);
    slots = Object.keys(m.markers).filter((k) => k.startsWith('slot_exhibit_')).sort().map((k) => m.markers[k]);
  } else {
    room(group, colliders, { x0: -8, x1: 8, z0: GZ - 15, z1: GZ + 15, h: 6, wallColor: t.wall, floorColor: t.floor });
  }

  const banner = sign([[`ERA ${era.index} · ${era.label}`, 40, t.accent], [era.title, 48], [era.verified ? 'Verified history' : 'SCENARIO — imagined future, not fact', 26, era.verified ? '#9aa3b5' : '#ffb35c']], 6, 2.4, { accent: t.accent });
  banner.position.set(0, 4.2, GZ - 14.75); group.add(banner);

  era.exhibits.forEach((ex, i) => {
    const swapped = anomaly && anomaly.replacesExhibit === ex.id;
    const shown = swapped ? { ...ex, year: '????', title: anomaly.title, short: 'something is wrong…' } : ex;
    const stand = exhibitStand(shown, swapped ? 0x00ffcc : PALETTE[ex.color] || PALETTE.gold, { anomaly: swapped });
    const pos = slots?.[i] || new THREE.Vector3(i % 2 ? 4.5 : -4.5, 0, GZ + 8 - i * 6);
    stand.position.set(pos.x, 0, pos.z);
    stand.rotation.y = pos.x < 0 ? Math.PI / 2 : -Math.PI / 2;
    stand.userData.interact = swapped
      ? { type: 'anomaly', anomalyId: anomaly.id, eraId, label: 'Inspect (something is off)' }
      : { type: 'exhibit', exhibitId: ex.id, eraId, label: `Read: ${ex.title}` };
    group.add(stand); interactables.push(stand);
    colliders.push({ minX: pos.x - 0.6, maxX: pos.x + 0.6, minZ: pos.z - 0.6, maxZ: pos.z + 0.6 });
  });

  // Era exit: the quiz terminal at the far end
  const quiz = sign([['ERA EXIT', 40, t.accent], ['Knowledge check', 30], ['Pass to unlock the next era', 22, '#9aa3b5']], 2.4, 1.2, { accent: t.accent });
  quiz.position.set(0, 1.6, GZ - 12); quiz.userData.interact = { type: 'quiz', eraId, label: 'Take the knowledge check' };
  const qBase = box(2.6, 1, 0.6, 0x23262e); qBase.position.set(0, 0.5, GZ - 12.35);
  group.add(quiz, qBase); interactables.push(quiz);
  colliders.push({ minX: -1.3, maxX: 1.3, minZ: GZ - 12.7, maxZ: GZ - 11.9 });

  // Return portal at the entrance
  const back = sign([['← BACK TO THE HUB', 34, '#e0a458']], 2.4, 0.8);
  back.position.set(0, 2.6, GZ + 14.75); back.rotation.y = Math.PI;
  back.userData.interact = { type: 'return', label: 'Return to the hub' };
  group.add(back); interactables.push(back);

  return era;
}

// ---------- public API ----------
export function createMuseum(scene) {
  scene.background = new THREE.Color(0x0d0f14);
  scene.fog = new THREE.Fog(0x0d0f14, 18, 45);
  const hemi = new THREE.HemisphereLight(0xfff3e0, 0x202330, 1.6); scene.add(hemi);
  const hubLight = new THREE.PointLight(0xffe0b0, 60, 30); hubLight.position.set(0, 7, 0); scene.add(hubLight);
  const galleryLights = [0, 1, 2].map((i) => { const l = new THREE.PointLight(0xffffff, 40, 20); l.position.set(0, 5, GZ + 10 - i * 10); scene.add(l); return l; });

  const hub = new THREE.Group(); hub.name = 'hub'; scene.add(hub);
  let hubColliders = [], hubInteractables = [], portals = [], portalGroup = new THREE.Group();
  let gallery = null, galleryColliders = [], galleryInteractables = [];
  const spinners = [];
  let chrono = null; // hub hologram

  async function buildHub(unlockedEras) {
    const shell = new THREE.Group();
    const model = await loadModel('museum-hub.glb');
    if (model) {
      const m = extractMarkers(model); shell.add(model); hubColliders.push(...m.colliders);
      if (m.markers.spawn) Object.assign(HUB.spawn, { x: m.markers.spawn.x, z: m.markers.spawn.z });
    } else buildHubShell(shell, hubColliders);
    hub.add(shell);
    chrono = buildHubFixtures(hub, hubColliders, hubInteractables);
    hub.add(portalGroup);
    portals = buildPortals(portalGroup, unlockedEras);
    collectSpinners();
  }

  function collectSpinners() {
    spinners.length = 0;
    scene.traverse((o) => { if (o.userData.spin) spinners.push(o); });
  }

  return {
    buildHub,
    /** Re-draw portal faces after an era unlocks. */
    refreshPortals(unlockedEras) {
      hub.remove(portalGroup);
      portalGroup.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); });
      portalGroup = new THREE.Group(); hub.add(portalGroup);
      portals = buildPortals(portalGroup, unlockedEras);
    },
    /** Rebuild the gallery for an era. `anomaly` (optional) swaps one exhibit — "Bug dans la matrice". */
    async loadEra(eraId, { anomaly } = {}) {
      if (gallery) { scene.remove(gallery); gallery.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); }); }
      gallery = new THREE.Group(); gallery.name = `gallery:${eraId}`;
      galleryColliders = []; galleryInteractables = [];
      const era = await buildGallery(gallery, galleryColliders, galleryInteractables, eraId, { anomaly });
      galleryLights.forEach((l) => l.color.set(era.theme.light));
      scene.add(gallery);
      collectSpinners();
      return era;
    },
    colliders() { return [...hubColliders, ...galleryColliders]; },
    /** Exhibit ids within `radius` of a position (sent to the MCP bridge). */
    nearbyExhibits(pos, radius = 5) {
      return galleryInteractables
        .filter((o) => o.userData.interact.type === 'exhibit' && o.position.distanceTo(new THREE.Vector3(pos.x, 0, pos.z)) < radius)
        .map((o) => o.userData.interact.exhibitId);
    },
    update(dt, t = performance.now() / 1000) {
      for (const s of spinners) s.rotation.y += s.userData.spin * dt;
      chrono?.update(dt, t);
    },
    /** The hub hologram (Chrono): turn its head toward a point, e.g. the camera. */
    chronoLookAt(v) { chrono?.lookAt(v); },
  };
}
