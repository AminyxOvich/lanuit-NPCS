// OWNER: Person 2 (world).
// Classical-museum look: PBR materials, columns, arches, trims and CC0 props.
// All textures/models are CC0 from Poly Haven (see docs/ASSET_CREDITS.md) and live in
// public/assets/models/. If any file is missing, materials fall back to flat colours and
// props are simply skipped, so the game keeps running.
import * as THREE from 'three';
import { loadModel } from './assetLoader.js';

const TEX_DIR = `${import.meta.env.BASE_URL}assets/models/textures/`;
const TEXTURES = ['marble_01', 'marble_tiles', 'white_plaster_02', 'herringbone_parquet', 'terrazzo_tiles', 'concrete_wall_008', 'dark_rock'];
const PROPS = ['fancy_picture_frame_01', 'chandelier_01', 'marble_bust_01', 'antique_ceramic_vase_01', 'nasa_rosetta', 'nasa_dawn', 'nasa_kepler'];

const loader = new THREE.TextureLoader();
const tex = {};     // `${name}_${diff|nor|rough}` -> Texture | null
const protos = {};  // prop name -> Object3D | null
let ready = null;

async function loadTex(file, srgb) {
  try {
    const t = await loader.loadAsync(TEX_DIR + file);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  } catch {
    console.warn(`[decor] missing texture ${file}, using flat colour`);
    return null;
  }
}

/** Loads every texture and prop once. Safe to call many times. */
export function preloadDecor() {
  ready ??= Promise.all([
    ...TEXTURES.flatMap((n) => [
      loadTex(`${n}_diff_1k.jpg`, true).then((t) => { tex[`${n}_diff`] = t; }),
      loadTex(`${n}_nor_1k.jpg`, false).then((t) => { tex[`${n}_nor`] = t; }),
      loadTex(`${n}_rough_1k.jpg`, false).then((t) => { tex[`${n}_rough`] = t; }),
    ]),
    ...PROPS.map(async (n) => { protos[n] = await loadModel(`${n}.glb`); }),
  ]);
  return ready;
}

// ---------- materials ----------
const SETS = {
  marble: 'marble_01', marbleTiles: 'marble_tiles', plaster: 'white_plaster_02',
  parquet: 'herringbone_parquet', terrazzo: 'terrazzo_tiles', concrete: 'concrete_wall_008', rock: 'dark_rock',
};

function tiled(key, rx, ry) {
  const base = tex[key];
  if (!base) return null;
  const t = base.clone(); // shares the image with the cached texture
  t.repeat.set(rx, ry);
  return t;
}

/** PBR material from a texture set, tinted by `color`. rx/ry = texture repeats. */
export function pbr(set, { rx = 1, ry = 1, color = 0xffffff, normalScale = 1, ...opts } = {}) {
  const n = SETS[set];
  const map = tiled(`${n}_diff`, rx, ry);
  const m = new THREE.MeshStandardMaterial({
    color, roughness: 1, metalness: 0,
    map, normalMap: tiled(`${n}_nor`, rx, ry), roughnessMap: tiled(`${n}_rough`, rx, ry),
    ...opts,
  });
  m.normalScale.set(normalScale, normalScale);
  if (!map && color === 0xffffff) m.color.set(set === 'parquet' ? 0x8a6a48 : 0xe8e0d2);
  return m;
}

export const gold = () => new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 1, roughness: 0.32 });
export const darkMetal = () => new THREE.MeshStandardMaterial({ color: 0x2a2d34, metalness: 0.85, roughness: 0.3 });
export const glow = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

/** Blend a theme colour towards white (keeps textures readable). */
export function tint(hex, amount) {
  return new THREE.Color(0xffffff).lerp(new THREE.Color(hex), amount);
}

/** Warm studio environment so metals and marble get soft reflections (no extra files). */
export function warmEnvironment() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#fff6e4'); grad.addColorStop(0.45, '#d9c7a6'); grad.addColorStop(0.55, '#8a7558'); grad.addColorStop(1, '#2a2119');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 128);
  // a few bright "windows" so reflections have highlights
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) g.fillRect(20 + i * 64, 18, 26, 30);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- architecture ----------
/** Classical fluted column standing on y = 0. Returns a Group (no collider). */
export function column(h, mat, r = 0.38, capMat = mat) {
  const g = new THREE.Group();
  const shaftH = h - 0.9;
  const shaftGeo = new THREE.CylinderGeometry(r * 0.9, r, shaftH, 48, 1, true);
  const p = shaftGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
    const k = 1 - 0.06 * Math.pow(Math.abs(Math.sin(a * 10)), 0.6); // 20 flutes
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  shaftGeo.computeVertexNormals();
  const shaft = new THREE.Mesh(shaftGeo, mat); shaft.position.y = 0.5 + shaftH / 2; g.add(shaft);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(r * 2.7, 0.3, r * 2.7), capMat); plinth.position.y = 0.15; g.add(plinth);
  const torus = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.22, 0.2, 32), capMat); torus.position.y = 0.4; g.add(torus);
  const echinus = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.3, r * 0.92, 0.22, 32), capMat); echinus.position.y = h - 0.3; g.add(echinus);
  const abacus = new THREE.Mesh(new THREE.BoxGeometry(r * 2.8, 0.18, r * 2.8), capMat); abacus.position.y = h - 0.09; g.add(abacus);
  return g;
}

