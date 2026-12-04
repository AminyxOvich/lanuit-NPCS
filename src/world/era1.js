// OWNER: Person 2 (world).
// Era 1 (2006–2015) as a dark, old natural-history wing with real rooms you walk into:
//   Main hall   — coffered wood, torches, bookshelves, hanging Rosetta craft / comet / chirp ribbon.
//   Right door  — THE COMET ROOM (swinging door): night-sky dome, comet 67P with Philae, Rosetta orbiting.
//   Left stairs — THE PARTICLE ROOM (raised): a detector barrel with glowing collision tracks.
//   Left stairs — THE LISTENING ROOM (raised): an L-shaped interferometer, rippling spacetime grid,
//                 two black holes spiralling together.
// The 3 exhibits (higgs, rosetta, ligo) stand in their rooms. Models are artistic depictions;
// labels only use names already in eras.json. Returns a layout the museum uses for exhibits,
// lights and floor heights.
import * as THREE from 'three';
import { canvasTexture, glowSprite, noRaycast, torch, globeLamp, carpet, easel, posterTexture, nightSkyTexture, cofferTexture, bulbRing } from './fx.js';
import { bookshelf, artefactCase, framedArt, drawOldMap, drawStarChart, globeOnStand } from './furnish.js';
import { pbr, tint, column, gold } from './decor.js';
import { doubleDoor } from './doors.js';

const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
function boxAt(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }
function put(g, obj, x, y, z, rotY = 0) { obj.position.set(x, y, z); obj.rotation.y = rotY; g.add(obj); return obj; }
const faceToward = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

function label(text, w, h, { color = '#e8c766', bg = '#1a120b' } = {}) {
  const tex = canvasTexture(512, Math.round(512 * h / w), (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.strokeStyle = color; c.lineWidth = 4; c.strokeRect(6, 6, W - 12, H - 12);
    c.fillStyle = color; c.font = `600 ${Math.round(H * 0.46)}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, W / 2, H / 2 + 2, W - 30);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.raycast = () => {};
  return m;
}

// ---------- the big models ----------
function rock(size, detail = 2, seed = 1) {
  const geo = new THREE.IcosahedronGeometry(size, detail), p = geo.attributes.position;
  // displace by position (not index) so faces sharing a corner stay joined
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(x * 4.1 + seed) * Math.cos(y * 3.7 - seed) + Math.sin(z * 5.3 + x * 2.1) * 0.6;
    const k = 1 + 0.12 * n + 0.05 * Math.sin((x + y + z) * 11 + seed);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, std(0x4a443e, { roughness: 0.95, flatShading: true }));
}

/** Rosetta-style probe: foil-wrapped body, two long solar wings, a dish. */
export function spacecraft(scale = 1) {
  const g = new THREE.Group();
  const foil = canvasTexture(128, 128, (c, W) => {
    c.fillStyle = '#c99a2e'; c.fillRect(0, 0, W, W);
    for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(${200 + Math.random() * 55 | 0},${150 + Math.random() * 60 | 0},40,0.5)`; c.fillRect(Math.random() * W, Math.random() * W, 6 + Math.random() * 20, 2 + Math.random() * 8); }
  });
  boxAt(g, 1.0, 1.0, 1.2, std(0xffffff, { map: foil, metalness: 0.7, roughness: 0.35 }), 0, 0, 0);
  const cells = canvasTexture(256, 64, (c, W, H) => {
    c.fillStyle = '#0d1a3a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#4a6aa8'; c.lineWidth = 2;
    for (let x = 0; x < W; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y < H; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  });
  const panel = std(0xffffff, { map: cells, metalness: 0.5, roughness: 0.3, emissive: 0x2a4a8a, emissiveMap: cells, emissiveIntensity: 0.9 });
  for (const s of [-1, 1]) {
    boxAt(g, 0.6, 0.05, 0.05, std(0x999999, { metalness: 0.8 }), s * 0.8, 0, 0);
    for (let k = 0; k < 5; k++) boxAt(g, 0.9, 0.03, 1.1, panel, s * (1.6 + k * 0.95), 0, 0);
  }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 12, 0, Math.PI * 2, 0, 0.9), std(0xf2f2ee, { side: THREE.DoubleSide }));
  dish.rotation.x = Math.PI; dish.position.set(0, 0.05, 0.95); dish.rotation.set(-Math.PI / 2, 0, 0); g.add(dish);
  g.scale.setScalar(scale);
  return noRaycast(g);
}

