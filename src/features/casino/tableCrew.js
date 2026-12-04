// OWNER: Person 1 (casino). The people at the card tables:
//   - Chrono's hologram as the DEALER, standing behind the table, facing the player
//   - stylised, low-poly NPC players seated around it (3 by default) + an empty seat for you
// Seats are computed from the table's real felt shape, in the station's local space,
// so rotated stations and the swapped-in poker GLB (fitted to the same footprint) both work.
//
//   const crew = addTableCrew(room, 'poker', { looks: ['lou', 'ace', 'rosa'] });
//   crew.playerSeat  -> { eye: Vector3 (world), look: Vector3 (world) }  for the seated camera
//   crew.dealer      -> hologram API (gesture('deal'), lookAt(v))
//   crew.table       -> poker props + NPC reactions, driven by games/holdem.js (see makeTableApi)
// NPC indexes follow the seat layout: poker [left end, right end, near-left], blackjack around the arc.
// Optional: drop public/assets/models/casino_npc.glb (a SEATED character, ~1.25 m) to replace
// the code-drawn people (their animations then do nothing).
import * as THREE from 'three';
import { createHologram } from '../mascot/hologram.js';
import { loadModel } from '../../world/assetLoader.js';

const SKIN = [0xf1c27d, 0x8d5524, 0xe0ac69, 0xc68642, 0xffdbac, 0x5c3a21];
const HAIR = [0x2b1b10, 0x0f0f0f, 0x6b4423, 0xd6b370, 0x7a1f1f, 0x3a3a3a];
const SHIRT = [0x2f5d8a, 0x7a2e3b, 0x2e6b4f, 0x5b4a8a, 0x8a6a2e, 0x333944, 0xb0b6c2];
const pick = (arr, i) => arr[i % arr.length];
// the Hold'em regulars (games/holdemBots.js)
const LOOKS = {
  lou: { skin: 0xe0ac69, hair: 0x6b4423, shirt: 0xa33b2b, style: 0, hat: true },
  ace: { skin: 0xf1c27d, hair: 0x0f0f0f, shirt: 0x1b1d26, style: 0, shades: true },
  rosa: { skin: 0xffdbac, hair: 0xc9c9c9, shirt: 0x7a4f9a, style: 1, glasses: true },
};
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Table felt footprint in the station's local space. */
function feltBox(station) {
  const saved = { p: station.position.clone(), r: station.rotation.clone() };
  station.position.set(0, 0, 0); station.rotation.set(0, 0, 0); station.updateMatrixWorld(true);
  // cardTable() in CasinoRoom.js adds the felt top first: measure it.
  const box = new THREE.Box3();
  if (station.children[0]?.isMesh) box.expandByObject(station.children[0]);
  if (box.isEmpty()) station.children.forEach((c) => c.isMesh && box.expandByObject(c));
  // the casino can sit inside the museum (wing mode, parent group offset): make the box station-local
  if (station.parent) box.translate(station.parent.getWorldPosition(new THREE.Vector3()).negate());
  station.position.copy(saved.p); station.rotation.copy(saved.r); station.updateMatrixWorld(true);
  return box;
}

