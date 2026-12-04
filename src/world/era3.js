// OWNER: Person 2 (world).
// Era 3 (2026–2035) as "the near-future labs": a rich, lit gallery built around real research that
// is reaching people in these years. Facts on the wall panels are sourced; the future is marked
// SCENARIO or PLAN.
//   Main hall   — ECHO, a holographic assistant whose touch panels open and who talks when you walk
//                 up; delivery drones carrying parcels between two pads overhead; the road to AI
//                 on the walls (2012 → 2025, then "general AI?" as an open question).
//   Right 1     — service hall + sliding glass door: THE QUANTUM ROOM (dilution-refrigerator
//                 chandelier, surface-code patches 3×3/5×5/7×7, Bloch spheres).
//   Right 2     — service hall + sliding glass door: COMPUTE & ENERGY (live server aisle, hot aisle,
//                 IEA chart, Earth under a haze, turbines vs a smoking stack).
//   Left stairs — BIOTECH & PRECISION HEALTH (raised): DNA helix with an edit window, protein ribbon,
//                 a digital-twin body, a sequencer.
//   Left stairs — NANOTECH (raised): an animated assembly theatre (atoms → graphene → nanotube →
//                 fibre → product), mRNA delivery into a cell, quantum-dot vials, molecular machines.
// Era exhibits from eras.json stand in the hall (lunar-logistics), compute room (ocean-watch) and
// biotech room (field-lab). Returns the same layout shape as era1.js: { slot, ground, lights }.
import * as THREE from 'three';
import { glowSprite, noRaycast } from './fx.js';
import { pbr, tint } from './decor.js';
import { doubleDoor } from './doors.js';
import { palm } from './furnish.js';
import { basic, std, boxAt, cylAt, put, rnd, cargoLander, regolithTexture, heatGlobeTexture, satellite, ruggedCase, microscope, multirotor, monitor } from './era3Props.js';
import {
  infoPanel, glowTitle, proximity, holoAssistant, dronePad, droneFleet, quantumChandelier, blochSphere, surfaceCode,
  rackFaces, liveRack, neuralNet, smoke, windTurbine, hazyEarth, energyChart, heatShimmer, dnaHelix, proteinRibbon, bodyTwin,
  quantumDotRack, grapheneSheet, rotaxane, molecularMotor, futureFloor, flowLine, footRipples,
} from './era3Labs.js';
import { nanoAssembly, mrnaDelivery } from './era3Nano.js';
import { echoGuide } from './era3Guide.js';

const faceToward = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
const MINT = 0x4fe0a8;

/** Small replica on an exhibit stand (replaces the plain ball for era-3 exhibits). */
export function exhibitModel3(id) {
  if (id === 'lunar-logistics') {
    const g = new THREE.Group();
    const moon = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.05, 32), new THREE.MeshStandardMaterial({ map: regolithTexture(), roughness: 1 })); moon.position.y = -0.38; g.add(moon);
    const l = cargoLander(0.17); l.position.y = -0.36; g.add(l);
    g.userData.spin = 0.3;
    return noRaycast(g);
  }
  if (id === 'ocean-watch') {
    const g = new THREE.Group(), tex = heatGlobeTexture();
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 20), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3, roughness: 0.6 }));
    globe.userData.spin = 0.4; g.add(globe);
    const orbit = new THREE.Group(); orbit.rotation.x = 0.5; g.add(orbit);
    const sat = satellite(0.35); sat.position.x = 0.48; orbit.add(sat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.004, 4, 64), basic(0x6ad0ff, { transparent: true, opacity: 0.5 })); ring.rotation.x = Math.PI / 2; orbit.add(ring);
    orbit.userData.spin = 0.9;
    return noRaycast(g);
  }
  if (id === 'field-lab') {
    const g = new THREE.Group();
    const c = ruggedCase(true, { w: 0.5, d: 0.32, h: 0.18 }); c.position.y = -0.4; g.add(c);
    const mic = microscope(); mic.scale.setScalar(0.8); mic.position.set(-0.08, -0.22, 0.02); g.add(mic);
    const d = multirotor(4, 0.22, { body: 0x2a3a2e }); d.position.set(0.12, 0.05, 0); g.add(d);
    d.userData.tick = (t) => { d.position.y = 0.05 + Math.sin(t * 1.4) * 0.06; for (const r of d.userData.rotors) r.rotation.y += 0.5; };
    return noRaycast(g);
  }
  return null;
}

/**
 * Builds the era-3 wing. kit: { GZ, style, steps, doors }.
 * Returns { slot(id) -> {x,y,z,rotY,easel}, ground(x,z) -> height|null, lights: [[x,y,z]...] }.
 */
