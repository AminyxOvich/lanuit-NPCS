// European roulette on a detailed 3D table: a wooden bowl with a sloped ball track and
// diamonds, a spinning rotor with 37 pockets and chrome frets, a turret, and a real ball
// that circles the track, drops, bounces over the frets and settles in the winning pocket.
// You place chips on the printed layout (click it, or use keys). Chrono runs the wheel.
import * as THREE from 'three';
import { WHEEL_ORDER, colorOf, betKey, payout } from '../games/rouletteMath.js';
import { createHologram } from '../../mascot/hologram.js';
import { BETS, createTweens, chipStack, arcTo, disposeTree, textSprite, canvasTex, ease } from './kit.js';
import { createBankroll } from './bankroll.js';

const N = WHEEL_ORDER.length;
const SEG = (Math.PI * 2) / N;
const COL = { red: '#b3121c', black: '#121212', green: '#0b7a35' };
export const WHEEL_POS = new THREE.Vector3(-1.25, 0, 0);
const TOP = 0.89; // felt height of the code-drawn table
const R = { rim: 0.64, track: 0.55, numbers: 0.41, pocket: 0.31 };

// ---------- layout (canvas 1024 x 512 on a 2.2 m x 1.1 m plane) ----------
const LAY = { w: 2.2, d: 1.1, cx: 0.75 };
export const cells = []; // { key, x, y, w, h, label }
(function buildCells() {
  cells.push({ key: betKey('straight', 0), x: 20, y: 20, w: 70, h: 300, label: '0' });
  for (let c = 0; c < 12; c++) for (let r = 0; r < 3; r++) {
    const n = c * 3 + (3 - r);
    cells.push({ key: betKey('straight', n), x: 90 + c * 68, y: 20 + r * 100, w: 68, h: 100, label: String(n), n });
  }
  [3, 2, 1].forEach((col, r) => cells.push({ key: betKey('column', col), x: 906, y: 20 + r * 100, w: 76, h: 100, label: '2:1' }));
  [1, 2, 3].forEach((d, i) => cells.push({ key: betKey('dozen', d), x: 90 + i * 272, y: 320, w: 272, h: 70, label: ['1st 12', '2nd 12', '3rd 12'][i] }));
  ['low', 'even', 'red', 'black', 'odd', 'high'].forEach((k, i) => cells.push({ key: k, x: 90 + i * 136, y: 390, w: 136, h: 70, label: { low: '1-18', even: 'EVEN', red: '', black: '', odd: 'ODD', high: '19-36' }[k] }));
})();
const cellPos = (cell) => new THREE.Vector3(LAY.cx - LAY.w / 2 + ((cell.x + cell.w / 2) / 1024) * LAY.w, TOP + 0.002, -LAY.d / 2 + ((cell.y + cell.h / 2) / 512) * LAY.d);

function layoutTexture() {
  return canvasTex(1024, 512, (c) => {
    c.clearRect(0, 0, 1024, 512);
    c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.9)';
    for (const cell of cells) {
      if (cell.n) { c.fillStyle = COL[colorOf(cell.n)]; c.fillRect(cell.x + 6, cell.y + 14, cell.w - 12, cell.h - 28); }
      if (cell.label === '0') { c.fillStyle = COL.green; c.fillRect(cell.x, cell.y, cell.w, cell.h); }
      c.strokeRect(cell.x, cell.y, cell.w, cell.h);
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `bold ${cell.n !== undefined || cell.label === '0' ? 34 : 28}px Georgia, serif`;
      if (cell.key === 'red' || cell.key === 'black') {
        c.fillStyle = COL[cell.key]; c.beginPath();
        const mx = cell.x + cell.w / 2, my = cell.y + cell.h / 2;
        c.moveTo(mx, my - 24); c.lineTo(mx + 40, my); c.lineTo(mx, my + 24); c.lineTo(mx - 40, my); c.closePath(); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.9)';
      } else c.fillText(cell.label, cell.x + cell.w / 2, cell.y + cell.h / 2 + 2);
    }
  });
}

