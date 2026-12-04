// OWNER: Person 2 (world).
// Showpieces for the era-4 wing, "The Crossing" (2036–2046, SCENARIO). Everything is drawn in code,
// no files. Each room's centrepiece has a "treat" the visitor triggers with E:
//   tokamak()      the Star Room: ignite the plasma, a gain meter climbs to the real NIF value.
//   trialRing()    the Healing Room: a digital twin runs a ring of virtual trials (illustrative).
//   habitat()      Moon & Mars: a lunar base on regolith; messageLine() sends light to Mars.
//   memoryCore()   the Memory Vault: four crystals, one per chapter of the museum, replay the journey.
//   twinGate()     the Crossing: a ring with a swirling surface (the teleport is done in era4.js).
import * as THREE from 'three';
import { canvasTexture, glowSprite } from './fx.js';
import { basic, std, boxAt, cylAt, rnd, regolithTexture } from './era3Props.js';
import { bodyTwin } from './era3Labs.js';

export const VIOLET = 0xb48cff;
export const CHAPTER_COLORS = [0xe0a458, 0x5ab0ff, 0x4fe0a8, 0xb48cff]; // era 1..4 accents (eras.json)

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** A live canvas screen (faces +z). draw(c, W, H) is called whenever update() is. */
export function liveScreen(w, h, draw, { px = 640 } = {}) {
  const W = px, H = Math.round(px * h / w), cvs = document.createElement('canvas'); cvs.width = W; cvs.height = H;
  const tex = new THREE.CanvasTexture(cvs); tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  boxAt(g, w + 0.08, h + 0.08, 0.05, std(0x15121f, { metalness: 0.6, roughness: 0.35 }), 0, 0, -0.03);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.position.z = 0.002; g.add(m);
  let last = '';
  g.userData.update = (...args) => {
    const key = JSON.stringify(args);
    if (key === last) return;
    last = key;
    const c = cvs.getContext('2d'); c.clearRect(0, 0, W, H); draw(c, W, H, ...args); tex.needsUpdate = true;
  };
  return g;
}

