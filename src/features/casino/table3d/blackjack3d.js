// Blackjack played on the 3D table: you sit facing Chrono, the hologram dealer.
// Cards come out of the shoe and land on the felt, chips sit on your betting circle,
// and every action has a key. Rules match games/blackjack.js (6 decks, dealer stands
// on 17, blackjack 3:2, double, one split) and settle through the shared economy.
import * as THREE from 'three';
import { makeDeck, shuffle, bjValue, isBlackjack, canSplit, bjPayout } from '../games/cards.js';
import {
  BETS, CARD, P, createTweens, createCardFactory, chipStack, arcTo, disposeTree, textSprite,
  canvasTex, makeFrame, surfaceY, ease,
} from './kit.js';

function feltPrint() {
  // printed felt: betting circle, insurance arc and rules line
  const W = 1024, H = 1024;
  const tex = canvasTex(W, H, (c) => {
    c.strokeStyle = 'rgba(255,240,200,.75)'; c.fillStyle = 'rgba(255,240,200,.8)';
    c.lineWidth = 5;
    // betting circle (maps to P(0, 0.72))
    c.beginPath(); c.arc(W / 2, H * 0.82, 62, 0, 7); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.arc(W / 2, H * 0.82, 52, 0, 7); c.stroke();
    // arcs with text
    c.font = 'bold 30px Georgia, serif'; c.textAlign = 'center';
    const arcText = (text, r, y0) => {
      const chars = [...text]; const step = 0.034;
      chars.forEach((ch, i) => {
        const a = Math.PI / 2 - (i - (chars.length - 1) / 2) * step;
        c.save(); c.translate(W / 2 + Math.cos(a) * r, y0 + Math.sin(a) * r);
        c.rotate(a - Math.PI / 2); c.fillText(ch, 0, 0); c.restore();
      });
    };
    arcText('BLACKJACK PAYS 3 TO 2', 520, -60);
    c.font = '24px Georgia, serif';
    arcText('DEALER MUST STAND ON 17', 470, -60);
    c.lineWidth = 3; c.beginPath(); c.arc(W / 2, -60, 600, 0.35 * Math.PI, 0.65 * Math.PI); c.stroke();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, depthWrite: false }));
  m.rotation.set(-Math.PI / 2, 0, Math.PI); // canvas top towards the dealer, readable from your seat
  m.position.copy(P(0, 1.232, 0.0012)); // puts the betting circle (canvas y = 82%) at forward 0.72
  m.userData.noSurface = true;
  return m;
}

function shoeMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.26), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.35, metalness: 0.3 }));
  body.position.y = 0.05;
  const lip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 0.05), new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 1, roughness: 0.25 }));
  lip.position.set(0, 0.02, -0.14);
  const stack = new THREE.Mesh(new THREE.BoxGeometry(CARD.w * 0.95, 0.07, CARD.h * 0.9), new THREE.MeshStandardMaterial({ color: 0x8a1b2b, roughness: 0.6 }));
  stack.position.set(0, 0.085, 0.02); stack.rotation.x = 0.35;
  g.add(body, lip, stack);
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  return g;
}

function chipRack() {
  const g = new THREE.Group();
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.12), new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.4, metalness: 0.2 }));
  tray.position.y = 0.017;
  g.add(tray);
  [200, 100, 50, 20, 10, 5].forEach((v, i) => {
    for (let k = 0; k < 2; k++) {
      const s = chipStack(v * 12);
      s.rotation.x = Math.PI / 2; s.scale.set(1, 0.55, 1);
      s.position.set(-0.26 + i * 0.104, 0.04, -0.03 + k * 0.06);
      g.add(s);
    }
  });
  return g;
}

