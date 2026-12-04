// OWNER: Person 2 (world).
// Props for the era-3 wing (2026–2035, SCENARIO): a dark, dusty archive of the near future.
// Everything is drawn in code (no files). Objects are generic depictions of kinds of devices
// (foldable phone, VR headset, delivery drone...), never real brands or claimed events.
// Animated props carry userData.tick(t, dt) and are picked up by the museum's update loop.
import * as THREE from 'three';
import { canvasTexture, glowSprite } from './fx.js';

export const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
export function boxAt(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }
export function cylAt(g, rt, rb, h, mat, x, y, z, seg = 16) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); g.add(m); return m; }
export function put(g, obj, x, y, z, rotY = 0) { obj.position.set(x, y, z); obj.rotation.y = rotY; g.add(obj); return obj; }

let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

/** 0..1 brightness of an old light at time t. mode: steady | dying | dead. */
export function flickerLevel(t, sd, mode) {
  if (mode === 'steady') return hash(Math.floor(t * 10) + sd * 91) < 0.012 ? 0.3 : 1;
  if (mode === 'dying') {
    if (hash(Math.floor(t * 0.6) + sd) > 0.5) return 0.95 + 0.05 * Math.sin(t * 50);
    return hash(Math.floor(t * 15) + sd * 13) < 0.5 ? 0.06 : 1;
  }
  return hash(Math.floor(t * 9) + sd * 7) < 0.025 ? 0.55 : 0.03; // dead (rare blips)
}

// ---------- materials & textures ----------
export const mats = () => ({
  steel: std(0x3a3f42, { metalness: 0.75, roughness: 0.5 }),
  darkSteel: std(0x1c2022, { metalness: 0.7, roughness: 0.55 }),
  rust: std(0x5a3622, { metalness: 0.4, roughness: 0.85 }),
  plastic: std(0xd8dcd8, { roughness: 0.45 }),
  greyPlastic: std(0x55595a, { roughness: 0.5 }),
  black: std(0x0f1112, { roughness: 0.35, metalness: 0.2 }),
  rubber: std(0x111111, { roughness: 0.9 }),
  cardboard: std(0x7a5a3a, { roughness: 0.95 }),
  hazard: std(0xffffff, { map: hazardTex(), roughness: 0.7 }),
  cable: std(0x101010, { roughness: 0.7 }),
});