/** A console with one glowing button and an eye-level prompt. Put userData.interact on the returned group. */
export function buttonConsole(color = 0xffb35c, label = 'PRESS E') {
  const g = new THREE.Group();
  boxAt(g, 0.9, 0.95, 0.6, std(0x1a1726, { metalness: 0.6, roughness: 0.35 }), 0, 0.475, 0);
  const top = boxAt(g, 0.95, 0.06, 0.7, std(0x2a2440, { metalness: 0.6, roughness: 0.3 }), 0, 0.98, 0.02); top.rotation.x = -0.35;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 32), basic(color)); ring.position.set(0, 1.03, 0.04); ring.rotation.x = -Math.PI / 2 - 0.35; g.add(ring);
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.07, 24), basic(color)); button.position.set(0, 1.04, 0.04); button.rotation.x = -0.35; g.add(button);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.14), new THREE.MeshBasicMaterial({ map: canvasTexture(512, 100, (c, W, H) => { c.font = '700 54px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = `#${new THREE.Color(color).getHexString()}`; c.fillText(label, W / 2, H / 2); }), transparent: true, toneMapped: false }));
  tag.position.set(0, 0.8, 0.302); g.add(tag);
  // a holographic prompt at eye height, so the console is easy to aim at without looking down
  const holo = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.18), new THREE.MeshBasicMaterial({ map: canvasTexture(512, 148, (c, W, H) => { c.fillStyle = 'rgba(20,12,40,0.55)'; c.fillRect(0, 0, W, H); c.strokeStyle = `#${new THREE.Color(color).getHexString()}`; c.lineWidth = 4; c.strokeRect(3, 3, W - 6, H - 6); c.font = '700 60px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffffff'; c.fillText(`E · ${label}`, W / 2, H / 2, W - 30); }), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  holo.position.set(0, 1.5, 0.05); g.add(holo);
  cylAt(g, 0.012, 0.012, 0.36, basic(color), 0, 1.23, 0.05, 6);
  const halo = glowSprite(color, 0.6, 0.5); halo.position.set(0, 1.1, 0.05); g.add(halo);
  g.userData.tick = (t) => { halo.material.opacity = 0.35 + 0.25 * Math.sin(t * 3); holo.position.y = 1.5 + Math.sin(t * 1.6) * 0.02; };
  return { group: g, button };
}

// ---------- the Star Room ----------
/** A tokamak: vessel, 16 D-shaped coils and a plasma ring. setLevel(0..1) brightens the plasma. Base at y=0. */
export function tokamak() {
  const g = new THREE.Group(), R = 1.35;
  cylAt(g, 1.9, 2.1, 0.5, std(0x221d30, { metalness: 0.7, roughness: 0.3 }), 0, 0.25, 0, 48);
  const core = new THREE.Group(); core.position.y = 1.75; g.add(core);
  const vessel = new THREE.Mesh(new THREE.TorusGeometry(R, 0.62, 24, 64), std(0x8a8aa0, { metalness: 0.9, roughness: 0.25, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
  vessel.rotation.x = Math.PI / 2; core.add(vessel);
  const coilMat = std(0xc98a3a, { metalness: 1, roughness: 0.3 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.07, 8, 32), coilMat);
    coil.scale.set(0.85, 1.15, 1); coil.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); coil.rotation.y = -a; core.add(coil);
  }
  const solenoid = cylAt(core, 0.42, 0.42, 2.4, std(0x6a6a80, { metalness: 0.9, roughness: 0.3 }), 0, 0, 0, 32); void solenoid;
  for (const y of [-1.2, 1.2]) { const r = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.06, 8, 64), coilMat); r.rotation.x = Math.PI / 2; r.position.y = y * 0.6; core.add(r); }
  const plasmaMat = new THREE.MeshBasicMaterial({ color: 0xff7ad0, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const plasma = new THREE.Mesh(new THREE.TorusGeometry(R, 0.34, 16, 96), plasmaMat); plasma.rotation.x = Math.PI / 2; core.add(plasma);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(R, 0.16, 12, 96), basic(0xfff0f8, { transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false })); inner.rotation.x = Math.PI / 2; core.add(inner);
  const halos = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, s = glowSprite(0xff8ad8, 1.2, 0.5); s.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); s.visible = false; core.add(s); halos.push(s); }
  const light = new THREE.PointLight(0xff8ad8, 0, 10, 1.6); light.position.y = 1.75; g.add(light);
  let level = 0;
  g.userData.setLevel = (v) => { level = v; };
  g.userData.tick = (t) => {
    plasmaMat.opacity = 0.12 + level * 0.75 + level * 0.08 * Math.sin(t * 23);
    inner.material.opacity = 0.05 + level * 0.9;
    plasmaMat.color.setHSL(0.88 - level * 0.08, 1, 0.6 + level * 0.15);
    plasma.rotation.z = t * (0.4 + level * 6);
    halos.forEach((h) => { h.visible = level > 0.05; h.material.opacity = level * 0.7; });
    light.intensity = level * 30;
  };
  return g;
}

// ---------- the Healing Room ----------
/** A digital twin inside a ring of 24 "virtual trial" capsules. run(progress 0..1) lights them. */
export function trialRing(radius = 1.9) {
  const g = new THREE.Group();
  cylAt(g, 0.75, 0.85, 0.18, std(0xdfe6f0, { roughness: 0.3 }), 0, 0.09, 0, 48);
  const twin = bodyTwin(1.9); twin.position.y = 0.18; g.add(twin);
  const caps = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const m = basic(0x6a7a90, { transparent: true, opacity: 0.55 });
    const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 4, 10), m);
    c.position.set(Math.cos(a) * radius, 1.25 + Math.sin(a * 3) * 0.12, Math.sin(a) * radius); g.add(c); caps.push(c);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.01, 4, 96), basic(0x8fd8ff, { transparent: true, opacity: 0.5 })); ring.rotation.x = Math.PI / 2; ring.position.y = 1.25; g.add(ring);
  // trial i "fails" if flagged: 2 of 24, an illustrative outcome
  const flagged = new Set([7, 18]);
  let progress = 0;
  g.userData.run = (p) => { progress = p; };
  g.userData.tick = (t) => {
    const lit = Math.floor(progress * caps.length);
    caps.forEach((c, i) => {
      const on = i < lit;
      c.material.color.setHex(on ? (flagged.has(i) ? 0xff6a5a : 0x5af0a8) : 0x6a7a90);
      c.material.opacity = on ? 0.95 : 0.45 + 0.1 * Math.sin(t * 2 + i);
      c.rotation.y = t * 0.6 + i;
    });
    ring.rotation.z = t * 0.2;
  };
  return g;
}