/** Seat layout (local space): dealer spot, player seat, NPC seats. Every seat faces the table centre. */
function layout(kind, box) {
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const y = box.max.y; // table top
  if (kind === 'blackjack') {
    // half-disc: the flat edge is the bbox side nearest the arc centre.
    const r = Math.max(size.x, size.z * 2) / 2;
    const arcDir = Math.abs(box.max.z) < Math.abs(box.min.z) ? -1 : 1; // arc extends towards this z sign
    const flatZ = arcDir < 0 ? box.max.z : box.min.z;
    const centre = new THREE.Vector3(c.x, y, flatZ);
    const at = (deg, d) => { const a = THREE.MathUtils.degToRad(deg); return new THREE.Vector3(c.x + Math.sin(a) * d, 0, flatZ + Math.cos(a) * d * arcDir); };
    return {
      top: y, look: centre.clone().add(new THREE.Vector3(0, 0, arcDir * r * 0.35)),
      dealer: new THREE.Vector3(c.x, 0, flatZ - arcDir * 0.55),
      player: at(0, r + 0.42),
      npcs: [-64, 32, 64, -32].map((d) => at(d, r + 0.38)),
    };
  }
  // poker: oval, long axis on x
  const a = size.x / 2, b = size.z / 2;
  const at = (deg, pad) => { const t = THREE.MathUtils.degToRad(deg); return new THREE.Vector3(c.x + Math.cos(t) * (a + pad), 0, c.z + Math.sin(t) * (b + pad)); };
  // The poker table model has its dealer chip tray on the +z side: Chrono stands there, you sit opposite.
  // The table is long, so the regulars sit on the far side with Chrono, where your view can see them all.
  // Seen from your seat (looking +z) screen-left is +x: NPCs are [far left, far right, left of Chrono].
  return {
    top: y, look: new THREE.Vector3(c.x, y, c.z),
    dealer: new THREE.Vector3(c.x, 0, c.z + b + 0.5),
    player: at(270, 0.45),
    npcs: [25, 155, 62, 118].map((d) => at(d, 0.4)),
    // over-the-shoulder view from behind your chair: the board, the pot and every player in frame
    eye: new THREE.Vector3(c.x, 1.95, c.z - b - 1.95),
    view: new THREE.Vector3(c.x, y + 0.25, c.z + 0.75),
    fov: 62,
  };
}

function chair(color = 0x3a1f14) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.44), m); seat.position.y = 0.5;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.55, 0.06), m); back.position.set(0, 0.8, -0.2);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.8, roughness: 0.3 }));
  leg.position.y = 0.25;
  g.add(seat, back, leg);
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return g;
}

// ---------- a seated person with simple, readable body language ----------
const ease = (k) => Math.sin(Math.min(1, Math.max(0, k)) * Math.PI);
// each reaction: duration (s) and the pose offsets it adds at envelope s (0..1) and progress k
const REACTIONS = {
  call:    { dur: 0.8, pose: (s) => ({ ra: -0.3 * s, re: 0.45 * s, lean: 0.05 * s }) },
  raise:   { dur: 1.0, pose: (s) => ({ ra: -0.55 * s, re: 0.8 * s, lean: 0.12 * s }) },
  allin:   { dur: 1.4, pose: (s) => ({ ra: -0.65 * s, re: 0.95 * s, la: -0.65 * s, le: 0.95 * s, lean: 0.2 * s }) },
  check:   { dur: 0.8, pose: (s, k) => ({ re: -0.35 * Math.abs(Math.sin(k * Math.PI * 2)) }) },
  fold:    { dur: 1.1, pose: (s, k) => ({ lean: -0.14 * s, ra: 0.35 * s, la: 0.35 * s, hy: 0.28 * Math.sin(k * Math.PI * 5) * s }) },
  think:   { dur: 60, hold: true, pose: (s) => ({ ra: -0.95 * s, re: -1.05 * s, hx: 0.12 * s, hz: 0.12 * s }) },
  win:     { dur: 1.8, pose: (s, k) => ({ ra: -2.0 * s, re: 0.9 * s, la: -2.0 * s, le: 0.9 * s, lean: -0.08 * s + 0.04 * Math.sin(k * 20) * s }) },
  lose:    { dur: 1.8, pose: (s) => ({ lean: 0.16 * s, hx: 0.38 * s }) },
  hum:     { dur: 1.8, pose: (s, k) => ({ hz: 0.22 * Math.sin(k * Math.PI * 6) * s, sway: 0.05 * Math.sin(k * Math.PI * 6) * s }) },
  glasses: { dur: 1.3, pose: (s) => ({ ra: -1.2 * s, re: -1.35 * s, hx: -0.06 * s }) },
  still:   { dur: 2.6, pose: () => ({ still: 1 }) },
};

