// OWNER: Person 2 (world).
// Decorative building blocks drawn in code (no files): glowing lamps, velvet ropes, carpets,
// floor inlays, balconies, easels, vitrines, sky textures. Everything here is decoration:
// call noRaycast() on it so the per-frame interaction raycast stays cheap.
import * as THREE from 'three';

// ---------- small utils ----------
export function noRaycast(obj) {
  obj.traverse((o) => { o.raycast = () => {}; });
  return obj;
}

export function canvasTexture(w, h, draw, { srgb = true, repeat } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

const brassMat = new THREE.MeshStandardMaterial({ color: 0xb8893a, metalness: 1, roughness: 0.3 });
const blackIron = new THREE.MeshStandardMaterial({ color: 0x1d1a17, metalness: 0.7, roughness: 0.45 });
const velvet = new THREE.MeshStandardMaterial({ color: 0x7a1020, roughness: 0.8 });
// Shared materials must survive disposeTree(): wrap meshes that use them in a sharedAsset group.
export const SHARED = { brassMat, blackIron, velvet };

// ---------- glow ----------
const glowTex = canvasTexture(128, 128, (g, w) => {
  const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w);
});
const glowMats = new Map();
/** Additive soft halo sprite (fake light bloom). */
export function glowSprite(color = 0xffd9a0, size = 1.5, opacity = 0.8) {
  const key = `${color}|${opacity}`;
  if (!glowMats.has(key)) glowMats.set(key, new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const s = new THREE.Sprite(glowMats.get(key));
  s.scale.set(size, size, 1);
  s.userData.sharedAsset = true;
  s.raycast = () => {};
  return s;
}

const bulbMats = new Map();
function bulbMat(color) {
  if (!bulbMats.has(color)) bulbMats.set(color, new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  return bulbMats.get(color);
}
function shared(group) { group.userData.sharedAsset = true; return noRaycast(group); }

// ---------- lamps ----------
/** Brass lamp post with a cluster of glowing globes (Victorian museum style). */
export function globeLamp({ h = 3.2, color = 0xfff0d0, globes = 5 } = {}) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.35, 16), brassMat); base.position.y = 0.17; g.add(base);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, h, 10), brassMat); post.position.y = h / 2; g.add(post);
  const ball = new THREE.SphereGeometry(0.17, 16, 12);
  const top = new THREE.Mesh(ball, bulbMat(color)); top.position.y = h + 0.15; g.add(top);
  for (let i = 0; i < globes - 1; i++) {
    const a = (i / (globes - 1)) * Math.PI * 2, x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 6), brassMat);
    arm.position.set(x / 2, h - 0.12, z / 2); arm.rotation.z = Math.PI / 2; arm.rotation.y = -a; g.add(arm);
    const b = new THREE.Mesh(ball, bulbMat(color)); b.position.set(x, h - 0.02, z); g.add(b);
  }
  const halo = glowSprite(color, 2.6, 0.55); halo.position.y = h; g.add(halo);
  return shared(g);
}

/** Wall sconce: backplate + bulb + halo. Faces +z. */
export function sconce({ color = 0xffd9a0 } = {}) {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.04), brassMat); g.add(plate);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 6), brassMat); arm.rotation.x = Math.PI / 2; arm.position.set(0, 0, 0.11); g.add(arm);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.05, 0.1, 12), brassMat); cup.position.set(0, 0.04, 0.22); g.add(cup);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), bulbMat(color)); bulb.position.set(0, 0.14, 0.22); g.add(bulb);
  const halo = glowSprite(color, 1.3, 0.6); halo.position.set(0, 0.14, 0.26); g.add(halo);
  return shared(g);
}