// ---------- Moon & Mars ----------
/** A small lunar base: three domes joined by tubes, a solar array and a rover track. Base at y=0. */
export function habitat(scale = 1) {
  const g = new THREE.Group();
  const shell = std(0xe8e4da, { roughness: 0.55 }), dark = std(0x2a2630, { metalness: 0.6, roughness: 0.4 });
  const domes = [[0, 0, 0.9], [1.6, 0.5, 0.65], [-1.4, 0.7, 0.7]];
  for (const [x, z, r] of domes) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), shell); d.position.set(x, 0, z); g.add(d);
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 6, 48), dark); band.rotation.x = Math.PI / 2; band.position.set(x, 0.04, z); g.add(band);
    const win = new THREE.Mesh(new THREE.CircleGeometry(r * 0.18, 16), basic(0xffd89a)); win.position.set(x, r * 0.45, z + r * 0.89); win.rotation.x = -0.45; g.add(win);
  }
  for (const [a, b] of [[0, 1], [0, 2]]) {
    const [x0, z0] = domes[a], [x1, z1] = domes[b], len = Math.hypot(x1 - x0, z1 - z0);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, len, 16), shell);
    tube.rotation.z = Math.PI / 2; tube.rotation.y = -Math.atan2(z1 - z0, x1 - x0); tube.position.set((x0 + x1) / 2, 0.18, (z0 + z1) / 2); g.add(tube);
  }
  const cell = std(0x1a2a6a, { metalness: 0.5, roughness: 0.3, emissive: 0x0a1440 });
  for (let i = 0; i < 3; i++) {
    cylAt(g, 0.025, 0.025, 0.7, dark, -0.4 + i * 0.6, 0.35, -1.3, 6);
    const p = boxAt(g, 0.5, 0.02, 0.8, cell, -0.4 + i * 0.6, 0.72, -1.3); p.rotation.x = 0.6;
  }
  const mast = cylAt(g, 0.02, 0.02, 1.4, dark, 1.6, 1.1, 0.5, 6); void mast;
  const beacon = glowSprite(0xff5a4a, 0.3, 0.9); beacon.position.set(1.6, 1.85, 0.5); g.add(beacon);
  g.userData.tick = (t) => { beacon.visible = Math.sin(t * 2.2) > 0; };
  g.scale.setScalar(scale);
  return g;
}

/** A disc of moon ground (regolith) of radius r. */
export function regolithDisc(r = 2.4) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.1, 0.25, 48), new THREE.MeshStandardMaterial({ map: regolithTexture(2, 2), roughness: 1 }));
  m.position.y = 0.125;
  return m;
}