export function hazardTex() {
  const t = canvasTexture(256, 64, (c, W, H) => {
    c.fillStyle = '#c99a14'; c.fillRect(0, 0, W, H); c.fillStyle = '#141414';
    for (let x = -64; x < W + 64; x += 48) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 24, 0); c.lineTo(x - 8, H); c.lineTo(x - 32, H); c.fill(); }
    c.globalAlpha = 0.35; for (let i = 0; i < 400; i++) { c.fillStyle = Math.random() < 0.5 ? '#000' : '#6a5a3a'; c.fillRect(Math.random() * W, Math.random() * H, 3, 2); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Transparent decal of water stains / drips running down from the top. */
export function grimeTex() {
  return canvasTexture(256, 512, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * W, len = H * (0.2 + Math.random() * 0.75), w = 2 + Math.random() * 9;
      const gr = c.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, 'rgba(10,12,10,0.55)'); gr.addColorStop(1, 'rgba(10,12,10,0)');
      c.fillStyle = gr; c.fillRect(x, 0, w, len);
    }
    for (let i = 0; i < 8; i++) {
      const r = c.createRadialGradient(Math.random() * W, Math.random() * H, 2, Math.random() * W, Math.random() * H, 60 + Math.random() * 60);
      r.addColorStop(0, 'rgba(30,26,18,0.35)'); r.addColorStop(1, 'rgba(30,26,18,0)');
      c.fillStyle = r; c.fillRect(0, 0, W, H);
    }
  });
}
export function grimeDecal(w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: grimeTex(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  return m;
}

/** Stencil label (amber on near-black), w x h. Faces +z. */
export function stencil(text, w, h, { color = '#d9a441', bg = '#0d0f0e', font = '700', border = true } = {}) {
  const tex = canvasTexture(512, Math.max(32, Math.round(512 * h / w)), (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    if (border) { c.strokeStyle = color; c.lineWidth = 3; c.strokeRect(5, 5, W - 10, H - 10); }
    c.fillStyle = color; c.font = `${font} ${Math.round(H * 0.5)}px ui-monospace, Consolas, 'Courier New', monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, W / 2, H / 2 + 2, W - 24);
    c.globalAlpha = 0.25; for (let i = 0; i < 300; i++) { c.fillStyle = '#000'; c.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 4, 1 + Math.random() * 2); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xbbbbbb }));
  return m;
}

// ---------- screens ----------
/** Screen textures: static | nosignal | chat | wave | bars | map. Animated via tick. */
export function screenMaterial(kind, accent = '#4fe0a8') {
  let tex, tick = null;
  if (kind === 'static') {
    tex = canvasTexture(128, 128, (c, W, H) => { const img = c.createImageData(W, H); for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 200 | 0; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; } c.putImageData(img, 0, 0); });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(0.5, 0.5);
    let last = 0; tick = (t) => { if (t - last > 0.05) { last = t; tex.offset.set(Math.random(), Math.random()); } };
  } else if (kind === 'nosignal') {
    tex = canvasTexture(256, 160, (c, W, H) => {
      const cols = ['#bfbfbf', '#bfbf00', '#00bfbf', '#00bf00', '#bf00bf', '#bf0000', '#0000bf'];
      cols.forEach((col, i) => { c.fillStyle = col; c.fillRect(i * W / 7, 0, W / 7 + 1, H * 0.72); });
      c.fillStyle = '#101010'; c.fillRect(0, H * 0.72, W, H);
      c.fillStyle = '#000a'; c.fillRect(W * 0.2, H * 0.36, W * 0.6, 34);
      c.fillStyle = '#fff'; c.font = '700 22px ui-monospace, monospace'; c.textAlign = 'center'; c.fillText('NO SIGNAL', W / 2, H * 0.36 + 24);
    });
  } else if (kind === 'chat') {
    tex = canvasTexture(256, 192, (c, W, H) => {
      c.fillStyle = '#0a0f0e'; c.fillRect(0, 0, W, H);
      c.fillStyle = accent; c.font = '700 13px ui-monospace, monospace'; c.fillText('ASSISTANT · OFFLINE', 10, 18);
      c.fillStyle = accent + '44'; c.fillRect(0, 26, W, 1);
      let y = 36;
      for (let i = 0; i < 6; i++) {
        const me = i % 2 === 1, w = 60 + Math.random() * 120;
        c.fillStyle = me ? '#2a3a46' : '#163a30';
        c.fillRect(me ? W - w - 10 : 10, y, w, 20); c.fillStyle = me ? '#9ab3c0' : accent;
        for (let k = 0; k < 3; k++) c.fillRect((me ? W - w - 4 : 16) + k * (w / 3.2), y + 8, w / 4, 4);
        y += 26;
      }
    });
    const base = tex; let last = 0; tick = (t) => { if (t - last > 0.6) { last = t; base.offset.y = hash(Math.floor(t)) < 0.15 ? 0.01 : 0; } };
  } else if (kind === 'wave') {
    tex = canvasTexture(512, 128, (c, W, H) => {
      c.fillStyle = '#04100d'; c.fillRect(0, 0, W, H); c.strokeStyle = accent + '33';
      for (let x = 0; x < W; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
      for (let k = 0; k < 2; k++) { c.strokeStyle = k ? '#ffb35c' : accent; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= W; x += 4) c.lineTo(x, H / 2 + Math.sin(x * (0.03 + k * 0.02)) * H * 0.3 * Math.sin(x * 0.006 + k)); c.stroke(); }
    });
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(0.5, 1);
    tick = (t) => { tex.offset.x = (t * 0.04) % 1; };
  } else if (kind === 'bars') {
    tex = canvasTexture(256, 160, (c, W, H) => {
      c.fillStyle = '#0a0c10'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 16; i++) { const h = 20 + Math.random() * (H - 40); c.fillStyle = i % 5 === 0 ? '#ff6a4a' : '#5ab0ff'; c.fillRect(10 + i * 15, H - 10 - h, 10, h); }
    });
  } else { // map: abstract heat map
    tex = canvasTexture(256, 160, (c, W, H) => {
      for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) {
        const v = Math.sin(x * 0.04 + Math.sin(y * 0.05) * 2) * 0.5 + 0.5 - Math.abs(y - H / 2) / H;
        c.fillStyle = `hsl(${220 - v * 220}, 80%, ${25 + v * 25}%)`; c.fillRect(x, y, 4, 4);
      }
    });
  }
  const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0x9a9a9a });
  return { mat: m, tick };
}

/** Old flat monitor (bezel + screen), faces +z. kind: see screenMaterial. */
export function monitor(w, h, kind, { accent, dead = false, stand = false } = {}) {
  const g = new THREE.Group();
  boxAt(g, w + 0.08, h + 0.08, 0.06, std(0x15181a, { roughness: 0.4, metalness: 0.3 }), 0, 0, 0);
  const s = screenMaterial(kind, accent);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), dead ? std(0x050607, { roughness: 0.15, metalness: 0.5 }) : s.mat);
  scr.position.z = 0.032; g.add(scr);
  if (!dead && s.tick) scr.userData.tick = s.tick;
  if (!dead && hash(w * 13 + h) < 0.4) { // a crack
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: crackTex(), transparent: true, depthWrite: false }));
    crack.position.z = 0.034; g.add(crack);
  }
  if (stand) { boxAt(g, 0.06, 0.3, 0.06, std(0x15181a), 0, -h / 2 - 0.15, -0.05); boxAt(g, 0.4, 0.03, 0.25, std(0x15181a), 0, -h / 2 - 0.3, -0.05); }
  return g;
}
function crackTex() {
  return canvasTexture(256, 256, (c, W, H) => {
    c.strokeStyle = 'rgba(230,240,240,0.55)'; c.lineWidth = 1.2;
    const ox = W * (0.3 + Math.random() * 0.4), oy = H * (0.3 + Math.random() * 0.4);
    for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(ox, oy); let x = ox, y = oy; const a = Math.random() * 7; for (let k = 0; k < 6; k++) { x += Math.cos(a + (Math.random() - 0.5)) * 22; y += Math.sin(a + (Math.random() - 0.5)) * 22; c.lineTo(x, y); } c.stroke(); }
  });
}

// ---------- lights ----------
/** Fluorescent fixture hanging `drop` below its origin (the ceiling point). Faces down. */
export function tubeFixture(len, mode, sd, { drop = 0.5, color = 0xdff5ff } = {}) {
  const g = new THREE.Group();
  const m = mats();
  for (const x of [-len / 2 + 0.2, len / 2 - 0.2]) cylAt(g, 0.006, 0.006, drop, m.cable, x, -drop / 2, 0, 4);
  boxAt(g, len, 0.08, 0.26, m.steel, 0, -drop, 0);
  const base = new THREE.Color(color);
  const tm = basic(color);
  for (const z of [-0.06, 0.06]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len - 0.1, 8), tm); t.rotation.z = Math.PI / 2; t.position.set(0, -drop - 0.06, z); g.add(t); }
  const halo = glowSprite(color, len * 1.2, 0.18); halo.position.y = -drop - 0.12; g.add(halo);
  g.userData.level = 1;
  g.userData.tick = (t) => {
    const v = flickerLevel(t, sd, mode); g.userData.level = v;
    tm.color.copy(base).multiplyScalar(0.15 + 0.85 * v); halo.visible = v > 0.5;
  };
  return g;
}

/** Fake volumetric light cone, origin at its top. */
export function lightShaft(rTop, rBottom, h, color = 0xcfeee8, opacity = 0.07) {
  const tex = canvasTexture(4, 128, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); c.fillStyle = gr; c.fillRect(0, 0, W, H); });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, 24, 1, true), new THREE.MeshBasicMaterial({ color, map: tex, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  m.position.y = -h / 2;
  const g = new THREE.Group(); g.add(m); g.userData.mat = m.material; g.userData.base = opacity;
  return g;
}

/** Rotating amber warning beacon. */
export function beacon(color = 0xffa020) {
  const g = new THREE.Group();
  cylAt(g, 0.12, 0.14, 0.08, std(0x222222), 0, 0, 0);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), basic(color, { transparent: true, opacity: 0.85 })); dome.position.y = 0.04; g.add(dome);
  const rot = new THREE.Group(); rot.position.y = 0.09; g.add(rot);
  for (const s of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.2, 16, 1, true), basic(color, { transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.rotation.z = s * Math.PI / 2; beam.position.x = s * 1.1; rot.add(beam);
  }
  const halo = glowSprite(color, 0.7, 0.6); halo.position.y = 0.09; g.add(halo);
  rot.userData.spin = 3.2;
  g.userData.tick = (t) => { halo.material.opacity; halo.scale.setScalar(0.5 + 0.3 * Math.abs(Math.sin(t * 3.2))); };
  return g;
}

// ---------- cables, trays, ducts ----------
/** Sagging cable between two points. */
export function sagCable(a, b, sag = 0.6, r = 0.018, color = 0x0f0f0f) {
  const pts = [];
  for (let i = 0; i <= 16; i++) { const u = i / 16; const p = new THREE.Vector3().lerpVectors(a, b, u); p.y -= sag * 4 * u * (1 - u); pts.push(p); }
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 5), std(color, { roughness: 0.7 }));
}

/** Cable tray along z (length len), hung from the ceiling `drop` above its origin. */
export function cableTray(len, drop = 0.4) {
  const g = new THREE.Group(), m = mats();
  boxAt(g, 0.5, 0.02, len, m.steel, 0, 0, 0);
  for (const s of [-1, 1]) boxAt(g, 0.02, 0.1, len, m.steel, s * 0.25, 0.05, 0);
  for (let z = -len / 2 + 1; z < len / 2; z += 3) { cylAt(g, 0.01, 0.01, drop, m.steel, -0.2, drop / 2, z, 4); cylAt(g, 0.01, 0.01, drop, m.steel, 0.2, drop / 2, z, 4); }
  const cols = [0x111111, 0x1a1a1a, 0x4a1010, 0x0f2a4a, 0x2a2a10];
  for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 6), std(cols[i])); c.rotation.x = Math.PI / 2; c.position.set(-0.18 + i * 0.09, 0.04 + (i % 2) * 0.03, 0); g.add(c); }
  return g;
}

/** Big ribbed ventilation duct along z. */
export function duct(len, r = 0.35) {
  const g = new THREE.Group(), mat = std(0x6a6f70, { metalness: 0.8, roughness: 0.45 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20, 1, true), mat); body.rotation.x = Math.PI / 2; g.add(body);
  for (let z = -len / 2; z <= len / 2; z += 1.2) { const rib = new THREE.Mesh(new THREE.TorusGeometry(r + 0.01, 0.025, 6, 24), mat); rib.position.z = z; g.add(rib); }
  return g;
}

/** Loose live cable end that throws sparks now and then. Origin at the ceiling. */
export function sparkingCable(len, sd) {
  const g = new THREE.Group();
  const cable = sagCable(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.4, -len, 0.2), 0.15, 0.02); g.add(cable);
  const tip = new THREE.Group(); tip.position.set(0.4, -len, 0.2); g.add(tip);
  const flash = glowSprite(0x9ad8ff, 0.9, 0.9); tip.add(flash);
  const n = 14, pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) vel.push(new THREE.Vector3());
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffd27a, size: 0.05, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  tip.add(pts);
  let burst = -10, lastSlot = -1;
  g.userData.tick = (t, dt = 0.016) => {
    const slot = Math.floor(t * 1.3);
    if (slot !== lastSlot) { lastSlot = slot; if (hash(slot + sd * 31) < 0.28) { burst = t; for (let i = 0; i < n; i++) { pos[i * 3] = pos[i * 3 + 1] = pos[i * 3 + 2] = 0; vel[i].set((Math.random() - 0.5) * 2, Math.random() * 1.2, (Math.random() - 0.5) * 2); } } }
    const age = t - burst;
    flash.visible = age < 0.12 || (age < 0.3 && Math.sin(t * 90) > 0);
    pts.visible = age < 1.0;
    if (pts.visible) {
      for (let i = 0; i < n; i++) { vel[i].y -= 6 * dt; pos[i * 3] += vel[i].x * dt; pos[i * 3 + 1] += vel[i].y * dt; pos[i * 3 + 2] += vel[i].z * dt; }
      pg.attributes.position.needsUpdate = true; pts.material.opacity = 1 - age;
    }
  };
  return g;
}

/** Drifting dust motes filling a box (min/max corners). */
export function dustMotes(min, max, n = 500, color = 0xd8e0d8) {
  const pos = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = min.x + Math.random() * (max.x - min.x); pos[i * 3 + 1] = min.y + Math.random() * (max.y - min.y); pos[i * 3 + 2] = min.z + Math.random() * (max.z - min.z); ph[i] = Math.random() * 10; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = canvasTexture(32, 32, (c, W) => { const r = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, W, W); });
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.05, map: dot, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const h = max.y - min.y;
  pts.userData.tick = (t, dt = 0.016) => {
    for (let i = 0; i < n; i++) {
      const k = i * 3, p = ph[i];
      pos[k] += Math.sin(t * 0.3 + p) * 0.06 * dt; pos[k + 2] += Math.cos(t * 0.25 + p * 1.3) * 0.06 * dt; pos[k + 1] -= 0.03 * dt;
      if (pos[k + 1] < min.y) pos[k + 1] += h;
    }
    geo.attributes.position.needsUpdate = true;
  };
  pts.frustumCulled = false;
  return pts;
}

/** Ceiling drip into a dark puddle, with a ripple. Origin on the floor. */
export function puddleWithDrip(ceilY, sd = 1) {
  const g = new THREE.Group();
  const shape = new THREE.Shape(); for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2, r = 1 + 0.25 * Math.sin(a * 3 + sd) + 0.15 * Math.sin(a * 5); i ? shape.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.7) : shape.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.7); }
  const pud = new THREE.Mesh(new THREE.ShapeGeometry(shape), std(0x06090a, { roughness: 0.04, metalness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  pud.rotation.x = -Math.PI / 2; pud.position.y = 0.006; g.add(pud);
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), basic(0xbfe8ff, { transparent: true, opacity: 0.8 })); g.add(drop);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.1, 32), basic(0xcfefff, { transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; g.add(ring);
  const period = 2.4;
  g.userData.tick = (t) => {
    const u = ((t + sd) % period) / period, fall = 0.55; // falls during the first 55% of the cycle
    if (u < fall) { const k = u / fall; drop.visible = true; drop.position.y = ceilY - ceilY * k * k; ring.visible = false; }
    else { drop.visible = false; const k = (u - fall) / (1 - fall); ring.visible = true; ring.scale.setScalar(1 + k * 6); ring.material.opacity = 0.5 * (1 - k); }
  };
  return g;
}

// ---------- devices ----------
/** Generic multirotor (n rotors). Rotors spin via tick. */
export function multirotor(n = 6, scale = 1, { accent = 0x4fe0a8, body = 0xd8dcd8 } = {}) {
  const g = new THREE.Group(), m = mats();
  const bodyMat = std(body, { roughness: 0.4 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.12, n * 2), bodyMat); g.add(hub);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), bodyMat); dome.position.y = 0.06; g.add(dome);
  const rotors = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, R = 0.62;
    const arm = boxAt(g, 0.05, 0.04, R, m.darkSteel, Math.cos(a) * R / 2, 0, Math.sin(a) * R / 2); arm.rotation.y = -a + Math.PI / 2;
    cylAt(g, 0.05, 0.05, 0.08, m.black, Math.cos(a) * R, 0.03, Math.sin(a) * R, 10);
    const rot = new THREE.Group(); rot.position.set(Math.cos(a) * R, 0.08, Math.sin(a) * R); g.add(rot);
    for (const s of [0, Math.PI]) { const b = boxAt(rot, 0.34, 0.006, 0.04, m.black, 0, 0, 0); b.rotation.y = s; b.position.x = Math.cos(s) * 0.0; }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false })); disc.rotation.x = -Math.PI / 2; rot.add(disc);
    rotors.push(rot);
  }
  for (const s of [-1, 1]) { const leg = boxAt(g, 0.02, 0.25, 0.02, m.darkSteel, s * 0.15, -0.16, 0); leg.rotation.z = s * 0.25; boxAt(g, 0.02, 0.02, 0.4, m.darkSteel, s * 0.19, -0.28, 0); }
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), basic(accent)); eye.position.set(0, -0.03, 0.25); g.add(eye);
  g.userData.rotors = rotors;
  g.scale.setScalar(scale);
  return g;
}

/** Delivery hexacopter with a parcel, hung on a cable from `len` above. Sways slowly. */
export function hangingDeliveryDrone(len, { slow = false } = {}) {
  const g = new THREE.Group();
  const d = multirotor(6, 1.3, { accent: 0xff6a4a }); g.add(d);
  const parcel = boxAt(d, 0.4, 0.3, 0.4, std(0x8a6a44, { roughness: 0.95 }), 0, -0.55, 0);
  boxAt(parcel, 0.41, 0.05, 0.08, std(0xd9c9a0), 0, 0.05, 0);
  for (const [x, z] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) cylAt(d, 0.004, 0.004, 0.3, std(0x222222), x, -0.25, z, 4);
  const cable = cylAt(g, 0.008, 0.008, len, std(0x111111), 0, len / 2 + 0.1, 0, 4);
  const sd = rnd() * 10;
  g.userData.tick = (t) => {
    d.rotation.z = Math.sin(t * 0.5 + sd) * 0.05; d.rotation.x = Math.cos(t * 0.4 + sd) * 0.04; d.rotation.y = Math.sin(t * 0.1 + sd) * 0.4;
    for (const r of d.userData.rotors) r.rotation.y += slow ? 0.01 : 0.02;
  };
  void cable;
  return g;
}

/** Thin foldable phone, open at `fold` radians (0 = flat). Screen faces +z. */
export function foldablePhone(fold = 0.5, { lit = true, accent = 0x4fe0a8 } = {}) {
  const g = new THREE.Group(), body = std(0x1b1e22, { metalness: 0.6, roughness: 0.3 });
  const scrMat = lit ? basic(new THREE.Color(accent).multiplyScalar(0.5).getHex()) : std(0x050607, { roughness: 0.1, metalness: 0.5 });
  for (const s of [-1, 1]) {
    const half = new THREE.Group(); half.rotation.y = -s * fold / 2; g.add(half);
    boxAt(half, 0.07, 0.15, 0.006, body, s * 0.036, 0, 0);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.064, 0.142), scrMat); sc.position.set(s * 0.036, 0, 0.0035); half.add(sc);
  }
  return g;
}

/** VR headset: visor, foam, strap. Faces +z (lenses toward -z). */
export function vrHeadset(color = 0xe8e8e4) {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.09), std(color, { roughness: 0.35 })); g.add(shell);
  const front = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.01), std(0x111111, { roughness: 0.1, metalness: 0.4 })); front.position.z = 0.047; g.add(front);
  for (const s of [-1, 1]) cylAt(front, 0.012, 0.012, 0.01, basic(0x223040), s * 0.06, 0.02, 0.006, 8).rotation.x = Math.PI / 2;
  const foam = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.02), std(0x2a2a2a, { roughness: 1 })); foam.position.z = -0.055; g.add(foam);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 24, Math.PI), std(0x222222)); strap.rotation.set(0, Math.PI / 2, Math.PI / 2); strap.position.z = -0.12; strap.rotation.order = 'YXZ'; strap.rotation.set(Math.PI / 2, 0, 0); strap.scale.set(1, 1.3, 1); g.add(strap);
  return g;
}

export function smartGlasses() {
  const g = new THREE.Group(), frame = std(0x151515, { roughness: 0.3 });
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 20), frame); rim.position.x = s * 0.04; g.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), new THREE.MeshStandardMaterial({ color: 0x1a3a40, transparent: true, opacity: 0.6, roughness: 0.05 })); lens.position.x = s * 0.04; g.add(lens);
    const arm = boxAt(g, 0.004, 0.006, 0.13, frame, s * 0.072, 0, -0.065); arm.rotation.y = s * 0.08;
  }
  boxAt(g, 0.02, 0.005, 0.005, frame, 0, 0.005, 0);
  const pix = new THREE.Mesh(new THREE.PlaneGeometry(0.014, 0.008), basic(0x4fe0a8)); pix.position.set(0.05, 0.01, 0.001); g.add(pix);
  return g;
}

export function smartSpeaker() {
  const g = new THREE.Group();
  const mesh = canvasTexture(64, 128, (c, W, H) => { c.fillStyle = '#5a5d60'; c.fillRect(0, 0, W, H); c.fillStyle = '#2a2c2e'; for (let y = 2; y < H; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < W; x += 4) c.fillRect(x, y, 2, 2); });
  mesh.wrapS = THREE.RepeatWrapping; mesh.repeat.set(4, 1);
  cylAt(g, 0.06, 0.065, 0.16, std(0xffffff, { map: mesh, roughness: 0.9 }), 0, 0.08, 0, 24);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 6, 32), basic(0x4ad8ff)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.162; g.add(ring);
  ring.userData.tick = (t) => { ring.visible = Math.sin(t * 2.2) > 0.2; };
  cylAt(g, 0.058, 0.058, 0.004, std(0x222222), 0, 0.161, 0, 24);
  return g;
}

export function smartwatch() {
  const g = new THREE.Group();
  boxAt(g, 0.04, 0.048, 0.012, std(0x222222, { metalness: 0.7, roughness: 0.3 }), 0, 0, 0);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.04), basic(0x163a30)); sc.position.z = 0.0065; g.add(sc);
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 4, 16, Math.PI), std(0x3a3f44, { roughness: 0.8 })); b.position.y = s * 0.024; b.rotation.set(Math.PI / 2, 0, s > 0 ? 0 : Math.PI); b.scale.set(0.6, 1, 1); g.add(b); }
  return g;
}

export function earbudsCase() {
  const g = new THREE.Group(), w = std(0xf2f2ee, { roughness: 0.3 });
  const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.03, 6, 12), w); c.rotation.z = Math.PI / 2; c.scale.set(1, 1, 0.55); c.position.y = 0.022; g.add(c);
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), w); b.position.set(s * 0.05, 0.012, 0.02); g.add(b); }
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.003, 6, 4), basic(0x4aff8a)); led.position.set(0, 0.025, 0.014); g.add(led);
  return g;
}

/** Glass case on a worn plinth with a device inside and a stencil tag. Faces +z. */
export function dustyCase(item, tag, { itemY = 1.12, itemScale = 3 } = {}) {
  const g = new THREE.Group(), m = mats();
  boxAt(g, 0.9, 1.0, 0.7, m.darkSteel, 0, 0.5, 0);
  boxAt(g, 0.92, 0.04, 0.72, m.steel, 0, 1.02, 0);
  boxAt(g, 0.92, 0.08, 0.72, m.hazard, 0, 0.04, 0);
  const dust = canvasTexture(128, 128, (c, W, H) => { c.fillStyle = 'rgba(200,200,190,0.10)'; c.fillRect(0, 0, W, H); for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(210,210,200,${Math.random() * 0.25})`; c.fillRect(Math.random() * W, Math.random() * H, 2, 2); } c.clearRect(20, 40, 60, 14); });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.6, 0.64), new THREE.MeshStandardMaterial({ map: dust, transparent: true, opacity: 0.55, roughness: 0.2, metalness: 0.1, depthWrite: false }));
  glass.position.y = 1.34; g.add(glass);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.84, 0.6, 0.64)), new THREE.LineBasicMaterial({ color: 0x6a7a78 })); edges.position.y = 1.34; g.add(edges);
  item.scale.setScalar(itemScale); item.position.y = itemY; g.add(item);
  item.userData.spin = item.userData.spin ?? 0.25;
  const tg = stencil(tag, 0.8, 0.12); tg.position.set(0, 0.85, 0.352); g.add(tg);
  const pin = glowSprite(0x9ad8d0, 0.8, 0.12); pin.position.y = 1.45; g.add(pin);
  return g;
}

