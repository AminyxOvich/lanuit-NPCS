// OWNER: Person 2 (world).
// Era 2 (2016–2025) as a dark, old astronomical society at night: oak panelling, brass
// instruments, green-shaded reading lamps, a painted star ceiling. Same footprint as era 1
// (era1.js), so doors, portals, the quiz and floor heights work the same way:
//   Main hall   — star-painted ceiling, a hanging mobile of gold hexagon mirrors, a brass armillary
//                 sphere, celestial globes on chains; reading tables, telescopes, bookshelves.
//   Right door  — THE TELESCOPE ROOM (swinging door): night-sky dome, a great brass refractor on a
//                 stone pier, planets on brass arms turning under the dome. Webb stands here.
//   Left stairs — THE DARK STAR ROOM (raised): a glowing black-hole ring hanging in a brass
//                 armillary frame, small radio dishes, photographic plates. The black-hole image.
//   Left stairs — THE CABINET OF LIFE (raised): a DNA helix of glass beads hanging the height of the
//                 room, specimen drawers, bell jars, a brass microscope. CRISPR stands here.
// Models are artistic depictions, not replicas. Labels only use room names; facts come from
// eras.json through the exhibit plaques and easels. Every decoration is noRaycast so it can never
// hide an exhibit from the "E" prompt; only the exhibit models from exhibitModel2() are clickable.
import * as THREE from 'three';
import { canvasTexture, glowSprite, noRaycast, sconce, carpet, nightSkyTexture } from './fx.js';
import { bookshelf, framedArt, drawStarChart, globeOnStand, orrery, palm } from './furnish.js';
import { pbr, tint, column, gold } from './decor.js';
import { doubleDoor } from './doors.js';
import { vrHeadset, createVR } from './era2VR.js';

const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const brass = () => std(0xb8893a, { metalness: 1, roughness: 0.3 });
function boxAt(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }
function put(g, obj, x, y, z, rotY = 0) { obj.position.set(x, y, z); obj.rotation.y = rotY; g.add(obj); return obj; }
const faceToward = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
let seed = 4242;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function label(text, w, h, { color = '#d9c38a', bg = '#0d1220' } = {}) {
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

function chains(g, xs, top, y, z = 0) {
  const mat = std(0x6a5430, { metalness: 0.9, roughness: 0.4 });
  for (const x of xs) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - y, 4), mat); c.position.set(x, (top + y) / 2, z); c.raycast = () => {}; g.add(c); }
}