/** Wall torch with a flickering flame (flicker handled by update via userData.flicker). Faces +z. */
export function torch() {
  const g = new THREE.Group();
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.06), blackIron); g.add(bracket);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.5, 8), blackIron);
  stick.position.set(0, 0.12, 0.16); stick.rotation.x = 0.45; g.add(stick);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 10), bulbMat(0xffa040)); flame.position.set(0, 0.48, 0.27); g.add(flame);
  const halo = glowSprite(0xff9a3c, 1.8, 0.7); halo.position.set(0, 0.5, 0.3); g.add(halo);
  halo.userData.flicker = { base: 1.8, phase: Math.random() * 10 };
  return shared(g);
}

/** Hanging globe pendant on a cable; origin is the ceiling point. */
export function pendant(len = 2, { color = 0xfff0d0, size = 0.22 } = {}) {
  const g = new THREE.Group();
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, len, 4), blackIron); cable.position.y = -len / 2; g.add(cable);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, size * 0.7, 0.12, 12), brassMat); cap.position.y = -len - 0.02; g.add(cap);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 12), bulbMat(color)); globe.position.y = -len - size; g.add(globe);
  const halo = glowSprite(color, size * 5, 0.35); halo.position.y = -len - size; g.add(halo);
  return shared(g);
}

/** Ring of small bulbs (modern chandelier). Origin is its centre. */
export function bulbRing(radius = 1.2, { color = 0xfff0d0, n = 10 } = {}) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.03, 6, 48), blackIron); ring.rotation.x = Math.PI / 2; g.add(ring);
  const ball = new THREE.SphereGeometry(0.07, 10, 8);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const b = new THREE.Mesh(ball, bulbMat(color)); b.position.set(Math.cos(a) * radius, -0.06, Math.sin(a) * radius); g.add(b);
  }
  const halo = glowSprite(color, radius * 3.2, 0.35); halo.position.y = -0.1; g.add(halo);
  return shared(g);
}

// ---------- barriers, carpets, inlays ----------
/** Brass posts with sagging velvet ropes through the given [x, z] points (local coords). */
export function ropeLine(points, { closed = false } = {}) {
  const g = new THREE.Group();
  const postGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.95, 8);
  const footGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.05, 16);
  const knobGeo = new THREE.SphereGeometry(0.06, 10, 8);
  for (const [x, z] of points) {
    const p = new THREE.Mesh(postGeo, brassMat); p.position.set(x, 0.5, z); g.add(p);
    const f = new THREE.Mesh(footGeo, brassMat); f.position.set(x, 0.025, z); g.add(f);
    const k = new THREE.Mesh(knobGeo, brassMat); k.position.set(x, 1.0, z); g.add(k);
  }
  const segs = closed ? points.length : points.length - 1;
  for (let i = 0; i < segs; i++) {
    const [ax, az] = points[i], [bx, bz] = points[(i + 1) % points.length];
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(ax, 0.92, az), new THREE.Vector3((ax + bx) / 2, 0.62, (az + bz) / 2), new THREE.Vector3(bx, 0.92, bz));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.025, 6), velvet));
  }
  return shared(g);
}

