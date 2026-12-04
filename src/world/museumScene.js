// OWNER: Person 2 (world) — Person 5 wires it in main.js.
// Builds the museum:
//   Hub     — grand rotunda under a ribbed glass dome, ring balcony with banners, light shafts.
//             Each era door sits on a raised landing with steps, has its own themed doors and
//             dressing, and once open shows the era hall LIVE through the doorway: walk through it.
//             Casino (luxury canopy entrance) and Info-ou-Intox (newsroom entrance) on the sides.
//   Gallery — one reusable hall, re-themed per era: 1 natural-history hall · 2 night-sky observatory ·
//             3 bright lab (SCENARIO) · 4 star station (SCENARIO). Its exit door shows the rotunda live.
// Own modules: portals.js (see-through portals), doors.js (themed doors), facades.js (entrances,
// particles), furnish.js (room props), fx.js (lamps, ropes…), decor.js (CC0 textures/props),
// ambience.js (real music per room), minimap.js (map + veil).
// When Blender GLBs land in public/assets/models/ (museum-hub.glb, era-gallery.glb) they replace
// the procedural shells — interactables keep working because they're added on top.
import * as THREE from 'three';
import { loadModel, extractMarkers } from './assetLoader.js';
import { CONTENT, getEra } from '../core/config.js';
import { bus, EVENTS } from '../core/events.js';
import { preloadDecor, pbr, gold, darkMetal, glow, tint, warmEnvironment, column, archway, roomTrim, ornateFrame, prop } from './decor.js';
import {
  noRaycast, canvasTexture, glowSprite, globeLamp, sconce, torch, pendant, bulbRing, ropeLine, carpet, compassInlay,
  balcony, posterTexture, easel, vitrine, nightSkyTexture, cofferTexture,
} from './fx.js';
import { doubleDoor, createDoorController } from './doors.js';
import { createAmbience } from './ambience.js';
import { createMinimap, createVeil } from './minimap.js';
import { createNarrator } from './narrator.js';
import { narrationScripts } from './narration.js';
import { portalSurface, createPortalRenderer } from './portals.js';
import { casinoFacade, pressFacade, eraDoorDressing, doorParticles } from './facades.js';
import { palm, bookshelf, framedArt, drawOldMap, drawStarChart, globeOnStand, orrery, holoScreen, serverRack, drone, crystal, console3d, crate, artefactCase, drape } from './furnish.js';
import { triggerInteract } from './interactions.js';
import { setGroundHeight } from './playerController.js';
import { createHologram } from '../features/mascot/hologram.js';
import { buildQuantumRoom } from './quantumRoom.js';
import { createGuide, SPOTS_BY_KIND } from './guide.js';
import { buildEra1Wing, exhibitModel } from './era1.js';
import { buildEra2Wing, exhibitModel2 } from './era2.js';
import { buildEra3Wing, exhibitModel3 } from './era3.js';
import { buildEra4Wing, exhibitModel4 } from './era4.js';

export const HUB = { spawn: { x: 0, z: 9, yaw: 0 } };
const GZ = -60; // gallery sits far from the hub; portals make it feel adjacent
export const GALLERY = { spawn: { x: 0, z: GZ + 13.4, yaw: 0 } };
const HUB_SPAWN0 = { ...HUB.spawn }, GALLERY_SPAWN0 = { ...GALLERY.spawn };

const DAIS = 0.45;           // landing height in front of every era door (hub and gallery match)
const Z_H = -11.3;           // hub portal plane
const Z_G = GZ + 14.3;       // gallery entrance portal plane
const KINDS = ['hall', 'observatory', 'lab', 'station'];
const DOOR_THEMES = ['carved', 'observatory', 'lab', 'station'];

const PALETTE = { coral: 0xff7a5c, blue: 0x5ab0ff, lilac: 0xb48cff, gold: 0xe0a458, green: 0x4fe0a8 };
const PARCHMENT = { bg: '#f3ead8', fg: '#2a2118', accent: '#a8823a', year: '#8a5a12', sub: '#6b5a45' };

// ---------- helpers ----------
function labelTexture(lines, { width = 512, height = 256, bg = '#111319', fg = '#f4efe6', accent = '#e0a458' } = {}) {
  return canvasTexture(width, height, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, width, height);
    g.strokeStyle = accent; g.lineWidth = 6; g.strokeRect(10, 10, width - 20, height - 20);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const step = height / (lines.length + 1);
    lines.forEach((l, i) => {
      const [text, size = 34, color = fg] = Array.isArray(l) ? l : [l];
      g.fillStyle = color; g.font = `600 ${size}px Georgia, 'Times New Roman', serif`;
      g.fillText(text, width / 2, step * (i + 1), width - 40);
    });
  });
}
function sign(lines, w, h, opts) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: labelTexture(lines, opts), toneMapped: false }));
}
function box(w, h, d, color, opts = {}) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts }));
}
function boxMat(w, h, d, mat) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); }
function wall(group, colliders, cx, cz, w, d, h, mat) {
  const m = boxMat(w, h, d, mat); m.position.set(cx, h / 2, cz); group.add(m);
  colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
  return m;
}
function room(group, colliders, { x0, x1, z0, z1, h, walls, floor, ceil, gaps = {}, gapW = 2.6 }) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, t = 0.4;
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floor);
  f.rotation.x = -Math.PI / 2; f.position.set(cx, 0, cz); group.add(f);
  if (ceil) { const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceil); c.rotation.x = Math.PI / 2; c.position.set(cx, h, cz); group.add(c); }
  wall(group, colliders, cx, z0, w, t, h, walls);
  wall(group, colliders, cx, z1, w, t, h, walls);
  // side walls, with doorways (gaps.west / gaps.east = list of z centres) and a lintel above each
  for (const [x, list] of [[x0, gaps.west || []], [x1, gaps.east || []]]) {
    let a = z0;
    for (const gz of [...list].sort((p, q) => p - q)) {
      const b = gz - gapW / 2; if (b > a) wall(group, colliders, x, (a + b) / 2, t, b - a, h, walls);
      const l = boxMat(t, h - 3.6, gapW, walls); l.position.set(x, 3.6 + (h - 3.6) / 2, gz); group.add(l);
      a = gz + gapW / 2;
    }
    if (z1 > a) wall(group, colliders, x, (a + z1) / 2, t, z1 - a, h, walls);
  }
}
function placeProp(group, name, x, y, z, { rotY = 0, scale = 1 } = {}) {
  const p = prop(name);
  if (!p) return null;
  p.position.set(x, y, z); p.rotation.y = rotY; p.scale.multiplyScalar(scale);
  noRaycast(p); group.add(p);
  return p;
}
function add(group, obj, x, y, z, rotY = 0) { obj.position.set(x, y, z); obj.rotation.y = rotY; group.add(obj); return obj; }
function collide(colliders, x, z, hx, hz = hx) { colliders.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz }); }
const faceIn = (x) => (x < 0 ? Math.PI / 2 : -Math.PI / 2); // wall prop on the x<0 / x>0 wall, facing the aisle

function bench(group, colliders, x, z, rotY, mats) {
  const b = new THREE.Group();
  const seat = boxMat(1.5, 0.12, 0.55, mats.seat); seat.position.y = 0.46; b.add(seat);
  for (const s of [-1, 1]) { const leg = boxMat(0.16, 0.4, 0.45, mats.legs); leg.position.set(s * 0.6, 0.2, 0); b.add(leg); }
  if (mats.edge) { const e = boxMat(1.52, 0.025, 0.57, mats.edge); e.position.y = 0.4; b.add(e); }
  add(group, noRaycast(b), x, 0, z, rotY);
  const along = Math.abs(Math.sin(rotY)) > 0.5;
  collide(colliders, x, z, along ? 0.32 : 0.8, along ? 0.8 : 0.32);
}
function pedestalWith(group, colliders, mats, x, z, what) {
  const ped = new THREE.Group();
  for (const [w, h, y, mat] of [[0.8, 0.12, 0.06, mats.trim], [0.6, 1.0, 0.62, mats.stone], [0.78, 0.1, 1.17, mats.trim]]) {
    const part = boxMat(w, h, w, mat); part.position.y = y; ped.add(part);
  }
  add(group, noRaycast(ped), x, 0, z);
  placeProp(group, what === 'bust' ? 'marble_bust_01' : 'antique_ceramic_vase_01', x, 1.22, z, { rotY: Math.atan2(-x, -z), scale: what === 'bust' ? 1.6 : 1.5 });
  collide(colliders, x, z, 0.45);
}
/** Steps rising towards -dir (3 risers of DAIS/3) then a landing up to `to`. Along z; dir=+1 means rising towards -z. */
function steps(group, { x0, x1, zFront, to, rising, mat, nosing }) {
  const w = x1 - x0, cx = (x0 + x1) / 2;
  for (let k = 1; k <= 3; k++) {
    const zs = zFront + rising * 0.4 * (k - 1), h = (DAIS / 3) * k, depth = Math.abs(to - zs);
    const zc = (zs + to) / 2;
    add(group, noRaycast(boxMat(w, h, depth, mat)), cx, h / 2, zc);
    if (nosing) add(group, noRaycast(boxMat(w, 0.03, 0.05, nosing)), cx, h, zs + rising * 0.02);
  }
}
let galleryGround = null; // extra floor heights from the current gallery layout (era-1 raised rooms)
/** Ground height for the steps/landings (used by the player controller). */
function groundAt(x, z) {
  const stepH = (d) => (d < 0 ? 0 : Math.min(DAIS, (Math.floor(d / 0.4) + 1) * (DAIS / 3)));
  if (z > -30) return Math.abs(x) < 9.3 && z < -8.6 ? stepH(-8.6 - z) : 0;
  const g = galleryGround?.(x, z);
  if (g != null) return g;
  return Math.abs(x) < 7.8 && z > GZ + 11.7 ? stepH(z - (GZ + 11.7)) : 0;
}

/** Disposes a subtree, skipping shared assets (GLB props, lamp kits, glow sprites). */
function disposeTree(o) {
  if (o.userData.sharedAsset) return;
  o.geometry?.dispose();
  const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
  for (const m of mats) { for (const k of ['map', 'normalMap', 'roughnessMap', 'alphaMap', 'emissiveMap']) m[k]?.dispose(); m.dispose(); }
  o.children.forEach(disposeTree);
}

