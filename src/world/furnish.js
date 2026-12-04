// OWNER: Person 2 (world).
// Props that make each room feel lived-in. All procedural (no files), all decoration:
// callers add colliders where the player could walk into something.
import * as THREE from 'three';
import { canvasTexture, glowSprite, noRaycast, vitrine } from './fx.js';

const basic = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
function boxAt(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ---------- shared small props ----------
export function palm() {
  const g = new THREE.Group();
  boxAt(g, 0.7, 0.6, 0.7, std(0x8a5a3a), 0, 0.3, 0);
  boxAt(g, 0.76, 0.06, 0.76, std(0xc9a14a, { metalness: 0.8, roughness: 0.3 }), 0, 0.6, 0);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.9, 8), std(0x5a4030)); trunk.position.y = 1.5; g.add(trunk);
  const leaf = std(0x2f6b3a, { side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, geo = new THREE.PlaneGeometry(0.28, 1.3, 1, 6), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k) + 0.65; p.setZ(k, -0.35 * y * y); p.setX(k, p.getX(k) * (1 - y / 1.5)); }
    geo.translate(0, 0.65, 0); geo.rotateX(-Math.PI / 2 + 0.5); geo.computeVertexNormals();
    const f = new THREE.Mesh(geo, leaf); f.rotation.y = a; f.position.y = 2.42; g.add(f);
  }
  return noRaycast(g);
}

let spinesTex = null;
export function bookshelf(w = 2.4, h = 2.4) {
  const g = new THREE.Group();
  const wood = std(0x3b2314, { roughness: 0.5 });
  spinesTex ??= canvasTexture(512, 512, (c, W, H) => {
    c.fillStyle = '#1a0f08'; c.fillRect(0, 0, W, H);
    const cols = ['#6b1d1d', '#1d3b6b', '#2f5a2f', '#6b5a1d', '#4a2a5a', '#7a4a20', '#283848', '#5a1d3a'];
    for (let r = 0; r < 5; r++) {
      let x = 6; const y0 = r * (H / 5) + 8, sh = H / 5 - 14;
      while (x < W - 10) {
        const bw = 10 + rnd() * 16, bh = sh * (0.7 + rnd() * 0.3);
        c.fillStyle = cols[(rnd() * cols.length) | 0]; c.fillRect(x, y0 + sh - bh, bw - 2, bh);
        c.fillStyle = '#d4b46a'; c.fillRect(x + 2, y0 + sh - bh + 8, bw - 6, 2);
        x += bw;
      }
    }
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.1), new THREE.MeshStandardMaterial({ map: spinesTex, roughness: 0.8 }));
  back.position.set(0, h / 2, 0.05); g.add(back);
  boxAt(g, w, 0.08, 0.4, wood, 0, h, 0); boxAt(g, w, 0.08, 0.4, wood, 0, 0.04, 0);
  for (const s of [-1, 1]) boxAt(g, 0.08, h, 0.4, wood, s * w / 2, h / 2, 0);
  for (let r = 1; r < 5; r++) boxAt(g, w, 0.03, 0.36, wood, 0, (r * h) / 5, 0.02);
  return noRaycast(g);
}

/** Framed picture drawn by `draw(ctx, W, H)`. Faces +z. */
export function framedArt(w, h, draw, frameColor = 0x8a6a2c) {
  const g = new THREE.Group();
  boxAt(g, w + 0.14, h + 0.14, 0.05, std(frameColor, { metalness: 0.6, roughness: 0.35 }), 0, 0, 0);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: canvasTexture(512, Math.round(512 * h / w), draw), toneMapped: false }));
  pic.position.z = 0.03; g.add(pic);
  return noRaycast(g);
}

export const drawOldMap = (c, W, H) => {
  c.fillStyle = '#e8d8b0'; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#7a5a30'; c.lineWidth = 3;
  for (let k = 0; k < 4; k++) {
    c.beginPath(); let x = rnd() * W, y = rnd() * H; c.moveTo(x, y);
    for (let i = 0; i < 24; i++) { x += (rnd() - 0.5) * 60; y += (rnd() - 0.5) * 60; c.lineTo(x, y); }
    c.closePath(); c.fillStyle = '#d2bd8a'; c.fill(); c.stroke();
  }
  c.strokeStyle = '#7a5a3055'; c.lineWidth = 1;
  for (let x = 0; x < W; x += W / 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
  for (let y = 0; y < H; y += H / 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
};

export const drawStarChart = (c, W, H) => {
  c.fillStyle = '#0c1630'; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#c9a14a'; c.lineWidth = 2; c.beginPath(); c.arc(W / 2, H / 2, Math.min(W, H) * 0.44, 0, Math.PI * 2); c.stroke();
  const pts = Array.from({ length: 40 }, () => [W * 0.1 + rnd() * W * 0.8, H * 0.1 + rnd() * H * 0.8]);
  c.strokeStyle = '#c9d6ff66'; c.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) { const a = pts[i], b = pts[i + 1]; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
  c.fillStyle = '#fff6d8'; for (const [x, y] of pts) { c.beginPath(); c.arc(x, y, 1.5 + rnd() * 2.5, 0, Math.PI * 2); c.fill(); }
};

/** Antique globe on a wooden stand. */
export function globeOnStand() {
  const g = new THREE.Group();
  const wood = std(0x4a2f1b);
  boxAt(g, 0.5, 0.06, 0.5, wood, 0, 0.03, 0);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.8, 8), wood); leg.position.y = 0.43; g.add(leg);
  const tex = canvasTexture(512, 256, (c, W, H) => {
    c.fillStyle = '#c9b48a'; c.fillRect(0, 0, W, H); c.fillStyle = '#8a7a4a';
    for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(rnd() * W, H * 0.2 + rnd() * H * 0.6, 20 + rnd() * 60, 12 + rnd() * 40, rnd() * 3, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = '#6a5a3a55'; for (let x = 0; x < W; x += W / 12) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 16), std(0xffffff, { map: tex, roughness: 0.5 }));
  ball.position.y = 1.15; ball.rotation.z = 0.4; ball.userData.spin = 0.25; g.add(ball);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.015, 6, 40), std(0xb8893a, { metalness: 1, roughness: 0.3 }));
  ring.position.y = 1.15; ring.rotation.set(0, Math.PI / 2, 0.4); g.add(ring);
  return noRaycast(g);
}

