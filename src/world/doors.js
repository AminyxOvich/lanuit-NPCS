// OWNER: Person 2 (world).
// Themed double doors that open when the player walks up (if allowed) or on demand.
// Swinging themes: classic, carved (era 1), observatory (era 2), casino (etched glass), press (Info ou Intox).
// Swinging steel:  archive (era 3 wing: service door and exit).
// Sliding themes:  lab (era 3 hub portal, glass), station (era 4, blast doors).
// Each leaf carries the same `userData.interact` as the place behind it, so E on a closed door works.
import * as THREE from 'three';
import { canvasTexture } from './fx.js';

const texCache = new Map();
function cachedTex(key, w, h, draw) {
  if (!texCache.has(key)) texCache.set(key, canvasTexture(w, h, draw));
  return texCache.get(key);
}

function panelWood(g, W, H, base, line, hi) {
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.14; g.fillStyle = '#000';
  for (let x = 0; x < W; x += 7) g.fillRect(x, 0, 2, H);
  g.globalAlpha = 1;
  g.strokeStyle = line; g.lineWidth = 10;
  g.strokeRect(30, 30, W - 60, H * 0.42); g.strokeRect(30, H * 0.5, W - 60, H * 0.44);
  g.strokeStyle = hi; g.lineWidth = 3;
  g.strokeRect(44, 44, W - 88, H * 0.42 - 28); g.strokeRect(44, H * 0.5 + 14, W - 88, H * 0.44 - 28);
}

