import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEconomy } from '../economy.js';
import { evaluatePoker, bjValue, isBlackjack } from '../games/cards.js';
import { payout, WHEEL_ORDER, colorOf } from '../games/rouletteMath.js';
import { THEMES, spinGrid, evaluate, expandWilds, pickJackpot, JACKPOTS, MEGA_SEED } from '../games/slotMath.js';

function fakeStore(coins = 100) {
  // mimics progression.js: addCoins(won ? reward : -bet)
  const s = { coins, reports: [] };
  return { s, getCoins: () => s.coins, report: (r) => { s.reports.push(r); s.coins += r.won ? r.reward : -r.bet; } };
}
const c = (rank, suit = '♠') => ({ rank, suit, value: ['2','3','4','5','6','7','8','9','10','J','Q','K','A'].indexOf(rank) + 2 });

test('economy: a win reports { won, reward = net, bet } and the store ends right', () => {
  const st = fakeStore(100);
  const eco = createEconomy({ getCoins: st.getCoins, report: st.report });
  const t = eco.placeBet('slots', 10);
  assert.equal(eco.coins(), 90, 'stake is held while the round runs');
  assert.equal(st.s.coins, 100, 'store untouched until the round ends');
  eco.settle(t, 30);
  assert.deepEqual(st.s.reports[0], { won: true, reward: 20, bet: 10 });
  assert.equal(st.s.coins, 120);
  assert.equal(eco.coins(), 120);
});

test('economy: losses, partial losses and pushes', () => {
  const st = fakeStore(100);
  const eco = createEconomy({ getCoins: st.getCoins, report: st.report });
  eco.settle(eco.placeBet('roulette', 30), 0);
  assert.deepEqual(st.s.reports.at(-1), { won: false, reward: 0, bet: 30 });
  eco.settle(eco.placeBet('roulette', 30), 20); // won one bet, lost another
  assert.deepEqual(st.s.reports.at(-1), { won: false, reward: 0, bet: 10 });
  eco.settle(eco.placeBet('blackjack', 20), 20);
  assert.deepEqual(st.s.reports.at(-1), { won: false, reward: 0, bet: 0 });
  assert.equal(st.s.coins, 60);
});

test('economy: rejects bets above balance or below minimum, and double-settle', () => {
  const st = fakeStore(25); const events = [];
  const eco = createEconomy({ getCoins: st.getCoins, report: st.report, emit: (t) => events.push(t) });
  assert.equal(eco.placeBet('slots', 50), null);
  assert.equal(eco.placeBet('slots', 5), null);
  const t = eco.placeBet('slots', 20);
  assert.equal(eco.placeBet('slots', 10), null, 'held stake cannot be bet twice');
  eco.settle(t, 0);
  assert.equal(eco.settle(t, 100), null);
  assert.equal(st.s.coins, 5);
  assert.ok(events.includes('bankrupt'));
});

test('economy: double down raises the stake', () => {
  const st = fakeStore(100);
  const eco = createEconomy({ getCoins: st.getCoins, report: st.report });
  const t = eco.placeBet('blackjack', 20);
  assert.ok(eco.raise(t, 20));
  eco.settle(t, 80);
  assert.deepEqual(st.s.reports[0], { won: true, reward: 40, bet: 40 });
});

test('poker hand ranking', () => {
  assert.equal(evaluatePoker([c('10'), c('J'), c('Q'), c('K'), c('A')]).id, 'royal');
  assert.equal(evaluatePoker([c('A','♥'), c('2'), c('3'), c('4'), c('5')]).id, 'straight');
  assert.equal(evaluatePoker([c('9'), c('9','♥'), c('9','♦'), c('4','♣'), c('4')]).id, 'fullHouse');
  assert.equal(evaluatePoker([c('J'), c('J','♥'), c('3','♦'), c('4','♣'), c('7')]).id, 'jacks');
  assert.equal(evaluatePoker([c('10'), c('10','♥'), c('3','♦'), c('4','♣'), c('7')]), null);
});

test('blackjack values with soft aces', () => {
  assert.equal(bjValue([c('A'), c('K')]).total, 21);
  assert.equal(bjValue([c('A'), c('A'), c('9')]).total, 21);
  assert.equal(bjValue([c('A'), c('5'), c('K')]).total, 16);
  assert.ok(isBlackjack([c('A'), c('Q')]));
});

test('roulette payouts', () => {
  assert.equal(WHEEL_ORDER.length, 37);
  assert.equal(payout({ 'straight:17': 10 }, 17), 360);
  assert.equal(payout({ red: 10 }, 1), 20);
  assert.equal(payout({ red: 10 }, 0), 0);
  assert.equal(colorOf(13), 'black');
  assert.equal(payout({ 'dozen:2': 10, black: 10 }, 13), 30 + 20);
});

test('slots: return to player stays in a fair band for every theme', () => {
  for (const t of Object.values(THEMES)) {
    let bet = 0, won = 0;
    for (let i = 0; i < 60000; i++) {
      bet += 10;
      const g = spinGrid(t); expandWilds(t, g);
      const r = evaluate(t, g, 10); won += r.total;
      if (r.triggered) {
        if (t.feature === 'jackpotWheel') { const j = pickJackpot(); won += j === 'mega' ? MEGA_SEED : JACKPOTS[j].mult * 10; }
        else { const n = t.feature === 'freeSpinsX3' ? 8 : 6, m = t.feature === 'freeSpinsX3' ? 3 : 1;
          for (let k = 0; k < n; k++) { const g2 = spinGrid(t); expandWilds(t, g2); won += evaluate(t, g2, 10).total * m; } }
      }
    }
    const rtp = won / bet;
    assert.ok(rtp > 0.6 && rtp < 1.15, `${t.id} RTP ${rtp.toFixed(2)}`);
  }
});
