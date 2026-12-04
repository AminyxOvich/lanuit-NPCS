// Shared pieces for the playable 3D tables: tweens, canvas textures, 3D playing cards,
// casino chips and floating labels. Everything is code-drawn (no model files), except
// the card faces, which come from the era's deck sprite sheet when it has loaded.
import * as THREE from 'three';

export const BETS = [10, 20, 50, 100, 200];

// ---------- tweens ----------
export const ease = {
  outCubic: (k) => 1 - Math.pow(1 - k, 3),
  inOutCubic: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  outBack: (k) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2),
  linear: (k) => k,
};

/** Frame-driven tweens. Every promise resolves, also when the game is torn down. */
export function createTweens() {
  const list = [];
  return {
    run(dur, step, fn = ease.outCubic) {
      return new Promise((res) => list.push({ t: 0, dur: Math.max(0.0001, dur), step, fn, res }));
    },
    wait(s) { return this.run(s, () => {}, ease.linear); },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const a = list[i];
        a.t = Math.min(a.dur, a.t + dt);
        a.step(a.fn(a.t / a.dur), a.t / a.dur);
        if (a.t >= a.dur) { list.splice(i, 1); a.res(); }
      }
    },
    finishAll() { while (list.length) { const a = list.pop(); a.res(); } },
  };
}

// ---------- canvas ----------
export function canvasTex(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData.canvas = c;
  tex.userData.redraw = (fn = draw) => { const g = c.getContext('2d'); g.clearRect(0, 0, w, h); fn(g, w, h); tex.needsUpdate = true; };
  tex.userData.redraw(draw);
  return tex;
}

export function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

/** A sprite with text that can be changed later. */
export function textSprite({ w = 512, h = 128, scale = 0.5 } = {}) {
  let last = '';
  const tex = canvasTex(w, h, () => {});
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
  sprite.scale.set(scale * (w / h), scale, 1);
  sprite.renderOrder = 10;
  sprite.userData.set = (text, { color = '#fff', bg = 'rgba(8,10,16,.82)', border = 'rgba(255,255,255,.25)' } = {}) => {
    const key = text + color + bg;
    if (key === last) return;
    last = key;
    sprite.visible = !!text;
    if (!text) return;
    tex.userData.redraw((c) => {
      c.font = `bold ${Math.round(h * 0.5)}px system-ui, sans-serif`;
      const tw = Math.min(w - 8, c.measureText(text).width + h * 0.6);
      roundRect(c, (w - tw) / 2, h * 0.12, tw, h * 0.76, h * 0.3);
      c.fillStyle = bg; c.fill();
      c.strokeStyle = border; c.lineWidth = 3; c.stroke();
      c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(text, w / 2, h * 0.53, w - h * 0.5);
    });
  };
  return sprite;
}

// ---------- cards ----------
export const CARD = { w: 0.13, h: 0.19, t: 0.0016 };
const RANK_COL = { 2: 0, 3: 1, 4: 2, 5: 3, 6: 4, 7: 5, 8: 6, 9: 7, 10: 8, J: 9, Q: 10, K: 11, A: 12 };
const SUIT_ROW = { '♠': 0, '♥': 1, '♦': 2, '♣': 3 };

const deckCache = {}; // url -> Promise<THREE.Texture|null>
function loadDeck(url) {
  if (!url) return Promise.resolve(null);
  deckCache[url] ??= new Promise((res) => new THREE.TextureLoader().load(url, (t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t);
  }, undefined, () => res(null)));
  return deckCache[url];
}

