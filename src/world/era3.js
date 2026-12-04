// OWNER: Person 2 (world).
// Era 3 (2026–2035, SCENARIO) as "the dormant archive": a dark, dusty, half-powered store of the
// near future that somebody forgot to switch off.
//   Main hall   — bare concrete, cable trays and a duct overhead, fluorescent tubes that flicker or
//                 have died, light shafts through the dust, a deactivated humanoid robot, glass
//                 cases of era devices, a hanging delivery drone, a cloud of phones on threads,
//                 hanging screens, a broken neon sign, a sparking cable, a ceiling drip into a puddle.
//   Right       — a short service hall ending in a steel walk-through door (not a portal):
//                 THE OCEAN ROOM, a glowing ocean-heat globe with orbiting satellites, a wall of old
//                 monitors and profiling floats hanging under rippling water light.
//   Left stairs — THE LUNAR DEPOT (raised): regolith floor, a cargo lander, a rover, cargo pods,
//                 a solar mast and Earth in a starry ceiling.
//   Left stairs — THE FIELD LAB (raised): workbench with microscope and an assistant on a laptop,
//                 rugged cases, a weather mast, grow boxes, a drone that takes off now and then.
// The three exhibits (lunar-logistics, ocean-watch, field-lab) stand in their rooms. Everything is
// an artistic depiction; labels only name kinds of objects and repeat names already in eras.json.
// Returns the same layout shape as era1.js: { slot, ground, lights }.
import * as THREE from 'three';
import { glowSprite, noRaycast, nightSkyTexture } from './fx.js';
import { pbr, tint } from './decor.js';
import { doubleDoor } from './doors.js';
import {
  basic, std, boxAt, cylAt, put, rnd, mats, grimeDecal, stencil, monitor, tubeFixture, lightShaft, beacon,
  sagCable, cableTray, duct, sparkingCable, dustMotes, puddleWithDrip, multirotor, hangingDeliveryDrone,
  foldablePhone, vrHeadset, smartGlasses, smartSpeaker, smartwatch, earbudsCase, dustyCase, dormantHumanoid,
  phoneCloud, brokenSign, eScooter, evCharger, deliveryBot, printerTable, deadRack, boxStack, wetFloorSign,
  heatGlobeTexture, satellite, profilingFloat, causticsMaterial, regolithTexture, bootprints, cargoLander,
  rover, earthBall, solarTower, cargoPod, ruggedCase, microscope, laptop, sampleRack, weatherStation,
  solarBlanket, growBox, bulbString, whiteboard,
} from './era3Props.js';
import { canvasTexture } from './fx.js';

const faceToward = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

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
    const g = new THREE.Group();
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 20), new THREE.MeshStandardMaterial({ map: heatGlobeTexture(), emissive: 0xffffff, emissiveMap: heatGlobeTexture(), emissiveIntensity: 0.35, roughness: 0.6 }));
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
 * Builds the era-3 wing. kit: { GZ, style, doors }.
 * Returns { slot(id) -> {x,y,z,rotY,easel}, ground(x,z) -> height|null, lights: [[x,y,z]...] }.
 */
