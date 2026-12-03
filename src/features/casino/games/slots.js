// Slot machine UI: 5 reels x 3 rows, 10 paylines, three original themes.
import {
  THEMES, PAYLINES, REELS, ROWS, spinGrid, evaluate, expandWilds, pickSymbol,
  JACKPOTS, MEGA_SEED, MEGA_CONTRIBUTION, pickJackpot,
} from './slotMath.js';

const BETS = [10, 20, 50, 100, 200];
const POOL_KEY = 'm2046.casino.megaPool';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function symHTML(s) {
  return `<div class="sym ${s.letter ? 'letter' : ''} ${s.wild ? 'wild' : ''} ${s.scatter ? 'scatter' : ''}" data-id="${s.id}">
    <span class="glyph">${s.glyph}</span>${s.label ? `<span class="tag">${s.label}</span>` : ''}</div>`;
}

export function mountSlots(root, ctx, opts = {}) {
  let themeId = opts.theme && THEMES[opts.theme] ? opts.theme : 'savanna';
  let betIdx = 0;
  let spinning = false;
  let auto = 0;
  let turbo = false;
  let destroyed = false;
  let grid = spinGrid(THEMES[themeId]);
  let pool = Number(localStorage.getItem(POOL_KEY)) || MEGA_SEED;

  root.innerHTML = `
    <div class="slots">
      <div class="theme-tabs" role="tablist">
        ${Object.values(THEMES).map((t) => `<button class="tab" data-theme="${t.id}" role="tab">${t.symbols.find((s) => s.id === 'H').glyph} ${t.name}</button>`).join('')}
      </div>
      <div class="slot-cabinet">
        <div class="jackpots"></div>
        <div class="slot-title"></div>
        <div class="reels-wrap">
          <div class="cz-reels">${Array.from({ length: REELS }, (_, i) => `<div class="reel" data-reel="${i}"><div class="strip"></div></div>`).join('')}</div>
          <svg class="paylines" viewBox="0 0 500 300" preserveAspectRatio="none"></svg>
          <div class="feature-banner hidden"></div>
        </div>
        <div class="win-readout">Place your bet and spin</div>
        <div class="slot-controls">
          <div class="bet-ctrl">
            <button class="btn small" data-act="bet-">−</button>
            <div class="bet-val"><small>BET</small><b></b></div>
            <button class="btn small" data-act="bet+">+</button>
          </div>
          <button class="btn spin" data-act="spin">SPIN</button>
          <div class="side-btns">
            <button class="btn small toggle" data-act="auto" title="Spin 10 times">AUTO ×10</button>
            <button class="btn small toggle" data-act="turbo" title="Faster reels">TURBO</button>
            <button class="btn small" data-act="pay">PAYTABLE</button>
          </div>
        </div>
      </div>
      <div class="paytable hidden"></div>
      <div class="jp-wheel hidden"><canvas width="360" height="360"></canvas><div class="jp-result"></div></div>
    </div>`;

  const $ = (s) => root.querySelector(s);
  const reelEls = [...root.querySelectorAll('.reel')];
  const readout = $('.win-readout');
  const banner = $('.feature-banner');
  const svg = $('.paylines');

  function renderStatic() {
    const t = THEMES[themeId];
    root.querySelector('.slots').dataset.theme = themeId;
    root.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.theme === themeId));
    $('.slot-title').innerHTML = `<h3>${t.name}</h3><p>${t.blurb}</p>`;
    $('.bet-val b').textContent = BETS[betIdx];
    reelEls.forEach((el, r) => {
      const strip = el.querySelector('.strip');
      strip.style.transition = 'none';
      strip.style.transform = 'translateY(0)';
      strip.innerHTML = grid[r].map(symHTML).join('');
    });
    renderJackpots();
    renderPaytable();
  }

  function renderJackpots() {
    const el = $('.jackpots');
    if (themeId !== 'savanna') { el.innerHTML = ''; el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const b = BETS[betIdx];
    el.innerHTML = Object.entries(JACKPOTS).map(([id, j]) =>
      `<div class="jp jp-${id}"><small>${j.name.toUpperCase()}</small><b>${id === 'mega' ? Math.floor(pool).toLocaleString() : (j.mult * b).toLocaleString()}</b></div>`).join('');
  }

  function renderPaytable() {
    const t = THEMES[themeId];
    const lb = (BETS[betIdx] / PAYLINES.length) * (t.payScale || 1);
    $('.paytable').innerHTML = `<h4>Paytable (bet ${BETS[betIdx]})</h4><div class="pt-grid">` +
      t.symbols.filter((s) => !s.scatter).map((s) => `<div class="pt-row">${symHTML(s)}<span>3× ${Math.round(s.pays[0] * lb)}</span><span>4× ${Math.round(s.pays[1] * lb)}</span><span>5× ${Math.round(s.pays[2] * lb)}</span></div>`).join('') +
      `</div><p>${symHTML(t.symbols.find((s) => s.scatter))} ${t.blurb}</p><p class="muted">Wins pay left to right on 10 lines. Wild substitutes for all but scatter.</p>`;
  }

  function clearWins() {
    svg.innerHTML = '';
    root.querySelectorAll('.sym.hit').forEach((e) => e.classList.remove('hit'));
  }

  function showWins(res) {
    const colors = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff', '#80ffdb', '#ff9f1c', '#e9ff70', '#ff70a6'];
    res.lineWins.forEach((w) => {
      const pts = PAYLINES[w.line].map((row, reel) => `${reel * 100 + 50},${row * 100 + 50}`).join(' ');
      svg.insertAdjacentHTML('beforeend', `<polyline points="${pts}" stroke="${colors[w.line]}" />`);
      w.cells.forEach(([reel, row]) => reelEls[reel].querySelectorAll('.sym')[row]?.classList.add('hit'));
    });
    res.scatterCells?.forEach(([reel, row]) => res.triggered && reelEls[reel].querySelectorAll('.sym')[row]?.classList.add('hit'));
  }

  async function animateTo(newGrid) {
    const t = THEMES[themeId];
    const extra = turbo ? 8 : 16;
    const proms = reelEls.map((el, r) => new Promise((resolve) => {
      const strip = el.querySelector('.strip');
      const filler = Array.from({ length: extra + r * (turbo ? 2 : 4) }, () => pickSymbol(t));
      const seq = [...newGrid[r], ...filler, ...grid[r]];
      strip.innerHTML = seq.map(symHTML).join('');
      const start = seq.length - ROWS;
      strip.style.transition = 'none';
      strip.style.transform = `translateY(calc(var(--cell) * -${start}))`;
      void strip.offsetHeight; // reflow
      const dur = (turbo ? 350 : 700) + r * (turbo ? 120 : 260);
      strip.style.transition = `transform ${dur}ms cubic-bezier(.15,.8,.25,1.08)`;
      strip.style.transform = 'translateY(0)';
      el.classList.add('blur');
      setTimeout(() => {
        el.classList.remove('blur');
        strip.innerHTML = newGrid[r].map(symHTML).join('');
        strip.style.transition = 'none';
        strip.style.transform = 'translateY(0)';
        ctx.sfx.reelStop(r);
        resolve();
      }, dur);
    }));
    const ticker = setInterval(() => ctx.sfx.tick(), 70);
    await Promise.all(proms);
    clearInterval(ticker);
    grid = newGrid;
  }

  async function doOneSpin(bet) {
    const t = THEMES[themeId];
    const g = spinGrid(t);
    await animateTo(g);
    const expanded = expandWilds(t, g);
    if (expanded.length) {
      expanded.forEach((r) => {
        reelEls[r].querySelector('.strip').innerHTML = g[r].map(symHTML).join('');
        reelEls[r].classList.add('expand');
        setTimeout(() => reelEls[r].classList.remove('expand'), 900);
      });
      ctx.sfx.win(false);
      await wait(500);
    }
    const res = evaluate(t, g, bet);
    showWins(res);
    return res;
  }

  async function runFreeSpins(count, mult, bet) {
    let total = 0;
    for (let i = 1; i <= count && !destroyed; i++) {
      banner.textContent = `FREE SPIN ${i}/${count}${mult > 1 ? `  ·  WINS ×${mult}` : ''}`;
      banner.classList.remove('hidden');
      clearWins();
      await wait(turbo ? 150 : 350);
      const r = await doOneSpin(bet);
      const w = r.total * mult;
      total += w;
      readout.innerHTML = `Free spins total: <b>${Math.round(total)}</b>`;
      if (r.triggered) { count += 3; ctx.toast('+3 free spins!', 'good'); }
      await wait(turbo ? 300 : 700);
    }
    banner.classList.add('hidden');
    return total;
  }

  function drawWheel(canvas, rot, segs) {
    const c = canvas.getContext('2d');
    const R = canvas.width / 2;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.translate(R, R);
    c.rotate(rot);
    const n = segs.length;
    const cols = { mini: '#2ec4b6', minor: '#3a86ff', major: '#ff006e', mega: '#ffbe0b' };
    segs.forEach((id, i) => {
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, R - 8, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2);
      c.fillStyle = cols[id];
      c.fill();
      c.strokeStyle = '#111';
      c.lineWidth = 3;
      c.stroke();
      c.save();
      c.rotate(((i + 0.5) / n) * Math.PI * 2);
      c.fillStyle = '#111';
      c.font = 'bold 20px sans-serif';
      c.textAlign = 'right';
      c.fillText(JACKPOTS[id].name.toUpperCase(), R - 22, 7);
      c.restore();
    });
    c.restore();
    c.beginPath();
    c.arc(R, R, 34, 0, Math.PI * 2);
    c.fillStyle = '#111';
    c.fill();
    c.fillStyle = '#ffbe0b';
    c.font = 'bold 26px sans-serif';
    c.textAlign = 'center';
    c.fillText('🦁', R, R + 9);
    // pointer
    c.beginPath();
    c.moveTo(R - 14, 2); c.lineTo(R + 14, 2); c.lineTo(R, 34); c.closePath();
    c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#111'; c.stroke();
  }

  async function jackpotWheel(bet) {
    const wrap = $('.jp-wheel');
    const canvas = wrap.querySelector('canvas');
    const out = wrap.querySelector('.jp-result');
    const segs = ['mini', 'minor', 'mini', 'major', 'mini', 'minor', 'mini', 'mega', 'mini', 'minor', 'mini', 'major'];
    const win = pickJackpot();
    const candidates = segs.map((s, i) => (s === win ? i : -1)).filter((i) => i >= 0);
    const target = candidates[Math.floor(Math.random() * candidates.length)];
    const n = segs.length;
    // pointer is at top (-PI/2). Segment centre angle = (target+0.5)/n*2PI. Rotate so it lands under the pointer.
    const final = -Math.PI / 2 - ((target + 0.5) / n) * Math.PI * 2 + Math.PI * 2 * 6;
    wrap.classList.remove('hidden');
    out.textContent = 'JACKPOT WHEEL!';
    ctx.sfx.win(true);
    const dur = 4200;
    const t0 = performance.now();
    await new Promise((resolve) => {
      let lastSeg = -1;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - k, 4);
        const rot = final * e;
        drawWheel(canvas, rot, segs);
        const seg = Math.floor(((((-Math.PI / 2 - rot) % (Math.PI * 2)) + Math.PI * 4) % (Math.PI * 2)) / (Math.PI * 2) * n);
        if (seg !== lastSeg) { ctx.sfx.tick(); lastSeg = seg; }
        if (k < 1 && !destroyed) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
    let amount;
    if (win === 'mega') { amount = Math.floor(pool); pool = MEGA_SEED; } else amount = JACKPOTS[win].mult * bet;
    localStorage.setItem(POOL_KEY, String(pool));
    out.innerHTML = `${JACKPOTS[win].name.toUpperCase()} JACKPOT<br><b>+${amount.toLocaleString()}</b>`;
    ctx.sfx.jackpot();
    await wait(1800);
    wrap.classList.add('hidden');
    renderJackpots();
    return { amount, tier: win };
  }

  async function spin() {
    if (spinning || destroyed) return;
    const bet = BETS[betIdx];
    const ticket = ctx.economy.placeBet('slots', bet);
    if (!ticket) { ctx.toast('Not enough coins for that bet', 'bad'); auto = 0; syncButtons(); return; }
    spinning = true;
    syncButtons();
    clearWins();
    ctx.sfx.click();
    readout.textContent = 'Good luck…';
    if (themeId === 'savanna') { pool += bet * MEGA_CONTRIBUTION; localStorage.setItem(POOL_KEY, String(pool)); renderJackpots(); }

    const t = THEMES[themeId];
    const res = await doOneSpin(bet);
    let total = res.total;
    let label = res.lineWins.length ? `${res.lineWins.length} line win${res.lineWins.length > 1 ? 's' : ''}` : '';
    if (res.triggered && !destroyed) {
      await wait(600);
      if (t.feature === 'jackpotWheel') {
        const jp = await jackpotWheel(bet);
        total += jp.amount;
        label = `${JACKPOTS[jp.tier].name} jackpot`;
      } else {
        ctx.toast(t.feature === 'freeSpinsX3' ? '8 FREE SPINS · wins ×3' : '6 FREE SPINS', 'good');
        const fs = await runFreeSpins(t.feature === 'freeSpinsX3' ? 8 : 6, t.feature === 'freeSpinsX3' ? 3 : 1, bet);
        total += fs;
        label = 'Free spins';
      }
    }
    total = Math.round(total);
    const outcome = ctx.economy.settle(ticket, total, { label, theme: themeId });
    if (total > 0) {
      const big = total >= bet * 10;
      readout.innerHTML = `${big ? 'BIG WIN! ' : 'WIN '}<b>+${total}</b>`;
      ctx.sfx.win(big);
      if (big) ctx.celebrate(total);
    } else {
      readout.innerHTML = `No win this time`;
    }
    spinning = false;
    syncButtons();
    if (auto > 0 && !destroyed) {
      auto--;
      syncButtons();
      setTimeout(spin, turbo ? 350 : 800);
    }
  }

  function syncButtons() {
    $('[data-act="spin"]').disabled = spinning;
    $('[data-act="spin"]').textContent = spinning ? '…' : 'SPIN';
    $('[data-act="auto"]').classList.toggle('on', auto > 0);
    $('[data-act="auto"]').textContent = auto > 0 ? `AUTO ${auto}` : 'AUTO ×10';
    $('[data-act="turbo"]').classList.toggle('on', turbo);
    root.querySelectorAll('[data-act^="bet"], .tab').forEach((b) => (b.disabled = spinning));
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.theme) { themeId = b.dataset.theme; grid = spinGrid(THEMES[themeId]); clearWins(); renderStatic(); ctx.sfx.click(); return; }
    switch (b.dataset.act) {
      case 'spin': spin(); break;
      case 'bet-': betIdx = Math.max(0, betIdx - 1); renderStatic(); ctx.sfx.chip(); break;
      case 'bet+': betIdx = Math.min(BETS.length - 1, betIdx + 1); renderStatic(); ctx.sfx.chip(); break;
      case 'auto': auto = auto > 0 ? 0 : 10; syncButtons(); if (auto && !spinning) { auto--; spin(); } break;
      case 'turbo': turbo = !turbo; syncButtons(); break;
      case 'pay': $('.paytable').classList.toggle('hidden'); break;
    }
  }
  function onKey(e) {
    if (e.code === 'Space' && !e.target.closest('input,textarea')) { e.preventDefault(); spin(); }
  }
  root.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  renderStatic();
  syncButtons();

  return {
    destroy() { destroyed = true; auto = 0; root.removeEventListener('click', onClick); window.removeEventListener('keydown', onKey); root.innerHTML = ''; },
    setTheme(id) { if (THEMES[id] && !spinning) { themeId = id; grid = spinGrid(THEMES[id]); renderStatic(); } },
  };
}
