// European roulette UI: canvas wheel + clickable betting board.
import { WHEEL_ORDER, colorOf, betKey, parseKey, payout, spinNumber, BET_TYPES } from './rouletteMath.js';

const CHIPS = [10, 20, 50, 100, 200];
const LABELS = { red: 'RED', black: 'BLACK', odd: 'ODD', even: 'EVEN', low: '1–18', high: '19–36' };

export function mountRoulette(root, ctx) {
  let chip = 10;
  let bets = {};
  let history = [];
  let lastBets = null;
  let spinning = false;
  let destroyed = false;
  let wheelAngle = 0;
  let ball = null; // {angle, radius}
  let raf = 0;
  let winning = null;
  let ballRel = 0; // ball angle relative to the wheel once it has landed

  const numCell = (n) => `<button class="rcell num ${colorOf(n)}" data-bet="${betKey('straight', n)}">${n}<i class="chips"></i></button>`;
  let grid = '';
  for (let row = 3; row >= 1; row--) for (let col = 0; col < 12; col++) grid += numCell(col * 3 + row);

  root.innerHTML = `
    <div class="roulette">
      <div class="wheel-side">
        <canvas class="wheel" width="420" height="420"></canvas>
        <div class="history"></div>
      </div>
      <div class="board-side">
        <div class="board">
          <button class="rcell num green zero" data-bet="${betKey('straight', 0)}">0<i class="chips"></i></button>
          <div class="nums">${grid}</div>
          <div class="cols">${[3, 2, 1].map((c) => `<button class="rcell out" data-bet="${betKey('column', c)}">2:1<i class="chips"></i></button>`).join('')}</div>
          <div class="dozens">${[1, 2, 3].map((d) => `<button class="rcell out" data-bet="${betKey('dozen', d)}">${d === 1 ? '1st' : d === 2 ? '2nd' : '3rd'} 12<i class="chips"></i></button>`).join('')}</div>
          <div class="outs">${['low', 'even', 'red', 'black', 'odd', 'high'].map((k) => `<button class="rcell out ${k === 'red' || k === 'black' ? k : ''}" data-bet="${k}">${k === 'red' ? '◆' : k === 'black' ? '◆' : LABELS[k]}<i class="chips"></i></button>`).join('')}</div>
        </div>
        <div class="chip-rack">${CHIPS.map((c) => `<button class="cz-chip c${c}" data-chip="${c}">${c}</button>`).join('')}</div>
        <div class="r-controls">
          <div class="r-total">Total bet: <b>0</b></div>
          <button class="btn small" data-act="undo">UNDO</button>
          <button class="btn small" data-act="clear">CLEAR</button>
          <button class="btn small" data-act="rebet">REBET</button>
          <button class="btn spin" data-act="spin">SPIN</button>
        </div>
        <div class="win-readout">Click the board to place chips. Right-click removes.</div>
      </div>
    </div>`;

  const $ = (s) => root.querySelector(s);
  const canvas = $('.wheel');
  const c2d = canvas.getContext('2d');
  const readout = $('.win-readout');
  const placed = []; // stack for undo

  function css(name) { return getComputedStyle(root).getPropertyValue(name).trim() || '#c9a14a'; }

  function drawWheel() {
    const W = canvas.width, R = W / 2;
    const n = WHEEL_ORDER.length, seg = (Math.PI * 2) / n;
    const accent = css('--c-accent');
    c2d.clearRect(0, 0, W, W);
    c2d.save();
    c2d.translate(R, R);
    // outer rim
    c2d.beginPath(); c2d.arc(0, 0, R - 4, 0, Math.PI * 2); c2d.fillStyle = '#2a1a10'; c2d.fill();
    c2d.lineWidth = 6; c2d.strokeStyle = accent; c2d.stroke();
    c2d.beginPath(); c2d.arc(0, 0, R - 30, 0, Math.PI * 2); c2d.fillStyle = '#16100a'; c2d.fill();
    c2d.rotate(wheelAngle);
    WHEEL_ORDER.forEach((num, i) => {
      const a0 = i * seg - seg / 2, a1 = a0 + seg;
      c2d.beginPath(); c2d.moveTo(0, 0); c2d.arc(0, 0, R - 34, a0, a1); c2d.closePath();
      const col = colorOf(num);
      c2d.fillStyle = col === 'red' ? '#c1121f' : col === 'black' ? '#111' : '#0a8a3a';
      if (winning === num && !spinning) c2d.fillStyle = '#ffe066';
      c2d.fill();
      c2d.strokeStyle = accent; c2d.lineWidth = 1.2; c2d.stroke();
      c2d.save();
      c2d.rotate(i * seg);
      c2d.translate(R - 50, 0);
      c2d.rotate(Math.PI / 2);
      c2d.fillStyle = winning === num && !spinning ? '#111' : '#fff';
      c2d.font = 'bold 14px sans-serif'; c2d.textAlign = 'center'; c2d.textBaseline = 'middle';
      c2d.fillText(String(num), 0, 0);
      c2d.restore();
    });
    // inner cone
    c2d.beginPath(); c2d.arc(0, 0, R - 72, 0, Math.PI * 2);
    const g = c2d.createRadialGradient(0, 0, 10, 0, 0, R - 72);
    g.addColorStop(0, accent); g.addColorStop(1, '#3b2614');
    c2d.fillStyle = g; c2d.fill();
    for (let k = 0; k < 4; k++) {
      c2d.save(); c2d.rotate((k * Math.PI) / 2);
      c2d.fillStyle = accent; c2d.fillRect(-4, -R + 80, 8, R - 100); c2d.restore();
    }
    c2d.restore();
    if (ball) {
      const x = R + Math.cos(ball.angle) * ball.radius, y = R + Math.sin(ball.angle) * ball.radius;
      c2d.beginPath(); c2d.arc(x, y, 8, 0, Math.PI * 2);
      const bg = c2d.createRadialGradient(x - 3, y - 3, 1, x, y, 8);
      bg.addColorStop(0, '#fff'); bg.addColorStop(1, '#9aa');
      c2d.fillStyle = bg; c2d.fill();
    }
  }

  function idle() {
    if (destroyed) return;
    if (!spinning) {
      wheelAngle += 0.002;
      if (ball && winning !== null) ball.angle = wheelAngle + ballRel;
      drawWheel();
    }
    raf = requestAnimationFrame(idle);
  }

  function total() { return Object.values(bets).reduce((s, v) => s + v, 0); }

  function renderChips() {
    root.querySelectorAll('[data-bet]').forEach((b) => {
      const v = bets[b.dataset.bet];
      const i = b.querySelector('.chips');
      i.textContent = v ? v : '';
      i.classList.toggle('on', !!v);
    });
    $('.r-total b').textContent = total();
    root.querySelectorAll('.cz-chip').forEach((b) => b.classList.toggle('active', +b.dataset.chip === chip));
  }

  function renderHistory() {
    $('.history').innerHTML = history.slice(0, 12).map((n) => `<span class="h ${colorOf(n)}">${n}</span>`).join('');
  }

  function addBet(key, amount) {
    if (spinning) return;
    if (total() + amount > ctx.economy.coins()) { ctx.toast('Not enough coins', 'bad'); return; }
    bets[key] = (bets[key] || 0) + amount;
    placed.push([key, amount]);
    ctx.sfx.chip();
    renderChips();
  }
  function removeBet(key) {
    if (spinning || !bets[key]) return;
    bets[key] = Math.max(0, bets[key] - chip);
    if (!bets[key]) delete bets[key];
    renderChips();
  }

  async function spin() {
    if (spinning) return;
    const stake = total();
    if (!stake) { ctx.toast('Place a bet first', 'bad'); return; }
    if (stake < ctx.economy.rules.minBet) { ctx.toast(`Minimum bet is ${ctx.economy.rules.minBet}`, 'bad'); return; }
    const ticket = ctx.economy.placeBet('roulette', stake);
    if (!ticket) return;
    spinning = true;
    winning = null;
    lastBets = { ...bets };
    root.querySelectorAll('.rcell.win').forEach((e) => e.classList.remove('win'));
    readout.textContent = 'No more bets!';
    ctx.sfx.click();

    const result = spinNumber();
    const idx = WHEEL_ORDER.indexOf(result);
    const seg = (Math.PI * 2) / WHEEL_ORDER.length;
    const R = canvas.width / 2;
    const dur = 5200;
    const w0 = wheelAngle, wTurn = Math.PI * 2 * 2.5;
    const relTarget = idx * seg; // ball relative to wheel at the end
    const relStart = relTarget + Math.PI * 2 * 7 + Math.random() * Math.PI;
    const t0 = performance.now();
    let lastPocket = -1;
    await new Promise((resolve) => {
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - k, 3);
        wheelAngle = w0 + wTurn * e;
        const rel = relStart + (relTarget - relStart) * (1 - Math.pow(1 - k, 2.2));
        const drop = Math.max(0, (k - 0.6) / 0.4);
        const bounce = k > 0.6 && k < 0.9 ? Math.abs(Math.sin(k * 60)) * 6 * (1 - drop) : 0;
        ball = { angle: wheelAngle + rel, radius: (R - 20) - drop * 40 + bounce };
        const pocket = Math.floor(((rel % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / seg);
        if (pocket !== lastPocket && k > 0.6) { ctx.sfx.tick(); lastPocket = pocket; }
        drawWheel();
        if (k < 1 && !destroyed) requestAnimationFrame(step); else resolve();
      };
      cancelAnimationFrame(raf);
      requestAnimationFrame(step);
    });
    if (destroyed) return;
    winning = result;
    ballRel = relTarget;
    spinning = false;
    idle();

    history.unshift(result);
    renderHistory();
    const pay = payout(bets, result);
    const winners = Object.keys(bets).filter((k) => { const { type, value } = parseKey(k); return BET_TYPES[type].wins(result, value); });
    winners.forEach((k) => root.querySelector(`[data-bet="${k}"]`)?.classList.add('win'));
    root.querySelector(`[data-bet="${betKey('straight', result)}"]`)?.classList.add('win');
    const out = ctx.economy.settle(ticket, pay, { label: `${result} ${colorOf(result)}` });
    if (pay > 0) {
      readout.innerHTML = `<span class="ball-num ${colorOf(result)}">${result}</span> WIN <b>+${pay}</b>`;
      ctx.sfx.win(pay >= stake * 5);
      if (pay >= stake * 5) ctx.celebrate(pay);
    } else {
      readout.innerHTML = `<span class="ball-num ${colorOf(result)}">${result}</span> House wins`;
      ctx.sfx.lose();
    }
    bets = {};
    placed.length = 0;
    renderChips();
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.bet) return addBet(b.dataset.bet, chip);
    if (b.dataset.chip) { chip = +b.dataset.chip; ctx.sfx.chip(); return renderChips(); }
    switch (b.dataset.act) {
      case 'spin': spin(); break;
      case 'clear': if (!spinning) { bets = {}; placed.length = 0; renderChips(); } break;
      case 'undo': if (!spinning && placed.length) { const [k, a] = placed.pop(); bets[k] -= a; if (bets[k] <= 0) delete bets[k]; renderChips(); } break;
      case 'rebet':
        if (!spinning && lastBets) {
          const need = Object.values(lastBets).reduce((s, v) => s + v, 0);
          if (need > ctx.economy.coins()) { ctx.toast('Not enough coins to rebet', 'bad'); break; }
          bets = { ...lastBets }; renderChips(); ctx.sfx.chip();
        }
        break;
    }
  }
  function onContext(e) {
    const b = e.target.closest('[data-bet]');
    if (b) { e.preventDefault(); removeBet(b.dataset.bet); }
  }
  root.addEventListener('click', onClick);
  root.addEventListener('contextmenu', onContext);
  renderChips();
  idle();

  return {
    destroy() { destroyed = true; cancelAnimationFrame(raf); root.removeEventListener('click', onClick); root.removeEventListener('contextmenu', onContext); root.innerHTML = ''; },
  };
}