const faceCache = new Map(); // fallback faces drawn on canvas
function drawnFace(card) {
  const key = card ? card.rank + card.suit : 'back';
  if (faceCache.has(key)) return faceCache.get(key);
  const tex = canvasTex(256, 372, (c, w, h) => {
    roundRect(c, 4, 4, w - 8, h - 8, 22);
    if (!card) {
      c.fillStyle = '#7a1022'; c.fill();
      c.strokeStyle = '#f5d27a'; c.lineWidth = 8; c.stroke();
      c.strokeStyle = 'rgba(245,210,122,.5)'; c.lineWidth = 2;
      for (let i = -h; i < w + h; i += 18) { c.beginPath(); c.moveTo(i, 20); c.lineTo(i + h, h - 20); c.stroke(); }
      return;
    }
    c.fillStyle = '#fbfaf6'; c.fill();
    const red = card.suit === '♥' || card.suit === '♦';
    c.fillStyle = red ? '#c1121f' : '#111';
    c.font = 'bold 64px Georgia, serif'; c.textAlign = 'left'; c.textBaseline = 'top';
    c.fillText(card.rank, 20, 18);
    c.font = '54px serif'; c.fillText(card.suit, 22, 86);
    c.font = '150px serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(card.suit, w / 2, h / 2 + 18);
  });
  faceCache.set(key, tex);
  return tex;
}

/**
 * Card factory for one table. make(card) returns a Mesh lying flat (face up = +Y),
 * with its top edge towards local -Z. Call setDeck(url) when the era changes.
 */
export function createCardFactory() {
  const geo = new THREE.BoxGeometry(CARD.w, CARD.t, CARD.h);
  const edge = new THREE.MeshStandardMaterial({ color: 0xcfcabd, roughness: 0.7 });
  let deck = null, deckUrl = null;
  const made = new Set();

  function cell(tex, col, row) {
    const t = tex.clone();
    t.repeat.set(1 / 13, 1 / 5);
    t.offset.set(col / 13, 1 - (row + 1) / 5);
    t.needsUpdate = true;
    return t;
  }
  function faceMap(card) { return deck ? cell(deck, RANK_COL[card.rank], SUIT_ROW[card.suit]) : drawnFace(card); }
  function backMap() { return deck ? cell(deck, 0, 4) : drawnFace(null); }
  function skin(mesh) {
    const [face, back] = [mesh.material[2], mesh.material[3]];
    if (face.map && face.map !== drawnFace(mesh.userData.card)) face.map.dispose();
    if (back.map && back.map !== drawnFace(null)) back.map.dispose();
    face.map = faceMap(mesh.userData.card); back.map = backMap();
    face.needsUpdate = back.needsUpdate = true;
  }

  return {
    make(card) {
      const mat = () => new THREE.MeshStandardMaterial({ color: 0xd6d6d6, roughness: 0.7, metalness: 0 }); // slightly grey: no glare
      const m = new THREE.Mesh(geo, [edge, edge, mat(), mat(), edge, edge]);
      m.castShadow = true; m.receiveShadow = true;
      m.userData.card = card;
      skin(m);
      made.add(m);
      return m;
    },
    dispose(mesh) {
      if (!made.delete(mesh)) return;
      mesh.removeFromParent();
      [mesh.material[2], mesh.material[3]].forEach((mm) => { if (deck && mm.map) mm.map.dispose(); mm.dispose(); });
    },
    async setDeck(url) {
      deckUrl = url;
      const t = await loadDeck(url);
      if (deckUrl !== url) return;
      deck = t;
      made.forEach(skin);
    },
    disposeAll() { [...made].forEach((m) => this.dispose(m)); geo.dispose(); edge.dispose(); },
  };
}

// ---------- chips ----------
export const CHIP = { r: 0.032, t: 0.0075 };
const CHIP_COLORS = { 200: '#6d28d9', 100: '#151515', 50: '#15803d', 20: '#b91c1c', 10: '#1d4ed8', 5: '#d97706', 1: '#e5e7eb' };
const chipMats = {};
function chipMaterials(v) {
  if (chipMats[v]) return chipMats[v];
  const col = CHIP_COLORS[v] || '#555';
  const top = canvasTex(128, 128, (c, w) => {
    c.fillStyle = col; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fill();
    c.fillStyle = '#fff';
    for (let i = 0; i < 8; i++) {
      c.save(); c.translate(w / 2, w / 2); c.rotate((i / 8) * Math.PI * 2);
      c.fillRect(-7, -w / 2 + 2, 14, 18); c.restore();
    }
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.setLineDash([6, 5]);
    c.beginPath(); c.arc(w / 2, w / 2, w * 0.32, 0, 7); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#fff'; c.font = 'bold 34px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(v), w / 2, w / 2 + 2);
  });
  const side = canvasTex(128, 16, (c, w, h) => {
    c.fillStyle = col; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; for (let i = 0; i < 8; i++) c.fillRect(i * 16 + 4, 0, 7, h);
  });
  side.wrapS = THREE.RepeatWrapping;
  const sideM = new THREE.MeshStandardMaterial({ map: side, roughness: 0.45 });
  const topM = new THREE.MeshStandardMaterial({ map: top, roughness: 0.4 });
  chipMats[v] = [sideM, topM, topM];
  return chipMats[v];
}
const chipGeo = new THREE.CylinderGeometry(CHIP.r, CHIP.r, CHIP.t, 28);