function ringTexture(kind) {
  return canvasTex(1024, 1024, (c, w) => {
    const r0 = w / 2;
    c.translate(r0, r0);
    WHEEL_ORDER.forEach((num, i) => {
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r0, i * SEG, (i + 1) * SEG); c.closePath();
      c.fillStyle = COL[colorOf(num)]; c.fill();
      if (kind === 'numbers') {
        c.save(); c.rotate((i + 0.5) * SEG); c.translate(r0 * 0.88, 0); c.rotate(Math.PI / 2);
        c.fillStyle = '#fff'; c.font = 'bold 44px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(num), 0, 0); c.restore();
      }
    });
    c.strokeStyle = '#d9b45a'; c.lineWidth = 4;
    for (let i = 0; i < N; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(i * SEG) * r0, Math.sin(i * SEG) * r0); c.stroke(); }
  });
}

/** The roulette station (replaces the simple table in CasinoRoom). */
export function buildRouletteTable(mats) {
  const g = new THREE.Group();
  const add = (o) => { g.add(o); return o; };
  const base = add(new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.85, 2.1), mats.wood)); base.position.y = 0.425;
  const felt = add(new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.04, 1.9), mats.felt)); felt.position.y = 0.87;
  // padded rail around the felt
  const railM = new THREE.MeshStandardMaterial({ color: 0x2a140c, roughness: 0.5 });
  [[0, 0.98, 4.3, 0.14], [0, -0.98, 4.3, 0.14], [2.12, 0, 0.14, 2.1], [-2.12, 0, 0.14, 2.1]].forEach(([x, z, w, d]) => {
    const r = add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), railM)); r.position.set(x, 0.92, z);
  });
  const lay = add(new THREE.Mesh(new THREE.PlaneGeometry(LAY.w, LAY.d), new THREE.MeshStandardMaterial({ map: layoutTexture(), transparent: true, roughness: 0.9 })));
  lay.rotation.x = -Math.PI / 2; lay.position.set(LAY.cx, TOP + 0.001, 0);
  lay.userData.layout = true;

  // ---- the wheel ----
  const wheel = new THREE.Group(); wheel.position.set(WHEEL_POS.x, TOP, WHEEL_POS.z); add(wheel);
  const bowlProfile = [[0.12, 0], [0.66, 0], [0.68, 0.06], [0.67, 0.15], [0.64, 0.17], [0.61, 0.17], [0.6, 0.155], [0.5, 0.115], [0.475, 0.1], [0.47, 0.05], [0.12, 0.05]].map(([x, y]) => new THREE.Vector2(x, y));
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 96), new THREE.MeshStandardMaterial({ color: 0x4a2812, roughness: 0.32, metalness: 0.15 }));
  bowl.receiveShadow = true; wheel.add(bowl);
  const trackRing = new THREE.Mesh(new THREE.TorusGeometry(0.665, 0.012, 8, 96), mats.chrome); trackRing.rotation.x = Math.PI / 2; trackRing.position.y = 0.165; wheel.add(trackRing);
  for (let k = 0; k < 8; k++) { // diamonds (deflectors) on the ball track
    const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.018), mats.chrome);
    const a = (k / 8) * Math.PI * 2 + 0.2;
    d.position.set(Math.cos(a) * 0.53, 0.118, Math.sin(a) * 0.53); d.scale.set(1, 0.5, 2.2); d.rotation.y = -a;
    wheel.add(d);
  }
  const rotor = new THREE.Group(); wheel.add(rotor);
  const numbers = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.47, N * 2, 1), new THREE.MeshStandardMaterial({ map: ringTexture('numbers'), roughness: 0.35 }));
  numbers.rotation.x = -Math.PI / 2; numbers.position.y = 0.098; rotor.add(numbers);
  const pockets = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.36, N * 2, 1), new THREE.MeshStandardMaterial({ map: ringTexture('pockets'), roughness: 0.5 }));
  pockets.rotation.x = -Math.PI / 2; pockets.position.y = 0.075; rotor.add(pockets);
  const fretGeo = new THREE.BoxGeometry(0.1, 0.022, 0.004);
  for (let i = 0; i < N; i++) {
    const f = new THREE.Mesh(fretGeo, mats.chrome);
    f.position.set(Math.cos(i * SEG) * 0.31, 0.085, Math.sin(i * SEG) * 0.31); f.rotation.y = -i * SEG;
    rotor.add(f);
  }
  const wallM = new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.4, side: THREE.DoubleSide });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.025, 74, 1, true), wallM); wall.position.y = 0.086; rotor.add(wall);
  const cone = new THREE.Mesh(new THREE.LatheGeometry([[0.26, 0.074], [0.2, 0.1], [0.1, 0.13], [0.04, 0.14], [0, 0.141]].map(([x, y]) => new THREE.Vector2(x, y)), 64), new THREE.MeshStandardMaterial({ color: 0x5a3018, roughness: 0.25, metalness: 0.2 }));
  rotor.add(cone);
  const turret = new THREE.Group(); turret.position.y = 0.14; rotor.add(turret);
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.1, 16), mats.chrome); spindle.position.y = 0.05; turret.add(spindle);
  for (let k = 0; k < 4; k++) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 8), mats.chrome);
    arm.rotation.z = Math.PI / 2; arm.rotation.y = (k * Math.PI) / 2; arm.position.y = 0.07; turret.add(arm);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), mats.chrome);
    knob.position.set(Math.cos((k * Math.PI) / 2) * 0.08, 0.07, -Math.sin((k * Math.PI) / 2) * 0.08); turret.add(knob);
  }
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), mats.chrome); top.position.y = 0.11; turret.add(top);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.02, 20, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, emissive: 0x222222 }));
  ball.position.set(R.track, 0.133, 0); wheel.add(ball);

  // number history display at the end of the table
  const post = add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.6, 12), mats.chrome)); post.position.set(1.95, 1.2, -0.85);
  const board = add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.6, 0.04), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3, metalness: 0.5 })));
  board.position.set(1.95, 1.75, -0.85); board.rotation.y = -0.5;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.56), new THREE.MeshBasicMaterial({ map: canvasTex(160, 300, () => {}), toneMapped: false }));
  screen.position.z = 0.021; board.add(screen);

  g.userData.roulette = { wheel, rotor, ball, layout: lay, screen };
  g.userData.spinIdle = (dt) => { if (!g.userData.busy) rotor.rotation.y += dt * 0.6; };
  return g;
}