let shaftTex = null;
function lightShaft(rTop, rBottom, h, color = 0xffe6b8, opacity = 0.16) {
  shaftTex ??= canvasTexture(4, 256, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#555555'); gr.addColorStop(1, '#000000');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, 32, 1, true),
    new THREE.MeshBasicMaterial({ map: shaftTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  m.raycast = () => {};
  return m;
}

// ---------- hub ----------
const HUB_BOX = { x0: -12, x1: 12, z0: -12, z1: 12, h: 9 };
const ROT_R = 8, DRUM_R = 8.6;
const PORTAL_X = (i) => -7.5 + i * 5;

function hubMaterials() {
  return {
    floor: pbr('marbleTiles', { rx: 6, ry: 6, roughness: 0.55 }),
    walls: pbr('plaster', { rx: 6, ry: 2.5, color: tint('#d9cbb0', 0.55) }),
    ceil: pbr('plaster', { rx: 0.25, ry: 0.25, color: 0xe9dcc4, side: THREE.DoubleSide }),
    stone: pbr('marble', { rx: 1, ry: 2, roughness: 0.45 }),
    trim: pbr('marble', { rx: 4, ry: 0.5, color: 0xbfb3a0, roughness: 0.4 }),
  };
}

// Iron-and-glass dome (seen from inside): procedural panes that halve in count toward the
// crown, drifting clouds behind them, and an open oculus at the top. Animated via userData.wave.
const DOME_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const DOME_FRAG = `
uniform float uTime, uR, uOculus;
varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * n2(p); p *= 2.03; a *= 0.5; } return v; }
void main(){
  float e = vUv.y, lat = e * 1.5708, cl = max(cos(lat), 0.08);
  // sky behind the glass: warm horizon -> clear blue, slow clouds
  vec3 sky = mix(vec3(1.0, 0.92, 0.78), vec3(0.50, 0.71, 0.93), smoothstep(0.05, 0.95, e));
  float c = smoothstep(0.48, 0.82, fbm(vec2(vUv.x * 14.0 + uTime * 0.006, e * 5.0 - uTime * 0.002)));
  sky = mix(sky, vec3(1.0, 0.985, 0.96), c * 0.65);
  // panes: 48 around at the base, 24 then 12 higher up; 9 courses
  float band = floor(min(e, 0.999) * 3.0), cols = 48.0 / pow(2.0, band), rows = 9.0;
  vec2 g = vec2(vUv.x * cols, e * rows), cell = floor(g), f = fract(g);
  float t = h(cell + band * 7.0);
  vec3 col = sky * mix(vec3(0.90, 0.96, 1.0), vec3(1.0, 0.96, 0.88), t) * (0.86 + 0.14 * t);
  col += vec3(0.06) * smoothstep(0.55, 1.0, f.y) * (1.0 - f.x);            // sheen on each pane
  float wu = 0.07 * cols / (6.2832 * uR * cl), wv = 0.07 * rows / (uR * 1.2);
  float mu = 1.0 - smoothstep(wu * 0.6, wu, min(f.x, 1.0 - f.x));
  float mv = 1.0 - smoothstep(wv * 0.6, wv, min(f.y, 1.0 - f.y));
  float dg = 1.0 - smoothstep(0.02, 0.045, abs(f.x - f.y));               // diagonal brace
  float iron = max(max(mu, mv), dg * 0.55);
  col = mix(col, vec3(0.20, 0.22, 0.21), iron * 0.92);
  col *= 0.72 + 0.28 * e;                                                  // less light near the drum
  // oculus: open sky, glowing ring
  float o = smoothstep(uOculus - 0.012, uOculus + 0.004, e);
  col = mix(col, vec3(1.0, 0.98, 0.92), o);
  col += vec3(1.0, 0.82, 0.5) * 0.35 * exp(-pow((e - uOculus) * 40.0, 2.0));
  gl_FragColor = vec4(col, 1.0);
}`;

function glassDome(group, y0, r, squash) {
  const OCULUS = 0.86; // fraction of the way up the dome where the oculus opens
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uR: { value: r }, uOculus: { value: OCULUS } },
    vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: THREE.BackSide, toneMapped: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 32, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  dome.position.y = y0; dome.scale.y = squash; dome.raycast = () => {};
  dome.userData.wave = (t) => { mat.uniforms.uTime.value = t; };
  group.add(dome);
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x3e4440, metalness: 0.7, roughness: 0.38 });
  const phiTop = OCULUS * Math.PI / 2;
  const at = (a, phi, k = 0.985) => new THREE.Vector3(Math.cos(a) * r * k * Math.cos(phi), y0 + r * squash * k * Math.sin(phi), Math.sin(a) * r * k * Math.cos(phi));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, pts = [];
    for (let k = 0; k <= 16; k++) pts.push(at(a, (k / 16) * phiTop));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.11, 6), ribMat));
  }
  for (const phi of [0.02, 0.35, 0.75, 1.1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.985 * Math.cos(phi), 0.1, 6, 96), ribMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = y0 + r * squash * 0.985 * Math.sin(phi); group.add(ring);
  }
  // Oculus: a gilded compression ring, open to the sky, and a column of light to the floor
  const oy = y0 + r * squash * Math.sin(phiTop), orr = r * Math.cos(phiTop);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(orr, 0.22, 10, 96), new THREE.MeshStandardMaterial({ color: 0xc8a04a, metalness: 0.85, roughness: 0.3 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = oy - 0.05; group.add(ring);
  const beam = lightShaft(orr * 0.92, orr * 1.45, oy - 0.3, 0xfff0cc, 0.11);
  beam.position.y = (oy - 0.3) / 2; group.add(beam);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(orr * 1.6, 48), new THREE.MeshBasicMaterial({
    map: canvasTexture(128, 128, (g2, W) => { const gr = g2.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
      gr.addColorStop(0, '#fff3d4'); gr.addColorStop(0.6, '#a08a60'); gr.addColorStop(1, '#000'); g2.fillStyle = gr; g2.fillRect(0, 0, W, W); }),
    transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.012; pool.raycast = () => {}; group.add(pool);
}

// Original emblem flags (museum glyphs, not real nations' flags): a ring of them on poles
// leaning out over the rotunda from the balcony rail, each waving on its own phase.
const FLAG_GLYPHS = ['clock', 'star', 'gear', 'atom', 'book', 'compass'];
function flagTexture(field, stripe, glyph) {
  return canvasTexture(192, 128, (g, W, H) => {
    g.fillStyle = field; g.fillRect(0, 0, W, H);
    g.fillStyle = stripe; g.fillRect(0, 0, W, 12); g.fillRect(0, H - 12, W, 12);
    g.strokeStyle = '#e8c766'; g.fillStyle = '#e8c766'; g.lineWidth = 5;
    const cx = W * 0.55, cy = H / 2, R = 30;
    g.beginPath();
    if (glyph === 'clock') { g.arc(cx, cy, R, 0, 7); g.moveTo(cx, cy); g.lineTo(cx, cy - 20); g.moveTo(cx, cy); g.lineTo(cx + 15, cy + 6); }
    else if (glyph === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.45 : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.fill(); }
    else if (glyph === 'gear') { g.arc(cx, cy, R * 0.65, 0, 7); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.moveTo(cx + Math.cos(a) * R * 0.65, cy + Math.sin(a) * R * 0.65); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); } }
    else if (glyph === 'atom') { for (let i = 0; i < 3; i++) g.ellipse(cx, cy, R, R * 0.35, i * Math.PI / 3, 0, 7); }
    else if (glyph === 'book') { g.moveTo(cx, cy - R * 0.6); g.quadraticCurveTo(cx - R * 0.6, cy - R * 0.9, cx - R * 1.1, cy - R * 0.6); g.lineTo(cx - R * 1.1, cy + R * 0.7); g.quadraticCurveTo(cx - R * 0.6, cy + R * 0.4, cx, cy + R * 0.7); g.quadraticCurveTo(cx + R * 0.6, cy + R * 0.4, cx + R * 1.1, cy + R * 0.7); g.lineTo(cx + R * 1.1, cy - R * 0.6); g.quadraticCurveTo(cx + R * 0.6, cy - R * 0.9, cx, cy - R * 0.6); g.lineTo(cx, cy + R * 0.7); }
    else { g.arc(cx, cy, R, 0, 7); g.moveTo(cx, cy - R - 6); g.lineTo(cx, cy + R + 6); g.moveTo(cx - R - 6, cy); g.lineTo(cx + R + 6, cy); }
    g.stroke();
  });
}

function flagRing(group, { count, r, y, colors }) {
  const ring = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xb8924a, metalness: 0.8, roughness: 0.35 });
  const L = 2.3, W = 1.35, H = 0.85, lean = 0.85; // pole length, flag size, lean from vertical (rad)
  const poleGeo = new THREE.CylinderGeometry(0.025, 0.03, L, 6); poleGeo.translate(0, L / 2, 0);
  const finial = new THREE.SphereGeometry(0.06, 10, 8); finial.translate(0, L + 0.04, 0);
  const flags = [];
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.5) / count) * Math.PI * 2;
    const inward = new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a));
    const Y = inward.clone().multiplyScalar(Math.sin(lean)).add(new THREE.Vector3(0, Math.cos(lean), 0)).normalize();
    const X = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const Z = new THREE.Vector3().crossVectors(X, Y);
    const holder = new THREE.Group();
    holder.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    holder.add(new THREE.Mesh(poleGeo, poleMat), new THREE.Mesh(finial, poleMat));
    const geo = new THREE.PlaneGeometry(W, H, 14, 4); geo.translate(W / 2 + 0.03, L - H / 2 - 0.08, 0);
    const c = colors[i % colors.length];
    const tex = flagTexture(c, colors[(i + 3) % colors.length], FLAG_GLYPHS[i % FLAG_GLYPHS.length]);
    const flag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide }));
    flag.raycast = () => {};
    holder.add(flag); ring.add(holder);
    flags.push({ geo, base: Float32Array.from(geo.attributes.position.array), phase: i * 1.7 });
  }
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  ring.userData.wave = (t) => {
    if (reduce) return;
    for (const f of flags) {
      const p = f.geo.attributes.position, b = f.base;
      for (let k = 0; k < p.count; k++) {
        const x = b[k * 3] - 0.03, yy = b[k * 3 + 1], w = x / W;
        p.array[k * 3 + 2] = w * (0.13 * Math.sin(x * 4.2 - t * 3.1 + f.phase) + 0.04 * Math.sin(yy * 6 + t * 4.7 + f.phase));
        p.array[k * 3 + 1] = yy - w * w * 0.12;                         // fly end droops a little
      }
      p.needsUpdate = true; f.geo.computeVertexNormals();
    }
  };
  group.add(ring);
}

