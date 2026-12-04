// OWNER: Person 2 (world).
// Themed entrances. Local frame: door plane at z = 0, opening centred on x = 0, room is +z, wall behind.
// Also: rising light particles for doorways. Everything here is decoration (no raycast, no colliders).
import * as THREE from 'three';
import { canvasTexture, glowSprite, noRaycast, torch, globeLamp, sconce } from './fx.js';

const mahogany = () => new THREE.MeshStandardMaterial({ color: 0x4a120c, roughness: 0.35, metalness: 0.1 });
const goldMat = () => new THREE.MeshStandardMaterial({ color: 0xd4a94a, metalness: 1, roughness: 0.25 });
const basic = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

function boxAt(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }

/** Glowing letters on a transparent plane. */
export function lightLetters(text, w, h, { color = '#fff4d6', glow = '#ffcf6a', font = 'Georgia, serif', weight = 700 } = {}) {
  const tex = canvasTexture(1024, Math.round(1024 * h / w), (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${weight} ${Math.round(H * 0.72)}px ${font}`;
    g.shadowColor = glow; g.shadowBlur = H * 0.22; g.fillStyle = color;
    for (let i = 0; i < 3; i++) g.fillText(text, W / 2, H * 0.54, W * 0.94);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
}

/** Rising sparkles in a w x h doorway (GPU animated; drive userData.tick). */
export function doorParticles(color, w = 2.4, h = 3.6, count = 70) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) { pos[i * 3] = (Math.random() - 0.5) * w; pos[i * 3 + 2] = Math.random() * 0.9; seed[i] = Math.random(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uH: { value: h } },
    vertexShader: `attribute float seed; uniform float uTime, uH; varying float vA;
      void main(){ float t = fract(uTime * (0.12 + seed * 0.1) + seed);
        vec3 p = position; p.y = t * uH; p.x += sin(uTime * 1.3 + seed * 40.0) * 0.12; p.z += cos(uTime + seed * 20.0) * 0.08;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); vA = sin(t * 3.14159);
        gl_PointSize = min(9.0, (2.5 + seed * 4.0) * vA * (7.0 / -mv.z)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(uColor * 1.4, 0.75 * vA * smoothstep(0.5, 0.0, d)); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.userData.tick = (t) => { mat.uniforms.uTime.value = t; };
  pts.raycast = () => {};
  pts.userData.doorFx = true;
  return pts;
}

/** Luxury casino entrance: mahogany, red lacquer, curved canopy with downlights, lit CASINO letters. */
export function casinoFacade() {
  const g = new THREE.Group();
  const wood = mahogany(), gold = goldMat();
  const lacquer = new THREE.MeshStandardMaterial({ color: 0x8a1410, roughness: 0.3, emissive: 0x2a0402 });
  for (const s of [-1, 1]) {
    boxAt(g, 0.42, 4.0, 0.5, wood, s * 1.72, 2.0, 0.05);
    boxAt(g, 0.95, 3.7, 0.25, lacquer, s * 2.42, 1.85, -0.05);
    boxAt(g, 0.06, 3.7, 0.3, gold, s * 1.98, 1.85, 0.05);
    const s1 = sconce({ color: 0xffd08a }); s1.position.set(s * 2.42, 2.6, 0.1); g.add(s1);
  }
  boxAt(g, 4.4, 0.55, 0.55, wood, 0, 3.75, 0.05);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.32), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTexture(512, 56, (c, W, H) => {
    c.fillStyle = '#2a0a06'; c.fillRect(0, 0, W, H); c.strokeStyle = '#d4a94a'; c.lineWidth = 3; c.strokeRect(3, 3, W - 6, H - 6);
    c.fillStyle = '#e8c766'; c.font = '600 30px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CASINO DU TEMPS · PREMIER CLUB', W / 2, H / 2 + 1);
  }) }));
  plate.position.set(0, 3.75, 0.34); g.add(plate);
  // curved canopy with downlights
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.42, 40, 1, false, -Math.PI / 2, Math.PI), wood);
  canopy.position.set(0, 4.35, 0); g.add(canopy);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.05, 6, 48, Math.PI), gold);
  rim.rotation.x = Math.PI / 2; rim.position.set(0, 4.15, 0); g.add(rim);
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / 7) * Math.PI, x = Math.sin(a) * 2.1, z = Math.cos(a) * 2.1;
    const dl = new THREE.Mesh(new THREE.CircleGeometry(0.07, 12), basic(0xfff1cf)); dl.rotation.x = Math.PI / 2; dl.position.set(x, 4.13, z); g.add(dl);
    const halo = glowSprite(0xffd890, 0.9, 0.55); halo.position.set(x, 4.0, z); g.add(halo);
  }
  const letters = lightLetters('CASINO', 3.0, 0.75); letters.position.set(0, 4.85, 1.2); g.add(letters);
  const lg = glowSprite(0xffcf6a, 4.2, 0.35); lg.position.set(0, 4.85, 1.0); g.add(lg);
  // red patterned carpet
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.2), new THREE.MeshStandardMaterial({ roughness: 0.95, map: canvasTexture(256, 336, (c, W, H) => {
    c.fillStyle = '#8c1d1a'; c.fillRect(0, 0, W, H); c.fillStyle = '#c2453a';
    for (let y = 6; y < H; y += 12) for (let x = (y / 12) % 2 ? 6 : 12; x < W; x += 12) c.fillRect(x, y, 3, 3);
    c.strokeStyle = '#d4a94a'; c.lineWidth = 8; c.strokeRect(8, 8, W - 16, H - 16);
  }) }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.014, 2.0); g.add(rug);
  return noRaycast(g);
}

