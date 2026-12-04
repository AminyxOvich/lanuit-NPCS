// Texas Hold'em hand evaluation (pure, no DOM). Works on 5, 6 or 7 cards ({ value: 2..14, suit }).
// Not the video-poker evaluator (cards.js evaluatePoker is a Jacks-or-Better pay table).
//
//   evalHand(cards) -> { score, cat, name, kickers }   higher score = better hand
//   best5(cards)    -> the 5 cards that make the hand (for highlighting at showdown)
//   equity(hole, board, opponents, iters) -> 0..1 win share vs random hands (Monte Carlo)
import { makeDeck } from './cards.js';

export const CATEGORIES = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
const NAME = { 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine', 10: 'Ten', 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' };
const plural = (v) => (v === 6 ? 'Sixes' : `${NAME[v]}s`);

/** Highest straight in a "has value" lookup (index 2..14), 0 if none. A-2-3-4-5 counts (5 high). */
function straightHigh(has) {
  for (let h = 14; h >= 5; h--) {
    let ok = true;
    for (let k = 0; k < 5; k++) { const v = h - k === 1 ? 14 : h - k; if (!has[v]) { ok = false; break; } }
    if (ok) return h;
  }
  return 0;
}

function describe(cat, t) {
  switch (cat) {
    case 0: return `${NAME[t[0]]} high`;
    case 1: return `Pair of ${plural(t[0])}`;
    case 2: return `Two pair, ${plural(t[0])} and ${plural(t[1])}`;
    case 3: return `Three ${plural(t[0])}`;
    case 4: return `Straight, ${NAME[t[0]]} high`;
    case 5: return `Flush, ${NAME[t[0]]} high`;
    case 6: return `Full house, ${plural(t[0])} over ${plural(t[1])}`;
    case 7: return `Four ${plural(t[0])}`;
    default: return t[0] === 14 ? 'Royal flush' : `Straight flush, ${NAME[t[0]]} high`;
  }
}

function make(cat, t, withName) {
  let score = cat;
  for (let i = 0; i < 5; i++) score = score * 16 + (t[i] || 0);
  return withName ? { score, cat, kickers: t, name: describe(cat, t) } : { score, cat, kickers: t };
}

export function evalHand(cards, withName = true) {
  const cnt = new Array(15).fill(0);
  const bySuit = {};
  for (const c of cards) { cnt[c.value]++; (bySuit[c.suit] ||= []).push(c.value); }

  let flush = null;
  for (const s in bySuit) if (bySuit[s].length >= 5) flush = bySuit[s].sort((a, b) => b - a);
  if (flush) {
    const has = []; flush.forEach((v) => (has[v] = true));
    const sf = straightHigh(has);
    if (sf) return make(8, [sf], withName);
  }

  const groups = [];
  for (let v = 14; v >= 2; v--) if (cnt[v]) groups.push([cnt[v], v]);
  groups.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const kick = (n, ...not) => { const out = []; for (let v = 14; v >= 2 && out.length < n; v--) if (cnt[v] && !not.includes(v)) out.push(v); return out; };

  const [g0, g1] = groups;
  if (g0[0] === 4) return make(7, [g0[1], ...kick(1, g0[1])], withName);
  if (g0[0] === 3 && g1 && g1[0] >= 2) return make(6, [g0[1], g1[1]], withName);
  if (flush) return make(5, flush.slice(0, 5), withName);
  const st = straightHigh(cnt.map((n) => n > 0));
  if (st) return make(4, [st], withName);
  if (g0[0] === 3) return make(3, [g0[1], ...kick(2, g0[1])], withName);
  if (g0[0] === 2 && g1 && g1[0] === 2) return make(2, [g0[1], g1[1], ...kick(1, g0[1], g1[1])], withName);
  if (g0[0] === 2) return make(1, [g0[1], ...kick(3, g0[1])], withName);
  return make(0, kick(5), withName);
}

/** The 5 cards that make the best hand (brute force over the 21 combinations: showdown only). */
export function best5(cards) {
  if (cards.length <= 5) return cards.slice();
  let best = null, bestScore = -1;
  const pick = [];
  const walk = (start) => {
    if (pick.length === 5) {
      const s = evalHand(pick, false).score;
      if (s > bestScore) { bestScore = s; best = pick.slice(); }
      return;
    }
    for (let i = start; i <= cards.length - (5 - pick.length); i++) { pick.push(cards[i]); walk(i + 1); pick.pop(); }
  };
  walk(0);
  return best;
}

const key = (c) => `${c.value}${c.suit}`;

/**
 * Monte Carlo win share for `hole` against `opponents` random hands, given the known board.
 * Only the caller's own cards and the board are excluded from the unknown deck: nobody else's.
 */
export function equity(hole, board, opponents, iters = 250, rng = Math.random) {
  const known = new Set([...hole, ...board].map(key));
  const rest = makeDeck(1).filter((c) => !known.has(key(c)));
  const need = opponents * 2 + (5 - board.length);
  let won = 0;
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < need; i++) { const j = i + Math.floor(rng() * (rest.length - i)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const full = board.concat(rest.slice(opponents * 2, need));
    const mine = evalHand(hole.concat(full), false).score;
    let best = 0, ties = 0;
    for (let o = 0; o < opponents; o++) {
      const s = evalHand([rest[o * 2], rest[o * 2 + 1], ...full], false).score;
      if (s > best) { best = s; ties = 0; } else if (s === best) ties++;
    }
    if (mine > best) won += 1;
    else if (mine === best) won += 1 / (ties + 2);
  }
  return won / iters;
}
