// OWNER: Person 2 (world).
// THE PARTICLE ROOM (era 1, "to see the smallest"). See src/world/STORY.md.
// An underground cavern in the spirit of CERN: a giant detector seen end-on from the stairs, the blue
// magnet line of the collider running into a tunnel, concrete, hazard stripes, work lights.
// Treat: the COLLIDE desk sends two beams into the detector; tracks burst out and the wall screen
// switches to real candidate Higgs events. Real photos (Wikimedia Commons, credited) and facts from
// CERN / ATLAS / Nobel pages. The collision animation is an illustration, labelled as such.
import * as THREE from 'three';
import { CONTENT } from '../core/config.js';
import { canvasTexture, glowSprite, noRaycast, pendant } from './fx.js';
import { pbr, tint } from './decor.js';
import { detector } from './era1.js';
import { sayFact, photoFrame, timelinePanel, textPanel, consoleDesk, photoTexture } from './exhibitKit.js';

const higgs = () => CONTENT.eras[0]?.exhibits.find((e) => e.id === 'higgs');
const FACTS = {
  discovery: () => ({ text: `${higgs()?.description || ''} What you just saw is an illustration; the screen shows real candidate events.`, src: higgs()?.source }),
  firstBeam: { when: '10 September 2008', title: 'First beam', text: 'The first beam travelled around the LHC and ATLAS recorded it.', src: 'https://atlas.cern/updates/news/happy-birthday-atlas' },
  discoveryTL: () => ({ when: '4 July 2012', title: 'A new particle', text: 'ATLAS and CMS announce a particle consistent with the Higgs boson.', src: higgs()?.source }),
  nobel: { when: '2013', title: 'Nobel Prize', text: 'François Englert and Peter Higgs receive the Nobel Prize in Physics for the theory the discovery confirmed.', src: 'https://www.nobelprize.org/prizes/physics/2013/press-release/' },
  atlas: { when: 'ATLAS', title: 'A cathedral of a detector', text: 'ATLAS is about 46 metres long and 25 metres high, and weighs about 7000 tonnes.', src: 'https://home.cern/atlas-completes-worlds-largest-jigsaw-puzzle/' },
};
const PHOTOS = [
  { file: 'cern/atlas-2007.jpg', aspect: 1280 / 2450, caption: 'ATLAS, February 2007', credit: 'Sindre Skrede · Public domain', text: 'A real photograph of the ATLAS detector during construction, February 2007.' },
  { file: 'cern/atlas-cavern.jpg', aspect: 1280 / 853, caption: 'The ATLAS cavern', credit: 'SimonWaldherr · CC BY-SA 4.0', text: 'A real photograph of the ATLAS detector in its cavern at CERN.' },
  { file: 'cern/cms.jpg', aspect: 1280 / 853, caption: 'CMS', credit: 'SimonWaldherr · CC BY-SA 4.0', text: 'A real photograph of CMS, the second detector that found the Higgs boson.' },
  { file: 'cern/lhc-dipole.jpg', aspect: 1280 / 960, caption: 'In the LHC tunnel', credit: 'Christophe Delaere · CC BY 2.0', text: 'A real photograph of the blue dipole magnets in the LHC tunnel.' },
];

const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
function boxAt(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }

/** Blue LHC-style dipole magnet along x, centred at the origin. */
function dipole(len) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, len, 32), std(0x1f4fd8, { metalness: 0.35, roughness: 0.35 })); body.rotation.z = Math.PI / 2; g.add(body);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.345, 0.12, 32), std(0xf2f2f2)); stripe.rotation.z = Math.PI / 2; stripe.position.x = len / 2 - 0.4; g.add(stripe);
  for (const s of [-1, 1]) { const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 32), std(0x9aa3ad, { metalness: 0.8 })); flange.rotation.z = Math.PI / 2; flange.position.x = s * len / 2; g.add(flange); }
  return g;
}