/** Deactivated humanoid robot, head bowed, one eye blinking. Stands on y=0, faces +z. */
export function dormantHumanoid() {
  const g = new THREE.Group();
  const shell = std(0xc8ccc8, { roughness: 0.55, metalness: 0.2 }), joint = std(0x1c1f22, { metalness: 0.6, roughness: 0.4 });
  const dustTop = std(0xa8a49a, { roughness: 1 });
  // legs
  for (const s of [-1, 1]) {
    cylAt(g, 0.07, 0.06, 0.45, shell, s * 0.12, 0.3, 0.02, 12);
    cylAt(g, 0.06, 0.06, 0.05, joint, s * 0.12, 0.55, 0.02, 12);
    cylAt(g, 0.08, 0.07, 0.42, shell, s * 0.12, 0.78, 0, 12);
    boxAt(g, 0.12, 0.06, 0.22, joint, s * 0.12, 0.03, 0.05);
  }
  boxAt(g, 0.38, 0.14, 0.22, joint, 0, 1.03, 0);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.32, 6, 16), shell); torso.position.set(0, 1.36, 0); torso.scale.set(1.05, 1, 0.7); g.add(torso);
  const chest = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.05), basic(0x0e2a24)); chest.position.set(0, 1.45, 0.145); g.add(chest);
  const chestLed = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.03), basic(0xff4a3a)); chestLed.position.set(0.05, 1.45, 0.147); g.add(chestLed);
  // arms hanging
  for (const s of [-1, 1]) {
    cylAt(g, 0.06, 0.06, 0.08, joint, s * 0.29, 1.58, 0, 12).rotation.z = Math.PI / 2;
    const up = cylAt(g, 0.055, 0.05, 0.36, shell, s * 0.31, 1.36, 0.02, 12); up.rotation.z = s * 0.06;
    const lo = cylAt(g, 0.05, 0.045, 0.34, shell, s * 0.33, 1.02, 0.07, 12); lo.rotation.x = -0.25;
    const hand = boxAt(g, 0.06, 0.12, 0.08, joint, s * 0.335, 0.8, 0.12); hand.rotation.x = -0.25;
  }
  // head bowed
  const neck = new THREE.Group(); neck.position.set(0, 1.7, 0.02); g.add(neck);
  cylAt(neck, 0.04, 0.05, 0.08, joint, 0, 0.02, 0, 10);
  const head = new THREE.Group(); head.position.y = 0.14; head.rotation.x = 0.5; head.rotation.z = 0.08; neck.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), shell); skull.scale.set(1, 1.1, 1); head.add(skull);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.131, 20, 8, -0.9, 1.8, 1.2, 0.6), std(0x050607, { roughness: 0.05, metalness: 0.8 })); visor.rotation.y = 0; head.add(visor);
  const eyeL = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), basic(0x4fe0a8)); eyeL.position.set(-0.04, 0.0, 0.132); head.add(eyeL);
  const eyeR = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), basic(0x0a1a16)); eyeR.position.set(0.04, 0.0, 0.132); head.add(eyeR);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.131, 16, 6, 0, Math.PI * 2, 0, 0.6), dustTop); head.add(top);
  const glow = glowSprite(0x4fe0a8, 0.25, 0.7); glow.position.set(-0.04, 0, 0.14); head.add(glow);
  g.userData.tick = (t) => {
    const on = hash(Math.floor(t * 3)) < 0.22; eyeL.visible = glow.visible = on || Math.sin(t * 0.7) > 0.97;
    chestLed.visible = Math.sin(t * 1.1) > 0.6;
    head.rotation.x = 0.5 + (hash(Math.floor(t / 9)) < 0.3 ? Math.max(0, Math.sin((t % 9) * 0.8)) * -0.12 : 0); // occasional twitch
  };
  return g;
}

