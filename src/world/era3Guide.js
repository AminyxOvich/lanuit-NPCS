// OWNER: Person 2 (world).
// ECHO, the era-3 guide: a small holographic head that floats beside you through the wing and,
// when you reach something worth explaining, projects a screen and "tells" you about it (typed
// text, voice bars, projector beams). It docks on its dais in the middle of the hall when you
// stand next to it or leave the wing. ECHO is an original concept (SCENARIO), not a real product.
// Needs only the camera position/direction that museumScene already tracks; no new interfaces.
import * as THREE from 'three';
import { canvasTexture, glowSprite } from './fx.js';
import { basic, rnd } from './era3Props.js';

const MINT = 0x4fe0a8;
const PAGE = 7.5; // seconds per page of text

function screenCanvas() {
  const W = 640, H = 400, cvs = document.createElement('canvas'); cvs.width = W; cvs.height = H;
  const tex = new THREE.CanvasTexture(cvs); tex.colorSpace = THREE.SRGBColorSpace;
  const wrapLines = (c, text, maxW) => {
    const out = []; let line = '';
    for (const w of text.split(' ')) { const t = line ? `${line} ${w}` : w; if (c.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
    if (line) out.push(line); return out;
  };
  const draw = (spot, page, chars) => {
    const c = cvs.getContext('2d');
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(6,30,28,0.72)'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#7ff5d0'; c.lineWidth = 3; c.strokeRect(3, 3, W - 6, H - 6);
    for (const [x, y] of [[3, 3], [W - 3, 3], [3, H - 3], [W - 3, H - 3]]) { c.fillStyle = '#eafff8'; c.fillRect(x - 6, y - 6, 12, 12); }
    c.font = '700 20px ui-monospace, Consolas, monospace'; c.fillStyle = '#7ff5d0';
    c.fillText(`ECHO · ${spot.tag || 'GUIDE'}`, 22, 36);
    c.textAlign = 'right'; c.fillText(`${page + 1}/${spot.pages.length}`, W - 22, 36); c.textAlign = 'left';
    c.font = '700 36px system-ui, "Segoe UI", sans-serif'; c.fillStyle = '#f2fffb'; c.fillText(spot.title, 22, 86, W - 44);
    c.font = '400 27px system-ui, "Segoe UI", sans-serif'; c.fillStyle = '#cfeee6';
    const lines = wrapLines(c, spot.pages[page], W - 44);
    let left = chars, y = 134;
    for (const l of lines) { if (left <= 0) break; c.fillText(l.slice(0, left), 22, y); left -= l.length + 1; y += 36; }
    if (spot.source) { c.font = '400 17px ui-monospace, Consolas, monospace'; c.fillStyle = '#7aa69a'; c.fillText(`Source: ${spot.source}`, 22, H - 22, W - 44); }
    tex.needsUpdate = true;
  };
  return { tex, draw };
}

/**
 * opts: {
 *   cam: { pos: Vector3, dir: Vector3 } — live camera (eye) position and view direction,
 *   home: Vector3 — where the head docks (above the dais),
 *   dock: radius around the dais where ECHO docks and talks from there,
 *   inside(x, z) — is this point in the era-3 wing?,
 *   welcome: spot shown while docked, spots: [{ x, z, r, raised, tag, title, pages: [..], source }],
 * }
 */
export function echoGuide({ cam, home, dock = 4.6, inside, welcome, spots }) {
  const g = new THREE.Group();
  // the head: a shell of points with two eyes, a wire shell, two orbits and a glow
  const head = new THREE.Group(); g.add(head);
  const N = 900, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = rnd() * Math.PI * 2, v = Math.acos(2 * rnd() - 1);
    let x = Math.sin(v) * Math.cos(u) * 0.2, y = Math.cos(v) * 0.26, z = Math.sin(v) * Math.sin(u) * 0.22;
    if (z > 0.1 && Math.abs(y + 0.02) < 0.04 && Math.abs(Math.abs(x) - 0.07) < 0.035) z += 0.02;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
  }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = canvasTexture(32, 32, (c, W) => { const r = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, W, W); });
  const pm = new THREE.PointsMaterial({ color: 0x8ff7d8, size: 0.026, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  head.add(new THREE.Points(hg, pm));
  for (const [x] of [[-0.07], [0.07]]) { const e = new THREE.Mesh(new THREE.CircleGeometry(0.022, 16), basic(0xeafff8)); e.position.set(x, -0.02, 0.215); head.add(e); }
  head.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), basic(MINT, { wireframe: true, transparent: true, opacity: 0.14 })));
  const orbits = [0.38, 0.45].map((r, i) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.004, 4, 64), basic(MINT, { transparent: true, opacity: 0.5 })); o.rotation.x = Math.PI / 2 + (i ? 0.45 : -0.35); head.add(o); return o; });
  head.add(glowSprite(MINT, 1.1, 0.3));
  const bars = [];
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.08, 0.004), basic(0xbff7e2, { transparent: true, opacity: 0.85 })); b.position.set(-0.12 + i * 0.03, -0.36, 0.05); head.add(b); bars.push(b); }
  const light = new THREE.PointLight(0x6af2d0, 3, 4, 1.8); head.add(light);

  // the projected screen + four beams from the head to its corners
  const sc = screenCanvas();
  const SW = 1.0, SH = 0.625;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: sc.tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  screen.visible = false; g.add(screen);
  const beamPos = new Float32Array(8 * 3), beamGeo = new THREE.BufferGeometry(); beamGeo.setAttribute('position', new THREE.BufferAttribute(beamPos, 3));
  const beamMat = new THREE.LineBasicMaterial({ color: MINT, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const beams = new THREE.LineSegments(beamGeo, beamMat); beams.frustumCulled = false; g.add(beams);

  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), target = new THREE.Vector3(), sTarget = new THREE.Vector3(), corner = new THREE.Vector3();
  const prev = new THREE.Vector3(); let speed = 0, scale = 1.4, fade = 0;
  let spot = null, spotSince = 0, shownKey = '';
  head.position.copy(home); screen.position.copy(home);

  const pick = (p) => {
    let best = null, bd = 1e9;
    const raised = p.y > 2.3;
    for (const s of spots) {
      if (!!s.raised !== raised) continue;
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < s.r && d < bd) { bd = d; best = s; }
    }
    return best;
  };

  g.userData.tick = (t, dt = 0.016) => {
    const p = cam.pos;
    speed += ((dt > 0 ? prev.distanceTo(p) / dt : 0) - speed) * Math.min(1, dt * 4); prev.copy(p);
    const inWing = inside(p.x, p.z);
    const docked = !inWing || (p.y < 2.3 && Math.hypot(p.x - home.x, p.z - home.z) < dock);
    fwd.set(cam.dir.x, 0, cam.dir.z); if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1); fwd.normalize();
    right.set(-fwd.z, 0, fwd.x);

    let want = null;
    if (docked) {
      target.copy(home);
      sTarget.copy(home); sTarget.y += 1.05;
      want = inWing ? welcome : null;
    } else {
      target.copy(p).addScaledVector(fwd, 2.0).addScaledVector(right, 0.95); target.y = p.y - 0.2 + Math.sin(t * 1.3) * 0.03;
      want = pick(p);
      sTarget.copy(target).addScaledVector(right, -0.45); sTarget.y = target.y + 0.62;
    }
    const k = Math.min(1, dt * (docked ? 1.6 : 3.2));
    head.position.lerp(target, k);
    scale += ((docked ? 1.9 : 0.62) - scale) * k; head.scale.setScalar(scale);
    head.lookAt(p);
    orbits[0].rotation.z = t * 0.9; orbits[1].rotation.z = -t * 0.7;

    if (want !== spot) { spot = want; spotSince = t; }
    // the screen reads out each page once, then fades so it never sits over the room's own panels
    const showScreen = !!spot && speed < 3.2 && t - spotSince < spot.pages.length * PAGE;
    fade += ((showScreen ? 1 : 0) - fade) * Math.min(1, dt * 4);
    screen.visible = fade > 0.02;
    if (screen.visible) {
      screen.position.lerp(sTarget, Math.min(1, dt * 5));
      screen.scale.setScalar(docked ? 1.5 : 1);
      screen.lookAt(p);
      screen.material.opacity = fade;
    }
    let typing = false;
    if (spot) {
      const el = t - spotSince, page = Math.floor(el / PAGE) % spot.pages.length, pt = el % PAGE;
      const text = spot.pages[page], chars = Math.min(text.length, Math.floor(pt * 34));
      typing = chars < text.length && fade > 0.5;
      const key = `${spot.title}|${page}|${chars}`;
      if (key !== shownKey && screen.visible) { shownKey = key; sc.draw(spot, page, chars); }
    }
    bars.forEach((b, i) => { b.scale.y = typing ? 0.5 + Math.abs(Math.sin(t * 15 + i * 1.9)) * 2.2 : 0.3 + 0.15 * Math.sin(t * 2 + i); });
    pm.size = 0.026 + (typing ? 0.006 : 0);

    // beams from the head to the four screen corners
    beamMat.opacity = 0.35 * fade;
    beams.visible = screen.visible;
    if (beams.visible) {
      screen.updateMatrixWorld();
      [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([sx, sy], i) => {
        corner.set(sx * SW / 2, sy * SH / 2, 0); screen.localToWorld(corner);
        beamPos.set([head.position.x, head.position.y, head.position.z, corner.x, corner.y, corner.z], i * 6);
      });
      beamGeo.attributes.position.needsUpdate = true;
    }
  };
  return g;
}
