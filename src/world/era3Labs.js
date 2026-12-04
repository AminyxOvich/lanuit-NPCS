// OWNER: Person 2 (world).
// Showpieces for the era-3 wing (2026–2035): the holographic assistant, delivery drones, the
// quantum, compute, biotech and nano rooms, and wall panels. Everything is drawn in code.
// Wall panels state real, sourced facts; anything about the future is labelled SCENARIO or PLAN.
import * as THREE from 'three';
import { canvasTexture, glowSprite } from './fx.js';
import { basic, std, boxAt, cylAt, rnd, hash, multirotor, satellite, earthBall } from './era3Props.js';

const MINT = 0x4fe0a8;

// ---------- wall panels ----------
function wrap(c, text, x, y, maxW, lh) {
  let line = '';
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (c.measureText(t).width > maxW && line) { c.fillText(line, x, y); y += lh; line = w; } else line = t;
  }
  if (line) c.fillText(line, x, y);
  return y + lh;
}

/**
 * Info panel (w x h), faces +z. tag: e.g. '2024' or 'SCENARIO'. body: array of paragraphs.
 * source: short URL text shown at the bottom (real sources only).
 */
export function infoPanel(w, h, { tag = '', title, body = [], source = '', accent = '#4fe0a8', light = false } = {}) {
  const W = 768, H = Math.round(W * h / w);
  const tex = canvasTexture(W, H, (c) => {
    c.fillStyle = light ? '#eef3f1' : '#0b1416'; c.fillRect(0, 0, W, H);
    c.fillStyle = accent; c.fillRect(0, 0, 10, H);
    const ink = light ? '#13221f' : '#e6f1ee', sub = light ? '#3c5550' : '#9db3ad';
    let y = 64;
    if (tag) { c.fillStyle = accent; c.font = '700 30px system-ui, "Segoe UI", sans-serif'; c.fillText(tag, 44, y); y += 52; }
    c.fillStyle = ink; c.font = '700 44px system-ui, "Segoe UI", sans-serif'; y = wrap(c, title, 44, y, W - 88, 52) + 6;
    c.font = '400 27px system-ui, "Segoe UI", sans-serif'; c.fillStyle = sub;
    for (const p of body) y = wrap(c, p, 44, y, W - 88, 36) + 12;
    if (source) { c.fillStyle = light ? '#5a706b' : '#6f8781'; c.font = '400 20px ui-monospace, Consolas, monospace'; wrap(c, `Source: ${source}`, 44, H - 34, W - 88, 24); }
  });
  const g = new THREE.Group();
  boxAt(g, w + 0.06, h + 0.06, 0.04, std(0x1a2226, { metalness: 0.6, roughness: 0.35 }), 0, 0, -0.02);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xdddddd }));
  s.position.z = 0.002; g.add(s);
  return g;
}

