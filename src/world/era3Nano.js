// OWNER: Person 2 (world).
// Animated explainers for the era-3 nanotech room. Everything is drawn in code.
//   nanoAssembly()  — one cloud of 1,200 "atoms" morphs through five stages, bottom-up:
//                     carbon atoms → graphene → nanotube → fibre → a product (a bike frame),
//                     with a caption screen that names each stage, its scale and the real technique.
//   mrnaDelivery()  — a lipid nanoparticle reaches a cell, fuses, releases mRNA, and the cell
//                     builds the protein (spikes appear on its surface).
// Captions state real facts; the "rolled-up sheet" is the standard teaching model and says so.
import * as THREE from 'three';
import { canvasTexture, glowSprite } from './fx.js';
import { basic, std, cylAt } from './era3Props.js';

const COLS = 60, ROWS = 20, N = COLS * ROWS, A = 0.05; // honeycomb: 60 x 20 atoms, bond length A (scene units)
const DX = A * Math.sqrt(3) / 2, DY = A * 1.5;

const STAGES = [
  { tag: '1 · ATOMS', title: 'Carbon atoms', body: 'Everything starts with atoms. In graphene, two bonded carbon atoms sit just 0.14 nanometres apart.', scale: '≈ 0.1 nanometre', color: 0xffb070, bonds: 0 },
  { tag: '2 · GRAPHENE', title: 'A honeycomb one atom thick', body: 'Carbon bonds into a flat hexagon sheet. It was first peeled off with sticky tape in 2004 (Nobel Prize in Physics 2010).', scale: '≈ 5 nanometres shown', color: 0x7ff5d0, bonds: 1 },
  { tag: '3 · NANOTUBE', title: 'Roll it up: a nanotube', body: 'Picture the sheet rolled into a tube about a nanometre wide. Real nanotubes are grown from carbon gas on tiny metal catalysts.', scale: '≈ 1 nanometre wide', color: 0x8fe6ff, bonds: 1 },
  { tag: '4 · FIBRE', title: 'Millions of tubes, spun', body: 'Aligned and twisted together, nanotubes become yarn and fibre that are strong, light and conduct electricity.', scale: '≈ 10 micrometres thick', color: 0x6ab4ff, bonds: 0.45 },
  { tag: '5 · PRODUCT', title: 'Inside things you can buy', body: 'Nanotubes are mixed into carbon-fibre composites, like some bike frames, and into lithium-ion battery electrodes to carry current.', scale: '≈ 1 metre', color: 0xffd28a, bonds: 0 },
];
const HOLD = 4.6, MORPH = 2.0, CYCLE = HOLD + MORPH; // seconds per stage