/** A seated, stylised person (local +Z = facing). Returns { group, update(t, dt), react(kind) }. */
function person(i, tableTop, look) {
  const L = look || { skin: pick(SKIN, i * 7 + 1), hair: pick(HAIR, i * 5 + 3), shirt: pick(SHIRT, i * 3 + 2), style: i % 3 };
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: L.skin, roughness: 0.65 });
  const shirt = new THREE.MeshStandardMaterial({ color: L.shirt, roughness: 0.8 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x1e2230, roughness: 0.9 });
  const hairM = new THREE.MeshStandardMaterial({ color: L.hair, roughness: 0.9 });
  const add = (parent, geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

  // legs (thighs forward, shins down), hips: static
  [-0.1, 0.1].forEach((x) => {
    add(g, new THREE.CapsuleGeometry(0.07, 0.3, 4, 8), pants, x, 0.58, 0.12).rotation.x = Math.PI / 2;
    add(g, new THREE.CapsuleGeometry(0.06, 0.36, 4, 8), pants, x, 0.3, 0.3);
    add(g, new THREE.BoxGeometry(0.1, 0.06, 0.2), new THREE.MeshStandardMaterial({ color: 0x111111 }), x, 0.04, 0.36);
  });
  add(g, new THREE.BoxGeometry(0.32, 0.14, 0.24), pants, 0, 0.6, -0.02);

  // upper body pivots at the hips, so it can lean
  const upper = new THREE.Group(); upper.position.set(0, 0.6, -0.02); g.add(upper);
  const torso = add(upper, new THREE.CapsuleGeometry(0.16, 0.32, 6, 12), shirt, 0, 0.32, -0.02);
  torso.scale.z = 0.75;
  // arms: shoulder pivot -> elbow pivot -> hand. Rest pose: forearms on the table edge.
  const SH = 0.5, L1 = 0.27, L2 = 0.27;            // shoulder height above the hips, segment lengths
  const shoulderY = 0.6 + SH;
  const restA = 0.75;
  const ey = shoulderY - L1 * Math.cos(restA);
  const cb = THREE.MathUtils.clamp((ey - (tableTop + 0.05)) / L2, -0.95, 0.95);
  const restB = Math.acos(cb);
  const arm = (side) => {
    const sh = new THREE.Group(); sh.position.set(0.2 * side, SH, 0); upper.add(sh);
    add(sh, new THREE.CapsuleGeometry(0.05, L1 - 0.08, 4, 8), shirt, 0, -L1 / 2, 0);
    const el = new THREE.Group(); el.position.y = -L1; sh.add(el);
    add(el, new THREE.CapsuleGeometry(0.045, L2 - 0.08, 4, 8), skin, 0, -L2 / 2, 0);
    add(el, new THREE.SphereGeometry(0.05, 10, 8), skin, 0, -L2, 0);
    sh.rotation.z = 0.12 * side;
    return { sh, el };
  };
  const armL = arm(-1), armR = arm(1);
  // head: neck, face, eyes, hair (a few styles) and accessories
  add(upper, new THREE.CylinderGeometry(0.05, 0.06, 0.08, 10), skin, 0, 0.6, -0.01);
  const head = new THREE.Group(); head.position.set(0, 0.73, 0); upper.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 14), skin); face.scale.set(0.92, 1.08, 1); face.castShadow = true; head.add(face);
  const eyeM = new THREE.MeshStandardMaterial({ color: 0x141414 });
  [-0.04, 0.04].forEach((x) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), eyeM); e.position.set(x, 0.02, 0.11); head.add(e); });
  const style = L.style;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.128, 18, 12, 0, Math.PI * 2, 0, style === 1 ? Math.PI * 0.62 : Math.PI * 0.5), hairM);
  cap.position.y = 0.02; cap.rotation.x = -0.25; head.add(cap);
  if (style === 1) { const bun = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), hairM); bun.position.set(0, 0.08, -0.12); head.add(bun); }
  if (style === 2) { const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.12, 4, 10), hairM); back.position.set(0, -0.04, -0.06); back.scale.z = 0.6; head.add(back); }
  if (L.hat) {
    const hatM = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.8 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.015, 24), hatM); brim.position.y = 0.08; brim.scale.z = 0.85; head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.13, 16), hatM); crown.position.y = 0.15; head.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.121, 0.121, 0.025, 16), new THREE.MeshStandardMaterial({ color: 0x2a1a10 })); band.position.y = 0.1; head.add(band);
  }
  if (L.shades) {
    const m = new THREE.MeshStandardMaterial({ color: 0x050505, metalness: 0.6, roughness: 0.15 });
    [-0.045, 0.045].forEach((x) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.035, 0.012), m); l.position.set(x, 0.025, 0.112); head.add(l); });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.01), m); bridge.position.set(0, 0.035, 0.115); head.add(bridge);
  }
  if (L.glasses) {
    const m = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.8, roughness: 0.3 });
    [-0.045, 0.045].forEach((x) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.004, 6, 16), m); r.position.set(x, 0.02, 0.115); head.add(r); });
  }

  const phase = i * 1.7;
  const still = reducedMotion();
  let act = null; // { kind, t }
  return {
    group: g,
    react(kind) { if (kind === 'none') { if (act?.kind === 'think') act = null; } else if (REACTIONS[kind]) act = { kind, t: 0 }; },
    update(t, dt) {
      let o = {};
      if (act) {
        const R = REACTIONS[act.kind];
        act.t += dt;
        const k = act.t / R.dur;
        const s = R.hold ? Math.min(1, act.t / 0.35) : ease(k);
        o = still ? {} : R.pose(s, k);
        if (k >= 1) act = null;
      }
      const idle = still || o.still ? 0 : 1;
      torso.scale.y = 1 + Math.sin(t * 1.4 + phase) * 0.015 * idle;                    // breathing
      upper.rotation.x = (o.lean || 0);
      upper.rotation.z = (o.sway || 0);
      armR.sh.rotation.x = -restA + (o.ra || 0);
      armR.el.rotation.x = -(restB - restA) + (o.re || 0);
      armL.sh.rotation.x = -restA + (o.la || 0);
      armL.el.rotation.x = -(restB - restA) + (o.le || 0);
      head.rotation.y = Math.sin(t * 0.35 + phase) * 0.35 * idle + (o.hy || 0);          // looks around the table
      head.rotation.x = (0.12 + Math.max(0, Math.sin(t * 0.5 + phase * 2)) * 0.12) * idle + (o.hx || 0); // glances at the cards
      head.rotation.z = o.hz || 0;
    },
  };
}