/** Hanging "notification cloud": dozens of phones on threads, screens lighting up at random. */
export function phoneCloud(radius = 1.8, n = 34, threadTop = 1.6) {
  const g = new THREE.Group();
  const on = [basic(0x3ac89a), basic(0xd8a040), basic(0x4a8ad8)], off = std(0x050607, { roughness: 0.1, metalness: 0.5 });
  const body = std(0x1b1e22, { metalness: 0.6, roughness: 0.3 }), thread = new THREE.MeshBasicMaterial({ color: 0x777777, transparent: true, opacity: 0.35 });
  const screens = [];
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * radius, y = -rnd() * 1.4;
    const p = new THREE.Group(); p.position.set(Math.cos(a) * r, y, Math.sin(a) * r); p.rotation.y = rnd() * Math.PI * 2; p.rotation.z = (rnd() - 0.5) * 0.4; p.scale.setScalar(1.8);
    const fold = rnd() < 0.35;
    if (fold) {
      for (const s of [-1, 1]) { const h = new THREE.Group(); h.rotation.y = -s * 0.5; p.add(h); boxAt(h, 0.1, 0.2, 0.008, body, s * 0.05, 0, 0); const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.19), off); sc.position.set(s * 0.05, 0, 0.005); h.add(sc); screens.push(sc); }
    } else {
      boxAt(p, 0.1, 0.2, 0.01, body, 0, 0, 0);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.185), off); sc.position.z = 0.006; p.add(sc); screens.push(sc);
    }
    const len = threadTop - y;
    const th = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, len, 3), thread); th.position.set(p.position.x, y + len / 2 + 0.1, p.position.z); g.add(th);
    g.add(p);
  }
  const ringTop = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.1, 0.03, 6, 48), std(0x222222, { metalness: 0.7 })); ringTop.rotation.x = Math.PI / 2; ringTop.position.y = threadTop + 0.1; g.add(ringTop);
  const halo = glowSprite(0x4fe0a8, radius * 2.6, 0.14); halo.position.y = -0.7; g.add(halo);
  g.userData.spin = 0.04;
  g.userData.tick = (t) => {
    screens.forEach((s, i) => { const k = hash(Math.floor(t * 0.8 + i * 0.37) + i * 17); s.material = k < 0.4 ? on[i % 3] : off; });
  };
  return g;
}