function buildHubShell(group, colliders, accents) {
  const mats = hubMaterials();
  room(group, colliders, { ...HUB_BOX, walls: mats.walls, floor: mats.floor });
  roomTrim(group, HUB_BOX, { lowMat: mats.trim, topMat: mats.trim, lowH: 1.1 });

  const shape = new THREE.Shape();
  shape.moveTo(-12, -12); shape.lineTo(12, -12); shape.lineTo(12, 12); shape.lineTo(-12, 12); shape.lineTo(-12, -12);
  const hole = new THREE.Path(); hole.absarc(0, 0, DRUM_R, 0, Math.PI * 2, true); shape.holes.push(hole);
  const ceil = new THREE.Mesh(new THREE.ShapeGeometry(shape, 48), mats.ceil);
  ceil.rotation.x = Math.PI / 2; ceil.position.y = HUB_BOX.h; group.add(ceil);

  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2, x = Math.cos(a) * ROT_R, z = Math.sin(a) * ROT_R;
    add(group, noRaycast(column(HUB_BOX.h, mats.stone, 0.42, mats.trim)), x, 0, z);
    collide(colliders, x, z, 0.55);
  }
  const band = new THREE.Mesh(new THREE.CylinderGeometry(DRUM_R, DRUM_R, 0.7, 72, 1, true), pbr('marble', { rx: 12, ry: 0.4, color: 0xbfb3a0, side: THREE.DoubleSide }));
  band.position.y = HUB_BOX.h - 0.35; group.add(band);

  const drumH = 3.6, drumY = HUB_BOX.h;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(DRUM_R, DRUM_R, drumH, 72, 1, true), pbr('plaster', { rx: 10, ry: 1.2, color: 0xeadfca, side: THREE.BackSide }));
  drum.position.y = drumY + drumH / 2; group.add(drum);
  const slab = new THREE.Mesh(new THREE.RingGeometry(DRUM_R - 1.1, DRUM_R, 72), new THREE.MeshStandardMaterial({ color: 0xcdbf9f, roughness: 0.6, side: THREE.DoubleSide }));
  slab.rotation.x = -Math.PI / 2; slab.position.y = drumY + 0.25; group.add(slab);
  const balR = DRUM_R - 1.0, n = Math.floor((Math.PI * 2 * balR) / 0.24);
  const balMat = pbr('marble', { rx: 1, ry: 1, roughness: 0.4 });
  const balGeo = new THREE.LatheGeometry([[0.07, 0], [0.07, 0.06], [0.04, 0.1], [0.06, 0.28], [0.035, 0.5], [0.05, 0.62], [0.035, 0.72], [0.07, 0.76], [0.07, 0.8]].map(([r, y]) => new THREE.Vector2(r, y)), 8);
  const bal = new THREE.InstancedMesh(balGeo, balMat, n), mtx = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; mtx.makeTranslation(Math.cos(a) * balR, drumY + 0.25, Math.sin(a) * balR); bal.setMatrixAt(i, mtx); }
  group.add(bal);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(balR, 0.06, 6, 96), balMat); rail.rotation.x = Math.PI / 2; rail.position.y = drumY + 1.08; group.add(rail);
  const bannerCols = ['#8c1c2c', '#1f3a6b', '#c9a14a', '#2f5d3a', '#5b2a6e', '#1f6b6b', ...accents];
  const bannerTex = bannerCols.map((c) => canvasTexture(64, 192, (g, W, H) => {
    g.fillStyle = c; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8c766'; g.fillRect(0, 10, W, 6); g.fillRect(0, H - 34, W, 4);
    g.beginPath(); g.arc(W / 2, H * 0.42, 14, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0003'; g.beginPath(); g.moveTo(0, H); g.lineTo(W / 2, H - 22); g.lineTo(W, H); g.fill();
  }));
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 2.1), new THREE.MeshStandardMaterial({ map: bannerTex[i % bannerTex.length], roughness: 0.9, side: THREE.DoubleSide }));
    b.position.set(Math.cos(a) * (DRUM_R - 0.12), drumY + 2.4, Math.sin(a) * (DRUM_R - 0.12));
    b.lookAt(0, b.position.y, 0); group.add(b);
  }
  glassDome(group, drumY + drumH, DRUM_R, 0.62);
  flagRing(group, { count: 20, r: balR - 0.05, y: drumY + 1.08, colors: bannerCols });
  for (const [x, z, tilt] of [[0, 0, 0], [-2.2, 1.5, 0.1], [2.4, -1.2, -0.12]]) {
    const s = lightShaft(1.2, 2.4, 15, 0xffe2b0, 0.13); s.position.set(x, 7.5, z); s.rotation.z = tilt; s.rotation.x = tilt * 0.6; group.add(s);
  }

  // Floor
  add(group, compassInlay(7, { ink: '#6a5638', fill: '#efe4cf' }), 0, 0, 0);
  const inlay = new THREE.Mesh(new THREE.RingGeometry(ROT_R - 1.3, ROT_R - 1.05, 96), gold());
  inlay.rotation.x = -Math.PI / 2; inlay.position.y = 0.006; inlay.raycast = () => {}; group.add(inlay);
  for (const [x, z] of [[-9.5, -5], [9.5, -5], [-9.5, 5.5], [9.5, 5.5]]) add(group, compassInlay(2.2), x, 0, z);
  add(group, carpet(2.2, 7), 0, 0, 8.2);
  add(group, carpet(2.2, 2.6), 0, 0, -7.3);

  // Era landing with steps along the north wall + carpet runners up to every door
  steps(group, { x0: -9.3, x1: 9.3, zFront: -8.6, to: -11.8, rising: -1, mat: mats.trim, nosing: gold() });
  const tread = new THREE.MeshStandardMaterial({ color: 0x7a1424, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  CONTENT.eras.forEach((_, i) => {
    const x = PORTAL_X(i);
    for (let k = 1; k <= 3; k++) {
      const t = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.36), tread); t.rotation.x = -Math.PI / 2;
      add(group, t, x, (DAIS / 3) * k + 0.004, -8.8 - 0.4 * (k - 1)); t.raycast = () => {};
    }
    add(group, carpet(2.0, 1.75), x, DAIS, -10.3);
    add(group, noRaycast(archway(2.6, 4, 0.5, mats.stone, mats.trim)), x, DAIS - 0.05, -11.55);
  });

  // Overhead balconies on the east, west and south walls + hanging drapes
  const balc = { y: 6.0, depth: 1.4, slabMat: mats.trim, railMat: balMat };
  group.add(balcony({ ...balc, x0: 10.4, z0: -11.8, x1: 10.4, z1: 11.8, outward: [1, 0] }));
  group.add(balcony({ ...balc, x0: -10.4, z0: -11.8, x1: -10.4, z1: 11.8, outward: [-1, 0] }));
  group.add(balcony({ ...balc, x0: -10.4, z0: 10.4, x1: 10.4, z1: 10.4, outward: [0, 1] }));
  const drapeCols = ['#8c1c2c', '#1f3a6b', ...accents];
  let di = 0;
  for (const z of [-9.8, -6, 6, 9.8]) {
    add(group, drape(1.0, 2.0, drapeCols[di++ % drapeCols.length]), 10.36, 5.75, z, -Math.PI / 2);
    add(group, drape(1.0, 2.0, drapeCols[di++ % drapeCols.length]), -10.36, 5.75, z, Math.PI / 2);
  }
  for (const x of [-8.5, -5, 5, 8.5]) add(group, drape(1.0, 2.0, drapeCols[di++ % drapeCols.length]), x, 5.75, 10.36, Math.PI);

  // Light fixtures
  for (const z of [5.6, 10.6]) for (const x of [-1.7, 1.7]) { add(group, globeLamp({ h: 2.8, globes: 3 }), x, 0, z); collide(colliders, x, z, 0.3); }
  for (const [x, z] of [[-9, -7.5], [9, -7.5], [-9, 0], [9, 0], [-9, 7.5], [9, 7.5]]) add(group, pendant(3.4), x, HUB_BOX.h, z);
  for (const z of [-8, -4, 4, 8]) {
    add(group, sconce(), 11.75, 3.2, z, -Math.PI / 2); add(group, sconce(), -11.75, 3.2, z, Math.PI / 2);
    add(group, sconce(), 11.75, 7.6, z, -Math.PI / 2); add(group, sconce(), -11.75, 7.6, z, Math.PI / 2);
  }
  for (const x of [-8, -4, 4, 8]) { add(group, sconce(), x, 3.2, 11.75, Math.PI); add(group, sconce(), x, 7.6, 11.75, Math.PI); }

  // Sculptures, benches, palms, display cases, rope ring around the welcome plinth
  const benchMats = { seat: mats.stone, legs: mats.trim };
  bench(group, colliders, -9.3, 4.2, Math.PI / 2, benchMats);
  bench(group, colliders, 9.3, 4.2, -Math.PI / 2, benchMats);
  bench(group, colliders, -9.3, -3.6, Math.PI / 2, benchMats);
  bench(group, colliders, 9.3, -3.6, -Math.PI / 2, benchMats);
  pedestalWith(group, colliders, mats, -10, -9.6, 'bust');
  pedestalWith(group, colliders, mats, 10, -9.6, 'bust');
  pedestalWith(group, colliders, mats, -10, 9.6, 'vase');
  pedestalWith(group, colliders, mats, 10, 9.6, 'vase');
  for (const [x, z] of [[-10.6, -6.6], [10.6, -6.6], [-10.6, 6.6], [10.6, 6.6]]) { add(group, palm(), x, 0, z); collide(colliders, x, z, 0.45); }
  [['hourglass', -5.4], ['lantern', 5.4]].forEach(([kind, x]) => { add(group, artefactCase(kind, mats.trim), x, 0, 10.5); collide(colliders, x, 10.5, 0.62, 0.48); });
  for (const x of [-7.4, 7.4]) { add(group, globeOnStand(), x, 0, 10.4); collide(colliders, x, 10.4, 0.3); }
  const ring = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; ring.push([Math.cos(a) * 1.9, Math.sin(a) * 1.9]); }
  group.add(ropeLine(ring, { closed: true }));
  collide(colliders, 0, 0, 1.75);
}