/** Carpet runner (w x d) lying on the floor. */
const carpetTex = new Map();
export function carpet(w, d, { color = '#7a1424', border = '#c9a14a' } = {}) {
  const key = color + border;
  const tex = carpetTex.get(key) || carpetTex.set(key, canvasTexture(256, 512, (g, W, H) => {
    g.fillStyle = color; g.fillRect(0, 0, W, H);
    g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(14, 14, W - 28, H - 28);
    g.lineWidth = 3; g.strokeRect(30, 30, W - 60, H - 60);
    // soft speckle for pile (no regular stripes: those shimmer as moire at a distance)
    for (let i = 0; i < 1800; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.05)'; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  })).get(key);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02;
  m.raycast = () => {};
  return m;
}

/** Compass-rose floor inlay (transparent decal), diameter `size`. */
export function compassInlay(size = 3, { ink = '#5a4a36', fill = '#e9dfcc' } = {}) {
  const tex = canvasTexture(512, 512, (g, W) => {
    const c = W / 2;
    g.translate(c, c);
    g.fillStyle = fill; g.strokeStyle = ink; g.lineWidth = 6;
    g.beginPath(); g.arc(0, 0, c - 8, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.arc(0, 0, c - 34, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 16; i++) {
      const long = i % 2 === 0, r = long ? c - 40 : c * 0.55, wdt = long ? 34 : 22;
      g.save(); g.rotate((i / 16) * Math.PI * 2);
      g.fillStyle = long ? ink : '#8a7458';
      g.beginPath(); g.moveTo(0, -r); g.lineTo(wdt, 0); g.lineTo(-wdt, 0); g.closePath(); g.fill();
      g.restore();
    }
    g.fillStyle = fill; g.beginPath(); g.arc(0, 0, c * 0.18, 0, Math.PI * 2); g.fill(); g.stroke();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.008;
  m.raycast = () => {};
  return m;
}

// ---------- balcony ----------
let balusterGeo = null;
function getBalusterGeo() {
  if (!balusterGeo) {
    const pts = [[0.07, 0], [0.07, 0.06], [0.04, 0.1], [0.06, 0.28], [0.035, 0.5], [0.05, 0.62], [0.035, 0.72], [0.07, 0.76], [0.07, 0.8]]
      .map(([r, y]) => new THREE.Vector2(r, y));
    balusterGeo = new THREE.LatheGeometry(pts, 10);
  }
  return balusterGeo;
}

/**
 * Overhead balcony along a straight edge from (x0,z0) to (x1,z1) at height y.
 * `depth` extends towards the wall along `outward` ([dx, dz] unit vector pointing to the wall).
 */
export function balcony({ x0, z0, x1, z1, y, depth, outward, slabMat, railMat }) {
  const g = new THREE.Group();
  const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0);
  const cx = (x0 + x1) / 2 + outward[0] * depth / 2, cz = (z0 + z1) / 2 + outward[1] * depth / 2;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, depth), slabMat);
  slab.position.set(cx, y - 0.15, cz); slab.rotation.y = -ang; g.add(slab);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.18, 0.2), railMat);
  lip.position.set((x0 + x1) / 2, y - 0.36, (z0 + z1) / 2); lip.rotation.y = -ang; g.add(lip);
  const n = Math.floor(len / 0.22);
  const inst = new THREE.InstancedMesh(getBalusterGeo(), railMat, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    m.makeTranslation(x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t);
    inst.setMatrixAt(i, m);
  }
  g.add(inst);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.16), railMat);
  rail.position.set((x0 + x1) / 2, y + 0.84, (z0 + z1) / 2); rail.rotation.y = -ang; g.add(rail);
  // corbels under the slab
  for (let i = 0; i <= Math.floor(len / 3); i++) {
    const t = i / Math.max(1, Math.floor(len / 3));
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.5, depth * 0.6), slabMat);
    c.position.set(x0 + (x1 - x0) * t + outward[0] * depth * 0.7, y - 0.55, z0 + (z1 - z0) * t + outward[1] * depth * 0.7);
    c.rotation.y = -ang; g.add(c);
  }
  return noRaycast(g);
}

// ---------- posters, easels, vitrines ----------
/** Exhibit poster drawn only from existing exhibit fields (no invented content). */
export function posterTexture(ex, { accent = '#e0a458', scenario = false, dark = false } = {}) {
  return canvasTexture(512, 640, (g, W, H) => {
    g.fillStyle = dark ? '#10151b' : '#efe5d0'; g.fillRect(0, 0, W, H);
    const grd = g.createRadialGradient(W / 2, H * 0.4, 10, W / 2, H * 0.4, W * 0.6);
    grd.addColorStop(0, accent + '66'); grd.addColorStop(1, accent + '00');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    g.strokeStyle = accent; g.lineWidth = 8; g.strokeRect(18, 18, W - 36, H - 36);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = accent; g.font = `700 200px Georgia, serif`; g.fillText(ex.symbol || '✦', W / 2, H * 0.36, W - 80);
    g.fillStyle = dark ? '#eef3f6' : '#2a2118';
    g.font = '600 46px Georgia, serif'; g.fillText(ex.year || '', W / 2, H * 0.62);
    g.font = '600 38px Georgia, serif'; g.fillText(ex.title || '', W / 2, H * 0.72, W - 70);
    g.font = 'italic 28px Georgia, serif'; g.fillStyle = dark ? '#9ab3c0' : '#6b5a45'; g.fillText(ex.short || '', W / 2, H * 0.8, W - 70);
    if (scenario) { g.fillStyle = '#ffb35c'; g.font = '700 26px system-ui, sans-serif'; g.fillText('SCENARIO — imagined, not fact', W / 2, H * 0.9); }
  });
}