/** Broken neon/holo sign: each letter its own plane; some letters flicker or are dead. Faces +z. */
export function brokenSign(text, letterW, letterH, { color = '#6af2ff', dead = [], dying = [] } = {}) {
  const g = new THREE.Group();
  const chars = [...text], total = chars.length * letterW;
  chars.forEach((ch, i) => {
    if (ch === ' ') return;
    const tex = canvasTexture(64, 96, (c, W, H) => { c.font = `700 ${H * 0.8}px system-ui, 'Segoe UI', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = color; c.shadowBlur = 12; c.fillStyle = color; c.fillText(ch, W / 2, H / 2 + 4); });
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(letterW, letterH), mat); m.position.x = -total / 2 + letterW * (i + 0.5); g.add(m);
    const mode = dead.includes(i) ? 'dead' : dying.includes(i) ? 'dying' : 'steady';
    m.userData.tick = (t) => { const v = flickerLevel(t, i * 3.1, mode); mat.opacity = 0.1 + 0.9 * v; };
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(total + 0.3, letterH + 0.2), std(0x0b0d0e, { roughness: 0.6, metalness: 0.4 })); back.position.z = -0.03; g.add(back);
  const halo = glowSprite(new THREE.Color(color).getHex(), total * 0.9, 0.12); halo.position.z = 0.1; g.add(halo);
  return g;
}

export function eScooter() {
  const g = new THREE.Group(), m = mats();
  boxAt(g, 0.16, 0.05, 0.85, m.darkSteel, 0, 0.12, 0);
  for (const z of [-0.42, 0.42]) { const w = cylAt(g, 0.1, 0.1, 0.05, m.rubber, 0, 0.1, z, 18); w.rotation.z = Math.PI / 2; }
  const stem = cylAt(g, 0.02, 0.02, 1.0, m.steel, 0, 0.62, 0.42, 8); stem.rotation.x = -0.12;
  const bar = cylAt(g, 0.015, 0.015, 0.5, m.black, 0, 1.1, 0.36, 8); bar.rotation.z = Math.PI / 2;
  boxAt(g, 0.08, 0.04, 0.05, basic(0x203028), 0, 1.11, 0.39);
  return g;
}

/** EV charging post with coiled cable and a status LED. Faces +z. */
export function evCharger() {
  const g = new THREE.Group(), m = mats();
  boxAt(g, 0.36, 1.5, 0.22, std(0xd2d6d4, { roughness: 0.5 }), 0, 0.75, 0);
  boxAt(g, 0.38, 0.06, 0.24, std(0x2a2e30), 0, 0.03, 0);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.14), screenMaterial('bars').mat); scr.position.set(0, 1.18, 0.112); g.add(scr);
  const led = boxAt(g, 0.22, 0.02, 0.01, basic(0x4aff8a), 0, 1.36, 0.112);
  led.userData.tick = (t) => { led.material.color.setHex(Math.sin(t * 1.6) > 0 ? 0x4aff8a : 0x0a2a14); };
  boxAt(g, 0.08, 0.16, 0.08, m.black, 0.14, 0.9, 0.14);
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 6, 24), m.black); coil.position.set(-0.05, 0.55, 0.15); g.add(coil);
  const coil2 = coil.clone(); coil2.position.x += 0.04; coil2.rotation.z = 0.2; g.add(coil2);
  return g;
}

/** Six-wheeled sidewalk delivery robot with a flag. Faces +z. */
export function deliveryBot() {
  const g = new THREE.Group(), m = mats();
  const shell = std(0xe8e8e2, { roughness: 0.5 });
  boxAt(g, 0.55, 0.42, 0.7, shell, 0, 0.36, 0);
  boxAt(g, 0.56, 0.06, 0.71, std(0x2a2e30), 0, 0.15, 0);
  const lid = boxAt(g, 0.5, 0.06, 0.6, shell, 0, 0.6, -0.02); lid.rotation.x = -0.1;
  for (const z of [-0.26, 0, 0.26]) for (const s of [-1, 1]) { const w = cylAt(g, 0.08, 0.08, 0.06, m.rubber, s * 0.3, 0.08, z, 14); w.rotation.z = Math.PI / 2; }
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1), basic(0x0b1a18)); face.position.set(0, 0.42, 0.351); g.add(face);
  const eyes = [-0.06, 0.06].map((x) => { const e = new THREE.Mesh(new THREE.CircleGeometry(0.018, 10), basic(0x2a5a52)); e.position.set(x, 0.42, 0.353); g.add(e); return e; });
  cylAt(g, 0.006, 0.006, 0.9, m.black, 0.22, 1.0, -0.28, 4);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.1), std(0xff6a2a, { side: THREE.DoubleSide })); flag.position.set(0.3, 1.38, -0.28); g.add(flag);
  g.userData.tick = (t) => { flag.rotation.y = Math.sin(t * 2) * 0.3; const blink = Math.sin(t * 0.5) > 0.96; eyes.forEach((e) => { e.scale.y = blink ? 0.2 : 1; }); };
  return g;
}

/** 3D printer on its table with a half-finished print. */
export function printerTable() {
  const g = new THREE.Group(), m = mats();
  boxAt(g, 1.2, 0.05, 0.7, m.steel, 0, 0.8, 0);
  for (const [x, z] of [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]]) boxAt(g, 0.04, 0.8, 0.04, m.darkSteel, x, 0.4, z);
  const frame = std(0x2a2e30, { metalness: 0.6 });
  for (const [x, z] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]]) boxAt(g, 0.03, 0.5, 0.03, frame, x, 1.08, z);
  boxAt(g, 0.47, 0.03, 0.43, frame, 0, 1.33, 0);
  boxAt(g, 0.36, 0.015, 0.34, std(0x1a1a1a), 0, 0.88, 0);
  const head = boxAt(g, 0.08, 0.08, 0.06, std(0xff6a2a), 0, 1.2, 0);
  for (let i = 0; i < 10; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.06 + Math.sin(i * 0.4) * 0.015, 0.006, 4, 20), std(0x4fe0a8, { roughness: 0.4 })); r.rotation.x = Math.PI / 2; r.position.y = 0.895 + i * 0.012; g.add(r); }
  const spool = cylAt(g, 0.09, 0.09, 0.06, std(0x4fe0a8), 0.3, 1.45, 0, 16); spool.rotation.z = Math.PI / 2;
  head.userData.tick = (t) => { head.position.x = Math.sin(t * 0.3) * 0.02; };
  return g;
}

/** Mostly-dark server rack: a few amber/green LEDs, cables spilling out. Faces +z. */
export function deadRack() {
  const g = new THREE.Group(), m = mats();
  boxAt(g, 0.7, 2.1, 0.8, std(0x15181a, { metalness: 0.6, roughness: 0.45 }), 0, 1.05, 0);
  const grill = canvasTexture(64, 256, (c, W, H) => { c.fillStyle = '#121416'; c.fillRect(0, 0, W, H); c.fillStyle = '#060707'; for (let y = 4; y < H; y += 6) for (let x = 4; x < W; x += 6) c.fillRect(x, y, 3, 3); });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.96), std(0xffffff, { map: grill, metalness: 0.5, roughness: 0.5 })); face.position.set(0, 1.05, 0.401); g.add(face);
  const leds = [];
  for (let i = 0; i < 9; i++) { const l = boxAt(g, 0.025, 0.015, 0.01, basic(i % 3 ? 0xffa030 : 0x4aff8a), -0.22 + (i % 3) * 0.05, 0.3 + Math.floor(i / 3) * 0.6 + rnd() * 0.3, 0.405); leds.push([l, rnd() * 10]); }
  g.userData.tick = (t) => { for (const [l, p] of leds) l.visible = Math.sin(t * (0.6 + p * 0.3) + p) > 0.3; };
  for (let i = 0; i < 3; i++) { const c = sagCable(new THREE.Vector3(-0.2 + i * 0.15, 2.1, 0.3), new THREE.Vector3(-0.4 + i * 0.3, 0.02, 0.9 + i * 0.2), -0.3, 0.015, [0x101010, 0x0f2a4a, 0x4a1010][i]); g.add(c); }
  return g;
}

/** Stacked archive boxes under a half-pulled tarp. */
export function boxStack() {
  const g = new THREE.Group(), m = mats();
  const label = canvasTexture(128, 128, (c, W, H) => { c.fillStyle = '#7a5a3a'; c.fillRect(0, 0, W, H); c.fillStyle = '#e8e0cc'; c.fillRect(20, 40, 88, 40); c.fillStyle = '#222'; c.font = '700 14px ui-monospace, monospace'; c.textAlign = 'center'; c.fillText('ARCHIVE', W / 2, 58); c.fillText(String(2026 + (Math.random() * 10 | 0)), W / 2, 74); });
  const lm = std(0xffffff, { map: label, roughness: 0.95 });
  const spots = [[0, 0, 0], [0.62, 0, 0.05], [0.3, 0.45, 0.02], [-0.6, 0, -0.1], [-0.3, 0.45, -0.05], [0, 0.9, 0]];
  for (const [x, y, z] of spots) { const b = boxAt(g, 0.58, 0.44, 0.44, [lm, lm, m.cardboard, m.cardboard, lm, lm], x, y + 0.22, z); b.rotation.y = (rnd() - 0.5) * 0.2; }
  const tarp = new THREE.PlaneGeometry(2.0, 1.8, 20, 18); const p = tarp.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 5) * 0.03 + Math.cos(y * 6 + x) * 0.03); }
  tarp.computeVertexNormals();
  const t = new THREE.Mesh(tarp, std(0x2a3a44, { roughness: 0.9, side: THREE.DoubleSide })); t.rotation.x = -1.2; t.position.set(-0.2, 1.05, -0.35); g.add(t);
  return g;
}

/** Yellow wet-floor A-frame. */
export function wetFloorSign() {
  const g = new THREE.Group();
  const tex = canvasTexture(128, 192, (c, W, H) => { c.fillStyle = '#e0b020'; c.fillRect(0, 0, W, H); c.fillStyle = '#111'; c.beginPath(); c.moveTo(W / 2, 30); c.lineTo(W - 20, 110); c.lineTo(20, 110); c.closePath(); c.lineWidth = 6; c.strokeStyle = '#111'; c.stroke(); c.font = '700 50px sans-serif'; c.textAlign = 'center'; c.fillText('!', W / 2, 100); c.font = '700 20px sans-serif'; c.fillText('CAUTION', W / 2, 150); c.fillText('WET FLOOR', W / 2, 174); });
  const mat = std(0xffffff, { map: tex, side: THREE.DoubleSide, roughness: 0.5 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.6), mat); p.position.set(0, 0.29, s * 0.08); p.rotation.x = s * 0.27; p.rotation.y = s > 0 ? 0 : Math.PI; g.add(p); }
  return g;
}

/** Equirectangular "ocean heat" map: artistic, warm at the equator, ice at the poles. */
export function heatGlobeTexture() {
  return canvasTexture(1024, 512, (c, W, H) => {
    const img = c.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const lat = Math.abs(y / H - 0.5) * 2, u = x / W * Math.PI * 2;
      const n = Math.sin(u * 3 + y * 0.03) * 0.5 + Math.sin(u * 7 - y * 0.05) * 0.25 + Math.sin(u * 13 + y * 0.09) * 0.12;
      const land = Math.sin(u * 2 + 1.3) * Math.cos(y * 0.018 + 0.6) + Math.sin(u * 5 - 0.4 + y * 0.01) * 0.45 + Math.cos(u * 3 + y * 0.03) * 0.3 + Math.sin(u * 11 + y * 0.05) * 0.12 > 0.55 && lat < 0.82;
      let r, g, b;
      if (lat > 0.85 + n * 0.05) { r = g = b = 220; }
      else if (land) { r = 38; g = 40; b = 38; }
      else { const v = Math.max(0, Math.min(1, 0.85 - lat * 1.5 + n * 0.3)); r = 20 + v * 200; g = 50 + (1 - Math.abs(v - 0.5) * 2) * 90; b = 150 - v * 120; }
      const i = (y * W + x) * 4; img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    c.strokeStyle = 'rgba(255,255,255,0.12)'; for (let x = 0; x < W; x += W / 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y < H; y += H / 12) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  });
}

/** Small boxy Earth-observing satellite with two panels. */
export function satellite(scale = 1) {
  const g = new THREE.Group();
  boxAt(g, 0.2, 0.2, 0.3, std(0xc99a2e, { metalness: 0.7, roughness: 0.35 }), 0, 0, 0);
  const cell = std(0x1a2a5a, { metalness: 0.5, roughness: 0.3, emissive: 0x0a1a3a });
  for (const s of [-1, 1]) boxAt(g, 0.5, 0.01, 0.22, cell, s * 0.38, 0, 0);
  cylAt(g, 0.05, 0.03, 0.08, std(0xdddddd), 0, -0.14, 0.05, 10);
  g.scale.setScalar(scale);
  return g;
}

/** Ocean profiling float (tall yellow cylinder + antenna), hung from `len` above. */
export function profilingFloat(len) {
  const g = new THREE.Group();
  cylAt(g, 0.08, 0.08, 1.2, std(0xd8b020, { roughness: 0.5 }), 0, 0, 0, 16);
  cylAt(g, 0.1, 0.08, 0.12, std(0x2a2a2a), 0, -0.64, 0, 16);
  cylAt(g, 0.01, 0.01, 0.4, std(0x111111), 0, 0.8, 0, 4);
  const tip = glowSprite(0xff5040, 0.25, 0.8); tip.position.y = 1.0; g.add(tip);
  cylAt(g, 0.006, 0.006, len, std(0x111111), 0, 0.6 + len / 2, 0, 4);
  const sd = rnd() * 10; g.userData.tick = (t) => { g.rotation.z = Math.sin(t * 0.6 + sd) * 0.04; tip.visible = Math.sin(t * 2 + sd) > 0.7; };
  return g;
}

/** Water caustics for a ceiling, animated. */
export function causticsMaterial() {
  const tex = canvasTexture(256, 256, (c, W, H) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(120,200,255,0.55)'; c.lineWidth = 2;
    for (let i = 0; i < 70; i++) { c.beginPath(); const x = Math.random() * W, y = Math.random() * H, r = 10 + Math.random() * 26; for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI * 2; c.lineTo(x + Math.cos(a) * r * (0.7 + Math.random() * 0.5), y + Math.sin(a) * r * (0.7 + Math.random() * 0.5)); } c.stroke(); }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  m.opacity = 0.2;
  return { mat: m, tick: (t) => { tex.offset.set(Math.sin(t * 0.1) * 0.3, t * 0.02); } };
}

// ---------- lunar ----------
export function regolithTexture(rx = 1, ry = 1) {
  const t = canvasTexture(512, 512, (c, W, H) => {
    c.fillStyle = '#5a5854'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 6000; i++) { const v = 60 + Math.random() * 60 | 0; c.fillStyle = `rgba(${v},${v},${v - 4},0.5)`; c.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * W, y = Math.random() * H, r = 6 + Math.random() * 34;
      const g = c.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.1, x, y, r); g.addColorStop(0, 'rgba(30,30,30,0.55)'); g.addColorStop(0.85, 'rgba(60,60,58,0.3)'); g.addColorStop(1, 'rgba(160,160,155,0.5)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  return t;
}

/** Bootprint trail decal along local +z (length len). */
export function bootprints(len) {
  const tex = canvasTexture(128, 512, (c, W, H) => {
    c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(25,25,25,0.55)';
    for (let y = 20, k = 0; y < H - 20; y += 46, k++) { const x = W / 2 + (k % 2 ? 18 : -18); c.save(); c.translate(x, y); c.fillRect(-9, -18, 18, 36); for (let s = -14; s < 18; s += 6) { c.fillStyle = 'rgba(15,15,15,0.6)'; c.fillRect(-9, s, 18, 2); } c.restore(); c.fillStyle = 'rgba(25,25,25,0.55)'; }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, len), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/** Reusable cargo lander: octagonal body, four legs with pads, engine bell, antenna. Base at y=0. */
export function cargoLander(scale = 1) {
  const g = new THREE.Group(), m = mats();
  const foil = canvasTexture(128, 128, (c, W) => { c.fillStyle = '#9a9aa0'; c.fillRect(0, 0, W, W); for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(${180 + Math.random() * 60 | 0},${160 + Math.random() * 50 | 0},${90 + Math.random() * 60 | 0},0.5)`; c.fillRect(Math.random() * W, Math.random() * W, 6 + Math.random() * 20, 2 + Math.random() * 8); } });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.0, 8), std(0xffffff, { map: foil, metalness: 0.6, roughness: 0.4 })); body.position.y = 1.45; g.add(body);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 8), m.darkSteel); deck.position.y = 1.99; g.add(deck);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 0.55, 20, 1, true), std(0x3a3430, { metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide })); bell.position.y = 0.72; g.add(bell);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 8), m.steel);
    leg.position.set(ca * 1.05, 0.68, sa * 1.05); leg.lookAt(ca * 0.65, 1.4, sa * 0.65); leg.rotateX(Math.PI / 2); g.add(leg);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 16), m.steel); pad.position.set(ca * 1.4, 0.03, sa * 1.4); g.add(pad);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), m.darkSteel); strut.position.set(ca * 0.98, 0.5, sa * 0.98); strut.lookAt(ca * 0.7, 1.0, sa * 0.7); strut.rotateX(Math.PI / 2); g.add(strut);
  }
  // cargo racks on the top deck
  for (const [x, z, c] of [[-0.3, -0.2, 0xe8e8e2], [0.25, -0.25, 0xd86a2a], [0.05, 0.3, 0xe8e8e2]]) boxAt(g, 0.36, 0.3, 0.36, std(c, { roughness: 0.6 }), x, 2.18, z);
  const mast = cylAt(g, 0.02, 0.02, 0.7, m.steel, 0.55, 2.35, 0.3, 6);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 8, 0, Math.PI * 2, 0, 0.9), std(0xeeeeee, { side: THREE.DoubleSide })); dish.position.set(0.55, 2.75, 0.3); dish.rotation.x = -0.9; g.add(dish);
  const nav = glowSprite(0xff4030, 0.35, 0.9); nav.position.set(-0.8, 1.95, 0); g.add(nav);
  const nav2 = glowSprite(0x40ff80, 0.35, 0.9); nav2.position.set(0.8, 1.95, 0); g.add(nav2);
  g.userData.tick = (t) => { nav.visible = Math.sin(t * 2.4) > 0.5; nav2.visible = Math.sin(t * 2.4 + Math.PI) > 0.5; };
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.805, 0.805, 0.1, 8, 1, true), m.hazard); stripe.position.y = 1.1; g.add(stripe);
  g.scale.setScalar(scale);
  return g;
}