// ---- target shapes (all centred, roughly 2.6 x 1.6 units) ----
function honeycomb() { // flat sheet in the xy plane
  const p = new Float32Array(N * 3);
  for (let r = 0; r < ROWS; r++) for (let j = 0; j < COLS; j++) {
    const k = r * COLS + j;
    p[k * 3] = (j - (COLS - 1) / 2) * DX;
    p[k * 3 + 1] = (r - (ROWS - 1) / 2) * DY + ((j + r) % 2 ? A / 2 : 0) - A / 4;
    p[k * 3 + 2] = 0;
  }
  return p;
}
function cloud() {
  const p = new Float32Array(N * 3);
  for (let k = 0; k < N; k++) {
    const h = Math.sin(k * 12.9898) * 43758.5453, u = h - Math.floor(h);
    const h2 = Math.sin(k * 78.233) * 12543.123, v = h2 - Math.floor(h2);
    const h3 = Math.sin(k * 39.425) * 24634.634, w = h3 - Math.floor(h3);
    const th = u * Math.PI * 2, ph = Math.acos(2 * v - 1), rr = 1.15 * Math.cbrt(w);
    p[k * 3] = Math.sin(ph) * Math.cos(th) * rr * 1.3; p[k * 3 + 1] = Math.cos(ph) * rr; p[k * 3 + 2] = Math.sin(ph) * Math.sin(th) * rr;
  }
  return p;
}
function tube(sheet) { // wrap the columns around a vertical axis; rows run along the tube
  const p = new Float32Array(N * 3), R = (COLS * DX) / (Math.PI * 2), stretch = 1.35;
  for (let k = 0; k < N; k++) {
    const j = k % COLS, a = (j / COLS) * Math.PI * 2;
    p[k * 3] = Math.cos(a) * R; p[k * 3 + 2] = Math.sin(a) * R; p[k * 3 + 1] = sheet[k * 3 + 1] * stretch;
  }
  return p;
}
function yarn(sheet) { // six thin tubes twisted around a core
  const p = new Float32Array(N * 3), per = COLS / 6, r = (per * DX) / (Math.PI * 2) * 0.9;
  for (let k = 0; k < N; k++) {
    const j = k % COLS, t = Math.floor(j / per), a = ((j % per) / per) * Math.PI * 2;
    const y = sheet[k * 3 + 1] * 1.7, twist = y * 2.2 + (t / 6) * Math.PI * 2;
    const cx = Math.cos(twist) * 0.17, cz = Math.sin(twist) * 0.17;
    p[k * 3] = cx + Math.cos(a) * r; p[k * 3 + 1] = y; p[k * 3 + 2] = cz + Math.sin(a) * r;
  }
  return p;
}
function bike() { // points spread along a bicycle outline (wheels + diamond frame), side view in xy
  const segs = [], circle = (cx, cy, r) => { for (let i = 0; i < 24; i++) { const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2; segs.push([cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r]); } };
  const rear = [-0.62, -0.38], front = [0.62, -0.38], bb = [-0.08, -0.36], seat = [-0.24, 0.3], head = [0.44, 0.26];
  circle(...rear, 0.36); circle(...front, 0.36); circle(...rear, 0.05); circle(...front, 0.05);
  const L = (a, b) => segs.push([a[0], a[1], b[0], b[1]]);
  L(bb, seat); L(seat, head); L(bb, head); L(bb, rear); L(seat, rear); L(head, front); // frame + fork
  L(seat, [-0.28, 0.42]); L([-0.4, 0.42], [-0.16, 0.42]); L(head, [0.42, 0.38]); L([0.34, 0.4], [0.54, 0.36]); // saddle, stem, bars
  circle(bb[0], bb[1], 0.09);
  const len = segs.map(([a, b, c, d]) => Math.hypot(c - a, d - b)), total = len.reduce((s, v) => s + v, 0);
  const p = new Float32Array(N * 3); let k = 0;
  for (let i = 0; i < segs.length && k < N; i++) {
    const n = i === segs.length - 1 ? N - k : Math.round((len[i] / total) * N);
    for (let m = 0; m < n && k < N; m++, k++) {
      const u = (m + 0.5) / n, [a, b, c, d] = segs[i];
      p[k * 3] = (a + (c - a) * u) * 1.55; p[k * 3 + 1] = (b + (d - b) * u) * 1.55 + 0.05; p[k * 3 + 2] = ((k * 7) % 5 - 2) * 0.008;
    }
  }
  return p;
}
function bondIndex() { // chain bonds along each row + one vertical bond from every "high" atom
  const idx = [];
  for (let r = 0; r < ROWS; r++) for (let j = 0; j < COLS; j++) {
    const k = r * COLS + j;
    if (j < COLS - 1) idx.push(k, k + 1);
    if (r < ROWS - 1 && (j + r) % 2) idx.push(k, k + COLS);
  }
  return idx;
}

function captionScreen() {
  const W = 1024, H = 420, cvs = document.createElement('canvas'); cvs.width = W; cvs.height = H;
  const tex = new THREE.CanvasTexture(cvs); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (i) => {
    const s = STAGES[i], c = cvs.getContext('2d');
    c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(8,22,30,0.78)'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#9fe8ff'; c.lineWidth = 3; c.strokeRect(4, 4, W - 8, H - 8);
    c.font = '700 30px ui-monospace, Consolas, monospace'; c.fillStyle = '#9fe8ff'; c.fillText(`BUILT ATOM BY ATOM · ${s.tag}`, 34, 52);
    c.font = '700 54px system-ui, "Segoe UI", sans-serif'; c.fillStyle = '#f2fbff'; c.fillText(s.title, 34, 124);
    c.font = '400 32px system-ui, "Segoe UI", sans-serif'; c.fillStyle = '#c4dbe2';
    let line = '', y = 182;
    for (const w of s.body.split(' ')) { const t = line ? `${line} ${w}` : w; if (c.measureText(t).width > W - 70 && line) { c.fillText(line, 34, y); y += 42; line = w; } else line = t; }
    c.fillText(line, 34, y);
    // progress dots + scale
    for (let k = 0; k < STAGES.length; k++) { c.fillStyle = k === i ? '#ffd28a' : k < i ? '#9fe8ff' : 'rgba(159,232,255,0.25)'; c.beginPath(); c.arc(46 + k * 40, H - 40, 11, 0, 7); c.fill(); }
    c.font = '600 28px ui-monospace, Consolas, monospace'; c.fillStyle = '#ffd28a'; c.textAlign = 'right'; c.fillText(`scale: ${s.scale}`, W - 34, H - 30); c.textAlign = 'left';
    tex.needsUpdate = true;
  };
  draw(0);
  return { tex, draw };
}