// ---------- textures ----------
let starCeilTex = null;
/** Deep blue ceiling painted with gold stars and constellation lines. */
function starCeiling() {
  starCeilTex ??= canvasTexture(1024, 2048, (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0b1430'); gr.addColorStop(0.5, '#101c40'); gr.addColorStop(1, '#0b1430');
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(232,199,102,${0.25 + rnd() * 0.75})`; const s = rnd() < 0.08 ? 3 : 1.4; c.fillRect(rnd() * W, rnd() * H, s, s); }
    c.strokeStyle = 'rgba(232,199,102,0.45)'; c.lineWidth = 2;
    for (let k = 0; k < 14; k++) {
      let x = rnd() * W, y = rnd() * H; c.beginPath(); c.moveTo(x, y);
      for (let s = 0; s < 4 + (rnd() * 4 | 0); s++) { x += (rnd() - 0.5) * 220; y += (rnd() - 0.5) * 220; c.lineTo(x, y); c.fillStyle = '#f2d98a'; c.fillRect(x - 3, y - 3, 6, 6); }
      c.stroke();
    }
    c.strokeStyle = 'rgba(201,161,74,0.8)'; c.lineWidth = 10; c.strokeRect(14, 14, W - 28, H - 28);
  });
  return starCeilTex;
}

/** A photographic plate: dark glass with a blurred orange ring (artistic, no text). */
const drawPlate = (c, W, H) => {
  c.fillStyle = '#060504'; c.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2, r = Math.min(W, H) * 0.24;
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, k = 0.6 + 0.4 * Math.max(0, Math.sin(a + 1.2));
    const gr = c.createRadialGradient(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0, cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.55);
    gr.addColorStop(0, `rgba(255,${150 + 60 * k | 0},60,${0.22 * k})`); gr.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
  }
  c.fillStyle = '#050403'; c.beginPath(); c.arc(cx, cy, r * 0.62, 0, 7); c.fill();
  c.strokeStyle = 'rgba(200,180,140,0.25)'; c.lineWidth = 3; c.strokeRect(12, 12, W - 24, H - 24);
};

/** Botanical plate: leaves and a seed pod in sepia ink. */
const drawBotany = (c, W, H) => {
  c.fillStyle = '#e9dcc0'; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#4a3520'; c.fillStyle = 'rgba(80,110,60,0.55)'; c.lineWidth = 3;
  const sx = W / 2; c.beginPath(); c.moveTo(sx, H * 0.92); c.bezierCurveTo(sx - 30, H * 0.6, sx + 30, H * 0.4, sx, H * 0.1); c.stroke();
  for (let i = 0; i < 7; i++) {
    const y = H * (0.82 - i * 0.1), s = i % 2 ? 1 : -1, len = 70 - i * 5;
    c.beginPath(); c.moveTo(sx, y); c.quadraticCurveTo(sx + s * len, y - 40, sx + s * len * 1.3, y - 10); c.quadraticCurveTo(sx + s * len * 0.6, y + 10, sx, y); c.fill(); c.stroke();
  }
  c.strokeStyle = '#8a6a2c'; c.lineWidth = 6; c.strokeRect(16, 16, W - 32, H - 32);
};

// ---------- models ----------
/** Webb-style telescope: 18 gold hexagon mirrors, secondary on struts, a five-layer sunshield that unfolds. */
export function webbTelescope(scale = 1, { unfold = true, mirrorsOnly = false } = {}) {
  const g = new THREE.Group();
  const r = 0.2, hexes = [];
  for (let q = -2; q <= 2; q++) for (let s = -2; s <= 2; s++) {
    const d = Math.max(Math.abs(q), Math.abs(s), Math.abs(q + s));
    if (d === 1 || d === 2) hexes.push([r * Math.sqrt(3) * (q + s / 2), r * 1.5 * s]);
  }
  const hexGeo = new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.04, 6); hexGeo.rotateX(Math.PI / 2); // pointy-top, matches the axial layout below
  const goldMat = std(0xe8b84a, { metalness: 1, roughness: 0.22, emissive: 0x4a3000, emissiveIntensity: 0.45 });
  const mirror = new THREE.InstancedMesh(hexGeo, goldMat, hexes.length), m4 = new THREE.Matrix4();
  hexes.forEach(([x, y], i) => { m4.makeTranslation(x, y, -(x * x + y * y) * 0.12); mirror.setMatrixAt(i, m4); });
  const optics = new THREE.Group(); optics.add(mirror); optics.position.y = mirrorsOnly ? 0 : 0.95; optics.rotation.x = mirrorsOnly ? 0 : -0.35; g.add(optics);
  const strutMat = std(0x2a2a2a, { metalness: 0.6 });
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i / 3) * Math.PI * 2, from = new THREE.Vector3(Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0), to = new THREE.Vector3(0, 0, 1.05);
    const len = from.distanceTo(to), strut = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 5), strutMat);
    strut.position.copy(from).add(to).multiplyScalar(0.5); strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()); optics.add(strut);
  }
  const sec = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16), goldMat); sec.rotation.x = Math.PI / 2; sec.position.z = 1.05; optics.add(sec);
  if (mirrorsOnly) { g.scale.setScalar(scale); return g; }
  // sunshield: five kite-shaped layers below the optics
  const kite = new THREE.Shape(); kite.moveTo(0, -1.0); kite.lineTo(1.15, 0); kite.lineTo(0, 0.75); kite.lineTo(-1.15, 0); kite.lineTo(0, -1.0);
  const shield = new THREE.Group(); shield.position.y = 0.3; g.add(shield);
  for (let k = 0; k < 5; k++) {
    const layer = new THREE.Mesh(new THREE.ShapeGeometry(kite), std(k === 0 ? 0xcab8f0 : 0xd8d0e8, { metalness: 0.85, roughness: 0.25, side: THREE.DoubleSide }));
    layer.rotation.x = -Math.PI / 2; layer.position.y = k * 0.045; layer.scale.setScalar(1 - k * 0.04); shield.add(layer);
  }
  boxAt(g, 0.36, 0.22, 0.3, std(0x3a3a3a, { metalness: 0.5 }), 0, 0.15, 0.25);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 8), strutMat); tower.position.y = 0.6; g.add(tower);
  if (unfold) {
    // fold up, open, hold: a 14 s cycle
    shield.userData.tick = (t) => {
      const c = (t % 14) / 14, open = c < 0.25 ? c / 0.25 : c < 0.85 ? 1 : 1 - (c - 0.85) / 0.15;
      const e = open * open * (3 - 2 * open);
      shield.scale.set(0.18 + 0.82 * e, 1, 0.18 + 0.82 * e);
    };
  }
  g.scale.setScalar(scale);
  return g;
}

/** Glowing black-hole ring (brighter on one side) around a black core. */
export function blackHoleRing(R = 1, { frame = true } = {}) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(R * 0.62, 32, 20), basic(0x000000)); g.add(core);
  const torus = new THREE.TorusGeometry(R, R * 0.2, 16, 96), cols = [], p = torus.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.45 + 0.55 * Math.max(0, -p.getY(i) / R + 0.3);
    cols.push(1, 0.3 + 0.32 * k, 0.06 * k); // deep orange, hotter on one side
    const s = 0.35 + 0.65 * Math.min(1, k); cols[cols.length - 3] *= s; cols[cols.length - 2] *= s; cols[cols.length - 1] *= s;
  }
  torus.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const ring = new THREE.Mesh(torus, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); g.add(ring);
  const haze = new THREE.Mesh(new THREE.TorusGeometry(R * 1.05, R * 0.42, 12, 64), basic(0xff8a30, { transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(haze);
  const halo = glowSprite(0xff9a40, R * 4.2, 0.45); g.add(halo);
  if (frame) {
    const b = brass();
    for (const [rx, ry] of [[Math.PI / 2, 0], [0, 0], [Math.PI / 2, Math.PI / 2]]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(R * 1.55, R * 0.025, 6, 96), b); hoop.rotation.set(rx, ry, 0); g.add(hoop);
    }
    const tilt = new THREE.Mesh(new THREE.TorusGeometry(R * 1.45, R * 0.02, 6, 96), b); tilt.rotation.set(1.1, 0.4, 0); g.add(tilt);
  }
  ring.userData.tick = (t) => { haze.material.opacity = 0.13 + 0.05 * Math.sin(t * 1.3); halo.material.opacity = 0.4 + 0.08 * Math.sin(t * 0.9); };
  return g;
}

/** Double helix of beads with coloured rungs (InstancedMesh). Vertical, centred on y = 0. */
export function dnaHelix(height, radius, { turns = 3, perTurn = 12, bead = 0.04, glass = false } = {}) {
  const g = new THREE.Group(), n = Math.round(turns * perTurn);
  const beadMat = glass
    ? new THREE.MeshStandardMaterial({ color: 0xcfe8ff, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.85, emissive: 0x1a3a5a, emissiveIntensity: 0.6 })
    : std(0xe8e2d0, { roughness: 0.3, metalness: 0.2 });
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(bead, 12, 8), beadMat, n * 2);
  const rungGeo = new THREE.CylinderGeometry(bead * 0.35, bead * 0.35, 1, 6);
  const rungs = new THREE.InstancedMesh(rungGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), n);
  const palette = [0xd2553a, 0x3a8ad2, 0xd2b43a, 0x4ab06a].map((c) => new THREE.Color(c));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const y = -height / 2 + (i / (n - 1)) * height, a = (i / perTurn) * Math.PI * 2;
    const A = new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius), B = new THREE.Vector3(-A.x, y, -A.z);
    m4.makeTranslation(A.x, A.y, A.z); beads.setMatrixAt(i * 2, m4);
    m4.makeTranslation(B.x, B.y, B.z); beads.setMatrixAt(i * 2 + 1, m4);
    q.setFromUnitVectors(up, B.clone().sub(A).normalize());
    m4.compose(new THREE.Vector3(0, y, 0), q, new THREE.Vector3(1, radius * 2, 1)); rungs.setMatrixAt(i, m4);
    rungs.setColorAt(i, palette[i % 4]);
  }
  g.add(beads, rungs);
  return g;
}

/** Brass microscope on a wooden base. */
function microscope(scale = 1) {
  const g = new THREE.Group(), b = brass();
  boxAt(g, 0.3, 0.05, 0.36, std(0x3b2314), 0, 0.025, 0);
  const arm = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 24, Math.PI), b); arm.rotation.y = Math.PI / 2; arm.position.set(0, 0.2, -0.04); g.add(arm);
  boxAt(g, 0.18, 0.015, 0.14, b, 0, 0.14, 0.04);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.26, 16), b); tube.position.set(0, 0.32, 0.06); tube.rotation.x = 0.25; g.add(tube);
  const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 12), std(0x1a1a1a)); eye.position.set(0, 0.46, 0.02); eye.rotation.x = 0.25; g.add(eye);
  g.scale.setScalar(scale);
  return g;
}

/** Glass bell jar on a wooden plinth with something inside. */
function bellJar(inner, { r = 0.22, h = 0.45 } = {}) {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.05, r + 0.07, 0.06, 24), std(0x3b2314)); plinth.position.y = 0.03; g.add(plinth);
  const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1, depthWrite: false });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24, 1, true), glass); wall.position.y = 0.06 + h / 2; g.add(wall);
  const top = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), glass); top.position.y = 0.06 + h; g.add(top);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), brass()); knob.position.y = 0.06 + h + r + 0.02; g.add(knob);
  if (inner) { inner.position.y = 0.06 + h / 2; g.add(inner); }
  return g;
}

/** Brass refractor on a tripod (small, for the hall). */
function tripodScope() {
  const g = new THREE.Group(), b = brass(), wood = std(0x4a2f1b);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.5, 6), wood);
    leg.position.set(Math.cos(a) * 0.3, 0.7, Math.sin(a) * 0.3); leg.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); g.add(leg);
  }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.5, 16), b); tube.position.set(0, 1.75, 0.2); tube.rotation.x = -0.75; g.add(tube);
  const finder = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8), b); finder.position.set(0.12, 1.85, 0.15); finder.rotation.x = -0.75; g.add(finder);
  return noRaycast(g);
}

/** The great refractor: long brass tube on a stone pier with a counterweight. */
function greatRefractor() {
  const g = new THREE.Group(), b = brass();
  const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 1.6, 20), pbr('marble', { rx: 1, ry: 1, color: tint('#55606e', 0.8), roughness: 0.4 })); pier.position.y = 0.8; g.add(pier);
  boxAt(g, 0.5, 0.5, 0.5, std(0x1e2a3a, { metalness: 0.6 }), 0, 1.85, 0);
  const mount = new THREE.Group(); mount.position.y = 2.15; g.add(mount);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 3.6, 24), b); tube.rotation.x = -0.9; mount.add(tube);
  for (const k of [-1.2, 0, 1.2]) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 24), std(0x1a1a1a, { metalness: 0.7 })); band.position.set(0, k * 0.62, -k * 0.78); band.rotation.x = Math.PI / 2 - 0.9; mount.add(band); }
  const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.35, 16), std(0x2a2a2a, { metalness: 0.7 })); weight.position.set(0.55, -0.1, 0); weight.rotation.z = Math.PI / 2; mount.add(weight);
  const eyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.25, 10), std(0x111111)); eyepiece.position.set(0, -1.15, 1.45); eyepiece.rotation.x = -0.9; mount.add(eyepiece);
  mount.userData.spin = 0.04;
  return noRaycast(g);
}

/** Planets on brass arms turning around a centre (hangs from a ceiling point at y = 0). */
function planetWheel(R = 3) {
  const g = new THREE.Group(), b = brass();
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), basic(0xffd27a)); hub.position.y = -0.6; g.add(hub);
  g.add(put(new THREE.Group(), glowSprite(0xffc060, 2.2, 0.55), 0, -0.6, 0));
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), b); rod.position.y = -0.3; g.add(rod);
  const specs = [[0.9, 0.08, 0x9aa6b8, 0.5], [1.4, 0.12, 0xd9a46a, 0.36], [1.95, 0.13, 0x5ab0ff, 0.28], [2.45, 0.1, 0xd0603a, 0.22], [R, 0.24, 0xe0c090, 0.12]];
  for (const [r, s, col, speed] of specs) {
    const arm = new THREE.Group(); arm.position.y = -0.6; arm.rotation.y = rnd() * 6; arm.userData.spin = speed;
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, r, 4), b); a.rotation.z = Math.PI / 2; a.position.x = r / 2; arm.add(a);
    const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.4, 4), b); drop.position.set(r, -0.2, 0); arm.add(drop);
    const pl = new THREE.Mesh(new THREE.SphereGeometry(s, 20, 14), std(col, { roughness: 0.5, emissive: col, emissiveIntensity: 0.15 })); pl.position.set(r, -0.45, 0); arm.add(pl);
    if (r === R) { const ring = new THREE.Mesh(new THREE.TorusGeometry(s * 1.7, 0.015, 4, 40), b); ring.position.copy(pl.position); ring.rotation.x = 1.2; arm.add(ring); }
    g.add(arm);
  }
  return noRaycast(g);
}

/** Brass armillary sphere with a glowing centre (ceiling piece). */
function armillary(R = 1.3) {
  const g = new THREE.Group(), b = brass();
  for (let i = 0; i < 4; i++) { const hoop = new THREE.Mesh(new THREE.TorusGeometry(R, 0.03, 6, 80), b); hoop.rotation.y = (i / 4) * Math.PI; g.add(hoop); }
  const eq = new THREE.Mesh(new THREE.TorusGeometry(R * 1.02, 0.045, 6, 80), b); eq.rotation.x = Math.PI / 2; g.add(eq);
  const ecl = new THREE.Mesh(new THREE.TorusGeometry(R * 0.98, 0.08, 6, 80), std(0x1b2c55, { metalness: 0.5 })); ecl.rotation.set(Math.PI / 2 - 0.41, 0, 0); g.add(ecl);
  const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, R * 2.6, 6), b); axis.rotation.z = 0.41; g.add(axis);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), basic(0xffd27a)), glowSprite(0xffc060, 1.8, 0.6));
  g.userData.spin = 0.06;
  return noRaycast(g);
}

/** Celestial globe (star-chart skin) in a brass meridian ring. */
let chartTex = null;
function celestialGlobe(r = 0.5) {
  chartTex ??= canvasTexture(512, 256, (c, W, H) => { drawStarChart(c, W, H); });
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), std(0xffffff, { map: chartTex, roughness: 0.5, emissive: 0x0a1430, emissiveIntensity: 0.4 })); s.userData.spin = 0.15; g.add(s);
  const mer = new THREE.Mesh(new THREE.TorusGeometry(r * 1.08, 0.02, 6, 48), brass()); mer.rotation.z = 0.4; g.add(mer);
  return noRaycast(g);
}

/** Reading table with a green-shaded banker's lamp and a star chart on top. */
function readingTable(darkWood) {
  const g = new THREE.Group();
  boxAt(g, 1.6, 0.07, 0.9, darkWood, 0, 0.78, 0);
  for (const [x, z] of [[-0.7, -0.38], [0.7, -0.38], [-0.7, 0.38], [0.7, 0.38]]) boxAt(g, 0.07, 0.78, 0.07, darkWood, x, 0.39, z);
  const chart = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshBasicMaterial({ map: chartTex ??= canvasTexture(512, 256, (c, W, H) => drawStarChart(c, W, H)), toneMapped: false }));
  chart.rotation.x = -Math.PI / 2; chart.rotation.z = 0.15; chart.position.set(-0.2, 0.818, 0); g.add(chart);
  const b = brass();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.03, 16), b); base.position.set(0.5, 0.83, -0.15); g.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 8), b); stem.position.set(0.5, 0.99, -0.15); g.add(stem);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 16, 1, false, 0, Math.PI), std(0x1f6b3a, { emissive: 0x0f4020, emissiveIntensity: 0.6, side: THREE.DoubleSide, roughness: 0.3 }));
  shade.rotation.set(0, 0, Math.PI / 2); shade.rotation.y = Math.PI / 2; shade.position.set(0.5, 1.15, -0.1); g.add(shade);
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 8), basic(0xfff0c8)); bulb.rotation.z = Math.PI / 2; bulb.rotation.y = Math.PI / 2; bulb.position.set(0.5, 1.12, -0.1); g.add(bulb);
  g.add(put(new THREE.Group(), glowSprite(0xffe0a0, 1.4, 0.55), 0.5, 1.0, -0.05));
  g.add(put(new THREE.Group(), glowSprite(0xffd890, 2.2, 0.25), 0.2, 0.84, 0));
  // an open book and a magnifier
  for (const s of [-1, 1]) { const page = boxAt(g, 0.22, 0.015, 0.3, std(0xefe4c8), 0.25 + s * 0.11, 0.825, 0.22); page.rotation.z = -s * 0.08; }
  const mag = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 20), b); mag.rotation.x = Math.PI / 2; mag.position.set(-0.55, 0.825, 0.25); g.add(mag);
  return noRaycast(g);
}

/** Leather armchair. Faces +z. */
function armchair() {
  const g = new THREE.Group(), leather = std(0x4a1a12, { roughness: 0.45 }), wood = std(0x2a160b);
  boxAt(g, 0.8, 0.22, 0.75, leather, 0, 0.42, 0);
  boxAt(g, 0.8, 0.75, 0.16, leather, 0, 0.8, -0.32);
  for (const s of [-1, 1]) boxAt(g, 0.14, 0.32, 0.75, leather, s * 0.4, 0.62, 0);
  for (const [x, z] of [[-0.33, -0.3], [0.33, -0.3], [-0.33, 0.3], [0.33, 0.3]]) boxAt(g, 0.06, 0.31, 0.06, wood, x, 0.155, z);
  return noRaycast(g);
}

/** Small radio dish on a stand. Faces +z. */
function radioDish(scale = 1) {
  const g = new THREE.Group(), w = std(0xd8d4c8, { roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.0, 10), std(0x5a5048, { metalness: 0.5 })); post.position.y = 0.5; g.add(post);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 10, 0, Math.PI * 2, 0, 0.75), w); dish.rotation.x = -Math.PI / 2 - 0.5; dish.position.set(0, 1.25, -0.1); g.add(dish);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.55, 4), w); leg.position.set(Math.cos(a) * 0.18, 1.45 + Math.sin(a) * 0.12, 0.12); leg.rotation.x = -0.9; g.add(leg); }
  const feed = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), std(0x333333)); feed.position.set(0, 1.62, 0.25); g.add(feed);
  g.scale.setScalar(scale);
  return noRaycast(g);
}

/** Wall of small specimen drawers with brass pulls. Faces +z. */
function drawerCabinet(w = 2.4, h = 2.2, darkWood) {
  const g = new THREE.Group();
  const tex = canvasTexture(512, 512, (c, W, H) => {
    c.fillStyle = '#2a170b'; c.fillRect(0, 0, W, H);
    const cols = 8, rows = 9, cw = W / cols, rh = H / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      c.fillStyle = (i + j) % 3 ? '#3b2314' : '#432817'; c.fillRect(i * cw + 3, j * rh + 3, cw - 6, rh - 6);
      c.fillStyle = '#e8dcc0'; c.fillRect(i * cw + cw * 0.3, j * rh + rh * 0.25, cw * 0.4, rh * 0.2);
      c.fillStyle = '#c9a14a'; c.beginPath(); c.arc(i * cw + cw / 2, j * rh + rh * 0.68, 4, 0, 7); c.fill();
    }
  });
  boxAt(g, w, h, 0.5, darkWood, 0, h / 2, 0);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.1), std(0xffffff, { map: tex, roughness: 0.55 })); face.position.set(0, h / 2, 0.26); g.add(face);
  boxAt(g, w + 0.1, 0.08, 0.56, darkWood, 0, h + 0.04, 0);
  return noRaycast(g);
}

/** The mirror mobile: a large Webb-like hexagon array hanging from the ceiling. */
function mirrorMobile() {
  return noRaycast(webbTelescope(1.5, { mirrorsOnly: true }));
}

/** Small replica on an exhibit stand for era-2 exhibits. These stay raycastable on purpose. */
export function exhibitModel2(id) {
  if (id === 'webb') { const w = webbTelescope(0.42); w.position.y = -0.2; w.rotation.y = 0.5; const g = new THREE.Group(); g.add(w); return g; }
  if (id === 'eht') { const g = new THREE.Group(); const bh = blackHoleRing(0.28); bh.userData.spin = 0.25; g.add(bh); return g; }
  if (id === 'crispr') {
    const g = new THREE.Group();
    const helix = dnaHelix(0.36, 0.07, { turns: 2, perTurn: 10, bead: 0.022 }); helix.userData.spin = 0.6;
    const jar = bellJar(helix, { r: 0.16, h: 0.42 }); jar.position.set(-0.15, -0.5, 0); g.add(jar);
    const mic = microscope(0.9); mic.position.set(0.28, -0.5, 0.05); mic.rotation.y = -0.5; g.add(mic);
    return g;
  }
  return null;
}

// ---------- the wing ----------
// ---------- room building blocks (curved ceilings, panelling, floor inlays) ----------
/**
 * Shallow barrel vault over a rectangular room, springing at height y. axis 'z': the curve spans x;
 * axis 'x': the curve spans z. Adds ribs and fills both end walls up to the arch.
 * Returns vaultY(s): ceiling height at offset s from the room centre, across the span.
 */
function barrelVault(g, { cx, cz, len, span, y, rise, axis = 'z', mat, ribMat, ribs = [], endMat }) {
  const h = span / 2, R = (h * h + rise * rise) / (2 * rise), A = Math.asin(h / R), cy = y + rise - R;
  const along = axis === 'z';
  const v = new THREE.Mesh(new THREE.CylinderGeometry(R, R, len, 40, 1, true, along ? -A : Math.PI / 2 - A, 2 * A), mat);
  if (along) v.rotation.x = -Math.PI / 2; else v.rotation.z = Math.PI / 2;
  v.position.set(cx, cy, cz); v.raycast = () => {}; g.add(v);
  for (const t of ribs) { // t: offset along the room's length
    const holder = new THREE.Group(), rib = new THREE.Mesh(new THREE.TorusGeometry(R - 0.06, 0.09, 6, 32, 2 * A), ribMat);
    rib.rotation.z = Math.PI / 2 - A; holder.add(rib);
    if (along) holder.position.set(cx, cy, cz + t); else { holder.rotation.y = Math.PI / 2; holder.position.set(cx + t, cy, cz); }
    rib.raycast = () => {}; g.add(holder);
  }
  const vaultY = (s) => cy + Math.sqrt(R * R - s * s);
  const sh = new THREE.Shape(); sh.moveTo(-h, y);
  for (let i = 0; i <= 20; i++) { const s = -h + (span * i) / 20; sh.lineTo(s, vaultY(s)); }
  const endGeo = new THREE.ShapeGeometry(sh), em = endMat.clone(); em.side = THREE.DoubleSide;
  for (const e of [-len / 2, len / 2]) {
    const m = new THREE.Mesh(endGeo, em);
    if (along) m.position.set(cx, 0, cz + e); else { m.rotation.y = Math.PI / 2; m.position.set(cx + e, 0, cz); }
    g.add(m);
  }
  return vaultY;
}

/** Green-oak panelling with a brass rail, run along a wall from (ax,az) to (bx,bz), facing `rotY`. */
function panelRun(g, ax, az, bx, bz, y0, wood, rotY = 0) {
  const len = Math.hypot(bx - ax, bz - az), p = new THREE.Group();
  boxAt(p, len, 1.6, 0.06, wood, 0, 0.8, 0);
  for (let s = -len / 2 + 0.55; s < len / 2 - 0.3; s += 0.9) boxAt(p, 0.7, 1.05, 0.02, wood, s + 0.2, 0.78, 0.04); // raised panels
  boxAt(p, len, 0.05, 0.08, gold(), 0, 1.62, 0.01);
  p.position.set((ax + bx) / 2, y0, (az + bz) / 2); p.rotation.y = rotY; noRaycast(p); g.add(p);
}

/** Brass zodiac circle for an observatory floor: twelve signs around a compass star (transparent decal). */
function zodiacInlay(size) {
  const tex = canvasTexture(1024, 1024, (c, W) => {
    const o = W / 2; c.translate(o, o);
    c.strokeStyle = '#c9a14a'; c.fillStyle = 'rgba(20,24,36,0.85)';
    c.lineWidth = 10; c.beginPath(); c.arc(0, 0, o - 10, 0, Math.PI * 2); c.fill(); c.stroke();
    c.lineWidth = 4; for (const r of [o - 40, o - 150, o - 165]) { c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke(); }
    const signs = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
    c.fillStyle = '#d9b55a'; c.font = '64px "Segoe UI Symbol", "DejaVu Sans", serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.save(); c.rotate(a); c.beginPath(); c.moveTo(0, -(o - 40)); c.lineTo(0, -(o - 150)); c.stroke();
      c.rotate(Math.PI / 12); c.fillText(signs[i] + '︎', 0, -(o - 95)); c.restore();
    }
    for (let i = 0; i < 8; i++) { // compass star
      c.save(); c.rotate((i / 8) * Math.PI * 2); c.fillStyle = i % 2 ? '#8a6a2c' : '#d9b55a';
      const r = i % 2 ? o * 0.38 : o * 0.6; c.beginPath(); c.moveTo(0, -r); c.lineTo(30, 0); c.lineTo(-30, 0); c.closePath(); c.fill(); c.restore();
    }
    c.fillStyle = '#d9b55a'; c.beginPath(); c.arc(0, 0, 26, 0, Math.PI * 2); c.fill();
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(size / 2, 64), new THREE.MeshStandardMaterial({ map: tex, transparent: true, metalness: 0.4, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.rotation.x = -Math.PI / 2; m.raycast = () => {};
  return m;
}

/** Round rug woven in rings of ember orange and black, like the glow around a black hole. */
function ringRug(size) {
  const tex = canvasTexture(512, 512, (c, W) => {
    const o = W / 2, gr = c.createRadialGradient(o, o, 0, o, o, o);
    gr.addColorStop(0, '#050403'); gr.addColorStop(0.3, '#0a0605'); gr.addColorStop(0.42, '#a8501a'); gr.addColorStop(0.5, '#e8a040');
    gr.addColorStop(0.58, '#7a2e10'); gr.addColorStop(0.8, '#1a0c08'); gr.addColorStop(0.96, '#120a08'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gr; c.fillRect(0, 0, W, W);
    c.strokeStyle = '#c9a14a'; c.lineWidth = 5; c.beginPath(); c.arc(o, o, o - 14, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 2600; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,220,180,0.05)'; c.fillRect(Math.random() * W, Math.random() * W, 2, 2); }
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(size / 2, 64), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.rotation.x = -Math.PI / 2; m.raycast = () => {};
  return m;
}

/** Slate chalkboard in an oak frame with Einstein's 1915 field equation and the Schwarzschild radius. */
function chalkboard(w, h) {
  const g = new THREE.Group();
  const tex = canvasTexture(1024, Math.round(1024 * h / w), (c, W, H) => {
    c.fillStyle = '#1d2621'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,255,255,0.025)'; c.beginPath(); c.ellipse(Math.random() * W, Math.random() * H, 120, 30, Math.random(), 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#e8e4d8'; c.textAlign = 'center';
    c.font = 'italic 70px Georgia, serif'; c.fillText('Gμν + Λgμν = (8πG / c⁴) Tμν', W / 2, H * 0.3);
    c.font = 'italic 56px Georgia, serif'; c.fillText('rₛ = 2GM / c²', W * 0.3, H * 0.62);
    c.font = '34px Georgia, serif'; c.fillStyle = '#bfc8b8'; c.fillText('Einstein, 1915', W / 2, H * 0.44);
    c.fillText('Schwarzschild, 1916', W * 0.3, H * 0.74);
    // chalk sketch: a light ray bending around a dark mass
    c.strokeStyle = '#e8e4d8'; c.lineWidth = 4; const bx = W * 0.74, by = H * 0.68;
    c.beginPath(); c.arc(bx, by, 34, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(bx - 190, by - 80); c.quadraticCurveTo(bx, by - 30, bx + 190, by - 80); c.stroke();
    c.setLineDash([10, 10]); c.beginPath(); c.arc(bx, by, 70, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  board.position.z = 0.03; g.add(board);
  const oak = std(0x3a2414, { roughness: 0.5 });
  for (const [bw, bh, x, y] of [[w + 0.16, 0.08, 0, h / 2 + 0.04], [w + 0.16, 0.08, 0, -h / 2 - 0.04], [0.08, h, -w / 2 - 0.04, 0], [0.08, h, w / 2 + 0.04, 0]]) boxAt(g, bw, bh, 0.06, oak, x, y, 0.03);
  boxAt(g, w, 0.04, 0.1, oak, 0, -h / 2 - 0.08, 0.07); // chalk ledge
  return noRaycast(g);
}

/** A fern in a terracotta pot. */
function fern(scale = 1) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.42, 16), std(0x8a4a2a, { roughness: 0.8 })); pot.position.y = 0.21; g.add(pot);
  const leaf = std(0x2c5a2e, { side: THREE.DoubleSide, roughness: 0.7 });
  for (let i = 0; i < 14; i++) {
    const geo = new THREE.PlaneGeometry(0.16, 0.9, 1, 6), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k) + 0.45; p.setZ(k, -0.5 * y * y); p.setX(k, p.getX(k) * (1 - y / 1.0)); }
    geo.translate(0, 0.45, 0); geo.rotateX(-0.35 - rnd() * 0.5); geo.computeVertexNormals();
    const f = new THREE.Mesh(geo, leaf); f.rotation.y = (i / 14) * Math.PI * 2 + rnd() * 0.3; f.position.y = 0.4; g.add(f);
  }
  g.scale.setScalar(scale);
  return noRaycast(g);
}

/** A glass specimen jar with a brass lid, for hanging from a chain. Origin at the lid. */
function hangingJar(inside) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xbfe0d0, transparent: true, opacity: 0.22, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.y = -0.25; g.add(glass);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 20), brass()); lid.position.y = -0.03; g.add(lid);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 20), brass()); base.position.y = -0.47; g.add(base);
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.28, 20), new THREE.MeshBasicMaterial({ color: 0x8ad0a0, transparent: true, opacity: 0.18, depthWrite: false }));
  liquid.position.y = -0.31; g.add(liquid);
  if (inside) { inside.position.y = -0.3; g.add(inside); }
  return noRaycast(g);
}

/**
 * Builds the era-2 wing. kit: { GZ, DAIS, style, steps, doors } (same as era 1).
 * Returns { slot(id) -> {x,y,z,rotY,easel}, ground(x,z) -> height|null, lights: [[x,y,z] x3] }.
 */
export function buildEra2Wing(group, colliders, kit) {
  const { GZ, style, steps, doors } = kit;
  const H = 6, T = 0.4;
  const walls = pbr('plaster', { rx: 5, ry: 2, color: tint('#2c3a52', 0.85) });
  const darkWood = std(0x2a1709, { roughness: 0.5 });
  const greenWood = std(0x17261c, { roughness: 0.55 });
  const stoneCol = pbr('marble', { rx: 1, ry: 2, color: tint('#55606e', 0.8), roughness: 0.35 });
  const roomFloor = pbr('parquet', { rx: 3, ry: 3, color: tint('#5a3a24', 0.75), roughness: 0.55 }); // dark herringbone for the side rooms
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
  // curved ceiling: a shallow barrel vault (2.6 m rise) springing from the wall tops, painted with the Milky Way
  const RISE_V = 2.6, VR = (8 * 8 + RISE_V * RISE_V) / (2 * RISE_V), VA = Math.asin(8 / VR), VCY = H + RISE_V - VR;
  const vaultY = (x) => VCY + Math.sqrt(VR * VR - x * x);
  const sky = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}assets/textures/era2/milky-way.webp`);
  sky.colorSpace = THREE.SRGBColorSpace; sky.center.set(0.5, 0.5); sky.rotation = Math.PI / 2; // long side of the photo runs down the hall
  const vault = new THREE.Mesh(new THREE.CylinderGeometry(VR, VR, 30, 48, 1, true, -VA, 2 * VA),
    new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, toneMapped: false, color: 0xc8ccdc }));
  vault.rotation.x = -Math.PI / 2; vault.position.set(0, VCY, GZ); vault.raycast = () => {}; group.add(vault);
  for (const z of [GZ - 10, GZ - 2, GZ + 6]) { // dark oak ribs following the curve
    const rib = new THREE.Mesh(new THREE.TorusGeometry(VR - 0.08, 0.13, 6, 40, 2 * VA), darkWood);
    rib.rotation.z = Math.PI / 2 - VA; rib.position.set(0, VCY, z); rib.raycast = () => {}; group.add(rib);
  }
  const lunette = new THREE.Shape(), lunetteMat = walls.clone(); lunetteMat.side = THREE.DoubleSide; lunette.moveTo(-8, H); // fill the end walls up to the arch
  for (let i = 0; i <= 24; i++) { const x = -8 + (16 * i) / 24; lunette.lineTo(x, vaultY(x)); }
  for (const z of [GZ - 14.8, GZ + 14.8]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(lunette), lunetteMat); m.position.z = z; group.add(m); }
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
  // tall green-oak panelling with a brass rail
  const wains = (x, gaps) => {
    let z0 = GZ - 14.8;
    const piece = (a, b) => { boxAt(group, 0.08, 2.2, b - a, greenWood, x, 1.1, (a + b) / 2); boxAt(group, 0.1, 0.05, b - a, gold(), x, 2.22, (a + b) / 2); };
    for (const gz of [...gaps].sort((a, b) => a - b)) { piece(z0, gz - DOOR_W / 2); z0 = gz + DOOR_W / 2; }
    piece(z0, GZ + 14.8);
  };
  wains(-7.76, [L2, L1]); wains(7.76, [R_DOOR]);
  for (const s of [-1, 1]) boxAt(group, 0.25, 0.35, 29.6, darkWood, s * 7.68, H - 0.18, GZ);
  steps(group, { x0: -7.8, x1: 7.8, zFront: GZ + 11.7, to: GZ + 14.8, rising: 1, mat: darkWood, nosing: gold() });

  for (const z of [GZ + 11, GZ + 5, GZ - 1, GZ - 7, GZ - 13]) for (const x of [-7.35, 7.35]) {
    put(group, noRaycast(column(H, stoneCol, 0.3, darkWood)), x, 0, z);
    colliders.push({ minX: x - 0.42, maxX: x + 0.42, minZ: z - 0.42, maxZ: z + 0.42 });
  }
  put(group, carpet(2.4, 25, { color: '#1b2c55', border: '#c9a14a' }), 0, 0, GZ - 1);
  for (const z of [GZ + 4.5, GZ - 7.5]) for (const x of [-4.2, 4.2]) put(group, carpet(2.6, 3.4, { color: '#4a1420', border: '#a8823a' }), x, 0.002, z);

  // wall dressing: sconces by the doors, bookshelves, star charts, the far wall
  for (const [x, z] of [[-7.75, L1 - 1.9], [-7.75, L1 + 1.9], [-7.75, L2 - 1.9], [-7.75, L2 + 1.9], [7.75, R_DOOR - 1.9], [7.75, R_DOOR + 1.9], [-7.75, GZ - 10], [7.75, GZ - 10], [7.75, GZ + 8], [7.75, GZ - 4]]) {
    put(group, sconce({ color: 0xffd090 }), x, 3.1, z, x < 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  for (const [x, z] of [[-7.55, GZ + 2], [-7.55, GZ - 10], [7.55, GZ + 8], [7.55, GZ - 4], [7.55, GZ - 10]]) {
    put(group, bookshelf(2.4, 2.4), x, 0, z, x < 0 ? Math.PI / 2 : -Math.PI / 2);
    colliders.push({ minX: x - 0.25, maxX: x + 0.25, minZ: z - 1.2, maxZ: z + 1.2 });
  }
  for (const [x, z] of [[-7.7, GZ + 12.6], [7.7, GZ + 12.6]]) put(group, framedArt(1.6, 2.1, drawStarChart, 0xb8893a), x, 3.0, z, x < 0 ? Math.PI / 2 : -Math.PI / 2);
  for (const x of [-4.6, 4.6]) put(group, framedArt(2.6, 1.6, drawStarChart, 0xb8893a), x, 3.0, GZ + 14.74, Math.PI);
  put(group, label('THE DARK STAR ROOM ↑', 2.6, 0.42), -7.77, 4.05, L1, Math.PI / 2);
  put(group, label('THE CABINET OF LIFE ↑', 2.6, 0.42), -7.77, 4.05, L2, Math.PI / 2);
  put(group, label('THE TELESCOPE ROOM →', 2.6, 0.42), 7.77, 4.05, R_DOOR, -Math.PI / 2);

  // ceiling: the gold mirror mobile, an armillary sphere, celestial globes on chains
  const mobile = new THREE.Group(); const mirrors = mirrorMobile(); mirrors.rotation.x = 1.05; // face tipped down toward visitors
  mobile.add(mirrors); mobile.userData.spin = 0.06; put(group, mobile, 0, 4.55, GZ + 6.5);
  chains(group, [0], vaultY(0), 5.4, GZ + 6.5);
  put(group, glowSprite(0xffc860, 4.5, 0.16), 0, 4.55, GZ + 6.5);
  const arm = armillary(1.3); put(group, arm, 0, 4.2, GZ - 2.5); chains(group, [0], vaultY(0), 5.5, GZ - 2.5);
  for (const [x, z] of [[-3.4, GZ - 9], [3.4, GZ - 9], [-3.4, GZ + 1], [3.4, GZ + 1]]) { put(group, celestialGlobe(0.45), x, 4.1, z); chains(group, [x], vaultY(x), 4.6, z); }

  // floor: reading tables, armchairs, telescopes, globes, an orrery at the far end
  for (const [x, z] of [[-4.2, GZ + 4.5], [4.2, GZ + 4.5]]) {
    put(group, readingTable(darkWood), x, 0, z, x < 0 ? 0.1 : -0.1); colliders.push({ minX: x - 0.85, maxX: x + 0.85, minZ: z - 0.5, maxZ: z + 0.5 });
    put(group, armchair(), x, 0, z + 1.25, Math.PI); colliders.push({ minX: x - 0.45, maxX: x + 0.45, minZ: z + 0.85, maxZ: z + 1.65 });
  }
  for (const [x, z] of [[-4.2, GZ - 7.5], [4.2, GZ - 7.5]]) { put(group, tripodScope(), x, 0, z, x < 0 ? 0.6 : -0.6); colliders.push({ minX: x - 0.45, maxX: x + 0.45, minZ: z - 0.45, maxZ: z + 0.45 }); }
  for (const x of [-6.2, 6.2]) { put(group, globeOnStand(), x, 0, GZ - 11.6); colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: GZ - 11.9, maxZ: GZ - 11.3 }); }
  for (const x of [-5.6, 5.6]) { put(group, orrery(), x, 0, GZ + 10.2); colliders.push({ minX: x - 0.6, maxX: x + 0.6, minZ: GZ + 9.6, maxZ: GZ + 10.8 }); }

  // --- THE TELESCOPE ROOM (right, through a swinging door) ---
  const cr = { x0: 8.2, x1: 18, z0: GZ - 3, z1: GZ + 7 }, crH = 4.5, cx = (cr.x0 + cr.x1) / 2, cz = (cr.z0 + cr.z1) / 2;
  const panel = pbr('plaster', { rx: 3, ry: 1.5, color: tint('#1c2a44', 0.9) });
  const crFloor = new THREE.Mesh(new THREE.PlaneGeometry(cr.x1 - cr.x0, cr.z1 - cr.z0), roomFloor); crFloor.rotation.x = -Math.PI / 2; crFloor.position.set(cx, 0.002, cz); group.add(crFloor);
  const zod = zodiacInlay(7.4); zod.position.set(cx, 0.01, cz); group.add(zod); // the dome's circle, drawn on the floor
  panelRun(group, cr.x0 + 0.1, cr.z0 + 0.04, cr.x1 - 0.1, cr.z0 + 0.04, 0, greenWood, 0);
  panelRun(group, cr.x0 + 0.1, cr.z1 - 0.04, cr.x1 - 0.1, cr.z1 - 0.04, 0, greenWood, Math.PI);
  for (const [a, b] of [[cr.z0 + 0.1, R_DOOR - DOOR_W / 2], [R_DOOR + DOOR_W / 2, cr.z1 - 0.1]]) panelRun(group, cr.x0 + 0.04, a, cr.x0 + 0.04, b, 0, greenWood, Math.PI / 2);
  // a tall bookcase and a flat chart chest on the near wall, an observer's chair at the eyepiece
  put(group, bookshelf(2.4, 2.4), cx - 2.6, 0, cr.z0 + 0.25); colliders.push({ minX: cx - 3.8, maxX: cx - 1.4, minZ: cr.z0, maxZ: cr.z0 + 0.5 });
  const chest = new THREE.Group();
  boxAt(chest, 1.6, 0.9, 0.7, darkWood, 0, 0.45, 0);
  for (let k = 0; k < 4; k++) { boxAt(chest, 1.5, 0.17, 0.02, greenWood, 0, 0.14 + k * 0.2, 0.36); boxAt(chest, 0.22, 0.03, 0.03, brass(), 0, 0.14 + k * 0.2, 0.38); }
  const rolled = std(0xd8cba8, { roughness: 0.9 });
  for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 10), rolled); r.rotation.z = Math.PI / 2; r.position.set(0.05 * k, 0.95, -0.12 + k * 0.11); chest.add(r); }
  put(group, noRaycast(chest), cx + 0.2, 0, cr.z0 + 0.4); colliders.push({ minX: cx - 0.6, maxX: cx + 1.0, minZ: cr.z0, maxZ: cr.z0 + 0.8 });
  put(group, armchair(), cx - 0.3, 0, cz + 1.0, faceToward(cx - 0.3, cz + 1.0, cx + 1.2, cz - 0.4)); colliders.push({ minX: cx - 0.7, maxX: cx + 0.1, minZ: cz + 0.6, maxZ: cz + 1.4 });
  wall(cr.x1 + T / 2, cz, T, cr.z1 - cr.z0 + T, crH, panel); wall(cx, cr.z0 - T / 2, cr.x1 - cr.x0 + T, T, crH, panel); wall(cx, cr.z1 + T / 2, cr.x1 - cr.x0 + T, T, crH, panel);
  const shape = new THREE.Shape(); shape.moveTo(-4.9, -5); shape.lineTo(4.9, -5); shape.lineTo(4.9, 5); shape.lineTo(-4.9, 5); shape.lineTo(-4.9, -5);
  const hole = new THREE.Path(); hole.absarc(0, 0, 4.7, 0, Math.PI * 2, true); shape.holes.push(hole);
  const ringTex = starCeiling().clone(); ringTex.wrapS = ringTex.wrapT = THREE.RepeatWrapping; ringTex.repeat.set(0.1, 0.05); ringTex.offset.set(0.5, 0.5); // painted stars around the dome
  const crCeil = new THREE.Mesh(new THREE.ShapeGeometry(shape, 48), new THREE.MeshBasicMaterial({ map: ringTex, side: THREE.DoubleSide, toneMapped: false, color: 0x8088a8 })); crCeil.rotation.x = Math.PI / 2; crCeil.position.set(cx, crH, cz); group.add(crCeil);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4.7, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ map: nightSkyTexture({ moon: true }), side: THREE.BackSide, toneMapped: false }));
  dome.position.set(cx, crH, cz); dome.scale.y = 0.8; dome.raycast = () => {}; group.add(dome);
  for (let i = 0; i < 12; i++) { // dome ribs
    const a = (i / 12) * Math.PI * 2, pts = [];
    for (let k = 0; k <= 10; k++) { const ph = (k / 10) * Math.PI / 2; pts.push(new THREE.Vector3(cx + Math.cos(a) * 4.62 * Math.cos(ph), crH + 4.7 * 0.8 * 0.985 * Math.sin(ph), cz + Math.sin(a) * 4.62 * Math.cos(ph))); }
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.05, 5), std(0x3a2a18, { metalness: 0.5 })); rib.raycast = () => {}; group.add(rib);
  }
  const domeRim = new THREE.Mesh(new THREE.TorusGeometry(4.7, 0.12, 8, 64), brass()); domeRim.rotation.x = Math.PI / 2; domeRim.position.set(cx, crH, cz); group.add(domeRim);
  panelRun(group, cr.x1 - 0.04, cr.z0 + 0.1, cr.x1 - 0.04, cr.z1 - 0.1, 0, greenWood, -Math.PI / 2);
  const { group: dg, door } = doubleDoor(DOOR_W - 0.1, 3.4, { theme: 'observatory' });
  dg.position.set(7.9, 0, R_DOOR); dg.rotation.y = -Math.PI / 2; group.add(dg);
  doors.add(door, dg, { allow: true });
  const scope = greatRefractor(); put(group, scope, cx + 1.2, 0, cz - 0.4, -0.6);
  colliders.push({ minX: cx + 1.2 - 0.7, maxX: cx + 1.2 + 0.7, minZ: cz - 0.4 - 0.7, maxZ: cz - 0.4 + 0.7 });
  put(group, planetWheel(3.4), cx, crH + 2.4, cz);
  chains(group, [cx], crH + 3.7, crH + 2.4, cz);
  for (const [x, z, r] of [[cr.x1 - 0.06, cz - 3, -Math.PI / 2], [cr.x1 - 0.06, cz + 3, -Math.PI / 2], [cx + 0.2, cr.z0 + 0.06, 0], [cx + 2.5, cr.z0 + 0.06, 0], [cx + 2.5, cr.z1 - 0.06, Math.PI]]) put(group, sconce({ color: 0xffd090 }), x, 2.8, z, r);
  put(group, framedArt(2.2, 1.4, drawStarChart, 0xb8893a), cr.x1 - 0.05, 2.4, cz, -Math.PI / 2);
  put(group, readingTable(darkWood), cx + 3.0, 0, cr.z0 + 0.9); colliders.push({ minX: cx + 2.15, maxX: cx + 3.85, minZ: cr.z0 + 0.4, maxZ: cr.z0 + 1.4 });
  put(group, celestialGlobe(0.4), cx + 3.4, 1.4, cr.z1 - 0.9);
  boxAt(group, 0.6, 0.9, 0.6, darkWood, cx + 3.4, 0.45, cr.z1 - 0.9); colliders.push({ minX: cx + 3.1, maxX: cx + 3.7, minZ: cr.z1 - 1.2, maxZ: cr.z1 - 0.6 });

  // --- raised rooms on the left (stairs up from the hall), same build as era 1 ---
  const RISE = 1.2, STEP = 0.15, RUN = 0.4, NSTEP = Math.round(RISE / STEP), STAIR_END = -8 - NSTEP * RUN;
  const raised = [];
  const runnerMat = std(0x1b2c55, { roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  function raisedRoom({ z0, z1, doorZ, wallMat, title, vault, floor = roomFloor }) {
    const x0 = -18, x1 = -8.2, rcx = (x0 + x1) / 2, rcz = (z0 + z1) / 2;
    const block = std(0x1e140c, { roughness: 0.7 });
    boxAt(group, STAIR_END - x0, RISE, z1 - z0, block, (x0 + STAIR_END) / 2, RISE / 2, rcz);
    for (const [a, b] of [[z0, doorZ - DOOR_W / 2], [doorZ + DOOR_W / 2, z1]]) {
      boxAt(group, -8 - STAIR_END, RISE, b - a, block, (STAIR_END - 8) / 2, RISE / 2, (a + b) / 2);
      colliders.push({ minX: STAIR_END, maxX: -8, minZ: a, maxZ: b });
    }
    const floorPart = (ax, bx, az, bz) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(bx - ax, bz - az), floor); f.rotation.x = -Math.PI / 2; f.position.set((ax + bx) / 2, RISE + 0.003, (az + bz) / 2); group.add(f); };
    floorPart(x0, STAIR_END, z0, z1);
    floorPart(STAIR_END, x1, z0, doorZ - DOOR_W / 2);
    floorPart(STAIR_END, x1, doorZ + DOOR_W / 2, z1);
    const landingRug = carpet(2.0, 1.6, { color: '#1b2c55', border: '#c9a14a' }); landingRug.rotation.z = Math.PI / 2; landingRug.position.set(STAIR_END - 1.0, RISE + 0.02, doorZ); group.add(landingRug);
    for (let k = 1; k <= NSTEP; k++) {
      const xs = -8 - RUN * (k - 1), h = STEP * k;
      boxAt(group, Math.abs(STAIR_END - xs), h, DOOR_W, darkWood, (xs + STAIR_END) / 2, h / 2, doorZ);
      boxAt(group, 0.05, 0.03, DOOR_W, gold(), xs - 0.02, h, doorZ);
      const tr = new THREE.Mesh(new THREE.PlaneGeometry(RUN - 0.04, 1.6), runnerMat); tr.rotation.x = -Math.PI / 2; tr.position.set(xs - RUN / 2, h + 0.004, doorZ); tr.raycast = () => {}; group.add(tr);
      const riser = new THREE.Mesh(new THREE.PlaneGeometry(1.6, STEP - 0.01), runnerMat); riser.rotation.y = Math.PI / 2; riser.position.set(xs + 0.004, h - STEP / 2, doorZ); riser.raycast = () => {}; group.add(riser);
    }
    // the same swinging observatory doors as the Telescope Room, at the foot of the stairs (they open out into the hall)
    const { group: sdg, door: sdoor } = doubleDoor(DOOR_W - 0.1, 3.4, { theme: 'observatory' });
    sdg.position.set(-7.9, 0, doorZ); sdg.rotation.y = Math.PI / 2; group.add(sdg);
    doors.add(sdoor, sdg, { allow: true });
    const b = gold(), len = Math.hypot(NSTEP * RUN, RISE), ang = Math.atan2(RISE, NSTEP * RUN), railH = 0.9;
    for (const s of [-1, 1]) {
      const zr = doorZ + s * (DOOR_W / 2 - 0.1);
      const rail = boxAt(group, len, 0.05, 0.06, b, (STAIR_END - 8) / 2, RISE / 2 + railH, zr); rail.rotation.z = -ang;
      for (let k = 0; k <= NSTEP; k += 2) {
        const x = -8 - RUN * k + (k === 0 ? -0.1 : RUN / 2), hBase = Math.min(RISE, STEP * Math.max(1, k + (k === 0 ? 1 : 0)));
        const hTop = ((-8 - x) / (NSTEP * RUN)) * RISE + railH;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, hTop - hBase, 8), b); post.position.set(x, (hTop + hBase) / 2, zr); group.add(post);
      }
    }
    const wh = H - RISE;
    wall(x0 - T / 2, rcz, T, z1 - z0 + T, wh, wallMat, RISE); wall(rcx, z0 - T / 2, x1 - x0 + T, T, wh, wallMat, RISE); wall(rcx, z1 + T / 2, x1 - x0 + T, T, wh, wallMat, RISE);
    // oak panelling on every wall (the hall side leaves the stair door open)
    panelRun(group, x0 + 0.04, z0 + 0.1, x0 + 0.04, z1 - 0.1, RISE, greenWood, Math.PI / 2);
    panelRun(group, x0 + 0.1, z0 + 0.04, x1 - 0.1, z0 + 0.04, RISE, greenWood, 0);
    panelRun(group, x0 + 0.1, z1 - 0.04, x1 - 0.1, z1 - 0.04, RISE, greenWood, Math.PI);
    for (const [a, b] of [[z0 + 0.1, doorZ - DOOR_W / 2], [doorZ + DOOR_W / 2, z1 - 0.1]]) panelRun(group, x1 - 0.04, a, x1 - 0.04, b, RISE, greenWood, -Math.PI / 2);
    // a cornice, then a curved ceiling spanning the room's width
    for (const [w, d, x, z] of [[x1 - x0, 0.3, rcx, z0 + 0.15], [x1 - x0, 0.3, rcx, z1 - 0.15], [0.3, z1 - z0, x0 + 0.15, rcz], [0.3, z1 - z0, x1 - 0.15, rcz]]) boxAt(group, w, 0.3, d, darkWood, x, H - 0.15, z);
    const vaultY = barrelVault(group, { cx: rcx, cz: rcz, len: x1 - x0, span: z1 - z0, y: H, rise: 2.2, axis: 'x', endMat: wallMat, ribMat: darkWood, ribs: [-3, 0, 3], ...vault });
    put(group, label(title, 3.2, 0.5), x0 + 0.06, RISE + 3.9, rcz, Math.PI / 2);
    raised.push({ z0, z1, doorZ });
    return { x0, x1, rcx, rcz, z0, z1, vaultY };
  }
  const nightWall = pbr('plaster', { rx: 3, ry: 1.5, color: tint('#141a28', 0.9) });

  // THE DARK STAR ROOM: the glowing ring hangs as a chandelier inside a brass armillary
  const milky = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}assets/textures/era2/milky-way.webp`); milky.colorSpace = THREE.SRGBColorSpace;
  const dr = raisedRoom({ z0: GZ + 3.2, z1: GZ + 12.8, doorZ: L1, wallMat: nightWall, title: 'THE DARK STAR ROOM',
    vault: { mat: new THREE.MeshBasicMaterial({ map: milky, side: THREE.BackSide, toneMapped: false, color: 0x9098b0 }) } });
  const rug = ringRug(4.6); rug.position.set(-14.4, RISE + 0.012, dr.rcz); group.add(rug);
  put(group, chalkboard(2.6, 1.4), -12.2, RISE + 2.4, dr.z0 + 0.1, 0);
  for (const [x, z] of [[-13.1, dr.z0 + 2.1], [-11.7, dr.z0 + 2.5]]) { // two leather chairs turned toward the dark star
    put(group, armchair(), x, RISE, z, faceToward(x, z, -14.4, dr.rcz)); colliders.push({ minX: x - 0.42, maxX: x + 0.42, minZ: z - 0.42, maxZ: z + 0.42 });
  }
  const bh = noRaycast(blackHoleRing(0.85)); bh.position.set(-14.4, RISE + 3.0, dr.rcz); bh.rotation.y = Math.PI / 2; bh.userData.spin = 0.08; group.add(bh);
  chains(group, [-14.4], dr.vaultY(0), RISE + 4.35, dr.rcz);
  // a ring of faint stars around it, as if bent by its pull
  const sp = [], N = 160;
  for (let i = 0; i < N; i++) { const a = rnd() * Math.PI * 2, r = 1.6 + Math.pow(rnd(), 2) * 1.6; sp.push(-14.4 + (rnd() - 0.5) * 0.4, RISE + 3.0 + Math.sin(a) * r, dr.rcz + Math.cos(a) * r); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xfff0d0, size: 0.04, transparent: true, opacity: 0.85 })); stars.raycast = () => {}; group.add(stars);
  const floorGlow = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), basic(0xff8a30, { transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
  floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.set(-14.4, RISE + 0.03, dr.rcz); floorGlow.raycast = () => {}; group.add(floorGlow);
  for (const [z, r] of [[dr.z0 + 1.2, 0.3], [dr.z1 - 1.2, -0.3]]) { put(group, radioDish(0.9), -16.8, RISE, z, Math.PI / 2 + r); colliders.push({ minX: -17.3, maxX: -16.3, minZ: z - 0.5, maxZ: z + 0.5 }); }
  for (const z of [dr.z0 + 0.06, dr.z1 - 0.06]) put(group, framedArt(1.4, 1.4, drawPlate, 0x2a2a2a), -15.6, RISE + 2.2, z, z < dr.rcz ? 0 : Math.PI);
  put(group, framedArt(2.4, 1.5, drawStarChart, 0xb8893a), -17.95, RISE + 2.3, dr.rcz, Math.PI / 2);

  // THE CABINET OF LIFE: a glass-bead helix the height of the room, drawers, bell jars, a microscope
  // a Victorian glasshouse: iron ribs and glass over the night sky, ferns and palms, specimen jars on chains
  const iron = std(0x1d1a17, { metalness: 0.7, roughness: 0.45 });
  const lr = raisedRoom({ z0: GZ - 8.8, z1: GZ + 0.8, doorZ: L2, wallMat: nightWall, title: 'THE CABINET OF LIFE',
    floor: pbr('marbleTiles', { rx: 3, ry: 3, color: tint('#6f8068', 0.7), roughness: 0.5 }),
    vault: { rise: 2.6, mat: new THREE.MeshBasicMaterial({ map: nightSkyTexture({ moon: false, tint: '#0a1a1e' }), side: THREE.BackSide, toneMapped: false, color: 0xa8c8c0 }),
      ribMat: iron, ribs: [-4.2, -3, -1.8, -0.6, 0.6, 1.8, 3, 4.2] } });
  for (let s = -4; s <= 4; s += 1) { // glazing bars running the length of the roof
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, lr.x1 - lr.x0, 5), iron);
    bar.rotation.z = Math.PI / 2; bar.position.set(lr.rcx, lr.vaultY(s) - 0.05, lr.rcz + s); bar.raycast = () => {}; group.add(bar);
  }
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(lr.x1 - lr.x0, lr.z1 - lr.z0), new THREE.MeshBasicMaterial({ color: 0x7ab8a8, transparent: true, opacity: 0.05, depthWrite: false }));
  glassPane.rotation.x = Math.PI / 2; glassPane.position.set(lr.rcx, H, lr.rcz); glassPane.raycast = () => {}; group.add(glassPane);
  for (const [x, z] of [[-9.3, lr.z0 + 0.8], [-9.3, lr.z1 - 0.8], [-17.3, lr.z1 - 0.45]]) { put(group, palm(), x, RISE, z, rnd() * 6); colliders.push({ minX: x - 0.38, maxX: x + 0.38, minZ: z - 0.38, maxZ: z + 0.38 }); }
  for (const [x, z, k] of [[-9.0, lr.rcz - 1.9, 1], [-9.0, lr.rcz + 1.9, 0.9], [-16.9, lr.rcz - 2.3, 1.1], [-12.4, lr.z0 + 0.5, 0.95]]) { put(group, fern(k), x, RISE, z, rnd() * 6); colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3 }); }
  const helix = noRaycast(dnaHelix(H - RISE - 0.5, 0.45, { turns: 4, perTurn: 14, bead: 0.07, glass: true }));
  helix.position.set(-14.6, RISE + (H - RISE) / 2, lr.rcz); helix.userData.spin = 0.12; group.add(helix);
  put(group, glowSprite(0x8ad0ff, 3.5, 0.18), -14.6, RISE + 2.4, lr.rcz);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.25, 24), darkWood); pedestal.position.set(-14.6, RISE + 0.125, lr.rcz); group.add(pedestal);
  colliders.push({ minX: -15.4, maxX: -13.8, minZ: lr.rcz - 0.8, maxZ: lr.rcz + 0.8 });
  put(group, drawerCabinet(3.2, 2.4, darkWood), -16.0, RISE, lr.z0 + 0.3); colliders.push({ minX: -17.6, maxX: -14.4, minZ: lr.z0, maxZ: lr.z0 + 0.6 });
  // long specimen table with bell jars and a microscope along the far wall
  const tx = -17.2, tz = lr.rcz + 2.3;
  boxAt(group, 0.9, 0.07, 3.2, darkWood, tx, RISE + 0.82, tz);
  for (const [dx, dz] of [[-0.38, -1.5], [0.38, -1.5], [-0.38, 1.5], [0.38, 1.5]]) boxAt(group, 0.07, 0.82, 0.07, darkWood, tx + dx, RISE + 0.41, tz + dz);
  colliders.push({ minX: tx - 0.5, maxX: tx + 0.5, minZ: tz - 1.65, maxZ: tz + 1.65 });
  const sprig = () => { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), std(0x3a6a3a)); l.scale.set(0.6, 1.6, 0.3); l.position.set((rnd() - 0.5) * 0.08, -0.1 + i * 0.05, 0); l.rotation.z = (rnd() - 0.5) * 1.5; g.add(l); } return g; };
  put(group, noRaycast(bellJar(sprig())), tx, RISE + 0.855, tz - 1.1);
  put(group, noRaycast(bellJar(dnaHelix(0.3, 0.06, { turns: 2, perTurn: 10, bead: 0.02 }))), tx, RISE + 0.855, tz + 0.1);
  put(group, noRaycast(microscope(1.2)), tx, RISE + 0.855, tz + 1.1, Math.PI / 2);
  for (const z of [lr.z1 - 0.06]) for (const x of [-15.8, -14.2]) put(group, framedArt(1.1, 1.5, drawBotany, 0x8a6a2c), x, RISE + 2.4, z, Math.PI);
  for (const [x, z, inside] of [[-12.3, lr.rcz - 2.6, sprig()], [-16.4, lr.rcz + 0.2, dnaHelix(0.24, 0.05, { turns: 2, perTurn: 10, bead: 0.018 })], [-12.6, lr.rcz + 2.3, sprig()]]) {
    put(group, hangingJar(inside), x, RISE + 3.3, z); chains(group, [x], lr.vaultY(z - lr.rcz), RISE + 3.3, z);
  }

  // the VR headset on the first reading table on the right; IRIS names what you look at (era2VR.js)
  if (kit.cam) {
    const headset = put(group, vrHeadset(), 4.05, 0.815, GZ + 4.7, -0.25); headset.scale.setScalar(1.3);
    const roomOf = (x, z) => (x > 8.1 ? 'right' : x < -8.1 && z > GZ + 3 && z < GZ + 13 ? 'left1' : x < -8.1 && z > GZ - 9 && z < GZ + 1 ? 'left2' : 'hall');
    const spots = [
      { room: 'hall', x: 0, y: 4.55, z: GZ + 6.5, r: 1.3, kind: 'ceiling piece', name: 'Gold hexagon mirrors', text: 'A nod to the James Webb Space Telescope. Its 6.5 metre mirror is made of 18 gold-coated hexagons. It launched on 25 December 2021.', source: 'science.nasa.gov/mission/webb' },
      { room: 'hall', x: 0, y: 4.2, z: GZ - 2.5, r: 1.3, kind: 'instrument', name: 'Armillary sphere', text: 'Rings that model the great circles of the sky around the Earth. Astronomers in ancient Greece and China already used them.' },
      ...[[-3.4, GZ - 9], [3.4, GZ - 9], [-3.4, GZ + 1], [3.4, GZ + 1]].map(([x, z]) => ({ room: 'hall', x, y: 4.1, z, r: 0.55, kind: 'instrument', name: 'Celestial globe', text: 'The stars drawn as if you were outside the sky looking in, so the constellations appear mirrored.' })),
      ...[-4.2, 4.2].map((x) => ({ room: 'hall', x, y: 1.2, z: GZ - 7.5, r: 0.6, kind: 'telescope', name: 'Backyard telescope', text: 'Amateurs still make discoveries. In 2016 Víctor Buso, testing a camera on his rooftop in Argentina, caught a supernova in the first moments of its explosion.', source: 'nature.com (Bersten et al., 2018)' })),
      ...[-5.6, 5.6].map((x) => ({ room: 'hall', x, y: 1.0, z: GZ + 10.2, r: 0.65, kind: 'model', name: 'Orrery', text: 'A clockwork model of the solar system. Since 2006 it has eight planets: astronomers moved Pluto to the dwarf planets.', source: 'iau.org' })),
      { room: 'hall', x: 4.05, y: 0.9, z: GZ + 4.7, r: 0.3, kind: 'device', name: 'VR headset', text: 'Consumer VR headsets went on sale in 2016. By 2019 some ran on their own, with no computer attached.' },
      { room: 'right', x: cx + 1.2, y: 2.2, z: cz - 0.4, r: 1.5, kind: 'telescope', name: 'Great refractor', text: 'A telescope with a lens instead of a mirror. The largest ever used for science, at Yerkes Observatory, has a lens 102 centimetres wide.', source: 'yerkesobservatory.org' },
      { room: 'right', x: cx, y: crH + 2.4, z: cz, r: 1.8, kind: 'model', name: 'Planets on brass arms', text: 'Space probes of this era: Juno has orbited Jupiter since July 2016, and Cassini ended its mission by diving into Saturn in 2017.', source: 'nasa.gov' },
      { room: 'right', x: cx - 2.4, y: 1.2, z: cr.z1 - 1.4, r: 0.55, kind: 'exhibit', name: 'Exhibit: the Webb telescope', text: 'Aim at the stand and press E to read its plaque.' },
      { room: 'left1', x: -14.4, y: RISE + 3.0, z: dr.rcz, r: 1.1, kind: 'model', name: 'Black hole M87*', text: 'In April 2019 the Event Horizon Telescope showed the first image of a black hole: the shadow of M87*, about 6.5 billion times the mass of the Sun.', source: 'eventhorizontelescope.org' },
      ...[dr.z0 + 1.2, dr.z1 - 1.2].map((z) => ({ room: 'left1', x: -16.8, y: RISE + 0.7, z, r: 0.6, kind: 'instrument', name: 'Radio dish', text: 'The Event Horizon Telescope linked radio dishes across the planet into one telescope the size of the Earth.', source: 'eventhorizontelescope.org' })),
      { room: 'left1', x: -11.9, y: RISE + 1.2, z: dr.z1 - 1.4, r: 0.55, kind: 'exhibit', name: 'Exhibit: the black-hole image', text: 'Aim at the stand and press E to read its plaque.' },
      { room: 'left2', x: -14.6, y: RISE + 2.4, z: lr.rcz, r: 1.0, kind: 'model', name: 'DNA', text: 'CRISPR-Cas9 lets scientists cut DNA at a chosen spot. Jennifer Doudna and Emmanuelle Charpentier won the 2020 Nobel Prize in Chemistry for it.', source: 'nobelprize.org/prizes/chemistry/2020' },
      { room: 'left2', x: tx, y: RISE + 1.1, z: tz + 1.1, r: 0.35, kind: 'instrument', name: 'Microscope', text: 'Cryo-electron microscopy shows proteins in near-atomic detail. Its pioneers won the 2017 Nobel Prize in Chemistry.', source: 'nobelprize.org/prizes/chemistry/2017' },
      { room: 'left2', x: -11.9, y: RISE + 1.2, z: lr.z1 - 1.1, r: 0.55, kind: 'exhibit', name: 'Exhibit: CRISPR', text: 'Aim at the stand and press E to read its plaque.' },
    ];
    group.add(createVR({ cam: kit.cam, prop: headset, spots, roomOf }));
  }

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
    eht: { x: -11.9, y: RISE, z: dr.z1 - 1.4, rotY: faceToward(-11.9, dr.z1 - 1.4, -9, L1), easel: { x: -6.4, z: L1 + 2.6, rotY: faceToward(-6.4, L1 + 2.6, 0, L1 + 1) } },
    webb: { x: cx - 2.4, y: 0, z: cr.z1 - 1.4, rotY: faceToward(cx - 2.4, cr.z1 - 1.4, 8.5, R_DOOR), easel: { x: 6.4, z: R_DOOR - 2.6, rotY: faceToward(6.4, R_DOOR - 2.6, 0, R_DOOR - 1) } },
    crispr: { x: -11.9, y: RISE, z: lr.z1 - 1.1, rotY: faceToward(-11.9, lr.z1 - 1.1, -9, L2), easel: { x: -6.4, z: L2 + 2.6, rotY: faceToward(-6.4, L2 + 2.6, 0, L2 + 1) } },
  };
  const spare = [{ x: -4.5, z: GZ + 8 }, { x: 4.5, z: GZ + 2 }, { x: -4.5, z: GZ - 4 }];
  return {
    slot(id, i) { return SLOTS[id] || { ...spare[i % 3], y: 0, rotY: spare[i % 3].x < 0 ? Math.PI / 2 : -Math.PI / 2 }; },
    ground,
    lights: [[cx, 3.6, cz], [-14, 5.2, dr.rcz], [-13.5, 4.8, lr.rcz]],
  };
}
