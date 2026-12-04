// OWNER: Person 2 (world).
// THE QUANTUM ROOM (era 2, "to connect"). See src/world/STORY.md.
// Wienie: two entangled orbs far apart, joined by a shimmering thread. Press E to measure one:
// it collapses (blue) and its twin answers at once (red). Honest label: correlations, not messages.
// Also: a Bell-test optical bench (Nobel Prize in Physics 2022) and the Micius diorama
// (2017 ground-to-satellite quantum teleportation, up to 1400 km). Facts and sources below.
import * as THREE from 'three';
import { bus, EVENTS } from '../core/events.js';
import { canvasTexture, glowSprite, noRaycast, pictureLight } from './fx.js';

const SRC = {
  nobel: 'https://www.nobelprize.org/prizes/physics/2022/press-release/',
  micius: 'https://arxiv.org/abs/1707.00934',
};
const FACTS = {
  measure: { text: 'Entangled particles share one state. Measure one and its twin’s result is fixed at once, however far apart they are. This cannot carry a message faster than light: each result on its own is random.', src: SRC.nobel },
  bell: { text: 'The 2022 Nobel Prize in Physics went to Alain Aspect, John Clauser and Anton Zeilinger for experiments with entangled photons that tested Bell inequalities and helped launch quantum information science.', src: SRC.nobel },
  micius: { text: 'In 2017 a team teleported the quantum states of single photons from a ground station in Tibet to the Micius satellite, over distances of up to 1400 km.', src: SRC.micius },
};

const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });
function boxAt(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }
const host = (u) => { try { return new URL(u).hostname.replace('www.', ''); } catch { return 'source'; } };
const say = (f) => bus.emit(EVENTS.MASCOT_SAY, { text: `${f.text} (Source: ${host(f.src)})`, mood: 'happy' });

function panel(lines, w, h, accent = '#9a8cff') {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTexture(1024, Math.round(1024 * h / w), (c, W, H) => {
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0c0a1e'); g.addColorStop(1, '#141032');
    c.fillStyle = g; c.fillRect(0, 0, W, H); c.strokeStyle = accent; c.lineWidth = 6; c.strokeRect(12, 12, W - 24, H - 24);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [t, size, color, y, font = 'Georgia, serif'] of lines) { c.fillStyle = color; c.font = `600 ${size}px ${font}`; c.fillText(t, W / 2, y * H, W - 60); }
  }) }));
}

/** Glass orb with a swirling core; state: 0 undecided, +1 blue, -1 red. */
function orb() {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.55, 48, 24), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false }));
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 3), basic(0xd8ccff));
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.012, 6, 64), basic(0xb8a8ff)); ringA.rotation.x = 1.1;
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.01, 6, 64), basic(0x8ad8ff)); ringB.rotation.y = 1.2;
  const halo = glowSprite(0xb8a8ff, 2.4, 0.55);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 16), basic(0xffffff)); arrow.visible = false;
  g.add(glass, core, ringA, ringB, halo, arrow);
  const colors = { 0: new THREE.Color(0xd8ccff), 1: new THREE.Color(0x4aa8ff), [-1]: new THREE.Color(0xff5a4a) };
  let state = 0, flash = 0;
  return {
    group: g,
    set(s) { state = s; flash = 1; arrow.visible = s !== 0; arrow.rotation.z = s === -1 ? Math.PI : 0; },
    tick(t, dt) {
      const c = colors[state];
      core.material.color.lerp(c, Math.min(1, dt * 6)); halo.material.color = core.material.color; arrow.material.color = core.material.color;
      const wild = state === 0 ? 1 : 0.15;
      ringA.rotation.z += dt * 2.2 * wild + dt * 0.2; ringB.rotation.x += dt * 1.7 * wild + dt * 0.2; core.rotation.y += dt * 1.5 * wild;
      const s = 1 + 0.08 * Math.sin(t * 6) * wild + flash * 0.35; core.scale.setScalar(s);
      halo.scale.setScalar(2.4 * (1 + flash * 0.8)); flash = Math.max(0, flash - dt * 1.6);
    },
  };
}

/** Shared material for halos (from fx glowSprite) must not be recoloured globally: clone it. */
function ownHalo(o) { o.group.children.forEach((c) => { if (c.isSprite) c.material = c.material.clone(); }); }