/** A painted tunnel receding into the wall (perspective illusion). Faces +z. */
function tunnelPortal(w, h) {
  const tex = canvasTexture(512, 512 * h / w, (c, W, H) => {
    const vx = W / 2, vy = H * 0.52;
    c.fillStyle = '#0b0d10'; c.fillRect(0, 0, W, H);
    for (let i = 12; i >= 0; i--) { const k = i / 12, x0 = vx - (W / 2) * k, y0 = vy - (H * 0.52) * k; c.strokeStyle = `rgba(150,160,170,${0.08 + 0.3 * k})`; c.lineWidth = 2 + k * 3; c.strokeRect(x0, y0, W * k, H * k); }
    for (let i = 0; i < 9; i++) { const k = 1 - i / 9, len = 46 * k, y = vy + 40 * k; c.fillStyle = `rgba(40,90,230,${0.35 + 0.6 * k})`; c.fillRect(vx - len, y - 9 * k, len * 2, 18 * k); }
    for (let i = 0; i < 8; i++) { const k = 1 - i / 8; c.fillStyle = `rgba(255,200,80,${0.5 * k})`; c.fillRect(vx - 4 * k, vy - (H * 0.4) * k - 2, 8 * k, 4); }
    const gr = c.createRadialGradient(vx, vy, 2, vx, vy, W * 0.18); gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
}

function hazardRing(rx, rz) {
  const tex = canvasTexture(256, 32, (c, W, H) => { for (let x = -32; x < W + 32; x += 32) { c.fillStyle = (x / 32) % 2 ? '#111' : '#e0b030'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 32, 0); c.lineTo(x + 16, H); c.lineTo(x - 16, H); c.fill(); } }, { repeat: [12, 1] });
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  for (const [len, x, z, side] of [[rx * 2, 0, -rz, false], [rx * 2, 0, rz, false], [rz * 2, -rx, 0, true], [rz * 2, rx, 0, true]]) {
    const geo = new THREE.PlaneGeometry(len, 0.22); geo.rotateX(-Math.PI / 2); if (side) geo.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(geo, mat); m.position.set(x, 0.01, z); g.add(m);
  }
  return noRaycast(g);
}

/**
 * Fills the raised room. b = { x0, x1, z0, z1, floorY, ceil, doorZ, stairEnd }.
 * Returns { slot, light }.
 */
export function buildParticleRoom(group, colliders, b) {
  const { x0, x1, z0, z1, floorY: Y, ceil, doorZ } = b;
  const cz = (z0 + z1) / 2;
  const concrete = pbr('concrete', { rx: 4, ry: 2, color: tint('#8a8f96', 0.9), normalScale: 0.7 });
  // concrete floor on the platform (replaces the parquet) and a dark ceiling with cable trays
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(b.stairEnd - x0, z1 - z0), pbr('concrete', { rx: 5, ry: 3, color: tint('#6a6e74', 0.9), roughness: 0.8 }));
  fl.rotation.x = -Math.PI / 2; fl.position.set((x0 + b.stairEnd) / 2, Y + 0.006, cz); group.add(fl);
  for (const z of [z0 + 0.25, z1 - 0.25]) {
    boxAt(group, x1 - x0, 0.12, 0.4, std(0xd06a1a, { metalness: 0.4 }), (x0 + x1) / 2, ceil - 0.8, z);
    for (let i = 0; i < 6; i++) boxAt(group, x1 - x0, 0.03, 0.03, std(0x111111), (x0 + x1) / 2, ceil - 0.72, z - 0.15 + i * 0.06);
  }
  // wall cladding: concrete panels on the three outer walls
  for (const [x, z, w, d] of [[x0 + 0.03, cz, 0.04, z1 - z0], [(x0 + x1) / 2, z0 + 0.03, x1 - x0, 0.04], [(x0 + x1) / 2, z1 - 0.03, x1 - x0, 0.04]]) boxAt(group, w, ceil - Y, d, concrete, x, (ceil + Y) / 2, z);

  // --- the detector (wienie): end-on toward the stairs, beam along x ---
  const C = new THREE.Vector3(x0 + 6.5, Y + 2.75, cz);
  const det = detector(1.25); det.rotation.y = Math.PI / 2; det.position.copy(C); group.add(det);
  // cutaway: the wheel facing the stairs is see-through, so the collision is visible inside
  det.traverse((o) => { if (o.isMesh && o.geometry?.type === 'RingGeometry' && o.position.z > 0) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.22; o.material.depthWrite = false; } });
  for (const s of [-1, 1]) boxAt(group, 3.6, 0.5, 0.8, std(0x30353c, { metalness: 0.6 }), C.x, Y + 0.25, C.z + s * 1.9);
  boxAt(group, 0.8, 0.5, 4.6, std(0x30353c, { metalness: 0.6 }), C.x, Y + 0.25, C.z);
  colliders.push({ minX: C.x - 2.4, maxX: C.x + 2.4, minZ: C.z - 2.6, maxZ: C.z + 2.6 });
  const ring = hazardRing(3.1, 3.2); ring.position.set(C.x, Y, C.z); group.add(ring);
  const coreLight = glowSprite(0xbfe4ff, 4, 0.2); coreLight.position.copy(C); group.add(coreLight);

  // --- the collider's beam line: magnets into a tunnel in the west wall, and a short run east ---
  const portal = tunnelPortal(2.6, 2.6); portal.position.set(x0 + 0.06, C.y, C.z); portal.rotation.y = Math.PI / 2; group.add(portal);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 48, Math.PI), std(0x9aa3ad, { metalness: 0.7 })); arch.rotation.y = Math.PI / 2; arch.position.set(x0 + 0.1, C.y, C.z); group.add(arch);
  const west = dipole(3.4); west.position.set(x0 + 1.9, C.y, C.z); group.add(west);
  for (const x of [x0 + 1.2, x0 + 2.8]) { boxAt(group, 0.18, C.y - Y - 0.32, 0.5, std(0x9aa3ad, { metalness: 0.7 }), x, Y + (C.y - Y - 0.32) / 2, C.z); }
  colliders.push({ minX: x0, maxX: x0 + 3.8, minZ: C.z - 0.45, maxZ: C.z + 0.45 });
  const flangeEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 20), std(0x9aa3ad, { metalness: 0.8 })); flangeEnd.rotation.z = Math.PI / 2; flangeEnd.position.set(C.x + 5.85, C.y, C.z); group.add(flangeEnd);

  // circulating beam (always on, faint), and the two colliding bunches (on demand)
  const mkBunch = (color) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), basic(0xffffff)); const h = glowSprite(color, 0.9, 0.9); h.material = h.material.clone(); s.add(h); s.visible = false; group.add(noRaycast(s)); return s; };
  const b1 = mkBunch(0x8ad8ff), b2 = mkBunch(0xffd890); // beam 2 comes in along the short pipe from the east
  const idle = mkBunch(0x8ad8ff); idle.visible = true;

  // collision burst: muon (red) and photon (yellow) tracks flying out of the centre
  const burst = new THREE.Group(); burst.position.copy(C); burst.visible = false; group.add(noRaycast(burst));
  const flash = glowSprite(0xffffff, 6, 1); flash.material = flash.material.clone(); burst.add(flash);
  const tracks = [];
  for (let i = 0; i < 26; i++) {
    const dir = new THREE.Vector3(0, Math.cos(i * 2.4), Math.sin(i * 2.4)).multiplyScalar(1).add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0, 0)).normalize();
    const muon = i < 4, photon = i >= 4 && i < 6;
    const len = muon ? 3.0 : photon ? 2.2 : 0.9 + Math.random() * 1.0;
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), dir.clone().multiplyScalar(len)]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: muon ? 0xff3030 : photon ? 0xffe04a : 0x7ad8ff, transparent: true, toneMapped: false }));
    burst.add(line); tracks.push(line);
  }

  // --- the big screen: real event displays ---
  const idleTex = photoTexture('cern/cms-higgs-event.png'), hitTex = photoTexture('cern/higgs-candidates.png');
  const scrW = 6.4, scrH = 4.1;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(scrW, scrH), new THREE.MeshBasicMaterial({ map: idleTex, toneMapped: false }));
  const scrX = C.x, scrZ = z1 - 0.08;
  screen.position.set(scrX, Y + 3.2, scrZ); screen.rotation.y = Math.PI; group.add(screen);
  boxAt(group, scrW + 0.3, scrH + 0.3, 0.12, std(0x1a1d22, { metalness: 0.6 }), scrX, Y + 3.2, z1 - 0.02);
  const scrCap = textPanel([['EVENT DISPLAY', 44, '#ffffff', 0.35, 'system-ui, sans-serif'], ['CMS, 2012 · CMS Collaboration, CC BY 4.0', 26, '#8ad8ff', 0.72, 'system-ui, sans-serif']], 3.6, 0.5, { accent: '#8ad8ff', top: '#07121c', bottom: '#030608' });
  scrCap.position.set(scrX, Y + 0.85, z1 - 0.08); scrCap.rotation.y = Math.PI; group.add(scrCap);
  const setScreen = (hit) => {
    screen.material.map = hit ? hitTex : idleTex; screen.material.needsUpdate = true;
    screen.scale.set(hit ? (720 / 937) * scrH / scrW : 1, 1, 1);
    scrCap.visible = !hit;
  };
  screen.userData.interact = { type: 'world', label: 'Event display', action: () => sayFact({ text: 'A real collision recorded by the CMS detector in 2012, at a collision energy of 8 TeV.', src: 'https://commons.wikimedia.org/wiki/File:CMS-PHO-EVENTS-2012-007-1.png' }) };

  // --- the COLLIDE desk ---
  let tHit = -1, clock = 0;
  const desk = consoleDesk({ title: 'COLLIDE', hint: 'Press E to collide the beams', label: 'Collide the beams', accent: 0xff3a2a, screen: '#8ad8ff', action: () => { tHit = clock; } });
  desk.position.set(x1 - 3.4, Y, z1 - 3.0); desk.rotation.y = Math.atan2(C.x - desk.position.x, C.z - desk.position.z); group.add(desk);
  colliders.push({ minX: desk.position.x - 1.0, maxX: desk.position.x + 1.0, minZ: desk.position.z - 1.0, maxZ: desk.position.z + 1.0 });

  const ctl = new THREE.Group(); group.add(ctl);
  ctl.userData.tick = (t, dt) => {
    clock = t;
    // faint circulating beam bunch running through the line
    const u = (t * 0.35) % 1; idle.position.set(x0 + 0.3 + u * (C.x + 5.4 - x0 - 0.3), C.y, C.z);
    coreLight.material.opacity = 0.15 + 0.05 * Math.sin(t * 3);
    if (tHit < 0) return;
    const k = t - tHit;
    if (k < 1.3) {
      b1.visible = b2.visible = true; idle.visible = false;
      const e = k / 1.3;
      b1.position.set(x0 + 0.3 + (C.x - x0 - 0.3) * e, C.y, C.z);
      b2.position.set(C.x + 5.4 - 5.4 * e, C.y, C.z);
    } else if (k < 1.35) {
      b1.visible = b2.visible = false; burst.visible = true; setScreen(true);
      sayFact(FACTS.discovery());
      tHit -= 0.06; // make sure this branch runs once
    } else if (k < 6.5) {
      const f = (k - 1.35) / 5.15;
      flash.scale.setScalar(6 * Math.max(0, 1 - f * 4)); flash.material.opacity = Math.max(0, 1 - f * 3);
      const grow = Math.min(1, (k - 1.35) * 2.2);
      for (const l of tracks) { l.scale.setScalar(grow); l.material.opacity = 1 - f; }
      det.scale.setScalar(1.25 * (1 + 0.03 * Math.sin(k * 40) * (1 - f)));
    } else {
      burst.visible = false; idle.visible = true; det.scale.setScalar(1.25);
      if (k > 12) { setScreen(false); tHit = -1; }
    }
  };

  // --- photos (south wall), timeline (north wall, right), facts (east wall) ---
  PHOTOS.forEach((p, i) => {
    const fr = photoFrame({ ...p, height: p.aspect < 1 ? 2.9 : 2.0, fact: { text: p.text, src: 'https://commons.wikimedia.org/' } });
    fr.position.set(x0 + 2.6 + i * 4.2, Y + 2.55, z0 + 0.06); group.add(fr);
  });
  // timeline reads left to right for a visitor facing the north wall (x decreases to the right there)
  [FACTS.firstBeam, FACTS.discoveryTL(), FACTS.nobel].forEach((f, i) => {
    const p = timelinePanel(f, { w: 2.35, h: 1.7 });
    p.position.set(x1 - 1.4 - i * 2.5, Y + 2.3, z1 - 0.06); p.rotation.y = Math.PI; // facing this wall, the visitor's left is +x
    group.add(p);
  });
  const atlasFact = timelinePanel(FACTS.atlas, { w: 2.6, h: 1.7 }); atlasFact.position.set(x0 + 0.08, Y + 2.3, z0 + 2.4); atlasFact.rotation.y = Math.PI / 2; group.add(atlasFact);
  const title = textPanel([['THE PARTICLE ROOM', 84, '#ffffff', 0.38], ['To see the smallest', 44, '#8ad8ff', 0.72]], 4.2, 1.2, { accent: '#8ad8ff', top: '#0b1220', bottom: '#05080e' });
  title.position.set(x0 + 0.08, Y + 5.0, cz); title.rotation.y = Math.PI / 2; group.add(title);

  // work lights
  for (const x of [x0 + 3, C.x + 2, x1 - 3]) for (const z of [z0 + 2.4, z1 - 2.4]) { const l = pendant(ceil - Y - 4.2, { color: 0xdfefff, size: 0.18 }); l.position.set(x, ceil, z); group.add(l); }

  return {
    slot: { x: x1 - 3.4, y: Y, z: z0 + 1.6, rotY: Math.atan2((x1 - 1) - (x1 - 3.4), doorZ - (z0 + 1.6)), easel: null },
    light: [C.x + 1.5, ceil - 0.6, C.z, 55, 20],
  };
}
