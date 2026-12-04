// Blackjack: 6-deck shoe, dealer stands on all 17s, blackjack pays 3:2, double down.
import { makeDeck, shuffle, bjValue, isBlackjack, cardEl } from './cards.js';

const BETS = [10, 20, 50, 100, 200];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function mountBlackjack(root, ctx) {
  let shoe = [];
  let betIdx = 0;
  let ticket = null;
  let player = [], dealer = [];
  let phase = 'bet'; // bet | play | dealer | done
  let destroyed = false;

  root.innerHTML = `
    <div class="blackjack felt">
      <div class="bj-rules">BLACKJACK PAYS 3 TO 2 · DEALER STANDS ON 17</div>
      <div class="hand-area dealer"><div class="hand-label">Dealer <span class="val"></span></div><div class="hand"></div></div>
      <div class="bj-msg"></div>
      <div class="hand-area player"><div class="hand-label">You <span class="val"></span></div><div class="hand"></div></div>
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
      </div>
      <div class="win-readout">Choose your bet and press DEAL</div>
    </div>`;

  const $ = (s) => root.querySelector(s);
  const dealerHand = $('.dealer .hand');
  const playerHand = $('.player .hand');
  const readout = $('.win-readout');

  function draw() {
    if (shoe.length < 52) shoe = shuffle(makeDeck(6));
    return shoe.pop();
  }

  function sync() {
    $('.bet-val b').textContent = ticket ? ticket.bet : BETS[betIdx];
    const act = (a, on) => ($(`[data-act="${a}"]`).disabled = !on);
    act('deal', phase === 'bet' || phase === 'done');
    act('bet-', phase === 'bet' || phase === 'done');
    act('bet+', phase === 'bet' || phase === 'done');
    act('hit', phase === 'play');
    act('stand', phase === 'play');
    act('double', phase === 'play' && player.length === 2 && ctx.economy.coins() >= ticket.bet);
    const pv = bjValue(player);
    $('.player .val').textContent = player.length ? (pv.soft && pv.total < 21 ? `${pv.total - 10}/${pv.total}` : pv.total) : '';
    const shown = phase === 'play' ? dealer.slice(0, 1) : dealer;
    $('.dealer .val').textContent = dealer.length ? bjValue(shown).total + (phase === 'play' ? ' + ?' : '') : '';
  }

  async function give(hand, el, faceDown = false) {
    const c = draw();
    hand.push(c);
    const e = cardEl(c, { faceDown });
    el.appendChild(e);
    ctx.sfx.card();
    sync();
    await wait(260);
    return e;
  }

  let hole = null;
  async function deal() {
    ticket = ctx.economy.placeBet('blackjack', BETS[betIdx]);
    if (!ticket) { ctx.toast('Not enough coins for that bet', 'bad'); return; }
    phase = 'dealing';
    player = []; dealer = [];
    dealerHand.innerHTML = ''; playerHand.innerHTML = '';
    $('.bj-msg').textContent = '';
    readout.textContent = '';
    sync();
    await give(player, playerHand);
    await give(dealer, dealerHand);
    await give(player, playerHand);
    hole = await give(dealer, dealerHand, true);
    if (destroyed) return;
    if (isBlackjack(player) || isBlackjack(dealer)) return finish();
    phase = 'play';
    sync();
  }

  async function hit() {
    if (phase !== 'play') return;
    phase = 'dealing';
    await give(player, playerHand);
    const v = bjValue(player).total;
    if (v > 21) return finish();
    if (v === 21) return dealerTurn();
    phase = 'play';
    sync();
  }

  async function double() {
    if (phase !== 'play' || player.length !== 2) return;
    if (!ctx.economy.raise(ticket, ticket.bet)) { ctx.toast('Not enough coins to double', 'bad'); return; }
    ctx.sfx.chip();
    phase = 'dealing';
    await give(player, playerHand);
    if (bjValue(player).total > 21) return finish();
    dealerTurn();
  }

  async function dealerTurn() {
    phase = 'dealer';
    hole?.classList.remove('face-down');
    ctx.sfx.card();
    sync();
    await wait(450);
    while (bjValue(dealer).total < 17 && !destroyed) await give(dealer, dealerHand);
    finish();
  }

  function finish() {
    if (!ticket || destroyed) return;
    hole?.classList.remove('face-down');
    phase = 'done';
    const p = bjValue(player).total, d = bjValue(dealer).total;
    const pBJ = isBlackjack(player), dBJ = isBlackjack(dealer);
    let pay = 0, msg;
    if (pBJ && dBJ) { pay = ticket.bet; msg = 'Both blackjack: push'; }
    else if (pBJ) { pay = Math.floor(ticket.bet * 2.5); msg = 'BLACKJACK!'; }
    else if (dBJ) { msg = 'Dealer has blackjack'; }
    else if (p > 21) { msg = 'Bust!'; }
    else if (d > 21) { pay = ticket.bet * 2; msg = 'Dealer busts, you win!'; }
    else if (p > d) { pay = ticket.bet * 2; msg = 'You win!'; }
    else if (p === d) { pay = ticket.bet; msg = 'Push'; }
    else { msg = 'Dealer wins'; }
    const out = ctx.economy.settle(ticket, pay, { label: msg });
    $('.bj-msg').textContent = msg;
    $('.bj-msg').className = 'bj-msg ' + (out.net > 0 ? 'good' : out.net < 0 ? 'bad' : '');
    readout.innerHTML = `${out.net > 0 ? `<b>+${pay}</b>` : out.net === 0 ? 'Stake returned' : `−${ticket.bet}`}`;
    if (out.net > 0) { ctx.sfx.win(pBJ); if (pBJ) ctx.celebrate(pay); } else if (out.net < 0) ctx.sfx.lose();
    ticket = null;
    sync();
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    switch (b.dataset.act) {
      case 'deal': deal(); break;
      case 'hit': hit(); break;
      case 'stand': if (phase === 'play') dealerTurn(); break;
      case 'double': double(); break;
      case 'bet-': betIdx = Math.max(0, betIdx - 1); ctx.sfx.chip(); sync(); break;
      case 'bet+': betIdx = Math.min(BETS.length - 1, betIdx + 1); ctx.sfx.chip(); sync(); break;
    }
  }
  function onKey(e) {
    if (e.target.closest?.('input,textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'h') hit(); else if (k === 's' && phase === 'play') dealerTurn(); else if (k === 'd') double();
    else if (e.code === 'Space' && (phase === 'bet' || phase === 'done')) { e.preventDefault(); deal(); }
  }
  root.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  sync();

  return {
    destroy() {
      // leaving mid-hand returns the stake so nobody loses coins by closing the panel
      if (ticket && phase !== 'done') ctx.economy.settle(ticket, ticket.bet, { label: 'Left table: stake returned' });
      destroyed = true;
      root.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
      root.innerHTML = '';
    },
  };
}