/** Brass orrery: a sun with planets turning on arms. */
export function orrery() {
  const g = new THREE.Group();
  const brass = std(0xb8893a, { metalness: 1, roughness: 0.3 });
  boxAt(g, 1.1, 0.9, 1.1, std(0x2a2f3a), 0, 0.45, 0);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 8), brass); post.position.y = 1.2; g.add(post);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), basic(0xffc860)); sun.position.y = 1.55; g.add(sun);
  const halo = glowSprite(0xffb040, 1.4, 0.6); halo.position.y = 1.55; g.add(halo);
  const planets = [[0.45, 0.05, 0x9aa6b8, 1.6], [0.7, 0.07, 0xd9a46a, 1.1], [0.95, 0.08, 0x5ab0ff, 0.8], [1.25, 0.06, 0xd0603a, 0.6], [1.6, 0.14, 0xe0c090, 0.35]];
  for (const [r, s, col, speed] of planets) {
    const arm = new THREE.Group(); arm.position.y = 1.5; arm.rotation.y = rnd() * 6;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, r, 4), brass); rod.rotation.z = Math.PI / 2; rod.position.x = r / 2; arm.add(rod);
    const pl = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), std(col, { roughness: 0.5 })); pl.position.set(r, 0.02, 0); arm.add(pl);
    arm.userData.spin = speed; g.add(arm);
  }
  return noRaycast(g);
}

/** Wall screen with a scrolling chart (lab). Faces +z. */
export function holoScreen(w, h, accent) {
  const tex = canvasTexture(512, 256, (c, W, H) => {
    c.fillStyle = '#04140f'; c.fillRect(0, 0, W, H);
    c.strokeStyle = accent + '55'; c.lineWidth = 1;
    for (let x = 0; x < W; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y < H; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    for (let k = 0; k < 3; k++) {
      c.strokeStyle = k ? accent + 'aa' : '#ffffff'; c.lineWidth = k ? 2 : 3; c.beginPath();
      for (let x = 0; x <= W; x += 8) c.lineTo(x, H * 0.5 + Math.sin(x * (0.02 + k * 0.013) + k) * H * (0.18 + k * 0.06));
      c.stroke();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  const g = new THREE.Group();
  boxAt(g, w + 0.1, h + 0.1, 0.06, std(0xdde6e3, { metalness: 0.4, roughness: 0.3 }), 0, 0, 0);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  s.position.z = 0.035; s.userData.tick = (t) => { tex.offset.x = (t * 0.05) % 1; }; g.add(s);
  return noRaycast(g);
}

/** Server rack with blinking LEDs. */
export function serverRack(accent) {
  const g = new THREE.Group();
  boxAt(g, 0.7, 2.1, 0.8, std(0x1c2024, { metalness: 0.6, roughness: 0.35 }), 0, 1.05, 0);
  const leds = [];
  for (let r = 0; r < 12; r++) for (let k = 0; k < 4; k++) {
    const m = boxAt(g, 0.04, 0.02, 0.01, basic(k === 0 ? 0xffffff : accent), -0.22 + k * 0.08, 0.25 + r * 0.15, 0.405);
    leds.push([m, rnd() * 10]);
  }
  g.userData.tick = (t) => { for (const [m, p] of leds) m.visible = Math.sin(t * (3 + p) + p * 7) > -0.2; };
  return noRaycast(g);
}

/** Hovering drone. */
export function drone(accent) {
  const g = new THREE.Group();
  boxAt(g, 0.35, 0.1, 0.35, std(0xf0f4f2, { metalness: 0.3, roughness: 0.3 }), 0, 0, 0);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), basic(accent)); eye.position.set(0, -0.04, 0.18); g.add(eye);
  const rotors = [];
  for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
    const r = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
    r.rotation.x = -Math.PI / 2; r.position.set(x, 0.07, z); g.add(r); rotors.push(r);
  }
  const phase = rnd() * 10, base = { y: 0 };
  g.userData.tick = (t) => { if (!base.set) { base.y = g.position.y; base.x = g.position.x; base.set = true; } g.position.y = base.y + Math.sin(t * 1.3 + phase) * 0.15; g.position.x = base.x + Math.sin(t * 0.4 + phase) * 0.6; g.rotation.y = Math.sin(t * 0.3 + phase); };
  return noRaycast(g);
}

/** Floating glowing crystal. */
export function crystal(accent, size = 0.35) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(size, 0), new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.8, metalness: 0.2, roughness: 0.15, flatShading: true }));
  m.scale.y = 1.8; g.add(m);
  const halo = glowSprite(accent, size * 5, 0.4); g.add(halo);
  const phase = rnd() * 10, base = {};
  g.userData.tick = (t) => { if (!base.set) { base.y = g.position.y; base.set = true; } g.position.y = base.y + Math.sin(t * 0.9 + phase) * 0.2; m.rotation.y = t * 0.6 + phase; };
  return noRaycast(g);
}