export function rover() {
  const g = new THREE.Group(), m = mats();
  boxAt(g, 0.9, 0.25, 1.3, std(0xd8d8d0, { roughness: 0.5 }), 0, 0.55, 0);
  for (const z of [-0.5, 0, 0.5]) for (const s of [-1, 1]) { const w = cylAt(g, 0.17, 0.17, 0.12, std(0x6a6a66, { metalness: 0.5 }), s * 0.55, 0.17, z, 16); w.rotation.z = Math.PI / 2; boxAt(g, 0.05, 0.35, 0.05, m.steel, s * 0.48, 0.37, z); }
  boxAt(g, 1.1, 0.02, 0.8, std(0x1a2a5a, { metalness: 0.4, roughness: 0.3, emissive: 0x0a1a3a }), 0, 0.72, -0.2);
  cylAt(g, 0.025, 0.025, 0.7, m.steel, 0.25, 1.0, 0.5, 6);
  const head = boxAt(g, 0.22, 0.12, 0.12, m.black, 0.25, 1.38, 0.5);
  const eyeL = new THREE.Mesh(new THREE.CircleGeometry(0.025, 10), basic(0x4ad8ff)); eyeL.position.set(-0.05, 0, 0.061); head.add(eyeL);
  head.userData.tick = (t) => { head.rotation.y = Math.sin(t * 0.25) * 0.8; };
  return g;
}