// ---------- cards and chips on the felt ----------
const RED = new Set(['♥', '♦']);
function cardCanvas(card) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 180;
  const g = c.getContext('2d');
  const round = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  if (!card) {
    g.fillStyle = '#f4efe2'; round(0, 0, 128, 180, 12); g.fill();
    g.fillStyle = '#1d3f8a'; round(8, 8, 112, 164, 8); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
    for (let k = -180; k < 180; k += 14) { g.beginPath(); g.moveTo(8 + k, 8); g.lineTo(8 + k + 164, 172); g.stroke(); g.beginPath(); g.moveTo(120 - k, 8); g.lineTo(120 - k - 164, 172); g.stroke(); }
    g.strokeStyle = '#d4af37'; g.lineWidth = 4; round(14, 14, 100, 152, 6); g.stroke();
  } else {
    g.fillStyle = '#fbf8f1'; round(0, 0, 128, 180, 12); g.fill();
    g.fillStyle = RED.has(card.suit) ? '#c0262d' : '#141414';
    g.font = 'bold 40px Georgia, serif'; g.textBaseline = 'top'; g.fillText(card.rank, 10, 8);
    g.font = '34px Georgia, serif'; g.fillText(card.suit, 12, 50);
    g.font = '84px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(card.suit, 70, 112);
  }
  return c;
}

