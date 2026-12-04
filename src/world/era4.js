// OWNER: Person 2 (world).
// Era 4 (2036–2046), "The Crossing": the last chapter of the museum's story (see STORY.md). Everything
// here is a SCENARIO; the real facts on the walls carry their sources.
//
// The story: the era-3 labs ended with four open questions on their walls (clean power racing demand,
// medicine made for one person, a route to the Moon, and "general AI?"). Each room of this wing
// imagines an answer, in the order of the years written on the floor, and the hall ends at the twin
// gates: the way Chrono, the museum's guide, says he was sent back from 2046.
//   Hall        — "the questions we carried" desk, ECHO (ten years on) on her dais, a sky ceiling,
//                 and at the end THE CROSSING: walk into gate A, step out of gate B.
//   Right 1     — 2038 · THE STAR ROOM: a tokamak; ignite it and a gain meter climbs to NIF's real 1.5.
//   Right 2     — 2044 · THE HEALING ROOM: a digital twin runs a ring of virtual trials (illustrative).
//   Left 1      — 2040–42 · MOON & MARS: a lunar base, and a message sent to Mars at light speed.
//   Left 2      — 2046 · THE MEMORY VAULT: four crystals (one per chapter) replay the whole journey.
// Returns the same layout shape as era3.js: { slot, ground, lights }.
import * as THREE from 'three';
import { glowSprite, noRaycast, nightSkyTexture } from './fx.js';
import { doubleDoor } from './doors.js';
import { basic, std, boxAt, cylAt, put, rnd, regolithTexture } from './era3Props.js';
import { infoPanel, glowTitle, proximity, holoAssistant, futureFloor, flowLine, footRipples, bodyTwin } from './era3Labs.js';
import { echoGuide } from './era3Guide.js';
import {
  VIOLET, CHAPTER_COLORS, liveScreen, buttonConsole, tokamak, trialRing, habitat, regolithDisc, planetBall, messageLine,
  memoryCore, reelWall, twinGate, floorText,
} from './era4Pieces.js';

const faceToward = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
const AMBER = '#ffb35c';
const LILAC = '#d9c8ff';

/** Small replica on an exhibit stand (replaces the plain ball for era-4 exhibits). */
export function exhibitModel4(id) {
  if (id === 'star-grid') {
    const g = tokamak(); g.scale.setScalar(0.2); g.position.y = -0.45; g.userData.setLevel(0.7);
    const w = new THREE.Group(); w.add(g); w.userData.spin = 0.4; return noRaycast(w);
  }
  if (id === 'twin-clinic') { const t = bodyTwin(0.8); t.position.y = -0.45; const w = new THREE.Group(); w.add(t); return noRaycast(w); }
  if (id === 'moon-habitat') {
    const w = new THREE.Group();
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.47, 0.06, 32), new THREE.MeshStandardMaterial({ map: regolithTexture(), roughness: 1 })); d.position.y = -0.4; w.add(d);
    const h = habitat(0.17); h.position.y = -0.37; w.add(h); w.userData.spin = 0.3; return noRaycast(w);
  }
  if (id === 'mars-archive') {
    const w = new THREE.Group(), p = planetBall(0.28, 'mars'); w.add(p);
    const orbit = new THREE.Group(); orbit.rotation.x = 0.4; w.add(orbit);
    const probe = glowSprite(0xfff4d8, 0.18, 1); probe.position.x = 0.45; orbit.add(probe);
    orbit.userData.spin = 1.1; return noRaycast(w);
  }
  if (id === 'memory-vault') {
    const w = new THREE.Group();
    CHAPTER_COLORS.forEach((c, i) => {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, flatShading: true }));
      const a = (i / 4) * Math.PI * 2; gem.position.set(Math.cos(a) * 0.25, Math.sin(i * 1.7) * 0.08, Math.sin(a) * 0.25); gem.scale.y = 1.6; w.add(gem);
    });
    w.add(glowSprite(VIOLET, 0.8, 0.4)); w.userData.spin = 0.5; return noRaycast(w);
  }
  return null;
}

/** A quick violet flash over the screen when the player crosses (DOM, created once). */
let flashEl = null;
function screenFlash() {
  if (typeof document === 'undefined') return;
  if (!flashEl) {
    flashEl = document.createElement('div');
    flashEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:50;opacity:0;transition:opacity .5s ease-out;background:radial-gradient(circle at 50% 50%, rgba(255,250,255,.95), rgba(180,140,255,.75) 45%, rgba(40,20,80,.6))';
    document.body.appendChild(flashEl);
  }
  flashEl.style.transition = 'none'; flashEl.style.opacity = '1';
  requestAnimationFrame(() => requestAnimationFrame(() => { flashEl.style.transition = 'opacity .9s ease-out'; flashEl.style.opacity = '0'; }));
}

/**
 * Builds the era-4 wing. kit: { GZ, style, steps, doors, cam, teleport }.
 * teleport(x, z, yaw) moves the player (yaw 0 faces -z, PI faces +z); museumScene passes it in.
 */