function buildHubFixtures(group, interactables, doors, sideDoors) {
  const title = sign([['MUSEUM 2046', 64, '#e0a458'], ['The achievements of humanity', 30], ['Walk through an open door', 24, '#c9bfae']], 6, 2.4, { bg: '#1c1712' });
  title.position.set(0, 7.5, -11.7); group.add(title);
  const tf = ornateFrame(6, 2.4); tf.position.set(0, 7.5, -11.75); group.add(noRaycast(tf));

  const stone = pbr('marble', { rx: 1, ry: 1, roughness: 0.4 });
  const plinth = boxMat(1.4, 1.1, 1.4, stone); plinth.position.set(0, 0.55, 0); group.add(plinth);
  const cap = boxMat(1.6, 0.12, 1.6, gold()); cap.position.set(0, 1.16, 0); group.add(cap);
  // Chrono, the hologram guide, stands on the welcome plinth (src/features/mascot/hologram.js)
  const chrono = createHologram({ scale: 1.05 });
  chrono.group.position.set(0, 1.22, 0);
  chrono.group.userData.interact = { type: 'mascot', label: 'Talk to Chrono' };
  group.add(chrono.group); interactables.push(chrono.group);

  // Casino (east, luxury canopy) and Info ou Intox (west, newsroom): walk in to open them
  const sides = [
    { x: 11.75, rot: -Math.PI / 2, lines: [['CASINO DU TEMPS', 44, '#ff7a5c'], ['Virtual tokens only', 24]], accent: '#e8c766', glow: 0xffb060, theme: 'casino', facade: casinoFacade, interact: { type: 'casino', label: 'Enter the casino' } },
    { x: -11.75, rot: Math.PI / 2, lines: [['INFO OU INTOX ?', 44, '#4fe0a8'], ['Test a claim', 26]], accent: '#4fe0a8', glow: 0x4fe0a8, theme: 'press', facade: pressFacade, interact: { type: 'factcheck', label: 'Check a claim' } },
  ];
  for (const s of sides) {
    const dir = Math.sign(s.x);
    const sg = sign(s.lines, 2.6, 1.3, { accent: s.accent, bg: '#1c1712' });
    sg.position.set(s.x, 1.8, 0); sg.rotation.y = s.rot; sg.userData.interact = s.interact;
    group.add(sg); interactables.push(sg);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 3.4), glow(new THREE.Color(s.glow).multiplyScalar(0.3)));
    back.position.set(s.x + dir * 0.03, 1.7, 0); back.rotation.y = s.rot; back.raycast = () => {}; group.add(back);
    add(group, s.facade(), s.x, 0, 0, s.rot);
    const { group: dg, door } = doubleDoor(3.0, 3.5, { interact: s.interact, theme: s.theme });
    dg.position.set(s.x - dir * 0.2, 0, 0); dg.rotation.y = s.rot; group.add(dg);
    doors.add(door, dg, { allow: true });
    const fx = doorParticles(s.glow, 2.6, 3.3, 40); fx.position.set(s.x - dir * 0.6, 0, 0); fx.rotation.y = s.rot; group.add(fx);
    sideDoors.push({ door, interact: s.interact, dir });
  }
  return chrono;
}

function buildPortals(group, unlockedEras, doors, hubPortals) {
  CONTENT.eras.forEach((era, i) => {
    const x = PORTAL_X(i), open = unlockedEras.includes(era.id), kind = KINDS[i] || 'hall';
    const accent = new THREE.Color(era.theme.accent).getHex();
    const interact = { type: 'portal', eraId: era.id, locked: !open, label: open ? `Enter ${era.label}` : `${era.label} — locked` };
    const frame = open ? boxMat(2.6, 4.2, 0.3, gold()) : box(2.6, 4.2, 0.3, 0x3a3833, { roughness: 0.6 });
    frame.position.set(x, DAIS + 2, -11.62); group.add(frame);
    const face = sign(
      [[`ERA ${era.index}`, 40, open ? '#e0a458' : '#777'], [era.label, 44], [open ? era.title : 'LOCKED', 26, open ? '#cfd6e4' : '#777']],
      2.1, 3.3, { bg: open ? '#162033' : '#1a1a1a', accent: open ? era.theme.accent : '#444', width: 320, height: 512 });
    face.position.set(x, DAIS + 1.75, -11.46); face.userData.interact = interact; group.add(face);
    const plate = sign([[`${era.label} · ${era.title}`, 30, open ? era.theme.accent : '#8a8070']], 2.2, 0.36, { bg: '#1c1712', accent: open ? era.theme.accent : '#555', height: 84 });
    plate.position.set(x, DAIS + 3.88, -11.4); plate.raycast = () => {}; group.add(plate);
    add(group, eraDoorDressing(kind, era.theme.accent, open), x, DAIS, -11.3);
    const { group: dg, door } = doubleDoor(2.5, 3.6, { interact, theme: DOOR_THEMES[i], color: open ? 0xffffff : 0x8a847a });
    dg.position.set(x, DAIS, -11.22); group.add(dg);
    doors.add(door, dg, { allow: open });
    let surface = null;
    if (open) {
      surface = portalSurface(2.5, 3.6, accent);
      surface.position.set(x, DAIS + 1.8, Z_H); surface.userData.interact = interact; group.add(surface);
      const fx = doorParticles(accent, 2.3, 3.5); fx.position.set(x, DAIS, -11.0); group.add(fx);
      add(group, glowSprite(accent, 2.4, 0.3), x, DAIS + 4.9, -11.45);
    } else {
      const lock = sign([['LOCKED', 30, '#c9a14a'], ['pass the previous quiz', 18, '#c9bfae']], 1.1, 0.45, { bg: '#1c1712', accent: '#c9a14a', height: 128 });
      lock.position.set(x, DAIS + 1.9, -11.08); lock.userData.interact = interact; group.add(lock);
    }
    hubPortals.set(era.id, { eraId: era.id, x, door, surface, open });
  });
}

// ---------- gallery ----------
const GAL_BOX = { x0: -8, x1: 8, z0: GZ - 15, z1: GZ + 15, h: 6 };
const COL_Z = [GZ + 11, GZ + 5, GZ - 1, GZ - 7, GZ - 13];
const BAYS = [GZ + 8, GZ + 2, GZ - 4, GZ - 10];

function galleryStyle(era) {
  const t = era.theme;
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.55 });
  switch (era.index) {
    case 1: return {
      kind: 'hall', future: false, fog: [0x100a06, 6, 34], bg: 0x050302, light: 0xffc890, hemi: 0.28,
      floor: pbr('parquet', { rx: 4, ry: 7.5, roughness: 0.7 }),
      walls: pbr('plaster', { rx: 5, ry: 2, color: tint('#c9a77a', 0.7) }),
      ceil: new THREE.MeshStandardMaterial({ map: cofferTexture(8, 15), roughness: 0.8 }),
      stone: pbr('marble', { rx: 1, ry: 2, roughness: 0.4 }), trim: darkWood, low: darkWood, lowH: 1.5,
      plaque: PARCHMENT, carpet: '#7a1424', nosing: gold(),
    };
    case 2: return {
      kind: 'observatory', future: false, fog: [0x0a0d16, 7, 36], bg: 0x04050a, light: 0xffd2a0, hemi: 0.42,
      floor: pbr('marbleTiles', { rx: 4, ry: 7.5, color: tint(t.floor, 0.2), roughness: 0.5 }),
      walls: pbr('plaster', { rx: 5, ry: 2, color: tint(t.wall, 0.6) }),
      ceil: null,
      stone: pbr('marble', { rx: 1, ry: 2, roughness: 0.4 }), trim: pbr('marble', { rx: 4, ry: 0.5, color: 0x9aa6b8, roughness: 0.4 }),
      low: pbr('marble', { rx: 4, ry: 0.5, color: 0x55607a, roughness: 0.4 }), lowH: 1.0,
      plaque: PARCHMENT, carpet: '#1b2c55', nosing: gold(),
    };
    case 3: return {
      // the near-future labs: deep slate walls, polished dark floor, mint light (see era3.js)
      kind: 'labs', future: true, fog: [0x0b1214, 14, 60], bg: 0x05090a, light: 0xeafff8, hemi: 0.7,
      floor: pbr('terrazzo', { rx: 4, ry: 7.5, color: tint('#3a4a48', 0.85), roughness: 0.22, metalness: 0.1 }),
      walls: pbr('plaster', { rx: 5, ry: 2, color: tint('#22303a', 0.92) }),
      ceil: new THREE.MeshStandardMaterial({ color: 0x0f1517, roughness: 0.8 }),
      stone: new THREE.MeshStandardMaterial({ color: 0xe9eeec, metalness: 0.1, roughness: 0.3 }),
      trim: glow(t.accent), low: glow(t.accent), lowH: 0.06, nosing: glow(t.accent),
      plaque: { bg: '#0d1514', fg: '#e6f1ee', accent: t.accent, year: '#4fe0a8', sub: '#9db3ad' },
    };
    default: return {
      // the Crossing: a calm violet observatory over space, four story rooms and the twin gates (see era4.js)
      kind: 'station', future: true, fog: [0x0c0818, 16, 64], bg: 0x05030c, light: 0xe6d8ff, hemi: 0.65,
      floor: pbr('terrazzo', { rx: 4, ry: 7.5, color: 0x4a3f66, roughness: 0.3 }),
      walls: new THREE.MeshStandardMaterial({ color: 0x1c1830, metalness: 0.6, roughness: 0.35 }),
      ceil: new THREE.MeshStandardMaterial({ color: 0x0d0b18, roughness: 0.6 }),
      stone: darkMetal(), trim: glow(t.accent), low: glow(t.accent), lowH: 0.06, nosing: glow(t.accent),
      plaque: { bg: '#0f0c1c', fg: '#f1ebff', accent: t.accent, year: t.accent, sub: '#a99cc8' },
    };
  }
}