/** Split an amount into chip values, biggest first. */
export function chipBreakdown(amount, max = 24) {
  const out = [];
  for (const v of [200, 100, 50, 20, 10, 5, 1]) while (amount >= v && out.length < max) { out.push(v); amount -= v; }
  return out;
}

/** A stack of chips for an amount, standing on its local origin. */
export function chipStack(amount) {
  const g = new THREE.Group();
  chipBreakdown(Math.round(amount)).forEach((v, i) => {
    const m = new THREE.Mesh(chipGeo, chipMaterials(v));
    m.position.y = CHIP.t / 2 + i * CHIP.t * 1.02;
    m.rotation.y = Math.random() * Math.PI;
    m.position.x = (Math.random() - 0.5) * 0.003;
    m.castShadow = true;
    g.add(m);
  });
  g.userData.amount = amount;
  return g;
}

/** n chips of one value stacked up (your bankroll on the table). */
export function chipColumn(value, n) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(chipGeo, chipMaterials(value));
    m.position.set((Math.random() - 0.5) * 0.002, CHIP.t / 2 + i * CHIP.t * 1.02, (Math.random() - 0.5) * 0.002);
    m.rotation.y = Math.random() * Math.PI;
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

/** Fly an object from A to B along an arc (positions in the object's parent space). */
export function arcTo(tw, obj, to, { dur = 0.45, lift = 0.12, spin = 0 } = {}) {
  const from = obj.position.clone();
  const r0 = obj.rotation.clone();
  return tw.run(dur, (e) => {
    obj.position.lerpVectors(from, to, e);
    obj.position.y += Math.sin(e * Math.PI) * lift;
    if (spin) obj.rotation.z = r0.z + spin * e;
  }, ease.inOutCubic);
}

/** Disposes geometries/materials that belong only to this object. */
export function disposeTree(o, keep = new Set()) {
  o.traverse((m) => {
    if (m.geometry && !keep.has(m.geometry) && m.geometry !== chipGeo) m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    mats.forEach((mm) => { if (keep.has(mm) || Object.values(chipMats).some((a) => a.includes(mm))) return; mm.map?.dispose(); mm.dispose(); });
  });
  o.removeFromParent();
}

/** Height of the first surface under a world point (table felt), or fallback. */
export function surfaceY(objects, x, z, fallback) {
  const rc = new THREE.Raycaster(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0), 0, 10);
  const meshes = [];
  objects.forEach((o) => o.traverse((m) => { if (m.isMesh && m.visible && !m.userData.noSurface && !m.userData.decor) meshes.push(m); }));
  const hit = rc.intersectObjects(meshes, false)[0];
  return hit ? hit.point.y : fallback;
}

/**
 * A table-local frame for a seated game: origin on the felt under the player's seat,
 * +Z pointing at the dealer. P(right, forward, up) gives a point in it ("right" is the
 * player's right).
 */
export function makeFrame(station, playerWorld, dealerWorld, topY) {
  const f = new THREE.Group();
  f.name = 'table-frame';
  f.userData.keepOnSwap = true;
  station.add(f);
  const p = playerWorld.clone().setY(topY);
  f.position.copy(station.worldToLocal(p));
  f.updateMatrixWorld(true);
  f.lookAt(dealerWorld.clone().setY(topY));
  f.updateMatrixWorld(true);
  f.userData.D = Math.hypot(dealerWorld.x - playerWorld.x, dealerWorld.z - playerWorld.z);
  return f;
}
export const P = (right, fwd, up = 0) => new THREE.Vector3(-right, up, fwd);
