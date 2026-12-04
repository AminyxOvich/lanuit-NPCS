// Hold'em opponents: three original characters with their own style, bluffs and a TELL.
// Bots only see holdemEngine.viewFor(seat): their own cards, the board and public actions.
// Their hand strength comes from a Monte Carlo estimate against random hands.
//
// Tells are deliberately learnable (the fun of reading opponents):
//   Lucky Lou hums when he bluffs (most of the time).
//   Grandma Rosa pushes up her glasses when she has a monster.
//   Ace Nakamura goes very still, and takes longer, when he is bluffing.
// They also adapt: if you raise a lot, they call you down more often.
import { equity } from './holdemEval.js';

export const PERSONAS = {
  rosa: {
    id: 'rosa', name: 'Grandma Rosa', tag: 'Tight & patient', avatar: '👵',
    loose: 0.04, aggro: 0.35, bluff: 0.04, slow: 0.3,
    tell: { text: 'pushes up her glasses 👓', anim: 'glasses', bluff: 0.05, strong: 0.75, other: 0.04 },
    think: [1000, 1900],
    lines: {
      bet: ['I think I\'ll bet, dear.', 'A little something for the pot.'],
      raise: ['I\'ll raise, sweetie. Nothing personal.', 'Raise. Grandma is feeling lucky.'],
      call: ['I\'ll call, dear.', 'Let\'s see the next card.'],
      check: ['Check, dear.', 'I\'ll knock.'],
      fold: ['Not this one.', 'Too rich for me, darling.'],
      allin: ['All of it. Every last cookie. 🍪'],
      win: ['Thank you, darling. 🍪', 'Patience pays, young one.'],
      showBluff: ['Grandma has tricks too. 😇'],
      bust: ['Oh my. Let me find my purse…'],
    },
  },
  lou: {
    id: 'lou', name: 'Lucky Lou', tag: 'Loose & wild', avatar: '🤠',
    loose: 0.34, aggro: 0.78, bluff: 0.3, slow: 0.04,
    tell: { text: 'hums a little tune 🎵', anim: 'hum', bluff: 0.8, strong: 0.15, other: 0.1 },
    think: [350, 950],
    lines: {
      bet: ['Let\'s make it spicy! 🌶️', 'Bet! Who\'s brave?'],
      raise: ['RAISE! Fortune favours the bold!', 'Can\'t stop, won\'t stop.', 'Up we go!'],
      call: ['I\'ll tag along.', 'Sure, why not?'],
      check: ['Knock knock.', 'Your move, partner.'],
      fold: ['Pfff, fine. Next!', 'These cards hate me.'],
      allin: ['ALL IN, BABY! 🤠'],
      win: ['Yeehaw! 🤠', 'Lucky Lou strikes again!'],
      showBluff: ['Had NOTHING! 😜'],
      bust: ['Bank! Gimme another stack!'],
    },
  },
  ace: {
    id: 'ace', name: 'Ace Nakamura', tag: 'The pro', avatar: '🕶️',
    loose: 0.14, aggro: 0.62, bluff: 0.15, slow: 0.15,
    tell: { text: 'goes very still…', anim: 'still', bluff: 0.6, strong: 0.08, other: 0.06 },
    think: [700, 1500], slowWhenBluff: true,
    lines: {
      bet: ['Bet.'], raise: ['Raise.', '…Raise.'], call: ['Call.'], check: ['Check.'], fold: ['Fold.'],
      allin: ['All in.'], win: ['Expected.', 'Thank you.'], showBluff: ['Sometimes you have to.'],
      bust: ['Rebuy.'],
    },
  },
};

export const pickLine = (persona, kind, rng = Math.random) => {
  const l = persona.lines[kind] || persona.lines.call;
  return l[Math.floor(rng() * l.length)];
};

/**
 * Decide an action.
 * @param view    holdemEngine.viewFor(seat)
 * @param persona one of PERSONAS
 * @param read    what the bots have learned about you: { aggro: 0..1 } (share of your actions that bet/raise)
 * @returns { type, to, bluff, strong, eq, think, tell }
 */
export function decide(view, persona, read = {}, rng = Math.random) {
  const n = Math.max(1, view.opponents);
  const eq = equity(view.hole, view.board, n, view.board.length ? 240 : 160, rng);
  const s = eq * (n + 1);                        // 1 = an average hand at this table
  const potOdds = view.toCall / (view.pot + view.toCall || 1);
  const pre = view.street === 'preflop';
  const youAggro = read.aggro ?? 0.3;
  // calls widen against a player who raises a lot (they suspect you)
  const margin = 0.07 - persona.loose * 0.22 - Math.max(0, youAggro - 0.3) * 0.15 + (pre ? -0.02 : 0);
  const strong = s > 1.95 - persona.aggro * 0.45 || eq > 0.72;
  const bluffChance = persona.bluff * (n === 1 ? 1.5 : n === 2 ? 1 : 0.55) * (pre ? 0.5 : 1);
  const r = rng();

  const sizeTo = (frac) => {
    const raw = view.currentBet + Math.max(view.bb, (view.pot + view.toCall) * frac);
    const to = Math.round(raw / view.bb) * view.bb;
    return Math.max(view.minTo, Math.min(view.maxTo, to));
  };
  let out;
  if (strong && view.canRaise && r < persona.aggro + 0.25 && rng() > persona.slow) {
    const frac = eq > 0.85 && persona.id === 'lou' && rng() < 0.3 ? 9 : 0.5 + rng() * 0.5;
    out = { type: frac > 5 ? 'allin' : 'raise', to: sizeTo(frac) };
  } else if (view.canCheck) {
    if (view.canRaise && r < bluffChance) out = { type: 'raise', to: sizeTo(0.5 + rng() * 0.3), bluff: true };
    else if (view.canRaise && s > 1.3 && rng() < persona.aggro * 0.6) out = { type: 'raise', to: sizeTo(0.5) };
    else out = { type: 'check' };
  } else if (eq - potOdds > margin || (strong && !view.canRaise)) {
    out = { type: 'call' };
  } else if (view.canRaise && !pre && r < bluffChance * 0.5) {
    out = { type: 'raise', to: sizeTo(0.7 + rng() * 0.4), bluff: true };
  } else out = { type: 'fold' };

  // a bluff that turned out to be a decent hand is not a bluff
  out.bluff = !!out.bluff && s < 1.05;
  out.strong = strong;
  out.eq = eq;
  const aggressive = out.type === 'raise' || out.type === 'allin';
  const t = persona.tell;
  out.tell = aggressive && rng() < (out.bluff ? t.bluff : strong ? t.strong : t.other);
  const [lo, hi] = persona.think;
  out.think = lo + rng() * (hi - lo) + (persona.slowWhenBluff && out.bluff ? 1300 : 0) + (view.toCall > view.pot * 0.6 ? 500 : 0);
  return out;
}