/** Earth seen from the Moon (art), with a soft halo. */
export function earthBall(r = 0.6) {
  const tex = canvasTexture(512, 256, (c, W, H) => {
    c.fillStyle = '#1a4a8a'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 18; i++) { c.fillStyle = i % 3 ? '#3a6a3a' : '#7a6a44'; c.beginPath(); c.ellipse(Math.random() * W, H * 0.2 + Math.random() * H * 0.6, 20 + Math.random() * 50, 12 + Math.random() * 30, Math.random() * 3, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 40; i++) { c.beginPath(); c.ellipse(Math.random() * W, Math.random() * H, 20 + Math.random() * 40, 3 + Math.random() * 6, 0, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#eef'; c.fillRect(0, 0, W, 14); c.fillRect(0, H - 14, W, 14);
  });
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), new THREE.MeshStandardMaterial({ map: tex, emissive: 0x112244, emissiveMap: tex, emissiveIntensity: 0.8, roughness: 0.8 })); g.add(s);
  g.add(glowSprite(0x6ab0ff, r * 4, 0.3));
  s.userData.spin = 0.05;
  return g;
}

export function solarTower(h = 3.0) {
  const g = new THREE.Group(), m = mats();
  cylAt(g, 0.06, 0.09, h, m.steel, 0, h / 2, 0, 10);
  boxAt(g, 0.5, 0.1, 0.5, m.darkSteel, 0, 0.05, 0);
  const head = new THREE.Group(); head.position.y = h; g.add(head);
  const cell = std(0x1a2a5a, { metalness: 0.4, roughness: 0.3, emissive: 0x0a1a3a });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) boxAt(head, 0.02, 0.7, 0.5, cell, s * (0.3 + k * 0.52) * 0 + 0, 0, s * (0.35 + k * 0.52)).rotation.y = 0;
  head.userData.spin = 0.08;
  return g;
}

/** White cargo cylinder with orange bands and a stencil number. */
export function cargoPod(n = 7) {
  const g = new THREE.Group();
  const tex = canvasTexture(256, 128, (c, W, H) => { c.fillStyle = '#e4e4de'; c.fillRect(0, 0, W, H); c.fillStyle = '#d86a2a'; c.fillRect(0, 12, W, 12); c.fillRect(0, H - 24, W, 12); c.fillStyle = '#222'; c.font = '700 30px ui-monospace, monospace'; c.fillText(`CARGO ${String(n).padStart(2, '0')}`, 20, H / 2 + 10); c.globalAlpha = 0.3; for (let i = 0; i < 300; i++) c.fillRect(Math.random() * W, Math.random() * H, 2, 2); });
  cylAt(g, 0.35, 0.35, 0.9, std(0xffffff, { map: tex, roughness: 0.6 }), 0, 0.45, 0, 20);
  return g;
}

// ---------- field lab ----------
export function ruggedCase(open = true, { w = 0.8, d = 0.5, h = 0.3, color = 0x2a3a2e } = {}) {
  const g = new THREE.Group(), shell = std(color, { roughness: 0.7 });
  boxAt(g, w, h, d, shell, 0, h / 2, 0);
  for (const x of [-w / 3, 0, w / 3]) boxAt(g, 0.04, h + 0.01, d + 0.01, std(0x1a221c), x, h / 2, 0);
  const foam = boxAt(g, w - 0.04, 0.02, d - 0.04, std(0x111111, { roughness: 1 }), 0, h - 0.005, 0);
  void foam;
  const lid = new THREE.Group(); lid.position.set(0, h, -d / 2); g.add(lid);
  boxAt(lid, w, 0.08, d, shell, 0, 0.04, d / 2);
  lid.rotation.x = open ? -1.9 : 0;
  return g;
}