/** A planet ball from a procedural canvas (Mars-like or Earth-like). */
export function planetBall(r, kind = 'mars') {
  const tex = canvasTexture(512, 256, (c, W, H) => {
    if (kind === 'mars') {
      c.fillStyle = '#b4532a'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(${90 + rnd() * 60 | 0},${30 + rnd() * 30 | 0},${20 + rnd() * 20 | 0},0.45)`; c.beginPath(); c.ellipse(rnd() * W, rnd() * H, 8 + rnd() * 40, 4 + rnd() * 18, rnd() * 3, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#f4ece6'; c.fillRect(0, 0, W, 10); c.fillRect(0, H - 8, W, 8);
    } else {
      c.fillStyle = '#1a4a8a'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 18; i++) { c.fillStyle = i % 3 ? '#3a6a3a' : '#7a6a44'; c.beginPath(); c.ellipse(rnd() * W, H * 0.2 + rnd() * H * 0.6, 20 + rnd() * 50, 12 + rnd() * 30, rnd() * 3, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 40; i++) { c.beginPath(); c.ellipse(rnd() * W, rnd() * H, 20 + rnd() * 40, 3 + rnd() * 6, 0, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#eef'; c.fillRect(0, 0, W, 12); c.fillRect(0, H - 12, W, 12);
    }
  });
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 24), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35, roughness: 0.85 }));
  s.userData.spin = 0.08; g.add(s);
  g.add(glowSprite(kind === 'mars' ? 0xff8a5a : 0x6ab0ff, r * 3.6, 0.3));
  return g;
}

/** A dashed line between two points with a light pulse that travels it. send(seconds) starts one. */
export function messageLine(a, b) {
  const g = new THREE.Group();
  const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
  const line = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: 0xd9c8ff, dashSize: 0.18, gapSize: 0.14, transparent: true, opacity: 0.6 }));
  line.computeLineDistances(); g.add(line);
  const pulse = glowSprite(0xfff4d8, 0.7, 1); pulse.visible = false; g.add(pulse);
  const trail = glowSprite(0xb48cff, 1.4, 0.5); trail.visible = false; g.add(trail);
  let t0 = -1, dur = 1, now = 0;
  g.userData.send = (seconds) => { t0 = now; dur = seconds; };
  g.userData.progress = () => (t0 < 0 ? -1 : Math.min(1, (now - t0) / dur));
  g.userData.tick = (t) => {
    now = t;
    const p = t0 < 0 ? -1 : (t - t0) / dur;
    const on = p >= 0 && p <= 1.15;
    pulse.visible = trail.visible = on;
    if (on) { const k = Math.min(1, p); pulse.position.lerpVectors(a, b, k); trail.position.lerpVectors(a, b, Math.max(0, k - 0.03)); pulse.scale.setScalar(0.6 + 0.2 * Math.sin(t * 12)); }
  };
  return g;
}

// ---------- the Memory Vault ----------
/** A glass archive column with four orbiting crystals (one per chapter). light(i, 0..1) glows one. */
export function memoryCore() {
  const g = new THREE.Group();
  cylAt(g, 1.2, 1.35, 0.3, std(0x1d1830, { metalness: 0.7, roughness: 0.3 }), 0, 0.15, 0, 48);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 4.4, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0xcfc4ff, transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.y = 2.5; g.add(glass);
  // stacked glass plates: the archive itself
  const plates = [];
  for (let i = 0; i < 22; i++) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.02, 40), basic(0xb48cff, { transparent: true, opacity: 0.25 }));
    p.position.y = 0.55 + i * 0.19; g.add(p); plates.push(p);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.4, 12), basic(0xefe4ff, { transparent: true, opacity: 0.5 })); beam.position.y = 2.5; g.add(beam);
  const crystals = CHAPTER_COLORS.map((col, i) => {
    const c = new THREE.Group();
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.25, metalness: 0.2, roughness: 0.15, flatShading: true }));
    gem.scale.y = 1.6; c.add(gem);
    const halo = glowSprite(col, 1.1, 0.4); c.add(halo);
    c.userData = { gem, halo, phase: (i / 4) * Math.PI * 2, level: 0 };
    g.add(c); return c;
  });
  const light = new THREE.PointLight(0xb48cff, 4, 9, 1.6); light.position.y = 2.5; g.add(light);
  g.userData.light = (i, v) => { if (crystals[i]) crystals[i].userData.level = v; };
  g.userData.tick = (t) => {
    crystals.forEach((c, i) => {
      const a = c.userData.phase + t * 0.25, lv = c.userData.level;
      c.position.set(Math.cos(a) * 1.65, 2.3 + Math.sin(t * 0.8 + i) * 0.15 + lv * 0.5, Math.sin(a) * 1.65);
      c.userData.gem.rotation.y = t * 0.9;
      c.userData.gem.material.emissiveIntensity = 0.25 + lv * 1.6;
      c.userData.halo.material.opacity = 0.3 + lv * 0.6;
      c.userData.halo.scale.setScalar(1.1 + lv * 1.2);
    });
    plates.forEach((p, i) => { p.material.opacity = 0.15 + 0.2 * (0.5 + 0.5 * Math.sin(t * 1.5 - i * 0.45)); });
  };
  return g;
}

/** A wall of film reels on shelves (w x h), faces +z. One InstancedMesh. */
export function reelWall(w = 6, h = 3.2) {
  const g = new THREE.Group();
  const cols = Math.floor(w / 0.34), rows = Math.floor(h / 0.42);
  const geo = new THREE.CylinderGeometry(0.15, 0.15, 0.06, 20); geo.rotateX(Math.PI / 2);
  const inst = new THREE.InstancedMesh(geo, std(0x9a8fb8, { metalness: 0.8, roughness: 0.35 }), cols * rows);
  const m = new THREE.Matrix4(); let k = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    m.makeTranslation(-w / 2 + 0.17 + c * 0.34, 0.25 + r * 0.42, 0.12 + (rnd() - 0.5) * 0.03); inst.setMatrixAt(k++, m);
  }
  g.add(inst);
  for (let r = 0; r <= rows; r++) boxAt(g, w, 0.03, 0.3, std(0x2a2440, { metalness: 0.6 }), 0, 0.07 + r * 0.42, 0.12);
  return g;
}

// ---------- the Crossing ----------
const gateShader = {
  uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(VIOLET) }, uPulse: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    varying vec2 vUv; uniform float uTime; uniform vec3 uColor; uniform float uPulse;
    void main(){
      vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
      float a = atan(p.y, p.x);
      float swirl = sin(a * 5.0 + r * 14.0 - uTime * 2.2) * 0.5 + 0.5;
      float rings = sin(r * 30.0 - uTime * 4.0) * 0.5 + 0.5;
      float core = smoothstep(0.55, 0.0, r);
      vec3 col = mix(uColor * 0.35, vec3(0.95, 0.9, 1.0), core * 0.8);
      col += uColor * swirl * 0.55 * (1.0 - r) + vec3(1.0) * rings * 0.08;
      col += vec3(1.0) * uPulse * (1.0 - r);
      float alpha = 0.55 + 0.4 * (1.0 - r) + uPulse * 0.3;
      gl_FragColor = vec4(col, alpha * smoothstep(1.0, 0.92, r));
    }`,
};

/** A standing gate: ring of radius 1.25 centred 1.55 m up, on two feet, with a swirling surface. Faces +z. */
export function twinGate(color = VIOLET) {
  const g = new THREE.Group(), metal = std(0x2a2540, { metalness: 0.85, roughness: 0.25 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.13, 16, 96), metal); ring.position.y = 1.55; g.add(ring);
  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.03, 8, 96), basic(color)); glowRing.position.set(0, 1.55, 0.06); g.add(glowRing);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, n = boxAt(g, 0.12, 0.3, 0.3, metal, Math.cos(a) * 1.32, 1.55 + Math.sin(a) * 1.32, 0); n.rotation.z = a; }
  for (const s of [-1, 1]) { const f = boxAt(g, 0.5, 0.35, 0.9, metal, s * 1.15, 0.17, 0); void f; }
  const mat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(gateShader.uniforms), vertexShader: gateShader.vertexShader, fragmentShader: gateShader.fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  mat.uniforms.uColor.value.set(color);
  const surface = new THREE.Mesh(new THREE.CircleGeometry(1.2, 64), mat); surface.position.y = 1.55; g.add(surface);
  const pad = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 64), basic(color, { transparent: true, opacity: 0.6, side: THREE.DoubleSide })); pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.01, 0.9); g.add(pad);
  const halo = glowSprite(color, 4.2, 0.35); halo.position.y = 1.55; g.add(halo);
  let pulse = 0;
  g.userData.flash = () => { pulse = 1; };
  g.userData.surface = surface;
  g.userData.tick = (t, dt = 0.016) => {
    pulse = Math.max(0, pulse - dt * 1.2);
    mat.uniforms.uTime.value = t; mat.uniforms.uPulse.value = ease(pulse);
    glowRing.rotation.z = t * 0.5; pad.material.opacity = 0.4 + 0.25 * Math.sin(t * 2);
  };
  return g;
}

/** Floor lettering (lies flat, reads when walking toward -z). */
export function floorText(text, w, h, color = '#d9c8ff') {
  const tex = canvasTexture(1024, Math.round(1024 * h / w), (c, W, H) => {
    c.font = `700 ${Math.round(H * 0.7)}px system-ui, "Segoe UI", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = color; c.shadowBlur = 16; c.fillStyle = color; c.fillText(text, W / 2, H / 2, W - 20);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}
