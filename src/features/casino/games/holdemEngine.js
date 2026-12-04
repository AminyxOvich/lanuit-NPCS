// Texas Hold'em table rules (pure, no DOM, no timers): blinds, betting rounds, all-ins,
// side pots, showdown. The UI (holdem.js) drives it; bots (holdemBots.js) only get viewFor().
//
//   const t = createHoldem({ players: [{ id, name, stack, human }], sb: 1, bb: 2 });
//   t.startHand()            -> events
//   t.legal(seat)            -> { toCall, canCheck, canRaise, minTo, maxTo }
//   t.act(seat, { type: 'fold'|'check'|'call'|'raise'|'allin', to })  -> events
//   t.state                  -> read-only view of the table (do not mutate)
// Events: { type: 'blinds'|'deal'|'action'|'street'|'showdown'|'handEnd', ... }
import { makeDeck, shuffle } from './cards.js';
import { evalHand, best5 } from './holdemEval.js';

export function createHoldem({ players, sb, bb, rng = Math.random }) {
  const P = players.map((p, seat) => ({
    seat, id: p.id, name: p.name, human: !!p.human, stack: p.stack,
    hole: [], bet: 0, total: 0, folded: true, allIn: false, acted: false, out: p.stack <= 0,
  }));
  const S = { players: P, button: -1, board: [], deck: [], street: 'idle', toAct: -1, currentBet: 0, minRaise: bb, sb, bb, handNo: 0, history: [] };

  const inHand = (p) => !p.out && !p.folded;
  const canAct = (p) => inHand(p) && !p.allIn;
  const next = (from, pred) => {
    for (let k = 1; k <= P.length; k++) { const p = P[(from + k + P.length) % P.length]; if (pred(p)) return p.seat; }
    return -1;
  };
  const pot = () => P.reduce((s, p) => s + p.total, 0);
  const put = (p, amount) => {
    const a = Math.max(0, Math.min(amount, p.stack));
    p.stack -= a; p.bet += a; p.total += a;
    if (p.stack === 0) p.allIn = true;
    return a;
  };

  function startHand() {
    P.forEach((p) => {
      if (p.stack <= 0) p.out = true;
      Object.assign(p, { hole: [], bet: 0, total: 0, folded: p.out, allIn: false, acted: false });
    });
    const live = P.filter((p) => !p.out);
    if (live.length < 2) return [{ type: 'tableOver', winner: live[0]?.seat ?? -1 }];
    S.handNo++; S.board = []; S.history = []; S.street = 'preflop';
    S.button = next(S.button, (p) => !p.out);
    const headsUp = live.length === 2;
    const sbSeat = headsUp ? S.button : next(S.button, (p) => !p.out);
    const bbSeat = next(sbSeat, (p) => !p.out);
    const ev = [];
    const sbPaid = put(P[sbSeat], S.sb), bbPaid = put(P[bbSeat], S.bb);
    ev.push({ type: 'blinds', sbSeat, bbSeat, sb: sbPaid, bb: bbPaid, button: S.button });
    S.currentBet = Math.max(P[sbSeat].bet, P[bbSeat].bet);
    S.minRaise = S.bb;
    S.deck = shuffle(makeDeck(1), rng);
    for (let r = 0; r < 2; r++) for (let k = 1; k <= P.length; k++) {
      const p = P[(S.button + k) % P.length];
      if (!p.out) p.hole.push(S.deck.pop());
    }
    ev.push({ type: 'deal' });
    S.toAct = next(bbSeat, canAct);
    return ev.concat(maybeAdvance(true));
  }

  function legal(seat) {
    const p = P[seat];
    const toCall = Math.min(Math.max(0, S.currentBet - p.bet), p.stack);
    const maxTo = p.bet + p.stack;
    const canRaise = !p.acted && maxTo > S.currentBet && P.some((o) => o !== p && canAct(o));
    const minTo = Math.min(S.currentBet + S.minRaise, maxTo);
    return { toCall, canCheck: toCall === 0, canRaise, minTo, maxTo, pot: pot(), currentBet: S.currentBet, stack: p.stack };
  }

  function act(seat, a) {
    if (S.street === 'idle' || S.street === 'done' || seat !== S.toAct) return [];
    const p = P[seat], L = legal(seat);
    let type = a.type;
    if (type === 'check' && !L.canCheck) type = 'call';
    if ((type === 'raise' || type === 'allin') && !L.canRaise) type = L.canCheck ? 'check' : 'call';
    if (type === 'call' && L.canCheck) type = 'check';
    const ev = { type: 'action', seat, kind: type, added: 0, to: p.bet };
    if (type === 'fold') p.folded = true;
    else if (type === 'call') { ev.added = put(p, L.toCall); }
    else if (type === 'raise' || type === 'allin') {
      const to = type === 'allin' ? L.maxTo : Math.max(L.minTo, Math.min(L.maxTo, Math.round(a.to || 0)));
      const size = to - S.currentBet;
      ev.added = put(p, to - p.bet);
      if (size >= S.minRaise) { S.minRaise = size; P.forEach((o) => { if (o !== p) o.acted = false; }); }
      S.currentBet = Math.max(S.currentBet, p.bet);
      ev.kind = p.allIn ? 'allin' : S.history.some((h) => h.street === S.street && (h.kind === 'raise' || h.kind === 'allin' || h.kind === 'bet')) || S.street === 'preflop' ? 'raise' : 'bet';
    }
    p.acted = true;
    ev.to = p.bet; ev.allIn = p.allIn; ev.street = S.street;
    S.history.push({ seat, kind: ev.kind, to: ev.to, street: S.street });
    return [ev, ...maybeAdvance()];
  }

  function maybeAdvance(keepTurn = false) {
    const ev = [];
    const contenders = P.filter(inHand);
    if (contenders.length === 1) return finish(contenders, false);
    const actors = P.filter(canAct);
    const done = actors.length === 0
      || (actors.length === 1 && actors[0].bet >= S.currentBet && (actors[0].acted || contenders.every((c) => c === actors[0] || c.allIn)))
      || actors.every((p) => p.acted && p.bet === S.currentBet);
    if (!done) { if (!keepTurn || S.toAct < 0) S.toAct = next(S.toAct, (p) => canAct(p) && (!p.acted || p.bet < S.currentBet)); return ev; }

    // betting round over: next street (or run the board out when nobody can bet any more)
    P.forEach((p) => { p.bet = 0; p.acted = false; });
    S.currentBet = 0; S.minRaise = S.bb;
    if (S.street === 'river') return ev.concat(finish(contenders, true));
    const deal = (n) => { S.deck.pop(); const cards = S.deck.splice(-n, n); S.board.push(...cards); return cards; };
    const order = { preflop: ['flop', 3], flop: ['turn', 1], turn: ['river', 1] };
    const [street, n] = order[S.street];
    S.street = street;
    ev.push({ type: 'street', street, cards: deal(n), board: S.board.slice() });
    if (P.filter(canAct).length <= 1) { S.toAct = -1; return ev.concat(maybeAdvance()); }
    S.toAct = next(S.button, canAct);
    return ev;
  }

  function finish(contenders, showdown) {
    S.toAct = -1;
    const ev = [];
    const hands = {};
    if (showdown) {
      contenders.forEach((p) => {
        const cards = p.hole.concat(S.board);
        hands[p.seat] = { ...evalHand(cards), best: best5(cards), hole: p.hole.slice() };
      });
    }
    // pots by contribution level; folded chips stay in, folded players cannot win
    const levels = [...new Set(P.map((p) => p.total).filter((t) => t > 0))].sort((a, b) => a - b);
    const pots = [];
    let prev = 0;
    for (const lv of levels) {
      const amount = P.reduce((s, p) => s + Math.min(p.total, lv) - Math.min(p.total, prev), 0);
      const eligible = contenders.filter((p) => p.total >= lv).map((p) => p.seat);
      const last = pots[pots.length - 1];
      if (!eligible.length && !last) pots.push({ amount, eligible: contenders.map((p) => p.seat) });
      else if (!eligible.length) last.amount += amount;
      else if (last && last.eligible.join() === eligible.join()) last.amount += amount;
      else pots.push({ amount, eligible });
      prev = lv;
    }
    const won = {};
    for (const pt of pots) {
      let winners = pt.eligible;
      if (showdown && winners.length > 1) {
        const best = Math.max(...winners.map((s) => hands[s].score));
        winners = winners.filter((s) => hands[s].score === best);
      }
      // odd chips go to the first winners left of the button
      winners.sort((a, b) => ((a - S.button - 1 + P.length) % P.length) - ((b - S.button - 1 + P.length) % P.length));
      const share = Math.floor(pt.amount / winners.length);
      let rem = pt.amount - share * winners.length;
      winners.forEach((s) => { const w = share + (rem-- > 0 ? 1 : 0); P[s].stack += w; won[s] = (won[s] || 0) + w; });
      pt.winners = winners;
    }
    P.forEach((p) => { p.bet = 0; p.total = 0; });
    S.street = 'done';
    if (showdown) ev.push({ type: 'showdown', hands, board: S.board.slice() });
    ev.push({ type: 'handEnd', showdown, pots, won });
    return ev;
  }

  /** What a seat is allowed to know: its own cards, the board, money and public actions. */
  function viewFor(seat) {
    const p = P[seat], L = legal(seat);
    return {
      seat, hole: p.hole.slice(), board: S.board.slice(), street: S.street, bb: S.bb,
      ...L,
      opponents: P.filter((o) => o !== p && inHand(o)).length,
      players: P.map((o) => ({ seat: o.seat, stack: o.stack, bet: o.bet, folded: o.folded, out: o.out, allIn: o.allIn, human: o.human })),
      history: S.history.slice(),
      button: S.button,
    };
  }

  return {
    state: S,
    startHand,
    legal,
    act,
    viewFor,
    pot,
    /** Chips this seat has put into the current hand (refunded if the player leaves mid-hand). */
    committed: (seat) => P[seat].total,
    addChips(seat, n) { P[seat].stack += n; P[seat].out = false; },
  };
}
