// OWNER: Person 2 (world).
// THE COMET ROOM (era 1): a walk-in planetarium about ESA's Rosetta mission to comet 67P.
// Everything moves: the comet turns and vents gas toward a "Sun", Rosetta orbits it, the star dome
// turns, dust drifts. Press E on things: the mission console releases Philae (descent, touchdown at
// Agilkia, bounce, rest at Abydos), timeline panels / photos / models make Chrono read a sourced fact.
// Facts below come from ESA pages (URLs next to each). Photos: ESA/Rosetta/NAVCAM, CC BY-SA IGO 3.0
// (Wikimedia Commons), credited in docs/ASSET_CREDITS.md.
import * as THREE from 'three';
import { bus, EVENTS } from '../core/events.js';
import { canvasTexture, glowSprite, noRaycast, nightSkyTexture, pictureLight } from './fx.js';
import { pbr, tint, nasaModel } from './decor.js';
import { spacecraft, comet67P, philae } from './era1.js';

const SRC = {
  launch: 'https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Rosetta_begins_its_10-year_journey_to_the_origins_of_the_Solar_System2',
  faq: 'https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Frequently_asked_questions',
  landing: 'https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Philae_s_extraordinary_comet_landing_relived',
  finale: 'https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Rosetta_s_grand_finale_frequently_asked_questions',
  comet: 'https://sci.esa.int/web/rosetta/-/14615-comet-67p',
  facts: 'https://sci.esa.int/web/rosetta/-/47366-fact-sheet',
};
const FACTS = {
  launch: { title: 'Launch', when: '2004', text: 'In 2004 Rosetta began its 10-year journey to the origins of the Solar System.', src: SRC.launch },
  arrive: { title: 'Arrival', when: '6 August 2014', text: 'On 6 August 2014 Rosetta arrived at comet 67P/Churyumov–Gerasimenko.', src: SRC.faq },
  land: { title: 'Philae lands', when: '12 November 2014', text: 'On 12 November 2014 Philae touched down at Agilkia, bounced, and about two hours later came to rest at Abydos, more than 1 km away.', src: SRC.landing },
  finale: { title: 'Grand finale', when: '30 September 2016', text: 'On 30 September 2016 Rosetta ended its mission with a controlled descent onto the comet.', src: SRC.finale },
  comet: { text: 'Comet 67P has two lobes; the larger one is about 4.1 km long. In June 2014 it turned once every 12.4 hours.', src: SRC.comet },
  rosetta: { text: "Rosetta's two solar wings are 14 m long each, 32 m from tip to tip, and it carries a 2.2 m dish antenna.", src: SRC.facts },
  philae: { text: "Philae, the 100 kg lander, was carried on the side of Rosetta opposite its big antenna.", src: SRC.facts },
  dawn: { text: 'NASA’s Dawn launched on 27 September 2007, orbited the asteroid Vesta from July 2011 and reached the dwarf planet Ceres in March 2015.', src: 'https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=2007-043A' },
  kepler: { text: 'NASA’s Kepler space telescope was launched in March 2009 to search for planets around other stars.', src: 'https://www.jpl.nasa.gov/missions/kepler/' },
};
const PHOTOS = [
  { file: 'navcam-2014-08-06.jpg', aspect: 1, caption: '6 Aug 2014 · arrival day', text: 'A real image: comet 67P seen by Rosetta’s navigation camera on 6 August 2014, the day it arrived.' },
  { file: 'navcam-2014-09-19.jpg', aspect: 4400 / 3500, caption: '19 Sep 2014 · mosaic', text: 'A real image: a NavCam mosaic of comet 67P from 19 September 2014.' },
  { file: 'navcam-agilkia-2014-11-06.jpg', aspect: 1424 / 1266, caption: '6 Nov 2014 · Agilkia', text: 'A real image: the Agilkia landing site, photographed by NavCam on 6 November 2014, six days before Philae arrived.' },
  { file: 'navcam-2015-06-05.jpg', aspect: 1, caption: '5 Jun 2015', text: 'A real image: comet 67P seen by NavCam on 5 June 2015.' },
];
const CREDIT = 'ESA/Rosetta/NAVCAM – CC BY-SA IGO 3.0';

