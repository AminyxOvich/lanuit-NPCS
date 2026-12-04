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
import { createBankroll } from './bankroll.js';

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
  const lamp = new THREE.PointLight(0xfff4e0, 1.1, 2.6, 1.6); lamp.position.copy(P(0, 1.15, 0.9)); frame.add(lamp);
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

  // ---------- the regulars play too (play money, they never touch your tokens) ----------
  const BOT_NAMES = ['Mia', 'Theo', 'Sam'];
  const BOT_LINES = {
    hit: ['Hit me.', 'One more.', 'Card, please.'], stand: ['I\u2019ll stand.', 'Good here.', 'Stay.'],
    double: ['Double down!', 'Let\u2019s double it.'], bust: ['Ugh, bust.', 'Too many…', 'Argh!'],
    win: ['Yes!', 'Pay me!', 'Nice.'], lose: ['Not again.', 'House wins…', 'Hmm.'], bj: ['BLACKJACK!', 'Natural 21!'],
    youWin: ['Nice hand!', 'Lucky you.'], youBust: ['Ouch.', 'Happens to all of us.'],
  };
  const line = (k) => { const a = BOT_LINES[k]; return a[Math.floor(Math.random() * a.length)]; };
  const centreL = P(0, (D - 0.95 + 0.92) / 2);
  const bots = (crew.npcs || []).map((n, i) => {
    const w = n.seat.getWorldPosition(new THREE.Vector3());
    const local = frame.worldToLocal(w.clone()).setY(0);
    const dir = centreL.clone().sub(local).setY(0).normalize();
    const b = {
      name: BOT_NAMES[i % 3], who: n.who, local, dir, rotY: Math.atan2(-dir.x, -dir.z),
      spot: local.clone().addScaledVector(dir, 0.6), betSpot: local.clone().addScaledVector(dir, 0.42),
      side: new THREE.Vector3(-dir.z, 0, dir.x), cards: [], meshes: [], bet: 0, stack: null, label: textSprite({ scale: 0.06 }),
      bubble: textSprite({ w: 640, h: 128, scale: 0.07 }), bubbleT: null,
    };
    b.label.position.copy(b.spot).add(new THREE.Vector3(0, 0.12, 0)); frame.add(b.label);
    b.bubble.position.copy(frame.worldToLocal(w.clone().add(new THREE.Vector3(0, 1.42, 0)))); frame.add(b.bubble);
    return b;
  });
  function botSay(b, text, sec = 2.2) {
    b.bubble.userData.set(text, { color: '#111', bg: 'rgba(255,255,255,.95)', border: 'rgba(0,0,0,.3)' });
    clearTimeout(b.bubbleT); b.bubbleT = setTimeout(() => b.bubble.userData.set(''), sec * 1000);
  }
  const botCardPos = (b, j) => b.spot.clone().addScaledVector(b.side, -0.03 + j * 0.035).addScaledVector(b.dir, -j * 0.02).setY(j * CARD.t * 1.3 + 0.001);
  function labelBot(b) {
    if (!b.cards.length) return b.label.userData.set('');
    const v = bjValue(b.cards).total;
    b.label.userData.set(b.result ? `${b.name} ${b.result}` : `${b.name} ${v}`, { color: b.resultKind === 'win' ? '#7dffb2' : b.resultKind === 'loss' ? '#ff8080' : '#fff' });
  }
  // deal order: from the dealer's left (your right) to his right
  const seatOrder = () => [...bots.map((b) => ({ bot: b, x: b.local.x })), { you: true, x: 0 }].sort((a, b) => a.x - b.x);

  async function playBot(b) {
    ui.status(`${b.name}\u2019s turn: ${bjValue(b.cards).total}`, '');
    b.who.react?.('think');
    await tw.wait(0.5 + Math.random() * 0.5);
    const up = bjValue([dealer.cards[0]]).total;
    for (let guard = 0; guard < 8 && !dead; guard++) {
      const v = bjValue(b.cards);
      if (v.total >= 21) break;
      const doubleIt = b.cards.length === 2 && (v.total === 11 || (v.total === 10 && up <= 9)) && !v.soft;
      const hitIt = v.soft ? v.total <= 17 : v.total < 12 || (v.total < 17 && up >= 7);
      if (!doubleIt && !hitIt) { botSay(b, line('stand')); b.who.react?.('check'); break; }
      botSay(b, line(doubleIt ? 'double' : 'hit')); b.who.react?.('call');
      if (doubleIt) {
        const extra = chipStack(b.bet); extra.position.copy(b.betSpot).add(b.side.clone().multiplyScalar(0.07)); frame.add(extra); loose.add(extra); b.stacks.push(extra);
        b.bet *= 2; sfx.chip();
      }
      await tw.wait(0.25);
      const c = drawCard(); b.cards.push(c);
      b.meshes.push(await dealTo(botCardPos(b, b.cards.length - 1), c, { rotY: b.rotY + (doubleIt ? Math.PI / 2 : 0) }));
      labelBot(b);
      if (doubleIt) break;
    }
    b.who.react?.('none');
    if (bjValue(b.cards).total > 21) { b.result = 'BUST'; b.resultKind = 'loss'; botSay(b, line('bust')); b.who.react?.('lose'); labelBot(b); }
    await tw.wait(0.35);
  }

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
    bots.forEach((b) => { b.cards = []; b.meshes = []; b.result = null; b.resultKind = null; b.stacks = []; b.label.userData.set(''); });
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
    // the regulars put their chips in
    bots.forEach((b) => {
      b.bet = BETS[Math.floor(Math.random() * 4)]; b.stacks = [];
      const st = chipStack(b.bet); st.position.copy(b.betSpot); frame.add(st); loose.add(st); b.stacks.push(st);
    });
    if (bots.length) sfx.chip();
    const order = seatOrder();
    for (let round = 0; round < 2 && !dead; round++) {
      for (const seat of order) {
        if (dead) return;
        if (seat.you) { const c = drawCard(); h.cards.push(c); h.meshes.push(await dealTo(cardPos(h, round), c)); }
        else { const b = seat.bot; const c = drawCard(); b.cards.push(c); b.meshes.push(await dealTo(botCardPos(b, round), c, { rotY: b.rotY })); labelBot(b); }
      }
      if (dead) return;
      const d = drawCard(); dealer.cards.push(d);
      dealer.meshes.push(await dealTo(dealerPos(round), d, { faceUp: round === 0 }));
      labelHands();
    }
    if (dead) return;
    bots.forEach((b) => { if (isBlackjack(b.cards)) { botSay(b, line('bj')); b.who.react?.('win'); } });
    if (isBlackjack(dealer.cards)) { h.done = true; return finish(); }
    // everyone plays in turn, you included
    for (const seat of order) {
      if (dead) return;
      if (seat.you) {
        if (isBlackjack(h.cards)) { h.done = true; continue; }
        await yourTurn();
        if (dead) return;
        phase = 'busy'; ui.refresh();
      } else if (!isBlackjack(seat.bot.cards)) await playBot(seat.bot);
    }
    if (!dead) finish();
  }

  let youResolve = null;
  function yourTurn() {
    phase = 'play'; cur = 0;
    while (cur < hands.length && hands[cur].done) cur++;
    syncUi();
    ui.status(`Your turn: ${bjValue(hands[cur].cards).total}`, 'turn');
    return new Promise((res) => (youResolve = res));
  }
  function endYourTurn() {
    phase = 'busy'; ui.refresh(); labelHands();
    const tot = hands.map((h) => h.result || bjValue(h.cards).total).join(' / ');
    if (youResolve) ui.status(`You: ${tot}. The table plays…`, '');
    if (youResolve) { const r = youResolve; youResolve = null; r(); } else finish();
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
    if (aces) return endYourTurn();
    syncUi();
  }

  function nextHand() {
    hands[cur].done = true;
    while (cur < hands.length && hands[cur].done) cur++;
    if (cur >= hands.length) return endYourTurn();
    // a split hand that has one card gets its second card when it becomes active (already dealt above)
    syncUi();
  }

  async function finish() {
    phase = 'busy'; ui.refresh();
    cur = -1;
    if (dealer.meshes[1]?.rotation.z > 1) await flip(dealer.meshes[1]);
    labelHands();
    const live = (c) => bjValue(c).total <= 21 && !isBlackjack(c);
    const alive = hands.some((h) => live(h.cards) || (h.split && bjValue(h.cards).total <= 21)) || bots.some((b) => live(b.cards));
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
    // the regulars get paid (or not) and react
    bots.forEach((b, i) => {
      const r = bjPayout(b.cards, dealer.cards, b.bet);
      b.result = r.payout > b.bet ? `+${r.payout - b.bet}` : r.payout === b.bet ? 'PUSH' : b.result || 'LOSE';
      b.resultKind = r.payout > b.bet ? 'win' : r.payout === b.bet ? 'push' : 'loss';
      labelBot(b);
      if (r.payout > b.bet) { b.who.react?.('win'); if (!r.blackjack) setTimeout(() => !dead && botSay(b, line('win')), 200 * i); const won = chipStack(r.payout - b.bet); won.position.copy(RACK); frame.add(won); loose.add(won); arcTo(tw, won, b.betSpot.clone().add(b.side.clone().multiplyScalar(-0.07)), { dur: 0.5, lift: 0.1 }); }
      else if (r.payout < b.bet) { b.who.react?.('lose'); (b.stacks || []).forEach((st) => arcTo(tw, st, RACK.clone().setY(0.04), { dur: 0.5, lift: 0.08 }).then(() => (st.visible = false))); if (b.result !== 'BUST') setTimeout(() => !dead && botSay(b, line('lose')), 200 * i); }
    });
    labelHands();
    await tw.wait(0.5);
    if (dead) return;
    // a regular comments on your hand now and then
    if (bots.length && Math.random() < 0.6) { const b = bots[Math.floor(Math.random() * bots.length)]; setTimeout(() => !dead && botSay(b, line(net > 0 ? 'youWin' : 'youBust')), 900); }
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
  room.lookFrom?.(frame.localToWorld(P(0, -0.12, 2.1 - topY)), frame.localToWorld(P(0, 1.16, 0)), { onTable: true });

  const idle = () => phase === 'bet' || phase === 'done';
  // your tokens as chip stacks beside you: click one to bet that much
  const bank = createBankroll(room, {
    values: BETS, amount: () => economy.coins(),
    selected: () => (idle() ? BETS[betIdx] : null),
    canPick: (v) => idle() && economy.canBet(v),
    onPick: (v) => { betIdx = BETS.indexOf(v); showGhostBet(); },
  });
  room.setBankroll?.(bank);
  const h = () => hands[cur];
  const under = (hit, root) => { for (let o = hit?.object; o; o = o.parent) if (o === root) return true; return false; };
  function hoverInfo(ray) {
    const hit = ray.intersectObjects([shoe, ...loose, ...bots.map((b) => crew.npcs[bots.indexOf(b)].seat)], true)[0];
    if (!hit) return null;
    if (under(hit, shoe)) return '<b>The shoe</b> · 6 decks, Chrono deals from it';
    const bi = bots.findIndex((b, i) => under(hit, crew.npcs[i].seat) || b.meshes.some((m) => under(hit, m)));
    if (bi >= 0) { const b = bots[bi]; return `<b>${b.name}</b>${b.cards.length ? ` · ${bjValue(b.cards).total}${b.bet ? ` · bet ${b.bet}` : ''}` : ' · waiting for the deal'}`; }
    if (dealer.meshes.some((m) => under(hit, m))) return `<b>Dealer</b> · shows ${bjValue([dealer.cards[0]]).total} · stands on 17`;
    const hi = hands.findIndex((h) => h.meshes.some((m) => under(hit, m)));
    if (hi >= 0) return `<b>Your hand</b> · ${bjValue(hands[hi].cards).total}${phase === 'play' ? ' · <kbd>H</kbd> hit · <kbd>S</kbd> stand' : ''}`;
    return null;
  }

  return {
    title: 'Blackjack',
    hoverInfo,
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
      if (youResolve) { const r = youResolve; youResolve = null; r(); }
      bots.forEach((b) => clearTimeout(b.bubbleT));
      tw.finishAll();
      hands.forEach((hh) => hh.ticket?.open && economy.settle(hh.ticket, hh.ticket.bet, { refund: true, label: 'Left the table' }));
      cards.disposeAll();
      bank.dispose();
      disposeTree(frame);
    },
  };
}