function exhibitStand(exhibit, color, style, { anomaly = false } = {}) {
  const g = new THREE.Group();
  if (style.future) {
    const base = boxMat(1.1, 1, 1.1, style.stone); base.position.y = 0.5; g.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 48), glow(color)); ring.rotation.x = Math.PI / 2; ring.position.y = 1.02; g.add(ring);
    const holo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.012, 6, 64), glow(color)); holo.position.y = 1.55; holo.rotation.x = 1.2; holo.userData.spin = 1.4; g.add(holo);
    if (style.kind === 'lab') g.add(vitrine(1.05, 1.05, 1.0, 1.15, null, color));
  } else {
    const foot = boxMat(1.2, 0.14, 1.2, style.trim); foot.position.y = 0.07; g.add(foot);
    const shaft = boxMat(0.9, 0.76, 0.9, style.stone); shaft.position.y = 0.52; g.add(shaft);
    const top = boxMat(1.2, 0.1, 1.2, style.trim); top.position.y = 0.95; g.add(top);
  }
  const model = anomaly ? null : exhibitModel(exhibit.id) || exhibitModel2(exhibit.id) || exhibitModel3(exhibit.id) || exhibitModel4(exhibit.id);
  // the model is what players aim at: make it clickable even if its parts were built noRaycast
  if (model) { model.position.y = 1.45; model.traverse((o) => { if (Object.hasOwn(o, 'raycast')) delete o.raycast; }); g.add(model); }
  else {
    const geo = anomaly ? new THREE.TorusKnotGeometry(0.28, 0.09, 64, 8) : new THREE.IcosahedronGeometry(0.38, 0);
    const obj = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: anomaly ? 0.9 : 0.35, metalness: 0.3, roughness: 0.35, flatShading: true }));
    obj.position.y = 1.55; obj.userData.spin = anomaly ? 2.5 : 0.7; g.add(obj);
  }
  const halo = glowSprite(color, 1.6, 0.35); halo.position.y = 1.55; g.add(halo);
  const p = anomaly ? { bg: '#111319', fg: '#f4efe6', accent: '#00ffcc', year: '#00ffcc', sub: '#9aa3b5' } : style.plaque;
  const plaque = sign([[exhibit.year, 26, p.year], [exhibit.title, 30], [exhibit.short || '', 22, p.sub]], 1.6, 0.8, { bg: p.bg, fg: p.fg, accent: p.accent });
  plaque.position.set(0, 2.55, 0); g.add(plaque);
  const frame = ornateFrame(1.6, 0.8); frame.position.set(0, 2.55, frame.position.z); g.add(noRaycast(frame));
  return g;
}

function cometSculpture() {
  const g = new THREE.Group();
  const rock = new THREE.MeshStandardMaterial({ color: 0x5a5148, roughness: 0.95, flatShading: true });
  for (const [x, y, s] of [[0, 0, 0.9], [0.95, 0.35, 0.62]]) {
    const geo = new THREE.IcosahedronGeometry(s, 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 0.18; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, rock); m.position.set(x, y, 0); g.add(m);
  }
  const tail = lightShaft(0.05, 0.9, 5, 0xbfe0ff, 0.22); tail.rotation.z = Math.PI / 2; tail.position.set(-3, 0.1, 0); g.add(tail);
  const cableMat = new THREE.MeshBasicMaterial({ color: 0x222222 });
  for (const x of [-0.3, 1.0]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 3, 4), cableMat); c.position.set(x, 1.9, 0); g.add(c); }
  return noRaycast(g);
}

function telescope() {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xb8893a, metalness: 1, roughness: 0.3 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2f1b, roughness: 0.6 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.6, 8), wood);
    leg.position.set(Math.cos(a) * 0.35, 0.75, Math.sin(a) * 0.35); leg.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); g.add(leg);
  }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 2.0, 20), brass);
  tube.position.set(0, 1.9, 0.3); tube.rotation.x = -0.7; g.add(tube);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 20), brass); lens.position.set(0, 2.62, -0.33); lens.rotation.x = -0.7; g.add(lens);
  return noRaycast(g);
}

function buildGalleryShell(group, colliders, era, style, doors, cam, teleport) {
  if (style.kind === 'hall') return buildEra1Wing(group, colliders, { GZ, DAIS, style, steps, doors });
  if (style.kind === 'observatory') return buildEra2Wing(group, colliders, { GZ, DAIS, style, steps, doors, cam });
  if (style.kind === 'labs') return buildEra3Wing(group, colliders, { GZ, style, steps, doors, cam });
  if (style.kind === 'station') return buildEra4Wing(group, colliders, { GZ, style, steps, doors, cam, teleport });
  // Legacy generic gallery. Era 2 now uses buildEra2Wing (era2.js), so the Quantum Room doorway below
  // is dormant until quantumRoom.js is wired into that wing.
  const Q_DOOR = GZ - 10; // era 2: doorway to the Quantum Room (east wall, free bay)
  const gaps = style.kind === 'observatory' ? { east: [Q_DOOR] } : {};
  let extra = null;
  room(group, colliders, { ...GAL_BOX, walls: style.walls, floor: style.floor, ceil: style.ceil, gaps });
  roomTrim(group, GAL_BOX, style.future
    ? { lowMat: style.low, topMat: style.kind === 'station' ? style.trim : style.stone, lowH: style.lowH, depth: 0.04, gaps }
    : { lowMat: style.low, topMat: style.trim, lowH: style.lowH, gaps });
  const accent = new THREE.Color(era.theme.accent).getHex();
  steps(group, { x0: -7.8, x1: 7.8, zFront: GZ + 11.7, to: GZ + 14.8, rising: 1, mat: style.future ? style.stone : style.trim, nosing: style.nosing });

  for (const z of COL_Z) for (const x of [-7.35, 7.35]) {
    if (style.future) {
      add(group, boxMat(0.5, GAL_BOX.h, 0.5, style.stone), x, GAL_BOX.h / 2, z);
      add(group, boxMat(0.04, GAL_BOX.h - 0.8, 0.08, glow(accent)), x - Math.sign(x) * 0.25, GAL_BOX.h / 2, z);
    } else add(group, noRaycast(column(GAL_BOX.h, style.stone, 0.3, style.kind === 'hall' ? style.stone : style.trim)), x, 0, z);
    collide(colliders, x, z, 0.42);
  }
  if (style.carpet) add(group, carpet(2.4, 25, { color: style.carpet }), 0, 0, GZ - 1);

  if (style.kind === 'hall') {
    for (const z of BAYS) for (const x of [-7.75, 7.75]) add(group, torch(), x, 3.3, z, faceIn(x));
    for (const z of BAYS) for (const x of [-7.55, 7.55]) { add(group, bookshelf(2.4, 2.4), x, 0, z, faceIn(x)); collide(colliders, x, z, 0.25, 1.2); }
    for (const x of [-4.6, 4.6]) add(group, framedArt(2.6, 1.6, drawOldMap), x, 3.0, GZ + 14.74, Math.PI);
    placeProp(group, 'chandelier_01', 0, GAL_BOX.h - 0.02, GZ + 8, { scale: 1.5 });
    placeProp(group, 'chandelier_01', 0, GAL_BOX.h - 0.02, GZ - 6, { scale: 1.5 });
    add(group, cometSculpture(), -0.4, 3.9, GZ + 2);
    for (const z of [GZ + 10.5, GZ - 9.5]) for (const x of [-1.8, 1.8]) { add(group, globeLamp({ h: 2.6, globes: 3 }), x, 0, z); collide(colliders, x, z, 0.3); }
    for (const x of [-6.2, 6.2]) { add(group, globeOnStand(), x, 0, GZ - 11.6); collide(colliders, x, GZ - 11.6, 0.3); }
    for (const x of [-6.6, 6.6]) { add(group, palm(), x, 0, GZ + 10.3); collide(colliders, x, GZ + 10.3, 0.45); }
  } else if (style.kind === 'observatory') {
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 30, 48, 1, true, 0, Math.PI),
      new THREE.MeshBasicMaterial({ map: nightSkyTexture({ moon: true }), side: THREE.BackSide, toneMapped: false }));
    vault.rotation.x = Math.PI / 2; vault.rotation.y = Math.PI / 2; vault.position.set(0, GAL_BOX.h, GZ); vault.raycast = () => {}; group.add(vault);
    for (const s of [-1, 1]) {
      const endCap = new THREE.Mesh(new THREE.CircleGeometry(8, 48, 0, Math.PI), new THREE.MeshBasicMaterial({ map: nightSkyTexture({ moon: false, w: 1024, h: 512 }), toneMapped: false, side: THREE.DoubleSide }));
      endCap.position.set(0, GAL_BOX.h, GZ + s * 15); endCap.raycast = () => {}; group.add(endCap);
    }
    const balc = { y: 4.3, depth: 0.7, slabMat: style.trim, railMat: style.stone };
    group.add(balcony({ ...balc, x0: -7.1, z0: GZ - 14.6, x1: -7.1, z1: GZ + 14.6, outward: [-1, 0] }));
    group.add(balcony({ ...balc, x0: 7.1, z0: GZ - 14.6, x1: 7.1, z1: GZ + 14.6, outward: [1, 0] }));
    add(group, telescope(), 0, 0, GZ + 2); collide(colliders, 0, GZ + 2, 0.5);
    add(group, orrery(), 0, 0, GZ - 8.2); collide(colliders, 0, GZ - 8.2, 0.65);
    for (const z of [GZ + 9, GZ + 4, GZ - 3]) add(group, pendant(6.5, { color: 0xeaf0ff, size: 0.2 }), 0, 11, z);
    for (const z of BAYS) for (const x of [-7.75, 7.75]) {
      if (x > 0 && z === Q_DOOR) continue; // doorway bay
      add(group, sconce({ color: 0xdfe8ff }), x, 3.3, z, faceIn(x));
      add(group, framedArt(2.0, 1.3, drawStarChart, 0xb8893a), x - Math.sign(x) * 0.03, 1.9, z, faceIn(x));
    }
    // THE QUANTUM ROOM behind an observatory door
    const { group: qd, door: qdoor } = doubleDoor(2.5, 3.4, { theme: 'observatory' });
    qd.position.set(7.9, 0, Q_DOOR); qd.rotation.y = -Math.PI / 2; group.add(qd);
    doors.add(qdoor, qd, { allow: true });
    const qsign = sign([['THE QUANTUM ROOM →', 34, '#c8bfff']], 2.6, 0.42, { bg: '#0c0a1e', accent: '#9a8cff', height: 84 });
    qsign.position.set(7.77, 4.0, Q_DOOR); qsign.rotation.y = -Math.PI / 2; qsign.raycast = () => {}; group.add(qsign);
    const q = buildQuantumRoom(group, colliders, { doorZ: Q_DOOR });
    extra = { lights: [q.light] };
    for (const x of [-6.2, 6.2]) { add(group, globeOnStand(), x, 0, GZ - 11.6); collide(colliders, x, GZ - 11.6, 0.3); }
  } else if (style.kind === 'lab') {
    for (const z of [GZ + 9, GZ + 3, GZ - 3, GZ - 9]) {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.2), glow(0xffffff)); panel.rotation.x = Math.PI / 2; panel.position.set(0, GAL_BOX.h - 0.02, z); panel.raycast = () => {}; group.add(panel);
    }
    const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 2), new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.7, toneMapped: false }));
    globe.position.set(0, 2.4, GZ + 2); globe.userData.spin = 0.25; globe.raycast = () => {}; group.add(globe);
    add(group, glowSprite(accent, 4.5, 0.35), 0, 2.4, GZ + 2);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.12, 48), style.stone); pad.position.set(0, 0.06, GZ + 2); group.add(pad);
    const padRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.03, 6, 64), glow(accent)); padRing.rotation.x = Math.PI / 2; padRing.position.set(0, 0.13, GZ + 2); group.add(padRing);
    collide(colliders, 0, GZ + 2, 1.3);
    for (const z of BAYS) for (const x of [-7.74, 7.74]) add(group, holoScreen(2.4, 1.3, era.theme.accent), x, 2.4, z, faceIn(x));
    for (const x of [-6.6, 6.6]) { add(group, serverRack(accent), x, 0, GZ - 12.6); collide(colliders, x, GZ - 12.6, 0.45); }
    add(group, drone(accent), -3, 3.7, GZ + 5); add(group, drone(accent), 3, 4.1, GZ - 2); add(group, drone(accent), 0, 4.4, GZ - 7);
    for (const x of [-6.6, 6.6]) { add(group, palm(), x, 0, GZ + 10.3); collide(colliders, x, GZ + 10.3, 0.45); }
  } else {
    const sky = nightSkyTexture({ moon: false, planet: true, tint: '#1a0f33' });
    for (const s of [-1, 1]) for (let i = 0; i < COL_Z.length - 1; i++) {
      const zc = (COL_Z[i] + COL_Z[i + 1]) / 2;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 3.2), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }));
      win.position.set(s * 7.78, 3.1, zc); win.rotation.y = -s * Math.PI / 2; win.raycast = () => {}; group.add(win);
      const fr = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(5.0, 3.2)), new THREE.LineBasicMaterial({ color: accent }));
      fr.position.copy(win.position); fr.position.x -= s * 0.01; fr.rotation.copy(win.rotation); fr.raycast = () => {}; group.add(fr);
    }
    for (const z of BAYS) add(group, bulbRing(1.3, { color: accent, n: 12 }), 0, GAL_BOX.h - 0.3, z);
    const planet = new THREE.Mesh(new THREE.SphereGeometry(1.0, 48, 24), new THREE.MeshStandardMaterial({ color: 0x7a5ac8, emissive: 0x2a1460, roughness: 0.6 }));
    planet.position.set(0, 2.6, GZ + 2); planet.userData.spin = 0.2; group.add(planet);
    const pr = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.04, 6, 96), glow(accent)); pr.position.set(0, 2.6, GZ + 2); pr.rotation.x = 1.25; pr.userData.spin = 0.3; group.add(pr);
    add(group, glowSprite(accent, 5, 0.3), 0, 2.6, GZ + 2);
    collide(colliders, 0, GZ + 2, 0.9);
    for (const [x, y, z] of [[-3.2, 3.8, GZ + 5], [3.2, 4.2, GZ + 5], [-3.2, 4.0, GZ - 7], [3.2, 3.7, GZ - 7], [0, 4.6, GZ - 2]]) add(group, crystal(accent), x, y, z);
    for (const x of [-6.3, 6.3]) { add(group, console3d(accent), x, 0, GZ - 12.3); collide(colliders, x, GZ - 12.3, 0.75, 0.4); }
    add(group, crate(), -6.6, 0, GZ + 10.2); add(group, crate(), 6.6, 0, GZ + 10.2); add(group, crate(0x2a3450), 6.6, 0.9, GZ + 10.2);
    collide(colliders, -6.6, GZ + 10.2, 0.5); collide(colliders, 6.6, GZ + 10.2, 0.5);
  }

  const benchMats = style.future ? { seat: style.stone, legs: style.stone, edge: glow(accent) } : { seat: style.stone, legs: style.trim };
  bench(group, colliders, 0, GZ + 7.5, Math.PI / 2, benchMats);
  bench(group, colliders, 0, GZ - 4, Math.PI / 2, benchMats);
  return extra;
}

