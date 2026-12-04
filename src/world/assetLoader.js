// OWNER: Person 2 / Codex (GLB loading). Loads Blender exports from public/assets/models/.
// If a model is missing, returns null and the scene keeps its procedural fallback,
// so the game ALWAYS runs even before the Blender work lands.
//
// Blender naming conventions (see tools/blender/README.md):
//   collider_*          -> invisible wall, used for collision
//   spawn               -> player start position
//   portal_<eraId>      -> era portal (e.g. portal_2016-2025)
//   slot_exhibit_<n>    -> where exhibit n (0,1,2…) is placed in the gallery
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// Draco-compressed GLBs (e.g. NASA 3D Resources) need the decoder; it ships with three.js and is
// copied to public/assets/models/draco/ so the game works offline.
const draco = new DRACOLoader().setDecoderPath(`${import.meta.env.BASE_URL}assets/models/draco/`);
const loader = new GLTFLoader().setDRACOLoader(draco);
const cache = new Map();

export async function loadModel(name) {
  const url = `${import.meta.env.BASE_URL}assets/models/${name}`;
  if (cache.has(url)) return cache.get(url).clone(true);
  try {
    const head = await fetch(url, { method: 'HEAD' });
    // Vite answers missing files with index.html, so check the content type too.
    if (!head.ok || (head.headers.get('content-type') || '').includes('text/html')) return null;
    const gltf = await loader.loadAsync(url);
    cache.set(url, gltf.scene);
    return gltf.scene.clone(true);
  } catch (err) {
    console.warn(`[assets] could not load ${name}, using fallback`, err);
    return null;
  }
}

/** Pull collision boxes + named markers out of a loaded GLB. */
export function extractMarkers(root) {
  const colliders = [], markers = {};
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o.name.startsWith('collider_')) {
      const b = new THREE.Box3().setFromObject(o);
      colliders.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z });
      o.visible = false;
    } else if (o.name === 'spawn' || o.name.startsWith('portal_') || o.name.startsWith('slot_')) {
      markers[o.name] = o.getWorldPosition(new THREE.Vector3());
    }
  });
  return { colliders, markers };
}