function makeTableApi(room, station, L, npcSeats, playerSeat, people, crew) {
  const props = new THREE.Group(); props.name = 'table-props'; crew.add(props);
  let y = L.top + 0.006;
  const centre = new THREE.Vector3(L.look.x, y, L.look.z);
  // The swapped-in table model's felt can sit higher than the code-drawn one: find it with a ray
  // (several samples, lowest hit, so the model's own decor chips/cards are ignored).
  const ray = new THREE.Raycaster();
  const shown = (o) => { for (let p = o; p && p !== station; p = p.parent) if (!p.visible || p === crew) return false; return true; };
  function feltY() {
    const meshes = [];
    station.traverse((o) => { if (o.isMesh && shown(o)) meshes.push(o); });
    let best = Infinity;
    for (const [dx, dz] of [[0.35, 0.25], [-0.35, 0.25], [0.35, -0.25], [-0.35, -0.25], [0, 0.3]]) {
      const from = station.localToWorld(new THREE.Vector3(centre.x + dx, L.top + 2, centre.z + dz));
      ray.set(from, new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObjects(meshes, false)[0];
      if (hit) best = Math.min(best, station.worldToLocal(hit.point.clone()).y);
    }
    return Number.isFinite(best) && best > L.top - 0.3 && best < L.top + 0.5 ? best + 0.006 : L.top + 0.006;
  }
  function applyY() {
    y = feltY(); centre.y = y;
    props.traverse((o) => { if (o.userData.home) o.userData.home.y = y; });
    pot.position.y = y; ring.position.y = y + 0.002;
  }
  const tex = new Map();
  const texture = (card) => {
    const k = card ? `${card.rank}${card.suit}` : 'back';
    if (!tex.has(k)) { const t = new THREE.CanvasTexture(cardCanvas(card)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; tex.set(k, t); }
    return tex.get(k);
  };
  const cardGeo = new THREE.PlaneGeometry(0.12, 0.168); // ~1.6x real size, readable from your seat
  const newCard = () => {
    const m = new THREE.Mesh(cardGeo, new THREE.MeshStandardMaterial({ map: texture(null), color: 0xd6d6d6, roughness: 0.7, transparent: true })); // slightly grey: no glare
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.visible = false; props.add(m);
    return m;
  };
  const tweens = [];
  const tween = (dur, fn, done) => { tweens.push({ t: 0, dur, fn, done }); };

  // hole cards in front of each NPC, facing them
  const holes = npcSeats.map((p) => {
    const d = centre.clone().setY(0).sub(p.clone().setY(0)).normalize();
    const side = new THREE.Vector3(-d.z, 0, d.x);
    const base = p.clone().addScaledVector(d, 0.62).setY(y);
    const yaw = Math.atan2(d.x, d.z) + Math.PI;
    const cards = [-1, 1].map((k) => { const m = newCard(); m.userData.home = base.clone().addScaledVector(side, 0.07 * k); m.rotation.z = yaw + 0.08 * k; return m; });
    return { cards, base };
  });
  // community cards, a row across the centre, slightly toward you
  const toYou = playerSeat.clone().setY(0).sub(centre.clone().setY(0)).normalize();
  const across = new THREE.Vector3(-toYou.z, 0, toYou.x);
  const boardYaw = Math.atan2(toYou.x, toYou.z);
  const board = Array.from({ length: 5 }, (_, i) => {
    const m = newCard();
    m.userData.home = centre.clone().addScaledVector(across, (i - 2) * 0.14).addScaledVector(toYou, 0.06);
    m.rotation.z = boardYaw;
    return m;
  });
  // your own two cards, face up in front of you (the 3D poker table has no 2D panel)
  const mineBase = playerSeat.clone().setY(0).addScaledVector(toYou, -0.62).setY(y);
  const mine = [-1, 1].map((k) => { const m = newCard(); m.userData.home = mineBase.clone().addScaledVector(across, 0.07 * k); m.rotation.z = boardYaw - 0.08 * k; return m; });
  // pot: a stack of chips
  const chipGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.008, 20);
  const chipMats = [0xc0262d, 0x1d3f8a, 0x1f7a3a, 0x111111, 0xd4af37].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.2 }));
  const pot = new THREE.Group(); pot.position.copy(centre).addScaledVector(toYou, -0.16); props.add(pot);
  const chips = Array.from({ length: 24 }, (_, i) => {
    const m = new THREE.Mesh(chipGeo, chipMats[i % chipMats.length]);
    const col = i % 3;
    m.position.set((col - 1) * 0.06, 0.004 + Math.floor(i / 3) * 0.009, 0); m.castShadow = true; m.visible = false; pot.add(m);
    return m;
  });
  // turn marker: a glowing ring on the felt in front of whoever acts
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.008, 8, 40), new THREE.MeshBasicMaterial({ color: 0x7ff3ff, transparent: true, opacity: 0.85, toneMapped: false }));
  ring.rotation.x = Math.PI / 2; ring.visible = false; props.add(ring);
  const ringAt = (p) => p.clone().addScaledVector(centre.clone().setY(0).sub(p.clone().setY(0)).normalize(), 0.42).setY(y + 0.002);

  const place = (m, card, show = true) => { m.material.map = texture(card); m.material.needsUpdate = true; m.material.opacity = 1; m.position.copy(m.userData.home); m.visible = show; };
  const drop = (m) => { const h = m.userData.home; m.visible = true; tween(0.28, (k) => { m.position.set(h.x, h.y + (1 - k) * 0.18, h.z); }); };
  const flip = (m, card) => tween(0.32, (k) => { m.scale.x = Math.abs(Math.cos(k * Math.PI)) || 0.01; if (k >= 0.5 && m.userData.face !== card) { m.userData.face = card; m.material.map = texture(card); m.material.needsUpdate = true; } });

  room.animated.push((dt, t) => {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const w = tweens[i]; w.t += dt;
      const k = Math.min(1, w.t / w.dur);
      w.fn(k);
      if (k >= 1) { tweens.splice(i, 1); w.done?.(); }
    }
    if (ring.visible) { ring.material.opacity = 0.55 + Math.sin(t * 5) * 0.3; ring.scale.setScalar(1 + Math.sin(t * 5) * 0.06); }
  });

  const api = {
    react(i, kind) { people[i]?.who.react(kind); },
    reactAll(kind, except = []) { people.forEach((p, i) => !except.includes(i) && p.seat.visible && p.who.react(kind)); },
    npcPresent(i, on) { if (people[i]) people[i].seat.visible = on; },
    newHand() { applyY(); holes.forEach((h) => h.cards.forEach((m) => { m.visible = false; m.userData.face = null; m.scale.x = 1; })); board.forEach((m) => (m.visible = false)); mine.forEach((m) => { m.visible = false; m.userData.face = null; }); api.setPot(0); },
    setMine(cards) {
      mine.forEach((m, k) => {
        if (!cards[k]) { m.visible = false; m.userData.face = null; return; }
        if (m.visible && m.userData.face === cards[k]) return;
        m.userData.face = cards[k]; place(m, cards[k], false); drop(m);
      });
    },
    /** Move your two cards (world point on the felt, e.g. under a closer camera) */
    mineAt(world, { onSurface = false } = {}) {
      const l = props.worldToLocal(world.clone());
      mine.forEach((m, k) => { m.userData.home = new THREE.Vector3(l.x, onSurface ? l.y : y, l.z).addScaledVector(across, 0.07 * (k ? 1 : -1)); if (m.visible) m.position.copy(m.userData.home); });
    },
    /** World positions the 3D HUD hangs labels on (felt height is measured first). */
    anchors() { applyY(); return { felt: props.localToWorld(centre.clone()).y, pot: pot.getWorldPosition(new THREE.Vector3()) }; },
    muckMine() { mine.forEach((m) => { if (!m.visible) return; tween(0.4, (k) => { m.material.opacity = 1 - k * 0.65; }); }); },
    setHole(i, n) { holes[i]?.cards.forEach((m, k) => { if (k < n && !m.visible) { place(m, null, false); drop(m); } }); },
    foldHole(i) {
      holes[i]?.cards.forEach((m) => {
        const from = m.position.clone(), to = centre.clone().addScaledVector(toYou, -0.05);
        tween(0.4, (k) => { m.position.lerpVectors(from, to, k); m.material.opacity = 1 - k; }, () => { m.visible = false; m.material.opacity = 1; });
      });
    },
    showHole(i, cards) { holes[i]?.cards.forEach((m, k) => { m.visible = true; flip(m, cards[k]); }); },
    setBoard(cards) {
      board.forEach((m, k) => {
        if (!cards[k]) { m.visible = false; m.userData.face = null; return; }
        if (m.visible && m.userData.face === cards[k]) return;
        m.userData.face = cards[k]; place(m, cards[k], false); drop(m);
      });
    },
    setPot(amount, bb = 1) {
      const n = amount <= 0 ? 0 : Math.min(chips.length, 2 + Math.round(Math.log2(1 + amount / bb) * 3));
      chips.forEach((c, k) => (c.visible = k < n));
    },
    setTurn(who) {
      if (who === null || who === undefined) { ring.visible = false; return; }
      const p = who === 'you' ? playerSeat : npcSeats[who];
      if (!p) { ring.visible = false; return; }
      ring.position.copy(ringAt(p)); ring.visible = true;
      people.forEach((pp, i) => i !== who && pp.who.react('none'));
    },
    reset() { api.newHand(); api.setTurn(null); people.forEach((p) => (p.seat.visible = true)); },
    dispose() { tex.forEach((t) => t.dispose()); tex.clear(); },
  };
  return api;
}