export function buildEra3Wing(group, colliders, kit) {
  const { GZ, style, doors } = kit;
  const H = 7, T = 0.4, DOOR_W = 2.6;
  const R1 = GZ + 8, R2 = GZ - 4, L1 = GZ + 8, L2 = GZ - 4;
  const deco = new THREE.Group(); group.add(deco); // decoration: made non-raycastable at the end
  const walls = style.walls;
  const white = std(0xe9eeec, { roughness: 0.35 });
  const slate = std(0x1b2427, { metalness: 0.6, roughness: 0.3 });
  const glowLine = basic(MINT);
  const wall = (x, z, w, d, h = H, mat = walls, y0 = 0) => {
    const m = boxAt(group, w, h, d, mat, x, y0 + h / 2, z);
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    return m;
  };
  const floorAt = (x0, x1, z0, z1, y = 0, mat = futureFloor(x1 - x0, z1 - z0)) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat); f.rotation.x = -Math.PI / 2; f.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); group.add(f); return f; };
  const ceilAt = (x0, x1, z0, z1, y, mat) => { const c = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat); c.rotation.x = Math.PI / 2; c.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); group.add(c); return c; };
  const block = (x, z, hw, hd = hw) => colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
  const add = (obj, x, y, z, rotY = 0) => put(deco, obj, x, y, z, rotY);
  const floorLine = (x0, z0, x1, z1, y = 0.006) => { const len = Math.hypot(x1 - x0, z1 - z0); const m = flowLine(len); m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(x1 - x0, z1 - z0); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); deco.add(m); };
  const pedestal = (x, y, z, h = 0.9, r = 0.4) => { cylAt(deco, r, r + 0.05, h, white, x, y + h / 2, z, 32); const rim = new THREE.Mesh(new THREE.TorusGeometry(r + 0.01, 0.012, 4, 48), glowLine); rim.rotation.x = Math.PI / 2; rim.position.set(x, y + h, z); deco.add(rim); block(x, z, r + 0.1); return y + h; };

  // ================= main hall =================
  floorAt(-8, 8, GZ - 15, GZ + 15);
  ceilAt(-8, 8, GZ - 15, GZ + 15, H, std(0x0f1517, { roughness: 0.8 }));
  wall(0, GZ - 15, 16, T); wall(0, GZ + 15, 16, T);
  const segs = (x, gaps) => {
    let z0 = GZ - 15;
    for (const gz of [...gaps].sort((a, b) => a - b)) {
      const a = z0, b = gz - DOOR_W / 2; wall(x, (a + b) / 2, T, b - a);
      boxAt(group, T, H - 3.6, DOOR_W, walls, x, 3.6 + (H - 3.6) / 2, gz);
      for (const s of [-1, 1]) boxAt(deco, 0.06, 3.6, 0.06, glowLine, x - Math.sign(x) * 0.21, 1.8, gz + s * DOOR_W / 2); // lit door frame
      boxAt(deco, 0.06, 0.06, DOOR_W, glowLine, x - Math.sign(x) * 0.21, 3.6, gz);
      z0 = gz + DOOR_W / 2;
    }
    wall(x, (z0 + GZ + 15) / 2, T, GZ + 15 - z0);
  };
  segs(-8, [L2, L1]); segs(8, [R2, R1]);
  const lines = (x, gaps) => { // base light line + top band along the walls (skip doorways)
    let z0 = GZ - 14.8;
    const run = (a, b) => { if (b - a > 0.05) { boxAt(deco, 0.04, 0.04, b - a, glowLine, x, 0.12, (a + b) / 2); boxAt(deco, 0.06, 0.25, b - a, slate, x, H - 0.5, (a + b) / 2); } };
    for (const gz of [...gaps].sort((a, b) => a - b)) { run(z0, gz - DOOR_W / 2); z0 = gz + DOOR_W / 2; }
    run(z0, GZ + 14.8);
  };
  lines(-7.78, [L2, L1]); lines(7.78, [R2, R1]);
  kit.steps(group, { x0: -7.8, x1: 7.8, zFront: GZ + 11.7, to: GZ + 14.8, rising: 1, mat: slate, nosing: glowLine });
  for (const z of [GZ + 11, GZ + 5, GZ - 1, GZ - 7, GZ - 13]) for (const x of [-7.35, 7.35]) { // slim lit pillars
    boxAt(group, 0.55, H, 0.55, white, x, H / 2, z);
    boxAt(deco, 0.04, H - 1.2, 0.1, glowLine, x - Math.sign(x) * 0.28, H / 2, z);
    block(x, z, 0.38);
  }
  for (const x of [-5.2, -2.2, 2.2, 5.2]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 29.4), basic(0xf2fffb)); s.rotation.x = Math.PI / 2; s.position.set(x, H - 0.01, GZ); deco.add(s); }
  for (let z = GZ - 12; z <= GZ + 12; z += 6) boxAt(deco, 15.6, 0.3, 0.25, slate, 0, H - 0.15, z);
  floorLine(1.2, R1, 7.8, R1); floorLine(1.2, R2, 7.8, R2); floorLine(-1.2, L1, -7.8, L1); floorLine(-1.2, L2, -7.8, L2);
  floorLine(-1.2, L2, -1.2, L1); floorLine(1.2, R2, 1.2, R1);
  for (const z of [GZ + 9, GZ - 7]) { const l = new THREE.PointLight(0xf4fffb, 26, 18, 1.5); l.position.set(0, H - 1, z); group.add(l); }

  // ECHO, the holographic assistant (wakes as you walk up)
  const prox = proximity(doors, 4.6); prox.group.position.set(0, 0, GZ + 1.5); group.add(prox.group); prox.register();
  add(holoAssistant(prox, { guide: !!kit.cam }), 0, 0, GZ + 1.5);
  block(0, GZ + 1.5, 1.95);
  const echoSign = infoPanel(1.8, 0.75, { tag: 'SCENARIO', title: 'ECHO, a concept assistant', body: ['Walk up and it wakes. Today’s assistants already talk, see and write code; a truly general AI does not exist yet.'] });
  echoSign.rotation.x = -0.5; add(echoSign, 0, 0.62, GZ + 3.85);
  cylAt(deco, 0.04, 0.04, 0.5, slate, 0, 0.25, GZ + 3.75, 8);

  // a neural network sculpture hanging over the back of the hall
  add(neuralNet([5, 8, 8, 6, 3], 8, 1.6), 0, 4.6, GZ - 8);
  for (const x of [-4, 4]) cylAt(deco, 0.008, 0.008, H - 5.4, slate, x, (H + 5.4) / 2, GZ - 8, 4);

  // drones carrying parcels between two pads, overhead
  for (const [x, z] of [[-4.5, GZ + 14.3], [4.5, GZ + 14.3], [-4.5, GZ - 14.3], [4.5, GZ - 14.3]]) {
    add(dronePad(z > GZ ? 3 : 2), x, 5.15, z, z > GZ ? Math.PI : 0);
    for (const s of [-0.6, 0.6]) { const st = boxAt(deco, 0.05, 0.6, 0.05, slate, x + s, 4.85, z + (z > GZ ? 0.35 : -0.35)); st.rotation.x = (z > GZ ? 1 : -1) * 0.6; }
  }
  add(droneFleet(5, { zA: GZ + 13.6, zB: GZ - 13.6, y: 5.65, lane: 4.5 }), 0, 0, 0);

  // the road to AI, on the walls
  const AI = [
    [-1, GZ + 3.4, '2012', 'Deep learning sees', ['A deep neural network, AlexNet, wins the ImageNet image-recognition challenge by a wide margin.'], 'papers.nips.cc (Krizhevsky, Sutskever, Hinton, 2012)'],
    [-1, GZ + 0.6, '2016', 'A machine masters Go', ['AlphaGo beats champion Lee Sedol 4–1 in Seoul, a game long thought too hard for computers.'], 'deepmind.google/research/alphago'],
    [-1, GZ - 9.2, '2017', 'The transformer', ['“Attention Is All You Need” introduces the transformer, the design behind today’s language models.'], 'arxiv.org/abs/1706.03762'],
    [-1, GZ - 11.8, '2020', 'Proteins, predicted', ['AlphaFold2 predicts protein structures; its team later predicts almost all 200 million known proteins.'], 'nobelprize.org/prizes/chemistry/2024'],
    [1, GZ + 0.6, '2022', 'AI in everyone’s hands', ['ChatGPT is released to the public in November 2022 and reaches millions of people within days.'], 'openai.com/index/chatgpt'],
    [1, GZ + 3.4, '2024', 'Two Nobel prizes', ['Physics: Hopfield and Hinton, for foundations of machine learning. Chemistry: Baker, Hassabis and Jumper, for protein design and AlphaFold.'], 'nobelprize.org/prizes/physics/2024'],
    [1, GZ - 9.2, 'SCENARIO · 2030s', 'General AI?', ['Systems that can learn almost any task a person can. Researchers disagree on whether, when and how. This panel is a question, not a prediction.'], ''],
    [1, GZ - 11.8, '2025', 'Drones that deliver', ['Zipline reported 1.6 million autonomous deliveries worldwide by September 2025, many of them medical supplies.'], 'gna.org.gh (Ghana News Agency, Sept 2025)'],
  ];
  for (const [side, z, tag, title, body, source] of AI) add(infoPanel(2.2, 1.55, { tag, title, body, source, accent: tag.startsWith('SCEN') ? '#ffb35c' : '#4fe0a8' }), side * 7.76, 2.3, z, side < 0 ? Math.PI / 2 : -Math.PI / 2);
  add(glowTitle('THE ROAD TO AI', 3.2, 0.4), -7.76, 3.6, GZ + 2, Math.PI / 2);
  add(glowTitle('THE ROAD TO AI', 3.2, 0.4), 7.76, 3.6, GZ + 2, -Math.PI / 2);
  for (const x of [-6.4, 6.4]) { add(palm(), x, 0, GZ + 10.3); block(x, GZ + 10.3, 0.45); }
  for (const x of [-3.4, 3.4]) { const b = new THREE.Group(); boxAt(b, 1.8, 0.1, 0.5, white, 0, 0.45, 0); boxAt(b, 1.6, 0.4, 0.3, slate, 0, 0.2, 0); add(b, x, 0, GZ + 6.4, x < 0 ? 0.35 : -0.35); block(x, GZ + 6.4, 0.9, 0.4); }

  const doorTitle = (text, x, z, rotY) => add(glowTitle(text, 3.4, 0.42), x, 4.15, z, rotY);
  doorTitle('QUANTUM →', 7.77, R1, -Math.PI / 2);
  doorTitle('COMPUTE & ENERGY →', 7.77, R2, -Math.PI / 2);
  doorTitle('BIOTECH & HEALTH ↑', -7.77, L1, Math.PI / 2);
  doorTitle('NANOTECH ↑', -7.77, L2, Math.PI / 2);

  // ================= right rooms: service hall + sliding glass door =================
  const CX0 = 8.2, CX1 = 12.6, CH = 3.6, cw = DOOR_W / 2, RX0 = 12.8, RX1 = 22.4, RH = 5.5;
  function rightRoom(doorZ, wallMat, ceilMat) {
    floorAt(8, CX1 + 0.3, doorZ - cw, doorZ + cw, 0.001);
    ceilAt(8, CX1 + 0.3, doorZ - cw, doorZ + cw, CH, std(0x0f1517));
    for (const s of [-1, 1]) {
      wall((CX0 + CX1) / 2, doorZ + s * (cw + T / 2), CX1 - CX0, T, CH, slate);
      boxAt(deco, CX1 - CX0, 0.04, 0.04, glowLine, (CX0 + CX1) / 2, 0.1, doorZ + s * (cw - 0.02));
    }
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(CX1 - CX0, 0.12), basic(0xf2fffb)); strip.rotation.x = Math.PI / 2; strip.position.set((CX0 + CX1) / 2, CH - 0.01, doorZ); deco.add(strip);
    const z0 = doorZ - 5, z1 = doorZ + 5, cx = (RX0 + RX1) / 2;
    floorAt(RX0, RX1, z0, z1, 0.002);
    for (const [a, b] of [[z0, doorZ - cw], [doorZ + cw, z1]]) wall(CX1 + T / 2, (a + b) / 2, T, b - a, RH, wallMat);
    boxAt(group, T, RH - 3.6, DOOR_W, wallMat, CX1 + T / 2, 3.6 + (RH - 3.6) / 2, doorZ);
    wall(RX1 + T / 2, doorZ, T, z1 - z0 + T, RH, wallMat);
    wall(cx, z0 - T / 2, RX1 - RX0 + T * 2, T, RH, wallMat);
    wall(cx, z1 + T / 2, RX1 - RX0 + T * 2, T, RH, wallMat);
    ceilAt(RX0, RX1, z0, z1, RH, ceilMat);
    const { group: dg, door } = doubleDoor(DOOR_W - 0.1, 3.4, { theme: 'lab' });
    dg.position.set(CX1 + T / 2, 0, doorZ); dg.rotation.y = Math.PI / 2; group.add(dg);
    doors.add(door, dg, { allow: true });
    return { z0, z1, cx, cz: doorZ };
  }

  // ---------- THE QUANTUM ROOM ----------
  const q = rightRoom(R1, std(0x141826, { roughness: 0.6 }), std(0x090b12));
  add(glowTitle('THE QUANTUM ROOM', 3.6, 0.45, '#e8d8ff'), RX1 - 0.06, 4.5, q.cz, -Math.PI / 2);
  add(quantumChandelier(), q.cx + 0.4, RH - 0.25, q.cz);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.025, 6, 64), std(0xd4a646, { metalness: 1, roughness: 0.25 })); rail.rotation.x = Math.PI / 2; rail.position.set(q.cx + 0.4, 0.95, q.cz); deco.add(rail);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; cylAt(deco, 0.02, 0.02, 0.95, slate, q.cx + 0.4 + Math.cos(a) * 1.45, 0.475, q.cz + Math.sin(a) * 1.45, 6); }
  block(q.cx + 0.4, q.cz, 1.5);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.4, 48), basic(0x8fe0ff, { transparent: true, opacity: 0.08, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.set(q.cx + 0.4, 0.01, q.cz); deco.add(pool);
  [[3, -2.4], [5, 0], [7, 2.6]].forEach(([d, dz]) => { add(surfaceCode(d, 0.2), RX1 - 0.05, 2.5, q.cz + dz, -Math.PI / 2); add(glowTitle(`${d} × ${d}`, 0.9, 0.22, '#bff7e2'), RX1 - 0.05, 3.55, q.cz + dz, -Math.PI / 2); });
  add(infoPanel(2.6, 1.6, { tag: '2024', title: 'Errors that shrink as the chip grows', body: ['Google’s Willow chip encoded qubits in 3×3, 5×5 and 7×7 grids. Each step up roughly halved the error rate: “below threshold”, a goal since 1995.'], source: 'blog.google/technology/research/google-willow-quantum-chip' }), q.cx - 1.5, 2.2, q.z0 + 0.03);
  add(infoPanel(2.6, 1.6, { tag: 'PLAN · 2029', title: 'A fault-tolerant machine', body: ['IBM plans “Starling”: 200 logical qubits running 100 million operations, in a new data centre in Poughkeepsie, New York. A plan, not yet a fact.'], source: 'newsroom.ibm.com (10 June 2025)', accent: '#ffb35c' }), q.cx + 2.0, 2.2, q.z0 + 0.03);
  add(infoPanel(2.6, 1.6, { tag: '2016', title: 'Quantum computers you can use', body: ['IBM put a 5-qubit quantum processor on the cloud in May 2016. Anyone could run experiments on real qubits from a browser.'], source: 'uk.newsroom.ibm.com (4 May 2016)' }), q.cx + 0.4, 2.2, q.z1 - 0.03, Math.PI);
  for (const [x, z] of [[RX0 + 1.4, q.z0 + 1.6], [RX0 + 1.4, q.z1 - 1.6], [RX1 - 1.4, q.z1 - 1.6]]) { const top = pedestal(x, 0, z, 0.9, 0.35); add(blochSphere(0.42), x, top + 0.6, z); }
  const qLight = new THREE.PointLight(0xb48cff, 10, 9, 1.6); qLight.position.set(q.cx - 2, 4, q.cz); group.add(qLight);

  // ---------- COMPUTE & ENERGY ----------
  const ce = rightRoom(R2, std(0x161c1e, { roughness: 0.6 }), std(0x0b0f10));
  add(glowTitle('COMPUTE & ENERGY', 3.6, 0.45, '#ffd9b0'), RX1 - 0.06, 4.6, ce.cz, -Math.PI / 2);
  const faces = rackFaces('#5ab0ff'); const fx = new THREE.Object3D(); fx.userData.tick = faces.tick; deco.add(fx);
  for (const side of [-1, 1]) {
    const zr = ce.cz + side * 2.6;
    for (let i = 0; i < 7; i++) add(liveRack(faces), 14.4 + i * 0.72, 0, zr, side < 0 ? 0 : Math.PI);
    block(16.56, zr, 2.6, 0.5);
    add(heatShimmer(4.4, 2.6), 17.0, 1.4, ce.cz + side * 3.5, 0);
    add(glowSprite(0xff6a3a, 3.5, 0.18), 16.5, 1.2, ce.cz + side * 4.0);
    for (const [dz, col] of [[side * 1.9, 0x3a8aff], [side * 3.4, 0xff5a3a]]) { const p = cylAt(deco, 0.09, 0.09, RX1 - RX0, std(col, { metalness: 0.6, roughness: 0.3, emissive: col, emissiveIntensity: 0.25 }), (RX0 + RX1) / 2, 4.6, ce.cz + dz, 12); p.rotation.z = Math.PI / 2; }
  }
  const aisle = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.4), basic(0x3a8aff, { transparent: true, opacity: 0.12, depthWrite: false })); aisle.rotation.x = -Math.PI / 2; aisle.position.set(16.6, 0.01, ce.cz); deco.add(aisle);
  add(energyChart(3.6, 2.0), RX1 - 0.05, 3.05, ce.cz, -Math.PI / 2);
  add(hazyEarth(0.65), 17.2, 3.7, ce.cz);
  boxAt(group, 0.9, 0.8, 3.4, white, RX1 - 0.9, 0.4, ce.cz); block(RX1 - 0.9, ce.cz, 0.5, 1.75);
  for (let i = 0; i < 3; i++) add(windTurbine(0.9 + i * 0.15), RX1 - 1.05 + (i % 2) * 0.25, 0.8, ce.cz + 0.5 + i * 0.4, -Math.PI / 2);
  for (let i = 0; i < 3; i++) { const sp = boxAt(deco, 0.35, 0.02, 0.25, std(0x1a2a5a, { metalness: 0.4, emissive: 0x081428 }), RX1 - 0.75, 0.9, ce.cz + 0.6 + i * 0.32); sp.rotation.z = 0.5; }
  cylAt(deco, 0.09, 0.12, 0.9, std(0x8a7a6a, { roughness: 0.8 }), RX1 - 0.9, 1.25, ce.cz - 1.2, 12);
  boxAt(deco, 0.5, 0.3, 0.5, std(0x5a4a3a), RX1 - 0.9, 0.95, ce.cz - 1.2);
  add(smoke(16), RX1 - 0.9, 1.7, ce.cz - 1.2, -Math.PI / 2);
  add(infoPanel(2.4, 1.75, { tag: 'NOW', title: 'Clean power, rising demand', body: ['Coal is the largest single source of data-centre electricity today (about 30%); renewables supply about 27%.', 'Renewables are expected to meet about half of the new demand; gas and coal much of the rest.'], source: 'IEA, Energy and AI (2025) · iea.org/reports/energy-and-ai', accent: '#ffb35c' }), RX0 + 0.06, 2.3, ce.cz - 3.4, Math.PI / 2);
  const ceBlue = new THREE.PointLight(0x5ab0ff, 12, 9, 1.6); ceBlue.position.set(16.5, 4.2, ce.cz); group.add(ceBlue);

  // ================= left raised rooms up stairs =================
  const RISE = 1.2, STEP = 0.15, RUN = 0.4, NSTEP = Math.round(RISE / STEP), STAIR_END = -8 - NSTEP * RUN; // -11.2
  const raised = [];
  const blockMat = std(0x1d2629, { roughness: 0.6, metalness: 0.3 });
  const lightFloor = pbr('terrazzo', { rx: 3, ry: 3, color: tint('#cfd8d5', 0.6), roughness: 0.35 });
  function raisedRoom({ z0, z1, doorZ, wallMat, title, titleColor, ceilMat, floorMat }) {
    const x0 = -18, x1 = -8.2, rcx = (x0 + x1) / 2, rcz = (z0 + z1) / 2;
    boxAt(group, STAIR_END - x0, RISE, z1 - z0, blockMat, (x0 + STAIR_END) / 2, RISE / 2, rcz);
    for (const [a, b] of [[z0, doorZ - DOOR_W / 2], [doorZ + DOOR_W / 2, z1]]) {
      boxAt(group, -8 - STAIR_END, RISE, b - a, blockMat, (STAIR_END - 8) / 2, RISE / 2, (a + b) / 2);
      colliders.push({ minX: STAIR_END, maxX: -8, minZ: a, maxZ: b });
    }
    const fm = (w, d) => (floorMat ? floorMat(w, d) : lightFloor);
    floorAt(x0, STAIR_END, z0, z1, RISE + 0.003, fm(STAIR_END - x0, z1 - z0));
    floorAt(STAIR_END, x1, z0, doorZ - DOOR_W / 2, RISE + 0.003, fm(x1 - STAIR_END, doorZ - DOOR_W / 2 - z0));
    floorAt(STAIR_END, x1, doorZ + DOOR_W / 2, z1, RISE + 0.003, fm(x1 - STAIR_END, z1 - doorZ - DOOR_W / 2));
    for (let k = 1; k <= NSTEP; k++) {
      const xs = -8 - RUN * (k - 1), h = STEP * k;
      boxAt(group, Math.abs(STAIR_END - xs), h, DOOR_W, white, (xs + STAIR_END) / 2, h / 2, doorZ);
      boxAt(deco, 0.04, 0.02, DOOR_W - 0.1, glowLine, xs - 0.03, h + 0.002, doorZ);
    }
    const len = Math.hypot(NSTEP * RUN, RISE), ang = Math.atan2(RISE, NSTEP * RUN), railH = 0.9;
    for (const s of [-1, 1]) { // glass balustrades with a lit handrail
      const zr = doorZ + s * (DOOR_W / 2 - 0.1);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(len, railH), new THREE.MeshStandardMaterial({ color: 0xbfe8dc, transparent: true, opacity: 0.18, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }));
      glass.rotation.z = -ang; glass.position.set((STAIR_END - 8) / 2, RISE / 2 + railH / 2 + 0.05, zr); deco.add(glass);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.05), glowLine); rail.rotation.z = -ang; rail.position.set((STAIR_END - 8) / 2, RISE / 2 + railH + 0.05, zr); deco.add(rail);
    }
    const wh = H - RISE;
    wall(x0 - T / 2, rcz, T, z1 - z0 + T, wh, wallMat, RISE); wall(rcx, z0 - T / 2, x1 - x0 + T, T, wh, wallMat, RISE); wall(rcx, z1 + T / 2, x1 - x0 + T, T, wh, wallMat, RISE);
    ceilAt(x0, x1, z0, z1, H, ceilMat);
    for (const x of [-16, -12.5]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.14, z1 - z0 - 1), basic(0xf2fffb)); s.rotation.x = Math.PI / 2; s.position.set(x, H - 0.01, rcz); deco.add(s); }
    add(glowTitle(title, 3.8, 0.48, titleColor), x0 + 0.06, RISE + 4.4, rcz, Math.PI / 2);
    raised.push({ z0, z1, doorZ });
    return { x0, x1, rcx, rcz, z0, z1 };
  }

  // ---------- BIOTECH & PRECISION HEALTH ----------
  const bio = raisedRoom({ z0: GZ + 3.2, z1: GZ + 12.8, doorZ: L1, wallMat: std(0xe4ecea, { roughness: 0.5 }), title: 'BIOTECH & PRECISION HEALTH', titleColor: '#2a8a6a', ceilMat: std(0xdfe8e5) });
  const dnaBase = pedestal(-15.3, RISE, bio.rcz, 0.25, 0.8);
  add(dnaHelix(4.0, 0.5, 4), -15.3, dnaBase, bio.rcz);
  add(glowSprite(0x7ad8ff, 3.5, 0.15), -15.3, RISE + 2.4, bio.rcz);
  const protTop = pedestal(-12.9, RISE, bio.z0 + 1.3, 0.9, 0.45);
  add(proteinRibbon(0.75), -12.9, protTop + 0.05, bio.z0 + 1.3);
  const twinTop = pedestal(-16.9, RISE, bio.z1 - 1.3, 0.12, 0.6);
  add(bodyTwin(1.75), -16.9, twinTop, bio.z1 - 1.3);
  const seq = new THREE.Group(); boxAt(seq, 0.9, 0.8, 0.6, white, 0, 0.4, 0); boxAt(seq, 0.7, 0.05, 0.4, std(0x20282a), 0, 0.82, 0);
  const sm = monitor(0.8, 0.5, 'bars', { stand: true }); sm.position.set(0, 1.25, -0.1); seq.add(sm);
  add(seq, -17.4, RISE, bio.z0 + 1.0, Math.PI / 2); block(-17.4, bio.z0 + 1.0, 0.4, 0.5);
  add(infoPanel(2.4, 1.65, { tag: '2024', title: 'A Nobel for predicting proteins', body: ['AlphaFold2 predicts a protein’s 3D shape from its sequence. Its makers shared the 2024 Chemistry Nobel with David Baker, who designs new proteins.'], source: 'nobelprize.org/prizes/chemistry/2024/press-release', light: true, accent: '#2a8a6a' }), -14.9, RISE + 2.3, bio.z0 + 0.03);
  add(infoPanel(2.4, 1.65, { tag: '2025', title: 'A gene edit made for one baby', body: ['Doctors at CHOP and Penn built a base-editing therapy for a single infant, KJ, with a rare liver disorder, in about six months. It reached his liver in lipid nanoparticles.'], source: 'penntoday.upenn.edu (May 2025)', light: true, accent: '#2a8a6a' }), -13.4, RISE + 2.3, bio.z1 - 0.03, Math.PI);
  const bioLight = new THREE.PointLight(0xdff8ff, 10, 9, 1.6); bioLight.position.set(-14.5, H - 1.2, bio.rcz); group.add(bioLight);

  // ---------- NANOTECH ----------
  const nano = raisedRoom({ z0: GZ - 8.8, z1: GZ + 0.8, doorZ: L2, wallMat: std(0x12161c, { roughness: 0.6 }), title: 'NANOTECH', titleColor: '#9fe8ff', ceilMat: std(0x0a0c10), floorMat: (w, d) => futureFloor(w, d, { tone: '#0a1016', seam: '#9fe8ff' }) });
  // the assembly theatre: atoms → graphene → nanotube → fibre → a product, on a loop
  add(nanoAssembly(), -14.9, RISE, nano.rcz, Math.PI / 2); block(-14.9, nano.rcz, 1.45);
  add(grapheneSheet(2.0, 1.3), nano.x0 + 0.15, RISE + 2.4, nano.rcz - 3.1, Math.PI / 2);
  add(infoPanel(2.2, 1.6, { tag: 'SCALE', title: 'How small is a nanometre?', body: ['A billionth of a metre. A sheet of paper is about 100,000 nanometres thick; a strand of DNA is about 2.5 nanometres wide.'], source: 'nano.gov/nanotech-101/what/nano-size', accent: '#9fe8ff' }), nano.x0 + 0.03, RISE + 2.4, nano.rcz + 3.1, Math.PI / 2);
  boxAt(group, 2.2, 0.06, 0.7, white, -15.6, RISE + 0.9, nano.z0 + 0.45); boxAt(deco, 2.0, 0.84, 0.6, slate, -15.6, RISE + 0.45, nano.z0 + 0.45); block(-15.6, nano.z0 + 0.45, 1.1, 0.4);
  add(quantumDotRack(8), -15.6, RISE + 0.93, nano.z0 + 0.45);
  boxAt(deco, 1.6, 0.04, 0.1, basic(0x9a6aff), -15.6, RISE + 1.8, nano.z0 + 0.3);
  add(glowSprite(0x9a6aff, 2.2, 0.25), -15.6, RISE + 1.4, nano.z0 + 0.5);
  add(infoPanel(2.2, 1.5, { tag: '2023', title: 'Size decides the colour', body: ['Quantum dots are crystals a few nanometres wide: the smaller they are, the bluer they glow. Their discoverers won the 2023 Chemistry Nobel.'], source: 'nobelprize.org/prizes/chemistry/2023/press-release', accent: '#9fe8ff' }), -15.6, RISE + 2.75, nano.z0 + 0.03);
  const rotTop = pedestal(-13.0, RISE, nano.z1 - 1.3, 0.95, 0.45); add(rotaxane(1.4), -13.0, rotTop + 0.45, nano.z1 - 1.3);
  const motTop = pedestal(-15.0, RISE, nano.z1 - 1.3, 0.95, 0.4); add(molecularMotor(), -15.0, motTop + 0.05, nano.z1 - 1.3);
  add(infoPanel(2.4, 1.55, { tag: '2016', title: 'Machines made of molecules', body: ['Rings that shuttle along an axle and rotors that spin one way: the designers of molecular machines won the 2016 Chemistry Nobel.'], source: 'nobelprize.org/prizes/chemistry/2016/press-release', accent: '#9fe8ff' }), -14.0, RISE + 2.6, nano.z1 - 0.03, Math.PI);
  const lnpTop = pedestal(-12.6, RISE, nano.z0 + 1.6, 0.8, 0.4); add(mrnaDelivery(), -12.6, lnpTop + 0.55, nano.z0 + 1.6);
  add(infoPanel(1.9, 1.35, { tag: '2023', title: 'Medicine in a fat bubble', body: ['mRNA vaccines travel inside lipid nanoparticles. The mRNA work behind them won the 2023 Nobel in Physiology or Medicine.'], source: 'nobelprize.org/prizes/medicine/2023/press-release', accent: '#9fe8ff' }), -12.0, RISE + 2.4, nano.z0 + 0.03);
  const nanoLight = new THREE.PointLight(0x9fe8ff, 9, 9, 1.6); nanoLight.position.set(-14.5, H - 1.4, nano.rcz); group.add(nanoLight);

  // motes of light drifting up through the hall
  const sparks = new THREE.Group();
  for (let i = 0; i < 24; i++) { const s = glowSprite(MINT, 0.12, 0.6); s.position.set(-6 + rnd() * 12, 1 + rnd() * 5, GZ - 13 + rnd() * 26); sparks.add(s); }
  sparks.userData.tick = (t) => { sparks.children.forEach((s, i) => { s.position.y = 1 + ((t * 0.08 + i * 0.37) % 1) * 5; }); };
  deco.add(sparks);

  noRaycast(deco);

  const ground = (x, z) => {
    if (x > -8) return null;
    for (const r of raised) {
      if (z < r.z0 || z > r.z1) continue;
      if (x > STAIR_END && Math.abs(z - r.doorZ) < DOOR_W / 2) return Math.min(RISE, (Math.floor((-8 - x) / RUN) + 1) * STEP);
      return RISE;
    }
    return null;
  };

  // ECHO, the roaming guide, and footstep ripples (need the live camera from museumScene)
  if (kit.cam) {
    const inside = (x, z) => x > -18.5 && x < 23 && z > GZ - 15.5 && z < GZ + 15.5;
    const welcome = { tag: 'CONCEPT · SCENARIO', title: 'Hello, I’m ECHO', pages: [
      'I’m an imagined assistant for this museum, not a real product. Walk on and I’ll come with you and explain what you’re looking at.',
      'Real assistants today can talk, see, write code and search. A truly general AI, one that learns any task a person can, does not exist yet.',
      'Right: the Quantum room and Compute & Energy. Left, up the stairs: Biotech & Health and Nanotech. Look up for the delivery drones.',
    ] };
    const spots = [
      { x: 0, z: GZ + 11, r: 4, tag: 'WELCOME', title: '2026–2035: the near future', pages: ['Everything on these walls really happened or is a published plan. Anything imagined is marked SCENARIO.', 'Walk to the middle of the hall to meet me on my dais.'] },
      { x: -5.6, z: GZ + 2, r: 2.8, tag: 'THE ROAD TO AI', title: 'How machines learned', pages: ['2012: a neural network, AlexNet, wins an image-recognition contest by a wide margin.', '2016: AlphaGo beats Lee Sedol at Go. 2017: the transformer design behind today’s language models.'], source: 'papers.nips.cc · arxiv.org/abs/1706.03762' },
      { x: 5.6, z: GZ + 2, r: 2.8, tag: 'THE ROAD TO AI', title: 'AI reaches everyone', pages: ['November 2022: ChatGPT is released to the public and reaches millions of people within days.', '2024: Nobel prizes in physics and chemistry go to work on machine learning and AlphaFold.'], source: 'nobelprize.org/prizes/physics/2024' },
      { x: 0, z: GZ - 7.5, r: 3.2, tag: 'HOW IT WORKS', title: 'A neural network', pages: ['Each dot above is a “neuron” and each line a weight. Training nudges the weights, millions or billions of them, until the answers get better.'] },
      { x: 5.6, z: GZ - 10.5, r: 2.8, tag: 'SCENARIO', title: 'General AI?', pages: ['No one has built it yet. Researchers disagree on whether, when and how. Treat this wall as a question, not a prediction.'] },
      { x: -5.6, z: GZ - 10.5, r: 2.8, tag: 'THE ROAD TO AI', title: 'Proteins, predicted', pages: ['AlphaFold2 predicts a protein’s 3D shape from its sequence, a problem biologists had worked on for 50 years.'], source: 'nobelprize.org/prizes/chemistry/2024' },
      { x: 0, z: GZ - 13, r: 3, tag: 'LOOK UP', title: 'Delivery drones', pages: ['These drones carry parcels between two pads. Real ones already fly: Zipline reported 1.6 million deliveries by September 2025, many of them medical supplies.'], source: 'gna.org.gh (Sept 2025)' },
      { x: 17.6, z: R1, r: 5.2, tag: 'QUANTUM', title: 'Computers that use qubits', pages: ['A qubit can hold a blend of 0 and 1. Many qubits together can explore problems in ways normal bits cannot.', 'The hard part is errors. In 2024 Google’s Willow chip showed errors shrinking as its grid of qubits grew: 3×3, 5×5, 7×7, on the wall.', 'The gold chandelier is a dilution refrigerator. It keeps the chip colder than outer space.'], source: 'blog.google/technology/research/google-willow-quantum-chip' },
      { x: 17.6, z: R2, r: 5.2, tag: 'COMPUTE & ENERGY', title: 'The cost of thinking machines', pages: ['Data centres used about 415 TWh of electricity in 2024, roughly 1.5% of the world’s total. The IEA expects about 945 TWh by 2030.', 'Renewables are growing fast, but today coal still supplies about 30% of data-centre power. Clean energy is racing the demand.'], source: 'IEA, Energy and AI (2025)' },
      { x: -14, z: L1, r: 5, raised: true, tag: 'BIOTECH & HEALTH', title: 'Medicine made for one person', pages: ['AlphaFold predicts protein shapes; its makers shared the 2024 Chemistry Nobel with David Baker, who designs new proteins.', 'In 2025, doctors at CHOP and Penn built a gene edit for one baby, KJ, in about six months. It reached his liver in lipid nanoparticles.'], source: 'penntoday.upenn.edu (May 2025)' },
      { x: -14, z: L2, r: 5, raised: true, tag: 'NANOTECH', title: 'Building from atoms up', pages: ['Watch the stage: carbon atoms bond into graphene, the sheet becomes a nanotube, tubes become fibre, and fibre ends up in real products.', 'A nanometre is a billionth of a metre. At that size, materials change: gold looks red, and a crystal’s size sets its colour.', 'On the pedestal by the wall: how mRNA medicine gets into a cell, carried by a lipid nanoparticle.'], source: 'nano.gov · nobelprize.org' },
    ];
    deco.add(echoGuide({ cam: kit.cam, home: new THREE.Vector3(0, 2.35, GZ + 1.5), dock: 4.6, inside, welcome, spots }));
    deco.add(footRipples(kit.cam, (x, z) => ground(x, z) ?? 0, inside));
    noRaycast(deco);
  }

  const SLOTS = {
    'lunar-logistics': { x: 4.6, y: 0, z: GZ - 7.6, rotY: faceToward(4.6, GZ - 7.6, 0, GZ - 4), easel: { x: -4.6, z: GZ - 7.6, rotY: faceToward(-4.6, GZ - 7.6, 0, GZ - 4) } },
    'ocean-watch': { x: 13.9, y: 0, z: ce.cz + 3.6, rotY: faceToward(13.9, ce.cz + 3.6, CX1, R2), easel: { x: 5.9, z: R2 + 2.6, rotY: faceToward(5.9, R2 + 2.6, 0, R2 + 1) } },
    'field-lab': { x: -11.9, y: RISE, z: bio.z1 - 1.4, rotY: faceToward(-11.9, bio.z1 - 1.4, -9, L1), easel: { x: -5.9, z: L1 + 2.6, rotY: faceToward(-5.9, L1 + 2.6, 0, L1 + 1) } },
  };
  const spare = [{ x: -4.6, z: GZ - 2 }, { x: 4.6, z: GZ - 2 }, { x: -4.6, z: GZ + 9 }];
  return {
    slot(id, i) { return SLOTS[id] || { ...spare[i % 3], y: 0, rotY: spare[i % 3].x < 0 ? Math.PI / 2 : -Math.PI / 2 }; },
    ground,
    lights: [[q.cx + 2.5, 4.6, q.cz], [-14, 5.6, bio.rcz + 2], [-14, 5.6, nano.rcz - 2]],
  };
}