export function buildEra3Wing(group, colliders, kit) {
  const { GZ, style, doors } = kit;
  const H = 6, T = 0.4, DOOR_W = 2.6;
  const R_DOOR = GZ + 8, L1 = GZ + 8, L2 = GZ - 4;
  const M = mats();
  const deco = new THREE.Group(); group.add(deco); // everything decorative (made non-raycastable at the end)
  const walls = style.walls;
  const darkConcrete = pbr('concrete', { rx: 3, ry: 2, color: tint('#2a302e', 0.92) });
  const wall = (x, z, w, d, h = H, mat = walls, y0 = 0) => {
    const m = boxAt(group, w, h, d, mat, x, y0 + h / 2, z);
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    return m;
  };
  const zs = (a, b) => [Math.min(a, b), Math.max(a, b)];
  const floorAt = (x0, x1, z0, z1, y = 0, mat = style.floor) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat); f.rotation.x = -Math.PI / 2; f.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); group.add(f); return f; };
  const ceilAt = (x0, x1, z0, z1, y, mat) => { const c = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat); c.rotation.x = Math.PI / 2; c.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); group.add(c); return c; };
  const block = (x, z, hw, hd = hw) => colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
  const hang = (obj, x, y, z, rotY = 0) => put(deco, obj, x, y, z, rotY);
  const cablesUp = (x, y, z, top = H, n = 1, spread = 0.4) => { for (let i = 0; i < n; i++) { const dx = n > 1 ? (i / (n - 1) - 0.5) * spread : 0; cylAt(deco, 0.006, 0.006, top - y, M.cable, x + dx, (top + y) / 2, z, 4); } };
  const flickerLights = []; // [light, fixture, base]

  // ================= main hall shell =================
  floorAt(-8, 8, GZ - 15, GZ + 15);
  ceilAt(-8, 8, GZ - 15, GZ + 15, H, std(0x101312, { roughness: 0.95 }));
  wall(0, GZ - 15, 16, T); wall(0, GZ + 15, 16, T);
  const segs = (x, gaps) => {
    let z0 = GZ - 15;
    for (const gz of [...gaps].sort((a, b) => a - b)) {
      const [a, b] = zs(z0, gz - DOOR_W / 2); wall(x, (a + b) / 2, T, b - a);
      boxAt(group, T, H - 3.6, DOOR_W, walls, x, 3.6 + (H - 3.6) / 2, gz);
      z0 = gz + DOOR_W / 2;
    }
    wall(x, (z0 + GZ + 15) / 2, T, GZ + 15 - z0);
  };
  segs(-8, [L2, L1]); segs(8, [R_DOOR]);
  // low steel skirting with hazard band at the foot of the walls (skip doorways)
  const skirt = (x, gaps) => {
    let z0 = GZ - 14.8;
    const run = (a, b) => { if (b - a > 0.05) { boxAt(group, 0.06, 0.9, b - a, M.darkSteel, x, 0.45, (a + b) / 2); boxAt(group, 0.07, 0.12, b - a, M.hazard, x, 0.06, (a + b) / 2); } };
    for (const gz of [...gaps].sort((a, b) => a - b)) { run(z0, gz - DOOR_W / 2); z0 = gz + DOOR_W / 2; }
    run(z0, GZ + 14.8);
  };
  skirt(-7.77, [L2, L1]); skirt(7.77, [R_DOOR]);
  kit.steps(group, { x0: -7.8, x1: 7.8, zFront: GZ + 11.7, to: GZ + 14.8, rising: 1, mat: M.darkSteel, nosing: M.hazard });

  // square concrete pillars with hazard collars
  for (const z of [GZ + 11, GZ + 5, GZ - 1, GZ - 7, GZ - 13]) for (const x of [-7.35, 7.35]) {
    boxAt(group, 0.7, H, 0.7, darkConcrete, x, H / 2, z);
    boxAt(deco, 0.74, 0.5, 0.74, M.hazard, x, 0.25, z);
    boxAt(deco, 0.72, 0.08, 0.72, M.steel, x, H - 0.6, z);
    block(x, z, 0.42);
  }

  // grime / water stains on the walls
  const grime = (x, y, z, w, h, rotY) => { const d = grimeDecal(w, h); put(deco, d, x, y, z, rotY); };
  for (const z of [GZ + 13, GZ + 2, GZ - 10]) grime(-7.79, 3.4, z, 3.2, 5.2, Math.PI / 2);
  for (const z of [GZ + 13, GZ + 2, GZ - 4, GZ - 10]) grime(7.79, 3.4, z, 3.2, 5.2, -Math.PI / 2);
  for (const x of [-5.5, 5.5]) grime(x, 3.4, GZ - 14.79, 3.5, 5.2, 0);
  for (const x of [-5.2, 5.2]) grime(x, 3.6, GZ + 14.79, 3.2, 4.6, Math.PI);

  // scraps of paper and grit on the floor
  const scrap = std(0xb8b4a8, { roughness: 1, side: THREE.DoubleSide });
  for (let i = 0; i < 46; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.12 + rnd() * 0.15, 0.16 + rnd() * 0.1), scrap);
    p.rotation.set(-Math.PI / 2 + (rnd() - 0.5) * 0.3, 0, rnd() * 6); p.position.set(-7 + rnd() * 14, 0.008, GZ - 13 + rnd() * 24); deco.add(p);
  }

  // ================= ceiling: trays, duct, tubes, shafts =================
  for (const x of [-3.2, 3.2]) put(deco, cableTray(29.4, 0.4), x, H - 0.4, GZ);
  put(deco, duct(29.4, 0.38), -6.3, H - 0.6, GZ);
  for (let i = 0; i < 6; i++) { const z = GZ + 12 - i * 5; deco.add(sagCable(V(-3.2, H - 0.36, z), V(-7.6, H - 0.2, z - 1.2), 0.9 + rnd() * 0.5, 0.02)); deco.add(sagCable(V(3.2, H - 0.36, z + 2), V(7.6, H - 0.3, z + 1), 0.8 + rnd() * 0.7, 0.018, 0x0f2a4a)); }
  deco.add(sagCable(V(-3.2, H - 0.36, GZ + 6), V(3.2, H - 0.36, GZ + 3), 1.4, 0.022, 0x4a1010));
  const TUBES = [
    [1.4, GZ + 10, 'steady'], [1.4, GZ + 5, 'dying'], [1.4, GZ, 'steady'], [1.4, GZ - 5, 'dead'], [1.4, GZ - 10, 'steady'],
    [-1.4, GZ + 10, 'dead'], [-1.4, GZ + 5, 'steady'], [-1.4, GZ, 'steady'], [-1.4, GZ - 5, 'dying'], [-1.4, GZ - 10, 'steady'],
  ];
  TUBES.forEach(([x, z, mode], i) => {
    const f = tubeFixture(1.6, mode, i * 1.7 + 0.3, { drop: 0.7 }); put(deco, f, x, H, z);
    if (mode !== 'dead' && (i % 2 === 0 || mode === 'dying')) {
      const s = lightShaft(0.35, 1.5, H - 0.9, 0xcfeee8, mode === 'dying' ? 0.08 : 0.05); put(deco, s, x, H - 0.85, z);
      s.userData.tick = () => { s.userData.mat.opacity = s.userData.base * f.userData.level; };
    }
    if (mode === 'dying') {
      const l = new THREE.PointLight(0xcfeee8, 16, 11, 1.6); l.position.set(x, H - 1.0, z); group.add(l);
      flickerLights.push([l, f, 16]);
    }
  });
  const steadyLight = new THREE.PointLight(0xbfe0d8, 10, 12, 1.6); steadyLight.position.set(0, H - 1.2, GZ - 9); group.add(steadyLight);
  const fl = new THREE.Object3D(); fl.userData.tick = () => { for (const [l, f, b] of flickerLights) l.intensity = b * (0.05 + 0.95 * f.userData.level); }; group.add(fl);

  // ================= hanging era objects =================
  hang(hangingDeliveryDrone(1.95), 0, 3.95, GZ + 9.5);
  const cloud = phoneCloud(1.8, 36, 1.6); hang(cloud, 0, 3.5, GZ - 1.5);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; cablesUp(Math.cos(a) * 1.9, 3.5 + 1.7, GZ - 1.5 + Math.sin(a) * 1.9); }
  const sign = brokenSign('ARCHIVE 2026–2035', 0.32, 0.5, { dead: [4], dying: [11, 2] }); hang(sign, 0, 4.7, GZ - 7.2);
  cablesUp(-2.4, 4.95, GZ - 7.23); cablesUp(2.4, 4.95, GZ - 7.23);
  [[-3.7, 3.7, GZ + 3, 0.45, 'chat', 1.4, 0.9], [3.7, 3.9, GZ + 3.4, -0.5, 'static', 1.2, 0.75], [-3.5, 3.6, GZ - 5.4, 0.35, 'wave', 1.6, 0.6], [3.4, 3.7, GZ - 5.6, -0.3, 'nosignal', 1.2, 0.75], [-1.6, 4.4, GZ + 12.2, 0.15, 'map', 1.0, 0.62]]
    .forEach(([x, y, z, r, kind, w, h], i) => {
      const mo = monitor(w, h, kind, { dead: false }); mo.rotation.z = (i % 2 ? 1 : -1) * 0.04; hang(mo, x, y, z, r);
      for (const s of [-1, 1]) cablesUp(x + Math.cos(r) * s * w * 0.4, y + h / 2, z - Math.sin(r) * s * w * 0.4);
    });
  hang(monitor(1.0, 0.6, 'static', { dead: true }), 2.2, 4.4, GZ + 12.4, -0.2); cablesUp(2.2, 4.7, GZ + 12.4);
  // a coat rack of VR headsets hanging from the tray
  for (let i = 0; i < 4; i++) { const vr = vrHeadset(i % 2 ? 0x2a2a2a : 0xe8e8e4); vr.scale.setScalar(2.2); vr.rotation.x = 0.2; vr.userData.spin = 0.15 * (i % 2 ? 1 : -1); const y = 3.9 - (i % 2) * 0.35; hang(vr, -3.2, y, GZ - 9.6 + i * 0.7); cablesUp(-3.2, y + 0.15, GZ - 9.6 + i * 0.7, H - 0.4); }
  hang(sparkingCable(1.5, 1), 5.2, H, GZ - 2.2); hang(sparkingCable(1.1, 2), -4.6, H, GZ + 11.2);

  // ================= floor exhibits =================
  // centrepiece: a deactivated humanoid on a low plinth inside hazard tape
  const plinth = cylAt(group, 0.75, 0.8, 0.16, M.darkSteel, 0, 0.08, GZ + 4.6, 32);
  const tapeRing = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.03, 4, 48), M.hazard); tapeRing.rotation.x = Math.PI / 2; tapeRing.position.set(0, 0.16, GZ + 4.6); deco.add(tapeRing);
  void plinth;
  hang(dormantHumanoid(), 0, 0.16, GZ + 4.6, 0);
  const tag = stencil('HUMANOID ASSISTANT · POWERED DOWN', 1.5, 0.16); tag.rotation.x = -0.6; put(deco, tag, 0, 0.22, GZ + 5.45);
  for (const [x, z, w, d] of [[0, GZ + 6.1, 3.0, 0.08], [0, GZ + 3.1, 3.0, 0.08], [-1.5, GZ + 4.6, 0.08, 3.0], [1.5, GZ + 4.6, 0.08, 3.0]]) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.hazard); t.rotation.x = -Math.PI / 2; t.position.set(x, 0.007, z); deco.add(t);
  }
  block(0, GZ + 4.6, 0.85);

  // glass cases of era devices along the aisle
  const CASES = [
    [-3.6, GZ + 5.6, () => foldablePhone(1.1), 'FOLDABLE PHONE', 1.28, 3],
    [-3.6, GZ + 1.2, () => vrHeadset(), 'VR HEADSET', 1.3, 2.2],
    [-3.6, GZ - 7.2, () => smartGlasses(), 'SMART GLASSES', 1.3, 3.4],
    [3.6, GZ + 5.6, () => smartSpeaker(), 'SMART SPEAKER', 1.05, 2.4],
    [3.6, GZ + 1.2, () => smartwatch(), 'SMARTWATCH', 1.3, 6],
    [3.6, GZ - 7.2, () => earbudsCase(), 'WIRELESS EARBUDS', 1.06, 4],
  ];
  for (const [x, z, make, label, y, s] of CASES) { hang(dustyCase(make(), label, { itemY: y, itemScale: s }), x, 0, z, x < 0 ? Math.PI / 2 : -Math.PI / 2); block(x, z, 0.45, 0.5); }

  // right wall: charging corner, dead servers, delivery robot, printer
  hang(evCharger(), 7.4, 0, GZ + 2.9, -Math.PI / 2); block(7.4, GZ + 2.9, 0.3);
  const sc = eScooter(); sc.rotation.z = 0.18; hang(sc, 6.9, 0, GZ + 1.1, 0.1); sc.rotation.z = 0.18; block(6.9, GZ + 1.1, 0.3, 0.5);
  deco.add(sagCable(V(7.3, 0.9, GZ + 2.75), V(6.95, 0.12, GZ + 1.6), -0.1, 0.02));
  for (const z of [GZ - 3.3, GZ - 4.05, GZ - 4.8]) { hang(deadRack(), 7.35, 0, z, -Math.PI / 2); }
  block(7.35, GZ - 4.05, 0.45, 1.15);
  hang(deliveryBot(), 6.3, 0, GZ - 9.2, -2.2); block(6.3, GZ - 9.2, 0.45);
  hang(printerTable(), 7.3, 0, GZ - 11.4, -Math.PI / 2); block(7.3, GZ - 11.4, 0.4, 0.65);
  // left wall: archive boxes, more racks
  hang(boxStack(), -6.8, 0, GZ + 2.2, Math.PI / 2); block(-6.8, GZ + 2.2, 0.55, 1.0);
  for (const z of [GZ - 9.4, GZ - 10.15, GZ - 10.9]) hang(deadRack(), -7.35, 0, z, Math.PI / 2);
  block(-7.35, GZ - 10.15, 0.45, 1.15);
  // a leak: drip from the ceiling into a puddle, with a wet-floor sign
  hang(puddleWithDrip(H - 0.05, 0.7), 2.4, 0, GZ - 8.6);
  hang(wetFloorSign(), 1.2, 0, GZ - 7.9, 0.5); block(1.2, GZ - 7.9, 0.25);
  // dust in the air
  deco.add(dustMotes(V(-7.5, 0.2, GZ - 14.5), V(7.5, H - 0.3, GZ + 14.5), 700));

  // doorway signs and warning beacons
  const doorSign = (text, x, z, rotY) => { const s = stencil(text, 2.6, 0.42); put(deco, s, x, 4.05, z, rotY); const b = beacon(); put(deco, b, x + Math.sin(rotY) * 0.12, 4.55, z); };
  doorSign('THE OCEAN ROOM →', 7.77, R_DOOR, -Math.PI / 2);
  doorSign('THE LUNAR DEPOT ↑', -7.77, L1, Math.PI / 2);
  doorSign('THE FIELD LAB ↑', -7.77, L2, Math.PI / 2);

  // ================= RIGHT: service hall + THE OCEAN ROOM =================
  const CX0 = 8.2, CX1 = 12.6, CH = 3.6, cw = DOOR_W / 2;
  floorAt(8, CX1 + 0.3, R_DOOR - cw, R_DOOR + cw, 0.001);
  ceilAt(8, CX1 + 0.3, R_DOOR - cw, R_DOOR + cw, CH, std(0x0e1110, { roughness: 1 }));
  for (const s of [-1, 1]) {
    wall((CX0 + CX1) / 2, R_DOOR + s * (cw + T / 2), CX1 - CX0, T, CH, darkConcrete);
    boxAt(group, CX1 - CX0, 0.12, 0.07, M.hazard, (CX0 + CX1) / 2, 0.06, R_DOOR + s * (cw - 0.035));
    grime((CX0 + CX1) / 2, 2.0, R_DOOR + s * (cw - 0.01), 3.6, 3.4, s > 0 ? Math.PI : 0);
  }
  put(deco, tubeFixture(1.2, 'dying', 9.1, { drop: 0.15 }).rotateY(Math.PI / 2), 10.4, CH, R_DOOR);
  const cposter = monitor(0.9, 0.55, 'chat'); put(deco, cposter, 10.4, 2.0, R_DOOR - cw + 0.05, 0);
  deco.add(sagCable(V(8.3, CH - 0.05, R_DOOR + 0.9), V(12.4, CH - 0.05, R_DOOR + 1.0), 0.45, 0.02));
  deco.add(sagCable(V(8.3, CH - 0.05, R_DOOR + 1.05), V(12.4, CH - 0.05, R_DOOR + 0.8), 0.7, 0.016, 0x0f2a4a));

  const orr = { x0: 12.8, x1: 22.4, z0: R_DOOR - 5, z1: R_DOOR + 5 }, RH = 5;
  const ocx = (orr.x0 + orr.x1) / 2, ocz = (orr.z0 + orr.z1) / 2;
  const blueWall = pbr('concrete', { rx: 3, ry: 1.5, color: tint('#1e3440', 0.9) });
  floorAt(orr.x0, orr.x1, orr.z0, orr.z1, 0.002);
  // front wall (with the door opening), back and sides
  for (const [a, b] of [[orr.z0, R_DOOR - cw], [R_DOOR + cw, orr.z1]]) wall(CX1 + T / 2, (a + b) / 2, T, b - a, RH, blueWall);
  boxAt(group, T, RH - 3.6, DOOR_W, blueWall, CX1 + T / 2, 3.6 + (RH - 3.6) / 2, R_DOOR);
  wall(orr.x1 + T / 2, ocz, T, orr.z1 - orr.z0 + T, RH, blueWall);
  wall(ocx, orr.z0 - T / 2, orr.x1 - orr.x0 + T * 2, T, RH, blueWall);
  wall(ocx, orr.z1 + T / 2, orr.x1 - orr.x0 + T * 2, T, RH, blueWall);
  ceilAt(orr.x0, orr.x1, orr.z0, orr.z1, RH, std(0x081014, { roughness: 1 }));
  const caus = causticsMaterial(); const cplane = ceilAt(orr.x0, orr.x1, orr.z0, orr.z1, RH - 0.02, caus.mat); cplane.userData.tick = caus.tick;
  // the walk-through steel door
  const { group: dg, door } = doubleDoor(DOOR_W - 0.1, 3.4, { theme: 'archive' });
  dg.position.set(CX1 + T / 2, 0, R_DOOR); dg.rotation.y = Math.PI / 2; group.add(dg);
  doors.add(door, dg, { allow: true });
  // the ocean-heat globe with orbiting satellites
  const gx = ocx + 0.8, gz = ocz;
  const gtex = heatGlobeTexture();
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1.35, 48, 32), new THREE.MeshStandardMaterial({ map: gtex, emissive: 0xffffff, emissiveMap: gtex, emissiveIntensity: 0.3, roughness: 0.7 }));
  globe.position.set(gx, 2.35, gz); globe.rotation.z = 0.41; globe.userData.spin = 0.07; deco.add(globe);
  const meridian = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.03, 6, 64, Math.PI * 1.4), M.steel); meridian.position.set(gx, 2.35, gz); meridian.rotation.set(0, Math.PI / 2, -Math.PI * 0.2); deco.add(meridian);
  cylAt(deco, 0.06, 0.08, 0.9, M.steel, gx, 0.45, gz, 12); cylAt(deco, 0.6, 0.7, 0.12, M.darkSteel, gx, 0.06, gz, 32);
  put(deco, glowSprite(0x5ab0ff, 5.5, 0.22), gx, 2.35, gz);
  for (let i = 0; i < 3; i++) {
    const orbit = new THREE.Group(); orbit.position.set(gx, 2.35, gz); orbit.rotation.set(0.3 + i * 0.5, 0, i * 0.7); deco.add(orbit);
    const inner = new THREE.Group(); inner.userData.spin = 0.25 + i * 0.12; orbit.add(inner);
    const sat = satellite(0.9); sat.position.x = 2.0 + i * 0.15; inner.add(sat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.0 + i * 0.15, 0.006, 4, 96), basic(0x6ad0ff, { transparent: true, opacity: 0.25 })); ring.rotation.x = Math.PI / 2; orbit.add(ring);
  }
  block(gx, gz, 1.5);
  // wall of old monitors on the back wall
  const kinds = ['wave', 'map', 'static', 'bars', 'map', 'wave', 'nosignal', 'bars', 'map', 'static', 'wave', 'map'];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const k = kinds[r * 4 + c], dead = (r * 4 + c) % 5 === 3;
    const mo = monitor(1.0, 0.6, k, { dead, accent: '#5ab0ff' }); mo.rotation.z = (rnd() - 0.5) * 0.04;
    put(deco, mo, orr.x1 - 0.06, 1.15 + r * 0.72, ocz - 1.65 + c * 1.1, -Math.PI / 2);
  }
  boxAt(deco, 0.5, 0.9, 4.8, M.darkSteel, orr.x1 - 0.3, 0.45, ocz);
  put(deco, stencil('THE OCEAN ROOM', 3.2, 0.5, { color: '#7ad0ff' }), orr.x1 - 0.06, 3.85, ocz, -Math.PI / 2);
  // profiling floats hanging under the water light, a beached buoy
  for (const [x, y, z] of [[ocx - 2.6, 2.9, orr.z0 + 1.6], [ocx + 3.2, 2.7, orr.z1 - 1.4], [ocx + 3.4, 3.1, orr.z0 + 1.3], [ocx - 3.4, 3.0, ocz + 2.0]]) hang(profilingFloat(RH - y - 0.6), x, y, z);
  const buoy = new THREE.Group();
  const bt = canvasTexture(64, 64, (c, W, Hh) => { for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#e8e8e2' : '#c8301a'; c.fillRect(0, i * Hh / 4, W, Hh / 4); } });
  const bs = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 16), std(0xffffff, { map: bt, roughness: 0.6 })); bs.position.y = 0.42; buoy.add(bs);
  cylAt(buoy, 0.03, 0.03, 0.8, M.steel, 0, 1.1, 0, 6); const bl = glowSprite(0xffd060, 0.5, 0.8); bl.position.y = 1.5; buoy.add(bl);
  bl.userData.tick = (t) => { bl.visible = Math.sin(t * 1.7) > 0.6; };
  buoy.rotation.z = 0.25; hang(buoy, orr.x1 - 1.0, 0, orr.z0 + 1.0); block(orr.x1 - 1.0, orr.z0 + 1.0, 0.5);
  hang(puddleWithDrip(RH - 0.05, 1.9), ocx - 1.6, 0, orr.z0 + 2.2);
  for (const z of [orr.z0 + 0.06, orr.z1 - 0.06]) grime(ocx - 1, 2.6, z, 4.5, 4.4, z < ocz ? 0 : Math.PI);
  const blue = new THREE.PointLight(0x3a8aff, 14, 10, 1.6); blue.position.set(gx, 4.2, gz); group.add(blue);
  deco.add(dustMotes(V(orr.x0 + 0.2, 0.2, orr.z0 + 0.2), V(orr.x1 - 0.2, RH - 0.2, orr.z1 - 0.2), 220, 0xbfe0ff));

  // ================= LEFT: raised rooms up steel stairs =================
  const RISE = 1.2, STEP = 0.15, RUN = 0.4, NSTEP = Math.round(RISE / STEP), STAIR_END = -8 - NSTEP * RUN; // -11.2
  const raised = [];
  const blockMat = std(0x1a1d1e, { roughness: 0.7, metalness: 0.3 });
  const tread = std(0x2c3134, { metalness: 0.7, roughness: 0.55 });
  function raisedRoom({ z0, z1, doorZ, wallMat, title, titleColor, ceilMat, floorMat = style.floor }) {
    const x0 = -18, x1 = -8.2, rcx = (x0 + x1) / 2, rcz = (z0 + z1) / 2;
    boxAt(group, STAIR_END - x0, RISE, z1 - z0, blockMat, (x0 + STAIR_END) / 2, RISE / 2, rcz);
    for (const [a, b] of [[z0, doorZ - DOOR_W / 2], [doorZ + DOOR_W / 2, z1]]) {
      boxAt(group, -8 - STAIR_END, RISE, b - a, blockMat, (STAIR_END - 8) / 2, RISE / 2, (a + b) / 2);
      colliders.push({ minX: STAIR_END, maxX: -8, minZ: a, maxZ: b });
    }
    floorAt(x0, STAIR_END, z0, z1, RISE + 0.003, floorMat);
    floorAt(STAIR_END, x1, z0, doorZ - DOOR_W / 2, RISE + 0.003);
    floorAt(STAIR_END, x1, doorZ + DOOR_W / 2, z1, RISE + 0.003);
    // steel stairs with hazard nosing
    for (let k = 1; k <= NSTEP; k++) {
      const xs = -8 - RUN * (k - 1), h = STEP * k;
      boxAt(group, Math.abs(STAIR_END - xs), h, DOOR_W, tread, (xs + STAIR_END) / 2, h / 2, doorZ);
      boxAt(deco, 0.07, 0.025, DOOR_W, M.hazard, xs - 0.035, h + 0.002, doorZ);
    }
    // pipe handrails
    const len = Math.hypot(NSTEP * RUN, RISE), ang = Math.atan2(RISE, NSTEP * RUN), railH = 0.9;
    for (const s of [-1, 1]) {
      const zr = doorZ + s * (DOOR_W / 2 - 0.1);
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 8), M.steel); rail.rotation.z = Math.PI / 2 - ang; rail.position.set((STAIR_END - 8) / 2, RISE / 2 + railH, zr); deco.add(rail);
      for (let k = 0; k <= NSTEP; k += 2) {
        const x = -8 - RUN * k + (k === 0 ? -0.1 : RUN / 2), hBase = Math.min(RISE, STEP * Math.max(1, k + (k === 0 ? 1 : 0)));
        const hTop = ((-8 - x) / (NSTEP * RUN)) * RISE + railH;
        cylAt(deco, 0.02, 0.02, hTop - hBase, M.steel, x, (hTop + hBase) / 2, zr, 6);
      }
    }
    const wh = H - RISE;
    wall(x0 - T / 2, rcz, T, z1 - z0 + T, wh, wallMat, RISE); wall(rcx, z0 - T / 2, x1 - x0 + T, T, wh, wallMat, RISE); wall(rcx, z1 + T / 2, x1 - x0 + T, T, wh, wallMat, RISE);
    ceilAt(x0, x1, z0, z1, H, ceilMat || std(0x0c0e0e));
    put(deco, stencil(title, 3.2, 0.5, { color: titleColor }), x0 + 0.06, RISE + 3.9, rcz, Math.PI / 2);
    for (const z of [z0 + 0.06, z1 - 0.06]) grime(rcx, RISE + 2.4, z, 4.2, 4.4, z < rcz ? 0 : Math.PI);
    raised.push({ z0, z1, doorZ });
    return { x0, x1, rcx, rcz, z0, z1 };
  }

  // THE LUNAR DEPOT
  const regolith = new THREE.MeshStandardMaterial({ map: regolithTexture(3, 4), roughness: 1 });
  const sky = new THREE.MeshBasicMaterial({ map: nightSkyTexture({ moon: false, tint: '#05070c' }), toneMapped: false });
  const ld = raisedRoom({ z0: GZ + 3.2, z1: GZ + 12.8, doorZ: L1, wallMat: pbr('concrete', { rx: 3, ry: 1.5, color: tint('#3a3a40', 0.9) }), title: 'THE LUNAR DEPOT', titleColor: '#e0e0e0', ceilMat: sky, floorMat: regolith });
  hang(earthBall(0.55), -16.4, 5.0, ld.z0 + 1.8);
  const lander = cargoLander(1.0); hang(lander, -15.2, RISE, ld.rcz + 0.4, 0.4); block(-15.2, ld.rcz + 0.4, 1.55);
  hang(rover(), -12.9, RISE, ld.z0 + 1.4, 0.9); block(-12.9, ld.z0 + 1.4, 0.75);
  hang(cargoPod(7), -17.3, RISE, ld.z1 - 0.9); hang(cargoPod(12), -16.5, RISE, ld.z1 - 0.8); hang(cargoPod(3), -17.3, RISE + 0.9, ld.z1 - 0.9);
  block(-16.9, ld.z1 - 0.85, 0.85, 0.45);
  hang(solarTower(3.2), -17.3, RISE, ld.z0 + 0.8); block(-17.3, ld.z0 + 0.8, 0.3);
  const prints = bootprints(3.6); const pw = new THREE.Group(); pw.add(prints); pw.rotation.y = Math.PI / 2; pw.position.set(-12.9, RISE + 0.006, L1 + 0.3); deco.add(pw);
  const routeMap = canvasTexture(512, 320, (c, W, Hh) => {
    c.fillStyle = '#0a0c10'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#d9a441'; c.lineWidth = 3; c.strokeRect(8, 8, W - 16, Hh - 16);
    c.fillStyle = '#8a8a86'; c.beginPath(); c.arc(W * 0.68, Hh * 0.52, 90, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5a5a56'; for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(W * 0.68 + (Math.random() - 0.5) * 140, Hh * 0.52 + (Math.random() - 0.5) * 140, 4 + Math.random() * 12, 0, 7); c.fill(); }
    c.fillStyle = '#2a6aba'; c.beginPath(); c.arc(W * 0.18, Hh * 0.5, 34, 0, 7); c.fill();
    c.strokeStyle = '#d9a441'; c.setLineDash([10, 8]); c.lineWidth = 2; c.beginPath(); c.ellipse(W * 0.45, Hh * 0.5, W * 0.3, Hh * 0.3, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#d9a441'; c.font = '700 20px ui-monospace, monospace'; c.fillText('SUPPLY LOOP · SCENARIO', 24, 40);
  });
  const mapBoard = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.375), new THREE.MeshBasicMaterial({ map: routeMap, toneMapped: false, color: 0xaaaaaa }));
  put(deco, mapBoard, -14.4, RISE + 2.2, ld.z1 - 0.07, Math.PI);
  put(deco, tubeFixture(1.4, 'steady', 21, { drop: 0.3, color: 0xe8f0ff }), -13.0, H, ld.rcz);
  deco.add(dustMotes(V(-17.8, RISE + 0.1, ld.z0 + 0.2), V(-8.5, H - 0.2, ld.z1 - 0.2), 160, 0xe8e8e0));

  // THE FIELD LAB
  const fr = raisedRoom({ z0: GZ - 8.8, z1: GZ + 0.8, doorZ: L2, wallMat: pbr('concrete', { rx: 3, ry: 1.5, color: tint('#2e3a30', 0.9) }), title: 'THE FIELD LAB', titleColor: '#8af0b8' });
  const benchTop = RISE + 0.9;
  boxAt(group, 0.9, 0.06, 4.2, std(0x3a3226, { roughness: 0.8 }), -17.4, benchTop - 0.03, fr.rcz);
  for (const z of [fr.rcz - 2, fr.rcz + 2]) for (const x of [-17.75, -17.05]) boxAt(deco, 0.05, 0.9, 0.05, M.steel, x, RISE + 0.45, z);
  block(-17.4, fr.rcz, 0.5, 2.15);
  hang(microscope(), -17.4, benchTop, fr.rcz - 1.4, Math.PI / 2);
  hang(laptop('#8af0b8'), -17.3, benchTop, fr.rcz - 0.3, Math.PI / 2);
  hang(sampleRack(), -17.5, benchTop, fr.rcz + 0.6, Math.PI / 2);
  const seq = boxAt(deco, 0.4, 0.3, 0.45, std(0xe0e2de, { roughness: 0.4 }), -17.45, benchTop + 0.15, fr.rcz + 1.5);
  const seqLed = boxAt(deco, 0.01, 0.03, 0.3, basic(0x8af0b8), -17.24, benchTop + 0.2, fr.rcz + 1.5); seqLed.userData.tick = (t) => { seqLed.scale.z = 0.2 + 0.8 * ((t * 0.2) % 1); };
  void seq;
  put(deco, whiteboard(2.4, 1.2), -17.93, RISE + 2.2, fr.rcz, Math.PI / 2);
  hang(ruggedCase(true), -14.6, RISE, fr.z0 + 0.8, 0.2); hang(ruggedCase(false, { color: 0x3a3a2a }), -13.4, RISE, fr.z0 + 0.7, -0.1); hang(ruggedCase(false, { color: 0x2a2e3a, w: 0.7 }), -13.4, RISE + 0.3, fr.z0 + 0.7, 0.15);
  block(-14.0, fr.z0 + 0.75, 1.1, 0.4);
  hang(weatherStation(), -15.9, RISE, fr.z1 - 1.2); block(-15.9, fr.z1 - 1.2, 0.4);
  hang(growBox(), -17.0, RISE, fr.z0 + 0.5); hang(growBox(), -16.2, RISE, fr.z0 + 0.5); block(-16.6, fr.z0 + 0.5, 0.8, 0.3);
  hang(solarBlanket(), -13.4, RISE, fr.z1 - 0.25, Math.PI); block(-13.4, fr.z1 - 0.25, 1.0, 0.25);
  const pad = cylAt(deco, 0.55, 0.55, 0.04, std(0x2a2e30), -14.2, RISE + 0.02, fr.rcz - 0.6, 32); void pad;
  const padH = stencil('H', 0.5, 0.5, { border: false, color: '#d9a441', bg: '#2a2e30' }); padH.rotation.x = -Math.PI / 2; padH.position.set(-14.2, RISE + 0.045, fr.rcz - 0.6); deco.add(padH);
  const fdrone = multirotor(4, 0.7, { body: 0x2a3a2e, accent: 0x8af0b8 }); fdrone.position.set(-14.2, RISE + 0.28, fr.rcz - 0.6); deco.add(fdrone);
  fdrone.userData.tick = (t) => {
    const c = (t % 22) / 22, lift = c > 0.55 && c < 0.95 ? Math.sin(((c - 0.55) / 0.4) * Math.PI) : 0;
    fdrone.position.y = RISE + 0.28 + lift * 1.6; fdrone.rotation.y = lift * 2.5;
    for (const r of fdrone.userData.rotors) r.rotation.y += lift > 0 ? 0.9 : 0.02;
  };
  block(-14.2, fr.rcz - 0.6, 0.55);
  hang(bulbString(V(-17.7, H - 0.15, fr.z0 + 0.6), V(-8.6, H - 0.15, fr.z1 - 1.2), 8, 0.7), 0, 0, 0);
  hang(bulbString(V(-17.7, H - 0.15, fr.z1 - 0.6), V(-11.5, H - 0.15, fr.z0 + 0.5), 6, 0.5), 0, 0, 0);
  const purple = new THREE.PointLight(0xc060ff, 6, 4.5, 1.6); purple.position.set(-16.6, RISE + 1.2, fr.z0 + 0.8); group.add(purple);
  deco.add(dustMotes(V(-17.8, RISE + 0.1, fr.z0 + 0.2), V(-8.5, H - 0.2, fr.z1 - 0.2), 160, 0xfff0d0));

  noRaycast(deco);

  // ground heights for the stairs and raised rooms
  const ground = (x, z) => {
    if (x > -8) return null;
    for (const r of raised) {
      if (z < r.z0 || z > r.z1) continue;
      if (x > STAIR_END && Math.abs(z - r.doorZ) < DOOR_W / 2) return Math.min(RISE, (Math.floor((-8 - x) / RUN) + 1) * STEP);
      return RISE;
    }
    return null;
  };

  const SLOTS = {
    'lunar-logistics': { x: -11.9, y: RISE, z: ld.z1 - 1.4, rotY: faceToward(-11.9, ld.z1 - 1.4, -9, L1), easel: { x: -5.9, z: L1 + 2.6, rotY: faceToward(-5.9, L1 + 2.6, 0, L1 + 1) } },
    'ocean-watch': { x: 14.6, y: 0, z: orr.z1 - 1.4, rotY: faceToward(14.6, orr.z1 - 1.4, CX1, R_DOOR), easel: { x: 5.9, z: R_DOOR + 2.6, rotY: faceToward(5.9, R_DOOR + 2.6, 0, R_DOOR + 1) } },
    'field-lab': { x: -11.9, y: RISE, z: fr.z1 - 1.1, rotY: faceToward(-11.9, fr.z1 - 1.1, -9, L2), easel: { x: -5.9, z: L2 + 2.6, rotY: faceToward(-5.9, L2 + 2.6, 0, L2 + 1) } },
  };
  const spare = [{ x: -5.2, z: GZ - 1.5 }, { x: 5.2, z: GZ - 7.5 }, { x: -5.2, z: GZ - 7.5 }];
  return {
    slot(id, i) { return SLOTS[id] || { ...spare[i % 3], y: 0, rotY: spare[i % 3].x < 0 ? Math.PI / 2 : -Math.PI / 2 }; },
    ground,
    lights: [[ocx - 3, 3.8, ocz], [-13.5, 5.0, ld.rcz], [-13.5, 4.8, fr.rcz]],
  };
}
