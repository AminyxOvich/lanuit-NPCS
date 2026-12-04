// OWNER: Person 2 (world).
// Shared museum fittings for the era rooms: framed real photos with credits, lit timeline panels,
// lightbox screens, operator consoles, wall titles, and a "say a sourced fact" helper.
import * as THREE from 'three';
import { bus, EVENTS } from '../core/events.js';
import { canvasTexture, glowSprite, pictureLight } from './fx.js';

const host = (u) => { try { return new URL(u).hostname.replace('www.', ''); } catch { return 'source'; } };
/** Chrono speaks a fact with its source domain. */
export const sayFact = (f) => bus.emit(EVENTS.MASCOT_SAY, { text: f.src ? `${f.text} (Source: ${host(f.src)})` : f.text, mood: 'happy' });

const loader = new THREE.TextureLoader();
const IMG = `${import.meta.env.BASE_URL}assets/models/textures/`;
export function photoTexture(file) { const t = loader.load(IMG + file); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

function wrap(c, text, x, y, maxW, lh) {
  const words = String(text).split(' '), lines = [];
  let line = '';
  for (const w of words) { const t = line ? `${line} ${w}` : w; if (c.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  lines.push(line);
  lines.forEach((l, i) => c.fillText(l, x, y + (i - (lines.length - 1) / 2) * lh));
}

/** Dark lit panel with centred text lines: [text, size, color, yFraction]. */
export function textPanel(lines, w, h, { accent = '#e8c766', top = '#141a2c', bottom = '#0a0d18' } = {}) {
  const tex = canvasTexture(1024, Math.round(1024 * h / w), (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bottom);
    c.fillStyle = g; c.fillRect(0, 0, W, H); c.strokeStyle = accent; c.lineWidth = 7; c.strokeRect(12, 12, W - 24, H - 24);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [t, size, color, y, font = 'Georgia, serif'] of lines) { c.fillStyle = color; c.font = `600 ${size}px ${font}`; wrap(c, t, W / 2, y * H, W - 90, size * 1.22); }
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
}

/**
 * A framed real photo on a wall (faces +z), with caption + credit plate and a picture light.
 * Press E: Chrono reads `fact`.
 */
export function photoFrame({ file, aspect, height = 2, caption, credit, fact, frame = 0xb8893a, light = 0xffe2b0 }) {
  const g = new THREE.Group(), w = height * aspect;
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, height), new THREE.MeshBasicMaterial({ map: photoTexture(file), toneMapped: false }));
  pic.position.z = 0.03; g.add(pic);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, height + 0.18, 0.05), new THREE.MeshStandardMaterial({ color: frame, metalness: 0.8, roughness: 0.3 })); g.add(fr);
  const cap = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(w, 1.6), 0.36), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTexture(640, 144, (c, W, H) => {
    c.fillStyle = '#0d1018'; c.fillRect(0, 0, W, H); c.textAlign = 'center';
    c.fillStyle = '#e8c766'; c.font = '600 44px Georgia, serif'; c.fillText(caption, W / 2, 58, W - 30);
    c.fillStyle = '#8a96b0'; c.font = '26px system-ui, sans-serif'; c.fillText(credit, W / 2, 112, W - 30);
  }) }));
  cap.position.set(0, -height / 2 - 0.34, 0.03); g.add(cap);
  const pl = pictureLight(w + 0.5, { color: light, drop: height + 0.8, strength: 0.5 }); pl.position.set(0, height / 2 + 0.35, 0.06); g.add(pl);
  if (fact) pic.userData.interact = { type: 'world', label: caption, action: () => sayFact(fact) };
  return g;
}

/** A lit timeline panel (faces +z). */
export function timelinePanel({ when, title, text, src }, { w = 3.0, h = 1.8, accent = '#e8c766' } = {}) {
  const g = new THREE.Group();
  const p = textPanel([[when, 46, accent, 0.2], [title.toUpperCase(), 54, '#ffffff', 0.4], [text, 28, '#c9d6ec', 0.73]], w, h, { accent });
  p.position.z = 0.03; p.userData.interact = { type: 'world', label: `Timeline: ${title}`, action: () => sayFact({ text, src }) };
  g.add(p);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.04), new THREE.MeshStandardMaterial({ color: 0xb8893a, metalness: 1, roughness: 0.3 })); g.add(fr);
  const pl = pictureLight(w, { drop: h + 0.6, strength: 0.45 }); pl.position.set(0, h / 2 + 0.3, 0.05); g.add(pl);
  return g;
}

/** Operator console with a glowing button. Faces +z. Press E: action. */
export function consoleDesk({ title, hint, action, label, accent = 0xff3a2a, screen = '#8ad8ff', body = 0x2a2f3a }) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: body, metalness: 0.6, roughness: 0.35 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.95, 0.75), bodyMat); base.position.y = 0.475; g.add(base);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.9), bodyMat); deck.position.set(0, 1.0, 0.05); deck.rotation.x = -0.35; g.add(deck);
  const scr = textPanel([[title, 58, '#ffffff', 0.34, 'system-ui, sans-serif'], [hint, 38, screen, 0.7, 'system-ui, sans-serif']], 1.2, 0.5, { accent: screen, top: '#07121c', bottom: '#030608' });
  scr.position.set(-0.22, 1.07, 0.07); scr.rotation.x = -Math.PI / 2 + 0.47; g.add(scr);
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.06, 24), new THREE.MeshBasicMaterial({ color: accent, toneMapped: false }));
  btn.position.set(0.62, 1.08, 0.1); btn.rotation.x = -0.35; g.add(btn);
  const halo = glowSprite(accent, 0.75, 0.6); halo.material = halo.material.clone(); halo.position.set(0.62, 1.16, 0.12); g.add(halo);
  btn.userData.tick = (t) => { halo.material.opacity = 0.3 + 0.35 * Math.sin(t * 4); };
  // tall screens behind the desk (control-room look)
  for (const [x, y] of [[-0.55, 1.75], [0.55, 1.75]]) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.55), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTexture(256, 148, (c, W, H) => {
      c.fillStyle = '#050a10'; c.fillRect(0, 0, W, H); c.strokeStyle = screen; c.lineWidth = 2;
      c.beginPath(); for (let i = 0; i <= W; i += 4) c.lineTo(i, H / 2 + Math.sin(i * (x > 0 ? 0.08 : 0.05)) * H * 0.3 * Math.sin(i / W * 3)); c.stroke();
      c.fillStyle = screen; c.font = '14px monospace'; c.fillText(x > 0 ? 'BEAM 1  ● OK' : 'BEAM 2  ● OK', 8, 18);
    }) }));
    s.position.set(x, y, -0.3); g.add(s);
    const sb = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.04), bodyMat); sb.position.set(x, y, -0.33); g.add(sb);
  }
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.06), bodyMat); stem.position.set(0, 1.25, -0.33); g.add(stem);
  g.userData.interact = { type: 'world', label, action };
  return g;
}