export function addTableCrew(room, kind, { npcs = 3, looks = null } = {}) {
  const station = room.stations[kind];
  const L = layout(kind, feltBox(station));
  const crew = new THREE.Group(); crew.name = `crew:${kind}`;
  crew.userData.keepOnSwap = true; // the GLB table swap in CasinoRoom must not measure or hide us
  station.add(crew);
  const faceCentre = (obj, p) => { obj.position.copy(p); obj.lookAt(L.look.x, obj.position.y, L.look.z); };

  // the dealer: Chrono's hologram, a bit taller than a seated player
  const dealer = createHologram({ scale: 1.12, intensity: 1.5, withBase: true, pose: 'dealer' });
  faceCentre(dealer.group, L.dealer);
  crew.add(dealer.group);

  // your empty chair
  const yours = chair(0x5a2a18); faceCentre(yours, L.player); crew.add(yours);

  // NPC players
  const people = [];
  const seats = L.npcs.slice(0, npcs);
  seats.forEach((p, i) => {
    const seat = new THREE.Group(); faceCentre(seat, p); crew.add(seat);
    const ch = chair(); ch.position.z = -0.05; seat.add(ch);
    const who = person(i + (kind === 'poker' ? 3 : 0), L.top, looks ? LOOKS[looks[i]] : null); seat.add(who.group); people.push({ seat, who });
  });

  // optional real character model (seated pose), same swap idea as the other casino_*.glb files
  loadModel('casino_npc.glb').then((model) => {
    if (!model || room.disposed) return;
    people.forEach(({ seat, who }) => {
      const m = model.clone(true);
      const h = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).y || 1;
      m.scale.multiplyScalar(1.3 / h);
      who.group.visible = false; seat.add(m);
    });
  });

  room.animated.push((dt, t) => {
    dealer.update(dt, t);
    people.forEach(({ who }) => who.update(t, dt));
  });

  const table = kind === 'poker' ? makeTableApi(room, station, L, seats, L.player, people, crew) : null;

  crew.updateMatrixWorld(true);
  // blackjack: your eyes, looking at the dealer (his head and the cards stay in the top half, the panel docks below)
  // poker: from behind your chair (layout().eye/view), wider lens
  const eyeLocal = L.eye ? L.eye.clone() : L.player.clone().setY(1.28);
  const lookLocal = L.view ? L.view.clone() : L.dealer.clone().setY(L.top + 0.55);
  return {
    dealer,
    table,
    npcs: people, // [{ seat, who }]: blackjack3d.js deals these regulars in as bots
    playerSeat: { eye: station.localToWorld(eyeLocal), look: station.localToWorld(lookLocal), fov: L.fov, seat: station.localToWorld(L.player.clone()), centre: station.localToWorld(L.look ? L.look.clone() : L.dealer.clone()) },
    dispose() { table?.dispose(); },
  };
}
