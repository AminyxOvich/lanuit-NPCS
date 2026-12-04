// Video poker, "Jacks or Better" (the descendant of the 1990s draw-poker machines).
// Deal 5, hold any, draw once, paid by the hand's rank.
import { makeDeck, shuffle, evaluatePoker, cardEl, POKER_PAYTABLE } from './cards.js';

const BETS = [10, 20, 50, 100, 200];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function mountPoker(root, ctx) {
  let betIdx = 0;
  let deck = [];
  let hand = [];
  let held = [false, false, false, false, false];
  let phase = 'bet'; // bet | hold | busy
  let ticket = null;
  let destroyed = false;

  root.innerHTML = `
    <div class="poker">
      <table class="paytab"><tbody></tbody></table>
      <div class="vp-hand"></div>
      <div class="vp-hint">Deal, then click cards to HOLD them before you draw.</div>
      <div class="bj-controls">
        <div class="bet-ctrl">
          <button class="btn small" data-act="bet-">−</button>
          <div class="bet-val"><small>BET</small><b></b></div>
          <button class="btn small" data-act="bet+">+</button>
        </div>
        <button class="btn spin" data-act="go">DEAL</button>
      </div>
      <div class="win-readout">Jacks or Better · one draw</div>
    </div>`;

  const $ = (s) => root.querySelector(s);
  const handEl = $('.vp-hand');
  const readout = $('.win-readout');

  function renderPaytable(hit) {
    const b = BETS[betIdx];
    $('.paytab tbody').innerHTML = POKER_PAYTABLE.map((r) =>
      `<tr class="${hit && hit.id === r.id ? 'hit' : ''}"><td>${r.name}</td><td>${(r.pays * b).toLocaleString()}</td></tr>`).join('');
  }

  function renderHand(animate = []) {
    handEl.innerHTML = '';
    hand.forEach((c, i) => {
      const slot = document.createElement('button');
      slot.className = 'vp-slot' + (held[i] ? ' held' : '');
      slot.dataset.idx = i;
      const el = cardEl(c, { delay: animate.includes(i) ? i * 90 : 0 });
      if (animate.includes(i)) el.classList.add('deal-in');
      slot.appendChild(el);
      slot.insertAdjacentHTML('beforeend', '<span class="held-tag">HELD</span>');
      handEl.appendChild(slot);
    });
    if (!hand.length) handEl.innerHTML = Array.from({ length: 5 }, () => `<div class="vp-slot"><div class="card face-down"><div class="card-inner"><div class="card-back"></div></div></div></div>`).join('');
  }

  function sync() {
    $('.bet-val b').textContent = BETS[betIdx];
    $('[data-act="go"]').textContent = phase === 'hold' ? 'DRAW' : 'DEAL';
    $('[data-act="go"]').disabled = phase === 'busy';
    root.querySelectorAll('[data-act^="bet"]').forEach((b) => (b.disabled = phase !== 'bet'));
  }

  async function deal() {
    ticket = ctx.economy.placeBet('poker', BETS[betIdx]);
    if (!ticket) { ctx.toast('Not enough coins for that bet', 'bad'); return; }
    phase = 'busy'; sync();
    deck = shuffle(makeDeck(1));
    hand = deck.splice(0, 5);
    held = [false, false, false, false, false];
    renderHand([0, 1, 2, 3, 4]);
    for (let i = 0; i < 5; i++) { ctx.sfx.card(); await wait(90); }
    const pre = evaluatePoker(hand);
    renderPaytable(pre);
    readout.innerHTML = pre ? `You already have <b>${pre.name}</b>. Hold it!` : 'Pick the cards to keep';
    phase = 'hold'; sync();
  }

  async function drawCards() {
    phase = 'busy'; sync();
    const replaced = [];
    hand = hand.map((c, i) => { if (held[i]) return c; replaced.push(i); return deck.shift(); });
    renderHand(replaced);
    for (const _ of replaced) { ctx.sfx.card(); await wait(90); }
    if (destroyed) return;
    const res = evaluatePoker(hand);
    const pay = res ? res.pays * ticket.bet : 0;
    const out = ctx.economy.settle(ticket, pay, { label: res ? res.name : 'No win' });
    ticket = null;
    renderPaytable(res);
    if (res) {
      readout.innerHTML = `<b>${res.name}</b> pays <b>+${pay}</b>`;
      ctx.sfx.win(res.pays >= 6);
      if (res.pays >= 6) ctx.celebrate(pay);
    } else {
      readout.innerHTML = `No winning hand`;
      ctx.sfx.lose();
    }
    phase = 'bet'; sync();
  }

  function onClick(e) {
    const slot = e.target.closest('.vp-slot');
    if (slot && phase === 'hold' && slot.dataset.idx !== undefined) {
      const i = +slot.dataset.idx;
      held[i] = !held[i];
      slot.classList.toggle('held', held[i]);
      ctx.sfx.click();
      return;
    }
    const b = e.target.closest('button[data-act]');
    if (!b || b.disabled) return;
    if (b.dataset.act === 'go') return phase === 'hold' ? drawCards() : deal();
    if (b.dataset.act === 'bet-') betIdx = Math.max(0, betIdx - 1);
    if (b.dataset.act === 'bet+') betIdx = Math.min(BETS.length - 1, betIdx + 1);
    ctx.sfx.chip(); renderPaytable(); sync();
  }
  function onKey(e) {
    if (e.target.closest?.('input,textarea')) return;
    if (/^[1-5]$/.test(e.key) && phase === 'hold') root.querySelectorAll('.vp-slot')[+e.key - 1]?.click();
    if (e.code === 'Space' && phase !== 'busy') { e.preventDefault(); phase === 'hold' ? drawCards() : deal(); }
  }
  root.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  renderPaytable();
  renderHand();
  sync();

  return {
    destroy() {
      if (ticket) ctx.economy.settle(ticket, ticket.bet, { label: 'Left table: stake returned', refund: true });
      destroyed = true;
      root.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
      root.innerHTML = '';
    },
  };
}