export function buildEra4Wing(group, colliders, kit) {
  const { GZ, doors } = kit;
  const H = 8, T = 0.4, DOOR_W = 2.6, cw = DOOR_W / 2;
  const D1 = GZ + 8, D2 = GZ - 4;            // door axes (both walls)
  const CX0 = 8.2, CX1 = 12.6, CH = 3.6;     // corridor
  const RX0 = 12.8, RX1 = 22.4, RH = 6;      // side rooms
  const deco = new THREE.Group(); group.add(deco);
  const walls = std(0x1c1830, { metalness: 0.5, roughness: 0.4 });
  const slate = std(0x15121f, { metalness: 0.6, roughness: 0.3 });
  const pale = std(0xe8e4f4, { roughness: 0.35 });
  const glowLine = basic(VIOLET);
  const vFloor = (w, d) => futureFloor(w, d, { tone: '#0d0a18', seam: '#b48cff' });
  let now = 0; // wing clock, from the tick below

  const block = (x, z, hw, hd = hw) => colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
  const wall = (x, z, w, d, h = H, mat = walls, y0 = 0) => { const m = boxAt(group, w, h, d, mat, x, y0 + h / 2, z); block(x, z, w / 2, d / 2); return m; };
  const floorAt = (xa, xb, z0, z1, y = 0, mat) => {
    const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat || vFloor(x1 - x0, z1 - z0));
    f.rotation.x = -Math.PI / 2; f.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); group.add(f); return f;
  };
  const ceilAt = (xa, xb, z0, z1, y, mat) => {
    const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
    const c = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat); c.rotation.x = Math.PI / 2; c.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); group.add(c); return c;
  };
  const add = (obj, x, y, z, rotY = 0) => put(deco, obj, x, y, z, rotY);
  const live = (obj, x, y, z, rotY = 0) => put(group, obj, x, y, z, rotY); // stays raycastable (buttons)
  const floorLine = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0); const m = flowLine(len, 0.07, '#b48cff'); m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(x1 - x0, z1 - z0); m.position.set((x0 + x1) / 2, 0.006, (z0 + z1) / 2); deco.add(m); };
  const panel = (opts, w = 2.4, h = 1.6) => infoPanel(w, h, { accent: opts.tag?.startsWith('SCEN') || opts.tag?.startsWith('PLAN') ? AMBER : '#b48cff', ...opts });

  // ================= the hall =================
  floorAt(-8, 8, GZ - 15, GZ + 15);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(16, 30), new THREE.MeshBasicMaterial({ map: nightSkyTexture({ moon: false, planet: true, tint: '#160c2e' }), toneMapped: false }));
  sky.rotation.x = Math.PI / 2; sky.position.set(0, H, GZ); deco.add(sky);
  for (let z = GZ - 12; z <= GZ + 12; z += 6) boxAt(deco, 15.6, 0.25, 0.2, slate, 0, H - 0.12, z); // ribs under the sky
  wall(0, GZ - 15, 16, T); wall(0, GZ + 15, 16, T);
  const segs = (x, gaps) => {
    let z0 = GZ - 15;
    for (const gz of [...gaps].sort((a, b) => a - b)) {
      const a = z0, b = gz - cw; wall(x, (a + b) / 2, T, b - a);
      boxAt(group, T, H - 3.6, DOOR_W, walls, x, 3.6 + (H - 3.6) / 2, gz);
      for (const s of [-1, 1]) boxAt(deco, 0.06, 3.6, 0.06, glowLine, x - Math.sign(x) * 0.21, 1.8, gz + s * cw);
      boxAt(deco, 0.06, 0.06, DOOR_W, glowLine, x - Math.sign(x) * 0.21, 3.6, gz);
      z0 = gz + cw;
    }
    wall(x, (z0 + GZ + 15) / 2, T, GZ + 15 - z0);
  };
  segs(-8, [D2, D1]); segs(8, [D2, D1]);
  for (const x of [-7.78, 7.78]) { // a base light line along the walls, skipping the doorways
    let z0 = GZ - 14.8;
    for (const gz of [D2, D1]) { const b = gz - cw; boxAt(deco, 0.04, 0.04, b - z0, glowLine, x, 0.12, (z0 + b) / 2); z0 = gz + cw; }
    boxAt(deco, 0.04, 0.04, GZ + 14.8 - z0, glowLine, x, 0.12, (z0 + GZ + 14.8) / 2);
  }
  kit.steps(group, { x0: -7.8, x1: 7.8, zFront: GZ + 11.7, to: GZ + 14.8, rising: 1, mat: slate, nosing: glowLine });
  for (const z of [GZ + 11, GZ + 5, GZ - 1, GZ - 7, GZ - 13]) for (const x of [-7.35, 7.35]) {
    boxAt(group, 0.55, H, 0.55, pale, x, H / 2, z);
    boxAt(deco, 0.04, H - 1.2, 0.1, glowLine, x - Math.sign(x) * 0.28, H / 2, z);
    block(x, z, 0.38);
  }
  // windows onto space between the doors
  const space = nightSkyTexture({ moon: false, planet: true, tint: '#1a0f33' });
  for (const s of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.0), new THREE.MeshBasicMaterial({ map: space, toneMapped: false }));
    add(win, s * 7.79, 5.3, GZ + 2, -s * Math.PI / 2);
    const fr = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(5.2, 3.0)), new THREE.LineBasicMaterial({ color: VIOLET }));
    add(fr, s * 7.77, 5.3, GZ + 2, -s * Math.PI / 2);
  }
  for (const z of [GZ + 9, GZ - 7]) { const l = new THREE.PointLight(0xefe4ff, 26, 18, 1.5); l.position.set(0, H - 1.2, z); group.add(l); }

  // the walk through the decade: floor lines and the years at each door
  floorLine(-2.4, GZ + 11, -2.4, GZ - 6.5); floorLine(2.4, GZ + 11, 2.4, GZ - 6.5);
  for (const [s, z] of [[1, D1], [-1, D1], [1, D2], [-1, D2]]) floorLine(s * 2.4, z, s * 7.8, z);
  const years = [[1, D1, '1 · 2038'], [-1, D1, '2 · 2040–42'], [1, D2, '3 · 2044'], [-1, D2, '4 · 2046']];
  for (const [s, z, txt] of years) { const t = floorText(txt, 2.6, 0.62); t.rotation.z = -s * Math.PI / 2; add(t, s * 5.3, 0.012, z); }
  const crossingText = floorText('5 · THE CROSSING', 3.4, 0.6); add(crossingText, 0, 0.012, GZ - 5.8);

  // door titles: the room, and the question from era 3 it answers
  const doorTitle = (title, question, s, z) => {
    add(glowTitle(title, 3.6, 0.44, LILAC), s * 7.77, 4.35, z, -s * Math.PI / 2);
    add(glowTitle(question, 3.6, 0.3, '#ffcf8a'), s * 7.77, 3.92, z, -s * Math.PI / 2);
  };
  doorTitle('2038 · THE STAR ROOM →', 'answers: “Clean power, rising demand”', 1, D1);
  doorTitle('2044 · THE HEALING ROOM →', 'answers: “Medicine made for one person”', 1, D2);
  doorTitle('← 2040–42 · MOON & MARS', 'answers: “A lunar supply loop”', -1, D1);
  doorTitle('← 2046 · THE MEMORY VAULT', 'answers: “General AI?”', -1, D2);

  // the questions we carried: a reading desk at the entrance (low, so the gates stay in view)
  const desk = new THREE.Group();
  boxAt(desk, 0.2, 0.9, 0.2, slate, -1.1, 0.45, 0); boxAt(desk, 0.2, 0.9, 0.2, slate, 1.1, 0.45, 0);
  const qp = infoPanel(3.0, 1.55, { tag: 'CHAPTER 4 · THE CROSSING · 2036–2046', title: 'The questions we carried', accent: '#b48cff', body: [
    'The last wing (2026–2035) left four questions on its walls. Each room here imagines an answer:',
    '1 → Clean power, rising demand?   2 ← A route to the Moon?',
    '3 → Medicine made for one person?   4 ← General AI?',
    'Then 5, at the end of the hall: the gates. Everything in this wing is a SCENARIO.',
  ] });
  qp.rotation.x = -0.6; qp.position.set(0, 1.15, 0); desk.add(qp);
  add(desk, 0, 0, GZ + 9.6); block(0, GZ + 9.6, 1.6, 0.45);

  // ECHO, ten years on: the dais in the middle of the hall
  const prox = proximity(doors, 4.6); prox.group.position.set(0, 0, GZ + 2); group.add(prox.group); prox.register();
  add(holoAssistant(prox, { guide: !!kit.cam }), 0, 0, GZ + 2);
  block(0, GZ + 2, 1.95);
  const echoSign = panel({ tag: 'SCENARIO', title: 'ECHO, ten years on', body: ['The concept assistant of the last wing, imagined in 2046 as the archive’s keeper. Still not a person; still not a prophecy.'] }, 1.8, 0.8);
  echoSign.rotation.x = -0.5; add(echoSign, 0, 0.62, GZ + 4.35);
  cylAt(deco, 0.04, 0.04, 0.5, slate, 0, 0.25, GZ + 4.25, 8);

  // ================= THE CROSSING: the twin gates =================
  const GATE_Z = GZ - 8.6;
  const gates = [{ x: -4.0, name: 'GATE A' }, { x: 4.0, name: 'GATE B' }].map((g) => {
    const obj = twinGate(); live(obj, g.x, 0, GATE_Z);
    add(glowTitle(g.name, 1.8, 0.4, LILAC), g.x, 3.35, GATE_Z + 0.05);
    for (const s of [-1, 1]) block(g.x + s * 1.2, GATE_Z, 0.32, 0.5);
    return { ...g, obj };
  });
  add(glowTitle('THE CROSSING · 2046', 4.4, 0.55, '#efe4ff'), 0, 5.0, GATE_Z - 0.2);
  const crossTo = (from, to, dx = 0) => {
    kit.teleport?.(to.x - dx, GATE_Z + 0.6, Math.PI); // out of the other gate's face, turned toward the hall
    from.obj.userData.flash(); to.obj.userData.flash(); screenFlash();
    crossCool = 1.2;
  };
  gates.forEach((g, i) => {
    const other = gates[1 - i];
    g.obj.userData.surface.userData.interact = { type: 'world', label: `Step through ${g.name}`, action: () => crossTo(g, other) };
  });
  let crossCool = 0; const prevPos = new THREE.Vector3(1e9, 0, 0);
  const crossing = new THREE.Object3D();
  crossing.userData.tick = (t, dt = 0.016) => {
    now = t; crossCool = Math.max(0, crossCool - dt);
    const p = kit.cam?.pos; if (!p) return;
    if (!crossCool && prevPos.x < 1e8) {
      for (let i = 0; i < 2; i++) {
        const g = gates[i], dx = p.x - g.x;
        if (Math.abs(dx) < 0.95 && prevPos.z > GATE_Z && p.z <= GATE_Z) { crossTo(g, gates[1 - i], dx); break; }
      }
    }
    prevPos.copy(p);
  };
  group.add(crossing);
  add(panel({ tag: '2017', title: 'A quantum state crosses 1,400 km', body: ['Chinese scientists teleported the quantum state of single photons from a ground station in Tibet to the Micius satellite, up to 1,400 km away. Only the state travelled, never the particle.'], source: 'arxiv.org/abs/1707.00934' }, 2.2, 1.55), -7.76, 2.3, GZ - 8.6, Math.PI / 2);
  add(panel({ tag: '2022', title: 'A Nobel for entanglement', body: ['Aspect, Clauser and Zeilinger shared the Physics Nobel for experiments with entangled photons, the effect quantum teleportation relies on.'], source: 'nobelprize.org/prizes/physics/2022' }, 2.2, 1.55), -7.76, 2.3, GZ - 11.4, Math.PI / 2);
  add(panel({ tag: 'SCENARIO · 2046', title: 'The Crossing', body: ['Step into gate A and you step out of gate B: a crossing without moving.', 'Today only quantum states of particles can be teleported, never matter, and never faster than light.'] }, 2.2, 1.55), 7.76, 2.3, GZ - 8.6, -Math.PI / 2);
  add(panel({ tag: 'SCENARIO · THE STORY', title: 'How Chrono came back', body: ['Chrono, the guide in the rotunda, says he was sent back from 2046. In this museum’s story, these gates are how: the archive sent its guide to 2026 to invite you here.'] }, 2.2, 1.55), 7.76, 2.3, GZ - 11.4, -Math.PI / 2);

  // ================= side rooms: corridor + blast door + room =================
  function sideRoom(s, doorZ, { wallMat, ceilMat, floorMat, title, titleColor }) {
    const X = (v) => s * v, z0 = doorZ - 5, z1 = doorZ + 5, cx = X((RX0 + RX1) / 2);
    floorAt(X(8), X(CX1 + 0.3), doorZ - cw, doorZ + cw, 0.001);
    ceilAt(X(8), X(CX1 + 0.3), doorZ - cw, doorZ + cw, CH, std(0x0d0b16));
    for (const t of [-1, 1]) {
      wall(X((CX0 + CX1) / 2), doorZ + t * (cw + T / 2), CX1 - CX0, T, CH, slate);
      boxAt(deco, CX1 - CX0, 0.04, 0.04, glowLine, X((CX0 + CX1) / 2), 0.1, doorZ + t * (cw - 0.02));
    }
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(CX1 - CX0, 0.12), basic(0xf2ecff)); strip.rotation.x = Math.PI / 2; strip.position.set(X((CX0 + CX1) / 2), CH - 0.01, doorZ); deco.add(strip);
    floorAt(X(RX0), X(RX1), z0, z1, 0.002, floorMat ? floorMat(RX1 - RX0, z1 - z0) : null);
    for (const [a, b] of [[z0, doorZ - cw], [doorZ + cw, z1]]) wall(X(CX1 + T / 2), (a + b) / 2, T, b - a, RH, wallMat);
    boxAt(group, T, RH - 3.6, DOOR_W, wallMat, X(CX1 + T / 2), 3.6 + (RH - 3.6) / 2, doorZ);
    wall(X(RX1 + T / 2), doorZ, T, z1 - z0 + T, RH, wallMat);
    wall(cx, z0 - T / 2, RX1 - RX0 + T * 2, T, RH, wallMat);
    wall(cx, z1 + T / 2, RX1 - RX0 + T * 2, T, RH, wallMat);
    ceilAt(X(RX0), X(RX1), z0, z1, RH, ceilMat);
    boxAt(deco, 0.04, 0.04, z1 - z0, glowLine, X(RX1 - 0.05), 0.12, doorZ);
    const { group: dg, door } = doubleDoor(DOOR_W - 0.1, 3.4, { theme: 'station' });
    dg.position.set(X(CX1 + T / 2), 0, doorZ); dg.rotation.y = s * Math.PI / 2; group.add(dg);
    doors.add(door, dg, { allow: true });
    const inward = s > 0 ? -Math.PI / 2 : Math.PI / 2; // facing back toward the hall
    add(glowTitle(title, 4.2, 0.5, titleColor), X(RX1 - 0.06), RH - 1.0, doorZ, inward);
    return {
      s, z0, z1, cx, cz: doorZ, X, inward,
      far: (obj, z, y) => add(obj, X(RX1 - 0.05), y, z, inward),
      front: (obj, x, y) => add(obj, x, y, z0 + 0.03, 0),
      back: (obj, x, y) => add(obj, x, y, z1 - 0.03, Math.PI),
    };
  }
  const consoleAt = (room, x, z, color, label, action, interactLabel) => {
    const c = buttonConsole(color, label);
    live(c.group, x, 0, z, faceToward(x, z, x - room.s * 2, z));
    c.group.userData.interact = { type: 'world', label: interactLabel, action };
    block(x, z, 0.5, 0.45);
    return c;
  };
  const screenLine = (c, txt, x, y, size, color, weight = 400, maxW) => { c.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`; c.fillStyle = color; c.fillText(txt, x, y, maxW); };
  const wrapText = (c, text, x, y, maxW, lh) => {
    let line = '';
    for (const w of text.split(' ')) { const t = line ? `${line} ${w}` : w; if (c.measureText(t).width > maxW && line) { c.fillText(line, x, y); y += lh; line = w; } else line = t; }
    if (line) c.fillText(line, x, y); return y + lh;
  };

  // ---------- 1 · 2038 · THE STAR ROOM ----------
  const star = sideRoom(1, D1, { wallMat: std(0x1e1626, { roughness: 0.6 }), ceilMat: std(0x0c0910), title: '2038 · THE STAR ROOM', titleColor: '#ffd2a8' });
  const tok = tokamak(); add(tok, 18.6, 0, star.cz); block(18.6, star.cz, 2.25);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.025, 6, 80), std(0xd4a646, { metalness: 1, roughness: 0.25 })); rail.rotation.x = Math.PI / 2; rail.position.set(18.6, 0.95, star.cz); deco.add(rail);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; cylAt(deco, 0.02, 0.02, 0.95, slate, 18.6 + Math.cos(a) * 2.45, 0.475, star.cz + Math.sin(a) * 2.45, 6); }
  let igniteAt = -1;
  const gain = liveScreen(3.2, 1.8, (c, W, Hh, phase, q, msg) => {
    c.fillStyle = '#120a14'; c.fillRect(0, 0, W, Hh);
    screenLine(c, 'FUSION GAIN · Q = energy out ÷ energy in', 28, 44, 24, '#ffb35c', 700);
    screenLine(c, `Q = ${q.toFixed(2)}`, 28, 150, 92, q >= 1 ? '#ffe3b0' : '#c9b8d8', 800);
    c.fillStyle = '#2a1e2e'; c.fillRect(28, 186, W - 56, 26);
    c.fillStyle = q >= 1 ? '#ff9a5a' : '#8a6aa8'; c.fillRect(28, 186, (W - 56) * Math.min(1, q / 1.6), 26);
    c.fillStyle = '#ffffff'; c.fillRect(28 + (W - 56) / 1.6, 180, 3, 38);
    screenLine(c, 'break-even', 34 + (W - 56) / 1.6, 236, 18, '#c9b8d8');
    c.font = '400 24px system-ui, sans-serif'; c.fillStyle = '#e8dff0'; wrapText(c, msg, 28, 280, W - 56, 32);
  });
  star.far(gain, star.cz - 2.9, 2.7);
  const starMsg = (e) => e < 0 ? 'Press E on the console to ignite the plasma.'
    : e < 5 ? 'Heating the fuel to over 100 million degrees…'
      : e < 11 ? 'Ignition! At NIF on 5 Dec 2022: 3.15 MJ out for 2.05 MJ of laser light in, Q ≈ 1.5 (real).'
        : 'A power plant needs far more: ITER aims for Q = 10. The 2038 plant here is a SCENARIO.';
  consoleAt(star, 14.6, star.cz - 3.0, 0xffb35c, 'IGNITE', () => { if (igniteAt < 0 || now - igniteAt > 14) igniteAt = now; }, 'Ignite the plasma');
  const starTick = new THREE.Object3D();
  starTick.userData.tick = () => {
    const e = igniteAt < 0 ? -1 : now - igniteAt;
    const lv = e < 0 || e > 14 ? 0 : e < 5 ? e / 5 : e < 11 ? 1 : 1 - (e - 11) / 3;
    tok.userData.setLevel(lv);
    const q = e < 0 || e > 14 ? 0 : e < 5 ? 1.54 * (e / 5) ** 2 : e < 11 ? 1.54 : 1.54 * lv;
    gain.userData.update(e < 0 || e > 14 ? 'idle' : 'run', Math.round(q * 100) / 100, starMsg(e > 14 ? -1 : e));
  };
  group.add(starTick);
  star.front(panel({ tag: '2022', title: 'Ignition, for a moment', body: ['On 5 December 2022, 192 lasers at the National Ignition Facility put 2.05 MJ into a fuel capsule and got 3.15 MJ of fusion energy out.', 'Honest caveat: the lasers drew about 300 MJ from the grid to fire.'], source: 'llnl.gov (National Ignition Facility)' }, 2.6, 1.7), 15.4, 2.3);
  star.front(panel({ tag: 'PLAN · 2034–2039', title: 'ITER, the giant tokamak', body: ['ITER in southern France plans research operations from 2034 and deuterium-tritium fuel from 2039. Its goal: ten times more fusion power out than heating power in.'], source: 'iter.org (Baseline 2024)' }, 2.6, 1.7), 19.8, 2.3);
  star.back(panel({ tag: 'SCENARIO · 2038', title: 'A star on the grid', body: ['In the last wing, data centres raced clean power. In this scenario, the first fusion plant joins the grid in 2038 and the race eases.', 'Nobody knows when commercial fusion will arrive. This is a possibility to debate.'] }, 2.8, 1.7), 18.2, 2.3);
  const starLight = new THREE.PointLight(0xffc89a, 12, 11, 1.6); starLight.position.set(17, 5, star.cz); group.add(starLight);

  // ---------- 3 · 2044 · THE HEALING ROOM ----------
  const heal = sideRoom(1, D2, { wallMat: std(0xdfe4ee, { roughness: 0.5 }), ceilMat: std(0xd6dce8), floorMat: (w, d) => futureFloor(w, d, { tone: '#1a1d28', seam: '#8fd8ff' }), title: '2044 · THE HEALING ROOM', titleColor: '#2a5a8a' });
  const trials = trialRing(1.9); add(trials, 18.4, 0, heal.cz); block(18.4, heal.cz, 2.1);
  let trialAt = -1;
  const trialScreen = liveScreen(3.2, 1.8, (c, W, Hh, n, msg) => {
    c.fillStyle = '#0c1220'; c.fillRect(0, 0, W, Hh);
    screenLine(c, 'VIRTUAL TRIALS · DEMO (illustrative numbers)', 28, 44, 24, '#8fd8ff', 700);
    screenLine(c, `${n.toLocaleString('en-US')} / 10,000`, 28, 140, 80, '#eaf6ff', 800);
    const flagged = Math.round(n * 2 / 24);
    screenLine(c, `cleared: ${(n - flagged).toLocaleString('en-US')}   ·   flagged for a doctor: ${flagged.toLocaleString('en-US')}`, 28, 196, 26, '#bfe8d8');
    c.font = '400 24px system-ui, sans-serif'; c.fillStyle = '#dfe8f4'; wrapText(c, msg, 28, 260, W - 56, 32);
  });
  heal.far(trialScreen, heal.cz + 2.9, 2.7);
  consoleAt(heal, 14.6, heal.cz + 3.0, 0x8fd8ff, 'RUN TRIALS', () => { if (trialAt < 0 || now - trialAt > 12) trialAt = now; }, 'Run the virtual trials');
  const healTick = new THREE.Object3D();
  healTick.userData.tick = () => {
    const e = trialAt < 0 ? -1 : now - trialAt, p = e < 0 ? 0 : Math.min(1, e / 8);
    trials.userData.run(p);
    const n = Math.round(p * 10000 / 10) * 10;
    trialScreen.userData.update(n, e < 0 ? 'Press E on the console: the twin tries a new medicine ten thousand times before a person takes it once.'
      : p < 1 ? 'Each run changes the dose, the timing, the other medicines… on a model of one body.' : 'Done. Flagged runs go to a doctor, not to the patient. A SCENARIO for 2044.');
  };
  group.add(healTick);
  heal.back(panel({ tag: '2023', title: 'The first CRISPR medicine', body: ['On 16 November 2023 the UK approved Casgevy for sickle cell disease and beta thalassaemia: the first approved medicine made with CRISPR gene editing.'], source: 'gov.uk (MHRA, 16 Nov 2023)', light: true }, 2.6, 1.6), 17.6, 2.3);
  heal.front(panel({ tag: '2025', title: 'Fewer animal tests', body: ['In April 2025 the US FDA announced a plan to phase out animal-testing requirements for some drugs, using computer models, AI and lab-grown organoids instead.'], source: 'fda.gov (10 April 2025)', light: true }, 2.5, 1.6), 15.8, 2.3);
  heal.front(panel({ tag: 'SCENARIO · 2044', title: 'Your twin takes the test first', body: ['In the last wing, doctors built one gene edit for one baby. Here, by 2044, a digital twin of your body tries a medicine thousands of times before you take it.'], light: true }, 2.5, 1.6), 19.6, 2.3);
  const healLight = new THREE.PointLight(0xeaf4ff, 12, 11, 1.6); healLight.position.set(17, 5, heal.cz); group.add(healLight);

  // ---------- 2 · 2040–42 · MOON & MARS ----------
  const moonFloor = (w, d) => { const t = regolithTexture(w / 3, d / 3); return new THREE.MeshStandardMaterial({ map: t, roughness: 1 }); };
  const moon = sideRoom(-1, D1, { wallMat: std(0x14121c, { roughness: 0.7 }), ceilMat: new THREE.MeshBasicMaterial({ map: nightSkyTexture({ moon: false, planet: false, tint: '#05040c' }), toneMapped: false }), floorMat: moonFloor, title: '2040–42 · MOON & MARS', titleColor: '#e8e4da' });
  add(regolithDisc(2.3), -18.4, 0, moon.cz); add(habitat(0.85), -18.4, 0.25, moon.cz); block(-18.4, moon.cz, 2.35);
  const EARTH = new THREE.Vector3(-14.4, 4.3, moon.cz - 3.7), MARS = new THREE.Vector3(-21.2, 4.0, moon.cz + 3.8);
  add(planetBall(0.55, 'earth'), EARTH.x, EARTH.y, EARTH.z); add(planetBall(0.38, 'mars'), MARS.x, MARS.y, MARS.z);
  add(glowTitle('EARTH', 1.2, 0.26, '#bfe0ff'), EARTH.x, EARTH.y - 0.9, EARTH.z, Math.PI / 2);
  add(glowTitle('MARS', 1.2, 0.26, '#ffc8a8'), MARS.x, MARS.y - 0.75, MARS.z, Math.PI / 2);
  const msg = messageLine(EARTH, MARS); deco.add(msg);
  const DISTANCES = [78, 225, 378]; // million km: examples inside the real 55–400 million km range
  let sendIdx = -1, sendAt = -1, sendMin = 0;
  const marsScreen = liveScreen(3.2, 1.8, (c, W, Hh, km, mins, p, msgText) => {
    c.fillStyle = '#0c0a14'; c.fillRect(0, 0, W, Hh);
    screenLine(c, 'MESSAGE TO MARS · 1 second here = 1 minute of light', 28, 44, 23, '#ffc8a8', 700);
    screenLine(c, km ? `${km} million km  →  ${mins.toFixed(1)} min one way` : 'Earth ⇢ Mars', 28, 120, 46, '#f4ece6', 800);
    c.fillStyle = '#2a2230'; c.fillRect(28, 150, W - 56, 22); c.fillStyle = '#ffd8b0'; c.fillRect(28, 150, (W - 56) * Math.max(0, p), 22);
    c.font = '400 24px system-ui, sans-serif'; c.fillStyle = '#e8e0f0'; wrapText(c, msgText, 28, 220, W - 56, 32);
  });
  moon.far(marsScreen, moon.cz - 2.9, 2.7);
  consoleAt(moon, -14.6, moon.cz - 3.0, 0xffc8a8, 'SEND', () => {
    if (sendAt >= 0 && now - sendAt < sendMin + 1) return;
    sendIdx = (sendIdx + 1) % DISTANCES.length; sendMin = (DISTANCES[sendIdx] * 1e6) / 299792.458 / 60; sendAt = now;
    msg.userData.send(sendMin);
  }, 'Send a message to Mars');
  const moonTick = new THREE.Object3D();
  moonTick.userData.tick = () => {
    const km = sendAt < 0 ? 0 : DISTANCES[sendIdx], e = sendAt < 0 ? -1 : now - sendAt, p = e < 0 ? 0 : Math.min(1, e / sendMin);
    marsScreen.userData.update(km, Math.round(sendMin * 10) / 10, Math.round(p * 100) / 100, e < 0
      ? 'Press E on the console to say hello to Mars. Each press tries another distance: the planets drift between about 55 and 400 million km apart.'
      : p < 1 ? 'Your message is on its way at the speed of light…' : `Arrived. An answer would take another ${sendMin.toFixed(1)} minutes: talking to Mars is more like writing letters.`);
  };
  group.add(moonTick);
  moon.back(panel({ tag: '2026', title: 'People return to the Moon', body: ['On 1 April 2026 Artemis II launched four astronauts on a ten-day flight around the Moon: the first crew to travel there since Apollo 17 in 1972.'], source: 'nasa.gov/mission/artemis-ii' }, 2.6, 1.6), -17.6, 2.3);
  moon.front(panel({ tag: 'SCALE', title: 'Minutes, not seconds', body: ['A radio signal takes from about 4 to 24 minutes to travel between Mars and Earth, depending on where the planets are in their orbits.'], source: 'esa.int (Mars Express)' }, 2.4, 1.55), -15.8, 2.3);
  moon.front(panel({ tag: 'SCENARIO · 2040', title: 'Staying, not visiting', body: ['In the last wing, cargo landers made a supply loop. Here the loop feeds a base where crews live for months: the step from visiting to staying.'] }, 2.4, 1.55), -19.8, 2.3);
  const moonLight = new THREE.PointLight(0xdfe6ff, 10, 11, 1.6); moonLight.position.set(-16, 5, moon.cz); group.add(moonLight);

  // ---------- 4 · 2046 · THE MEMORY VAULT ----------
  const vault = sideRoom(-1, D2, { wallMat: std(0x16121f, { roughness: 0.6 }), ceilMat: std(0x0a0812), title: '2046 · THE MEMORY VAULT', titleColor: LILAC });
  const core = memoryCore(); add(core, -18.0, 0, vault.cz); block(-18.0, vault.cz, 1.45);
  vault.far(reelWall(9.0, 3.4), vault.cz, 0);
  const CHAPTERS = [
    ['2006–2015', 'The Instrument Makers', 'TO SEE', 'Rosetta reached a comet, the Higgs boson was found, and LIGO heard spacetime ring. Verified history.'],
    ['2016–2025', 'The Connected Decade', 'TO CONNECT', 'Webb looked back in time, entangled photons won a Nobel, a quantum state crossed 1,400 km. Verified history.'],
    ['2026–2035', 'The Workshop Age', 'TO BUILD', 'Machines learned to talk, qubits grew steadier, one gene edit was made for one child. It left four questions open.'],
    ['2036–2046', 'The Crossing', 'TO CROSS', 'This wing imagines the answers, then the gates home to 2026. A SCENARIO, not a prophecy.'],
  ];
  let replayAt = -1;
  const journey = liveScreen(3.4, 1.9, (c, W, Hh, i, done) => {
    c.fillStyle = '#0d0a16'; c.fillRect(0, 0, W, Hh);
    screenLine(c, 'THE JOURNEY · four chapters, one museum', 28, 44, 24, LILAC, 700);
    if (i < 0) { c.font = '400 28px system-ui, sans-serif'; c.fillStyle = '#e8e0f4'; wrapText(c, 'Press E on the console to replay the museum, one chapter (and one crystal) at a time.', 28, 120, W - 56, 38); return; }
    if (done) {
      c.font = '700 40px system-ui, sans-serif'; c.fillStyle = '#f4efff'; c.fillText('To see · to connect · to build · to cross.', 28, 128, W - 56);
      c.font = '400 26px system-ui, sans-serif'; c.fillStyle = '#d8ccf0'; wrapText(c, 'Each decade gave us a new sense. The last door is at the end of the hall: the twin gates.', 28, 190, W - 56, 36);
      return;
    }
    const [years, name, sense, text] = CHAPTERS[i], col = `#${new THREE.Color(CHAPTER_COLORS[i]).getHexString()}`;
    screenLine(c, `CHAPTER ${i + 1} · ${years}`, 28, 100, 30, col, 700);
    screenLine(c, `${name} — ${sense}`, 28, 152, 44, '#f4efff', 800, W - 56);
    c.font = '400 26px system-ui, sans-serif'; c.fillStyle = '#d8ccf0'; wrapText(c, text, 28, 210, W - 56, 34);
  });
  vault.back(journey, -18.8, 2.6);
  consoleAt(vault, -14.6, vault.cz + 2.7, VIOLET, 'REPLAY', () => { if (replayAt < 0 || now - replayAt > 24) replayAt = now; }, 'Replay the journey');
  const vaultTick = new THREE.Object3D();
  vaultTick.userData.tick = () => {
    const e = replayAt < 0 ? -1 : now - replayAt, step = e < 0 ? -1 : Math.floor(e / 4.5), done = step >= 4;
    for (let i = 0; i < 4; i++) core.userData.light(i, e < 0 ? 0 : done ? (e < 26 ? 1 : 0.4) : i === step ? 1 : i < step ? 0.45 : 0);
    journey.userData.update(e > 26 ? -1 : step, done);
  };
  group.add(vaultTick);
  vault.front(panel({ tag: '2020', title: 'An archive under the ice', body: ['GitHub wrote 21 TB of open-source code onto 186 reels of archival film and stored them in the Arctic World Archive in Svalbard, built to last about 1,000 years.'], source: 'github.blog (July 2020)' }, 2.5, 1.6), -15.8, 2.3);
  vault.front(panel({ tag: '1992', title: 'The memory of the world', body: ['UNESCO launched its Memory of the World programme in 1992 to protect documents that matter to all of humanity, from manuscripts to films.'], source: 'unesco.org/en/memory-world' }, 2.5, 1.6), -19.8, 2.3);
  vault.back(panel({ tag: 'SCENARIO · 2046', title: 'General AI? An answer', body: ['The last wing asked whether a general AI would come. In this story the answer is an archive people and AI keep together, with sources. This museum is that archive.'] }, 2.2, 1.6), -14.9, 2.4);
  const vaultLight = new THREE.PointLight(0xcbb8ff, 8, 10, 1.6); vaultLight.position.set(-16, 5, vault.cz); group.add(vaultLight);

  // motes of light drifting up through the hall
  const sparks = new THREE.Group();
  for (let i = 0; i < 26; i++) { const s = glowSprite(VIOLET, 0.12, 0.6); s.position.set(-6 + rnd() * 12, 1 + rnd() * 6, GZ - 13 + rnd() * 26); sparks.add(s); }
  sparks.userData.tick = (t) => { sparks.children.forEach((s, i) => { s.position.y = 1 + ((t * 0.07 + i * 0.37) % 1) * 6; }); };
  deco.add(sparks);
  noRaycast(deco);

  // ECHO, the roaming guide, and footstep ripples (need the live camera from museumScene)
  if (kit.cam) {
    const inside = (x, z) => x > -23 && x < 23 && z > GZ - 15.5 && z < GZ + 15.5;
    const welcome = { tag: 'ECHO · 2046 · SCENARIO', title: 'Hello again. ECHO, ten years on', pages: [
      'In the last wing I was a concept with four open questions on my walls. This wing imagines how they could be answered by 2046.',
      'Follow the numbers on the floor: 1 on your right, 2 on your left, then 3 and 4. The twin gates at the end are number 5.',
      'Everything here is a SCENARIO: imagined, not predicted. The real facts on the walls carry their sources.',
    ] };
    const spots = [
      { x: 0, z: GZ + 11.5, r: 3.6, tag: 'CHAPTER 4', title: 'The Crossing', pages: ['2006–2015 taught us to see, 2016–2025 to connect, 2026–2035 to build. The last decade asks what we could cross.', 'The desk in front of you lists the four questions we carried here from the last wing.'] },
      { x: 17.4, z: D1, r: 5.2, tag: 'ANSWERS · CLEAN POWER?', title: 'A star on the grid', pages: ['In the last wing, data centres raced clean power. In this scenario, fusion joins the grid by 2038.', 'Real: on 5 December 2022 the NIF lasers put 2.05 MJ into a fuel capsule and got 3.15 MJ out. Press E on the console to see it.', 'Plan: ITER, in France, plans research from 2034 and deuterium-tritium fuel from 2039.'], source: 'llnl.gov · iter.org' },
      { x: -17.4, z: D1, r: 5.2, tag: 'ANSWERS · THE MOON?', title: 'Staying, not visiting', pages: ['Real: in April 2026 Artemis II flew four astronauts around the Moon, the first crew there since 1972.', 'Scenario: by 2040 crews live on a lunar base; by 2042 a crew on Mars sends an archive home.', 'Press E on the console to send a message to Mars. Light needs minutes to cross the gap.'], source: 'nasa.gov · esa.int' },
      { x: 17.4, z: D2, r: 5.2, tag: 'ANSWERS · MEDICINE FOR ONE?', title: 'Your twin takes the test first', pages: ['In 2025 doctors built one gene edit for one baby. In this scenario, by 2044 a medicine is tried on your digital twin before it reaches you.', 'Real: in November 2023 the UK approved Casgevy, the first CRISPR medicine. In 2025 the FDA planned to lean more on computer models and organoids, less on animal tests.'], source: 'gov.uk · fda.gov' },
      { x: -17.4, z: D2, r: 5.2, tag: 'ANSWERS · GENERAL AI?', title: 'Who keeps the record?', pages: ['General AI was the open question of the last wing. In this scenario the answer is not a machine that replaces us, but an archive people and AI keep together.', 'That archive is this museum. Press E on the console to replay the journey, chapter by chapter.', 'Real: in 2020 GitHub stored 21 TB of open-source code on film in an Arctic vault in Svalbard.'], source: 'github.blog · unesco.org' },
      { x: 0, z: GATE_Z + 1.5, r: 4.2, tag: 'THE CROSSING · SCENARIO', title: 'Step into gate A', pages: ['Walk into gate A and you come out of gate B: a crossing without moving.', 'Real: in 2017 the quantum state of single photons was teleported to the Micius satellite, up to 1,400 km away. Only states, never matter.', 'Chrono, the guide in the rotunda, says he was sent back from 2046. In this story, this is the door he used.'], source: 'arxiv.org/abs/1707.00934' },
    ];
    deco.add(echoGuide({ cam: kit.cam, home: new THREE.Vector3(0, 2.35, GZ + 2), dock: 4.6, inside, welcome, spots }));
    deco.add(footRipples(kit.cam, () => 0, inside));
    noRaycast(deco);
  }

  // exhibit stands from eras.json: in the room that tells their story, with a poster at the door
  const SLOTS = {
    'star-grid': { x: 14.3, z: star.cz + 3.2, at: [CX1, D1], easel: { x: 5.9, z: D1 + 2.6 } },
    'moon-habitat': { x: -14.3, z: moon.cz + 3.2, at: [-CX1, D1], easel: { x: -5.9, z: D1 + 2.6 } },
    'mars-archive': { x: -21.0, z: moon.cz + 3.4, at: [-18.4, D1], easel: { x: -5.9, z: D1 - 2.6 } },
    'twin-clinic': { x: 14.3, z: heal.cz - 3.2, at: [CX1, D2], easel: { x: 5.9, z: D2 - 2.6 } },
    'memory-vault': { x: -14.3, z: vault.cz - 3.2, at: [-CX1, D2], easel: { x: -5.9, z: D2 - 2.6 } },
  };
  const spare = [{ x: -4.6, z: GZ - 1 }, { x: 4.6, z: GZ - 1 }, { x: 4.6, z: GZ + 5 }];
  return {
    slot(id, i) {
      const s = SLOTS[id];
      if (!s) { const p = spare[i % 3]; return { ...p, y: 0, rotY: p.x < 0 ? Math.PI / 2 : -Math.PI / 2 }; }
      const ez = s.easel.z, ex = s.easel.x, doorZ = Math.abs(ez - D1) < 3 ? D1 : D2;
      return { x: s.x, y: 0, z: s.z, rotY: faceToward(s.x, s.z, s.at[0], s.at[1]), easel: { x: ex, z: ez, rotY: faceToward(ex, ez, 0, doorZ) } };
    },
    ground: () => null,
    lights: [[17.4, 5, D1, 22, 14], [-17.4, 5, D1, 18, 14], [-17.4, 5, D2, 18, 14]],
  };
}
