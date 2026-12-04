// Texas Hold'em logic for the 3D poker table: 7-card evaluation, equity by simulation,
// bot decisions and pot splitting. Pure functions (no DOM, no Three.js), tested in Node.
import { makeDeck, shuffle } from '../games/cards.js';

export const CATEGORIES = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];

const enc = (cat, ks) => ks.slice(0, 5).reduce((s, k) => s * 16 + k, cat) * Math.pow(16, 5 - Math.min(5, ks.length));

function straightHigh(valsDesc) {
  const u = [...new Set(valsDesc)];
  if (u.includes(14)) u.push(1); // the wheel: A-2-3-4-5
  for (let i = 0; i + 4 < u.length; i++) if (u[i] - u[i + 4] === 4) return u[i];
  return 0;
}

/** Score a 5-7 card hand: higher is better. Returns { score, cat, name }. */
export function evalHand(cards) {
  const vals = cards.map((c) => c.value).sort((a, b) => b - a);
  const bySuit = {};
  for (const c of cards) (bySuit[c.suit] ||= []).push(c.value);
  const flushVals = Object.values(bySuit).find((v) => v.length >= 5)?.sort((a, b) => b - a);
  if (flushVals) {
    const sf = straightHigh(flushVals);
    if (sf) return out(8, [sf]);
  }
  const counts = {};
  for (const v of vals) counts[v] = (counts[v] || 0) + 1;
  const groups = Object.entries(counts).map(([v, n]) => ({ v: +v, n })).sort((a, b) => b.n - a.n || b.v - a.v);
  const kick = (exclude, n) => vals.filter((v) => !exclude.includes(v)).slice(0, n);
  if (groups[0].n === 4) return out(7, [groups[0].v, ...kick([groups[0].v], 1)]);
  if (groups[0].n === 3 && groups[1]?.n >= 2) return out(6, [groups[0].v, groups[1].v]);
  if (flushVals) return out(5, flushVals.slice(0, 5));
  const st = straightHigh(vals);
  if (st) return out(4, [st]);
  if (groups[0].n === 3) return out(3, [groups[0].v, ...kick([groups[0].v], 2)]);
  if (groups[0].n === 2 && groups[1]?.n === 2) return out(2, [groups[0].v, groups[1].v, ...kick([groups[0].v, groups[1].v], 1)]);
  if (groups[0].n === 2) return out(1, [groups[0].v, ...kick([groups[0].v], 3)]);
  return out(0, vals.slice(0, 5));
  function out(cat, ks) { return { score: enc(cat, ks), cat, name: CATEGORIES[cat] }; }
}

/** Chance to win (ties count half) against `opponents` random hands. */
export function equity(hole, board, opponents, iters = 200, rng = Math.random) {
  const used = new Set([...hole, ...board].map((c) => c.rank + c.suit));
  const rest = makeDeck(1).filter((c) => !used.has(c.rank + c.suit));
  let won = 0;
  for (let it = 0; it < iters; it++) {
    const d = shuffle(rest.slice(), rng);
    let k = 0;
    const full = board.concat(d.slice(k, k + 5 - board.length)); k += 5 - board.length;
    const me = evalHand(hole.concat(full)).score;
    let best = 0, ties = 0;
    for (let o = 0; o < opponents; o++) {
      const s = evalHand([d[k++], d[k++], ...full]).score;
      if (s > best) best = s;
    }
    if (me > best) won += 1;
    else if (me === best) won += 0.5, ties++;
  }
  return won / iters;
}

export const PERSONALITIES = [
  { name: 'Rosa', style: 'cautious', tight: 0.12, aggr: 0.25, bluff: 0.05 },
  { name: 'Max', style: 'aggressive', tight: -0.04, aggr: 0.85, bluff: 0.25 },
  { name: 'Ivy', style: 'tricky', tight: 0.02, aggr: 0.5, bluff: 0.45 },
];

/**
 * A bot's move. s = { eq, toCall, pot, canRaise, street } -> 'fold' | 'check' | 'call' | 'raise'.
 * Returns { move, bluff } so the table can make the bot talk about it.
 */
export function botDecide(p, s, rng = Math.random) {
  const r = rng();
  const strong = 0.72 - p.aggr * 0.12;
  if (s.toCall === 0) {
    if (s.canRaise && s.eq > strong - 0.08) return { move: 'raise', bluff: false };
    if (s.canRaise && s.street > 0 && r < p.bluff * 0.3) return { move: 'raise', bluff: true };
    return { move: 'check', bluff: false };
  }
  const odds = s.toCall / (s.pot + s.toCall);
  if (s.canRaise && s.eq > strong) return { move: 'raise', bluff: false };
  if (s.eq + (r - 0.5) * 0.1 >= odds + p.tight) return { move: 'call', bluff: false };
  if (s.canRaise && r < p.bluff * 0.1) return { move: 'raise', bluff: true };
  return { move: 'fold', bluff: false };
}

/**
 * Split the pot(s). contrib[i] = chips put in by seat i, live[i] = still in the hand,
 * score[i] = hand score (only for live seats). Handles side pots (all-in for less).
 * Returns won[i] (chips each seat receives).
 */
export function awardPots(contrib, live, score) {
  const n = contrib.length;
  const won = new Array(n).fill(0);
  const levels = [...new Set(contrib.filter((c) => c > 0))].sort((a, b) => a - b);
  let prev = 0;
  for (const lv of levels) {
    let pot = 0;
    for (let i = 0; i < n; i++) pot += Math.max(0, Math.min(contrib[i], lv) - prev);
    const eligible = [...Array(n).keys()].filter((i) => live[i] && contrib[i] >= lv);
    if (eligible.length) {
      const best = Math.max(...eligible.map((i) => score[i]));
      const winners = eligible.filter((i) => score[i] === best);
      const share = Math.floor(pot / winners.length);
      winners.forEach((i) => (won[i] += share));
      won[winners[0]] += pot - share * winners.length; // odd chip
    } else {
      // nobody live at this level (folded over-contribution): it goes back to whoever put it in
      for (let i = 0; i < n; i++) won[i] += Math.max(0, Math.min(contrib[i], lv) - prev);
    }
    prev = lv;
  }
  return won;
}

// What the bots say. {name} is replaced by the speaker's target.
export const LINES = {
  raise: ['Raise.', 'Let’s make it interesting.', 'I’ll bump that.', 'Raise. Your move.'],
  bluffRaise: ['Raise. Trust me.', 'Feeling lucky…', 'You won’t like this one.'],
  call: ['Call.', 'I’ll see it.', 'Fine, call.', 'Calling.'],
  check: ['Check.', 'Check.', 'I’ll check.', '*taps the table*'],
  fold: ['Fold.', 'Too rich for me.', 'I’m out.', 'Not this time.'],
  playerRaise: ['Bold move!', 'Ooh, someone’s confident.', 'Are you bluffing?', 'Big hand, huh?'],
  playerFold: ['Smart fold.', 'Scared already?', 'Saving it for later?'],
  playerWins: ['Nice hand.', 'Well played.', 'You got me.', 'Beginner’s luck!'],
  botWins: ['Read you like a book.', 'Thank you very much.', 'That’s poker.', 'Mine!'],
  greet: ['Welcome to the table.', 'Fresh chips, nice.', 'Good luck. You’ll need it.', 'Deal me in.'],
  allIn: ['All in? Wow.', 'All of it?!'],
};
export const say = (kind, rng = Math.random) => { const a = LINES[kind] || ['…']; return a[Math.floor(rng() * a.length)]; };
