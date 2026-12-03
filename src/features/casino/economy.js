// Casino economy. The casino NEVER writes coins itself: it reads them with getCoins()
// and reports every finished round through report({ won, reward, bet }), the
// mountCasino contract. src/core/progression.js then updates the store.
//
// While a round is running, its stake is held as "pending" so the player cannot bet
// the same tokens twice; the store only changes when the round is reported.
//
// Report mapping (progression does addCoins(won ? reward : -bet)):
//   net > 0  -> { won: true,  reward: net, bet }
//   net = 0  -> { won: false, reward: 0,   bet: 0 }      (push, nothing changes)
//   net < 0  -> { won: false, reward: 0,   bet: -net }   (partial or full loss)

export const CASINO_RULES = {
  minBet: 10,
};

export function createEconomy({ getCoins, report, emit = () => {}, rules = CASINO_RULES }) {
  let pending = 0;
  let era = 1;
  const session = { rounds: 0, wagered: 0, net: 0, biggestWin: 0 };

  const coins = () => Math.max(0, getCoins() - pending);

  function canBet(amount) {
    return Number.isFinite(amount) && amount >= rules.minBet && amount <= coins();
  }

  /** Reserve the stake. Returns a ticket used by settle(), or null. */
  function placeBet(game, amount) {
    amount = Math.round(amount);
    if (!canBet(amount)) {
      emit('betRejected', { game, amount, coins: coins() });
      return null;
    }
    pending += amount;
    emit('coins', { coins: coins() });
    return { game, bet: amount, era, at: Date.now(), open: true };
  }

  /** Add stake to an open ticket (blackjack double down). */
  function raise(ticket, amount) {
    if (!ticket?.open || amount > coins()) return false;
    pending += amount;
    ticket.bet += amount;
    emit('coins', { coins: coins() });
    return true;
  }

  /** Close a ticket. payout = total tokens returned (stake included), 0 on a loss. */
  function settle(ticket, payout, extra = {}) {
    if (!ticket?.open) return null;
    ticket.open = false;
    payout = Math.max(0, Math.round(payout));
    pending = Math.max(0, pending - ticket.bet);
    const net = payout - ticket.bet;
    const result = { won: net > 0, reward: net > 0 ? net : 0, bet: net > 0 ? ticket.bet : net < 0 ? -net : 0 };
    report(result);

    session.rounds++;
    session.wagered += ticket.bet;
    session.net += net;
    session.biggestWin = Math.max(session.biggestWin, net);
    const outcome = {
      game: ticket.game, era: ticket.era, bet: ticket.bet, payout, net,
      result: net > 0 ? 'win' : net === 0 ? 'push' : 'loss',
      label: extra.label || '', coins: coins(), session: { ...session }, reported: result,
    };
    emit('outcome', outcome);
    if (coins() < rules.minBet) emit('bankrupt', { era, coins: coins() });
    return outcome;
  }

  return {
    rules,
    setEra(e) { era = e; },
    coins,
    canBet,
    placeBet,
    raise,
    settle,
    session: () => ({ ...session }),
  };
}