/** Pulses (photons) running along a polyline, GPU-free but cheap: a few spheres. */
function photonRun(points, color, count = 4, speed = 0.5) {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.006, 4), basic(color, { transparent: true, opacity: 0.5 })));
  const dots = Array.from({ length: count }, (_, i) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), basic(0xffffff)); const h = glowSprite(color, 0.35, 0.8); d.add(h); g.add(d); return [d, i / count]; });
  g.userData.tick = (t) => { for (const [d, o] of dots) d.position.copy(curve.getPoint((t * speed + o) % 1)); };
  return noRaycast(g);
}

/**
 * Builds the room east of the era-2 hall: x from 8.2, centred on the hall door at z = doorZ.
 * Returns { light: [x,y,z,intensity,distance] }.
 */
export function buildQuantumRoom(group, colliders, { doorZ }) {
  const X0 = 8.2, X1 = 22.2, Z0 = doorZ - 6, Z1 = doorZ + 8, H = 5.2, T = 0.4;
  const CX = (X0 + X1) / 2, CZ = (Z0 + Z1) / 2;
  const wallMat = std(0x0e0c1c, { roughness: 0.4, metalness: 0.3 });
  const wall = (x, z, w, d) => { boxAt(group, w, H, d, wallMat, x, H / 2, z); colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 }); };
  wall(X1 + T / 2, CZ, T, Z1 - Z0 + 2 * T); wall(CX, Z0 - T / 2, X1 - X0 + T, T); wall(CX, Z1 + T / 2, X1 - X0 + T, T);
  for (const [a, b] of [[Z0, doorZ - 1.3], [doorZ + 1.3, Z1]]) boxAt(group, 0.04, H, b - a, wallMat, X0 + 0.02, H / 2, (a + b) / 2);
  // glossy dark floor with a fine grid, dark ceiling with light strings
  const grid = canvasTexture(512, 512, (c, W) => {
    c.fillStyle = '#05040c'; c.fillRect(0, 0, W, W); c.strokeStyle = 'rgba(140,120,255,0.18)'; c.lineWidth = 2;
    for (let i = 0; i <= W; i += 64) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, W); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); }
  }, { repeat: [(X1 - X0) / 4, (Z1 - Z0) / 4] });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), new THREE.MeshStandardMaterial({ color: 0x080a1a, roughness: 0.18, metalness: 0.15, envMapIntensity: 0.25, emissive: 0xffffff, emissiveMap: grid, emissiveIntensity: 0.6 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(CX, 0.002, CZ); group.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), std(0x07060f)); ceil.rotation.x = Math.PI / 2; ceil.position.set(CX, H, CZ); group.add(ceil);
  // light strings hanging from the ceiling (shimmer)
  const pos = [], col = [];
  for (let i = 0; i < 420; i++) {
    const x = X0 + 0.5 + Math.random() * (X1 - X0 - 1), z = Z0 + 0.5 + Math.random() * (Z1 - Z0 - 1), len = 0.6 + Math.random() * 2.2;
    pos.push(x, H, z, x, H - len, z);
    const c = new THREE.Color().setHSL(0.68 + Math.random() * 0.1, 0.8, 0.6); col.push(c.r, c.g, c.b, 0, 0, 0);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const strings = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  strings.raycast = () => {}; strings.userData.tick = (t) => { strings.material.opacity = 0.35 + 0.2 * Math.sin(t * 0.8); }; group.add(strings);
  // edge light lines
  for (const [x, z, w, d] of [[CX, Z0 + 0.02, X1 - X0, 0.02], [CX, Z1 - 0.02, X1 - X0, 0.02], [X1 - 0.02, CZ, 0.02, Z1 - Z0]]) boxAt(group, w, 0.03, d, basic(0x7a6aff), x, 0.05, z);

  // title wall (east)
  const title = panel([['THE QUANTUM ROOM', 92, '#ffffff', 0.32], ['Two particles can share one state, however far apart they are.', 40, '#c8bfff', 0.6], ['2016–2025 · to connect', 32, '#8a7aff', 0.8, 'system-ui, sans-serif']], 6.2, 2.1);
  title.position.set(X1 - 0.06, 3.3, CZ); title.rotation.y = -Math.PI / 2; group.add(title);

  // --- the entangled pair (the wienie) ---
  const A = orb(), B = orb(); ownHalo(A); ownHalo(B);
  const pa = new THREE.Vector3(X0 + 4.2, 1.55, Z1 - 2.6), pb = new THREE.Vector3(X1 - 3.4, 1.55, Z0 + 2.6);
  for (const [o, p] of [[A, pa], [B, pb]]) {
    o.group.position.copy(p); group.add(o.group);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.0, 32), std(0xdfe3ea, { metalness: 0.8, roughness: 0.2 })); ped.position.set(p.x, 0.5, p.z); group.add(ped);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.015, 6, 48), basic(0x9a8cff)); ring.rotation.x = Math.PI / 2; ring.position.set(p.x, 1.01, p.z); group.add(ring);
    colliders.push({ minX: p.x - 0.6, maxX: p.x + 0.6, minZ: p.z - 0.6, maxZ: p.z + 0.6 });
  }
  // the thread between them, arching over the room
  const mid = pa.clone().lerp(pb, 0.5).add(new THREE.Vector3(0, 2.6, 0));
  const thread = new THREE.QuadraticBezierCurve3(pa.clone().add(new THREE.Vector3(0, 0.5, 0)), mid, pb.clone().add(new THREE.Vector3(0, 0.5, 0)));
  const threadMesh = new THREE.Mesh(new THREE.TubeGeometry(thread, 120, 0.012, 6), basic(0xc8bfff, { transparent: true, opacity: 0.6 }));
  threadMesh.raycast = () => {}; group.add(threadMesh);
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), basic(0xffffff)); spark.add(glowSprite(0xc8bfff, 0.6, 0.9)); group.add(noRaycast(spark));
  let resetAt = 0, now = 0;
  function measure(which) {
    const r = Math.random() < 0.5 ? 1 : -1;
    (which === 'A' ? A : B).set(r); (which === 'A' ? B : A).set(-r);
    threadMesh.material.opacity = 1; resetAt = now + 7;
    say(FACTS.measure);
  }
  A.group.userData.interact = { type: 'world', label: 'Measure this particle', action: () => measure('A') };
  B.group.userData.interact = { type: 'world', label: 'Measure this particle', action: () => measure('B') };
  const ctl = new THREE.Group(); ctl.userData.tick = (t, dt) => {
    now = t; A.tick(t, dt); B.tick(t, dt);
    spark.position.copy(thread.getPoint((t * 0.25) % 1));
    threadMesh.material.opacity = Math.max(0.35, threadMesh.material.opacity - dt * 0.3);
    if (resetAt && t > resetAt) { A.set(0); B.set(0); resetAt = 0; }
  };
  group.add(ctl);
  for (const [p, label] of [[pa, 'PARTICLE A'], [pb, 'PARTICLE B']]) {
    const l = panel([[label, 70, '#ffffff', 0.5, 'system-ui, sans-serif']], 1.2, 0.3);
    l.position.set(p.x, 0.62, p.z + 0.58); l.raycast = () => {}; group.add(l);
  }

  // --- Bell-test optical bench (north side) ---
  const bench = new THREE.Group();
  boxAt(bench, 3.8, 0.08, 1.3, std(0x2a2f38, { metalness: 0.7, roughness: 0.3 }), 0, 0.95, 0);
  for (const s of [-1, 1]) for (const t of [-1, 1]) boxAt(bench, 0.1, 0.92, 0.1, std(0x1a1d22, { metalness: 0.6 }), s * 1.75, 0.46, t * 0.55);
  boxAt(bench, 0.5, 0.18, 0.22, std(0x3a3f4a, { metalness: 0.6 }), -1.55, 1.08, 0); // laser
  boxAt(bench, 0.12, 0.12, 0.12, basic(0xff6aff), -0.6, 1.07, 0); // crystal
  for (const s of [-1, 1]) {
    boxAt(bench, 0.1, 0.16, 0.1, new THREE.MeshPhysicalMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.5, roughness: 0 }), 0.6, 1.07, s * 0.4); // beam splitter
    boxAt(bench, 0.22, 0.22, 0.18, std(0x111111, { metalness: 0.5 }), 1.6, 1.1, s * 0.45); // detector
    const led = boxAt(bench, 0.04, 0.04, 0.04, basic(0x4aff9a), 1.6, 1.25, s * 0.45); led.userData.tick = (t) => { led.visible = Math.sin(t * 7 + s * 2) > 0.3; };
  }
  bench.add(photonRun([[-1.3, 1.08, 0], [-0.6, 1.08, 0]], 0xff4aff, 2, 0.9));
  bench.add(photonRun([[-0.6, 1.08, 0], [0.6, 1.08, 0.4], [1.5, 1.1, 0.45]], 0xc8bfff, 3, 0.6));
  bench.add(photonRun([[-0.6, 1.08, 0], [0.6, 1.08, -0.4], [1.5, 1.1, -0.45]], 0xc8bfff, 3, 0.6));
  bench.position.set(CX - 0.6, 0, Z0 + 1.6);
  bench.userData.interact = { type: 'world', label: 'Bell test (Nobel 2022)', action: () => say(FACTS.bell) };
  group.add(bench);
  colliders.push({ minX: bench.position.x - 2, maxX: bench.position.x + 2, minZ: bench.position.z - 0.75, maxZ: bench.position.z + 0.75 });
  const benchSign = panel([['BELL TEST', 64, '#ffffff', 0.38, 'system-ui, sans-serif'], ['Nobel Prize in Physics 2022', 38, '#c8bfff', 0.7]], 2.4, 0.8);
  benchSign.position.set(bench.position.x, 2.6, Z0 + 0.06); group.add(benchSign);
  const bl = pictureLight(3.2, { color: 0xc8bfff, drop: 2.2, strength: 0.45 }); bl.position.set(bench.position.x, 3.25, Z0 + 0.05); group.add(bl);

  // --- Micius diorama (south side): ground station to satellite ---
  const dio = new THREE.Group();
  const hill = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.9, 7), std(0x3a3550, { flatShading: true })); hill.position.y = 0.45; dio.add(hill);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0xeeeeee, { metalness: 0.3 })); dome.position.y = 0.88; dio.add(dome);
  const sat = new THREE.Group();
  boxAt(sat, 0.35, 0.35, 0.5, std(0xd4a94a, { metalness: 0.7, roughness: 0.3 }), 0, 0, 0);
  for (const s of [-1, 1]) boxAt(sat, 0.9, 0.02, 0.32, std(0x1d2a5a, { metalness: 0.5, emissive: 0x0a1030 }), s * 0.65, 0, 0);
  const orbit = new THREE.Group(); orbit.position.y = 0.9; sat.position.set(1.4, 2.6, 0); orbit.add(sat); orbit.userData.spin = 0.25; dio.add(orbit);
  const beamLine = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6), basic(0xc8bfff, { transparent: true, opacity: 0.8 }));
  dio.add(beamLine);
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), basic(0xffffff)); pulse.add(glowSprite(0xc8bfff, 0.4, 0.9)); dio.add(pulse);
  const from = new THREE.Vector3(0, 0.95, 0), to = new THREE.Vector3();
  dio.userData.tick = (t) => {
    sat.getWorldPosition(to); dio.worldToLocal(to);
    const len = from.distanceTo(to); beamLine.scale.y = len; beamLine.position.copy(from).lerp(to, 0.5);
    beamLine.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    pulse.position.copy(from).lerp(to, (t * 0.6) % 1);
  };
  dio.position.set(X0 + 4.2, 0, Z0 + 2.4);
  dio.userData.interact = { type: 'world', label: 'Micius (2017)', action: () => say(FACTS.micius) };
  group.add(noRaycastExcept(dio));
  colliders.push({ minX: dio.position.x - 1.3, maxX: dio.position.x + 1.3, minZ: dio.position.z - 1.3, maxZ: dio.position.z + 1.3 });
  const dsign = panel([['MICIUS · 2017', 60, '#ffffff', 0.38, 'system-ui, sans-serif'], ['Quantum teleportation, ground to satellite', 34, '#c8bfff', 0.7]], 2.6, 0.75);
  dsign.position.set(dio.position.x, 0.5, dio.position.z + 1.45); dsign.rotation.x = -0.5; dsign.raycast = () => {}; group.add(dsign);

  return { light: [CX, 4.2, CZ, 26, 16], center: [CX, CZ] };
}

/** Keep the diorama clickable via its hill/dome only (lines and pulses ignore the ray). */
function noRaycastExcept(g) {
  g.traverse((o) => { if (o.isLine || o.isSprite || (o.isMesh && o.geometry?.type === 'CylinderGeometry' && o.geometry.parameters?.radiusTop === 0.008)) o.raycast = () => {}; });
  return g;
}