const THEMES = {
  classic: () => ({ map: cachedTex('classic', 256, 512, (g, W, H) => panelWood(g, W, H, '#4a2a17', '#2a160b', '#7a4d2c')) }),
  carved: () => ({
    map: cachedTex('carved', 256, 512, (g, W, H) => {
      panelWood(g, W, H, '#3a2210', '#1d0f05', '#6b4422');
      g.fillStyle = '#2b2b2b';
      for (let y = 40; y < H; y += 56) for (const x of [18, W - 18]) { g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 14; g.beginPath(); g.moveTo(0, H * 0.25); g.lineTo(W, H * 0.25); g.moveTo(0, H * 0.75); g.lineTo(W, H * 0.75); g.stroke();
    }),
    handle: 'ring',
  }),
  observatory: () => ({
    map: cachedTex('observatory', 256, 512, (g, W, H) => {
      g.fillStyle = '#14233f'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#c9a14a'; g.lineWidth = 6; g.strokeRect(20, 20, W - 40, H - 40);
      g.fillStyle = '#fff8e0';
      for (let i = 0; i < 70; i++) { g.globalAlpha = 0.4 + Math.random() * 0.6; g.fillRect(30 + Math.random() * (W - 60), 30 + Math.random() * (H - 60), 2, 2); }
      g.globalAlpha = 1; g.strokeStyle = '#c9a14a88'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(60, 120); g.lineTo(120, 90); g.lineTo(180, 150); g.lineTo(150, 230); g.stroke();
      g.translate(W / 2, H * 0.62); g.fillStyle = '#c9a14a';
      g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 22 : 60, a = (i / 16) * Math.PI * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
    }),
  }),
  casino: () => ({
    map: cachedTex('casinoWood', 256, 512, (g, W, H) => {
      g.fillStyle = '#3d0d0a'; g.fillRect(0, 0, W, H);
      g.globalAlpha = 0.18; g.fillStyle = '#000'; for (let x = 0; x < W; x += 6) g.fillRect(x, 0, 2, H); g.globalAlpha = 1;
      g.strokeStyle = '#b8893a'; g.lineWidth = 4; g.strokeRect(10, 10, W - 20, H - 20);
    }),
    glass: cachedTex('casinoGlass', 128, 384, (g, W, H) => {
      g.fillStyle = '#e8d29a'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#8a6a2a'; g.lineWidth = 3;
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(W / 2, 40 + i * 62, 22, 0, Math.PI * 2); g.stroke(); }
      g.beginPath(); g.ellipse(W / 2, H / 2, 40, 52, 0, 0, Math.PI * 2); g.lineWidth = 5; g.stroke();
      g.font = '700 40px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8a6a2a'; g.fillText('♠', W / 2, H / 2);
      for (let y = 8; y < H; y += 24) { g.beginPath(); g.moveTo(8, y); g.quadraticCurveTo(W / 2, y + 12, W - 8, y); g.globalAlpha = 0.25; g.stroke(); g.globalAlpha = 1; }
    }),
    handle: 'bar',
  }),
  press: () => ({
    map: cachedTex('pressFrame', 256, 512, (g, W, H) => { g.fillStyle = '#10302b'; g.fillRect(0, 0, W, H); g.strokeStyle = '#4fe0a8'; g.lineWidth = 4; g.strokeRect(12, 12, W - 24, H - 24); }),
    glass: cachedTex('pressGlass', 128, 384, (g, W, H) => {
      g.fillStyle = '#cfeee4'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#1d6b58'; g.lineWidth = 6; g.beginPath(); g.arc(W / 2, H * 0.42, 26, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(W / 2 + 18, H * 0.42 + 18); g.lineTo(W / 2 + 44, H * 0.42 + 44); g.lineWidth = 10; g.stroke();
      g.fillStyle = '#1d6b58'; g.font = '700 18px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('FACT', W / 2, H * 0.7); g.fillText('CHECK', W / 2, H * 0.7 + 22);
    }),
    handle: 'bar',
  }),
  lab: () => ({
    glass: cachedTex('labGlass', 128, 384, (g, W, H) => {
      g.fillStyle = '#dff7ef'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#4fe0a8'; g.fillRect(0, H * 0.48, W, 6);
      g.globalAlpha = 0.35; for (let y = 0; y < H; y += 10) g.fillRect(0, y, W, 1); g.globalAlpha = 1;
    }),
    slide: true, frame: 0xe8f2ef,
  }),
  archive: () => ({
    // worn steel service door (era 3): scuffed paint, rivets, wired-glass window, hazard kick plate
    map: cachedTex('archiveSteel', 256, 512, (g, W, H) => {
      g.fillStyle = '#3a4442'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.04)'; g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 6, 1 + Math.random() * 3); }
      for (let i = 0; i < 10; i++) { const gr = g.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, 'rgba(90,54,34,0.5)'); gr.addColorStop(1, 'rgba(90,54,34,0)'); g.fillStyle = gr; g.fillRect(Math.random() * W, Math.random() * H * 0.8, 4 + Math.random() * 8, 160); }
      g.fillStyle = '#0c100f'; g.fillRect(56, 70, W - 112, 150);
      g.strokeStyle = '#5a6a66'; g.lineWidth = 2;
      for (let x = 56; x < W - 56; x += 16) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x + 16, 220); g.stroke(); g.beginPath(); g.moveTo(x + 16, 70); g.lineTo(x, 220); g.stroke(); }
      g.strokeStyle = '#1a201e'; g.lineWidth = 8; g.strokeRect(52, 66, W - 104, 158);
      g.fillStyle = '#20262a'; for (let y = 24; y < H; y += 52) for (const x of [14, W - 14]) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
      g.save(); g.beginPath(); g.rect(0, H - 70, W, 56); g.clip();
      for (let x = -60; x < W + 60; x += 36) { g.fillStyle = (Math.round(x / 36)) % 2 ? '#c99a14' : '#141414'; g.beginPath(); g.moveTo(x, H - 70); g.lineTo(x + 36, H - 70); g.lineTo(x + 6, H - 14); g.lineTo(x - 30, H - 14); g.fill(); }
      g.restore();
      g.fillStyle = '#c99a14'; g.font = '700 26px ui-monospace, Consolas, monospace'; g.textAlign = 'center'; g.fillText('ARCHIVE', W / 2, 290);
    }),
    handle: 'bar',
  }),
  station: () => ({
    map: cachedTex('blast', 256, 512, (g, W, H) => {
      g.fillStyle = '#2a2540'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#1a1628'; for (let y = 0; y < H; y += 64) g.fillRect(0, y, W, 6);
      g.save(); g.beginPath(); g.rect(0, H * 0.8, W, 60); g.clip();
      for (let x = -60; x < W + 60; x += 40) { g.fillStyle = (x / 40) % 2 ? '#e0b030' : '#111'; g.beginPath(); g.moveTo(x, H * 0.8); g.lineTo(x + 40, H * 0.8); g.lineTo(x + 10, H * 0.8 + 60); g.lineTo(x - 30, H * 0.8 + 60); g.fill(); }
      g.restore();
      g.fillStyle = '#b48cff'; g.fillRect(W / 2 - 3, 30, 6, H * 0.6);
    }),
    slide: true,
  }),
};

