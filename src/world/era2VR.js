// OWNER: Person 2 (world).
// Era 2's VR headset: it rests on the first reading table on the right of the hall. Aim at it and
// press E to put it on. Through the visor IRIS, an original VR assistant (a concept, not a real
// product), locks onto whatever you look at, shows what it is and reads it aloud (Web Speech API,
// when the browser has it). Press V to take the headset off. VR headsets fit the era: consumer
// headsets shipped in 2016.
//   vrHeadset()                     -> the prop (a Group)
//   createVR({ cam, prop, spots })  -> Object3D whose tick drives the visor; cam = { pos, dir, camera }
// spots: [{ x, y, z, r, room, name, kind, text, source }] — room is 'hall' | 'right' | 'left1' | 'left2'.
import * as THREE from 'three';
import { noRaycast } from './fx.js';

const AMBER = '#ffc860', CYAN = '#7fe6ff';
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });

/** A plain VR headset (no brand): visor, face cushion, strap, a little status light. Faces +z. */
export function vrHeadset() {
  const g = new THREE.Group();
  const shell = std(0x16181d, { roughness: 0.35, metalness: 0.2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.1, 2, 2, 2), shell);
  const p = body.geometry.attributes.position; // round the box a little
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) * (1 - 0.25 * (x * x) / 0.01)); p.setY(i, y * (1 - 0.15 * (x * x) / 0.01)); }
  body.geometry.computeVertexNormals(); body.position.y = 0.06; g.add(body);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.095, 0.01), std(0x05070a, { roughness: 0.1, metalness: 0.6 })); visor.position.set(0, 0.06, 0.051); g.add(visor);
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.03), std(0x2a2d33, { roughness: 0.95 })); cushion.position.set(0, 0.06, -0.064); g.add(cushion);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 32, Math.PI * 1.25), std(0x222428, { roughness: 0.9 }));
  strap.rotation.x = Math.PI / 2; strap.rotation.z = -Math.PI * 0.125 + Math.PI; strap.scale.set(1.05, 1.25, 1); strap.position.set(0, 0.06, -0.16); g.add(strap);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), new THREE.MeshBasicMaterial({ color: 0x7fe6ff, toneMapped: false })); led.position.set(0.07, 0.085, 0.057); g.add(led);
  for (const s of [-1, 1]) { // two hand controllers beside it
    const c = new THREE.Group();
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.11, 10), shell); grip.rotation.x = 1.2; c.add(grip);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 20), shell); ring.position.set(0, 0.04, 0.03); ring.rotation.x = 0.3; c.add(ring);
    c.position.set(s * 0.2, 0.02, 0.05); c.rotation.y = s * 0.5; g.add(c);
  }
  led.userData.tick = (t) => { led.visible = Math.floor(t * 1.5) % 2 === 0; };
  return g;
}