/** Wooden easel holding a poster (w x h). Faces +z. */
export function easel(tex, w = 1.1, h = 1.375) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2f1b, roughness: 0.7 });
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.3, 0.06), wood);
    leg.position.set(s * w * 0.42, 1.1, 0.05); leg.rotation.z = -s * 0.08; g.add(leg);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.06), wood); back.position.set(0, 1.05, -0.45); back.rotation.x = 0.22; g.add(back);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.06, 0.16), wood); shelf.position.set(0, 0.68, 0.1); g.add(shelf);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.05), new THREE.MeshStandardMaterial({ color: 0x8a6a2c, metalness: 0.6, roughness: 0.35 }));
  frame.position.set(0, 0.72 + h / 2, 0.11); frame.rotation.x = -0.08; g.add(frame);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  pic.position.set(0, 0.72 + h / 2, 0.14); pic.rotation.x = -0.08; g.add(pic);
  return g;
}

/** Glass display case (vitrine) footprint w x d, glass height gh, sitting on a base of height bh. */
export function vitrine(w, d, bh, gh, baseMat, edgeColor = 0xffffff) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w, gh, d), new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.16, depthWrite: false,
  }));
  glass.position.y = bh + gh / 2; g.add(glass);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, gh, d)), new THREE.LineBasicMaterial({ color: edgeColor, transparent: true, opacity: 0.6 }));
  edges.position.copy(glass.position); g.add(edges);
  if (baseMat) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, bh, d), baseMat); b.position.y = bh / 2; g.add(b); }
  return g;
}

