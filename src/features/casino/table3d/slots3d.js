// Detailed 3D slot cabinets with real spinning reels. Each cabinet has a pedestal, LED
// side strips, a chrome-framed reel window with 5 drum reels behind glass, a credit
// display, a sloped button deck (SPIN, BET −/+ , AUTO), a coin tray, a pull lever and an
// arched topper with chasing bulbs. Maths come from games/slotMath.js (same RTP as before).
import * as THREE from 'three';
import {
  THEMES, PAYLINES, REELS, spinGrid, evaluate, expandWilds, pickSymbol, JACKPOTS, MEGA_SEED, MEGA_CONTRIBUTION, pickJackpot,
} from '../games/slotMath.js';
import { BETS, createTweens, canvasTex, roundRect, ease, textSprite } from './kit.js';
import { createBankroll } from './bankroll.js';

const CELLS = 12; // symbols around each drum
const CSEG = (Math.PI * 2) / CELLS;
const REEL_R = 0.17;
const REEL_GAP = 0.15;
const WIN_Y = 1.36; // reel window centre height
const POOL_KEY = 'm2046.casino.megaPool';
const ART = {
  savanna: { bg: ['#ffcf70', '#e0702b'], ink: '#4a1d00', frame: 0xc98a2b },
  pharaoh: { bg: ['#2b2a6b', '#0d0b2e'], ink: '#ffd166', frame: 0xd4af37 },
  howl: { bg: ['#1b2b4a', '#060914'], ink: '#cfe3ff', frame: 0x9fb4d8 },
};

function drawSymbol(c, sym, cx, cy, size) {
  // drawn rotated so it reads upright on the drum (see the UV notes in buildReel)
  c.save();
  c.setTransform(0, -1, 1, 0, cx, cy);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (sym.letter) {
    const col = { A: '#e63946', K: '#2a9df4', Q: '#9b5de5', J: '#2ec4b6' }[sym.id];
    c.font = `bold ${size * 0.62}px Georgia, serif`;
    c.lineWidth = 6; c.strokeStyle = '#fff'; c.strokeText(sym.glyph, 0, 4);
    c.fillStyle = col; c.fillText(sym.glyph, 0, 4);
  } else {
    c.font = `${size * 0.58}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif`;
    c.fillText(sym.glyph, 0, sym.label ? -6 : 4);
    if (sym.label) {
      c.font = `bold ${size * 0.15}px system-ui, sans-serif`;
      c.fillStyle = sym.wild ? '#ffd166' : '#7df9ff';
      roundRect(c, -size * 0.36, size * 0.24, size * 0.72, size * 0.2, 8); c.fillStyle = 'rgba(0,0,0,.75)'; c.fill();
      c.fillStyle = sym.wild ? '#ffd166' : '#7df9ff'; c.fillText(sym.label, 0, size * 0.345);
    }
  }
  c.restore();
}

function buildReel(themeId, strip) {
  // CylinderGeometry: u runs around the drum starting at +Z; after rotating the axis onto X,
  // increasing u goes DOWN the front face, and v=1 (canvas top) is at +X.
  const cell = 128;
  const tex = canvasTex(cell * CELLS, cell, () => {});
  const paint = () => tex.userData.redraw((c) => {
    const a = ART[themeId];
    for (let k = 0; k < CELLS; k++) {
      const g = c.createLinearGradient(k * cell, 0, (k + 1) * cell, 0);
      g.addColorStop(0, '#fbf7ec'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#efe8d6');
      c.fillStyle = g; c.fillRect(k * cell, 0, cell, cell);
      c.fillStyle = a.bg[0]; c.globalAlpha = 0.12; c.fillRect(k * cell, 0, cell, cell); c.globalAlpha = 1;
      c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(k * cell, 0, 2, cell);
      drawSymbol(c, strip[k], k * cell + cell / 2, cell / 2, cell);
    }
  });
  paint();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(REEL_R, REEL_R, 0.13, 48, 1, false), [
    new THREE.MeshStandardMaterial({ map: tex, color: 0xb8b8b8, roughness: 0.7 }), // kept under the bloom threshold
    new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.6, roughness: 0.4 }),
    new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.6, roughness: 0.4 }),
  ]);
  drum.rotation.z = -Math.PI / 2;
  const pivot = new THREE.Group();
  pivot.add(drum);
  pivot.userData = { strip, paint, tex };
  return pivot;
}

