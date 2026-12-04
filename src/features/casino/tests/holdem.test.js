import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evalHand, best5, equity } from '../games/holdemEval.js';
import { createHoldem } from '../games/holdemEngine.js';
import { decide, PERSONAS } from '../games/holdemBots.js';

const V = { 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, T: 10, J: 11, Q: 12, K: 13, A: 14 };
const S = { s: '♠', h: '♥', d: '♦', c: '♣' };
const cards = (str) => str.split(' ').map((t) => ({ rank: t[0], value: V[t[0]], suit: S[t[1]] }));
const ev = (str) => evalHand(cards(str));
function seeded(seed) { // mulberry32
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

test('holdem eval: categories, wheel, 7-card flush vs straight, kickers', () => {
  assert.equal(ev('As Ks Qs Js Ts 2d 3c').name, 'Royal flush');
  assert.equal(ev('Ah 2d 3c 4s 5h Kd Kc').name, 'Straight, Five high', 'a straight beats the pair');
  assert.equal(ev('Ah 2d 3c 4s 5h Kd 9c').name, 'Straight, Five high');
  assert.equal(ev('2h 3h 4h 5h 6d 9h Kc').cat, 5, 'flush beats the straight on 7 cards');
  assert.equal(ev('9s 9h 9d 4c 4s 4h 2c').name, 'Full house, Nines over Fours', 'two trips make a full house');
  assert.equal(ev('Ks Kh Qd Qc 3s 3h Ac').name, 'Two pair, Kings and Queens');
  assert.deepEqual(ev('Ks Kh Qd Qc 3s 3h Ac').kickers, [13, 12, 14]);
  assert.equal(ev('As Ad 9c 8h 4d 3s 2c').score, ev('Ah Ac 9d 8s 4c 3h 2d').score);
  assert.ok(ev('Ts Th 9c 8h 2d').score > ev('9s 9h Ac Kh Qd').score);
  assert.ok(ev('6s 7h 8c 9h Td').score > ev('As 2h 3c 4h 5d').score, 'wheel is the lowest straight');
  assert.equal(best5(cards('2h 3h 4h 5h 6d 9h Kc')).filter((c) => c.suit === '♥').length, 5);
});

test('holdem eval: equity is sensible', () => {
  const rng = seeded(7);
  const aces = equity(cards('As Ah'), [], 1, 1500, rng);
  const junk = equity(cards('7c 2d'), [], 1, 1500, rng);
  assert.ok(aces > 0.8 && aces < 0.9, `AA vs 1: ${aces}`);
  assert.ok(junk > 0.28 && junk < 0.40, `72o vs 1: ${junk}`);
});

const table = (stacks, opts = {}) => createHoldem({ players: stacks.map((s, i) => ({ id: `p${i}`, name: `P${i}`, stack: s })), sb: 1, bb: 2, ...opts });
const total = (t) => t.state.players.reduce((s, p) => s + p.stack + p.total, 0);

test('holdem engine: blinds, heads-up order, everyone checks to showdown', () => {
  const t = table([100, 100]);
  const e = t.startHand();
  const b = e.find((x) => x.type === 'blinds');
  assert.equal(b.sbSeat, t.state.button, 'heads-up: the button posts the small blind');
  assert.equal(t.state.toAct, t.state.button, 'heads-up: the button acts first preflop');
  t.act(t.state.toAct, { type: 'call' });
  t.act(t.state.toAct, { type: 'check' });
  assert.equal(t.state.street, 'flop');
  assert.notEqual(t.state.toAct, t.state.button, 'post-flop the big blind acts first heads-up');
  let guard = 0;
  while (t.state.street !== 'done' && guard++ < 20) t.act(t.state.toAct, { type: 'check' });
  assert.equal(t.state.street, 'done');
  assert.equal(total(t), 200);
});

test('holdem engine: side pots with two different all-ins', () => {
  const t = table([50, 100, 300], { rng: seeded(3) });
  t.startHand();
  // everyone goes all in / calls
  let guard = 0;
  while (t.state.street !== 'done' && guard++ < 20) {
    const L = t.legal(t.state.toAct);
    t.act(t.state.toAct, L.canRaise ? { type: 'allin' } : { type: 'call' });
  }
  assert.equal(total(t), 450);
  const stacks = t.state.players.map((p) => p.stack);
  // the 300 stack can never lose more than 100
  assert.ok(stacks[2] >= 200, `big stack keeps its uncallable chips: ${stacks}`);
});

test('holdem engine: a short all-in raise does not reopen the betting', () => {
  // seat order after button: we force a spot by stacks. 3 players, bb 2.
  const t = table([200, 200, 7]);
  t.startHand(); // button 0, sb 1, bb 2 (7 chips -> posts 2)
  assert.equal(t.state.toAct, 0);
  t.act(0, { type: 'raise', to: 6 });        // full raise to 6
  t.act(1, { type: 'call' });                 // sb calls 6
  t.act(2, { type: 'allin' });                // bb all-in to 7: raise of 1 < min raise 4
  assert.equal(t.state.toAct, 0, 'seat 0 must still respond to the extra chip');
  assert.equal(t.legal(0).canRaise, false, 'but may not re-raise');
  t.act(0, { type: 'raise', to: 50 });        // treated as a call
  assert.equal(t.state.players[0].stack, 193);
});

test('holdem engine: busted seats are skipped by the button', () => {
  const t = table([100, 0, 100, 100]);
  t.startHand();
  assert.notEqual(t.state.button, 1);
  assert.equal(t.state.players[1].hole.length, 0);
});

test('holdem engine: odd chip goes to one winner, nothing is lost', () => {
  // fuzz: random legal actions, chips are conserved after every action
  const rng = seeded(11);
  for (let game = 0; game < 300; game++) {
    const t = table([40 + Math.floor(rng() * 200), 40 + Math.floor(rng() * 200), 40 + Math.floor(rng() * 200), 40 + Math.floor(rng() * 200)], { rng });
    const start = total(t);
    for (let hand = 0; hand < 15; hand++) {
      const e = t.startHand();
      if (e[0]?.type === 'tableOver') break;
      let guard = 0;
      while (t.state.street !== 'done' && guard++ < 200) {
        const seat = t.state.toAct;
        assert.ok(seat >= 0, 'someone must be to act while the hand runs');
        const L = t.legal(seat), r = rng();
        const a = r < 0.15 ? { type: 'fold' } : r < 0.55 ? { type: L.canCheck ? 'check' : 'call' } : r < 0.9 ? { type: 'raise', to: L.minTo + Math.floor(rng() * 20) } : { type: 'allin' };
        t.act(seat, a);
        assert.equal(total(t), start, 'chips conserved');
      }
      assert.equal(t.state.street, 'done', 'every hand ends');
      t.state.players.forEach((p) => assert.ok(p.stack >= 0 && Number.isInteger(p.stack)));
    }
  }
});

test('holdem bots: each persona plays its style (headless sim)', () => {
  const rng = seeded(5);
  const ids = ['rosa', 'lou', 'ace'];
  const stats = Object.fromEntries(ids.map((id) => [id, { acts: 0, fold: 0, aggr: 0, bluff: 0, won: 0 }]));
  for (let game = 0; game < 25; game++) {
    const t = createHoldem({ players: ids.map((id) => ({ id, name: id, stack: 200 })), sb: 2, bb: 4, rng });
    for (let hand = 0; hand < 12; hand++) {
      if (t.startHand()[0]?.type === 'tableOver') break;
      let guard = 0;
      while (t.state.street !== 'done' && guard++ < 100) {
        const seat = t.state.toAct, id = ids[seat];
        const d = decide(t.viewFor(seat), PERSONAS[id], {}, rng);
        const s = stats[id]; s.acts++;
        if (d.type === 'fold') s.fold++;
        if (d.type === 'raise' || d.type === 'allin') s.aggr++;
        if (d.bluff) s.bluff++;
        t.act(seat, d);
      }
    }
  }
  const rate = (id, k) => stats[id][k] / stats[id].acts;
  // Lou is the wildest, Rosa the tightest
  assert.ok(rate('lou', 'aggr') > rate('rosa', 'aggr'), JSON.stringify(stats));
  assert.ok(rate('lou', 'bluff') > rate('rosa', 'bluff'), JSON.stringify(stats));
  assert.ok(rate('rosa', 'fold') > rate('lou', 'fold'), JSON.stringify(stats));
  for (const id of ids) {
    assert.ok(rate(id, 'fold') < 0.65, `${id} folds too much: ${JSON.stringify(stats[id])}`);
    assert.ok(rate(id, 'aggr') > 0.05, `${id} never bets: ${JSON.stringify(stats[id])}`);
  }
  console.log('bot style', Object.fromEntries(ids.map((id) => [id, { fold: rate(id, 'fold').toFixed(2), aggr: rate(id, 'aggr').toFixed(2), bluff: rate(id, 'bluff').toFixed(2) }])));
});