/** Newsroom entrance for Info ou Intox: teal frame, frosted glass, scrolling ticker. */
export function pressFacade() {
  const g = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: 0x0f2e29, roughness: 0.4, metalness: 0.3 });
  for (const s of [-1, 1]) {
    boxAt(g, 0.4, 3.9, 0.45, frame, s * 1.72, 1.95, 0.05);
    boxAt(g, 0.05, 3.6, 0.47, basic(0x4fe0a8), s * 1.5, 1.85, 0.05);
    const l = sconce({ color: 0xbff7e4 }); l.position.set(s * 2.3, 2.6, 0.05); g.add(l);
  }
  boxAt(g, 3.9, 0.6, 0.5, frame, 0, 3.75, 0.05);
  const msg = '  INFO OU INTOX ?  ✦  WHO SAYS IT?  ✦  WHERE IS THE SOURCE?  ✦  WHEN WAS IT PUBLISHED?  ✦  WHAT IS THE EVIDENCE?  ✦';
  const tex = canvasTexture(1024, 64, (c, W, H) => {
    c.fillStyle = '#04110e'; c.fillRect(0, 0, W, H); c.fillStyle = '#4fe0a8';
    c.font = '700 34px ui-monospace, Consolas, monospace'; c.textBaseline = 'middle'; c.fillText(msg, 0, H / 2 + 2, W);
  });
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(0.45, 1);
  const ticker = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.36), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  ticker.position.set(0, 3.75, 0.31); ticker.userData.tick = (t) => { tex.offset.x = (t * 0.06) % 1; }; g.add(ticker);
  const letters = lightLetters('INFO OU INTOX ?', 3.4, 0.55, { color: '#dfffee', glow: '#4fe0a8', font: 'system-ui, sans-serif', weight: 800 });
  letters.position.set(0, 4.45, 0.3); g.add(letters);
  const lg = glowSprite(0x4fe0a8, 3.6, 0.3); lg.position.set(0, 4.4, 0.2); g.add(lg);
  return noRaycast(g);
}

/** Per-era decoration around a portal door (local frame, opening ~2.6 wide). */
export function eraDoorDressing(kind, accent, open) {
  const g = new THREE.Group();
  const acc = new THREE.Color(accent).multiplyScalar(open ? 1 : 0.3).getHex();
  if (kind === 'hall') {
    for (const s of [-1, 1]) { const t = torch(); t.position.set(s * 1.95, 2.9, -0.35); g.add(t); }
  } else if (kind === 'observatory') {
    for (const s of [-1, 1]) { const l = globeLamp({ h: 2.5, color: 0xcfe0ff, globes: 1 }); l.position.set(s * 1.95, 0, 0.35); g.add(l); }
    const arm = new THREE.Group(); arm.position.set(0, 4.75, -0.1);
    const brass = goldMat();
    for (const [rx, ry] of [[0, 0], [Math.PI / 2, 0], [Math.PI / 2, Math.PI / 3]]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 6, 40), brass); r.rotation.set(rx, ry, 0); arm.add(r); }
    arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), basic(0xfff1c0)));
    arm.userData.spin = 0.5; g.add(arm);
  } else if (kind === 'lab') {
    for (const s of [-1, 1]) boxAt(g, 0.07, 3.6, 0.07, basic(acc), s * 1.38, 1.8, 0.2);
    boxAt(g, 2.83, 0.07, 0.07, basic(acc), 0, 3.63, 0.2);
    const scan = boxAt(g, 2.6, 0.03, 0.03, basic(0xffffff), 0, 1, 0.22);
    scan.userData.tick = (t) => { scan.position.y = 0.2 + (Math.sin(t * 1.4) * 0.5 + 0.5) * 3.3; };
  } else if (kind === 'station') {
    for (const s of [-1, 1]) {
      boxAt(g, 0.18, 3.7, 0.2, new THREE.MeshStandardMaterial({ color: 0x14121c, metalness: 0.8, roughness: 0.3 }), s * 1.42, 1.85, 0.12);
      boxAt(g, 0.05, 3.5, 0.22, basic(acc), s * 1.42, 1.85, 0.13);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 48), basic(acc)); ring.position.set(0, 4.65, 0); ring.userData.spin = 1.2; g.add(ring);
    const core = glowSprite(acc, 1.4, 0.6); core.position.set(0, 4.65, 0.05); g.add(core);
  }
  return noRaycast(g);
}