/** front cell index for a pivot angle (cell k is centred at the front when angle = -(k+0.5)*CSEG) */
export const frontCell = (phi) => ((Math.round(-phi / CSEG - 0.5) % CELLS) + CELLS) % CELLS;

export function buildSlotCabinet(themeId, mats) {
  const theme = THEMES[themeId];
  const art = ART[themeId];
  const g = new THREE.Group();
  const add = (o, p = g) => { p.add(o); o.castShadow = true; return o; };
  const body = mats.cabinet;
  const trim = new THREE.MeshStandardMaterial({ color: art.frame, metalness: 1, roughness: 0.22 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.6 });
  // pedestal & base
  add(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.56, 0.78), dark)).position.set(0, 0.28, -0.02);
  add(new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.04, 0.8), trim)).position.set(0, 0.57, -0.02);
  // main body, open where the reel window is (lower part, upper part, back)
  add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.66), body)).position.set(0, 0.89, -0.06);
  add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.36, 0.66), body)).position.set(0, 1.71, -0.06);
  add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.36, 0.3), body)).position.set(0, WIN_Y, -0.24);
  // side cheeks with LED strips
  const ledM = new THREE.MeshBasicMaterial({ color: art.frame, toneMapped: false });
  [-1, 1].forEach((s) => {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.42, 0.72), trim)).position.set(s * 0.53, 1.26, -0.05);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.3, 0.02), ledM)).position.set(s * 0.53, 1.26, 0.32);
  });
  // reel window: dark box, 5 drums, chrome bezel, glass, payline overlay
  const win = new THREE.Group(); win.position.set(0, WIN_Y, 0.25); g.add(win);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.36, 0.02), dark), win).position.z = -0.33;

  const reels = [];
  for (let i = 0; i < REELS; i++) {
    const strip = Array.from({ length: CELLS }, () => pickSymbol(theme));
    const r = buildReel(themeId, strip);
    r.position.set((i - 2) * REEL_GAP, 0, -REEL_R + 0.03);
    r.rotation.x = -0.5 * CSEG - CSEG * 3;
    win.add(r); reels.push(r);
  }
  const bezelShape = new THREE.Shape();
  bezelShape.moveTo(-0.46, -0.2); bezelShape.lineTo(0.46, -0.2); bezelShape.lineTo(0.46, 0.2); bezelShape.lineTo(-0.46, 0.2); bezelShape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-0.39, -0.135); hole.lineTo(0.39, -0.135); hole.lineTo(0.39, 0.135); hole.lineTo(-0.39, 0.135); hole.closePath();
  bezelShape.holes.push(hole);
  add(new THREE.Mesh(new THREE.ExtrudeGeometry(bezelShape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }), trim), win).position.z = 0.02;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.28), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0.9 }));
  glass.position.z = 0.045; win.add(glass);
  const overlayTex = canvasTex(800, 280, () => {});
  const overlay = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.273), new THREE.MeshBasicMaterial({ map: overlayTex, transparent: true, depthWrite: false, toneMapped: false }));
  overlay.position.z = 0.04; win.add(overlay);
  // credit display
  const lcdTex = canvasTex(700, 110, () => {});
  const lcd = add(new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.11), new THREE.MeshBasicMaterial({ map: lcdTex, toneMapped: false })));
  lcd.position.set(0, 1.08, 0.28);
  // button deck
  const deck = new THREE.Group(); deck.position.set(0, 0.93, 0.34); deck.rotation.x = 0.42; g.add(deck);
  add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.3), body), deck);
  add(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.015, 0.31), trim), deck).position.y = 0.035;
  const btn = (x, z, r, color, square = false) => {
    const m = new THREE.Mesh(square ? new THREE.BoxGeometry(r * 2, 0.03, r * 1.3) : new THREE.CylinderGeometry(r, r, 0.03, 32), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.3 }));
    m.position.set(x, 0.05, z); deck.add(m); return m;
  };
  const buttons = { spin: btn(0.3, 0.02, 0.075, 0xe63946), betDown: btn(-0.36, 0.03, 0.04, 0x2a9df4, true), betUp: btn(-0.2, 0.03, 0.04, 0x2a9df4, true), auto: btn(0.02, 0.03, 0.045, 0xf4a261, true) };
  // coin tray
  add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.2), trim)).position.set(0, 0.66, 0.38);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.16), dark)).position.set(0, 0.69, 0.39);
  // lever
  const lever = new THREE.Group(); lever.position.set(0.58, 1.3, 0.05); g.add(lever);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 20), trim), lever).rotation.z = Math.PI / 2;
  const arm = add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 12), mats.chrome), lever); arm.position.set(0.05, 0.27, 0);
  const knob = add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 16), new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.2, emissive: 0x440000 })), lever); knob.position.set(0.05, 0.56, 0);
  // topper: arch with art, bulbs around it
  const top = new THREE.Group(); top.position.set(0, 2.05, 0.02); g.add(top);
  const archShape = new THREE.Shape();
  archShape.moveTo(-0.53, -0.16); archShape.lineTo(0.53, -0.16); archShape.lineTo(0.53, 0.1); archShape.absarc(0, 0.1, 0.53, 0, Math.PI, false); archShape.closePath();
  add(new THREE.Mesh(new THREE.ExtrudeGeometry(archShape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), body), top).position.z = -0.32;
  const topTex = canvasTex(1024, 640, () => {});
  const topArt = new THREE.Mesh(new THREE.ShapeGeometry(archShape, 24), new THREE.MeshBasicMaterial({ map: topTex, toneMapped: false }));
  // ShapeGeometry UVs are the raw x/y: remap them to 0..1 over the arch's bounds
  const uv = topArt.geometry.attributes.uv, pos = topArt.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + 0.53) / 1.06, (pos.getY(i) + 0.16) / 0.79);
  topArt.position.z = 0.0; top.add(topArt);
  const bulbs = [];
  const bulbGeo = new THREE.SphereGeometry(0.018, 10, 8);
  for (let k = 0; k <= 22; k++) {
    const a = Math.PI - (k / 22) * Math.PI;
    const b = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xffe9a8, toneMapped: false }));
    b.position.set(Math.cos(a) * 0.56, 0.1 + Math.sin(a) * 0.56, 0.02); top.add(b); bulbs.push(b);
  }
  g.userData = {
    theme: themeId, reels, overlay, lever, buttons, bulbs, lcdTex, topTex, glass,
    screen: null, topper: topArt,
  };
  g.userData.paint = (era) => paintTopper(g, era);
  g.userData.idle = (t) => bulbs.forEach((b, k) => b.material.color.setHSL(0.12, 1, (Math.floor(t * 6) + k) % 4 === 0 ? 0.85 : 0.45));
  paintLcd(g, { credit: null, bet: 10, win: 0, msg: theme.name });
  return g;
}