export function createBlackjack3D(ctx) {
  const { room, economy, sfx, ui } = ctx;
  const station = room.stations.blackjack;
  const crew = room.crews.blackjack;
  const tw = createTweens();
  const dealerW = crew.dealer.group.getWorldPosition(new THREE.Vector3());
  const seatW = crew.playerSeat.eye.clone();
  const D = Math.hypot(dealerW.x - seatW.x, dealerW.z - seatW.z);
  // felt height: measure the real table (code-drawn or GLB) under the card area
  const probe = seatW.clone().lerp(dealerW, 0.45);
  const topY = surfaceY(station.children.filter((c) => !c.userData.keepOnSwap), probe.x, probe.z, 0.97) + 0.001;
  const frame = makeFrame(station, seatW, dealerW, topY);
  const cards = createCardFactory();
  cards.setDeck(ctx.deckUrl);

  frame.add(feltPrint());
  // a soft light over the playing area so the cards read well in the darker eras
  const lamp = new THREE.PointLight(0xfff4e0, 2.2, 2.6, 1.6); lamp.position.copy(P(0, 1.15, 0.9)); frame.add(lamp);
  const shoe = shoeMesh(); shoe.position.copy(P(0.46, D - 0.78)); shoe.rotation.y = 0.5; frame.add(shoe);
  const rack = chipRack(); rack.position.copy(P(0, D - 0.62)); frame.add(rack);
  const SHOE_OUT = P(0.42, D - 0.92, 0.09);
  const RACK = P(0, D - 0.62, 0.05);
  const DISCARD = P(-0.5, D - 0.8, 0.02);

  let betIdx = 0;
  let phase = 'bet'; // bet | busy | play | done
  let hands = [];
  let cur = 0;
  let dealer = { cards: [], meshes: [] };
  let shoeCards = shuffle(makeDeck(6));
  let dead = false;
  const loose = new Set(); // meshes/groups to clear between rounds

  const ghost = textSprite({ scale: 0.05 });
  ghost.position.copy(P(-0.2, 0.72, 0.03)); frame.add(ghost);
  let ghostStack = null;
  const dealerLbl = textSprite({ scale: 0.055 }); dealerLbl.position.copy(P(0, D - 0.95, 0.16)); frame.add(dealerLbl);

  function drawCard() {
    if (shoeCards.length < 52) { shoeCards = shuffle(makeDeck(6)); ctx.toast('Fresh shoe: 6 decks shuffled'); }
    return shoeCards.pop();
  }

  function showGhostBet() {
    ghostStack && disposeTree(ghostStack);
    ghostStack = null;
    if (phase !== 'bet' && phase !== 'done') return ghost.userData.set('');
    ghostStack = chipStack(BETS[betIdx]); ghostStack.position.copy(P(0, 0.72));
    ghostStack.traverse((o) => { if (o.isMesh) { o.material = o.material.map((m) => { const k = m.clone(); k.transparent = true; k.opacity = 0.45; return k; }); } });
    frame.add(ghostStack);
    ghost.userData.set(`BET ${BETS[betIdx]}`, { color: '#ffe6a8' });
  }

  async function dealTo(pos, card, { faceUp = true, rotY = Math.PI } = {}) {
    const m = cards.make(card);
    m.position.copy(SHOE_OUT);
    m.rotation.set(0, rotY + 0.5, Math.PI);
    frame.add(m); loose.add(m);
    sfx.card(); room.dealerDeal?.();
    const r0 = m.rotation.y;
    await tw.run(0.42, (e) => {
      m.position.lerpVectors(SHOE_OUT, pos, e);
      m.position.y += Math.sin(e * Math.PI) * 0.06;
      m.rotation.y = r0 + (rotY - r0) * e;
      if (faceUp) m.rotation.z = Math.PI * (1 - e);
    }, ease.inOutCubic);
    return m;
  }

  async function flip(m) {
    sfx.card();
    const y0 = m.position.y;
    await tw.run(0.35, (e) => { m.rotation.z = Math.PI * (1 - e); m.position.y = y0 + Math.sin(e * Math.PI) * 0.05; });
  }

  const handX = (i, n) => (n === 1 ? 0 : (i - (n - 1) / 2) * 0.36);
  const cardPos = (hand, j) => P(hand.x + j * 0.038, 0.94 + j * 0.03, j * CARD.t * 1.3 + 0.001);
  const dealerPos = (j) => P(-0.16 + j * 0.1, D - 0.95, j * CARD.t * 1.3 + 0.001);

  function labelHands() {
    hands.forEach((h, i) => {
      const v = bjValue(h.cards);
      const txt = h.result ? h.result : `${v.soft && v.total < 21 ? `${v.total - 10}/` : ''}${v.total}`;
      const color = h.resultKind === 'win' ? '#7dffb2' : h.resultKind === 'loss' ? '#ff8080' : i === cur && phase === 'play' ? '#ffd166' : '#fff';
      h.label.userData.set(txt, { color, border: i === cur && phase === 'play' ? '#ffd166' : 'rgba(255,255,255,.25)' });
    });
    if (!dealer.cards.length) return dealerLbl.userData.set('');
    const hidden = dealer.meshes[1] && dealer.meshes[1].rotation.z > 1;
    dealerLbl.userData.set(hidden ? `${bjValue([dealer.cards[0]]).total} + ?` : `Dealer ${bjValue(dealer.cards).total}`);
  }

  function newHand(cardsIn, ticket, x, split = false) {
    const label = textSprite({ scale: 0.05 });
    frame.add(label); loose.add(label);
    const h = { cards: cardsIn, meshes: [], ticket, x, split, done: false, label, stacks: [] };
    label.position.copy(P(x, 0.94 + 0.06, 0.1));
    return h;
  }

  async function placeStack(h, amount, offset = 0) {
    const s = chipStack(amount);
    s.position.copy(P(h.x + offset, 0.2, 0.15)); // from the player's side
    frame.add(s); loose.add(s); h.stacks.push(s);
    sfx.chip();
    await arcTo(tw, s, P(h.x + offset, 0.72), { dur: 0.35, lift: 0.08 });
  }

  function syncUi() {
    ui.refresh();
    const h = hands[cur];
    if (phase === 'bet') ui.status(`Choose your bet and deal`, '');
    else if (phase === 'play' && h) ui.status(hands.length > 1 ? `Hand ${cur + 1} of ${hands.length}: ${bjValue(h.cards).total}` : `Your hand: ${bjValue(h.cards).total}`, '');
    labelHands();
  }

  async function clearTable() {
    const all = [...loose];
    loose.clear();
    const moves = all.filter((o) => o.isMesh || o.isGroup).map((o) => arcTo(tw, o, DISCARD.clone().setY(0.02 + Math.random() * 0.01), { dur: 0.35, lift: 0.05 }));
    all.filter((o) => o.isSprite).forEach((s) => s.userData.set(''));
    await Promise.all(moves);
    all.forEach((o) => (o.userData.card ? cards.dispose(o) : disposeTree(o)));
    hands = []; dealer = { cards: [], meshes: [] }; cur = 0;
    dealerLbl.userData.set('');
  }

  async function deal() {
    if (phase !== 'bet' && phase !== 'done') return;
    const bet = BETS[betIdx];
    if (!economy.canBet(bet)) { ctx.toast('Not enough tokens for that bet', 'bad'); return; }
    phase = 'busy'; ui.refresh();
    if (loose.size) await clearTable();
    if (dead) return;
    const ticket = economy.placeBet('blackjack', bet);
    if (!ticket) { phase = 'bet'; showGhostBet(); return syncUi(); }
    showGhostBet();
    const h = newHand([], ticket, 0);
    hands = [h];
    ui.status('Dealing…');
    await placeStack(h, bet);
    for (let round = 0; round < 2 && !dead; round++) {
      const c = drawCard(); h.cards.push(c);
      h.meshes.push(await dealTo(cardPos(h, round), c));
      if (dead) return;
      const d = drawCard(); dealer.cards.push(d);
      dealer.meshes.push(await dealTo(dealerPos(round), d, { faceUp: round === 0 }));
      labelHands();
    }
    if (dead) return;
    if (isBlackjack(h.cards) || isBlackjack(dealer.cards)) { h.done = true; return finish(); }
    phase = 'play'; cur = 0;
    syncUi();
  }

  async function hit() {
    const h = hands[cur];
    if (phase !== 'play' || !h) return;
    phase = 'busy'; ui.refresh();
    const c = drawCard(); h.cards.push(c);
    h.meshes.push(await dealTo(cardPos(h, h.cards.length - 1), c));
    if (dead) return;
    phase = 'play';
    const v = bjValue(h.cards).total;
    if (v > 21) { h.result = 'BUST'; h.resultKind = 'loss'; sfx.lose(); return nextHand(); }
    if (v === 21) return nextHand();
    syncUi();
  }

  function stand() { if (phase === 'play') nextHand(); }

  async function double() {
    const h = hands[cur];
    if (phase !== 'play' || !h || h.cards.length !== 2) return;
    const add = h.ticket.bet;
    if (!economy.raise(h.ticket, add)) { ctx.toast('Not enough tokens to double', 'bad'); return; }
    phase = 'busy'; ui.refresh();
    await placeStack(h, add, 0.075);
    const c = drawCard(); h.cards.push(c);
    const m = await dealTo(cardPos(h, 2), c, { rotY: Math.PI + Math.PI / 2 }); // doubled card lies sideways
    h.meshes.push(m);
    if (dead) return;
    if (bjValue(h.cards).total > 21) { h.result = 'BUST'; h.resultKind = 'loss'; sfx.lose(); }
    phase = 'play';
    nextHand();
  }

  async function split() {
    const h = hands[cur];
    if (phase !== 'play' || hands.length > 1 || !h || !canSplit(h.cards)) return;
    const t2 = economy.placeBet('blackjack', h.ticket.bet);
    if (!t2) { ctx.toast('Not enough tokens to split', 'bad'); return; }
    phase = 'busy'; ui.refresh();
    const aces = h.cards[0].rank === 'A';
    const h2 = newHand([h.cards.pop()], t2, 0.18, true);
    const m2 = h.meshes.pop();
    h.split = true; h.x = -0.18;
    h.label.position.copy(P(h.x, 1.0, 0.1)); h2.label.position.copy(P(h2.x, 1.0, 0.1));
    h2.meshes.push(m2);
    hands.push(h2);
    await Promise.all([
      arcTo(tw, h.meshes[0], cardPos(h, 0), { dur: 0.3, lift: 0.03 }),
      arcTo(tw, m2, cardPos(h2, 0), { dur: 0.3, lift: 0.03 }),
      arcTo(tw, h.stacks[0], P(h.x, 0.72), { dur: 0.3, lift: 0.03 }),
    ]);
    await placeStack(h2, t2.bet);
    for (const hh of hands) {
      const c = drawCard(); hh.cards.push(c);
      hh.meshes.push(await dealTo(cardPos(hh, 1), c));
      if (dead) return;
      if (aces) hh.done = true; // split aces: one card each
    }
    phase = 'play';
    if (aces) return finish();
    syncUi();
  }

  function nextHand() {
    hands[cur].done = true;
    while (cur < hands.length && hands[cur].done) cur++;
    if (cur >= hands.length) return finish();
    // a split hand that has one card gets its second card when it becomes active (already dealt above)
    syncUi();
  }

  async function finish() {
    phase = 'busy'; ui.refresh();
    cur = -1;
    if (dealer.meshes[1]?.rotation.z > 1) await flip(dealer.meshes[1]);
    labelHands();
    const alive = hands.some((h) => bjValue(h.cards).total <= 21) && !(hands.length === 1 && isBlackjack(hands[0].cards));
    while (alive && bjValue(dealer.cards).total < 17 && !dead) {
      await tw.wait(0.35);
      const c = drawCard(); dealer.cards.push(c);
      dealer.meshes.push(await dealTo(dealerPos(dealer.cards.length - 1), c));
      labelHands();
    }
    if (dead) return;
    await tw.wait(0.3);
    let net = 0, msgs = [];
    for (const h of hands) {
      const r = bjPayout(h.cards, dealer.cards, h.ticket.bet, h.split);
      economy.settle(h.ticket, r.payout, { label: r.msg });
      net += r.payout - h.ticket.bet;
      h.result = r.payout > h.ticket.bet ? `+${r.payout - h.ticket.bet}` : r.payout === h.ticket.bet ? 'PUSH' : h.result || 'LOSE';
      h.resultKind = r.payout > h.ticket.bet ? 'win' : r.payout === h.ticket.bet ? 'push' : 'loss';
      msgs.push(r.msg);
      // chips: pay out from the rack, or the dealer collects
      if (r.payout > h.ticket.bet) {
        const won = chipStack(r.payout - h.ticket.bet); won.position.copy(RACK); frame.add(won); loose.add(won);
        sfx.chip();
        arcTo(tw, won, P(h.x - 0.075, 0.72), { dur: 0.5, lift: 0.1 });
      } else if (r.payout < h.ticket.bet) {
        h.stacks.forEach((s) => arcTo(tw, s, RACK.clone().setY(0.04), { dur: 0.5, lift: 0.08 }).then(() => (s.visible = false)));
      }
    }
    labelHands();
    await tw.wait(0.5);
    if (dead) return;
    const big = msgs.includes('BLACKJACK!');
    if (net > 0) { sfx.win(big); if (net >= 100) ctx.celebrate(net); }
    else if (net < 0) sfx.lose();
    ui.status(`${[...new Set(msgs)].join(' · ')}${net ? ` (${net > 0 ? '+' : ''}${net})` : ''}`, net > 0 ? 'good' : net < 0 ? 'bad' : '');
    phase = 'done';
    showGhostBet();
    ui.refresh();
  }

  function changeBet(d) {
    if (phase !== 'bet' && phase !== 'done') return;
    betIdx = Math.max(0, Math.min(BETS.length - 1, betIdx + d));
    sfx.chip(); showGhostBet(); ui.refresh();
  }

  showGhostBet();
  room.lookFrom?.(frame.localToWorld(P(0, 0.22, 1.62 - topY)), frame.localToWorld(P(0, 1.08, 0)));

  const idle = () => phase === 'bet' || phase === 'done';
  const h = () => hands[cur];
  return {
    title: 'Blackjack',
    controls: () => [
      { id: 'deal', caps: ['Space'], keys: [' ', 'Enter'], label: phase === 'done' ? 'Deal again' : 'Deal', on: idle() },
      { id: 'bet-', caps: ['↓'], keys: ['ArrowDown', '-'], label: 'Bet −', on: idle() },
      { id: 'bet+', caps: ['↑'], keys: ['ArrowUp', '+', '='], label: `Bet + (${BETS[betIdx]})`, on: idle() },
      { id: 'hit', caps: ['H'], keys: ['h'], label: 'Hit', on: phase === 'play' },
      { id: 'stand', caps: ['S'], keys: ['s'], label: 'Stand', on: phase === 'play' },
      { id: 'double', caps: ['D'], keys: ['d'], label: 'Double', on: phase === 'play' && h()?.cards.length === 2 && economy.coins() >= (h()?.ticket.bet || 0) },
      { id: 'split', caps: ['P'], keys: ['p'], label: 'Split', on: phase === 'play' && hands.length === 1 && canSplit(h()?.cards || []) && economy.coins() >= (h()?.ticket.bet || 0) },
    ],
    act(id) {
      ({ deal, hit, stand, double, split, 'bet-': () => changeBet(-1), 'bet+': () => changeBet(1) })[id]?.();
    },
    update(dt) { tw.update(dt); },
    setDeck(url) { cards.setDeck(url); },
    destroy() {
      dead = true;
      tw.finishAll();
      hands.forEach((hh) => hh.ticket?.open && economy.settle(hh.ticket, hh.ticket.bet, { refund: true, label: 'Left the table' }));
      cards.disposeAll();
      disposeTree(frame);
    },
  };
}
