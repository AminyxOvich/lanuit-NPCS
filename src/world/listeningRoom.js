// OWNER: Person 2 (world).
// THE LISTENING ROOM (era 1, "to hear spacetime"). See src/world/STORY.md.
// A LIGO-style observatory: a giant L-shaped interferometer whose glass arms (red laser inside) run
// along two walls into painted 4 km tunnels; a spacetime grid with two black holes above it.
// Treat: the LISTEN console replays GW150914 as an illustration: the black holes spiral in and merge,
// spacetime ripples across the floor, the laser flickers, and you hear a sonification of the real
// 35→250 Hz sweep (first at true pitch, then shifted higher and slowed). Real photos (credited) and
// facts from LIGO, the discovery paper and the Nobel Prize pages.
import * as THREE from 'three';
import { CONTENT } from '../core/config.js';
import { canvasTexture, glowSprite, noRaycast } from './fx.js';
import { pbr, tint } from './decor.js';
import { sayFact, photoFrame, timelinePanel, textPanel, consoleDesk } from './exhibitKit.js';

const ligo = () => CONTENT.eras[0]?.exhibits.find((e) => e.id === 'ligo');
const PAPER = 'https://arxiv.org/abs/1602.03837';
const FACTS = {
  event: { text: 'On 14 September 2015 both LIGO detectors recorded a signal that swept from 35 to 250 hertz: two black holes of about 36 and 29 solar masses merged into one of about 62, and about three solar masses became gravitational waves. What you heard is a sonification of that sweep: first at its true pitch, then shifted higher and slowed.', src: PAPER },
  detectors: { when: 'LIGO', title: 'Two detectors', text: 'Two L-shaped laser interferometers, at Hanford, Washington and Livingston, Louisiana, each with arms 4 km long.', src: 'https://www.ligo.caltech.edu/page/what-is-ligo' },
  detection: () => ({ when: '14 September 2015', title: 'The first chirp', text: 'Both detectors record gravitational waves from two merging black holes: GW150914.', src: ligo()?.source || PAPER }),
  announce: { when: '11 February 2016', title: 'Announcement', text: 'LIGO announces the first direct detection of gravitational waves.', src: 'https://www.ligo.caltech.edu/news/ligo20160211' },
  nobel: { when: '2017', title: 'Nobel Prize', text: 'Rainer Weiss, Barry Barish and Kip Thorne receive the Nobel Prize in Physics for LIGO and the observation of gravitational waves.', src: 'https://www.nobelprize.org/prizes/physics/2017/press-release/' },
};

const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });
function boxAt(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }

// ---------- sound: a sonification of the GW150914 sweep (WebAudio, generated) ----------
let actx = null;
function playChirp() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  actx ??= new AC();
  actx.resume?.();
  const now = actx.currentTime;
  const pass = (t0, dur, f0, f1, peak) => {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak * 0.15, t0 + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(peak, t0 + dur); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.18);
    o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + dur + 0.25);
  };
  pass(now + 0.1, 0.25, 35, 250, 0.55);   // true pitch: a short low "whoop"
  pass(now + 1.0, 1.6, 140, 1000, 0.22);  // shifted higher and slowed so the ear can follow it
}

/** Painted arm tunnel receding 4 km into the wall. Faces +z. */
function armTunnel(w, h) {
  const tex = canvasTexture(512, Math.round(512 * h / w), (c, W, H) => {
    const vx = W / 2, vy = H * 0.55;
    c.fillStyle = '#05070b'; c.fillRect(0, 0, W, H);
    for (let i = 14; i >= 1; i--) { const k = i / 14; c.strokeStyle = `rgba(190,200,210,${0.06 + 0.35 * k})`; c.lineWidth = 1 + k * 4; c.beginPath(); c.arc(vx, vy, (W * 0.36) * k, 0, Math.PI * 2); c.stroke(); }
    const gr = c.createLinearGradient(0, vy, 0, vy); c.strokeStyle = 'rgba(255,60,60,0.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(vx, vy); c.lineTo(vx, vy + 1); c.stroke();
    c.fillStyle = 'rgba(255,60,60,0.85)'; c.beginPath(); c.arc(vx, vy, 4, 0, 7); c.fill();
    c.fillStyle = '#e8c766'; c.font = '600 44px Georgia, serif'; c.textAlign = 'center'; c.fillText('→ 4 km', vx, H - 30); void gr;
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
}

/** A glass arm along +x from the origin, with flanges, supports and a red beam inside. */
function arm(len, Y) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, len, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xdfe6ea, metalness: 0.6, roughness: 0.15, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
  glass.rotation.z = Math.PI / 2; glass.position.x = len / 2; g.add(glass);
  const steel = std(0xb8c0c8, { metalness: 0.9, roughness: 0.25 });
  for (let x = 0.4; x < len; x += 1.6) { const f = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.05, 8, 40), steel); f.rotation.y = Math.PI / 2; f.position.x = x; g.add(f); }
  const support = pbr('concrete', { rx: 1, ry: 1, color: 0xb0b0b0 });
  for (let x = 1.2; x < len; x += 3.2) boxAt(g, 0.5, 0.6, 0.9, support, x, -0.8, 0);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 8), basic(0xff2a2a)); beam.rotation.z = Math.PI / 2; beam.position.x = len / 2; g.add(beam);
  const glowLine = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, len, 8, 1, true), basic(0xff3030, { transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending })); glowLine.rotation.z = Math.PI / 2; glowLine.position.x = len / 2; g.add(glowLine);
  g.position.y = Y;
  g.userData.beam = beam; g.userData.glowLine = glowLine;
  return g;
}