// ---- the visor overlay: one canvas over the whole view ----
function visorCanvas() {
  const cvs = document.createElement('canvas');
  const tex = new THREE.CanvasTexture(cvs); tex.colorSpace = THREE.SRGBColorSpace;
  const wrap = (c, text, x, y, maxW, lh, maxChars = Infinity) => {
    let line = '', left = maxChars;
    for (const w of text.split(' ')) {
      const t = line ? `${line} ${w}` : w;
      if (c.measureText(t).width > maxW && line) { c.fillText(line.slice(0, Math.max(0, left)), x, y); left -= line.length + 1; y += lh; line = w; } else line = t;
    }
    if (line && left > 0) c.fillText(line.slice(0, left), x, y);
    return y + lh;
  };
  const draw = (aspect, st) => {
    const H = 640, W = Math.round(H * aspect);
    if (cvs.width !== W || cvs.height !== H) { cvs.width = W; cvs.height = H; }
    const c = cvs.getContext('2d');
    c.clearRect(0, 0, W, H);
    // goggles: dark edges, two soft lens openings
    c.fillStyle = `rgba(0,0,0,${0.86 * st.fade})`; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'destination-out';
    for (const s of [-1, 1]) {
      const g = c.createRadialGradient(W / 2 + s * W * 0.2, H / 2, H * 0.1, W / 2 + s * W * 0.2, H / 2, H * 0.62);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.78, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(W / 2 + s * W * 0.2, H / 2, W * 0.32, H * 0.6, 0, 0, Math.PI * 2); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = `rgba(60,40,0,${0.08 * st.fade})`; c.fillRect(0, 0, W, H); // warm tint
    for (let y = 0; y < H; y += 4) { c.fillStyle = 'rgba(255,200,96,0.025)'; c.fillRect(0, y, W, 1); } // scanlines
    if (st.flash > 0) { c.fillStyle = `rgba(0,0,0,${st.flash})`; c.fillRect(0, 0, W, H); }
    // status bar
    c.font = '700 20px ui-monospace, Consolas, monospace'; c.fillStyle = AMBER;
    c.fillText('IRIS · VR ASSISTANT · CONCEPT', W * 0.14, 118);
    const dots = '•'.repeat(1 + (Math.floor(st.t * 3) % 3));
    c.font = '400 18px ui-monospace, Consolas, monospace'; c.fillStyle = 'rgba(127,230,255,0.85)';
    c.fillText(st.target ? `LOCKED · ${st.target.kind.toUpperCase()}` : `SCANNING ${dots}`, W * 0.14, 144);
    // reticle
    c.strokeStyle = st.target ? AMBER : 'rgba(127,230,255,0.8)'; c.lineWidth = 2;
    c.beginPath(); c.arc(W / 2, H / 2, st.target ? 9 : 14, 0, Math.PI * 2); c.stroke();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.beginPath(); c.moveTo(W / 2 + dx * 20, H / 2 + dy * 20); c.lineTo(W / 2 + dx * 30, H / 2 + dy * 30); c.stroke(); }
    // how to take it off: always shown, under the status line (clear of the page's own panels)
    c.font = '700 24px system-ui, "Segoe UI", sans-serif'; const hint = 'Press V to take off the headset', hw = c.measureText(hint).width + 36;
    c.fillStyle = 'rgba(10,14,22,0.8)'; c.fillRect(W * 0.14 - 4, 162, hw, 42); c.strokeStyle = AMBER; c.lineWidth = 2; c.strokeRect(W * 0.14 - 4, 162, hw, 42);
    c.fillStyle = '#fff6e6'; c.fillText(hint, W * 0.14 + 14, 191);
    // the info card, lower right: only while you look at something (fades like the E prompt)
    if (st.card < 0.02) { tex.needsUpdate = true; return; }
    c.globalAlpha = st.card;
    const cw = Math.min(460, W * 0.36), cx = W * 0.88 - cw, cy = H * 0.3, ch = H * 0.36; // ends above the museum guide's caption
    c.fillStyle = 'rgba(10,14,22,0.78)'; c.fillRect(cx, cy, cw, ch);
    c.strokeStyle = st.detected ? AMBER : 'rgba(127,230,255,0.6)'; c.lineWidth = 2; c.strokeRect(cx, cy, cw, ch);
    c.fillStyle = st.detected ? AMBER : CYAN; c.fillRect(cx, cy, 6, ch);
    c.font = '700 16px ui-monospace, Consolas, monospace'; c.fillStyle = st.detected ? AMBER : CYAN;
    c.fillText(st.detected ? 'DETECTED' : 'IRIS', cx + 22, cy + 30);
    c.font = '700 28px system-ui, "Segoe UI", sans-serif'; c.fillStyle = '#fff6e6';
    c.fillText(st.title, cx + 22, cy + 66, cw - 40);
    c.font = '400 19px system-ui, "Segoe UI", sans-serif'; c.fillStyle = '#e6dccb';
    wrap(c, st.text, cx + 22, cy + 100, cw - 44, 25, st.chars);
    if (st.source) { c.font = '400 13px ui-monospace, Consolas, monospace'; c.fillStyle = 'rgba(230,220,203,0.6)'; c.fillText(`Source: ${st.source}`, cx + 22, cy + ch - 16, cw - 44); }
    c.globalAlpha = 1;
    tex.needsUpdate = true;
  };
  return { tex, draw };
}

// one key listener for whichever wing is live
let live = null;
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyV' || e.repeat || !live) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  live.takeOff();
});

const say = (text) => {
  const s = window.speechSynthesis; if (!s || typeof SpeechSynthesisUtterance === 'undefined') return;
  try { s.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.02; u.pitch = 1.05; s.speak(u); } catch { /* no voice */ }
};
const hush = () => { try { window.speechSynthesis?.cancel(); } catch { /* nothing */ } };