/** Sci-fi console with a glowing screen. Faces +z. */
export function console3d(accent) {
  const g = new THREE.Group();
  boxAt(g, 1.4, 0.9, 0.6, std(0x1a1628, { metalness: 0.7, roughness: 0.3 }), 0, 0.45, 0);
  const top = boxAt(g, 1.4, 0.06, 0.7, std(0x2a2440, { metalness: 0.7, roughness: 0.3 }), 0, 0.93, 0.05); top.rotation.x = 0.35;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.55), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTexture(256, 128, (c, W, H) => {
    c.fillStyle = '#0b0718'; c.fillRect(0, 0, W, H); c.strokeStyle = '#b48cff'; c.strokeRect(4, 4, W - 8, H - 8);
    c.fillStyle = '#b48cff'; for (let i = 0; i < 8; i++) c.fillRect(14, 14 + i * 13, 40 + rnd() * 160, 5);
  }) }));
  scr.position.set(0, 1.25, -0.15); scr.rotation.x = -0.2; g.add(scr);
  boxAt(g, 0.06, 0.6, 0.06, basic(accent), -0.55, 0.45, 0.31);
  return noRaycast(g);
}

export function crate(color = 0x3a3450) {
  const g = new THREE.Group();
  boxAt(g, 0.9, 0.9, 0.9, std(color, { metalness: 0.5, roughness: 0.4 }), 0, 0.45, 0);
  boxAt(g, 0.92, 0.08, 0.92, std(0xe0b030, { metalness: 0.4 }), 0, 0.7, 0);
  return noRaycast(g);
}

/** Glass case with a small artefact inside. */
export function artefactCase(kind, baseMat) {
  const g = new THREE.Group();
  g.add(vitrine(1.1, 0.8, 0.9, 0.75, baseMat, 0xd4b46a));
  let obj;
  if (kind === 'hourglass') {
    obj = new THREE.Group();
    const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05 });
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 16), glass); c.rotation.x = s > 0 ? Math.PI : 0; c.position.y = s * 0.1; obj.add(c); }
    const sand = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.08, 16), std(0xd9b46a)); sand.position.y = -0.15; obj.add(sand);
    for (const y of [-0.21, 0.21]) boxAt(obj, 0.28, 0.03, 0.28, std(0x4a2f1b), 0, y, 0);
  } else if (kind === 'lantern') {
    obj = new THREE.Group();
    boxAt(obj, 0.2, 0.3, 0.2, new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb040, emissiveIntensity: 0.8 }), 0, 0, 0);
    for (const y of [-0.16, 0.16]) boxAt(obj, 0.24, 0.03, 0.24, std(0x2a2a2a, { metalness: 0.8 }), 0, y, 0);
  } else {
    obj = new THREE.Mesh(new THREE.TorusKnotGeometry(0.12, 0.035, 64, 8), std(0xc9a14a, { metalness: 1, roughness: 0.25 }));
    obj.userData.spin = 0.6;
  }
  obj.position.y = 1.15; g.add(obj);
  return noRaycast(g);
}

/** Hanging banner drape. Faces +z; origin is the top edge. */
export function drape(w, h, color, accent = '#e8c766') {
  const tex = canvasTexture(128, 320, (c, W, H) => {
    c.fillStyle = color; c.fillRect(0, 0, W, H);
    c.fillStyle = accent; c.fillRect(0, 12, W, 5); c.fillRect(8, 0, 3, H); c.fillRect(W - 11, 0, 3, H);
    c.beginPath(); c.arc(W / 2, H * 0.4, 26, 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = accent; c.stroke();
    c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 20, a = (i / 10) * Math.PI * 2 - Math.PI / 2; c.lineTo(W / 2 + Math.cos(a) * r, H * 0.4 + Math.sin(a) * r); } c.fill();
    c.fillStyle = '#0004'; c.beginPath(); c.moveTo(0, H); c.lineTo(W / 2, H - 30); c.lineTo(W, H); c.fill();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
  m.position.y = -h / 2;
  const g = new THREE.Group(); g.add(m);
  return noRaycast(g);
}