function paintTopper(cab, era, pool) {
  const theme = THEMES[cab.userData.theme];
  const art = ART[cab.userData.theme];
  cab.userData.topTex.userData.redraw((c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, art.bg[0]); g.addColorStop(1, art.bg[1]);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalAlpha = 0.25; c.font = '220px serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(theme.symbols.find((s) => s.id === 'H').glyph, w * 0.2, h * 0.45);
    c.fillText(theme.symbols.find((s) => s.wild).glyph, w * 0.8, h * 0.45);
    c.globalAlpha = 1;
    c.fillStyle = art.ink; c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 8;
    c.font = `bold 92px ${era?.ui?.['--font-display'] || 'Georgia, serif'}`;
    c.strokeText(theme.name.toUpperCase(), w / 2, h * 0.5, w - 120); c.fillText(theme.name.toUpperCase(), w / 2, h * 0.5, w - 120);
    c.font = 'bold 34px system-ui, sans-serif';
    const sub = theme.feature === 'jackpotWheel' ? `MEGA JACKPOT ${Math.floor(pool ?? (Number(localStorage.getItem(POOL_KEY)) || MEGA_SEED)).toLocaleString()}`
      : theme.feature === 'freeSpinsX3' ? '8 FREE SPINS · WINS ×3' : 'EXPANDING WILDS · FREE SPINS';
    c.fillText(sub, w / 2, h * 0.78);
  });
}

function paintLcd(cab, { credit, bet, win, msg }) {
  cab.userData.lcdTex.userData.redraw((c, w, h) => {
    c.fillStyle = '#020403'; c.fillRect(0, 0, w, h);
    c.font = 'bold 22px ui-monospace, monospace'; c.fillStyle = '#5cff8d'; c.textBaseline = 'top';
    c.fillText('CREDIT', 20, 12); c.fillText('BET', 300, 12); c.fillText('WIN', 520, 12);
    c.font = 'bold 40px ui-monospace, monospace'; c.fillStyle = '#b8ffcf';
    c.fillText(credit === null ? '----' : String(credit), 20, 40); c.fillText(String(bet), 300, 40); c.fillText(String(win), 520, 40);
    c.font = '18px ui-monospace, monospace'; c.fillStyle = '#ffd166'; c.textAlign = 'right';
    c.fillText(msg || '', w - 14, 86);
  });
}