let galleryModelPromise = null; // the HEAD check for era-gallery.glb runs once
async function galleryModel() {
  galleryModelPromise ??= loadModel('era-gallery.glb');
  const m = await galleryModelPromise;
  return m ? m.clone(true) : null;
}

async function buildGallery(group, colliders, interactables, doors, eraId, { anomaly, cam, teleport } = {}) {
  const era = getEra(eraId);
  const t = era.theme;
  const style = galleryStyle(era);
  const accent = new THREE.Color(t.accent).getHex();
  const model = await galleryModel();
  let slots = null, layout = null;
  if (model) {
    const m = extractMarkers(model);
    model.position.set(0, 0, 0); group.add(model); colliders.push(...m.colliders);
    slots = Object.keys(m.markers).filter((k) => k.startsWith('slot_exhibit_')).sort().map((k) => m.markers[k]);
  } else {
    layout = buildGalleryShell(group, colliders, era, style, doors, cam, teleport) || null;
  }
  galleryGround = layout?.ground || null;

  const banner = sign([[`ERA ${era.index} · ${era.label}`, 40, t.accent], [era.title, 48], [era.verified ? 'Verified history' : 'SCENARIO — imagined future, not fact', 26, era.verified ? '#c9bfae' : '#ffb35c']], 6, 2.4, { accent: t.accent, bg: '#1c1712' });
  banner.position.set(0, 3.9, GZ - 14.7); group.add(banner);
  const bf = ornateFrame(6, 2.4); bf.position.set(0, 3.9, GZ - 14.72 + bf.position.z); group.add(noRaycast(bf));

  era.exhibits.forEach((ex, i) => {
    const swapped = anomaly && anomaly.replacesExhibit === ex.id;
    const shown = swapped ? { ...ex, year: '????', title: anomaly.title, short: 'something is wrong…' } : ex;
    const color = swapped ? 0x00ffcc : PALETTE[ex.color] || PALETTE.gold;
    const stand = exhibitStand(shown, color, style, { anomaly: swapped });
    const slot = layout?.slot?.(ex.id, i) || null;
    const pos = slots?.[i] || (slot ? new THREE.Vector3(slot.x, slot.y || 0, slot.z) : new THREE.Vector3(i % 2 ? 4.5 : -4.5, 0, GZ + 8 - i * 6));
    stand.position.set(pos.x, pos.y || 0, pos.z);
    stand.rotation.y = slot ? slot.rotY : pos.x < 0 ? Math.PI / 2 : -Math.PI / 2;
    const interact = swapped
      ? { type: 'anomaly', anomalyId: anomaly.id, eraId, label: 'Inspect (something is off)' }
      : { type: 'exhibit', exhibitId: ex.id, eraId, label: `Read: ${ex.title}` };
    stand.userData.interact = interact;
    group.add(stand); interactables.push(stand);
    if (slot) collide(colliders, pos.x, pos.z, 0.75);
    else if (!style.future) {
      const side = pos.x < 0 ? 1 : -1, pts = [];
      for (let k = 0; k <= 3; k++) { const a = -Math.PI / 2 + (k / 3) * Math.PI; pts.push([pos.x + side * Math.cos(a) * 1.3, pos.z + Math.sin(a) * 1.3]); }
      group.add(ropeLine(pts));
      collide(colliders, pos.x + side * 0.3, pos.z, 1.0, 1.3);
    } else collide(colliders, pos.x, pos.z, 0.65);
    if (!slots) {
      const tex = posterTexture(shown, { accent: swapped ? '#00ffcc' : t.accent, scenario: !era.verified, dark: style.kind === 'station' || style.kind === 'labs' });
      const e = easel(tex);
      const ep = slot?.easel || { x: -pos.x * 1.05, z: pos.z, rotY: pos.x < 0 ? -Math.PI / 2 : Math.PI / 2 };
      e.position.set(ep.x, 0, ep.z); e.rotation.y = ep.rotY;
      e.userData.interact = interact; group.add(e);
      collide(colliders, ep.x, ep.z, 0.6);
    }
    const spot = new THREE.SpotLight(style.light, 28, 9, 0.55, 0.6, 1.6);
    if (slot) { spot.position.set(pos.x, (pos.y || 0) + 4.2, pos.z + 0.8); spot.target.position.set(pos.x, (pos.y || 0) + 1.3, pos.z); }
    else { spot.position.set(pos.x * 0.35, 5.6, pos.z); spot.target.position.set(pos.x, 1.2, pos.z); }
    group.add(spot, spot.target);
  });

  const quiz = sign([['ERA EXIT', 40, t.accent], ['Knowledge check', 30], ['Pass to unlock the next era', 22, '#c9bfae']], 2.4, 1.2, { accent: t.accent, bg: '#1c1712' });
  quiz.position.set(0, 1.6, GZ - 12); quiz.userData.interact = { type: 'quiz', eraId, label: 'Take the knowledge check' };
  const qBase = boxMat(2.6, 1, 0.6, style.stone); qBase.position.set(0, 0.5, GZ - 12.35);
  group.add(quiz, qBase); interactables.push(quiz);
  add(group, glowSprite(accent, 3, 0.35), 0, 1.6, GZ - 12.15);
  collide(colliders, 0, GZ - 12.3, 1.3, 0.4);

  // Exit: themed door on the landing; once open it shows the rotunda live
  const backInteract = { type: 'return', label: 'Return to the hub' };
  const back = sign([['← THE ROTUNDA', 34, '#e0a458']], 2.4, 0.7, { bg: '#1c1712' });
  back.position.set(0, DAIS + 3.55, GZ + 14.7); back.rotation.y = Math.PI; back.userData.interact = backInteract;
  group.add(back); interactables.push(back);
  const { group: dg, door } = doubleDoor(2.4, 3.05, { interact: backInteract, theme: DOOR_THEMES[era.index - 1] || 'classic' });
  dg.position.set(0, DAIS, GZ + 14.6); dg.rotation.y = Math.PI; group.add(dg);
  doors.add(door, dg, { allow: true });
  const surface = portalSurface(2.4, 3.05, 0xffd890);
  surface.position.set(0, DAIS + 1.525, Z_G); surface.rotation.y = Math.PI; surface.userData.interact = backInteract; group.add(surface);
  const fx = doorParticles(0xffd890, 2.2, 3.0, 50); fx.position.set(0, DAIS, Z_G - 0.3); fx.rotation.y = Math.PI; group.add(fx);

  return { era, style, door, surface, layout };
}