/** Comet 67P-like two-lobed nucleus. */
export function comet67P(scale = 1) {
  const g = new THREE.Group();
  const a = rock(0.9, 3, 1); g.add(a);
  const b = rock(0.62, 3, 7); b.position.set(0.95, 0.4, 0.1); g.add(b);
  g.scale.setScalar(scale);
  return g;
}

function philae() {
  const g = new THREE.Group();
  boxAt(g, 0.22, 0.14, 0.22, std(0xdedede, { metalness: 0.4 }), 0, 0.12, 0);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 4), std(0x888888)); leg.position.set(Math.cos(a) * 0.1, 0.04, Math.sin(a) * 0.1); leg.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.add(leg); }
  return g;
}

/** Particle-detector barrel (beam along z) with glowing collision tracks. */
export function detector(scale = 1) {
  const g = new THREE.Group();
  const metal = std(0x2b3036, { metalness: 0.8, roughness: 0.35 });
  const coilMat = std(0x8a929c, { metalness: 0.7, roughness: 0.3 });
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 3.0, 32, 1, true), std(0x3a4a5a, { metalness: 0.6, side: THREE.DoubleSide }));
  barrel.rotation.x = Math.PI / 2; g.add(barrel);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const coil = boxAt(g, 0.22, 0.9, 3.4, coilMat, Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0);
    coil.rotation.z = a - Math.PI / 2;
  }
  for (const z of [-1.75, 1.75]) {
    const disc = new THREE.Mesh(new THREE.RingGeometry(0.35, 2.0, 32, 1), std(0x5a6470, { metalness: 0.6, side: THREE.DoubleSide }));
    disc.position.z = z; g.add(disc);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, s = boxAt(g, 0.06, 1.6, 0.06, metal, Math.cos(a) * 1.2, Math.sin(a) * 1.2, z); s.rotation.z = a - Math.PI / 2; }
  }
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7.5, 12), std(0xb8b8b8, { metalness: 0.9, roughness: 0.2 }));
  pipe.rotation.x = Math.PI / 2; g.add(pipe);
  // collision tracks
  const pts = [], cols = [];
  const palette = [new THREE.Color(0xffd24a), new THREE.Color(0x4ad8ff), new THREE.Color(0xff6a4a), new THREE.Color(0x9aff6a)];
  for (let k = 0; k < 46; k++) {
    const a = Math.random() * Math.PI * 2, el = (Math.random() - 0.5) * 1.6, curl = (Math.random() - 0.5) * 1.2, len = 0.6 + Math.random() * 1.2;
    const c = palette[k % palette.length];
    let prev = new THREE.Vector3();
    for (let s = 1; s <= 10; s++) {
      const t = (s / 10) * len, ang = a + curl * t;
      const p = new THREE.Vector3(Math.cos(ang) * t, Math.sin(ang) * t, el * t);
      pts.push(prev.x, prev.y, prev.z, p.x, p.y, p.z); cols.push(c.r, c.g, c.b, c.r, c.g, c.b); prev = p;
    }
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const tracks = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, toneMapped: false }));
  g.add(tracks);
  const core = glowSprite(0xffe08a, 1.4, 0.8); g.add(core);
  g.userData.tick = (t) => { const pulse = 0.5 + 0.5 * Math.sin(t * 1.7); tracks.material.opacity = 0.35 + 0.65 * pulse; tracks.scale.setScalar(0.6 + 0.4 * pulse); core.scale.setScalar(0.8 + pulse); };
  g.scale.setScalar(scale);
  return noRaycast(g);
}

/** Two black holes spiralling together, then starting again. */
function binary() {
  const g = new THREE.Group();
  const holes = [0, 1].map(() => {
    const h = new THREE.Group();
    h.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), basic(0x000000)));
    const disk = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.3, 48), basic(0xffa04a, { side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
    disk.rotation.x = Math.PI / 2.4; h.add(disk);
    h.add(glowSprite(0xffb060, 0.8, 0.5));
    g.add(h); return h;
  });
  g.userData.tick = (t) => {
    const cycle = (t % 12) / 12, r = 1.4 * Math.pow(1 - cycle, 0.6) + 0.05, w = 1.5 / Math.max(0.15, r);
    const a = t * w;
    holes[0].position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    holes[1].position.set(-Math.cos(a) * r, 0, -Math.sin(a) * r);
  };
  return noRaycast(g);
}