/** Round arch framing an opening of width `w`; pillars rise to `h`, arch on top. Centred on x = 0, z = 0. */
export function archway(w, h, depth, mat, keyMat = mat) {
  const g = new THREE.Group();
  const t = 0.36;
  for (const s of [-1, 1]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(t, h, depth), mat);
    pil.position.set(s * (w / 2 + t / 2), h / 2, 0); g.add(pil);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(t + 0.14, 0.14, depth + 0.08), keyMat);
    cap.position.set(s * (w / 2 + t / 2), h, 0); g.add(cap);
  }
  const arc = new THREE.Mesh(new THREE.TorusGeometry(w / 2 + t / 2, t / 2, 12, 40, Math.PI), mat);
  arc.position.y = h; arc.scale.z = depth / t; g.add(arc);
  const key = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, depth + 0.1), keyMat);
  key.position.y = h + w / 2 + t * 0.5; g.add(key);
  return g;
}

/** Baseboard/wainscot and cornice bands just inside the walls of a box room. */
export function roomTrim(group, { x0, x1, z0, z1, h }, { lowMat, topMat, lowH = 1.0, depth = 0.08, gaps = {}, gapW = 2.6 }) {
  const t = 0.2; // half wall thickness used by room()
  const ix0 = x0 + t, ix1 = x1 - t, iz0 = z0 + t, iz1 = z1 - t;
  const w = ix1 - ix0, d = iz1 - iz0;
  const bands = [[lowMat, lowH, lowH / 2, depth], [topMat, 0.35, h - 0.175, depth * 3]];
  for (const [mat, bh, y, dep] of bands) {
    if (!mat) continue;
    const add = (bw, bd, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat); m.position.set(x, y, z); group.add(m); };
    add(w, dep, (ix0 + ix1) / 2, iz0 + dep / 2);
    add(w, dep, (ix0 + ix1) / 2, iz1 - dep / 2);
    // side bands, split around doorways (gaps.west / gaps.east: z centres); the cornice stays whole
    for (const [x, list] of [[ix0 + dep / 2, gaps.west || []], [ix1 - dep / 2, gaps.east || []]]) {
      if (mat === topMat && y > 3.6) { add(dep, d, x, (iz0 + iz1) / 2); continue; }
      let a = iz0;
      for (const gz of [...list].sort((p, q) => p - q)) { const b = gz - gapW / 2; if (b > a) add(dep, b - a, x, (a + b) / 2); a = gz + gapW / 2; }
      if (iz1 > a) add(dep, iz1 - a, x, (a + iz1) / 2);
    }
  }
}

/** Simple box frame around a w x h sign (used when the frame GLB is missing). */
export function boxFrame(w, h, mat, border = 0.12, depth = 0.06) {
  const g = new THREE.Group();
  const bars = [[w + border * 2, border, 0, h / 2 + border / 2], [w + border * 2, border, 0, -h / 2 - border / 2], [border, h, -w / 2 - border / 2, 0], [border, h, w / 2 + border / 2, 0]];
  for (const [bw, bh, x, y] of bars) { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, depth), mat); m.position.set(x, y, 0); g.add(m); }
  return g;
}

// ---------- props (CC0 GLB) ----------
/** Clone of a preloaded prop, or null if it is missing. Marked so scene disposal skips the shared GPU data. */
export function prop(name) {
  const p = protos[name];
  if (!p) return null;
  const o = p.clone(true);
  o.userData.sharedAsset = true;
  return o;
}

/** Ornate gold frame scaled to fit a w x h sign. Falls back to a box frame. */
export function ornateFrame(w, h) {
  const f = prop('fancy_picture_frame_01');
  if (!f) return boxFrame(w, h, gold());
  f.traverse((o) => { if (o.name.includes('canvas')) o.visible = false; });
  // canvas opening in the model is about 0.54 x 0.40 m
  f.scale.set(w / 0.54, h / 0.4, 2);
  f.position.z = -0.05;
  return f;
}

/**
 * A preloaded NASA model (public domain, NASA 3D Resources), scaled so its largest side is `size`
 * metres and centred on its origin. Returns null if the file is missing.
 */
export function nasaModel(name, size) {
  const p = prop(name);
  if (!p) return null;
  const box = new THREE.Box3().setFromObject(p), dims = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = size / Math.max(dims.x, dims.y, dims.z, 1e-6);
  const holder = new THREE.Group(); holder.userData.sharedAsset = true;
  p.position.sub(c.multiplyScalar(1)); holder.add(p); holder.scale.setScalar(k);
  return holder;
}