/** Wide lettered sign with a soft glow, faces +z. */
export function glowTitle(text, w, h, color = '#bff7e2') {
  const tex = canvasTexture(1024, Math.round(1024 * h / w), (c, W, H) => {
    c.font = `600 ${Math.round(H * 0.62)}px system-ui, "Segoe UI", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = color; c.shadowBlur = 18; c.fillStyle = color; c.fillText(text, W / 2, H / 2 + 2, W - 40);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
}

// ---------- proximity (no new interfaces: rides on the door controller) ----------
/**
 * Returns { group, level() } where level() eases 0..1 as the player comes within `radius`.
 * It registers an invisible "door" whose opening amount is the proximity.
 */
export function proximity(doors, radius = 4.5) {
  const group = new THREE.Group(), pivot = new THREE.Object3D(); group.add(pivot);
  const door = { leaves: [{ pivot, side: 1, baseX: 0, slide: true, width: 0 }], angle: 0, target: 0, allow: true, hold: false, center: new THREE.Vector3(), radius };
  return { group, register() { doors.add(door, group, { allow: true }); }, level: () => door.angle };
}

// ---------- the assistant ----------
const CHAT = [
  ['YOU', 'Echo, what is this room?'],
  ['ECHO', 'The years when machines learned to talk, see and fold proteins.'],
  ['YOU', 'Are you an AGI?'],
  ['ECHO', 'No. I am a concept. General AI is still an open question.'],
  ['YOU', 'Show me the drones.'],
  ['ECHO', 'Look up. They carry parcels between the two pads.'],
];
function chatTexture() {
  const W = 512, H = 360, cvs = document.createElement('canvas'); cvs.width = W; cvs.height = H;
  const tex = new THREE.CanvasTexture(cvs); tex.colorSpace = THREE.SRGBColorSpace;
  let shown = -1;
  const draw = (n, chars) => {
    const c = cvs.getContext('2d');
    c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(10,40,36,0.55)'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#7ff5d0'; c.lineWidth = 3; c.strokeRect(4, 4, W - 8, H - 8);
    c.font = '700 20px ui-monospace, Consolas, monospace'; c.fillStyle = '#7ff5d0'; c.fillText('ECHO · concept assistant · SCENARIO', 18, 32);
    c.font = '400 22px system-ui, sans-serif';
    let y = 72;
    const start = Math.max(0, n - 3);
    for (let i = start; i <= n; i++) {
      const [who, txt] = CHAT[i % CHAT.length], part = i === n ? txt.slice(0, chars) : txt;
      c.fillStyle = who === 'YOU' ? '#ffd28a' : '#bff7e2'; c.fillText(who, 18, y);
      c.fillStyle = '#e8fff8'; y = wrap(c, part, 92, y, W - 110, 28) + 8;
    }
    tex.needsUpdate = true;
  };
  draw(0, 0);
  return { tex, tick(t, level) {
    if (level < 0.2) { if (shown !== -2) { draw(0, 0); shown = -2; } return; }
    const k = Math.floor(t / 3.2), n = k % CHAT.length, chars = Math.floor(((t % 3.2) / 2.2) * CHAT[n][1].length);
    const key = n * 1000 + Math.min(chars, 999);
    if (key !== shown) { shown = key; draw(n, chars); }
  } };
}

/** Holographic assistant on a dais. Panels open and the chat runs when `prox.level()` rises.
 *  With { guide: true } the head and chat are left to the roaming guide (era3Guide.js). */
export function holoAssistant(prox, { guide = false } = {}) {
  const g = new THREE.Group();
  const dais = cylAt(g, 1.9, 2.0, 0.22, std(0x121a1c, { metalness: 0.7, roughness: 0.3 }), 0, 0.11, 0, 48);
  void dais;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.03, 6, 96), basic(MINT)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.23; g.add(ring);
  const emitter = cylAt(g, 0.45, 0.6, 0.12, std(0x22302e, { metalness: 0.8, roughness: 0.25 }), 0, 0.28, 0, 32);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), basic(0x9ff8de)); lens.rotation.x = -Math.PI / 2; lens.position.y = 0.345; g.add(lens);
  void emitter;
  // light cone from the emitter
  const coneTex = canvasTexture(4, 128, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#000'); gr.addColorStop(1, '#fff'); c.fillStyle = gr; c.fillRect(0, 0, W, H); });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.4, 2.6, 32, 1, true), new THREE.MeshBasicMaterial({ color: MINT, map: coneTex, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  cone.position.y = 1.65; g.add(cone);
  // head made of points (a calm face-like shell)
  const head = new THREE.Group(); head.position.y = 2.35; g.add(head);
  const N = 1400, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = rnd() * Math.PI * 2, v = Math.acos(2 * rnd() - 1);
    let x = Math.sin(v) * Math.cos(u) * 0.42, y = Math.cos(v) * 0.55, z = Math.sin(v) * Math.sin(u) * 0.46;
    if (z > 0.2 && Math.abs(y + 0.05) < 0.08 && Math.abs(Math.abs(x) - 0.15) < 0.07) z += 0.03; // eyes
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
  }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = canvasTexture(32, 32, (c, W) => { const r = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, W, W); });
  const headPts = new THREE.Points(hg, new THREE.PointsMaterial({ color: 0x8ff7d8, size: 0.035, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  head.add(headPts);
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 2), basic(MINT, { wireframe: true, transparent: true, opacity: 0.12 })); head.add(shell);
  const orbitR = [0.8, 0.95].map((r, i) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 4, 96), basic(MINT, { transparent: true, opacity: 0.5 })); o.rotation.x = Math.PI / 2 + (i ? 0.4 : -0.3); head.add(o); return o; });
  head.add(glowSprite(MINT, 2.4, 0.25));
  // "voice" bars under the head
  const bars = [];
  for (let i = 0; i < 15; i++) { const b = boxAt(g, 0.04, 0.2, 0.01, basic(0xbff7e2, { transparent: true, opacity: 0.8 }), -0.42 + i * 0.06, 1.55, 0.3); bars.push(b); }
  // touch panels in an arc facing +z
  const panels = [];
  const kinds = [panelChart, panelProtein, panelMap, panelCode, panelQubits];
  const names = ['COMPUTE', 'PROTEIN FOLD', 'DRONE ROUTES', 'CODE', 'QUBITS'];
  const PW = 1.15, PH = 0.8;
  kinds.forEach((fn, i) => {
    const a = (i - 2) * 0.62;
    const pv = new THREE.Group(); pv.rotation.y = a; pv.position.y = 1.75; g.add(pv);
    const tex = canvasTexture(512, 360, (c) => { // drawn at 2x for sharp text, with a clear name bar
      c.fillStyle = 'rgba(6,24,22,0.55)'; c.fillRect(0, 0, 512, 360);
      c.save(); c.scale(2, 2); fn(c, 256, 150); c.restore();
      c.fillStyle = 'rgba(79,224,168,0.9)'; c.fillRect(0, 300, 512, 60);
      c.fillStyle = '#04140f'; c.font = '700 34px system-ui, "Segoe UI", sans-serif'; c.textAlign = 'center'; c.fillText(names[i], 256, 342);
      c.strokeStyle = '#bff7e2'; c.lineWidth = 6; c.strokeRect(3, 3, 506, 354);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    pv.add(m);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(PW, PH)), new THREE.LineBasicMaterial({ color: MINT, transparent: true, opacity: 0.8 })); pv.add(edge);
    panels.push({ pv, m, edge, a, i });
  });
  // the chat window, in front
  const chat = chatTexture();
  const chatMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.05), new THREE.MeshBasicMaterial({ map: chat.tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  chatMesh.position.set(0, 3.45, 0.35); chatMesh.rotation.x = 0.12; g.add(chatMesh);
  // a "finger" ring that taps the panels
  const tap = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.05, 24), basic(0xffffff, { transparent: true, side: THREE.DoubleSide, depthWrite: false })); g.add(tap);
  const cyan = new THREE.PointLight(0x6af2d0, 10, 7, 1.6); cyan.position.set(0, 2.4, 0.6); g.add(cyan);
  if (guide) { head.visible = false; for (const b of bars) b.visible = false; } // the roaming guide (era3Guide.js) is the head

  let lv = 0;
  g.userData.tick = (t, dt = 0.016) => {
    const target = prox.level();
    lv += (target - lv) * Math.min(1, dt * 2.5);
    head.rotation.y = Math.sin(t * 0.3) * 0.5 * (1 - lv); headPts.material.size = 0.03 + 0.012 * lv;
    head.position.y = 2.35 + Math.sin(t * 1.1) * 0.04;
    orbitR[0].rotation.z = t * 0.6; orbitR[1].rotation.z = -t * 0.45;
    cone.material.opacity = 0.08 + 0.1 * lv;
    for (const p of panels) {
      const r = 0.95 + lv * 0.95;
      p.pv.children[0].position.z = r; p.edge.position.z = r;
      p.pv.position.y = 1.75 + Math.sin(t * 0.8 + p.i) * 0.04 + lv * (p.i % 2 ? 0.25 : -0.05);
      p.pv.rotation.y = p.a * (0.6 + lv * 0.5) + Math.sin(t * 0.2) * 0.05 * (1 - lv);
      const active = lv > 0.5 && Math.floor(t / 1.6) % panels.length === p.i;
      p.m.material.opacity = 0.35 + 0.4 * lv + (active ? 0.1 : 0); // stays a little see-through
      p.m.scale.setScalar(0.7 + 0.3 * lv + (active ? 0.06 : 0));
    }
    chatMesh.material.opacity = lv; chatMesh.visible = !guide && lv > 0.03;
    if (!guide) chat.tick(t, lv);
    const talking = lv > 0.5 && ((t % 3.2) < 2.2) && Math.floor(t / 3.2) % 2 === 1;
    bars.forEach((b, i) => { b.scale.y = talking ? 0.3 + Math.abs(Math.sin(t * 14 + i * 1.7)) * 1.4 : 0.15 + 0.1 * Math.sin(t * 2 + i); });
    // tap ring: goes to the active panel and ripples
    const k = Math.floor(t / 1.6) % panels.length, ph = (t % 1.6) / 1.6, p = panels[k], r = 0.95 + lv * 0.95;
    tap.visible = lv > 0.5;
    tap.position.set(Math.sin(p.pv.rotation.y) * (r + 0.02), p.pv.position.y - 0.05, Math.cos(p.pv.rotation.y) * (r + 0.02));
    tap.rotation.y = p.pv.rotation.y; tap.scale.setScalar(1 + ph * 3); tap.material.opacity = 1 - ph;
    cyan.intensity = 6 + 8 * lv;
  };
  return g;
}
function panelChart(c, W, H) { c.fillStyle = 'rgba(20,80,70,0.5)'; c.fillRect(0, 0, W, H); c.strokeStyle = '#8ff7d8'; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= W; x += 8) c.lineTo(x, H * 0.75 - Math.pow(x / W, 2.2) * H * 0.55 - Math.sin(x * 0.1) * 6); c.stroke(); c.fillStyle = '#8ff7d8'; c.font = '600 16px sans-serif'; c.fillText('compute', 10, 20); }
function panelProtein(c, W, H) { c.fillStyle = 'rgba(20,60,90,0.5)'; c.fillRect(0, 0, W, H); const cols = ['#2a6aff', '#5ab0ff', '#ffd24a', '#ff8a3a']; c.lineWidth = 5; c.beginPath(); for (let i = 0; i < 60; i++) { const a = i * 0.45, r = 30 + Math.sin(i * 0.3) * 30; c.lineTo(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r * 0.6 + (i - 30)); if (i % 15 === 14) { c.strokeStyle = cols[(i / 15) | 0]; c.stroke(); c.beginPath(); } } c.fillStyle = '#bfe0ff'; c.font = '600 16px sans-serif'; c.fillText('protein fold', 10, 20); }
function panelMap(c, W, H) { c.fillStyle = 'rgba(20,70,60,0.5)'; c.fillRect(0, 0, W, H); c.fillStyle = '#8ff7d8'; for (let i = 0; i < 30; i++) { c.globalAlpha = 0.3 + Math.random() * 0.7; c.fillRect(20 + Math.random() * (W - 40), 30 + Math.random() * (H - 50), 4, 4); } c.globalAlpha = 1; c.strokeStyle = '#ffd28a'; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(30, H - 30); c.quadraticCurveTo(W / 2, 20, W - 30, H - 40); c.stroke(); c.setLineDash([]); c.fillStyle = '#8ff7d8'; c.font = '600 16px sans-serif'; c.fillText('drone routes', 10, 20); }
function panelCode(c, W, H) { c.fillStyle = 'rgba(20,50,50,0.5)'; c.fillRect(0, 0, W, H); c.font = '14px ui-monospace, monospace'; const l = ['def plan(task):', '  steps = think(task)', '  for s in steps:', '    check(s)', '  return answer']; l.forEach((t, i) => { c.fillStyle = i ? '#bff7e2' : '#ffd28a'; c.fillText(t, 14, 40 + i * 24); }); }
function panelQubits(c, W, H) { c.fillStyle = 'rgba(40,30,80,0.5)'; c.fillRect(0, 0, W, H); for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) { c.fillStyle = (x + y) % 2 ? '#b48cff' : '#8ff7d8'; c.beginPath(); c.arc(30 + x * 32, 40 + y * 28, 6, 0, 7); c.fill(); } c.fillStyle = '#d8c8ff'; c.font = '600 16px sans-serif'; c.fillText('qubits', 10, 20); }

// ---------- delivery drones ----------
/** A landing pad with a glowing ring and a stack of parcels, faces up. */
export function dronePad(parcels = 3) {
  const g = new THREE.Group();
  boxAt(g, 1.6, 0.05, 1.0, std(0xdfe6e3, { metalness: 0.3, roughness: 0.3 }), 0, 0, 0);
  boxAt(g, 1.62, 0.02, 0.02, basic(MINT), 0, -0.03, 0.5);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.38, 32), basic(MINT, { side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(-0.35, 0.045, 0); g.add(ring);
  const box = std(0xb08a5a, { roughness: 0.9 });
  for (let i = 0; i < parcels; i++) boxAt(g, 0.3, 0.22, 0.3, box, 0.45 + (i % 2) * 0.05, 0.15 + i * 0.22, (i % 2) * 0.04);
  return g;
}

/**
 * Drones on a loop between a pad at zA and a pad at zB (y height, lanes at x = ±lane).
 * Outbound on -x with a parcel, back on +x empty.
 */
export function droneFleet(n, { zA, zB, y, lane = 3 }) {
  const g = new THREE.Group();
  const pts = [V3(-lane, y, zA), V3(-lane, y + 0.4, (zA + zB) / 2), V3(-lane, y, zB), V3(0, y + 0.3, zB - 0.6 * Math.sign(zB - zA)), V3(lane, y, zB), V3(lane, y + 0.5, (zA + zB) / 2), V3(lane, y, zA), V3(0, y + 0.3, zA + 0.6 * Math.sign(zB - zA))];
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.3);
  const fleet = [];
  for (let i = 0; i < n; i++) {
    const d = multirotor(4, 0.75, { body: i % 2 ? 0xe8ece8 : 0x2a3438, accent: i % 2 ? 0xff8a3a : MINT });
    const parcel = boxAt(d, 0.34, 0.26, 0.34, std(0xb08a5a, { roughness: 0.9 }), 0, -0.42, 0);
    for (const [x, z] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) cylAt(parcel, 0.004, 0.004, 0.22, std(0x222222), x, 0.22, z, 4);
    const light = glowSprite(i % 2 ? 0xff8a3a : MINT, 0.35, 0.8); light.position.y = -0.08; d.add(light);
    g.add(d); fleet.push({ d, parcel, off: i / n });
  }
  const tmp = new THREE.Vector3(), ahead = new THREE.Vector3();
  g.userData.tick = (t) => {
    for (const f of fleet) {
      const u = (t * 0.018 + f.off) % 1;
      curve.getPointAt(u, tmp); curve.getPointAt((u + 0.01) % 1, ahead);
      f.d.position.copy(tmp); f.d.position.y += Math.sin(t * 2 + f.off * 9) * 0.05;
      f.d.rotation.y = Math.atan2(ahead.x - tmp.x, ahead.z - tmp.z);
      f.d.rotation.x = 0.12; // nose down, flying
      f.parcel.visible = u < 0.36 || u > 0.97; // carries the parcel on the outbound lane
      for (const r of f.d.userData.rotors) r.rotation.y += 0.9;
    }
  };
  return g;
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- quantum ----------
/** Dilution-refrigerator "chandelier": gold plates, coax lines, a chip at the bottom. Origin at the top. */
export function quantumChandelier() {
  const g = new THREE.Group();
  const gold = std(0xd4a646, { metalness: 1, roughness: 0.22 });
  const copper = std(0xc87a4a, { metalness: 1, roughness: 0.3 });
  const plates = [[0, 1.0], [-0.55, 0.85], [-1.15, 0.72], [-1.75, 0.6], [-2.3, 0.5], [-2.8, 0.42]];
  plates.forEach(([y, r]) => { cylAt(g, r, r, 0.06, gold, 0, y, 0, 48); const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.015, 6, 64), copper); rim.rotation.x = Math.PI / 2; rim.position.y = y; g.add(rim); });
  for (let k = 0; k < plates.length - 1; k++) {
    const [y0, r0] = plates[k], [y1, r1] = plates[k + 1];
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.3; const rod = cylAt(g, 0.025, 0.025, y0 - y1, gold, Math.cos(a) * r1 * 0.85, (y0 + y1) / 2, Math.sin(a) * r1 * 0.85, 8); void rod; }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, rr = r1 * 0.55;
      const pts = [V3(Math.cos(a) * r0 * 0.55, y0, Math.sin(a) * r0 * 0.55), V3(Math.cos(a + 0.3) * rr * 1.1, (y0 + y1) / 2, Math.sin(a + 0.3) * rr * 1.1), V3(Math.cos(a + 0.5) * rr, y1, Math.sin(a + 0.5) * rr)];
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.008, 4), i % 3 ? std(0xc0c4c8, { metalness: 0.9, roughness: 0.3 }) : std(0x3a6ab0, { metalness: 0.5 })));
    }
  }
  // the chip
  const chipTex = canvasTexture(256, 256, (c, W) => { c.fillStyle = '#1a1206'; c.fillRect(0, 0, W, W); c.strokeStyle = '#d4a646'; c.lineWidth = 2; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, 20 + i * 18); c.lineTo(W, 20 + i * 18); c.stroke(); } for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { c.fillStyle = '#8fe0ff'; c.fillRect(30 + x * 30, 30 + y * 30, 10, 10); } });
  const chip = boxAt(g, 0.36, 0.04, 0.36, std(0xffffff, { map: chipTex, emissive: 0x335577, emissiveMap: chipTex, emissiveIntensity: 1.2 }), 0, -3.05, 0);
  const glow = glowSprite(0x8fe0ff, 1.4, 0.5); glow.position.y = -3.1; g.add(glow);
  chip.userData.tick = (t) => { glow.scale.setScalar(1.1 + 0.3 * Math.sin(t * 2.3)); };
  g.add(glowSprite(0xffd27a, 3.5, 0.18));
  return g;
}

/** Bloch sphere: wire sphere, axes, a state arrow that precesses. Origin at the centre. */
export function blochSphere(r = 0.45, color = 0xb48cff) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), basic(color, { wireframe: true, transparent: true, opacity: 0.18 })));
  const eq = new THREE.Mesh(new THREE.TorusGeometry(r, 0.005, 4, 64), basic(color)); eq.rotation.x = Math.PI / 2; g.add(eq);
  for (const ax of ['x', 'y', 'z']) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, r * 2.3, 4), basic(0x9aa8b8)); if (ax === 'x') l.rotation.z = Math.PI / 2; if (ax === 'z') l.rotation.x = Math.PI / 2; g.add(l); }
  const arrow = new THREE.Group(); g.add(arrow);
  cylAt(arrow, 0.012, 0.012, r, basic(0xffd27a), 0, r / 2, 0, 6);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 10), basic(0xffd27a)); tip.position.y = r; arrow.add(tip);
  const dotG = glowSprite(0xffd27a, 0.3, 0.8); dotG.position.y = r; arrow.add(dotG);
  const sd = rnd() * 10;
  g.userData.tick = (t) => { arrow.rotation.set(0, 0, 0); arrow.rotation.y = t * 1.2 + sd; arrow.rotateZ(0.6 + 0.5 * Math.sin(t * 0.4 + sd)); };
  return g;
}

/** A d x d surface-code patch: data qubits, measure qubits, error flashes. Faces +z. */
export function surfaceCode(d, spacing = 0.18, color = MINT) {
  const g = new THREE.Group();
  const size = (d - 1) * spacing;
  const data = [];
  for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), basic(color)); m.position.set(x * spacing - size / 2, y * spacing - size / 2, 0.01); g.add(m); data.push(m);
    if (x < d - 1 && y < d - 1) { const s = new THREE.Mesh(new THREE.PlaneGeometry(spacing * 0.7, spacing * 0.7), basic((x + y) % 2 ? 0x5ab0ff : 0xb48cff, { transparent: true, opacity: 0.25 })); s.position.set((x + 0.5) * spacing - size / 2, (y + 0.5) * spacing - size / 2, 0.005); s.rotation.z = Math.PI / 4; g.add(s); }
  }
  const sd = d * 3.3;
  g.userData.tick = (t) => {
    const k = Math.floor(t * 2), bad = Math.floor(hash(k + sd) * data.length);
    data.forEach((m, i) => { m.material.color.setHex(i === bad && hash(k * 3 + sd) < 0.6 ? 0xff5a4a : color); });
  };
  return g;
}

// ---------- compute & energy ----------
/**
 * Shared front for busy server racks: two LED patterns swapped a few times a second, so a whole
 * aisle costs two meshes per rack. Returns { mat, tick }; put `tick` on one object in the scene.
 */
export function rackFaces(color = '#5ab0ff') {
  const face = () => canvasTexture(128, 384, (c, W, H) => {
    c.fillStyle = '#0d1114'; c.fillRect(0, 0, W, H);
    for (let r = 0; r < 24; r++) {
      const y = 8 + r * 15.5; c.fillStyle = '#1c2228'; c.fillRect(6, y, W - 12, 12);
      c.fillStyle = '#0a0d10'; for (let x = 10; x < 70; x += 5) c.fillRect(x, y + 3, 3, 6);
      for (let k = 0; k < 4; k++) if (Math.random() < 0.65) { c.fillStyle = k === 3 && Math.random() < 0.3 ? '#4fe0a8' : color; c.fillRect(80 + k * 10, y + 4, 6, 3); }
    }
  });
  const a = face(), b = face();
  const mat = new THREE.MeshBasicMaterial({ map: a, toneMapped: false });
  let last = 0;
  return { mat, tick: (t) => { if (t - last > 0.12) { last = t; mat.map = mat.map === a ? b : a; } } };
}

/** Server rack using a shared animated front (see rackFaces). Faces +z. */
export function liveRack(faces) {
  const g = new THREE.Group();
  boxAt(g, 0.7, 2.2, 0.9, std(0x14181c, { metalness: 0.7, roughness: 0.35 }), 0, 1.1, 0);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 2.1), faces.mat); f.position.set(0, 1.1, 0.452); g.add(f);
  return g;
}

/** Glowing neural network sculpture: layers of nodes, links, pulses running forward. Origin at its centre. */
export function neuralNet(widths = [5, 8, 8, 6, 3], span = 8, height = 1.6) {
  const g = new THREE.Group();
  const layers = widths.map((n, li) => Array.from({ length: n }, (_, i) => V3(-span / 2 + (li / (widths.length - 1)) * span, (n === 1 ? 0 : (i / (n - 1) - 0.5) * height), Math.sin(i * 1.7 + li) * 0.35)));
  const node = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 12, 8), basic(0xbff7e2), widths.reduce((a, b) => a + b, 0));
  const m = new THREE.Matrix4(); let k = 0;
  for (const L of layers) for (const p of L) { m.makeTranslation(p.x, p.y, p.z); node.setMatrixAt(k++, m); }
  g.add(node);
  const pts = [], links = [];
  for (let li = 0; li < layers.length - 1; li++) for (const a of layers[li]) for (const b of layers[li + 1]) { pts.push(a.x, a.y, a.z, b.x, b.y, b.z); links.push([a, b]); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: MINT, transparent: true, opacity: 0.18, depthWrite: false })));
  const P = 40, ppos = new Float32Array(P * 3), pick = Array.from({ length: P }, () => [Math.floor(rnd() * links.length), rnd()]);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  const dot = canvasTexture(32, 32, (c, W) => { const r = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, W, W); });
  g.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffe6a8, size: 0.16, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
  g.add(glowSprite(MINT, span * 0.8, 0.1));
  const tmp = new THREE.Vector3();
  g.userData.tick = (t, dt = 0.016) => {
    pick.forEach((p, i) => {
      p[1] += dt * 0.9; if (p[1] >= 1) { p[1] = 0; p[0] = Math.floor(rnd() * links.length); }
      const [a, b] = links[p[0]]; tmp.lerpVectors(a, b, p[1]); ppos[i * 3] = tmp.x; ppos[i * 3 + 1] = tmp.y; ppos[i * 3 + 2] = tmp.z;
    });
    pg.attributes.position.needsUpdate = true;
  };
  return g;
}

/** Rising smoke from a stack: soft sprites drifting up. Origin at the stack top. */
export function smoke(n = 18, color = 0x6a6a6a) {
  const g = new THREE.Group();
  const tex = canvasTexture(64, 64, (c, W) => { const r = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); r.addColorStop(0, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, W, W); });
  const puffs = [];
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false })); g.add(s); puffs.push([s, i / n]); }
  g.userData.tick = (t) => {
    for (const [s, o] of puffs) { const u = (t * 0.12 + o) % 1; s.position.set(Math.sin(u * 5 + o * 9) * 0.2 + u * 0.5, u * 2.6, 0); s.scale.setScalar(0.2 + u * 1.2); s.material.opacity = 0.5 * (1 - u); }
  };
  return g;
}

export function windTurbine(h = 1.2) {
  const g = new THREE.Group(), white = std(0xeef2f0, { roughness: 0.4 });
  cylAt(g, 0.02, 0.035, h, white, 0, h / 2, 0, 10);
  boxAt(g, 0.06, 0.06, 0.12, white, 0, h, 0.03);
  const rotor = new THREE.Group(); rotor.position.set(0, h, 0.1); g.add(rotor);
  for (let i = 0; i < 3; i++) { const b = boxAt(rotor, 0.03, h * 0.45, 0.01, white, 0, h * 0.225, 0); const p = new THREE.Group(); p.rotation.z = (i / 3) * Math.PI * 2; p.add(b); rotor.add(p); }
  rotor.userData.tick = (t) => { rotor.rotation.z = t * 2.2; };
  return g;
}

/** Earth with a pulsing orange haze shell (warming), r = radius. */
export function hazyEarth(r = 1.0) {
  const g = new THREE.Group();
  g.add(earthBall(r));
  const haze = new THREE.Mesh(new THREE.SphereGeometry(r * 1.08, 32, 20), new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  g.add(haze);
  haze.userData.tick = (t) => { haze.material.opacity = 0.08 + 0.06 * Math.sin(t * 0.8); haze.scale.setScalar(1 + 0.02 * Math.sin(t * 0.8)); };
  return g;
}

/** Bar chart panel: data centre electricity (IEA). Faces +z. */
export function energyChart(w, h) {
  const W = 1024, H = Math.round(W * h / w);
  const tex = canvasTexture(W, H, (c) => {
    c.fillStyle = '#0b1416'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffb35c'; c.fillRect(0, 0, 12, H);
    c.fillStyle = '#e6f1ee'; c.font = '700 46px system-ui, sans-serif'; c.fillText('Electricity used by data centres', 50, 74);
    c.fillStyle = '#9db3ad'; c.font = '400 28px system-ui, sans-serif'; c.fillText('Worldwide, terawatt-hours per year (IEA base case)', 50, 116);
    const base = H - 120, max = 1000, bh = (v) => (v / max) * (base - 170);
    const bars = [['2024', 415, '#5ab0ff', '415 TWh · about 1.5% of world electricity'], ['2030', 945, '#ffb35c', 'about 945 TWh · projection']];
    bars.forEach(([yr, v, col, lab], i) => {
      const x = 90 + i * 430, hh = bh(v);
      c.fillStyle = col; c.fillRect(x, base - hh, 220, hh);
      c.fillStyle = '#e6f1ee'; c.font = '700 40px system-ui, sans-serif'; c.fillText(yr, x, base + 50);
      c.font = '400 26px system-ui, sans-serif'; c.fillStyle = '#c8d8d4'; wrap(c, lab, x + 236, base - hh + 30, 170, 32);
    });
    c.fillStyle = '#6f8781'; c.font = '400 22px ui-monospace, monospace'; c.fillText('Source: IEA, Energy and AI (2025) · iea.org/reports/energy-and-ai', 50, H - 30);
  });
  const g = new THREE.Group();
  boxAt(g, w + 0.06, h + 0.06, 0.04, std(0x1a2226, { metalness: 0.6 }), 0, 0, -0.02);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xe0e0e0 })); s.position.z = 0.002; g.add(s);
  return g;
}

/** Shimmering hot-air sheet (hot aisle). */
export function heatShimmer(w, h) {
  const tex = canvasTexture(64, 256, (c, W, H) => { for (let y = 0; y < H; y++) { c.fillStyle = `rgba(255,${90 + (y % 16) * 6},40,${0.05 + 0.05 * Math.sin(y * 0.3)})`; c.fillRect(0, y, W, 1); } });
  tex.wrapT = THREE.RepeatWrapping;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
  m.userData.tick = (t) => { tex.offset.y = -t * 0.2; };
  return m;
}

// ---------- biotech ----------
/** Double helix, vertical, height h. A glowing "edit" window slides along it. */
export function dnaHelix(h = 4, r = 0.5, turns = 4) {
  const g = new THREE.Group();
  const strand = (ph, col) => {
    const pts = []; for (let i = 0; i <= 200; i++) { const u = i / 200, a = u * turns * Math.PI * 2 + ph; pts.push(V3(Math.cos(a) * r, u * h, Math.sin(a) * r)); }
    return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, 0.045, 8), std(col, { roughness: 0.3, metalness: 0.2, emissive: col, emissiveIntensity: 0.25 }));
  };
  g.add(strand(0, 0x5ab0ff), strand(Math.PI, 0xff7a9a));
  const cols = [0x4fe0a8, 0xffd24a, 0xb48cff, 0xff8a5c];
  const rungs = [];
  const steps = turns * 10;
  for (let i = 0; i < steps; i++) {
    const u = (i + 0.5) / steps, a = u * turns * Math.PI * 2;
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, r * 2, 6), std(cols[i % 4], { emissive: cols[i % 4], emissiveIntensity: 0.2 }));
    rung.position.y = u * h; rung.rotation.z = Math.PI / 2; rung.rotation.y = -a; g.add(rung); rungs.push(rung);
  }
  const edit = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.6, r * 1.6, 0.3, 32, 1, true), basic(MINT, { transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
  g.add(edit);
  const scissors = glowSprite(MINT, 1.2, 0.6); g.add(scissors);
  g.userData.spin = 0.25;
  edit.userData.tick = (t) => {
    const y = (0.5 + 0.4 * Math.sin(t * 0.35)) * h; edit.position.y = y; scissors.position.set(r * 1.6, y, 0);
    rungs.forEach((rg) => { const near = Math.abs(rg.position.y - y) < 0.15; rg.scale.y = near ? 0.6 + 0.4 * Math.abs(Math.sin(t * 6)) : 1; });
  };
  return g;
}

/** Protein ribbon coloured like a confidence map (blue = sure, orange = unsure). */
export function proteinRibbon(scale = 1) {
  const pts = [];
  for (let i = 0; i < 120; i++) {
    const u = i / 120;
    if (u < 0.3) { const a = u * 60; pts.push(V3(Math.cos(a) * 0.22, u * 2.2, Math.sin(a) * 0.22)); }
    else if (u < 0.55) { const k = (u - 0.3) / 0.25; pts.push(V3(-0.2 + Math.sin(k * 18) * 0.1 + k * 0.6, 0.66 - k * 0.4, 0.3 + k * 0.4)); }
    else { const a = (u - 0.55) * 50; pts.push(V3(0.5 + Math.cos(a) * 0.2, 0.3 + (u - 0.55) * 2.0, 0.6 + Math.sin(a) * 0.2)); }
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 400, 0.045, 6);
  const cols = [], c = new THREE.Color(), pal = [0x1a5aff, 0x5ac8ff, 0xffd24a, 0xff7a3a];
  const per = geo.attributes.position.count / 401;
  for (let i = 0; i < geo.attributes.position.count; i++) { const u = Math.floor(i / per) / 400, k = u < 0.3 ? 0 : u < 0.45 ? 2 : u < 0.55 ? 3 : u < 0.8 ? 1 : 0; c.setHex(pal[k]); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, emissive: 0x111a2a }));
  const g = new THREE.Group(); g.add(m); m.position.set(-0.25, 0, -0.3); g.scale.setScalar(scale); g.userData.spin = 0.3;
  return g;
}

/** Point-cloud body with a beating heart: a "digital twin" for precision health. Base at y=0. */
export function bodyTwin(h = 1.8) {
  const g = new THREE.Group();
  const shapes = [[0, 0.93, 0, 0.11, 0.13, 0.11], [0, 0.66, 0, 0.19, 0.17, 0.11], [0, 0.42, 0, 0.16, 0.12, 0.1], [-0.08, 0.18, 0, 0.06, 0.2, 0.06], [0.08, 0.18, 0, 0.06, 0.2, 0.06], [-0.25, 0.6, 0, 0.045, 0.17, 0.045], [0.25, 0.6, 0, 0.045, 0.17, 0.045]];
  const N = 1800, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const s = shapes[i % shapes.length], u = rnd() * Math.PI * 2, v = Math.acos(2 * rnd() - 1); pos[i * 3] = s[0] + Math.sin(v) * Math.cos(u) * s[3]; pos[i * 3 + 1] = s[1] + Math.cos(v) * s[4]; pos[i * 3 + 2] = s[2] + Math.sin(v) * Math.sin(u) * s[5]; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x8fd8ff, size: 0.012, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  g.add(pts);
  const heart = glowSprite(0xff5a6a, 0.18, 0.9); heart.position.set(0.03, 0.7, 0.04); g.add(heart);
  const scan = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.3, 48), basic(MINT, { transparent: true, opacity: 0.7, side: THREE.DoubleSide })); scan.rotation.x = -Math.PI / 2; g.add(scan);
  g.scale.setScalar(h);
  g.userData.tick = (t) => { const b = (t * 1.2) % 1; heart.scale.setScalar(0.12 + (b < 0.12 ? 0.08 : b < 0.24 ? 0.04 : 0)); scan.position.y = (Math.sin(t * 0.7) * 0.5 + 0.5) * 1.05; g.rotation.y = t * 0.25; };
  return g;
}

// ---------- nano ----------
/** A rack of glowing vials: smaller quantum dots glow blue, larger ones red. */
export function quantumDotRack(n = 8) {
  const g = new THREE.Group();
  boxAt(g, n * 0.14 + 0.1, 0.06, 0.2, std(0xdadfdc, { roughness: 0.4 }), 0, 0.03, 0);
  for (let i = 0; i < n; i++) {
    const hue = 240 - (i / (n - 1)) * 240, col = new THREE.Color(`hsl(${hue}, 95%, 55%)`).getHex();
    const x = -((n - 1) * 0.14) / 2 + i * 0.14;
    const glass = cylAt(g, 0.045, 0.045, 0.3, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.05 }), x, 0.21, 0, 16); void glass;
    cylAt(g, 0.04, 0.04, 0.2, basic(col), x, 0.17, 0, 16);
    cylAt(g, 0.048, 0.048, 0.05, std(0x222222), x, 0.38, 0, 16);
    const s = glowSprite(col, 0.45, 0.55); s.position.set(x, 0.18, 0.02); g.add(s);
  }
  return g;
}

/** Carbon nanotube made of a hexagonal bond network, along x. */
export function nanotube(len = 4, r = 0.5) {
  const n = 12, rows = Math.round(len / 0.25), pts = [];
  const P = (i, j) => { const a = ((i + (j % 2) * 0.5) / n) * Math.PI * 2; return [j * 0.25 - len / 2, Math.cos(a) * r, Math.sin(a) * r]; };
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const p = P(i, j), q = P(i + 1, j), s = P(i, j + 1);
    pts.push(...p, ...q); if (j < rows - 1) pts.push(...p, ...s);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const g = new THREE.Group();
  g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.75 })));
  const atoms = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), basic(0xcff4ff), rows * n);
  const m = new THREE.Matrix4(); let k = 0;
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const p = P(i, j); m.makeTranslation(p[0], p[1], p[2]); atoms.setMatrixAt(k++, m); }
  g.add(atoms);
  g.userData.tick = (t) => { g.rotation.x = t * 0.2; };
  return g;
}

/** Wavy graphene sheet (hexagonal grid lines), faces +z. */
export function grapheneSheet(w = 2.4, h = 1.6) {
  const tex = canvasTexture(512, 340, (c, W, H) => {
    c.clearRect(0, 0, W, H); c.strokeStyle = 'rgba(160,230,255,0.85)'; c.lineWidth = 2;
    const s = 16, hx = s * Math.sqrt(3);
    for (let y = -s; y < H + s; y += s * 1.5) for (let x = -hx; x < W + hx; x += hx) {
      const ox = x + ((Math.round(y / (s * 1.5)) % 2) ? hx / 2 : 0);
      c.beginPath(); for (let k = 0; k <= 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; c.lineTo(ox + Math.cos(a) * s, y + Math.sin(a) * s); } c.stroke();
    }
  });
  const geo = new THREE.PlaneGeometry(w, h, 30, 20), base = Float32Array.from(geo.attributes.position.array);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  m.userData.tick = (t) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.array[i * 3 + 2] = Math.sin(base[i * 3] * 2 + t) * 0.08 + Math.cos(base[i * 3 + 1] * 3 + t * 0.7) * 0.05; p.needsUpdate = true; };
  return m;
}

/** Molecular shuttle (rotaxane): a ring slides along an axle between two stoppers. */
export function rotaxane(len = 1.6) {
  const g = new THREE.Group();
  cylAt(g, 0.035, 0.035, len, std(0x9aa8b8, { metalness: 0.4 }), 0, 0, 0, 10).rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), std(s < 0 ? 0xff7a5c : 0x5ab0ff, { roughness: 0.3, emissive: s < 0 ? 0x401810 : 0x102040 })); st.position.x = s * len / 2; g.add(st); }
  for (const s of [-0.3, 0.3]) { const site = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 12), basic(0xffd24a)); site.rotation.z = Math.PI / 2; site.position.x = s * len; g.add(site); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 10, 32), std(MINT, { emissive: 0x1a5a40, roughness: 0.3 })); ring.rotation.y = Math.PI / 2; g.add(ring);
  ring.userData.tick = (t) => { const u = Math.sin(t * 0.9); ring.position.x = Math.sign(u) * Math.pow(Math.abs(u), 0.4) * 0.3 * len; ring.rotation.x = t; };
  return g;
}

/** Molecular motor: a rotor that keeps turning one way, on a stator. */
export function molecularMotor() {
  const g = new THREE.Group();
  const stator = std(0x5a6a7a, { roughness: 0.4 }), rotorM = std(0xffd24a, { roughness: 0.3, emissive: 0x403010 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), stator); s.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25); g.add(s); }
  cylAt(g, 0.03, 0.03, 0.3, stator, 0, 0.15, 0, 8);
  const rotor = new THREE.Group(); rotor.position.y = 0.32; g.add(rotor);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const s = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), rotorM); s.position.set(Math.cos(a) * 0.2, 0.04 * Math.sin(i * 2), Math.sin(a) * 0.2); rotor.add(s); }
  rotor.userData.spin = 1.4;
  return g;
}

/** Lipid nanoparticle cut open: a shell of lipids with an RNA strand inside. */
export function lipidNanoparticle(r = 0.6) {
  const g = new THREE.Group();
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), std(0xffb35c, { roughness: 0.4 }), 420);
  const m = new THREE.Matrix4(); let k = 0;
  for (let i = 0; i < 420; i++) {
    const u = rnd() * Math.PI * 2, v = Math.acos(2 * rnd() - 1), x = Math.sin(v) * Math.cos(u), y = Math.cos(v), z = Math.sin(v) * Math.sin(u);
    if (z > 0.35) continue; // cut open towards the viewer
    m.makeTranslation(x * r, y * r, z * r); head.setMatrixAt(k++, m);
  }
  head.count = k; g.add(head);
  const pts = []; for (let i = 0; i <= 80; i++) { const u = i / 80; pts.push(V3(Math.sin(u * 19) * r * 0.5, (u - 0.5) * r * 1.2, Math.cos(u * 13) * r * 0.4)); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.018, 6), basic(0x7ad8ff)));
  g.add(glowSprite(0x7ad8ff, r * 2.5, 0.2));
  g.userData.spin = 0.3;
  return g;
}

export { satellite };

// ---------- futuristic floor ----------
/**
 * Polished dark floor panels with lit seams and a faint hex micro-pattern.
 * Returns a material sized for a w x d floor (one panel ≈ 1.5 m).
 */
export function futureFloor(w, d, { tone = '#0b1215', seam = '#4fe0a8' } = {}) {
  const S = 512;
  const draw = (lit) => (c) => {
    c.fillStyle = lit ? '#000' : tone; c.fillRect(0, 0, S, S);
    if (!lit) { // panel shading + hex micro-pattern
      for (const [x, y] of [[0, 0], [S / 2, 0], [0, S / 2], [S / 2, S / 2]]) {
        const gr = c.createLinearGradient(x, y, x + S / 2, y + S / 2); gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0.12)');
        c.fillStyle = gr; c.fillRect(x, y, S / 2, S / 2);
      }
      c.strokeStyle = 'rgba(160,220,210,0.06)'; c.lineWidth = 1;
      const s = 9, hx = s * Math.sqrt(3);
      for (let y = 0; y < S + s; y += s * 1.5) for (let x = 0; x < S + hx; x += hx) {
        const ox = x + ((Math.round(y / (s * 1.5)) % 2) ? hx / 2 : 0);
        c.beginPath(); for (let k = 0; k <= 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; c.lineTo(ox + Math.cos(a) * s, y + Math.sin(a) * s); } c.stroke();
      }
      c.fillStyle = '#05080a';
      for (const v of [0, S / 2]) { c.fillRect(v - 3, 0, 6, S); c.fillRect(0, v - 3, S, 6); }
      c.fillRect(S - 3, 0, 3, S); c.fillRect(0, S - 3, S, 3);
    }
    c.fillStyle = lit ? seam : 'rgba(79,224,168,0.5)';
    for (const v of [0, S / 2]) { c.fillRect(v - 1, 0, 2, S); c.fillRect(0, v - 1, S, 2); }
    if (lit) for (const [x, y] of [[S / 4, S / 4], [3 * S / 4, 3 * S / 4]]) { c.fillRect(x - 10, y - 1, 20, 2); c.fillRect(x - 1, y - 10, 2, 20); }
  };
  const map = canvasTexture(S, S, draw(false)), glow = canvasTexture(S, S, draw(true));
  glow.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, glow]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 3, d / 3); t.anisotropy = 8; }
  return new THREE.MeshStandardMaterial({ map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.16, metalness: 0.55, envMapIntensity: 1.2 });
}

/** A floor line with light pulses running along it (towards +y of the plane). */
export function flowLine(len, width = 0.07, color = '#4fe0a8') {
  const tex = canvasTexture(16, 256, (c, W, H) => {
    c.fillStyle = 'rgba(79,224,168,0.35)'; c.fillRect(0, 0, W, H);
    const gr = c.createLinearGradient(0, 0, 0, H * 0.4); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, color);
    c.fillStyle = gr; c.fillRect(0, 0, W, H * 0.4); c.fillStyle = '#eafff8'; c.fillRect(0, H * 0.4, W, 6);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, len / 3);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, len), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  m.userData.tick = (t) => { tex.offset.y = -t * 0.45; };
  return m;
}

/**
 * Footstep rings: soft circles that spread on the floor where the player walks.
 * cam: { pos } (eye position, updated every frame). floorY(x, z) gives the floor height.
 */
export function footRipples(cam, floorY, inside) {
  const g = new THREE.Group(), rings = [];
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.33, 40), basic(MINT, { transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    r.rotation.x = -Math.PI / 2; r.visible = false; g.add(r); rings.push({ r, age: 9 });
  }
  const last = new THREE.Vector3(1e9, 0, 0); let next = 0;
  g.userData.tick = (t, dt = 0.016) => {
    const p = cam.pos;
    if (inside(p.x, p.z) && Math.hypot(p.x - last.x, p.z - last.z) > 0.9) {
      last.copy(p); const k = rings[next]; next = (next + 1) % rings.length;
      k.age = 0; k.r.position.set(p.x, floorY(p.x, p.z) + 0.012, p.z); k.r.visible = true;
    }
    for (const k of rings) {
      if (!k.r.visible) continue;
      k.age += dt; const a = k.age / 1.4;
      if (a >= 1) { k.r.visible = false; continue; }
      k.r.scale.setScalar(1 + a * 3.5); k.r.material.opacity = 0.55 * (1 - a);
    }
  };
  return g;
}