/** Glowing wire grid whose vertices ripple outward (spacetime). */
function spacetimeGrid(w, d, color) {
  const geo = new THREE.PlaneGeometry(w, d, 40, 40); geo.rotateX(-Math.PI / 2);
  const base = Float32Array.from(geo.attributes.position.array);
  const m = new THREE.Mesh(geo, basic(color, { wireframe: true, transparent: true, opacity: 0.55 }));
  m.userData.tick = (t) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3], z = base[i * 3 + 2], r = Math.hypot(x, z);
      p.array[i * 3 + 1] = -0.25 / (1 + r * 1.6) + 0.07 * Math.sin(r * 5 - t * 3) / (1 + r * 0.6);
    }
    p.needsUpdate = true;
  };
  m.raycast = () => {};
  return m;
}

/** Gravitational-wave "chirp" as a glowing ribbon (amplitude grows, frequency rises). */
function chirpRibbon(len, color) {
  const pts = [];
  for (let i = 0; i <= 400; i++) {
    const u = i / 400, ph = 60 * Math.pow(u, 3) + 8 * u, amp = u < 0.92 ? 0.15 + 0.6 * Math.pow(u, 2.5) : 0.75 * Math.exp(-(u - 0.92) * 40);
    pts.push(new THREE.Vector3(0, amp * Math.sin(ph), -len / 2 + u * len));
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 600, 0.03, 6), basic(color)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, 0.09, 6), basic(color, { transparent: true, opacity: 0.18, depthWrite: false })));
  return noRaycast(g);
}

function cables(g, xs, top, y, z = 0) {
  const mat = basic(0x1a1a1a);
  for (const x of xs) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, top - y, 4), mat); c.position.set(x, (top + y) / 2, z); g.add(c); }
}

/** Small replica that sits on an exhibit stand (replaces the plain ball for era-1 exhibits). */
export function exhibitModel(id) {
  if (id === 'higgs') { const d = detector(0.22); d.rotation.y = 0.6; return d; }
  if (id === 'rosetta') {
    const g = new THREE.Group(); const c = comet67P(0.28); g.add(c);
    const ph = philae(); ph.position.set(0.05, 0.27, 0); g.add(ph);
    const arm = new THREE.Group(); const sc = spacecraft(0.1); sc.position.set(0.75, 0.25, 0); arm.add(sc); arm.userData.spin = 0.6; g.add(arm);
    return noRaycast(g);
  }
  if (id === 'ligo') {
    const g = new THREE.Group(), tube = std(0xd8d8d8, { metalness: 0.5 });
    const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 10), tube); ax.rotation.z = Math.PI / 2; ax.position.set(0.4, 0, 0); g.add(ax);
    const az = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 10), tube); az.rotation.x = Math.PI / 2; az.position.set(0, 0, 0.4); g.add(az);
    boxAt(g, 0.14, 0.14, 0.14, std(0xffffff), 0, 0, 0);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.23, 48), basic(0x7ad8ff, { side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.05; g.add(ring);
    ring.userData.tick = (t) => { const s = 1 + ((t * 0.6) % 1) * 2.2; ring.scale.setScalar(s); ring.material.opacity = 1 - ((t * 0.6) % 1); ring.material.transparent = true; };
    g.position.set(-0.3, 0, -0.3);
    const w = new THREE.Group(); w.add(g); return noRaycast(w);
  }
  return null;
}

// ---------- the wing ----------
/**
 * Builds the era-1 wing. kit: { GZ, DAIS, wallMat, floorMat, style, steps, doors }.
 * Returns { slot(id) -> {x,y,z,rotY,easel}, ground(x,z) -> height|null, lights: [[x,y,z]...] }.
 */
