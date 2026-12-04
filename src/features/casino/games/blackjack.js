// Blackjack: 6-deck shoe, dealer stands on all 17s, blackjack pays 3:2,
// double down (first two cards), split one pair into two hands (split aces get one card each).
// Each hand is its own bet, so a split reports two results.
import { makeDeck, shuffle, bjValue, isBlackjack, cardEl, bjPayout, canSplit } from './cards.js';

const BETS = [10, 20, 50, 100, 200];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function mountBlackjack(root, ctx) {
  let shoe = [];
  let betIdx = 0;
  let hands = []; // { cards, ticket, el, done, split, aces }
  let cur = 0;
  let dealer = [];
  let phase = 'bet'; // bet | dealing | play | dealer | done
  let destroyed = false;
  let hole = null;

  root.innerHTML = `
    <div class="blackjack felt">
      <div class="bj-rules">BLACKJACK PAYS 3 TO 2 · DEALER STANDS ON 17 · SPLIT ONE PAIR</div>
      <div class="hand-area dealer"><div class="hand-label">Dealer <span class="val"></span></div><div class="hand"></div></div>
      <div class="bj-msg"></div>
      <div class="hand-area player"><div class="bj-hands"></div></div>
      <div class="bj-controls">
        <div class="bet-ctrl">
          <button class="btn small" data-act="bet-">−</button>
          <div class="bet-val"><small>BET</small><b></b></div>
          <button class="btn small" data-act="bet+">+</button>
        </div>
        <button class="btn spin" data-act="deal">DEAL</button>
        <button class="btn" data-act="hit">HIT</button>
        <button class="btn" data-act="stand">STAND</button>
        <button class="btn" data-act="double">DOUBLE</button>
        <button class="btn" data-act="split">SPLIT</button>
      </div>
      <div class="win-readout">Choose your bet and press DEAL</div>
    </div>`;

  const $ = (s) => root.querySelector(s);
  const dealerHand = $('.dealer .hand');
  const handsEl = $('.bj-hands');
  const readout = $('.win-readout');

  function draw() {
    if (shoe.length < 52) shoe = shuffle(makeDeck(6));
    return shoe.pop();
  }

  const label = (cards) => {
    const v = bjValue(cards);
    return cards.length ? (v.soft && v.total < 21 ? `${v.total - 10}/${v.total}` : v.total) : '';
  };

  function newHandEl(title) {
    const wrap = document.createElement('div');
    wrap.className = 'bj-hand';
    wrap.innerHTML = `<div class="hand-label">${title} <span class="val"></span> <span class="hand-bet"></span></div><div class="hand"></div>`;
    handsEl.appendChild(wrap);
    return wrap;
  }

  function sync() {
    const h = hands[cur];
    $('.bet-val b').textContent = h?.ticket ? hands.reduce((s, x) => s + (x.ticket?.bet || 0), 0) : BETS[betIdx];
    const act = (a, on) => ($(`[data-act="${a}"]`).disabled = !on);
    const betting = phase === 'bet' || phase === 'done';
    act('deal', betting);
    act('bet-', betting);
    act('bet+', betting);
    act('hit', phase === 'play');
    act('stand', phase === 'play');
    act('double', phase === 'play' && h?.cards.length === 2 && ctx.economy.coins() >= h.ticket.bet);
    act('split', phase === 'play' && hands.length === 1 && canSplit(h.cards) && ctx.economy.coins() >= h.ticket.bet);
    hands.forEach((x, i) => {
      x.el.querySelector('.val').textContent = label(x.cards);
      x.el.querySelector('.hand-bet').textContent = x.ticket ? `bet ${x.ticket.bet}` : '';
      x.el.classList.toggle('active', phase === 'play' && i === cur && hands.length > 1);
    });
    const shown = phase === 'play' || phase === 'dealing' ? dealer.slice(0, 1) : dealer;
    $('.dealer .val').textContent = dealer.length ? bjValue(shown).total + (phase === 'play' || phase === 'dealing' ? ' + ?' : '') : '';
  }

  async function give(cards, el, faceDown = false) {
    const c = draw();
    cards.push(c);
    const e = cardEl(c, { faceDown });
    el.appendChild(e);
    ctx.sfx.card();
    sync();
    await wait(260);
    return e;
  }

  async function deal() {
    const ticket = ctx.economy.placeBet('blackjack', BETS[betIdx]);
    if (!ticket) { ctx.toast('Not enough tokens for that bet', 'bad'); return; }
    phase = 'dealing';
    dealer = []; dealerHand.innerHTML = ''; handsEl.innerHTML = '';
    hands = [{ cards: [], ticket, el: newHandEl('You'), done: false, split: false }];
    cur = 0;
    $('.bj-msg').textContent = '';
    $('.bj-msg').className = 'bj-msg';
    readout.textContent = '';
    const hEl = hands[0].el.querySelector('.hand');
    await give(hands[0].cards, hEl);
    await give(dealer, dealerHand);
    await give(hands[0].cards, hEl);
    hole = await give(dealer, dealerHand, true);
    if (destroyed) return;
    if (isBlackjack(hands[0].cards) || isBlackjack(dealer)) return finish();
    phase = 'play';
    sync();
  }

  async function nextHand() {
    hands[cur].done = true;
    if (cur < hands.length - 1) {
      cur++;
      phase = 'dealing';
      if (hands[cur].cards.length < 2) await give(hands[cur].cards, hands[cur].el.querySelector('.hand'));
      if (hands[cur].aces || bjValue(hands[cur].cards).total === 21) return nextHand();
      phase = 'play';
      sync();
      return;
    }
    dealerTurn();
  }

  async function hit() {
    if (phase !== 'play') return;
    phase = 'dealing';
    const h = hands[cur];
    await give(h.cards, h.el.querySelector('.hand'));
    const v = bjValue(h.cards).total;
    if (v >= 21) return nextHand();
    phase = 'play';
    sync();
  }

  async function double() {
    const h = hands[cur];
    if (phase !== 'play' || h.cards.length !== 2) return;
    if (!ctx.economy.raise(h.ticket, h.ticket.bet)) { ctx.toast('Not enough tokens to double', 'bad'); return; }
    ctx.sfx.chip();
    phase = 'dealing';
    await give(h.cards, h.el.querySelector('.hand'));
    nextHand();
  }

  async function split() {
    const h = hands[0];
    if (phase !== 'play' || hands.length !== 1 || !canSplit(h.cards)) return;
    const t2 = ctx.economy.placeBet('blackjack', h.ticket.bet);
    if (!t2) { ctx.toast('Not enough tokens to split', 'bad'); return; }
    ctx.sfx.chip();
    phase = 'dealing';
    const aces = h.cards[0].rank === 'A';
    const moved = h.cards.pop();
    h.el.querySelector('.hand').lastElementChild?.remove();
    h.el.querySelector('.hand-label').firstChild.textContent = 'Hand 1 ';
    h.split = true; h.aces = aces;
    const h2 = { cards: [moved], ticket: t2, el: newHandEl('Hand 2'), done: false, split: true, aces };
    h2.el.querySelector('.hand').appendChild(cardEl(moved));
    hands.push(h2);
    sync();
    await give(h.cards, h.el.querySelector('.hand'));
    if (aces || bjValue(h.cards).total === 21) return nextHand();
    phase = 'play';
    sync();
  }

  async function dealerTurn() {
    phase = 'dealer';
    hole?.classList.remove('face-down');
    ctx.sfx.card();
    sync();
    await wait(450);
    // the dealer only draws if at least one hand is still alive
    const alive = hands.some((h) => bjValue(h.cards).total <= 21);
    while (alive && bjValue(dealer).total < 17 && !destroyed) await give(dealer, dealerHand);
    finish();
  }

  function finish() {
    if (destroyed || !hands.length || hands.every((h) => !h.ticket)) return;
    hole?.classList.remove('face-down');
    phase = 'done';
    let totalNet = 0, totalPay = 0, anyBJ = false;
    const msgs = [];
    hands.forEach((h, i) => {
      const { payout, msg, blackjack } = bjPayout(h.cards, dealer, h.ticket.bet, h.split);
      const out = ctx.economy.settle(h.ticket, payout, { label: msg });
      h.ticket = null;
      totalNet += out.net; totalPay += payout; anyBJ ||= blackjack;
      msgs.push(hands.length > 1 ? `Hand ${i + 1}: ${msg}` : msg);
      h.el.classList.add(out.net > 0 ? 'won' : out.net < 0 ? 'lost' : 'push');
    });
    $('.bj-msg').textContent = msgs.join(' · ');
    $('.bj-msg').className = 'bj-msg ' + (totalNet > 0 ? 'good' : totalNet < 0 ? 'bad' : '');
    readout.innerHTML = totalNet > 0 ? `<b>+${totalNet}</b> net` : totalNet === 0 ? 'Stake returned' : `−${-totalNet}`;
    if (totalNet > 0) { ctx.sfx.win(anyBJ); if (anyBJ) ctx.celebrate(totalPay); } else if (totalNet < 0) ctx.sfx.lose();
    sync();
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    switch (b.dataset.act) {
      case 'deal': deal(); break;
      case 'hit': hit(); break;
      case 'stand': if (phase === 'play') { phase = 'dealing'; nextHand(); } break;
      case 'double': double(); break;
      case 'split': split(); break;
      case 'bet-': betIdx = Math.max(0, betIdx - 1); ctx.sfx.chip(); sync(); break;
      case 'bet+': betIdx = Math.min(BETS.length - 1, betIdx + 1); ctx.sfx.chip(); sync(); break;
    }
  }
  function onKey(e) {
    if (e.target.closest?.('input,textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'h') hit();
    else if (k === 's' && phase === 'play') { phase = 'dealing'; nextHand(); }
    else if (k === 'd') double();
    else if (k === 'p') split();
    else if (e.code === 'Space' && (phase === 'bet' || phase === 'done')) { e.preventDefault(); deal(); }
  }
  root.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  sync();

  return {
    destroy() {
      // leaving mid-hand returns every open stake so nobody loses tokens by closing the panel
      for (const h of hands) if (h.ticket) ctx.economy.settle(h.ticket, h.ticket.bet, { label: 'Left table: stake returned', refund: true });
      destroyed = true;
      root.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
      root.innerHTML = '';
    },
  };
}