/**
 * Double door of width w, height h, centred on x = 0, closed in the z = 0 plane, opening towards +z.
 * Returns { group, door } — register `door` with the controller.
 */
export function doubleDoor(w, h, { interact = null, color = 0xffffff, theme = 'classic' } = {}) {
  const t = (THEMES[theme] || THEMES.classic)();
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: t.map || null, color: t.map ? color : (t.frame || 0x2a2d34), roughness: 0.55, metalness: t.map ? 0 : 0.6 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 1, roughness: 0.28 });
  const glassMat = t.glass ? new THREE.MeshStandardMaterial({ map: t.glass, emissive: 0xffffff, emissiveMap: t.glass, emissiveIntensity: 0.35, transparent: true, opacity: 0.9, roughness: 0.15 }) : null;
  const leaves = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * w / 2, 0, 0); group.add(pivot);
    const leaf = new THREE.Group(); leaf.position.set(-s * (w / 4), h / 2, 0); pivot.add(leaf);
    const lw = w / 2 - 0.02;
    if (t.slide && !t.map) {
      // glass slider with a thin frame
      leaf.add(new THREE.Mesh(new THREE.BoxGeometry(lw, h, 0.04), glassMat));
      for (const [bw, bh, x, y] of [[lw, 0.08, 0, h / 2 - 0.04], [lw, 0.08, 0, -h / 2 + 0.04], [0.06, h, -lw / 2 + 0.03, 0], [0.06, h, lw / 2 - 0.03, 0]]) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.07), wood); f.position.set(x, y, 0); leaf.add(f);
      }
    } else {
      leaf.add(new THREE.Mesh(new THREE.BoxGeometry(lw, h, 0.1), wood));
      if (glassMat) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(lw * 0.62, h * 0.78), glassMat); gl.position.z = 0.055; leaf.add(gl); }
    }
    if (t.handle === 'bar') {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, h * 0.42, 10), brass);
      bar.position.set(-s * (lw / 2 - 0.12), -0.15, 0.14); leaf.add(bar);
      for (const y of [-0.15 - h * 0.18, -0.15 + h * 0.18]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 6), brass); st.rotation.x = Math.PI / 2; st.position.set(-s * (lw / 2 - 0.12), y, 0.09); leaf.add(st); }
    } else if (t.handle === 'ring') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 8, 24), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.9, roughness: 0.4 }));
      ring.position.set(-s * (lw / 2 - 0.2), 1.1 - h / 2, 0.08); leaf.add(ring);
    } else if (!t.slide) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), brass);
      knob.position.set(-s * (lw / 2 - 0.15), 1.1 - h / 2, 0.08); leaf.add(knob);
    }
    if (interact) leaf.traverse((o) => { o.userData.interact = interact; });
    leaves.push({ pivot, side: s, baseX: s * w / 2, slide: !!t.slide, width: lw });
  }
  return { group, door: { leaves, angle: 0, target: 0, allow: false, hold: false, center: new THREE.Vector3(), radius: 3.6 } };
}

/** Animates registered doors towards open/closed. */
export function createDoorController() {
  const doors = new Set();
  const tmp = new THREE.Vector3();
  return {
    add(door, group, { allow = true } = {}) {
      door.allow = allow;
      group.updateMatrixWorld(true);
      group.getWorldPosition(door.center);
      doors.add(door);
      return door;
    },
    remove(door) { doors.delete(door); },
    /** Opens a door now (used just before a room change). Resolves when mostly open. */
    open(door) {
      if (!door) return Promise.resolve();
      door.forced = true;
      return new Promise((r) => setTimeout(r, 420));
    },
    update(dt, camPos) {
      for (const d of doors) {
        if (camPos) tmp.set(camPos.x, d.center.y, camPos.z);
        const near = camPos && d.center.distanceTo(tmp) < d.radius;
        d.target = d.forced || d.hold || (d.allow && near) ? 1 : 0;
        if (d.forced && d.angle > 0.98) d.forced = false;
        const k = Math.min(1, dt * (d.target ? 3.2 : 2.4));
        d.angle += (d.target - d.angle) * k;
        for (const l of d.leaves) {
          if (l.slide) l.pivot.position.x = l.baseX + l.side * d.angle * (l.width + 0.05);
          else l.pivot.rotation.y = l.side * d.angle * 1.75; // swing towards +z (into the room)
        }
      }
    },
  };
}