export function buildEra1Wing(group, colliders, kit) {
  const { GZ, DAIS, style, steps, doors } = kit;
  const H = 6, T = 0.4;
  const walls = pbr('plaster', { rx: 5, ry: 2, color: tint('#7a5a3e', 0.85) });
  const darkWood = std(0x2e1a0e, { roughness: 0.5 });
  const wall = (x, z, w, d, h = H, mat = walls, y0 = 0) => {
    const m = boxAt(group, w, h, d, mat, x, y0 + h / 2, z);
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    return m;
  };
  const lintel = (x, z, w, d) => boxAt(group, w, H - 3.6, d, walls, x, 3.6 + (H - 3.6) / 2, z);
  const DOOR_W = 2.6;
  const R_DOOR = GZ + 2, L1 = GZ + 8, L2 = GZ - 4;
  const zs = (a, b) => [Math.min(a, b), Math.max(a, b)];

  // --- main hall shell with openings ---
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 30), style.floor); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, GZ); group.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(16, 30), std(0xffffff, { map: cofferTexture(8, 15), roughness: 0.8 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, GZ); group.add(ceil);
  wall(0, GZ - 15, 16, T); wall(0, GZ + 15, 16, T);
  const segs = (x, gaps) => {
    let z0 = GZ - 15;
    for (const gz of [...gaps].sort((a, b) => a - b)) {
      const [a, b] = zs(z0, gz - DOOR_W / 2); wall(x, (a + b) / 2, T, b - a);
      lintel(x, gz, T, DOOR_W);
      z0 = gz + DOOR_W / 2;
    }
    wall(x, (z0 + GZ + 15) / 2, T, GZ + 15 - z0);
  };
  segs(-8, [L2, L1]); segs(8, [R_DOOR]);
  // wainscot along wall segments (skip doorways)
  const wains = (x, gaps) => {
    let z0 = GZ - 14.8;
    for (const gz of [...gaps].sort((a, b) => a - b)) { const b = gz - DOOR_W / 2; boxAt(group, 0.08, 1.5, b - z0, darkWood, x, 0.75, (z0 + b) / 2); z0 = gz + DOOR_W / 2; }
    boxAt(group, 0.08, 1.5, GZ + 14.8 - z0, darkWood, x, 0.75, (z0 + GZ + 14.8) / 2);
  };
  wains(-7.76, [L2, L1]); wains(7.76, [R_DOOR]);
  for (const s of [-1, 1]) boxAt(group, 0.25, 0.35, 29.6, darkWood, s * 7.68, H - 0.18, GZ);
  steps(group, { x0: -7.8, x1: 7.8, zFront: GZ + 11.7, to: GZ + 14.8, rising: 1, mat: darkWood, nosing: gold() });

  // columns (skip the ones touching doorways)
  for (const z of [GZ + 11, GZ + 5, GZ - 1, GZ - 7, GZ - 13]) for (const x of [-7.35, 7.35]) {
    put(group, noRaycast(column(H, style.stone, 0.3, style.stone)), x, 0, z);
    colliders.push({ minX: x - 0.42, maxX: x + 0.42, minZ: z - 0.42, maxZ: z + 0.42 });
  }
  put(group, carpet(2.4, 25, { color: '#5a0f16', border: '#a8823a' }), 0, 0, GZ - 1);

  // wall dressing: torches flanking doorways, bookshelves in free bays, maps
  for (const [x, z] of [[-7.75, L1 - 1.9], [-7.75, L1 + 1.9], [-7.75, L2 - 1.9], [-7.75, L2 + 1.9], [7.75, R_DOOR - 1.9], [7.75, R_DOOR + 1.9], [-7.75, GZ - 10], [7.75, GZ - 10], [7.75, GZ + 8], [7.75, GZ - 4]]) {
    put(group, torch(), x, 3.2, z, x < 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  for (const [x, z] of [[-7.55, GZ + 2], [-7.55, GZ - 10], [7.55, GZ + 8], [7.55, GZ - 4], [7.55, GZ - 10]]) {
    put(group, bookshelf(2.4, 2.4), x, 0, z, x < 0 ? Math.PI / 2 : -Math.PI / 2);
    colliders.push({ minX: x - 0.25, maxX: x + 0.25, minZ: z - 1.2, maxZ: z + 1.2 });
  }
  for (const x of [-4.6, 4.6]) put(group, framedArt(2.6, 1.6, drawOldMap), x, 3.0, GZ + 14.74, Math.PI);
  // room signs over the doorways
  put(group, label('THE PARTICLE ROOM ↑', 2.6, 0.42), -7.77, 4.05, L1, Math.PI / 2);
  put(group, label('THE LISTENING ROOM ↑', 2.6, 0.42), -7.77, 4.05, L2, Math.PI / 2);
  put(group, label('THE COMET ROOM →', 2.6, 0.42), 7.77, 4.05, R_DOOR, -Math.PI / 2);

  // ceiling: hanging probe, comet, chirp ribbon
  const craft = spacecraft(0.9); put(group, craft, 0, 4.4, GZ + 6); craft.userData.spin = 0.05; cables(group, [-2.5, 2.5], H, 4.45, GZ + 6);
  const nucleus = comet67P(1.0); put(group, noRaycast(nucleus), -0.3, 4.0, GZ - 1.5); nucleus.userData.spin = 0.04; cables(group, [-0.3, 0.6], H, 4.6, GZ - 1.5);
  const ribbon = chirpRibbon(6, 0x8ad8ff); put(group, ribbon, 0, 4.7, GZ - 9); cables(group, [0], H, 4.7, GZ - 11.5); cables(group, [0], H, 4.7, GZ - 6.5);
  put(group, glowSprite(0x8ad8ff, 3, 0.25), 0, 4.7, GZ - 9);

  // floor: display cases, lamps, globes, benches
  [['hourglass', -2.4, GZ + 4.5], ['lantern', 2.4, GZ + 4.5], ['knot', -2.4, GZ - 7.5], ['lantern', 2.4, GZ - 7.5]].forEach(([k, x, z]) => {
    put(group, artefactCase(k, darkWood), x, 0, z); colliders.push({ minX: x - 0.6, maxX: x + 0.6, minZ: z - 0.45, maxZ: z + 0.45 });
  });
  for (const z of [GZ + 10.5, GZ - 10.5]) for (const x of [-1.8, 1.8]) { put(group, globeLamp({ h: 2.6, globes: 3, color: 0xffd9a0 }), x, 0, z); colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3 }); }
  for (const x of [-6.2, 6.2]) { put(group, globeOnStand(), x, 0, GZ - 11.6); colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: GZ - 11.9, maxZ: GZ - 11.3 }); }

  // --- THE COMET ROOM (right, through a swinging door) ---
  const cr = { x0: 8.2, x1: 18, z0: GZ - 3, z1: GZ + 7 }, crH = 4.5, cx = (cr.x0 + cr.x1) / 2, cz = (cr.z0 + cr.z1) / 2;
  const redWall = pbr('plaster', { rx: 3, ry: 1.5, color: tint('#5a1e14', 0.9) });
  const crFloor = new THREE.Mesh(new THREE.PlaneGeometry(cr.x1 - cr.x0, cr.z1 - cr.z0), style.floor); crFloor.rotation.x = -Math.PI / 2; crFloor.position.set(cx, 0.002, cz); group.add(crFloor);
  wall(cr.x1 + T / 2, cz, T, cr.z1 - cr.z0 + T, crH, redWall); wall(cx, cr.z0 - T / 2, cr.x1 - cr.x0 + T, T, crH, redWall); wall(cx, cr.z1 + T / 2, cr.x1 - cr.x0 + T, T, crH, redWall);
  const shape = new THREE.Shape(); shape.moveTo(-4.9, -5); shape.lineTo(4.9, -5); shape.lineTo(4.9, 5); shape.lineTo(-4.9, 5); shape.lineTo(-4.9, -5);
  const hole = new THREE.Path(); hole.absarc(0, 0, 4.7, 0, Math.PI * 2, true); shape.holes.push(hole);
  const crCeil = new THREE.Mesh(new THREE.ShapeGeometry(shape, 48), std(0x2a160c, { side: THREE.DoubleSide })); crCeil.rotation.x = Math.PI / 2; crCeil.position.set(cx, crH, cz); group.add(crCeil);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4.7, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ map: nightSkyTexture({ moon: true }), side: THREE.BackSide, toneMapped: false }));
  dome.position.set(cx, crH, cz); dome.scale.y = 0.8; dome.raycast = () => {}; group.add(dome);
  const domeRim = new THREE.Mesh(new THREE.TorusGeometry(4.7, 0.12, 8, 64), std(0x3a2414)); domeRim.rotation.x = Math.PI / 2; domeRim.position.set(cx, crH, cz); group.add(domeRim);
  boxAt(group, 0.08, 1.2, cr.z1 - cr.z0, darkWood, cr.x1 - 0.04, 0.6, cz);
  const { group: dg, door } = doubleDoor(DOOR_W - 0.1, 3.4, { theme: 'carved' });
  dg.position.set(7.9, 0, R_DOOR); dg.rotation.y = -Math.PI / 2; group.add(dg);
  doors.add(door, dg, { allow: true });
  // centrepiece: comet on a rock plinth, Philae on it, the probe orbiting
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 0.7, 24), std(0x2a2220, { roughness: 0.9 })); plinth.position.set(cx + 0.6, 0.35, cz); group.add(plinth);
  const big = comet67P(1.15); big.position.set(cx + 0.3, 1.75, cz); big.rotation.set(0.3, 0.6, 0.1); big.userData.spin = 0.06; group.add(noRaycast(big));
  const ph = philae(); ph.scale.setScalar(2.2); ph.position.set(cx + 0.2, 2.75, cz + 0.2); group.add(noRaycast(ph));
  const orbit = new THREE.Group(); orbit.position.set(cx + 0.6, 2.2, cz); orbit.userData.spin = 0.35;
  const probe = spacecraft(0.35); probe.position.set(2.6, 0.5, 0); orbit.add(probe); group.add(orbit);
  const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.01, 4, 96), basic(0xffe0a0, { transparent: true, opacity: 0.35 })); orbitRing.rotation.x = Math.PI / 2; orbitRing.position.set(cx + 0.6, 2.7, cz); group.add(orbitRing);
  colliders.push({ minX: cx + 0.6 - 1.45, maxX: cx + 0.6 + 1.45, minZ: cz - 1.45, maxZ: cz + 1.45 });
  for (const [x, z, r] of [[cr.x1 - 0.06, cz - 3, -Math.PI / 2], [cr.x1 - 0.06, cz + 3, -Math.PI / 2], [cx - 2.5, cr.z0 + 0.06, 0], [cx + 2.5, cr.z0 + 0.06, 0], [cx - 2.5, cr.z1 - 0.06, Math.PI], [cx + 2.5, cr.z1 - 0.06, Math.PI]]) put(group, torch(), x, 2.8, z, r);
  put(group, framedArt(2.2, 1.4, drawStarChart, 0x8a6a2c), cr.x1 - 0.05, 2.1, cz, -Math.PI / 2);
  [['knot', cx + 3.2, cr.z0 + 0.9], ['hourglass', cx + 3.2, cr.z1 - 0.9]].forEach(([k, x, z]) => {
    const c = artefactCase(k, darkWood); put(group, c, x, 0, z); colliders.push({ minX: x - 0.6, maxX: x + 0.6, minZ: z - 0.45, maxZ: z + 0.45 });
  });

  // --- raised rooms on the left (stairs up from the hall) ---
  const RISE = 1.2, STEP = 0.15, RUN = 0.4, NSTEP = Math.round(RISE / STEP), STAIR_END = -8 - NSTEP * RUN; // -11.2
  const slate = pbr('concrete', { rx: 3, ry: 1.5, color: tint('#3a4250', 0.85), normalScale: 0.5 });
  const raised = [];
  const runnerMat = std(0x6a0f18, { roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  function raisedRoom({ z0, z1, doorZ, wallMat, title }) {
    const x0 = -18, x1 = -8.2, rcx = (x0 + x1) / 2, rcz = (z0 + z1) / 2;
    const block = std(0x2a1d14, { roughness: 0.7 });
    // platform: back part + two side parts around the stair well (with colliders)
    boxAt(group, STAIR_END - x0, RISE, z1 - z0, block, (x0 + STAIR_END) / 2, RISE / 2, rcz);
    for (const [a, b] of [[z0, doorZ - DOOR_W / 2], [doorZ + DOOR_W / 2, z1]]) {
      boxAt(group, -8 - STAIR_END, RISE, b - a, block, (STAIR_END - 8) / 2, RISE / 2, (a + b) / 2);
      colliders.push({ minX: STAIR_END, maxX: -8, minZ: a, maxZ: b });
    }
    // floor on top of the platform only (not over the stair well)
    const floorPart = (ax, bx, az, bz) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(bx - ax, bz - az), style.floor); f.rotation.x = -Math.PI / 2; f.position.set((ax + bx) / 2, RISE + 0.003, (az + bz) / 2); group.add(f); };
    floorPart(x0, STAIR_END, z0, z1);
    floorPart(STAIR_END, x1, z0, doorZ - DOOR_W / 2);
    floorPart(STAIR_END, x1, doorZ + DOOR_W / 2, z1);
    const landingRug = carpet(2.0, 1.6, { color: '#6a0f18', border: '#a8823a' }); landingRug.rotation.z = Math.PI / 2; landingRug.position.set(STAIR_END - 1.0, RISE + 0.02, doorZ); group.add(landingRug);
    // stairs with gold nosing and a red runner
    for (let k = 1; k <= NSTEP; k++) {
      const xs = -8 - RUN * (k - 1), h = STEP * k;
      boxAt(group, Math.abs(STAIR_END - xs), h, DOOR_W, darkWood, (xs + STAIR_END) / 2, h / 2, doorZ);
      boxAt(group, 0.05, 0.03, DOOR_W, gold(), xs - 0.02, h, doorZ);
      const tr = new THREE.Mesh(new THREE.PlaneGeometry(RUN - 0.04, 1.6), runnerMat); tr.rotation.x = -Math.PI / 2; tr.position.set(xs - RUN / 2, h + 0.004, doorZ); tr.raycast = () => {}; group.add(tr);
      const riser = new THREE.Mesh(new THREE.PlaneGeometry(1.6, STEP - 0.01), runnerMat); riser.rotation.y = Math.PI / 2; riser.position.set(xs + 0.004, h - STEP / 2, doorZ); riser.raycast = () => {}; group.add(riser);
    }
    // handrails on brass posts, following the slope and stopping at the landing
    const brass = gold(), len = Math.hypot(NSTEP * RUN, RISE), ang = Math.atan2(RISE, NSTEP * RUN), railH = 0.9;
    for (const s of [-1, 1]) {
      const zr = doorZ + s * (DOOR_W / 2 - 0.1);
      const rail = boxAt(group, len, 0.05, 0.06, brass, (STAIR_END - 8) / 2, RISE / 2 + railH, zr); rail.rotation.z = -ang;
      for (let k = 0; k <= NSTEP; k += 2) {
        const x = -8 - RUN * k + (k === 0 ? -0.1 : RUN / 2), hBase = Math.min(RISE, STEP * Math.max(1, k + (k === 0 ? 1 : 0)));
        const hTop = ((-8 - x) / (NSTEP * RUN)) * RISE + railH;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, hTop - hBase, 8), brass); post.position.set(x, (hTop + hBase) / 2, zr); group.add(post);
      }
    }
    // walls up to the hall's height
    const wh = H - RISE;
    wall(x0 - T / 2, rcz, T, z1 - z0 + T, wh, wallMat, RISE); wall(rcx, z0 - T / 2, x1 - x0 + T, T, wh, wallMat, RISE); wall(rcx, z1 + T / 2, x1 - x0 + T, T, wh, wallMat, RISE);
    const rc = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), std(0x14161c)); rc.rotation.x = Math.PI / 2; rc.position.set(rcx, H, rcz); group.add(rc);
    put(group, label(title, 3.2, 0.5, { color: '#d9c38a' }), x0 + 0.06, RISE + 3.9, rcz, Math.PI / 2);
    raised.push({ z0, z1, doorZ });
    return { x0, x1, rcx, rcz, z0, z1 };
  }

  // THE PARTICLE ROOM
  const pr = raisedRoom({ z0: GZ + 3.2, z1: GZ + 12.8, doorZ: L1, wallMat: slate, title: 'THE PARTICLE ROOM' });
  const det = detector(0.78); det.position.set(-15.6, RISE + 1.85, pr.rcz); group.add(det);
  colliders.push({ minX: -17.6, maxX: -13.6, minZ: pr.rcz - 1.6, maxZ: pr.rcz + 1.6 });
  for (const z of [pr.z0 + 0.06, pr.z1 - 0.06]) put(group, framedArt(1.8, 1.2, (c, W, H2) => {
    c.fillStyle = '#05080c'; c.fillRect(0, 0, W, H2); const cxp = W / 2, cyp = H2 / 2;
    c.strokeStyle = '#3a5a7a'; for (const r of [40, 80, 120]) { c.beginPath(); c.arc(cxp, cyp, r, 0, 7); c.stroke(); }
    const cs = ['#ffd24a', '#4ad8ff', '#ff6a4a', '#9aff6a'];
    for (let i = 0; i < 40; i++) { c.strokeStyle = cs[i % 4]; c.beginPath(); c.moveTo(cxp, cyp); const a = Math.random() * 7, r = 60 + Math.random() * 120; c.quadraticCurveTo(cxp + Math.cos(a + 0.4) * r * 0.5, cyp + Math.sin(a + 0.4) * r * 0.5, cxp + Math.cos(a) * r, cyp + Math.sin(a) * r); c.stroke(); }
  }, 0x5a6470), -11.5, RISE + 2.1, z, z < pr.rcz ? 0 : Math.PI);
  put(group, bulbRing(1.4, { color: 0xbfe4ff, n: 14 }), -14.5, H - 0.3, pr.rcz);

  // THE LISTENING ROOM
  const lr = raisedRoom({ z0: GZ - 8.8, z1: GZ + 0.8, doorZ: L2, wallMat: slate, title: 'THE LISTENING ROOM' });
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0xdfe6ea, metalness: 0.4, roughness: 0.3, transparent: true, opacity: 0.45 });
  const cornerX = -16.9, cornerZ = lr.z0 + 1.1;
  boxAt(group, 1.3, 1.6, 1.3, std(0xeef0f0, { roughness: 0.4 }), cornerX, RISE + 0.8, cornerZ);
  const armX = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 7.0, 16), tubeMat); armX.rotation.z = Math.PI / 2; armX.position.set(cornerX + 3.5 + 0.65, RISE + 0.5, cornerZ); group.add(armX);
  const armZ = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 7.6, 16), tubeMat); armZ.rotation.x = Math.PI / 2; armZ.position.set(cornerX, RISE + 0.5, cornerZ + 3.8 + 0.65); group.add(armZ);
  const beamX = boxAt(group, 7.0, 0.02, 0.02, basic(0xff3030), cornerX + 4.15, RISE + 0.5, cornerZ);
  const beamZ = boxAt(group, 0.02, 0.02, 7.6, basic(0xff3030), cornerX, RISE + 0.5, cornerZ + 4.45);
  for (const [x, z] of [[cornerX + 7.8, cornerZ], [cornerX, cornerZ + 8.4]]) { boxAt(group, 0.7, 1.1, 0.7, std(0xeef0f0), x, RISE + 0.55, z); put(group, glowSprite(0xff4040, 0.8, 0.7), x, RISE + 0.6, z); }
  beamX.userData.tick = (t) => { beamX.material.color.setRGB(1, 0.15 + 0.1 * Math.sin(t * 8), 0.15); beamZ.material.color.copy(beamX.material.color); };
  colliders.push({ minX: cornerX - 0.7, maxX: cornerX + 8.2, minZ: cornerZ - 0.4, maxZ: cornerZ + 0.4 });
  colliders.push({ minX: cornerX - 0.4, maxX: cornerX + 0.4, minZ: cornerZ - 0.7, maxZ: cornerZ + 8.8 });
  const grid = spacetimeGrid(5.6, 5.0, 0x6ad0ff); grid.position.set(-13.6, RISE + 0.35, lr.rcz + 0.6); group.add(grid);
  const bh = binary(); bh.position.set(-13.6, RISE + 3.1, lr.rcz + 0.6); group.add(bh);
  put(group, glowSprite(0x6ad0ff, 5, 0.18), -13.6, RISE + 0.6, lr.rcz + 0.6);

  // ground heights for the stairs and raised rooms
  const ground = (x, z) => {
    if (x > -8) return null;
    for (const r of raised) {
      if (z < r.z0 || z > r.z1) continue;
      if (x > STAIR_END && Math.abs(z - r.doorZ) < DOOR_W / 2) return Math.min(RISE, (Math.floor((-8 - x) / RUN) + 1) * STEP);
      return RISE;
    }
    return null;
  };

  // where each exhibit stands (in its room) + an easel in the hall pointing the way
  const SLOTS = {
    higgs: { x: -11.9, y: RISE, z: pr.z1 - 1.4, rotY: faceToward(-11.9, pr.z1 - 1.4, -9, L1), easel: { x: -6.4, z: L1 + 2.6, rotY: faceToward(-6.4, L1 + 2.6, 0, L1 + 1) } },
    rosetta: { x: cx - 2.4, y: 0, z: cr.z1 - 1.4, rotY: faceToward(cx - 2.4, cr.z1 - 1.4, 8.5, R_DOOR), easel: { x: 6.4, z: R_DOOR - 2.6, rotY: faceToward(6.4, R_DOOR - 2.6, 0, R_DOOR - 1) } },
    ligo: { x: -11.9, y: RISE, z: lr.z1 - 1.1, rotY: faceToward(-11.9, lr.z1 - 1.1, -9, L2), easel: { x: -6.4, z: L2 + 2.6, rotY: faceToward(-6.4, L2 + 2.6, 0, L2 + 1) } },
  };
  const spare = [{ x: -4.5, z: GZ + 8 }, { x: 4.5, z: GZ + 2 }, { x: -4.5, z: GZ - 4 }];
  return {
    slot(id, i) { return SLOTS[id] || { ...spare[i % 3], y: 0, rotY: spare[i % 3].x < 0 ? Math.PI / 2 : -Math.PI / 2 }; },
    ground,
    lights: [[cx, 3.6, cz], [-14, 5.2, pr.rcz], [-13.5, 4.8, lr.rcz]],
  };
}