function drawHistory(screen, hist) {
  screen.material.map.userData.redraw((c, w, h) => {
    c.fillStyle = '#05070c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffd166'; c.font = 'bold 20px system-ui'; c.textAlign = 'center'; c.fillText('LAST NUMBERS', w / 2, 26);
    hist.slice(0, 9).forEach((n, i) => {
      const col = colorOf(n);
      c.fillStyle = COL[col];
      const x = col === 'red' ? 40 : col === 'black' ? 120 : 80;
      c.beginPath(); c.arc(x, 60 + i * 27, 12, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.font = `bold ${i ? 16 : 22}px system-ui`; c.fillText(String(n), x, 66 + i * 27);
    });
  });
}

export function createRoulette3D(ctx) {
  const { room, economy, sfx, ui } = ctx;
  const station = room.stations.roulette;
  const R3 = station.userData.roulette;
  const tw = createTweens();
  const { wheel, rotor, ball, screen } = R3;
  const local = (x, y, z) => station.localToWorld(new THREE.Vector3(x, y, z));

  // Chrono runs the wheel
  const croupier = createHologram({ scale: 1.12, intensity: 2.2, withBase: true });
  croupier.group.position.set(WHEEL_POS.x + 0.15, 0, -1.35);
  croupier.group.userData.keepOnSwap = true;
  station.add(croupier.group);
  croupier.group.lookAt(local(WHEEL_POS.x + 0.6, 0, 1));
  const eye = local(-0.15, 2.15, 1.75);
  croupier.lookAt(eye);
  const chronoBubble = textSprite({ w: 768, h: 128, scale: 0.1 });
  chronoBubble.position.set(WHEEL_POS.x + 0.15, 2.25, -1.35); station.add(chronoBubble);
  let bubbleT = null;
  const talk = (t, s = 2.4) => { chronoBubble.userData.set(t, { color: '#9ff3ff', bg: 'rgba(10,30,40,.85)' }); clearTimeout(bubbleT); bubbleT = setTimeout(() => chronoBubble.userData.set(''), s * 1000); };

  let chipIdx = 0;
  let bets = {}; // key -> amount
  let lastBets = null;
  const stacks = new Map(); // key -> Group
  const history = [];
  let phase = 'bet'; // bet | spin
  let typed = '';
  let dead = false;
  let dolly = null;
  let openTicket = null;
  let clock = 0;
  const totalLbl = textSprite({ scale: 0.06 }); totalLbl.position.set(LAY.cx, TOP + 0.35, 0.62); station.add(totalLbl);
  drawHistory(screen, history);

  const total = () => Object.values(bets).reduce((s, v) => s + v, 0);
  function showStack(key) {
    stacks.get(key) && disposeTree(stacks.get(key));
    stacks.delete(key);
    if (!bets[key]) return;
    const cell = cells.find((c) => c.key === key);
    const st = chipStack(bets[key]); st.position.copy(cellPos(cell)); station.add(st); stacks.set(key, st);
  }
  function syncUi(msg) {
    totalLbl.userData.set(total() ? `TOTAL BET ${total()}` : '', { color: '#ffe6a8' });
    if (msg) ui.status(msg);
    else if (phase === 'bet') ui.status(typed ? `Number ${typed}: press Enter to bet ${BETS[chipIdx]} on it` : total() ? `${Object.keys(bets).length} bet${Object.keys(bets).length > 1 ? 's' : ''} on the layout · Space to spin` : 'Place chips on the layout: click it or use the keys');
    ui.refresh();
  }

  const placed = []; // [key, amount] in the order the chips went down (for undo)
  function place(key) {
    if (phase !== 'bet') return;
    const amt = BETS[chipIdx];
    if (total() + amt > economy.coins()) { ctx.toast('Not enough tokens for that chip', 'bad'); return; }
    bets[key] = (bets[key] || 0) + amt;
    placed.push([key, amt]);
    sfx.chip(); showStack(key);
    const st = stacks.get(key);
    const to = st.position.clone(); st.position.y += 0.15; arcTo(tw, st, to, { dur: 0.2, lift: 0 });
    syncUi();
  }
  function undoLast() {
    if (phase !== 'bet') return;
    // undo the last chip you put down (its own value, whatever chip is selected now)
    let last = placed.pop();
    while (last && !bets[last[0]]) last = placed.pop();
    if (!last) return;
    const [k, amt] = last;
    bets[k] -= amt; if (bets[k] <= 0) delete bets[k];
    showStack(k); sfx.click(); syncUi();
  }
  function clearBets() { if (phase !== 'bet') return; placed.length = 0; Object.keys(bets).forEach((k) => { delete bets[k]; showStack(k); }); syncUi(); }

  async function spin() {
    if (phase !== 'bet') return;
    if (!total() && lastBets) { // rebet
      if (Object.values(lastBets).reduce((s, v) => s + v, 0) > economy.coins()) return ctx.toast('Not enough tokens to repeat the last bets', 'bad');
      bets = { ...lastBets }; placed.push(...Object.entries(bets)); Object.keys(bets).forEach(showStack); syncUi('Same bets again');
      return;
    }
    if (!total()) return ctx.toast('Place a bet first', 'bad');
    const ticket = economy.placeBet('roulette', total());
    if (!ticket) return;
    openTicket = ticket;
    phase = 'spin'; typed = ''; station.userData.busy = true;
    dolly && (disposeTree(dolly), dolly = null);
    croupier.gesture('deal'); talk('No more bets!'); sfx.click();
    syncUi('The ball is rolling…');
    const n = Math.floor(Math.random() * 37);
    const idx = WHEEL_ORDER.indexOf(n);
    const theta = (idx + 0.5) * SEG;
    const T = 6.2;
    const rho0 = rotor.rotation.y;
    const rho = (t) => rho0 + 0.6 * t + 6 * (1 - Math.exp(-t / 2.2)); // rotor speeds up, then slows
    const A = Math.PI * 2 * 5;
    let lastFret = null;
    ball.removeFromParent(); wheel.add(ball);
    await tw.run(T, (_, k) => {
      const t = k * T;
      rotor.rotation.y = rho(t);
      const rel = theta + A * Math.pow(1 - k, 2); // ball angle in the rotor's frame
      // radius & height: track, drop at 62%, bounce over the frets, settle in the pocket
      let r, y;
      if (k < 0.62) { r = R.track; y = 0.133; }
      else if (k < 0.8) { const q = (k - 0.62) / 0.18; r = R.track + (R.numbers - R.track) * ease.inOutCubic(q); y = 0.133 - 0.02 * q + Math.abs(Math.sin(q * Math.PI * 3)) * 0.025 * (1 - q); }
      else { const q = (k - 0.8) / 0.2; r = R.numbers + (R.pocket - R.numbers) * ease.outCubic(q); y = 0.113 - 0.017 * q + Math.abs(Math.sin(q * Math.PI * 4)) * 0.015 * (1 - q); }
      const a = rel - rotor.rotation.y;
      ball.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      if (k > 0.62) { const f = Math.floor(rel / SEG); if (f !== lastFret) { lastFret = f; sfx.tick(); } }
    }, ease.linear);
    if (dead) return;
    // the ball now travels with the rotor
    ball.position.set(Math.cos(theta) * R.pocket, 0.096, Math.sin(theta) * R.pocket);
    rotor.add(ball);
    station.userData.busy = false;
    history.unshift(n); drawHistory(screen, history);
    const col = colorOf(n);
    talk(`${n} ${col === 'green' ? 'green' : col}!`, 3);
    // cinematic: the camera swoops down to the wheel and follows the ball in its pocket
    syncUi(`${n} ${col.toUpperCase()}!`);
    await cinematic(2.8);
    if (dead) return;
    // the dolly marks the winning number on the layout
    const cell = cells.find((c) => c.key === betKey('straight', n));
    dolly = new THREE.Group();
    const dm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.07, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.9, roughness: 0.15, emissive: 0x333333 }));
    dm.position.y = 0.035; dolly.add(dm);
    dolly.position.copy(cellPos(cell)).setY(TOP + 0.4); station.add(dolly);
    await arcTo(tw, dolly, cellPos(cell), { dur: 0.4, lift: 0 });
    const pay = payout(bets, n);
    economy.settle(ticket, pay, { label: `Roulette ${n}` });
    openTicket = null;
    const net = pay - ticket.bet;
    // losing chips go to the croupier, winning bets get paid next to them
    const sweeps = [];
    for (const [k, st] of stacks) {
      const won = payout({ [k]: bets[k] }, n);
      if (!won) sweeps.push(arcTo(tw, st, new THREE.Vector3(WHEEL_POS.x + 0.6, TOP + 0.05, -0.75), { dur: 0.5, lift: 0.08 }).then(() => (st.visible = false)));
      else {
        const p = chipStack(won - bets[k]); p.position.set(WHEEL_POS.x + 0.6, TOP, -0.75); station.add(p);
        sweeps.push(arcTo(tw, p, st.position.clone().add(new THREE.Vector3(0.07, 0, 0)), { dur: 0.6, lift: 0.1 }));
        stacks.set(k + '#won', p);
      }
    }
    await Promise.all(sweeps);
    if (net > 0) { sfx.win(net >= ticket.bet * 10); if (net >= 300) ctx.celebrate(net); }
    else sfx.lose();
    syncUi(`${n} ${col.toUpperCase()} · ${net > 0 ? `you win +${net}` : net === 0 ? 'you get your stake back' : `you lose ${-net}`}`);
    await tw.wait(1.6);
    if (dead) return;
    // everything slides back to you / off the table
    const back = [...stacks.values()].map((st) => (st.visible ? arcTo(tw, st, st.position.clone().add(new THREE.Vector3(0.2, 0, 1.2)), { dur: 0.5, lift: 0.05 }) : Promise.resolve()));
    await Promise.all(back);
    stacks.forEach((st) => disposeTree(st)); stacks.clear();
    lastBets = bets; bets = {}; placed.length = 0;
    phase = 'bet';
    syncUi(`${n} ${col.toUpperCase()} · Space repeats your last bets`);
  }

  let cine = null;
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  function cinematic(seconds) {
    room.flyTo = null; room.seatLook = null; // the camera is ours until the shot ends
    cine = { t: 0, dur: seconds, fromP: room.camera.position.clone(), fromT: room.controls.target.clone() };
    return tw.wait(seconds).then(() => {
      cine = null;
      if (!dead) room.lookFrom?.(eye, local(-0.25, 0.85, -0.12));
    });
  }
  function updateCinematic(dt) {
    if (!cine) return;
    cine.t += dt;
    const k = Math.min(1, cine.t / 0.9), e = 1 - Math.pow(1 - k, 3);
    const bw = ball.getWorldPosition(tmpA);
    const wc = wheel.getWorldPosition(tmpB);
    const dir = bw.clone().sub(wc).setY(0).normalize();
    const shot = wc.clone().addScaledVector(dir, 0.72).add(new THREE.Vector3(0, 0.42, 0));
    room.camera.position.lerpVectors(cine.fromP, shot, e);
    room.controls.target.lerpVectors(cine.fromT, bw, e);
    room.camera.lookAt(room.controls.target);
  }

  function pick(raycaster) {
    if (phase !== 'bet') return false;
    const hit = raycaster.intersectObject(R3.layout, false)[0];
    if (!hit?.uv) return false;
    const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 512;
    const cell = cells.find((c) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h);
    if (cell) place(cell.key);
    return !!cell;
  }

  // GTA-style tooltip over the layout: what the cell is, what it pays, its key
  const OUTSIDE = { red: ['Red', '1:1', 'R'], black: ['Black', '1:1', 'B'], odd: ['Odd', '1:1', 'O'], even: ['Even', '1:1', 'V'], low: ['1 to 18', '1:1', 'L'], high: ['19 to 36', '1:1', 'H'] };
  function hoverInfo(raycaster) {
    const hit = raycaster.intersectObject(R3.layout, false)[0];
    if (!hit?.uv) return raycaster.intersectObject(R3.wheel, true).length ? '<b>The wheel</b> · <kbd>Space</kbd> spins it' : null;
    const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 512;
    const cell = cells.find((c) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h);
    if (!cell) return null;
    const [type, v] = cell.key.split(':');
    let name, pays, key;
    if (type === 'straight') { name = `Number ${v}${+v ? ` (${colorOf(+v)})` : ''}`; pays = '35:1'; key = `${v} then Enter`; }
    else if (type === 'dozen') { name = `${['1st', '2nd', '3rd'][v - 1]} dozen (${(v - 1) * 12 + 1}-${v * 12})`; pays = '2:1'; key = 'ZXC'[v - 1]; }
    else if (type === 'column') { name = `Column ${v}`; pays = '2:1'; key = null; }
    else [name, pays, key] = OUTSIDE[type] || [type, '', null];
    const on = bets[cell.key] ? ` · you have <b>${bets[cell.key]}</b> on it` : '';
    return phase === 'bet'
      ? `<b>${name}</b> · pays ${pays}${on}<br>click: +${BETS[chipIdx]}${key ? ` · key <kbd>${key}</kbd>` : ''}`
      : `<b>${name}</b> · pays ${pays}${on}`;
  }

  room.lookFrom?.(eye, local(-0.25, 0.85, -0.12));
  setTimeout(() => !dead && talk('Place your bets!'), 500);
  syncUi();

  const can = () => phase === 'bet';
  // your tokens as chip stacks beside the layout: click a stack to pick that chip, then click the layout
  const bank = createBankroll(room, {
    values: BETS, amount: () => economy.coins() - (phase === 'bet' ? total() : 0),
    selected: () => (can() ? BETS[chipIdx] : null),
    canPick: () => can(),
    onPick: (v) => { chipIdx = BETS.indexOf(v); syncUi(); },
    verb: (v) => `pick the ${v} chip, then click the layout`,
  });
  room.setBankroll?.(bank, { ndcX: 0.8, ndcY: -0.45 }); // on the felt, below the outside bets, right of the buttons
  return {
    title: 'Roulette',
    hoverInfo,
    controls: () => [
      { id: 'spin', caps: ['Space'], keys: [' '], label: total() || !lastBets ? 'Spin' : 'Rebet', on: can() && (total() > 0 || !!lastBets) },
      { id: 'chip-', caps: ['↓'], keys: ['ArrowDown', '-'], label: 'Chip −', on: can() },
      { id: 'chip+', caps: ['↑'], keys: ['ArrowUp', '+', '='], label: `Chip + (${BETS[chipIdx]})`, on: can() },
      { id: 'red', caps: ['R'], keys: ['r'], label: 'Red', on: can() },
      { id: 'black', caps: ['B'], keys: ['b'], label: 'Black', on: can() },
      { id: 'odd', caps: ['O'], keys: ['o'], label: 'Odd', on: can() },
      { id: 'even', caps: ['V'], keys: ['v'], label: 'Even', on: can() },
      { id: 'low', caps: ['L'], keys: ['l'], label: '1-18', on: can() },
      { id: 'high', caps: ['H'], keys: ['h'], label: '19-36', on: can() },
      { id: 'dozen:1', caps: ['Z', 'X', 'C'], keys: ['z'], label: 'Dozens', on: can() },
      { id: 'dozen:2', keys: ['x'], hidden: true, on: can() },
      { id: 'dozen:3', keys: ['c'], hidden: true, on: can() },
      { id: 'number', caps: ['0-9', 'Enter'], keys: ['Enter'], label: 'Number', on: can() },
      { id: 'undo', caps: ['⌫'], keys: ['Backspace'], label: 'Undo', on: can() && total() > 0 },
      { id: 'clear', caps: ['Del'], keys: ['Delete'], label: 'Clear', on: can() && total() > 0 },
    ],
    act(id) {
      if (id === 'spin') return spin();
      if (id === 'chip-' || id === 'chip+') { chipIdx = Math.max(0, Math.min(BETS.length - 1, chipIdx + (id === 'chip+' ? 1 : -1))); sfx.chip(); return syncUi(); }
      if (id === 'undo') return undoLast();
      if (id === 'clear') return clearBets();
      if (id === 'number') { if (typed !== '') { place(betKey('straight', +typed)); typed = ''; syncUi(); } return; }
      if (id.startsWith('dozen:')) return place(betKey('dozen', +id.split(':')[1]));
      return place(id);
    },
    /** digits typed for a straight-up bet */
    onDigit(d) {
      if (phase !== 'bet') return;
      const next = (typed + d).slice(-2);
      typed = +next <= 36 ? String(+next) : d;
      syncUi();
    },
    pick,
    update(dt) { clock += dt; tw.update(dt); updateCinematic(dt); croupier.update(dt, clock); },
    setDeck() {},
    destroy() {
      dead = true;
      tw.finishAll();
      clearTimeout(bubbleT);
      station.userData.busy = false;
      if (ball.parent !== wheel) { ball.removeFromParent(); wheel.add(ball); }
      ball.position.set(R.track, 0.133, 0);
      if (openTicket?.open) economy.settle(openTicket, openTicket.bet, { refund: true, label: 'Left the table' });
      stacks.forEach((st) => disposeTree(st)); stacks.clear();
      dolly && disposeTree(dolly);
      bank.dispose();
      disposeTree(totalLbl); disposeTree(chronoBubble);
      croupier.dispose?.(); croupier.group.removeFromParent();
    },
  };
}