/**
 * The assembly theatre: a lit disc on the floor, a morphing cloud above it and a caption screen.
 * Faces +z (caption on the -z side, facing +z). Footprint radius ≈ 1.4.
 */
export function nanoAssembly() {
  const g = new THREE.Group();
  const disc = cylAt(g, 1.35, 1.45, 0.16, std(0x10161c, { metalness: 0.7, roughness: 0.25 }), 0, 0.08, 0, 48); void disc;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.025, 6, 96), basic(0x9fe8ff)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.17; g.add(ring);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(1.1, 48), basic(0x9fe8ff, { transparent: true, opacity: 0.15, depthWrite: false })); lens.rotation.x = -Math.PI / 2; lens.position.y = 0.171; g.add(lens);

  const sheet = honeycomb(), shapes = [cloud(), sheet, tube(sheet), yarn(sheet), bike()];
  const pos = new Float32Array(shapes[0]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  const dot = canvasTexture(32, 32, (c, W) => { const r = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); r.addColorStop(0, '#fff'); r.addColorStop(0.4, 'rgba(255,255,255,0.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, W, W); });
  const ptsMat = new THREE.PointsMaterial({ color: STAGES[0].color, size: 0.05, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const atoms = new THREE.Points(geo, ptsMat);
  const bgeo = new THREE.BufferGeometry(); bgeo.setAttribute('position', geo.attributes.position); bgeo.setIndex(bondIndex());
  bgeo.boundingSphere = geo.boundingSphere;
  const bondMat = new THREE.LineBasicMaterial({ color: STAGES[1].color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const bonds = new THREE.LineSegments(bgeo, bondMat); bonds.visible = false;
  const stage = new THREE.Group(); stage.position.y = 1.55; stage.add(atoms, bonds); g.add(stage);
  const halo = glowSprite(0x9fe8ff, 3.2, 0.12); halo.position.y = 1.55; g.add(halo);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.1, 2.6, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  beam.position.y = 1.47; g.add(beam);

  const cap = captionScreen();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.94), new THREE.MeshBasicMaterial({ map: cap.tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  screen.position.set(0, 3.05, -0.3); screen.rotation.x = 0.1; g.add(screen);

  const colA = new THREE.Color(), colB = new THREE.Color();
  let shown = -1;
  const ease = (x) => x * x * (3 - 2 * x);
  g.userData.tick = (t) => {
    const total = t % (CYCLE * STAGES.length), i = Math.floor(total / CYCLE), local = total - i * CYCLE;
    const next = (i + 1) % STAGES.length;
    const m = local < HOLD ? 0 : ease((local - HOLD) / MORPH); // 0 = holding stage i, 1 = arrived at next
    const a = shapes[i], b = shapes[next];
    const wob = local < HOLD && i === 0 ? 1 : 1 - m;
    for (let k = 0; k < N * 3; k++) pos[k] = a[k] + (b[k] - a[k]) * m;
    if (i === 0) for (let k = 0; k < N; k++) { pos[k * 3] += Math.sin(t * 1.3 + k) * 0.03 * wob; pos[k * 3 + 1] += Math.cos(t * 1.1 + k * 1.7) * 0.03 * wob; }
    geo.attributes.position.needsUpdate = true;
    colA.setHex(STAGES[i].color); colB.setHex(STAGES[next].color); ptsMat.color.copy(colA).lerp(colB, m); bondMat.color.copy(ptsMat.color);
    bondMat.opacity = 0.55 * (STAGES[i].bonds + (STAGES[next].bonds - STAGES[i].bonds) * m); bonds.visible = bondMat.opacity > 0.01;
    ptsMat.size = (i === 0 && m < 0.5) || (i === 4 && m > 0.5) ? 0.032 : 0.045;
    stage.rotation.y = Math.sin(t * 0.25) * 1.1; // sway, so flat stages never go edge-on for long
    const showing = m > 0.5 ? next : i;
    if (showing !== shown) { shown = showing; cap.draw(showing); }
  };
  return g;
}

// ---------------- mRNA delivery ----------------
const LNP_STEPS = [
  ['1', 'A lipid nanoparticle carries mRNA', 'about 100 nanometres wide'],
  ['2', 'It fuses with the cell and lets the mRNA out', 'inside the cell'],
  ['3', 'The cell reads the mRNA and builds a protein', 'which trains the immune system'],
];
/** LNP → cell → protein loop, with a small caption. Faces +z. */
export function mrnaDelivery() {
  const g = new THREE.Group();
  const cell = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 20), new THREE.MeshStandardMaterial({ color: 0x7ad8ff, transparent: true, opacity: 0.28, roughness: 0.2, depthWrite: false, emissive: 0x0a3040 }));
  cell.position.set(0.25, 0, 0); g.add(cell);
  const nucleus = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), std(0x3a6aff, { emissive: 0x10204a, roughness: 0.4 })); nucleus.position.set(0.3, 0.02, -0.05); g.add(nucleus);
  const lnp = new THREE.Group(); g.add(lnp);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), std(0xffb35c, { roughness: 0.5, emissive: 0x402008 })); lnp.add(shell);
  const strands = [];
  for (let i = 0; i < 3; i++) {
    const pts = []; for (let k = 0; k <= 20; k++) { const u = k / 20; pts.push(new THREE.Vector3(u * 0.22 - 0.11, Math.sin(u * 9 + i) * 0.03, Math.cos(u * 7 + i * 2) * 0.03)); }
    const s = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.008, 5), basic(0x9ff8de, { transparent: true }));
    g.add(s); strands.push(s);
  }
  const spikeMat = std(0xff6a8a, { emissive: 0x401020, roughness: 0.4 });
  const spikes = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, b = (i % 2 ? 0.5 : -0.3), dir = new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 6), spikeMat);
    sp.position.copy(dir.clone().multiplyScalar(0.44)).add(cell.position); sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); g.add(sp); spikes.push(sp);
  }
  const W = 512, H = 150, cvs = document.createElement('canvas'); cvs.width = W; cvs.height = H;
  const tex = new THREE.CanvasTexture(cvs); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (i) => {
    const c = cvs.getContext('2d'), [n, t1, t2] = LNP_STEPS[i];
    c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(8,22,30,0.8)'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffb35c'; c.font = '700 22px ui-monospace, Consolas, monospace'; c.fillText(`mRNA DELIVERY · ${n}/3`, 18, 32);
    c.fillStyle = '#f2fbff'; c.font = '600 26px system-ui, sans-serif'; c.fillText(t1, 18, 76, W - 36);
    c.fillStyle = '#9fc6d0'; c.font = '400 22px system-ui, sans-serif'; c.fillText(t2, 18, 114, W - 36);
    tex.needsUpdate = true;
  };
  draw(0);
  const cap = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.29), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  cap.position.set(0, 0.72, 0); g.add(cap);
  let shown = -1;
  const L = 9;
  g.userData.tick = (t) => {
    const u = (t % L) / L; // 0..1
    const step = u < 0.38 ? 0 : u < 0.62 ? 1 : 2;
    if (step !== shown) { shown = step; draw(step); }
    // 0 → 0.38: the particle drifts in from the left; 0.38 → 0.62: fuses, strands drift to the middle
    const arrive = Math.min(1, u / 0.38), fuse = Math.min(1, Math.max(0, (u - 0.38) / 0.24)), make = Math.max(0, (u - 0.62) / 0.3);
    lnp.position.set(-0.75 + arrive * (0.75 - 0.2), Math.sin(t * 2) * 0.03 * (1 - arrive), 0.1);
    lnp.visible = fuse < 1; shell.scale.setScalar(1 - fuse * 0.9);
    strands.forEach((s, i) => {
      s.visible = u > 0.3 && u < 0.97;
      const p = Math.min(1, fuse * 1.2);
      s.position.set(lnp.position.x + p * (0.3 + i * 0.04 - lnp.position.x), (i - 1) * 0.06 * (0.3 + p) - 0.12 * p, 0.1 - p * 0.05);
      s.rotation.z = t * 0.6 + i; s.material.opacity = u > 0.9 ? Math.max(0, (0.97 - u) / 0.07) : 1;
    });
    spikes.forEach((sp, i) => { const k = Math.min(1, Math.max(0, make * 14 - i)); sp.scale.setScalar(k); sp.visible = k > 0.01 && u < 0.98; });
    cell.material.opacity = 0.24 + 0.08 * fuse * (1 - make);
  };
  return g;
}
