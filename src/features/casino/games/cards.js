// Playing cards: deck, shuffle, poker hand evaluation and DOM rendering.
// Cards are drawn with HTML/CSS (no image assets), so era skins restyle them for free.

export const SUITS = ['♠', '♥', '♦', '♣'];
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

export function makeDeck(decks = 1) {
  const cards = [];
  for (let d = 0; d < decks; d++)
    for (const s of SUITS) for (let r = 0; r < RANKS.length; r++) cards.push({ rank: RANKS[r], value: r + 2, suit: s });
  return cards;
}

export function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const isRed = (c) => c.suit === '♥' || c.suit === '♦';

// ---------- Video poker (Jacks or Better) ----------
export const POKER_PAYTABLE = [
  { id: 'royal', name: 'Royal Flush', pays: 250 },
  { id: 'straightFlush', name: 'Straight Flush', pays: 50 },
  { id: 'quads', name: 'Four of a Kind', pays: 25 },
  { id: 'fullHouse', name: 'Full House', pays: 9 },
  { id: 'flush', name: 'Flush', pays: 6 },
  { id: 'straight', name: 'Straight', pays: 4 },
  { id: 'trips', name: 'Three of a Kind', pays: 3 },
  { id: 'twoPair', name: 'Two Pair', pays: 2 },
  { id: 'jacks', name: 'Jacks or Better', pays: 1 },
];

/** Evaluate a 5-card hand. Returns a paytable row or null. */
export function evaluatePoker(hand) {
  const vals = hand.map((c) => c.value).sort((a, b) => a - b);
  const counts = {};
  for (const v of vals) counts[v] = (counts[v] || 0) + 1;
  const groups = Object.entries(counts)
    .map(([v, n]) => ({ v: +v, n }))
    .sort((a, b) => b.n - a.n || b.v - a.v);
  const flush = hand.every((c) => c.suit === hand[0].suit);
  const unique = groups.length === 5;
  const wheel = unique && vals.join() === '2,3,4,5,14';
  const straight = unique && (vals[4] - vals[0] === 4 || wheel);
  const row = (id) => POKER_PAYTABLE.find((p) => p.id === id);

  if (straight && flush) return vals[0] === 10 ? row('royal') : row('straightFlush');
  if (groups[0].n === 4) return row('quads');
  if (groups[0].n === 3 && groups[1].n === 2) return row('fullHouse');
  if (flush) return row('flush');
  if (straight) return row('straight');
  if (groups[0].n === 3) return row('trips');
  if (groups[0].n === 2 && groups[1].n === 2) return row('twoPair');
  if (groups[0].n === 2 && groups[0].v >= 11) return row('jacks');
  return null;
}

// ---------- Blackjack ----------
export function bjValue(cards) {
  let total = 0, aces = 0;
  for (const c of cards) {
    if (c.rank === 'A') { aces++; total += 11; }
    else if (['K', 'Q', 'J'].includes(c.rank)) total += 10;
    else total += c.value;
  }
  while (total > 21 && aces) { total -= 10; aces--; }
  return { total, soft: aces > 0 };
}

export const isBlackjack = (cards) => cards.length === 2 && bjValue(cards).total === 21;

/** A pair can be split when both cards have the same rank (two aces, two kings...). */
export const canSplit = (cards) => cards.length === 2 && cards[0].rank === cards[1].rank;

/**
 * Settle one hand against the dealer. Returns { payout (stake included), msg, blackjack }.
 * After a split, 21 with two cards is not a natural blackjack (pays 1:1).
 */
export function bjPayout(player, dealer, bet, fromSplit = false) {
  const p = bjValue(player).total, d = bjValue(dealer).total;
  const pBJ = !fromSplit && isBlackjack(player), dBJ = isBlackjack(dealer);
  if (pBJ && dBJ) return { payout: bet, msg: 'Both blackjack: push', blackjack: false };
  if (pBJ) return { payout: Math.floor(bet * 2.5), msg: 'BLACKJACK!', blackjack: true };
  if (dBJ) return { payout: 0, msg: 'Dealer blackjack', blackjack: false };
  if (p > 21) return { payout: 0, msg: 'Bust', blackjack: false };
  if (d > 21) return { payout: bet * 2, msg: 'Dealer busts, you win', blackjack: false };
  if (p > d) return { payout: bet * 2, msg: 'You win', blackjack: false };
  if (p === d) return { payout: bet, msg: 'Push', blackjack: false };
  return { payout: 0, msg: 'Dealer wins', blackjack: false };
}

// ---------- DOM ----------
// Optional image deck: a sprite sheet of 13 columns (2..A) x 5 rows (♠ ♥ ♦ ♣, then the back
// in the first cell). Set per era by casino.js; null = cards drawn with CSS.
let deckUrl = null;
export function setCardDeck(url) { deckUrl = url; }

const sheetPos = (col, row) => `${(col / 12) * 100}% ${(row / 4) * 100}%`;

export function cardEl(card, { faceDown = false, delay = 0 } = {}) {
  const el = document.createElement('div');
  el.className = 'card' + (faceDown ? ' face-down' : '') + (card && isRed(card) ? ' red' : '');
  el.style.animationDelay = `${delay}ms`;
  if (card && deckUrl) {
    el.classList.add('img-deck');
    const front = `background-image:url(${deckUrl});background-position:${sheetPos(card.value - 2, SUITS.indexOf(card.suit))}`;
    const back = `background-image:url(${deckUrl});background-position:${sheetPos(0, 4)}`;
    el.innerHTML = `<div class="card-inner"><div class="card-front" style="${front}" aria-label="${card.rank}${card.suit}"></div><div class="card-back" style="${back}"></div></div>`;
  } else if (card) {
    el.innerHTML = `
      <div class="card-inner">
        <div class="card-front">
          <span class="corner tl">${card.rank}<br>${card.suit}</span>
          <span class="pip">${card.suit}</span>
          <span class="corner br">${card.rank}<br>${card.suit}</span>
        </div>
        <div class="card-back"></div>
      </div>`;
  }
  return el;
}

export function flip(el, faceDown = false) {
  el.classList.toggle('face-down', faceDown);
}