/** The visor. prop: the headset on its table (hidden while worn). */
export function createVR({ cam, prop, spots, roomOf }) {
  const root = new THREE.Object3D();
  const hud = new THREE.Group(); hud.visible = false; root.add(hud);
  const vc = visorCanvas();
  const D = 0.3; // the overlay sits just past the near plane
  const overlay = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: vc.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  overlay.position.z = -D; overlay.renderOrder = 1002; overlay.frustumCulled = false; hud.add(overlay);
  // lock-on brackets around the detected object (in the world, drawn on top)
  const bpts = [];
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bpts.push(sx, sy, 0, sx * 0.6, sy, 0, sx, sy, 0, sx, sy * 0.6, 0);
  const bgeo = new THREE.BufferGeometry(); bgeo.setAttribute('position', new THREE.Float32BufferAttribute(bpts, 3));
  const brackets = new THREE.LineSegments(bgeo, new THREE.LineBasicMaterial({ color: 0xffc860, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  brackets.renderOrder = 1001; brackets.frustumCulled = false; brackets.visible = false; root.add(brackets);
  noRaycast(root);

  let worn = false, fade = 0, flash = 0, target = null, since = 0, spoken = null, lastKey = '', card = 0, shown = null, wornAt = 0;
  const intro = { title: 'Headset on', text: 'Hi, I am IRIS. Look at anything in the room and I will tell you what it is. Press V to take the headset off.' };
  const v = new THREE.Vector3(), fwd = new THREE.Vector3();

  const api = { takeOff: () => takeOff() };
  function putOn() { if (worn) return; worn = true; live = api; flash = 1; target = null; spoken = null; since = null; wornAt = null; prop.visible = false; say(intro.text); }
  function takeOff() { if (!worn) return; worn = false; if (live === api) live = null; prop.visible = true; hush(); }
  prop.traverse((o) => { o.userData.interact = { type: 'world', label: 'Wear the VR headset', action: putOn }; });

  function pick() {
    const camera = cam.camera; if (!camera) return null;
    camera.getWorldDirection(fwd);
    const here = roomOf(camera.position.x, camera.position.z);
    let best = null, bs = Infinity;
    for (const s of spots) {
      if (s.room !== here) continue;
      v.set(s.x, s.y, s.z).sub(camera.position);
      const d = v.length(); if (d > 10 || d < 0.3) continue;
      const ang = v.normalize().angleTo(fwd), cone = Math.atan(s.r / d) + 0.04;
      if (ang < cone && ang / cone < bs) { bs = ang / cone; best = s; }
    }
    return best;
  }

  root.userData.tick = (t, dt = 0.016) => {
    fade += ((worn ? 1 : 0) - fade) * Math.min(1, dt * 5);
    flash = Math.max(0, flash - dt * 1.6);
    hud.visible = fade > 0.02;
    const camera = cam.camera;
    if (!hud.visible || !camera) { brackets.visible = false; return; }
    hud.position.copy(camera.position); hud.quaternion.copy(camera.quaternion);
    const h = 2 * D * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), aspect = camera.aspect || 1.6;
    overlay.scale.set(h * aspect * 1.02, h * 1.02, 1);

    if (since === null) since = t;
    if (wornAt === null) wornAt = t;
    const now = worn ? pick() : null;
    if (worn && now !== target) { target = now; since = t; } // taking it off keeps the last card while the visor fades
    // speak once the gaze has rested on something for a moment
    if (target && t - since > 0.7 && spoken !== target) { spoken = target; say(`${target.name}. ${target.text}`); }
    if (!target && spoken && t - since > 2.5) spoken = null;

    // the card shows what you look at (or the intro for the first seconds), and fades out when you look away
    const want = target || (worn && t - wornAt < 6 ? intro : null);
    if (want) shown = want;
    card += ((want ? 1 : 0) - card) * Math.min(1, dt * (want ? 8 : 4));
    const showing = shown || intro, el = Math.max(0, t - (target ? since : wornAt ?? t));
    const text = showing.text, chars = Math.min(text.length, Math.floor(el * 48));
    const st = { t, fade, flash, card, target, detected: showing !== intro, title: showing.name || showing.title, text, chars, source: showing.source || '' };
    const key = `${st.title}|${chars}|${Math.floor(t * 3)}|${flash > 0 ? Math.round(flash * 10) : 0}|${Math.round(fade * 10)}|${Math.round(card * 20)}|${aspect.toFixed(2)}`;
    if (key !== lastKey) { lastKey = key; vc.draw(aspect, st); }

    brackets.visible = !!target;
    if (target) {
      const lock = Math.min(1, (t - since) / 0.35), s = target.r * (1.15 + (1 - lock) * 0.8);
      brackets.position.set(target.x, target.y, target.z); brackets.lookAt(camera.position); brackets.scale.setScalar(s);
      brackets.material.opacity = 0.4 + 0.6 * lock;
    }
  };
  return root;
}