function drawOverlay(cab, lines = [], cells = []) {
  cab.userData.overlay.material.map.userData.redraw((c, w, h) => {
    const cx = (reel) => w / 2 + (reel - 2) * (REEL_GAP / 0.78) * w;
    const cy = (row) => h / 2 + (row - 1) * (0.085 / 0.273) * h;
    cells.forEach(([reel, row]) => { c.strokeStyle = '#ffe066'; c.lineWidth = 7; roundRect(c, cx(reel) - 62, cy(row) - 42, 124, 84, 12); c.stroke(); });
    const cols = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#f72585', '#b5179e', '#fb8500', '#90be6d', '#43aa8b', '#577590'];
    lines.forEach((li) => {
      c.strokeStyle = cols[li % cols.length]; c.lineWidth = 6; c.shadowColor = c.strokeStyle; c.shadowBlur = 12;
      c.beginPath(); PAYLINES[li].forEach((row, reel) => (reel ? c.lineTo(cx(reel), cy(row)) : c.moveTo(cx(reel) - 60, cy(row)))); c.lineTo(cx(4) + 60, cy(PAYLINES[li][4])); c.stroke();
    });
  });
}

export function createSlots3D(ctx, opts = {}) {
  const { room, economy, sfx, ui } = ctx;
  const cabs = room.cabinets;
  let ci = Math.max(0, cabs.findIndex((c) => c.userData.theme === opts.theme));
  const tw = createTweens();
  let betIdx = 0, spinning = false, auto = 0, turbo = false, dead = false, freeLeft = 0;
  let pool = Number(localStorage.getItem(POOL_KEY)) || MEGA_SEED;
  let lastWin = 0;
  let openTicket = null;
  const cab = () => cabs[ci];
  const theme = () => THEMES[cab().userData.theme];
  const wheelLbl = textSprite({ scale: 0.12 });
  let bank = null; // your tokens as chip stacks by the machine: click one to set the bet

  function view() {
    const c = cab();
    room.lookFrom?.(c.localToWorld(new THREE.Vector3(0, 1.66, 1.45)), c.localToWorld(new THREE.Vector3(0, 1.3, 0)));
    bank ||= createBankroll(room, {
      values: BETS, amount: () => economy.coins(),
      selected: () => BETS[betIdx],
      canPick: (v) => !spinning && economy.canBet(v),
      onPick: (v) => { betIdx = BETS.indexOf(v); lcd(theme().name); },
    });
    room.setBankroll?.(bank, { ndcX: 0.62, ndcY: -0.5 });
    paintTopper(c, ctx.era, pool);
    lcd('Press Space to spin');
    drawOverlay(c);
    ui.status(`${theme().name}: ${theme().blurb}`);
    ui.refresh();
  }
  function lcd(msg) { paintLcd(cab(), { credit: economy.coins(), bet: BETS[betIdx], win: lastWin, msg }); }

  function press(name) {
    const b = cab().userData.buttons[name];
    if (!b) return;
    const y0 = 0.05;
    tw.run(0.18, (e) => { b.position.y = y0 - Math.sin(e * Math.PI) * 0.015; b.material.emissiveIntensity = 0.35 + Math.sin(e * Math.PI) * 1.2; });
  }
  function pull() {
    const l = cab().userData.lever;
    tw.run(0.5, (e) => (l.rotation.x = Math.sin(e * Math.PI) * 0.9));
  }

  /** Spin all reels so that they stop on grid[reel][row]. */
  async function spinTo(grid) {
    const c = cab();
    const turbos = turbo ? 0.45 : 1;
    const jobs = c.userData.reels.map((r, i) => {
      const k0 = frontCell(r.rotation.x);
      const k = (k0 + 6) % CELLS;
      [0, 1, 2].forEach((row) => (r.userData.strip[(k - 1 + row + CELLS) % CELLS] = grid[i][row]));
      // refresh every cell that is neither on screen now nor part of the result
      const near = (j, c0) => { const d = (j - c0 + CELLS) % CELLS; return d <= 1 || d === CELLS - 1; };
      for (let j = 0; j < CELLS; j++) if (!near(j, k0) && !near(j, k)) r.userData.strip[j] = pickSymbol(theme());
      r.userData.paint();
      const from = r.rotation.x;
      let to = -(k + 0.5) * CSEG;
      while (to < from + Math.PI * 2 * (3 + i * 0.7)) to += Math.PI * 2;
      const dur = (1.1 + i * 0.32) * turbos;
      return tw.run(dur, (e) => (r.rotation.x = from + (to - from) * e), (k) => {
        // accelerate, cruise, then a small overshoot-and-settle at the end
        return ease.inOutCubic(k) + (k > 0.92 ? Math.sin(((k - 0.92) / 0.08) * Math.PI) * 0.004 : 0);
      }).then(() => { sfx.reelStop(i); r.rotation.x = to; });
    });
    await Promise.all(jobs);
  }

  async function oneSpin(bet) {
    const t = theme();
    const g = spinGrid(t);
    drawOverlay(cab());
    await spinTo(g);
    if (dead) return null;
    const expanded = expandWilds(t, g);
    if (expanded.length) {
      const wild = t.symbols.find((s) => s.wild);
      expanded.forEach((ri) => {
        const r = cab().userData.reels[ri];
        const k = frontCell(r.rotation.x);
        [-1, 0, 1].forEach((d) => (r.userData.strip[(k + d + CELLS) % CELLS] = wild));
        r.userData.paint();
      });
      sfx.win(false);
      flash(0.6);
      await tw.wait(0.5);
    }
    const res = evaluate(t, g, bet);
    drawOverlay(cab(), res.lineWins.map((w) => w.line), [...res.lineWins.flatMap((w) => w.cells), ...(res.triggered ? res.scatterCells : [])]);
    return res;
  }

  function flash(sec = 1.2) {
    const bulbs = cab().userData.bulbs;
    tw.run(sec, (_, k) => bulbs.forEach((b, j) => b.material.color.setHSL((k * 3 + j * 0.05) % 1, 1, Math.floor(k * 20) % 2 ? 0.8 : 0.5)), ease.linear);
  }

  async function jackpotWheel(bet) {
    const segs = ['mini', 'minor', 'mini', 'major', 'mini', 'minor', 'mini', 'mega', 'mini', 'minor', 'mini', 'major'];
    const cols = { mini: '#2ec4b6', minor: '#3a86ff', major: '#ff006e', mega: '#ffbe0b' };
    const win = pickJackpot();
    const cand = segs.map((s, i) => (s === win ? i : -1)).filter((i) => i >= 0);
    const target = cand[Math.floor(Math.random() * cand.length)];
    const n = segs.length;
    const tex = canvasTex(512, 512, (c, w) => {
      const R0 = w / 2; c.translate(R0, R0);
      segs.forEach((id, i) => {
        c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R0 - 6, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2); c.closePath();
        c.fillStyle = cols[id]; c.fill(); c.strokeStyle = '#111'; c.lineWidth = 4; c.stroke();
        c.save(); c.rotate(((i + 0.5) / n) * Math.PI * 2); c.fillStyle = '#111'; c.font = 'bold 30px system-ui'; c.textAlign = 'right'; c.fillText(JACKPOTS[id].name.toUpperCase(), R0 - 24, 10); c.restore();
      });
      c.beginPath(); c.arc(0, 0, 50, 0, 7); c.fillStyle = '#111'; c.fill();
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 64), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 3), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    const holder = new THREE.Group(); holder.position.set(0, 2.15, 0.25); holder.add(disc, pointer);
    pointer.rotation.z = Math.PI; pointer.position.set(0, 0.45, 0.01);
    cab().add(holder);
    holder.scale.setScalar(0.01);
    await tw.run(0.4, (e) => holder.scale.setScalar(Math.max(0.01, e)), ease.outBack);
    sfx.win(true);
    // canvas angle a (clockwise) shows at disc angle -a; the pointer is at +90° (top)
    const final = Math.PI / 2 + ((target + 0.5) / n) * Math.PI * 2 + Math.PI * 2 * 6;
    let lastSeg = -1;
    await tw.run(4.2, (e) => {
      disc.rotation.z = final * e;
      const seg = Math.floor(((disc.rotation.z - Math.PI / 2) / (Math.PI * 2)) * n);
      if (seg !== lastSeg) { sfx.tick(); lastSeg = seg; }
    }, (k) => 1 - Math.pow(1 - k, 4));
    let amount;
    if (win === 'mega') { amount = Math.floor(pool); pool = MEGA_SEED; } else amount = JACKPOTS[win].mult * bet;
    localStorage.setItem(POOL_KEY, String(pool));
    sfx.jackpot(); flash(2);
    wheelLbl.userData.set(`${JACKPOTS[win].name.toUpperCase()} JACKPOT +${amount}`, { color: '#ffd166' });
    wheelLbl.position.set(0, 2.75, 0.3); cab().add(wheelLbl);
    await tw.wait(1.8);
    wheelLbl.userData.set(''); wheelLbl.removeFromParent();
    holder.removeFromParent(); disc.geometry.dispose(); tex.dispose(); disc.material.dispose(); pointer.geometry.dispose(); pointer.material.dispose();
    paintTopper(cab(), ctx.era, pool);
    return { amount, tier: win };
  }

  async function spin() {
    if (spinning || dead) return;
    const bet = BETS[betIdx];
    const ticket = economy.placeBet('slots', bet);
    if (!ticket) { ctx.toast('Not enough tokens for that bet', 'bad'); auto = 0; ui.refresh(); return; }
    openTicket = ticket;
    spinning = true; lastWin = 0; ui.refresh();
    press('spin'); pull(); sfx.click();
    lcd('Good luck!');
    ui.status('Spinning…');
    const t = theme();
    if (t.feature === 'jackpotWheel') { pool += bet * MEGA_CONTRIBUTION; localStorage.setItem(POOL_KEY, String(pool)); }
    const res = await oneSpin(bet);
    if (!res) return;
    let total = res.total;
    let label = res.lineWins.length ? `${res.lineWins.length} line win${res.lineWins.length > 1 ? 's' : ''}` : '';
    if (res.triggered && !dead) {
      await tw.wait(0.6);
      if (t.feature === 'jackpotWheel') {
        ui.status('JACKPOT WHEEL!', 'good');
        const jp = await jackpotWheel(bet);
        total += jp.amount; label = `${JACKPOTS[jp.tier].name} jackpot`;
      } else {
        const count0 = t.feature === 'freeSpinsX3' ? 8 : 6, mult = t.feature === 'freeSpinsX3' ? 3 : 1;
        ctx.toast(`${count0} FREE SPINS${mult > 1 ? ` · wins ×${mult}` : ''}`, 'good');
        let count = count0, fsTotal = 0;
        for (let i = 1; i <= count && !dead; i++) {
          freeLeft = count - i;
          lcd(`FREE SPIN ${i}/${count}${mult > 1 ? ' x3' : ''}`); ui.status(`Free spin ${i} of ${count}${mult > 1 ? ' · wins ×3' : ''}`, 'good');
          await tw.wait(turbo ? 0.15 : 0.35);
          const r = await oneSpin(bet);
          if (!r) return;
          fsTotal += r.total * mult;
          lastWin = Math.round(fsTotal); lcd(`FREE SPINS WIN ${lastWin}`);
          if (r.triggered) { count += 3; ctx.toast('+3 free spins!', 'good'); }
          await tw.wait(turbo ? 0.3 : 0.7);
        }
        freeLeft = 0;
        total += fsTotal; label = 'Free spins';
      }
    }
    if (dead) return;
    total = Math.round(total);
    economy.settle(ticket, total, { label, theme: t.id });
    openTicket = null;
    lastWin = total;
    if (total > 0) {
      const big = total >= bet * 10;
      sfx.win(big); flash(big ? 2.4 : 1.2);
      if (big) ctx.celebrate(total);
      // pays back less than the bet = still a loss overall: say it, so the balance never surprises
      const net = total - bet;
      if (net < 0) { ui.status(`Paid ${total} on a ${bet} bet: ${net} overall${label ? ` · ${label}` : ''}`, ''); lcd(`PAID ${total}`); }
      else { ui.status(`${big ? 'BIG WIN' : net ? 'WIN' : 'Bet back'} ${net ? `+${net}` : `${total}`} (paid ${total})${label ? ` · ${label}` : ''}`, net ? 'good' : ''); lcd(big ? 'BIG WIN!' : net ? 'WINNER' : 'BET BACK'); }
    } else { ui.status('No win this time'); lcd('Press Space to spin'); }
    spinning = false; ui.refresh();
    if (auto > 0 && !dead) { auto--; ui.refresh(); setTimeout(() => !dead && spin(), turbo ? 350 : 800); }
  }

  function switchCab(d) {
    if (spinning) return;
    drawOverlay(cab());
    ci = (ci + d + cabs.length) % cabs.length;
    sfx.click(); view();
  }

  view();
  let clock = 0;
  return {
    title: 'Slots',
    get theme() { return cab().userData.theme; },
    controls: () => [
      { id: 'spin', caps: ['Space'], keys: [' ', 'Enter'], label: 'Spin', on: !spinning },
      { id: 'bet-', caps: ['↓'], keys: ['ArrowDown', '-'], label: 'Bet −', on: !spinning },
      { id: 'bet+', caps: ['↑'], keys: ['ArrowUp', '+', '='], label: `Bet + (${BETS[betIdx]})`, on: !spinning },
      { id: 'prev', caps: ['←'], keys: ['ArrowLeft'], label: 'Machine', on: !spinning },
      { id: 'next', caps: ['→'], keys: ['ArrowRight'], hidden: true, on: !spinning },
      { id: 'auto', caps: ['A'], keys: ['a'], label: auto ? `Auto (${auto})` : 'Auto ×10', on: true, active: auto > 0 },
      { id: 'turbo', caps: ['T'], keys: ['t'], label: 'Turbo', on: true, active: turbo },
    ],
    act(id) {
      if (id === 'spin') return spin();
      if (id === 'bet-' || id === 'bet+') { if (spinning) return; betIdx = Math.max(0, Math.min(BETS.length - 1, betIdx + (id === 'bet+' ? 1 : -1))); press(id === 'bet+' ? 'betUp' : 'betDown'); sfx.chip(); lcd(theme().name); return ui.refresh(); }
      if (id === 'prev') return switchCab(-1);
      if (id === 'next') return switchCab(1);
      if (id === 'auto') { press('auto'); auto = auto ? 0 : 10; ui.refresh(); if (auto && !spinning) spin(); return; }
      if (id === 'turbo') { turbo = !turbo; return ui.refresh(); }
    },
    hoverInfo(raycaster) {
      const hit = raycaster.intersectObjects(cabs, true)[0];
      if (!hit) return null;
      let o = hit.object, c = null;
      while (o) { if (cabs.includes(o)) { c = o; break; } o = o.parent; }
      if (c && c !== cab()) return `<b>${THEMES[c.userData.theme].name}</b> · click or <kbd>←</kbd><kbd>→</kbd> to switch machine`;
      const b = cab().userData.buttons;
      if (hit.object === b.betUp) return `<b>Bet +</b> · now ${BETS[betIdx]} · <kbd>↑</kbd>`;
      if (hit.object === b.betDown) return `<b>Bet −</b> · now ${BETS[betIdx]} · <kbd>↓</kbd>`;
      if (hit.object === b.auto) return `<b>Autoplay</b> 10 spins · <kbd>A</kbd>`;
      if (hit.object === b.spin) return `<b>Spin</b> for ${BETS[betIdx]} · <kbd>Space</kbd>`;
      return `<b>${theme().name}</b> · click to spin (${BETS[betIdx]}) · <kbd>Space</kbd>`;
    },
    pick(raycaster) {
      // click the SPIN button, the lever, or another cabinet
      const hit = raycaster.intersectObjects(cabs, true)[0];
      if (!hit) return false;
      let o = hit.object, c = null;
      while (o) { if (cabs.includes(o)) { c = o; break; } o = o.parent; }
      if (c && c !== cab()) { if (!spinning) { ci = cabs.indexOf(c); view(); } return true; }
      const b = cab().userData.buttons;
      if (hit.object === b.betUp) this.act('bet+');
      else if (hit.object === b.betDown) this.act('bet-');
      else if (hit.object === b.auto) this.act('auto');
      else spin();
      return true;
    },
    update(dt) {
      clock += dt; tw.update(dt);
      cabs.forEach((c) => c !== cab() || !spinning ? c.userData.idle?.(clock) : null);
    },
    setDeck() {},
    destroy() {
      dead = true; auto = 0;
      tw.finishAll();
      wheelLbl.removeFromParent();
      bank?.dispose();
      cabs.forEach((c) => drawOverlay(c));
      // a spin left mid-animation is refunded
      if (openTicket?.open) economy.settle(openTicket, openTicket.bet, { refund: true, label: 'Left the machine' });
    },
  };
}