/**
 * Fills the raised room. b = { x0, x1, z0, z1, floorY, ceil, doorZ, stairEnd }.
 * Returns { slot, light }.
 */
export function buildListeningRoom(group, colliders, b) {
  const { x0, x1, z0, z1, floorY: Y, ceil, doorZ } = b;
  const cz = (z0 + z1) / 2;
  const wallMat = pbr('plaster', { rx: 4, ry: 2, color: tint('#2a3446', 0.92) });
  for (const [x, z, w, d] of [[x0 + 0.03, cz, 0.04, z1 - z0], [(x0 + x1) / 2, z0 + 0.03, x1 - x0, 0.04], [(x0 + x1) / 2, z1 - 0.03, x1 - x0, 0.04]]) boxAt(group, w, ceil - Y, d, wallMat, x, (ceil + Y) / 2, z);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(b.stairEnd - x0, z1 - z0), pbr('terrazzo', { rx: 5, ry: 4, color: tint('#3a4458', 0.85), roughness: 0.35 }));
  fl.rotation.x = -Math.PI / 2; fl.position.set((x0 + b.stairEnd) / 2, Y + 0.006, cz); group.add(fl);
  // ceiling light bars
  for (let i = 0; i < 4; i++) { const bar = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 3, 0.12), basic(0xdfeaff)); bar.rotation.x = Math.PI / 2; bar.position.set((x0 + x1) / 2, ceil - 0.02, z0 + 2 + i * ((z1 - z0 - 4) / 3)); bar.raycast = () => {}; group.add(bar); }

  // --- the interferometer ---
  const CS = new THREE.Vector3(x0 + 2.2, Y, z0 + 2.0);
  const beamY = Y + 1.15;
  const station = new THREE.Group(); station.position.copy(CS); group.add(station);
  const steel = std(0xc8d0d8, { metalness: 0.9, roughness: 0.22 });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.4, 40), steel); tank.position.y = 1.2; station.add(tank);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.0, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), steel); dome.position.y = 2.4; station.add(dome);
  const window_ = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 8, 32), std(0x333a44, { metalness: 0.8 })); window_.position.set(0.72, 1.15, 0.72); window_.lookAt(5, 1.15, 5); station.add(window_);
  const splitter = glowSprite(0xff6060, 1.4, 0.8); splitter.material = splitter.material.clone(); splitter.position.set(0, 1.15, 0); station.add(splitter);
  boxAt(station, 1.4, 0.9, 0.8, std(0x2a2f3a, { metalness: 0.6 }), -0.2, 0.45, -1.4); // laser bench
  colliders.push({ minX: CS.x - 1.2, maxX: CS.x + 1.2, minZ: CS.z - 1.9, maxZ: CS.z + 1.2 });
  const lenX = (x1 - 1.4) - CS.x, lenZ = (z1 - 1.4) - CS.z;
  const armX = arm(lenX, beamY); armX.position.set(CS.x, beamY, CS.z); group.add(noRaycast(armX));
  const armZ = arm(lenZ, beamY); armZ.position.set(CS.x, beamY, CS.z); armZ.rotation.y = -Math.PI / 2; group.add(noRaycast(armZ));
  colliders.push({ minX: CS.x, maxX: x1, minZ: CS.z - 0.6, maxZ: CS.z + 0.6 });
  colliders.push({ minX: CS.x - 0.6, maxX: CS.x + 0.6, minZ: CS.z, maxZ: z1 });
  // end stations (mirrors) and the 4 km tunnels painted on the walls
  for (const [x, z] of [[x1 - 1.4, CS.z], [CS.x, z1 - 1.4]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.8, 32), steel); t.position.set(x, Y + 0.9, z); group.add(t);
    const m = glowSprite(0xff5050, 1.2, 0.8); m.position.set(x, beamY, z); group.add(m);
  }
  const tX = armTunnel(1.8, 1.8); tX.position.set(x1 - 0.07, beamY + 0.3, CS.z); tX.rotation.y = -Math.PI / 2; group.add(tX);
  const tZ = armTunnel(1.8, 1.8); tZ.position.set(CS.x, beamY + 0.3, z1 - 0.07); tZ.rotation.y = Math.PI; group.add(tZ);

  // --- spacetime grid with the black-hole pair ---
  const GC = new THREE.Vector3(x0 + 9.0, Y, z0 + 8.2);
  const gridGeo = new THREE.PlaneGeometry(9, 8, 60, 54); gridGeo.rotateX(-Math.PI / 2);
  const base = Float32Array.from(gridGeo.attributes.position.array);
  const grid = new THREE.Mesh(gridGeo, basic(0x6ad0ff, { wireframe: true, transparent: true, opacity: 0.5 }));
  grid.position.set(GC.x, Y + 0.35, GC.z); grid.raycast = () => {}; group.add(grid);
  const holes = [0, 1].map(() => {
    const h = new THREE.Group();
    h.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), basic(0x000000)));
    const disk = new THREE.Mesh(new THREE.RingGeometry(0.19, 0.42, 48), basic(0xffa04a, { side: THREE.DoubleSide, transparent: true, opacity: 0.85 })); disk.rotation.x = Math.PI / 2.3; h.add(disk);
    const hl = glowSprite(0xffb060, 1.2, 0.5); hl.material = hl.material.clone(); h.add(hl);
    h.position.set(GC.x, Y + 3.3, GC.z); group.add(noRaycast(h)); return h;
  });
  const mergeFlash = glowSprite(0xffffff, 1, 1); mergeFlash.material = mergeFlash.material.clone(); mergeFlash.position.set(GC.x, Y + 3.3, GC.z); mergeFlash.visible = false; group.add(mergeFlash);
  colliders.push({ minX: GC.x - 0.3, maxX: GC.x + 0.3, minZ: GC.z - 0.3, maxZ: GC.z + 0.3 });

  // --- the LISTEN console ---
  let tEvent = -1, clock = 0, said = false;
  const desk = consoleDesk({ title: 'LISTEN', hint: 'Press E to replay GW150914', label: 'Listen to GW150914', accent: 0xff3a2a, screen: '#6ad0ff', action: () => { tEvent = clock; said = false; playChirp(); } });
  desk.position.set(x1 - 4.4, Y, z0 + 4.4); desk.rotation.y = Math.atan2(GC.x - desk.position.x, GC.z - desk.position.z); group.add(desk);
  colliders.push({ minX: desk.position.x - 1.0, maxX: desk.position.x + 1.0, minZ: desk.position.z - 1.0, maxZ: desk.position.z + 1.0 });

  const ctl = new THREE.Group(); group.add(ctl);
  ctl.userData.tick = (t, dt = 0.016) => {
    clock = t;
    const k = tEvent >= 0 ? t - tEvent : -1;
    const MERGE = 2.6;
    let r = 1.4, w = 0.6, amp = 0.05, single = false;
    if (k >= 0 && k < MERGE) { const u = k / MERGE; r = 1.4 * Math.pow(1 - u, 0.55) + 0.04; w = 0.6 + 9 * u * u; amp = 0.05 + 0.3 * u * u; }
    else if (k >= MERGE && k < 9) { single = true; const f = (k - MERGE) / (9 - MERGE); amp = 0.35 * Math.exp(-f * 4) + 0.05; if (!said) { said = true; sayFact(FACTS.event); } }
    else if (k >= 9) tEvent = -1;
    const a = (holes.phase = (holes.phase || 0) + w * dt * 6);
    holes[0].position.set(GC.x + Math.cos(a) * r, Y + 3.3, GC.z + Math.sin(a) * r);
    holes[1].position.set(GC.x - Math.cos(a) * r, Y + 3.3, GC.z - Math.sin(a) * r);
    holes[1].visible = !single; holes[0].scale.setScalar(single ? 1.45 : 1);
    mergeFlash.visible = k >= MERGE && k < MERGE + 0.8; if (mergeFlash.visible) { const f = (k - MERGE) / 0.8; mergeFlash.scale.setScalar(2 + f * 10); mergeFlash.material.opacity = 1 - f; }
    // spacetime: a well under the pair plus outgoing ripples
    const p = gridGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3], z = base[i * 3 + 2], d = Math.hypot(x, z);
      p.array[i * 3 + 1] = -0.3 / (1 + d * 1.4) + amp * Math.sin(d * 4.2 - t * 5) / (1 + d * 0.35);
    }
    p.needsUpdate = true;
    // the laser flickers while the wave passes
    const flick = k >= 0 && k < 9 ? 0.5 + 0.5 * Math.sin(t * 40) : 1;
    armX.userData.glowLine.material.opacity = armZ.userData.glowLine.material.opacity = 0.18 * flick + (1 - flick) * 0.05;
    splitter.material.opacity = 0.6 + 0.3 * Math.sin(t * 3);
  };

  // --- walls: real images, timeline, title ---
  const plot = photoFrame({ file: 'ligo/gw150914.png', aspect: 1280 / 1600, height: 3.3, caption: 'GW150914, the signal', credit: 'Caltech/MIT/LIGO Lab · CC0', fact: { text: 'The real GW150914 signal, as seen by the Hanford and Livingston detectors.', src: 'https://commons.wikimedia.org/wiki/File:GW150914_Strain-diagrams_whitebg.png' }, light: 0xdfeaff });
  plot.position.set(x0 + 6.6, Y + 2.75, z1 - 0.06); plot.rotation.y = Math.PI; group.add(plot);
  const ctrl = photoFrame({ file: 'ligo/llo-control.jpg', aspect: 1280 / 566, height: 2.1, caption: 'LIGO Livingston control room', credit: 'Amber Stuver · CC BY-SA 4.0', fact: { text: 'A real photograph of the control room at LIGO Livingston, Louisiana.', src: 'https://commons.wikimedia.org/wiki/File:LLO_Control_Room.jpg' }, light: 0xdfeaff });
  ctrl.position.set(x0 + 12.2, Y + 2.9, z1 - 0.06); ctrl.rotation.y = Math.PI; group.add(ctrl);
  const diagram = photoFrame({ file: 'ligo/aligo-diagram.png', aspect: 800 / 525, height: 1.3, caption: 'How the detector works', credit: 'Abbott et al. · CC BY 3.0', fact: { text: 'A laser is split in two; each half travels down a 4 km arm and back. A passing gravitational wave changes the arm lengths by a tiny amount, and the recombined light shows it.', src: 'https://www.ligo.caltech.edu/page/what-is-ligo' }, light: 0xdfeaff });
  diagram.position.set(x1 - 1.6, Y + 3.0, z1 - 0.06); diagram.rotation.y = Math.PI; group.add(diagram);
  const han = photoFrame({ file: 'ligo/hanford.jpg', aspect: 1280 / 853, height: 1.7, caption: 'LIGO Hanford', credit: 'LIGO Laboratory · Public domain', fact: { text: 'A real aerial photograph of LIGO Hanford, Washington: the two 4 km arms meet at the corner station.', src: 'https://commons.wikimedia.org/wiki/File:LIGO_Hanford_aerial_05.jpg' }, light: 0xdfeaff });
  han.position.set(x0 + 0.06, Y + 3.9, cz - 1.8); han.rotation.y = Math.PI / 2; group.add(han);
  const liv = photoFrame({ file: 'ligo/livingston.jpg', aspect: 599 / 400, height: 1.7, caption: 'LIGO Livingston', credit: 'Caltech/MIT/LIGO Laboratory · Public domain', fact: { text: 'A real aerial photograph of LIGO Livingston, Louisiana.', src: 'https://commons.wikimedia.org/wiki/File:Aerial_View_Of_LIGO_Livingston_599x400.jpg' }, light: 0xdfeaff });
  liv.position.set(x0 + 0.06, Y + 3.9, cz + 2.4); liv.rotation.y = Math.PI / 2; group.add(liv);
  [FACTS.detection(), FACTS.announce, FACTS.nobel, FACTS.detectors].forEach((f, i) => {
    const p = timelinePanel(f, { w: 2.9, h: 1.75, accent: '#6ad0ff' });
    p.position.set(x0 + 5.0 + i * 3.4, Y + 3.6, z0 + 0.06); group.add(p);
  });
  const title = textPanel([['THE LISTENING ROOM', 84, '#ffffff', 0.38], ['To hear spacetime', 44, '#6ad0ff', 0.72]], 4.4, 1.2, { accent: '#6ad0ff', top: '#0b1220', bottom: '#05080e' });
  title.position.set(x0 + 0.08, Y + 5.4, cz + 0.3); title.rotation.y = Math.PI / 2; group.add(title);

  return {
    slot: { x: x1 - 3.0, y: Y, z: z1 - 1.3, rotY: Math.atan2((x1 - 0.5) - (x1 - 3.0), doorZ - (z1 - 1.3)), easel: null },
    light: [GC.x, ceil - 0.6, GC.z, 40, 20],
  };
}