// ---------- public API ----------
export function createMuseum(scene) {
  const HUB_ATMOS = { fog: [0x8a7a62, 14, 60], bg: 0x15110d };
  scene.background = new THREE.Color(HUB_ATMOS.bg);
  scene.fog = new THREE.Fog(HUB_ATMOS.fog[0], HUB_ATMOS.fog[1], HUB_ATMOS.fog[2]);
  scene.environment = warmEnvironment();
  scene.environmentIntensity = 0.55;
  const hemi = new THREE.HemisphereLight(0xfff1dc, 0x3a3026, 1.25); scene.add(hemi);
  const sun = new THREE.PointLight(0xffe6c0, 160, 40, 1.6); sun.position.set(0, 13, 0); scene.add(sun);
  for (const x of [-5, 5]) { const l = new THREE.PointLight(0xffd9a0, 22, 12); l.position.set(x, 4, -8.5); scene.add(l); }
  const galleryLights = [0, 1, 2].map((i) => { const l = new THREE.PointLight(0xffffff, 40, 20); l.position.set(0, 5, GZ + 10 - i * 10); scene.add(l); return l; });
  setGroundHeight(groundAt);

  // camera tracking: the renderer hands us the camera every frame (portal passes use another camera)
  const camPos = new THREE.Vector3(0, 1.65, 9), camDir = new THREE.Vector3(0, 0, -1), prevPos = new THREE.Vector3(0, 1.65, 9);
  let renderer = null, mainCam = null;
  const prevBefore = scene.onBeforeRender;
  scene.onBeforeRender = function (r, s, camera, ...rest) {
    mainCam ??= camera;
    if (camera === mainCam) { renderer = r; camPos.copy(camera.position); camera.getWorldDirection(camDir); }
    return prevBefore?.call(this, r, s, camera, ...rest);
  };

  const doors = createDoorController();
  const veil = createVeil();
  const ambience = createAmbience({ bus, EVENTS });
  const narrator = createNarrator({ onSpeaking: (on) => ambience.duckForVoice(on) });
  const portalRenderer = createPortalRenderer({ scale: 0.6 });
  const hub = new THREE.Group(); hub.name = 'hub'; scene.add(hub);
  let chrono = null; // hub hologram (buildHubFixtures)
  const guide = createGuide(scene, groundAt); // Chrono in the gallery, already in each room you enter (guide.js)
  const hubColliders = [], hubInteractables = [], hubPortals = new Map(), sideDoors = [];
  let portalGroup = new THREE.Group(), unlocked = [];
  let gallery = null, galleryColliders = [], galleryInteractables = [], galleryDoor = null, exitSurface = null, galleryStyleNow = null;
  let galleryEra = null, galleryAnomalyId = null, prepping = null, galleryZones = [];
  const galleryDoors = [];
  let currentEra = null, inGallery = false, firstHub = true;
  let walking = false, walkedOut = false, pendingLook = null, cooldown = 0;
  const animated = { spin: [], flicker: [], tick: [], fx: [], wave: [] };
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const frustum = new THREE.Frustum(), projView = new THREE.Matrix4();
  /** Move the player inside a wing (era 4's twin gates). yaw: 0 faces -z, PI faces +z. */
  function teleport(x, z, yaw) {
    if (!mainCam) return;
    mainCam.position.x = x; mainCam.position.z = z;
    euler.setFromQuaternion(mainCam.quaternion, 'YXZ'); euler.y = yaw; mainCam.quaternion.setFromEuler(euler);
    camPos.set(x, camPos.y, z); prevPos.copy(camPos);
  }

  function setAtmosphere(st) {
    scene.fog.color.set(st.fog[0]); scene.fog.near = st.fog[1]; scene.fog.far = st.fog[2];
    scene.background.set(st.bg);
    hemi.intensity = st.hemi ?? 1.25;
  }

  createMinimap({
    ambience, narrator,
    getPose: () => ({ x: camPos.x, z: camPos.z, dirX: camDir.x, dirZ: camDir.z }),
    plan: () => {
      if (camPos.x > 60) { // the casino wing (src/features/casino, built at x = 80)
        const C = 80;
        return { title: 'Casino du temps', bounds: [C - 11, -8, C + 11, 8], shapes: [
          { kind: 'rect', x: C, z: -6.6, w: 5, d: 1.2, color: '#ffd166', label: 'Slots', lz: 1.6 },
          { kind: 'rect', x: C - 6.2, z: -1.5, w: 3.4, d: 2.2, color: '#ff5c7a', label: 'Roulette', lz: 2 },
          { kind: 'rect', x: C + 6.2, z: -1.5, w: 3.2, d: 2.2, color: '#7dffb2', label: 'Blackjack', lz: 2 },
          { kind: 'circle', x: C, z: 2.6, r: 1.6 },
          { kind: 'rect', x: C, z: 5.5, w: 2.3, d: 0.3, color: '#e8c766', label: 'Doors', lz: 1.2 },
        ] };
      }
      if (camPos.z > -30) {
        const shapes = [{ kind: 'circle', x: 0, z: 0, r: ROT_R }, { kind: 'dot', x: 0, z: 0, r: 5, color: '#e0a458' }];
        CONTENT.eras.forEach((e, i) => shapes.push({ kind: 'rect', x: PORTAL_X(i), z: -11.3, w: 2.6, d: 0.9, color: unlocked.includes(e.id) ? e.theme.accent : '#5a554c', label: String(e.index), lz: 1.8 }));
        shapes.push({ kind: 'rect', x: 11.3, z: 0, w: 0.9, d: 3.0, color: '#e8c766', label: 'Casino', lx: -3.2 });
        shapes.push({ kind: 'rect', x: -11.3, z: 0, w: 0.9, d: 3.0, color: '#4fe0a8', label: 'Info?', lx: 2.8 });
        return { title: 'Rotunda · M = bigger', bounds: [HUB_BOX.x0, HUB_BOX.z0, HUB_BOX.x1, HUB_BOX.z1], shapes };
      }
      const era = currentEra && getEra(currentEra);
      const shapes = galleryInteractables.map((o) => {
        const type = o.userData.interact.type;
        return { kind: 'dot', x: o.position.x, z: o.position.z, r: 5, color: type === 'quiz' ? '#ffb35c' : type === 'return' ? '#e9dfcc' : era?.theme.accent };
      });
      shapes.push({ kind: 'rect', x: 0, z: GZ - 12.3, w: 2.6, d: 0.6, color: '#ffb35c', label: 'Quiz', lz: 1.8 });
      shapes.push({ kind: 'rect', x: 0, z: GZ + 14.6, w: 2.4, d: 0.5, color: '#e9dfcc', label: 'Rotunda', lz: -1.8 });
      return { title: era ? `Era ${era.index} · ${era.label}` : 'Gallery', bounds: [GAL_BOX.x0, GAL_BOX.z0, GAL_BOX.x1, GAL_BOX.z1], shapes };
    },
  });

  function applyPendingLook() {
    if (!pendingLook || !mainCam) return;
    euler.set(pendingLook.pitch, mainCam.rotation.y, 0, 'YXZ');
    euler.setFromQuaternion(mainCam.quaternion, 'YXZ'); euler.x = pendingLook.pitch;
    mainCam.quaternion.setFromEuler(euler);
    pendingLook = null;
  }

  // ----- the museum guide (voice + subtitles) -----
  const SCRIPT = narrationScripts(CONTENT.eras);
  const ERA1 = CONTENT.eras[0]?.id, ERA4 = CONTENT.eras[3]?.id;
  let heardChambers = new Set(), chamberNow = null, welcomed = false;
  const hubWelcome = SCRIPT.hub;
  const firstGesture = () => {
    window.removeEventListener('pointerdown', firstGesture); window.removeEventListener('keydown', firstGesture);
    if (!welcomed && !inGallery) { welcomed = true; setTimeout(() => narrator.say(hubWelcome), 900); }
  };
  window.addEventListener('pointerdown', firstGesture); window.addEventListener('keydown', firstGesture);
  function chamberAt(x, z) {
    // era 2 'quantum' chamber is off while the Quantum Room is not part of buildEra2Wing
    if (inGallery && currentEra === ERA4) { // era 4: the four story rooms, then the twin gates
      if (x > 12.8) return z > GZ + 2 ? 'star' : 'healing';
      if (x < -12.8) return z > GZ + 2 ? 'moon' : 'vault';
      if (Math.abs(x) < 7.5 && z < GZ - 6) return 'crossing';
      return null;
    }
    if (!inGallery || currentEra !== ERA1) return null;
    if (x > 8.4) return 'comet';
    if (x < -8.4 && z > GZ + 3) return 'particle';
    if (x < -8.4 && z < GZ + 1) return 'listening';
    return null;
  }

  bus.on(EVENTS.ROOM_ENTERED, ({ roomId, eraId }) => {
    if (roomId === 'gallery') {
      Object.assign(GALLERY.spawn, GALLERY_SPAWN0);
      applyPendingLook();
      heardChambers = new Set(); chamberNow = null; welcomed = true;
      const era = getEra(eraId || currentEra);
      if (era) narrator.say(SCRIPT.eras[era.id]);
      return;
    }
    if (inGallery) narrator.stop();
    setAtmosphere(HUB_ATMOS);
    if (inGallery && !firstHub && !walkedOut) veil.flash('Museum 2046', 'The Rotunda');
    applyPendingLook();
    for (const p of hubPortals.values()) p.door.hold = false;
    inGallery = false; firstHub = false; walkedOut = false;
  });

  function collectAnimated() {
    animated.spin.length = 0; animated.flicker.length = 0; animated.tick.length = 0; animated.fx.length = 0; animated.wave.length = 0;
    scene.traverse((o) => {
      if (o.userData.spin) animated.spin.push(o);
      if (o.userData.flicker) animated.flicker.push(o);
      if (o.userData.tick) animated.tick.push(o);
      if (o.userData.doorFx) animated.fx.push(o);
      if (o.userData.wave) animated.wave.push(o.userData.wave);
    });
  }

  async function buildGalleryFor(eraId, anomaly) {
    if (gallery) { scene.remove(gallery); disposeTree(gallery); }
    if (galleryDoor) doors.remove(galleryDoor);
    for (const d of galleryDoors.splice(0)) doors.remove(d); // doors and sensors the last wing registered
    gallery = new THREE.Group(); gallery.name = `gallery:${eraId}`;
    galleryColliders = []; galleryInteractables = [];
    const wingDoors = { ...doors, add: (d, g, o) => { galleryDoors.push(d); return doors.add(d, g, o); } };
    const built = await buildGallery(gallery, galleryColliders, galleryInteractables, wingDoors, eraId, { anomaly, cam: { pos: camPos, dir: camDir, get camera() { return mainCam; } }, teleport });
    galleryDoor = built.door; exitSurface = built.surface; galleryStyleNow = built.style; galleryZones = built.layout?.zones || [];
    galleryEra = eraId; galleryAnomalyId = anomaly?.id || null;
    guide.setSpots(built.layout?.guideSpots || SPOTS_BY_KIND[built.style.kind]);
    galleryLights.forEach((l, i) => {
      l.color.set(built.style.light);
      const at = built.layout?.lights?.[i];
      if (at) { l.position.set(at[0], at[1], at[2]); l.intensity = at[3] ?? 30; l.distance = at[4] ?? 14; } else { l.position.set(0, 5, GZ + 10 - i * 10); l.intensity = 40; l.distance = 20; }
    });
    scene.add(gallery);
    collectAnimated();
    return built;
  }
  function prepare(eraId) {
    if (inGallery || prepping || galleryEra === eraId) return;
    prepping = buildGalleryFor(eraId, null).finally(() => { prepping = null; });
  }

  async function buildHub(unlockedEras) {
    await preloadDecor();
    unlocked = [...unlockedEras];
    const shell = new THREE.Group();
    const model = await loadModel('museum-hub.glb');
    if (model) {
      const m = extractMarkers(model); shell.add(model); hubColliders.push(...m.colliders);
      if (m.markers.spawn) { Object.assign(HUB.spawn, { x: m.markers.spawn.x, z: m.markers.spawn.z }); Object.assign(HUB_SPAWN0, HUB.spawn); }
    } else buildHubShell(shell, hubColliders, CONTENT.eras.map((e) => e.theme.accent));
    hub.add(shell);
    chrono = buildHubFixtures(hub, hubInteractables, doors, sideDoors);
    hub.add(portalGroup);
    buildPortals(portalGroup, unlocked, doors, hubPortals);
    setAtmosphere(HUB_ATMOS);
    collectAnimated();
  }

  // ----- walking through portals -----
  function look() { euler.setFromQuaternion(mainCam.quaternion, 'YXZ'); return { yaw: euler.y, pitch: euler.x }; }
  function walkInto(p) {
    const { yaw, pitch } = look();
    walking = true; cooldown = 1.5; pendingLook = { pitch };
    Object.assign(GALLERY.spawn, { x: camPos.x - p.x, z: camPos.z - Z_H + Z_G - 0.6, yaw });
    if (!triggerInteract({ type: 'portal', eraId: p.eraId, locked: false, label: '' })) { walking = false; Object.assign(GALLERY.spawn, GALLERY_SPAWN0); }
  }
  function walkOut() {
    const p = hubPortals.get(currentEra);
    if (!p) return;
    const { yaw, pitch } = look();
    walkedOut = true; cooldown = 1.5; pendingLook = { pitch };
    Object.assign(HUB.spawn, { x: camPos.x + p.x, z: camPos.z - Z_G + Z_H + 0.6, yaw });
    triggerInteract({ type: 'return', label: '' });
    Object.assign(HUB.spawn, HUB_SPAWN0);
  }

  function inView(obj) {
    projView.multiplyMatrices(mainCam.projectionMatrix, mainCam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);
    return frustum.intersectsObject(obj);
  }
  const keepGallery = new THREE.Plane(new THREE.Vector3(0, 0, -1), Z_G);
  const keepHub = new THREE.Plane(new THREE.Vector3(0, 0, 1), -Z_H);
  const offset = new THREE.Vector3();

  function updatePortals(time) {
    const surfaces = [];
    for (const p of hubPortals.values()) if (p.surface) surfaces.push(p.surface);
    if (exitSurface) surfaces.push(exitSurface);
    const hidden = [...surfaces, ...animated.fx];
    for (const s of surfaces) { s.material.uniforms.uTime.value = time; s.material.uniforms.uHasView.value = 0; }
    let active = null;
    if (!inGallery) {
      let best = Infinity, nearest = null;
      for (const p of hubPortals.values()) {
        if (!p.surface) continue;
        p.surface.visible = p.door.angle > 0.03;
        p.surface.material.uniforms.uOpen.value = p.door.angle;
        const d = Math.hypot(camPos.x - p.x, camPos.z - Z_H);
        if (d < best) { best = d; nearest = p; }
      }
      if (nearest && best < 5.5) prepare(nearest.eraId);
      if (nearest && nearest.surface.visible && galleryEra === nearest.eraId && !prepping) active = nearest;
      if (active && renderer && inView(active.surface)) {
        offset.set(-active.x, 0, Z_G - Z_H);
        const tex = portalRenderer.render(renderer, scene, mainCam, { offset, plane: keepGallery, atmos: galleryStyleNow, hide: [...hidden, hub], show: [gallery] });
        const u = active.surface.material.uniforms; u.tView.value = tex; u.uHasView.value = 1; u.uRes.value.copy(portalRenderer.size);
      }
    } else if (exitSurface && galleryDoor) {
      exitSurface.visible = galleryDoor.angle > 0.03;
      exitSurface.material.uniforms.uOpen.value = galleryDoor.angle;
      const p = hubPortals.get(currentEra);
      if (p) p.door.hold = true;
      if (p && exitSurface.visible && renderer && inView(exitSurface)) {
        offset.set(p.x, 0, Z_H - Z_G);
        const tex = portalRenderer.render(renderer, scene, mainCam, { offset, plane: keepHub, atmos: HUB_ATMOS, hide: [...hidden, gallery], show: [hub] });
        const u = exitSurface.material.uniforms; u.tView.value = tex; u.uHasView.value = 1; u.uRes.value.copy(portalRenderer.size);
      }
    }
  }

  function updateCrossing(dt) {
    if (!mainCam) return;
    cooldown = Math.max(0, cooldown - dt);
    if (cooldown > 0) return;
    if (!inGallery && camPos.z > -30) {
      for (const p of hubPortals.values()) {
        if (p.open && p.door.angle > 0.5 && Math.abs(camPos.x - p.x) < 1.15 && camPos.z <= Z_H + 0.2 && galleryEra === p.eraId && !prepping) { walkInto(p); return; }
      }
      for (const sd of sideDoors) {
        const edge = sd.dir * 11.1;
        const crossed = sd.dir > 0 ? prevPos.x < edge && camPos.x >= edge : prevPos.x > edge && camPos.x <= edge;
        if (crossed && Math.abs(camPos.z) < 1.4 && sd.door.angle > 0.4) { cooldown = 1.5; triggerInteract(sd.interact); return; }
      }
    } else if (inGallery && galleryDoor && galleryDoor.angle > 0.5 && Math.abs(camPos.x) < 1.15 && camPos.z >= Z_G - 0.2 && camPos.z < -30) {
      walkOut();
    }
  }

  let time = 0;
  return {
    buildHub,
    /** Re-draw portals (and their doors) after an era unlocks. */
    refreshPortals(unlockedEras) {
      unlocked = [...unlockedEras];
      for (const p of hubPortals.values()) doors.remove(p.door);
      hubPortals.clear();
      hub.remove(portalGroup); disposeTree(portalGroup);
      portalGroup = new THREE.Group(); hub.add(portalGroup);
      buildPortals(portalGroup, unlocked, doors, hubPortals);
      collectAnimated();
    },
    /** Enter an era. Walking through its door is seamless; other entries (E, AI, reload) get the door + veil. */
    async loadEra(eraId, { anomaly } = {}) {
      await preloadDecor();
      if (prepping) await prepping;
      const walk = walking; walking = false;
      const era = getEra(eraId);
      const reuse = galleryEra === eraId && galleryAnomalyId === (anomaly?.id || null);
      const kicker = `Era ${era.index} · ${era.label}${era.verified ? '' : ' · SCENARIO'}`;
      if (!walk && !inGallery) await doors.open(hubPortals.get(eraId)?.door);
      if (!walk && !reuse) await veil.show(kicker, era.title);
      if (!reuse) await buildGalleryFor(eraId, anomaly);
      currentEra = eraId; inGallery = true;
      setAtmosphere(galleryStyleNow);
      if (!walk) { if (reuse) veil.flash(kicker, era.title); else veil.hide(250); }
      return era;
    },
    colliders() { return [...hubColliders, ...galleryColliders]; },
    /** Exhibit ids within `radius` of a position (sent to the MCP bridge). */
    nearbyExhibits(pos, radius = 5) {
      return galleryInteractables
        .filter((o) => o.userData.interact.type === 'exhibit' && o.position.distanceTo(new THREE.Vector3(pos.x, 0, pos.z)) < radius)
        .map((o) => o.userData.interact.exhibitId);
    },
    update(dt, t) {
      time += dt;
      chrono?.update(dt, t ?? time);
      guide.update(dt, t ?? time, camPos, !!gallery && camPos.z < -30 && galleryStyleNow?.kind !== 'labs'); // era 3 has its own guide, ECHO
      for (const w of animated.wave) w(time);
      for (const s of animated.spin) s.rotation.y += s.userData.spin * dt;
      for (const f of animated.flicker) {
        const k = f.userData.flicker, v = k.base * (0.9 + 0.12 * Math.sin(time * 9 + k.phase) + 0.06 * Math.sin(time * 23 + k.phase * 2));
        f.scale.set(v, v, 1);
      }
      for (const o of animated.tick) o.userData.tick(time, dt);
      // draw only the room you are in (no occlusion culling in WebGL); portals show the other side
      hub.visible = !inGallery; if (gallery) gallery.visible = inGallery;
      for (const zn of galleryZones) zn.group.visible = inGallery && (zn.inside(camPos.x, camPos.z) || Math.hypot(camPos.x - zn.x, camPos.z - zn.z) < 14);
      doors.update(dt, camPos);
      updateCrossing(dt);
      updatePortals(time);
      const ch = chamberAt(camPos.x, camPos.z);
      if (ch !== chamberNow) { chamberNow = ch; if (ch && !heardChambers.has(ch)) { heardChambers.add(ch); narrator.say(SCRIPT.chambers[ch]); } }
      prevPos.copy(camPos);
    },
    /** The hub hologram (Chrono): turn its head toward a point, e.g. the camera. */
    chronoLookAt(v) { chrono?.lookAt(v); },
  };
}
