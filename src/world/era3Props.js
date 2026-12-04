// OWNER: Person 2 (world).
// Small building blocks and props for the era-3 wing (2026–2035): helpers, monitors, drones,
// satellites, the lunar lander, globes. Everything is drawn in code (no files); objects are
// generic depictions, never real brands. Animated props carry userData.tick(t, dt).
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