export function microscope() {
  const g = new THREE.Group(), body = std(0xe6e6e0, { roughness: 0.4 }), dark = std(0x222222);
  boxAt(g, 0.18, 0.03, 0.24, body, 0, 0.015, 0);
  const arm = boxAt(g, 0.05, 0.28, 0.05, body, 0, 0.17, -0.08); arm.rotation.x = 0.15;
  boxAt(g, 0.14, 0.015, 0.12, dark, 0, 0.12, 0.02);
  const tube = cylAt(g, 0.025, 0.025, 0.2, dark, 0, 0.3, 0.0, 12); tube.rotation.x = -0.5;
  const light = glowSprite(0xfff0c0, 0.15, 0.8); light.position.set(0, 0.1, 0.02); g.add(light);
  return g;
}

/** Laptop with an assistant chat on screen. Faces +z. */
export function laptop(accent = '#4fe0a8') {
  const g = new THREE.Group(), body = std(0x3a3e42, { metalness: 0.6, roughness: 0.4 });
  boxAt(g, 0.34, 0.015, 0.24, body, 0, 0.008, 0);
  const lid = new THREE.Group(); lid.position.set(0, 0.015, -0.12); lid.rotation.x = -0.25; g.add(lid);
  boxAt(lid, 0.34, 0.22, 0.01, body, 0, 0.11, 0);
  const s = screenMaterial('chat', accent);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.19), s.mat); sc.position.set(0, 0.11, 0.006); sc.userData.tick = s.tick; lid.add(sc);
  return g;
}

export function sampleRack() {
  const g = new THREE.Group();
  boxAt(g, 0.3, 0.04, 0.1, std(0xdddddd), 0, 0.02, 0);
  const cols = [0x4fe0a8, 0xffb35c, 0x5ab0ff, 0xff6a5c, 0xb48cff];
  for (let i = 0; i < 8; i++) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, roughness: 0.1 })); tube.position.set(-0.12 + i * 0.034, 0.08, 0); g.add(tube);
    const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 8), basic(cols[i % cols.length])); liq.position.set(-0.12 + i * 0.034, 0.05, 0); g.add(liq);
  }
  return g;
}

export function weatherStation() {
  const g = new THREE.Group(), m = mats();
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const l = cylAt(g, 0.015, 0.015, 1.6, m.steel, Math.cos(a) * 0.3, 0.75, Math.sin(a) * 0.3, 6); l.lookAt(0, 1.6, 0); l.rotateX(Math.PI / 2); }
  cylAt(g, 0.02, 0.02, 1.0, m.steel, 0, 1.9, 0, 6);
  boxAt(g, 0.18, 0.22, 0.1, std(0xeeeeee), 0, 1.45, 0.06);
  const cups = new THREE.Group(); cups.position.y = 2.42; g.add(cups);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const arm = boxAt(cups, 0.25, 0.01, 0.01, m.steel, Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12); arm.rotation.y = -a; const c = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 6, 0, Math.PI), std(0x222222, { side: THREE.DoubleSide })); c.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25); c.rotation.y = -a; cups.add(c); }
  cups.userData.spin = 4;
  const vane = boxAt(g, 0.02, 0.1, 0.3, m.steel, 0, 2.3, 0); vane.userData.tick = (t) => { vane.rotation.y = Math.sin(t * 0.4) * 0.6; };
  const panel = boxAt(g, 0.3, 0.02, 0.22, std(0x1a2a5a, { emissive: 0x0a1a3a }), 0, 1.7, 0.18); panel.rotation.x = -0.7;
  return g;
}

/** Folding solar blanket leaning on a wall. */
export function solarBlanket() {
  const g = new THREE.Group();
  const cell = std(0x1a2a5a, { metalness: 0.4, roughness: 0.3, emissive: 0x081428 });
  for (let i = 0; i < 4; i++) { const p = boxAt(g, 0.5, 0.7, 0.02, cell, -0.75 + i * 0.5, 0.38, 0); p.rotation.y = (i % 2 ? 1 : -1) * 0.25; }
  g.rotation.x = -0.25;
  return g;
}

/** Grow box with sprouts under a purple LED bar. */
export function growBox() {
  const g = new THREE.Group();
  boxAt(g, 0.7, 0.25, 0.45, std(0x2a2e30), 0, 0.125, 0);
  boxAt(g, 0.66, 0.02, 0.41, std(0x3a2a1a, { roughness: 1 }), 0, 0.25, 0);
  const leaf = std(0x3a8a3a, { roughness: 0.6 });
  for (let i = 0; i < 12; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.12 + rnd() * 0.1, 5), leaf); c.position.set(-0.27 + (i % 6) * 0.11, 0.31, i < 6 ? -0.1 : 0.1); c.rotation.z = (rnd() - 0.5) * 0.4; g.add(c); }
  for (const x of [-0.33, 0.33]) boxAt(g, 0.02, 0.5, 0.02, std(0x222222), x, 0.5, 0);
  boxAt(g, 0.7, 0.03, 0.08, std(0x222222), 0, 0.75, 0);
  boxAt(g, 0.66, 0.01, 0.05, basic(0xd06aff), 0, 0.73, 0);
  const halo = glowSprite(0xc060ff, 1.0, 0.35); halo.position.y = 0.55; g.add(halo);
  return g;
}

/** Sagging string of work bulbs from a to b (world/local points); some flicker. */
export function bulbString(a, b, n = 7, sag = 0.5, color = 0xffc070) {
  const g = new THREE.Group();
  g.add(sagCable(a, b, sag, 0.008));
  for (let i = 1; i < n; i++) {
    const u = i / n, p = new THREE.Vector3().lerpVectors(a, b, u); p.y -= sag * 4 * u * (1 - u);
    cylAt(g, 0.003, 0.003, 0.18, std(0x111111), p.x, p.y - 0.09, p.z, 4);
    const mat = basic(color);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mat); bulb.position.set(p.x, p.y - 0.22, p.z); g.add(bulb);
    const halo = glowSprite(color, 0.6, 0.45); halo.position.copy(bulb.position); g.add(halo);
    const mode = i === 3 ? 'dying' : i === 5 ? 'dead' : 'steady', base = new THREE.Color(color);
    bulb.userData.tick = (t) => { const v = flickerLevel(t, i * 5.7, mode); mat.color.copy(base).multiplyScalar(0.1 + 0.9 * v); halo.visible = v > 0.5; };
  }
  return g;
}

/** Whiteboard with half-erased scribbles. Faces +z. */
export function whiteboard(w = 2, h = 1.1) {
  const tex = canvasTexture(512, 280, (c, W, H) => {
    c.fillStyle = '#d8dcd6'; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(120,130,130,0.15)'; for (let i = 0; i < 12; i++) c.fillRect(Math.random() * W, Math.random() * H, 80 + Math.random() * 120, 20 + Math.random() * 30);
    const ink = ['#1a3a6a', '#7a1a1a', '#1a5a3a'];
    for (let i = 0; i < 14; i++) { c.strokeStyle = ink[i % 3]; c.lineWidth = 2; c.beginPath(); let x = 20 + Math.random() * (W - 160), y = 20 + Math.random() * (H - 40); c.moveTo(x, y); for (let k = 0; k < 10; k++) { x += 8 + Math.random() * 10; y += (Math.random() - 0.5) * 12; c.lineTo(x, y); } c.stroke(); }
    c.strokeStyle = '#1a3a6a'; c.lineWidth = 3; c.strokeRect(W * 0.62, H * 0.15, 140, 90); c.beginPath(); c.moveTo(W * 0.62, H * 0.15 + 90); for (let x = 0; x < 140; x += 6) c.lineTo(W * 0.62 + x, H * 0.15 + 90 - x * 0.4 - Math.sin(x * 0.2) * 8); c.stroke();
  });
  const g = new THREE.Group();
  boxAt(g, w + 0.06, h + 0.06, 0.03, std(0x8a8e90, { metalness: 0.6 }), 0, 0, 0);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std(0xffffff, { map: tex, roughness: 0.3 })); s.position.z = 0.017; g.add(s);
  return g;
}