const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
function boxAt(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }
const host = (u) => { try { return new URL(u).hostname.replace('www.', ''); } catch { return 'ESA'; } };
const say = (text, src) => bus.emit(EVENTS.MASCOT_SAY, { text: src ? `${text} (Source: ${host(src)})` : text, mood: 'happy' });

function panelTexture(lines, { w = 640, h = 380, accent = '#e8c766' } = {}) {
  return canvasTexture(w, h, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#141a2c'); g.addColorStop(1, '#0a0d18');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = accent; c.lineWidth = 5; c.strokeRect(10, 10, W - 20, H - 20);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    lines.forEach(([t, size, color, y]) => { c.fillStyle = color; c.font = `600 ${size}px Georgia, serif`; wrap(c, t, W / 2, y * H, W - 70, size * 1.2); });
  });
}
function wrap(c, text, x, y, maxW, lh) {
  const words = String(text).split(' '), lines = [];
  let line = '';
  for (const w of words) { const t = line ? `${line} ${w}` : w; if (c.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  lines.push(line);
  lines.forEach((l, i) => c.fillText(l, x, y + (i - (lines.length - 1) / 2) * lh));
}

/** Gas jets streaming from the comet toward the Sun (+x), GPU-animated. */
function jets(count = 160) {
  const dir = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3(1 + Math.random() * 0.6, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4).normalize();
    dir.set([v.x, v.y, v.z], i * 3); seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('dir', new THREE.BufferAttribute(dir, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `attribute vec3 dir; attribute float seed; uniform float uTime; varying float vA;
      void main(){ float t = fract(uTime * (0.09 + seed * 0.08) + seed); vec3 p = dir * (1.7 + t * 4.2);
        p.y += sin(seed * 30.0 + uTime) * 0.15 * t; vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = (1.0 - t) * smoothstep(0.0, 0.1, t); gl_PointSize = min(14.0, (3.0 + seed * 5.0) * (10.0 / -mv.z)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
      gl_FragColor = vec4(vec3(0.85, 0.92, 1.0), 0.55 * vA * smoothstep(0.5, 0.0, d)); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.raycast = () => {};
  pts.userData.tick = (t) => { mat.uniforms.uTime.value = t; };
  return pts;
}

/** Slow dust motes filling the room volume. */
function motes(box, count = 260) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) { pos.set([box.x0 + Math.random() * (box.x1 - box.x0), 0.3 + Math.random() * 4.6, box.z0 + Math.random() * (box.z1 - box.z0)], i * 3); seed[i] = Math.random(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `attribute float seed; uniform float uTime; varying float vA;
      void main(){ vec3 p = position + vec3(sin(uTime * 0.2 + seed * 20.0), sin(uTime * 0.13 + seed * 9.0) * 0.6, cos(uTime * 0.17 + seed * 14.0)) * 0.35;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); vA = 0.4 + 0.6 * sin(uTime * 1.5 + seed * 40.0);
        gl_PointSize = min(5.0, 2.2 * (6.0 / -mv.z)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(1.0, 0.92, 0.75, 0.35 * vA); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.raycast = () => {};
  pts.userData.tick = (t) => { mat.uniforms.uTime.value = t; };
  return pts;
}

function starFloor(w, d) {
  const tex = canvasTexture(1024, 1024, (c, W) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, W, W);
    for (let i = 0; i < 1500; i++) { const r = Math.random() < 0.97 ? 0.8 + Math.random() : 1.8 + Math.random() * 1.5; c.fillStyle = `rgba(255,${225 + Math.random() * 30 | 0},${190 + Math.random() * 60 | 0},${0.35 + Math.random() * 0.6})`; c.beginPath(); c.arc(Math.random() * W, Math.random() * W, r, 0, 7); c.fill(); }
  }, { repeat: [w / 8, d / 8] });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: 0x0b0e18, roughness: 0.22, metalness: 0.3, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9 }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/**
 * Builds the room east of the era-1 hall. The hall's right wall (x = 8) is the room's west wall,
 * with the swinging door at z = doorZ. Returns { slot, light }.
 */
export function buildCometRoom(group, colliders, { GZ, doorZ }) {
  const X0 = 8.2, X1 = 24.2, Z0 = GZ - 8, Z1 = GZ + 12, H = 5.5, T = 0.4;
  const CX = (X0 + X1) / 2, CZ = (Z0 + Z1) / 2;
  const wallMat = pbr('plaster', { rx: 5, ry: 1.6, color: tint('#1c2440', 0.92) });
  const brass = std(0xb8893a, { metalness: 1, roughness: 0.3 });
  const wall = (x, z, w, d) => { boxAt(group, w, H, d, wallMat, x, H / 2, z); colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 }); };
  wall(X1 + T / 2, CZ, T, Z1 - Z0 + 2 * T); wall(CX, Z0 - T / 2, X1 - X0 + T, T); wall(CX, Z1 + T / 2, X1 - X0 + T, T);
  // blue lining on the shared west wall (room side), with the doorway left open
  for (const [a, b] of [[Z0, doorZ - 1.3], [doorZ + 1.3, Z1]]) boxAt(group, 0.04, H, b - a, wallMat, X0 + 0.02, H / 2, (a + b) / 2);
  boxAt(group, 0.04, H - 3.6, 2.6, wallMat, X0 + 0.02, 3.6 + (H - 3.6) / 2, doorZ);
  // brass skirting and cornice
  for (const [x, z, w, d] of [[CX, Z0 + 0.05, X1 - X0, 0.1], [CX, Z1 - 0.05, X1 - X0, 0.1], [X1 - 0.05, CZ, 0.1, Z1 - Z0]]) { boxAt(group, w, 0.12, d, brass, x, 0.06, z); boxAt(group, w, 0.1, d, brass, x, H - 0.3, z); }
  // floor of stars, ceiling with a turning star dome
  const floor = starFloor(X1 - X0, Z1 - Z0); floor.position.set(CX, 0.001, CZ); group.add(floor);
  const R = 7.8;
  const shape = new THREE.Shape(); shape.moveTo(X0 - CX, Z0 - CZ); shape.lineTo(X1 - CX, Z0 - CZ); shape.lineTo(X1 - CX, Z1 - CZ); shape.lineTo(X0 - CX, Z1 - CZ); shape.lineTo(X0 - CX, Z0 - CZ);
  const hole = new THREE.Path(); hole.absarc(0, 0, R, 0, Math.PI * 2, true); shape.holes.push(hole);
  const ceil = new THREE.Mesh(new THREE.ShapeGeometry(shape, 64), std(0x0d1120, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(CX, H, CZ); group.add(ceil);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 20, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ map: nightSkyTexture({ moon: false, tint: '#0a1430' }), side: THREE.BackSide, toneMapped: false }));
  dome.position.set(CX, H, CZ); dome.scale.y = 0.7; dome.userData.spin = 0.012; dome.raycast = () => {}; group.add(dome);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.1, 8, 96), brass); rim.rotation.x = Math.PI / 2; rim.position.set(CX, H, CZ); group.add(rim);

  // the Sun (east wall) — the room's key light is placed here by the museum
  const sunPos = new THREE.Vector3(X1 - 0.9, 3.9, CZ);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 16), basic(0xfff3c8)); sun.position.copy(sunPos); group.add(sun);
  for (const [s, o] of [[2.6, 0.9], [6, 0.35], [11, 0.12]]) { const gs = glowSprite(0xffd890, s, o); gs.position.copy(sunPos); group.add(gs); }

  // projector base under the comet (walk around it, not into it)
  const COMET = new THREE.Vector3(CX + 0.4, 3.3, CZ - 0.5);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 0.25, 64), std(0x141826, { metalness: 0.6, roughness: 0.3 })); base.position.set(COMET.x, 0.125, COMET.z); group.add(base);
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(2.32, 0.035, 8, 96), basic(0x8ad8ff)); baseRing.rotation.x = Math.PI / 2; baseRing.position.set(COMET.x, 0.26, COMET.z); group.add(baseRing);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 2.0, 48, 1, true), basic(0x8ad8ff, { transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  beam.position.set(COMET.x, 1.25, COMET.z); beam.raycast = () => {}; group.add(beam);
  colliders.push({ minX: COMET.x - 2.4, maxX: COMET.x + 2.4, minZ: COMET.z - 2.4, maxZ: COMET.z + 2.4 });

  // the comet: turning nucleus (+ Philae riding on it) inside a non-turning holder with coma and jets
  const holder = new THREE.Group(); holder.position.copy(COMET); group.add(holder);
  const nucleus = comet67P(1); nucleus.scale.setScalar(2.0); holder.add(nucleus);
  nucleus.updateMatrixWorld(true);
  const surface = (x, z) => {
    const rc = new THREE.Raycaster(new THREE.Vector3(x, 6, z), new THREE.Vector3(0, -1, 0));
    nucleus.updateMatrixWorld(true);
    const hit = rc.intersectObjects(nucleus.children, true)[0];
    return hit ? nucleus.worldToLocal(hit.point.clone()) : new THREE.Vector3(x, 1, z);
  };
  // sample in holder space (holder not in the world yet relative offsets are what matter)
  const agilkia = surface(-0.2, 0.3), abydos = surface(2.3, 0.1);
  const lander = philae(); lander.scale.setScalar(0.9); nucleus.add(lander); lander.position.copy(abydos);
  noRaycast(nucleus);
  const coma = glowSprite(0xbfe0ff, 9, 0.22); holder.add(coma);
  holder.add(jets());
  nucleus.userData.spin = 0.09;
  // soft key light from the entrance side so the visitor's face of the comet reads well
  const key = new THREE.SpotLight(0xffe6c8, 32, 16, 0.45, 0.8, 1.4); key.position.set(X0 + 3, H - 0.4, COMET.z + 2.5); key.target.position.copy(COMET); group.add(key, key.target);
  // touchdown flash
  const flash = glowSprite(0xffffff, 1.2, 0.9); flash.visible = false; nucleus.add(flash);
  // Philae's landing as keyframes in comet space: release -> Agilkia -> bounce -> Abydos
  const start = agilkia.clone().add(new THREE.Vector3(0, 2.4, 0));
  const apex = agilkia.clone().lerp(abydos, 0.5).add(new THREE.Vector3(0, 1.3, 0));
  let landingT = -1;
  const bez = (a, b, c, t) => a.clone().multiplyScalar((1 - t) ** 2).add(b.clone().multiplyScalar(2 * (1 - t) * t)).add(c.clone().multiplyScalar(t * t));
  lander.userData.tick = (t, dt) => {
    if (landingT < 0) return;
    landingT += dt;
    const u = landingT;
    if (u < 3) lander.position.lerpVectors(start, agilkia, 1 - (1 - u / 3) ** 2);
    else if (u < 6) lander.position.copy(bez(agilkia, apex, abydos, (u - 3) / 3));
    else if (u < 6.6) { const k = (u - 6) / 0.6; lander.position.copy(abydos).add(new THREE.Vector3(0, Math.sin(k * Math.PI) * 0.12, 0)); }
    else { lander.position.copy(abydos); landingT = -1; }
    flash.visible = u > 2.9 && u < 3.4; flash.position.copy(agilkia);
    lander.rotation.z = u > 3 && u < 6 ? (u - 3) * 1.4 : 0;
  };
  function releasePhilae() {
    landingT = 0; lander.position.copy(start);
    say(FACTS.land.text, FACTS.land.src);
  }

  // Rosetta orbiting the comet (inclined orbit, dashed ring)
  const orbit = new THREE.Group(); orbit.position.copy(COMET); orbit.rotation.x = 0.16; group.add(orbit);
  const spin = new THREE.Group(); spin.userData.spin = 0.22; orbit.add(spin);
  const probe = nasaModel('nasa_rosetta', 4.6) || spacecraft(0.36); probe.position.set(5.0, 0, 0); probe.rotation.y = Math.PI / 2; spin.add(probe);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.0, 0.012, 4, 160), basic(0xffe0a0, { transparent: true, opacity: 0.4 })); ring.rotation.x = Math.PI / 2; orbit.add(ring);
  probe.traverse((o) => { if (o.isMesh) o.raycast = THREE.Mesh.prototype.raycast; });
  probe.userData.interact = { type: 'world', label: 'Rosetta (orbiter)', action: () => say(FACTS.rosetta.text, FACTS.rosetta.src) };

  // mission console by the door: press E to release Philae
  const console_ = new THREE.Group();
  boxAt(console_, 1.6, 0.95, 0.7, std(0x3a2414, { roughness: 0.45 }), 0, 0.475, 0);
  const deck = boxAt(console_, 1.7, 0.08, 0.85, std(0x2a2f3a, { metalness: 0.6 }), 0, 1.0, 0.05); deck.rotation.x = -0.35;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.5), new THREE.MeshBasicMaterial({ toneMapped: false, map: panelTexture([['MISSION CONSOLE', 46, '#e8c766', 0.3], ['Press E to release Philae', 34, '#bfe0ff', 0.68]], { w: 512, h: 232 }) }));
  screen.position.set(-0.2, 1.06, 0.07); screen.rotation.x = -Math.PI / 2 + 0.35 + 0.12; console_.add(screen);
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.06, 24), basic(0xff3a2a)); button.position.set(0.55, 1.08, 0.1); button.rotation.x = -0.35; console_.add(button);
  const bGlow = glowSprite(0xff4a3a, 0.7, 0.6); bGlow.position.set(0.55, 1.15, 0.12); console_.add(bGlow);
  button.userData.tick = (t) => { bGlow.material.opacity = 0.35 + 0.35 * Math.sin(t * 4); };
  console_.userData.interact = { type: 'world', label: 'Release Philae', action: releasePhilae };
  console_.position.set(X0 + 2.4, 0, doorZ + 3.2);
  console_.rotation.y = Math.atan2(X0 - console_.position.x, doorZ - console_.position.z);
  group.add(console_);
  colliders.push({ minX: console_.position.x - 0.85, maxX: console_.position.x + 0.85, minZ: console_.position.z - 0.85, maxZ: console_.position.z + 0.85 });

  // mission timeline on the north wall
  ['launch', 'arrive', 'land', 'finale'].forEach((k, i) => {
    const f = FACTS[k], x = X0 + 2.3 + i * 3.8;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.9), new THREE.MeshBasicMaterial({ toneMapped: false, map: panelTexture([[f.when, 40, '#e8c766', 0.22], [f.title.toUpperCase(), 48, '#ffffff', 0.42], [f.text, 25, '#c9d6ec', 0.72]]) }));
    p.position.set(x, 2.35, Z0 + 0.06);
    p.userData.interact = { type: 'world', label: `Timeline: ${f.title}`, action: () => say(f.text, f.src) };
    group.add(p);
    boxAt(group, 3.35, 2.05, 0.04, brass, x, 2.35, Z0 + 0.03);
    const s = pictureLight(3.0, { drop: 2.9, strength: 0.6 }); s.position.set(x, 3.6, Z0 + 0.05); group.add(s);
    if (i < 3) { const dot = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), basic(0xe8c766)); dot.position.set(x + 1.9, 2.35, Z0 + 0.07); group.add(dot); }
  });
  const tl = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 - 2, 0.02), basic(0xe8c766)); tl.position.set(CX, 1.18, Z0 + 0.07); group.add(tl);

  // real NavCam photos on the south wall
  const loader = new THREE.TextureLoader();
  PHOTOS.forEach((ph, i) => {
    const x = X1 - 2.3 - i * 3.8, h = 2.0, w = h * ph.aspect; // wall faces -z: chronological left to right for the visitor
    const tex = loader.load(`${import.meta.env.BASE_URL}assets/models/textures/comet/${ph.file}`); tex.colorSpace = THREE.SRGBColorSpace;
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    pic.position.set(x, 2.55, Z1 - 0.07); pic.rotation.y = Math.PI;
    pic.userData.interact = { type: 'world', label: `Photo: ${ph.caption}`, action: () => say(`${ph.text} ${CREDIT}.`) };
    group.add(pic);
    boxAt(group, w + 0.2, h + 0.2, 0.05, brass, x, 2.55, Z1 - 0.04);
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.34), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTexture(512, 88, (c, W, Hh) => {
      c.fillStyle = '#0d1120'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#e8c766'; c.font = '600 30px Georgia, serif'; c.textAlign = 'center'; c.fillText(ph.caption, W / 2, 36);
      c.fillStyle = '#8a96b0'; c.font = '20px system-ui, sans-serif'; c.fillText(CREDIT, W / 2, 70);
    }) }));
    cap.position.set(x, 1.25, Z1 - 0.07); cap.rotation.y = Math.PI; group.add(cap);
    const s = pictureLight(w + 0.4, { drop: 3.0, strength: 0.6 }); s.position.set(x, 3.85, Z1 - 0.1); s.rotation.y = Math.PI; group.add(s); // wash falls over the photo
  });

  // Philae replica (about 1 m) on a turning plinth
  const plinthPos = new THREE.Vector3(X1 - 2.2, 0, Z0 + 2.4);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 1.0, 32), std(0x2a2220, { roughness: 0.5 })); plinth.position.set(plinthPos.x, 0.5, plinthPos.z); group.add(plinth);
  const replica = philae(); replica.scale.setScalar(4.2); replica.position.set(plinthPos.x, 1.0, plinthPos.z); replica.userData.spin = 0.4; group.add(replica);
  plinth.userData.interact = { type: 'world', label: 'Philae (model)', action: () => say(FACTS.philae.text, FACTS.philae.src) };
  replica.userData.interact = plinth.userData.interact;
  colliders.push({ minX: plinthPos.x - 0.9, maxX: plinthPos.x + 0.9, minZ: plinthPos.z - 0.9, maxZ: plinthPos.z + 0.9 });

  // comet facts lectern beside the projector
  const lect = new THREE.Group();
  boxAt(lect, 0.5, 1.0, 0.4, std(0x3a2414), 0, 0.5, 0);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshBasicMaterial({ toneMapped: false, map: panelTexture([['COMET 67P', 54, '#e8c766', 0.3], ['Churyumov–Gerasimenko', 34, '#ffffff', 0.62]], { w: 512, h: 340 }) }));
  top.position.set(0, 1.1, 0.05); top.rotation.x = -0.6; lect.add(top);
  lect.userData.interact = { type: 'world', label: 'About comet 67P', action: () => say(FACTS.comet.text, FACTS.comet.src) };
  lect.position.set(COMET.x - 3.1, 0, COMET.z + 1.8); lect.rotation.y = Math.atan2(X0 - lect.position.x, doorZ - lect.position.z); group.add(lect);
  colliders.push({ minX: lect.position.x - 0.4, maxX: lect.position.x + 0.4, minZ: lect.position.z - 0.4, maxZ: lect.position.z + 0.4 });

  // more 2006–2015 explorers: Dawn hangs under the dome, Kepler stands on a plinth (NASA models)
  const dawn = nasaModel('nasa_dawn', 5.2);
  if (dawn) {
    dawn.position.set(CX + 3.6, 4.55, Z0 + 2.6); dawn.rotation.set(0.1, 0.5, 0.15); group.add(dawn);
    for (const dx of [-1.6, 1.6]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, H - 4.55, 4), basic(0x111111)); c.position.set(dawn.position.x + dx, (H + 4.55) / 2, dawn.position.z); group.add(c); }
    dawn.traverse((o) => { if (o.isMesh) o.raycast = THREE.Mesh.prototype.raycast; });
    dawn.userData.interact = { type: 'world', label: 'Dawn (asteroid explorer)', action: () => say(FACTS.dawn.text, FACTS.dawn.src) };
  }
  const kepler = nasaModel('nasa_kepler', 2.4);
  if (kepler) {
    const kx = X1 - 2.4, kz = CZ + 5.6;
    const kb = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.9, 32), std(0xd9dde2, { metalness: 0.6, roughness: 0.25 })); kb.position.set(kx, 0.45, kz); group.add(kb);
    const kr = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.02, 6, 48), basic(0x8ad8ff)); kr.rotation.x = Math.PI / 2; kr.position.set(kx, 0.91, kz); group.add(kr);
    kepler.position.set(kx, 0.9 + 1.25, kz); kepler.rotation.z = 0.25; kepler.userData.spin = 0.2; group.add(kepler);
    kb.userData.interact = { type: 'world', label: 'Kepler (planet hunter)', action: () => say(FACTS.kepler.text, FACTS.kepler.src) };
    colliders.push({ minX: kx - 0.85, maxX: kx + 0.85, minZ: kz - 0.85, maxZ: kz + 0.85 });
  }
  // modern stanchions with dark belts around the projector
  const chrome = std(0xdfe3e8, { metalness: 1, roughness: 0.18 }), beltMat = std(0x1a1d26, { roughness: 0.7 });
  const posts = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; posts.push([COMET.x + Math.cos(a) * 3.0, COMET.z + Math.sin(a) * 3.0]); }
  posts.forEach(([x, z], i) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 10), chrome); p.position.set(x, 0.475, z); group.add(p);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 20), chrome); b.position.set(x, 0.02, z); group.add(b);
    const [nx, nz] = posts[(i + 1) % posts.length], len = Math.hypot(nx - x, nz - z);
    if (i % 5 === 4) return; // two gaps to walk closer
    const belt = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.006), beltMat); belt.position.set((x + nx) / 2, 0.88, (z + nz) / 2); belt.rotation.y = -Math.atan2(nz - z, nx - x); group.add(belt);
  });

  // benches to sit and watch, and drifting dust
  const benchMat = std(0x3a2414, { roughness: 0.5 });
  for (const x of [CX - 3.2, CX + 3.6]) {
    boxAt(group, 1.8, 0.12, 0.55, benchMat, x, 0.46, Z1 - 2.6);
    for (const s of [-1, 1]) boxAt(group, 0.14, 0.4, 0.45, brass, x + s * 0.75, 0.2, Z1 - 2.6);
    colliders.push({ minX: x - 0.95, maxX: x + 0.95, minZ: Z1 - 2.9, maxZ: Z1 - 2.3 });
  }
  group.add(motes({ x0: X0, x1: X1, z0: Z0, z1: Z1 }));

  // the Rosetta exhibit (game exhibit) stands by the entrance, facing the door
  const sx = X0 + 2.6, sz = doorZ - 3.0;
  return {
    slot: { x: sx, y: 0, z: sz, rotY: Math.atan2(X0 - sx, doorZ - sz), easel: null },
    light: [sunPos.x - 1.6, 3.9, sunPos.z, 65, 24],
  };
}