// ---------- skies ----------
/** Night sky with stars, constellation grid and a moon (for observatory domes / windows). */
const skyCache = new Map();
export function nightSkyTexture({ w = 2048, h = 1024, moon = true, planet = false, tint = '#0b1630' } = {}) {
  const key = [w, h, moon, planet, tint].join('|');
  if (skyCache.has(key)) return skyCache.get(key);
  const tex = canvasTexture(w, h, (g, W, H) => {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#02040c'); sky.addColorStop(0.6, tint); sky.addColorStop(1, '#1d2b4a');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1400; i++) {
      const x = rnd() * W, y = rnd() * H, r = rnd() < 0.96 ? rnd() * 1.4 + 0.3 : rnd() * 2.6 + 1.2;
      g.fillStyle = `rgba(255,${230 + rnd() * 25 | 0},${200 + rnd() * 55 | 0},${0.5 + rnd() * 0.5})`;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(200,215,255,0.12)'; g.lineWidth = 2;
    for (let x = 0; x <= W; x += W / 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y <= H; y += H / 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    // soft clouds
    for (let i = 0; i < 14; i++) {
      const x = rnd() * W, y = H * (0.45 + rnd() * 0.5), r = 80 + rnd() * 160;
      const cg = g.createRadialGradient(x, y, 0, x, y, r);
      cg.addColorStop(0, 'rgba(120,140,190,0.22)'); cg.addColorStop(1, 'rgba(120,140,190,0)');
      g.fillStyle = cg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    if (moon) {
      const mx = W * 0.68, my = H * 0.3, mr = H * 0.07;
      const halo = g.createRadialGradient(mx, my, mr, mx, my, mr * 4);
      halo.addColorStop(0, 'rgba(255,250,230,0.5)'); halo.addColorStop(1, 'rgba(255,250,230,0)');
      g.fillStyle = halo; g.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
      g.fillStyle = '#fbf6e6'; g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(180,170,150,0.35)';
      for (const [dx, dy, rr] of [[-0.3, -0.2, 0.22], [0.25, 0.1, 0.16], [-0.05, 0.35, 0.12]]) { g.beginPath(); g.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, Math.PI * 2); g.fill(); }
    }
    if (planet) {
      const px = W * 0.3, py = H * 0.62, pr = H * 0.22;
      const pg = g.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
      pg.addColorStop(0, '#c9a8ff'); pg.addColorStop(0.6, '#5a3d9a'); pg.addColorStop(1, '#140b2a');
      g.fillStyle = pg; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(220,200,255,0.55)'; g.lineWidth = 6;
      g.beginPath(); g.ellipse(px, py, pr * 1.7, pr * 0.32, -0.25, 0, Math.PI * 2); g.stroke();
    }
  });
  skyCache.set(key, tex);
  return tex;
}

/** Coffered wooden ceiling texture. */
const cofferCache = new Map();
export function cofferTexture(rx, ry) {
  const key = `${rx},${ry}`;
  if (cofferCache.has(key)) return cofferCache.get(key);
  const tex = canvasTexture(256, 256, (g, W) => {
    g.fillStyle = '#5a3a22'; g.fillRect(0, 0, W, W);
    g.fillStyle = '#3a2414'; g.fillRect(0, 0, W, 22); g.fillRect(0, 0, 22, W);
    g.fillStyle = '#6e4a2c'; g.fillRect(40, 40, W - 58, W - 58);
    g.strokeStyle = '#2a190d'; g.lineWidth = 4; g.strokeRect(40, 40, W - 58, W - 58);
    g.globalAlpha = 0.08; g.fillStyle = '#000';
    for (let y = 0; y < W; y += 5) g.fillRect(0, y, W, 2);
  }, { repeat: [rx, ry] });
  cofferCache.set(key, tex);
  return tex;
}

// ---------- picture light ----------
let washTex = null;
/**
 * Museum picture light: a brass bar lamp on an arm that throws a soft fan of warm light DOWN the wall
 * (fake light: an additive gradient on the wall, no real light cost). Faces +z; origin = lamp height on the wall.
 */
export function pictureLight(width = 1.6, { color = 0xffd9a0, drop = 2.3, strength = 0.55 } = {}) {
  washTex ??= canvasTexture(128, 256, (g, W, H) => {
    const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = y / H, u = (x / W - 0.5) * 2;
      const spread = 0.35 + 0.65 * v;                       // the fan widens as it goes down
      const across = Math.max(0, 1 - (u / spread) ** 2);
      const a = Math.pow(1 - v, 1.6) * across * (0.6 + 0.4 * Math.exp(-v * 6));
      const i = (y * W + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.round(a * 255);
    }
    g.putImageData(img, 0, 0);
  });
  const g = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 6), brassMat); arm.rotation.x = Math.PI / 2 - 0.5; arm.position.set(0, 0.07, 0.14); g.add(arm);
  const mount = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.03), brassMat); mount.position.set(0, 0, 0.015); g.add(mount);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, width * 0.7, 12, 1, false, 0, Math.PI), brassMat);
  shade.rotation.z = Math.PI / 2; shade.rotation.y = 0; shade.position.set(0, 0.16, 0.28); g.add(shade);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(width * 0.66, 0.012, 0.04), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  bulb.position.set(0, 0.13, 0.28); g.add(bulb);
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.3, drop), new THREE.MeshBasicMaterial({ map: washTex, color, transparent: true, opacity: strength, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  wash.position.set(0, 0.12 - drop / 2, 0.012); g.add(wash);
  const halo = glowSprite(color, 0.5, 0.35); halo.position.set(0, 0.12, 0.3); g.add(halo);
  return shared(g);
}
