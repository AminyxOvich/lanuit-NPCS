// Texas Hold'em (fixed limit) at the 3D poker table, against the three seated NPCs.
// Chrono deals; Rosa, Max and Ivy each play with their own style, talk in speech
// bubbles and react to you (nod, shake their head, cheer, lean back when they fold).
// Only your chips are real casino tokens: one economy ticket per hand, raised each
// time you put chips in, settled with what you win back. The bots' stacks are play money.
import * as THREE from 'three';
import { makeDeck, shuffle } from '../games/cards.js';
import { evalHand, equity, botDecide, awardPots, PERSONALITIES, say } from './holdem.js';
import {
  P, CARD, createTweens, createCardFactory, chipStack, arcTo, disposeTree, textSprite, makeFrame, surfaceY,
} from './kit.js';

const STAKES = [[10, 20], [25, 50], [50, 100]];
const BOT_BANK = 1500;

export function createPoker3D(ctx) {
  const { room, economy, sfx, ui } = ctx;
  const station = room.stations.poker;
  const crew = room.crews.poker;
  const tw = createTweens();
  const dealerW = crew.dealer.group.getWorldPosition(new THREE.Vector3());
  const seatW = crew.playerSeat.eye.clone();
  const D = Math.hypot(dealerW.x - seatW.x, dealerW.z - seatW.z);
  const mid = seatW.clone().lerp(dealerW, 0.5);
  const topY = surfaceY(station.children.filter((c) => !c.userData.keepOnSwap), mid.x, mid.z, 0.97) + 0.001;
  const frame = makeFrame(station, seatW, dealerW, topY);
  const cards = createCardFactory();
  cards.setDeck(ctx.deckUrl);
  const C = P(0, D / 2);
  const DEAL_FROM = P(0, D - 0.62, 0.12);
  const toLocal = (w) => frame.worldToLocal(w.clone());

  // ---------- seats ----------
  const seats = [{ name: 'You', bot: null, stack: Infinity, local: new THREE.Vector3(0, 0, 0) }];
  crew.npcs.slice(0, 3).forEach((n, i) => {
    const w = n.seat.getWorldPosition(new THREE.Vector3());
    seats.push({ name: PERSONALITIES[i].name, bot: PERSONALITIES[i], who: n.who, stack: BOT_BANK, local: toLocal(w).setY(0) });
  });
  // play order: clockwise around the table centre
  const angle = (s) => Math.atan2(s.local.x - C.x, s.local.z - C.z);
  const order = seats.map((s, i) => i).sort((a, b) => angle(seats[a]) - angle(seats[b]));
  const nextSeat = (i) => order[(order.indexOf(i) + 1) % order.length];
  seats.forEach((s, i) => {
    const dir = C.clone().sub(s.local).setY(0).normalize();
    s.dir = dir;
    s.cardSpot = i === 0 ? P(0, 0.82) : s.local.clone().addScaledVector(dir, 0.62);
    s.betSpot = i === 0 ? P(0, 1.06) : s.local.clone().addScaledVector(dir, 0.86);
    s.rotY = Math.atan2(-dir.x, -dir.z);
    if (s.who) {
      const head = s.who.head.getWorldPosition(new THREE.Vector3());
      s.name3d = textSprite({ scale: 0.055 }); s.name3d.position.copy(toLocal(head).add(new THREE.Vector3(0, 0.24, 0))); frame.add(s.name3d);
      s.bubble = textSprite({ w: 768, h: 128, scale: 0.075 }); s.bubble.position.copy(toLocal(head).add(new THREE.Vector3(0, 0.36, 0))); frame.add(s.bubble);
    }
  });
  const chronoHead = dealerW.clone().add(new THREE.Vector3(0, 1.95, 0));
  const chronoBubble = textSprite({ w: 768, h: 128, scale: 0.08 }); chronoBubble.position.copy(toLocal(chronoHead)); frame.add(chronoBubble);
  const potLbl = textSprite({ scale: 0.05 }); potLbl.position.copy(C.clone().add(P(0, 0.22, 0.12))); frame.add(potLbl);
  const youLbl = textSprite({ scale: 0.05 }); youLbl.position.copy(P(0, 0.82, 0.2)); frame.add(youLbl);
  const buttonPuck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
  buttonPuck.position.y = 0.005; frame.add(buttonPuck);

  const bubbleTimers = new Map();
  function talk(i, text, seconds = 2.6) {
    const b = i === 'chrono' ? chronoBubble : seats[i].bubble;
    if (!b) return;
    b.userData.set(text, { color: i === 'chrono' ? '#9ff3ff' : '#111', bg: i === 'chrono' ? 'rgba(10,30,40,.85)' : 'rgba(255,255,255,.95)', border: 'rgba(0,0,0,.3)' });
    clearTimeout(bubbleTimers.get(i));
    bubbleTimers.set(i, setTimeout(() => b.userData.set(''), seconds * 1000));
  }

  // ---------- state ----------
  let stakeIdx = 0;
  let phase = 'idle'; // idle | busy | you | done
  let button = order[0];
  let H = null; // the current hand
  let dead = false;
  let youResolve = null;
  const loose = new Set();

  function syncLabels() {
    seats.forEach((s, i) => {
      if (!s.name3d) return;
      const folded = H && !H.live[i];
      s.name3d.userData.set(`${s.name} · ${s.stack.toLocaleString()}`, { color: folded ? '#999' : '#ffe6a8' });
    });
    potLbl.userData.set(H && H.pot ? `POT ${H.pot}` : '', { color: '#ffd166' });
    if (H?.hole[0]) {
      const best = H.board.length >= 3 ? evalHand([...H.hole[0], ...H.board]).name : H.hole[0][0].rank === H.hole[0][1].rank ? 'Pocket pair' : `${H.hole[0][0].rank}-${H.hole[0][1].rank}`;
      youLbl.userData.set(H.live[0] ? best : 'Folded', { color: H.live[0] ? '#fff' : '#999' });
    } else youLbl.userData.set('');
    buttonPuck.position.copy(seats[button].betSpot.clone().lerp(seats[button].cardSpot, 0.5).add(seats[button].dir.clone().cross(new THREE.Vector3(0, 1, 0)).multiplyScalar(0.16)));
  }

  async function dealCard(i, card, faceUp, slot) {
    const m = cards.make(card);
    frame.add(m); loose.add(m);
    m.position.copy(DEAL_FROM); m.rotation.set(0, 0, Math.PI);
    const s = seats[i];
    const side = s.dir.clone().cross(new THREE.Vector3(0, 1, 0)).multiplyScalar((slot - 0.5) * 0.085);
    const to = s.cardSpot.clone().add(side).setY(0.001 + slot * CARD.t);
    sfx.card(); room.dealerDeal?.();
    await tw.run(0.34, (e) => {
      m.position.lerpVectors(DEAL_FROM, to, e); m.position.y += Math.sin(e * Math.PI) * 0.05;
      m.rotation.y = s.rotY * e + (slot - 0.5) * 0.08;
      if (faceUp) m.rotation.z = Math.PI * (1 - e);
    });
    return m;
  }

  async function dealBoard(card, k) {
    const m = cards.make(card);
    frame.add(m); loose.add(m);
    m.position.copy(DEAL_FROM); m.rotation.set(0, Math.PI, Math.PI);
    const to = C.clone().add(P(-0.3 + k * 0.15, 0.05, 0.001));
    sfx.card(); room.dealerDeal?.();
    await tw.run(0.3, (e) => { m.position.lerpVectors(DEAL_FROM, to, e); m.position.y += Math.sin(e * Math.PI) * 0.04; });
    await tw.run(0.22, (e) => { m.rotation.z = Math.PI * (1 - e); m.position.y = to.y + Math.sin(e * Math.PI) * 0.03; });
    return m;
  }

  function showBet(i) {
    const s = seats[i];
    s.betStack && disposeTree(s.betStack);
    s.betStack = null;
    if (!H.roundBet[i]) return;
    s.betStack = chipStack(H.roundBet[i]);
    s.betStack.position.copy(s.betSpot);
    frame.add(s.betStack); loose.add(s.betStack);
  }

  /** Put chips in. Returns the amount actually committed (less when the player is all in). */
  function commit(i, amount) {
    if (amount <= 0) return 0;
    if (i === 0) {
      if (!H.ticket) {
        amount = Math.min(amount, economy.coins());
        H.ticket = economy.canBet(amount) ? economy.placeBet('poker', amount) : null;
        if (!H.ticket) return 0;
      } else {
        amount = Math.min(amount, economy.coins());
        if (!economy.raise(H.ticket, amount)) return 0;
      }
      if (economy.coins() <= 0) H.allIn[0] = true;
    } else {
      seats[i].stack -= amount;
    }
    H.roundBet[i] += amount; H.contrib[i] += amount; H.pot += amount;
    sfx.chip(); showBet(i); syncLabels();
    return amount;
  }

  async function sweepBets() {
    const moves = [];
    seats.forEach((s, i) => {
      if (!s.betStack) return;
      const st = s.betStack; s.betStack = null;
      moves.push(arcTo(tw, st, C.clone().add(P(0, 0.22)), { dur: 0.35, lift: 0.05 }).then(() => { loose.delete(st); disposeTree(st); }));
    });
    await Promise.all(moves);
    H.roundBet.fill(0);
    H.potStack && disposeTree(H.potStack);
    H.potStack = chipStack(H.pot); H.potStack.position.copy(C.clone().add(P(0, 0.22))); frame.add(H.potStack); loose.add(H.potStack);
    syncLabels();
  }

  const liveCount = () => H.live.filter(Boolean).length;

  function waitForYou() {
    phase = 'you'; ui.refresh();
    const toCall = H.current - H.roundBet[0];
    ui.status(toCall > 0 ? `Your turn: ${toCall} to call` : 'Your turn: check or bet', 'turn');
    return new Promise((res) => (youResolve = res));
  }

  async function bettingRound(street) {
    const [, bb] = STAKES[H.stake];
    const size = street < 2 ? bb : bb * 2;
    H.street = street;
    if (street > 0) { H.current = 0; H.raises = 0; }
    let i = street === 0 ? nextSeat(H.bbSeat) : nextSeat(H.button);
    const acted = new Set();
    const needs = (k) => H.live[k] && !H.allIn[k] && (!acted.has(k) || H.roundBet[k] < H.current);
    let guard = 0;
    while (!dead && liveCount() > 1 && seats.some((_, k) => needs(k)) && guard++ < 60) {
      if (!needs(i)) { i = nextSeat(i); continue; }
      const toCall = H.current - H.roundBet[i];
      const canRaise = H.raises < 4 && (i !== 0 || economy.coins() > toCall);
      let move;
      if (i === 0) {
        move = await waitForYou();
        phase = 'busy'; ui.refresh();
        if (move === 'raise' && !canRaise) move = toCall ? 'call' : 'check';
        if (move === 'check' && toCall > 0) move = 'call';
        if (move === 'call' && toCall === 0) move = 'check';
      } else {
        const s = seats[i];
        s.who.look(seats[0].local && frame.localToWorld(P(0, 0.2, 0.35)), 0.4);
        await tw.wait(0.55 + Math.random() * 0.6);
        if (dead) return;
        const opp = liveCount() - 1;
        const eq = equity(H.hole[i], H.board, Math.max(1, opp), 140);
        const d = botDecide(s.bot, { eq, toCall, pot: H.pot, canRaise, street });
        move = d.move;
        talk(i, say(move === 'raise' ? (d.bluff ? 'bluffRaise' : 'raise') : move));
        s.who.gesture(move === 'fold' ? 'fold' : move === 'raise' ? 'nod' : move === 'call' ? 'think' : null);
      }
      if (dead) return;
      if (move === 'fold') {
        H.live[i] = false;
        H.holeMeshes[i].forEach((m) => arcTo(tw, m, DEAL_FROM.clone().setY(0.01), { dur: 0.4 }).then(() => (m.visible = false)));
        if (i === 0) { ui.status('You folded'); maybeReact('playerFold', 0.5); }
      } else if (move === 'check') {
        if (i === 0) ui.status('You check');
      } else if (move === 'call') {
        const put = commit(i, toCall);
        if (i === 0 && put < toCall) { talk(nextBot(), say('allIn')); }
      } else if (move === 'raise') {
        H.current += size; H.raises++;
        commit(i, H.current - H.roundBet[i]);
        acted.clear();
        if (i === 0) { maybeReact('playerRaise', 0.8); seats.forEach((s) => s.who?.look(frame.localToWorld(P(0, 0.3, 0.4)), 1.5)); }
      }
      acted.add(i);
      syncLabels();
      i = nextSeat(i);
    }
    await sweepBets();
  }

  const nextBot = () => 1 + Math.floor(Math.random() * 3);
  function maybeReact(kind, chance) {
    if (Math.random() > chance) return;
    const live = [1, 2, 3].filter((k) => H.live[k]);
    const k = live[Math.floor(Math.random() * live.length)];
    if (k) { setTimeout(() => !dead && talk(k, say(kind)), 450); seats[k].who.gesture(kind === 'playerRaise' ? 'think' : 'shake'); }
  }

  async function playHand() {
    if (phase !== 'idle' && phase !== 'done') return;
    const [sb, bb] = STAKES[stakeIdx];
    if (economy.coins() < bb) { ctx.toast(`You need at least ${bb} tokens for these stakes`, 'bad'); return; }
    phase = 'busy'; ui.refresh();
    await clearTable();
    if (dead) return;
    // bots rebuy when short
    seats.forEach((s, i) => { if (i && s.stack < bb * 10) { s.stack = BOT_BANK; talk(i, 'Buying back in.'); } });
    button = nextSeat(button);
    const sbSeat = nextSeat(button), bbSeat = nextSeat(sbSeat);
    const deck = shuffle(makeDeck(1));
    H = {
      stake: stakeIdx, button, bbSeat, deck, board: [], boardMeshes: [], pot: 0, potStack: null, ticket: null,
      hole: seats.map(() => []), holeMeshes: seats.map(() => []),
      live: seats.map(() => true), allIn: seats.map(() => false),
      roundBet: seats.map(() => 0), contrib: seats.map(() => 0), current: bb, raises: 1, street: 0,
    };
    syncLabels();
    ui.status(`New hand · blinds ${sb}/${bb}`);
    talk('chrono', `Blinds ${sb} / ${bb}`);
    if (commit(sbSeat, sb) === 0 && sbSeat === 0) H.live[0] = false;
    if (commit(bbSeat, bb) === 0 && bbSeat === 0) H.live[0] = false;
    // deal two cards each, starting left of the button
    for (let r = 0; r < 2; r++) {
      let i = sbSeat;
      for (let k = 0; k < seats.length && !dead; k++) {
        const c = deck.pop();
        H.hole[i].push(c);
        H.holeMeshes[i].push(await dealCard(i, c, i === 0, r));
        i = nextSeat(i);
      }
    }
    syncLabels();
    const streets = [['Pre-flop', 0], ['Flop', 3], ['Turn', 1], ['River', 1]];
    for (let st = 0; st < streets.length && !dead; st++) {
      const [name, n] = streets[st];
      if (n) {
        talk('chrono', name);
        for (let k = 0; k < n && !dead; k++) {
          const c = deck.pop(); H.board.push(c);
          H.boardMeshes.push(await dealBoard(c, H.board.length - 1));
        }
        syncLabels();
      }
      if (liveCount() > 1 && seats.filter((_, k) => H.live[k] && !H.allIn[k]).length > 1) await bettingRound(st);
      if (liveCount() <= 1) break;
    }
    if (dead) return;
    // deal out the rest of the board when players are all in
    while (liveCount() > 1 && H.board.length < 5 && !dead) { const c = deck.pop(); H.board.push(c); H.boardMeshes.push(await dealBoard(c, H.board.length - 1)); }
    await showdown();
  }

  async function showdown() {
    const contenders = seats.map((_, i) => i).filter((i) => H.live[i]);
    const score = seats.map(() => 0);
    if (contenders.length > 1) {
      talk('chrono', 'Showdown');
      for (const i of contenders) {
        if (i === 0) continue;
        for (const m of H.holeMeshes[i]) {
          const y0 = m.position.y;
          await tw.run(0.3, (e) => { m.rotation.z = Math.PI * e; m.position.y = y0 + Math.sin(e * Math.PI) * 0.04; });
        }
      }
      contenders.forEach((i) => (score[i] = evalHand([...H.hole[i], ...H.board]).score));
    } else score[contenders[0]] = 1;
    const won = awardPots(H.contrib, H.live, score);
    // chips to the winners
    const potCentre = C.clone().add(P(0, 0.22));
    H.potStack && (H.potStack.visible = false);
    const moves = [];
    won.forEach((w, i) => {
      if (!w) return;
      const st = chipStack(w); st.position.copy(potCentre); frame.add(st); loose.add(st);
      moves.push(arcTo(tw, st, seats[i].betSpot, { dur: 0.6, lift: 0.12 }));
      if (i) seats[i].stack += w;
    });
    sfx.chip();
    await Promise.all(moves);
    if (dead) return;
    const winners = won.map((w, i) => (w > 0 ? i : -1)).filter((i) => i >= 0);
    const handName = (i) => (contenders.length > 1 ? evalHand([...H.hole[i], ...H.board]).name : 'everyone folded');
    const names = winners.map((i) => (i === 0 ? 'You' : seats[i].name));
    const youWon = won[0] || 0;
    const net = youWon - (H.ticket?.bet || 0);
    if (H.ticket) economy.settle(H.ticket, youWon, { label: winners.includes(0) ? `Hold'em: ${handName(0)}` : 'Hold’em' });
    H.ticket = null;
    if (winners.includes(0)) {
      sfx.win(net >= STAKES[H.stake][1] * 6);
      if (net >= STAKES[H.stake][1] * 8) ctx.celebrate(net);
      [1, 2, 3].forEach((k, j) => setTimeout(() => !dead && j === 0 && talk(k, say('playerWins')), 300));
      seats.forEach((s) => s.who?.gesture('shake'));
    } else {
      if (H.contrib[0]) sfx.lose();
      winners.forEach((i) => { if (i) { talk(i, say('botWins')); seats[i].who.gesture('cheer'); } });
    }
    talk('chrono', `${names.join(' & ')} win${names.length === 1 && names[0] !== 'You' ? 's' : ''}${contenders.length > 1 ? ` · ${handName(winners[0])}` : ''}`, 3.5);
    ui.status(`${names.join(' & ')} win${names.length === 1 && names[0] !== 'You' ? 's' : ''} the pot of ${H.pot}${H.contrib[0] ? ` · you ${net >= 0 ? '+' : ''}${net}` : ''}`, winners.includes(0) ? 'good' : H.contrib[0] ? 'bad' : '');
    phase = 'done';
    syncLabels();
    ui.refresh();
  }

  async function clearTable() {
    const all = [...loose]; loose.clear();
    await Promise.all(all.map((o) => arcTo(tw, o, DEAL_FROM.clone().setY(0.01), { dur: 0.3, lift: 0.03 })));
    all.forEach((o) => (o.userData.card ? cards.dispose(o) : disposeTree(o)));
    seats.forEach((s) => (s.betStack = null));
  }

  function choose(move) { if (phase === 'you' && youResolve) { const r = youResolve; youResolve = null; r(move); } }

  // greetings when you sit down
  seats.forEach((s, i) => i && setTimeout(() => !dead && talk(i, say('greet')), 600 + i * 700));
  setTimeout(() => !dead && talk('chrono', 'Texas Hold’em · press Space to deal'), 300);
  syncLabels();
  room.lookFrom?.(frame.localToWorld(P(0, 0.05, 1.3 - topY)), frame.localToWorld(P(0, D * 0.48, 0.05)));
  ui.status('Texas Hold’em against Rosa, Max and Ivy. Press Space to deal.');

  const idle = () => phase === 'idle' || phase === 'done';
  const toCall = () => (H ? H.current - H.roundBet[0] : 0);
  return {
    title: 'Texas Hold’em',
    controls: () => [
      { id: 'deal', caps: ['Space'], keys: [' ', 'Enter'], label: phase === 'done' ? 'Next hand' : 'Deal', on: idle() },
      { id: 'stake-', caps: ['↓'], keys: ['ArrowDown', '-'], label: 'Stakes −', on: idle() },
      { id: 'stake+', caps: ['↑'], keys: ['ArrowUp', '+', '='], label: `Stakes + (${STAKES[stakeIdx].join('/')})`, on: idle() },
      { id: 'fold', caps: ['F'], keys: ['f'], label: 'Fold', on: phase === 'you' },
      { id: 'call', caps: ['C'], keys: ['c'], label: toCall() > 0 ? `Call ${Math.min(toCall(), economy.coins())}` : 'Check', on: phase === 'you' },
      { id: 'raise', caps: ['R'], keys: ['r'], label: toCall() > 0 ? 'Raise' : 'Bet', on: phase === 'you' && H && H.raises < 4 && economy.coins() > toCall() },
    ],
    act(id) {
      if (id === 'deal') return playHand();
      if (id === 'stake-' || id === 'stake+') {
        if (!idle()) return;
        stakeIdx = Math.max(0, Math.min(STAKES.length - 1, stakeIdx + (id === 'stake+' ? 1 : -1)));
        sfx.chip(); talk('chrono', `Blinds ${STAKES[stakeIdx].join(' / ')}`); return ui.refresh();
      }
      if (id === 'fold') return choose('fold');
      if (id === 'call') return choose(toCall() > 0 ? 'call' : 'check');
      if (id === 'raise') return choose('raise');
    },
    update(dt) { tw.update(dt); },
    setDeck(url) { cards.setDeck(url); },
    destroy() {
      dead = true;
      if (youResolve) { const r = youResolve; youResolve = null; r('fold'); }
      tw.finishAll();
      bubbleTimers.forEach((t) => clearTimeout(t));
      if (H?.ticket?.open) economy.settle(H.ticket, H.ticket.bet, { refund: true, label: 'Left the table' });
      cards.disposeAll();
      disposeTree(frame);
    },
  };
}
