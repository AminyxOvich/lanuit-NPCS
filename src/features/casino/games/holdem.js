// Texas Hold'em at the poker table: you vs three regulars (Grandma Rosa, Lucky Lou, Ace Nakamura),
// Chrono deals. Rules: holdemEngine.js. Opponents: holdemBots.js (they bluff, and each has a tell).
//
// Money: one buy-in ticket per sit-down (economy.placeBet), settled ONCE with your final stack
// when you cash out, bust, or leave (leaving mid-hand refunds what you put in this hand).
// ctx.table (optional) is the 3D table from tableCrew.js: NPC reactions, cards on the felt, pot, turn ring.
import { cardEl } from './cards.js';
import { createHoldem } from './holdemEngine.js';
import { decide, PERSONAS, pickLine } from './holdemBots.js';
import { evalHand, equity } from './holdemEval.js';

const SEATS = [null, 'lou', 'rosa', 'ace'];   // engine seat -> persona (0 = you), left to right as you see them
const CREW = { 1: 0, 2: 2, 3: 1 };            // engine seat -> NPC index in tableCrew (where they sit on screen)
const BUYINS = [20, 50, 100, 200, 500];
const REBUYS = 1;                              // each regular rebuys once, then leaves the table
const STOP = Symbol('stop');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const NAME = { 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' };
const rankName = (v) => NAME[v] || String(v);
const backEl = () => { const d = document.createElement('div'); d.className = 'card face-down'; d.innerHTML = '<div class="card-inner"><div class="card-back"></div></div>'; return d; };
const GREET = { 1: 'Fresh meat! 🤠', 2: 'Hello, dear! 👋', 3: '…' };

function preflopName([a, b]) {
  const [hi, lo] = a.value >= b.value ? [a, b] : [b, a];
  if (hi.value === lo.value) return `Pocket ${rankName(hi.value)}${hi.value === 6 ? 'es' : 's'}`;
  return `${rankName(hi.value)}-${rankName(lo.value)}${hi.suit === lo.suit ? ' suited' : ''}`;
}

export function mountHoldem(root, ctx) {
  const T = ctx.table || null;
  let destroyed = false, ticket = null, eng = null, buyIn = 0, coach = true;
  let handsDone = 0;                // hands finished this sit-down (no XP for sitting down and leaving)
  let human = null;                 // resolve() of the pending human decision
  let flags = {};                   // seat -> { bluffed, told } for the current hand
  const rebuys = { 1: 0, 2: 0, 3: 0 };
  const explained = new Set();      // tells Chrono already pointed out
  const read = { acts: 0, aggr: 0, get aggro() { return this.acts < 6 ? 0.3 : this.aggr / this.acts; } };
  const alive = () => { if (destroyed) throw STOP; };

  root.innerHTML = `
    <div class="holdem">
      <div class="he-lobby">
        <div class="he-title">Texas Hold'em <span>· you vs the regulars, Chrono deals</span></div>
        <div class="he-cast">${[1, 2, 3].map((s) => { const p = PERSONAS[SEATS[s]]; return `<div class="he-castcard"><span>${p.avatar}</span><b>${p.name}</b><small>${p.tag}</small></div>`; }).join('')}</div>
        <div class="he-buyin"></div>
        <p class="he-note">Blinds are 1/50 of the buy-in. Bluff them, read them: <b>everyone at this table has a tell.</b> Virtual tokens only.</p>
      </div>
      <div class="he-table hidden">
        <div class="he-opps">${[1, 2, 3].map((s) => { const p = PERSONAS[SEATS[s]]; return `
          <div class="he-seat" data-seat="${s}">
            <div class="he-av">${p.avatar}<i class="he-badge"></i></div>
            <div class="he-id"><b>${p.name}</b><small class="he-st"></small></div>
            <div class="he-hole"></div>
            <div class="he-bet"></div>
            <div class="he-bubble"></div>
            <div class="he-stamp">BLUFF!</div>
          </div>`; }).join('')}</div>
        <div class="he-mid">
          <div class="he-board"></div>
          <div class="he-pot"><small>POT</small><b>0</b></div>
        </div>
        <div class="he-chrono"><span class="he-chrono-ico">🤖</span><span class="he-chrono-text">Chrono shuffles…</span></div>
        <div class="he-me">
          <div class="he-mycards"></div>
          <div class="he-myinfo">
            <div><b class="he-mystack"></b> <i class="he-badge he-mybadge"></i> <span class="he-mybet"></span></div>
            <div class="he-myhand"></div>
          </div>
          <div class="he-actions">
            <button class="btn" data-a="fold" title="F">Fold</button>
            <button class="btn" data-a="call" title="C">Check</button>
            <button class="btn spin" data-a="raise" title="R">Raise</button>
          </div>
          <div class="he-after hidden">
            <button class="btn spin" data-a="next" title="Space">Next hand</button>
            <button class="btn" data-a="cashout">Cash out</button>
          </div>
          <button class="icon-btn he-coach" data-a="coach" title="Coach: your hand and win chance">🎓</button>
        </div>
        <div class="he-raisebox hidden">
          <input type="range" class="he-slider" />
          <div class="he-presets"><button class="btn small" data-p="min">Min</button><button class="btn small" data-p="half">½ pot</button><button class="btn small" data-p="pot">Pot</button><button class="btn small" data-p="all">All-in</button></div>
          <button class="btn spin" data-a="confirm"></button>
          <button class="btn small" data-a="cancel">✕</button>
        </div>
        <div class="he-banner hidden"></div>
      </div>
    </div>`;
  const $ = (s) => root.querySelector(s);
  const seatEl = (s) => root.querySelector(`.he-seat[data-seat="${s}"]`);
  const persona = (s) => PERSONAS[SEATS[s]];
  const P = (s) => eng.state.players[s];

  // ---------- small UI helpers ----------
  function say(text) {
    const el = $('.he-chrono-text');
    el.textContent = text;
    el.parentElement.classList.remove('pop'); void el.offsetWidth; el.parentElement.classList.add('pop');
  }
  function bubble(seat, html, ms = 2200) {
    const b = seatEl(seat)?.querySelector('.he-bubble');
    if (!b) return;
    b.innerHTML = html; b.classList.add('show');
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), ms);
  }
  function banner(html, kind = '') {
    const b = $('.he-banner');
    b.innerHTML = html; b.className = `he-banner show ${kind}`;
  }
  const cards = (list, opts = {}) => list.map((c, i) => { const el = cardEl(c, opts); if (opts.anim) { el.classList.add('deal-in'); el.style.animationDelay = `${i * 80}ms`; } return el; });

  function render() {
    if (!eng || destroyed) return;
    const S = eng.state;
    const pot = eng.pot();
    $('.he-pot b').textContent = pot;
    for (const s of [1, 2, 3]) {
      const p = P(s), el = seatEl(s);
      el.classList.toggle('folded', p.folded && !p.out && S.street !== 'idle');
      el.classList.toggle('out', p.out && rebuys[s] >= REBUYS);
      el.classList.toggle('turn', S.toAct === s);
      el.classList.toggle('allin', p.allIn);
      el.querySelector('.he-st').textContent = p.out && rebuys[s] >= REBUYS ? 'left the table' : `${p.stack} chips${p.allIn ? ' · ALL IN' : ''}`;
      el.querySelector('.he-bet').textContent = p.bet ? p.bet : '';
    }
    const me = P(0);
    $('.he-mystack').textContent = `${me.stack} chips`;
    $('.he-mybet').textContent = me.bet ? `in: ${me.bet}` : '';
    root.querySelector('.he-me').classList.toggle('turn', S.toAct === 0);
  }

  function badges(e) {
    root.querySelectorAll('.he-badge').forEach((b) => (b.textContent = ''));
    const mark = (seat, t) => { const b = seat === 0 ? $('.he-mybadge') : seatEl(seat)?.querySelector('.he-badge'); if (b) b.textContent = b.textContent ? `${b.textContent} ${t}` : t; };
    mark(e.button, 'D'); mark(e.sbSeat, 'SB'); mark(e.bbSeat, 'BB');
  }

  function renderBoard(anim = 0) {
    const el = $('.he-board');
    el.innerHTML = '';
    const b = eng.state.board;
    for (let i = 0; i < 5; i++) {
      if (b[i]) { const c = cardEl(b[i]); if (i >= b.length - anim) c.classList.add('deal-in'); c.dataset.key = `${b[i].value}${b[i].suit}`; el.appendChild(c); }
      else el.insertAdjacentHTML('beforeend', '<div class="he-slot"></div>');
    }
  }

  function coachLine() {
    const el = $('.he-myhand');
    const me = P(0);
    if (!coach || !me.hole.length || me.folded) { el.textContent = me.folded ? 'Folded' : ''; return; }
    const board = eng.state.board;
    const name = board.length ? evalHand(me.hole.concat(board)).name : preflopName(me.hole);
    const opp = [1, 2, 3].filter((s) => !P(s).folded && !P(s).out).length;
    const eq = opp ? equity(me.hole, board, opp, 300) : 1;
    el.innerHTML = `${name} · <b>${Math.round(eq * 100)}%</b> to win`;
  }

  // ---------- lobby ----------
  function lobby() {
    $('.he-lobby').classList.remove('hidden');
    $('.he-table').classList.add('hidden');
    T?.reset();
    const coins = ctx.economy.coins();
    const ok = BUYINS.filter((b) => b <= coins && b >= ctx.economy.rules.minBet);
    $('.he-buyin').innerHTML = ok.length
      ? ok.map((b) => `<button class="btn ${b === ok[Math.min(1, ok.length - 1)] ? 'spin' : ''}" data-buyin="${b}">Sit down · ${b}<small>blinds ${Math.max(1, Math.round(Math.max(2, Math.round(b / 50)) / 2))}/${Math.max(2, Math.round(b / 50))}</small></button>`).join('')
      : `<p>You need at least ${BUYINS[0]} tokens to sit at this table. Exhibits and quizzes in the museum earn more.</p>`;
  }

  function sitDown(amount) {
    ticket = ctx.economy.placeBet('poker', amount);
    if (!ticket) { ctx.toast('Not enough coins for that buy-in', 'bad'); return; }
    buyIn = amount; handsDone = 0;
    const bb = Math.max(2, Math.round(amount / 50)), sb = Math.max(1, Math.round(bb / 2));
    eng = createHoldem({ players: SEATS.map((id, s) => ({ id: id || 'you', name: id ? PERSONAS[id].name : 'You', stack: amount, human: s === 0 })), sb, bb });
    Object.keys(rebuys).forEach((k) => (rebuys[k] = 0));
    $('.he-lobby').classList.add('hidden');
    $('.he-table').classList.remove('hidden');
    [1, 2, 3].forEach((s) => T?.npcPresent(CREW[s], true));
    ctx.sfx.chip();
    say(`Welcome to my table. Blinds ${sb}/${bb}. Good luck… you'll need it.`);
    [1, 2, 3].forEach((s, i) => setTimeout(() => !destroyed && bubble(s, GREET[s]), 300 + i * 450));
    $('[data-a="cashout"]').classList.remove('hidden');
    render();
    playHand().catch((e) => { if (e !== STOP) console.error(e); });
  }

  // ---------- one hand ----------
  async function playHand() {
    $('.he-after').classList.add('hidden');
    $('.he-banner').className = 'he-banner hidden';
    flags = { 1: {}, 2: {}, 3: {} };
    root.querySelectorAll('.he-seat').forEach((el) => { el.classList.remove('shown', 'winner', 'bluffed'); el.querySelector('.he-hole').innerHTML = ''; });
    $('.he-mycards').innerHTML = ''; $('.he-mycards').classList.remove('mucked'); $('.he-myhand').textContent = '';
    T?.newHand();
    await process(eng.startHand());
    while (eng && eng.state.street !== 'done' && eng.state.street !== 'idle') {
      alive();
      const seat = eng.state.toAct;
      if (seat < 0) break;
      render();
      if (seat === 0) await humanTurn(); else await botTurn(seat);
    }
  }

  async function process(events) {
    for (const e of events) {
      alive();
      if (e.type === 'tableOver') { await tableOver(); return; }
      if (e.type === 'blinds') { badges(e); ctx.sfx.chip(); say(['Shuffle up and deal.', 'New hand. Blinds are in.', 'Cards in the air!'][eng.state.handNo % 3]); T?.setPot(eng.pot(), eng.state.bb); render(); }
      if (e.type === 'deal') await dealHoles();
      if (e.type === 'action') showAction(e);
      if (e.type === 'street') {
        await wait(450); alive();
        say({ flop: 'The flop.', turn: 'The turn.', river: 'And the river…' }[e.street]);
        for (let i = 0; i < e.cards.length; i++) { ctx.sfx.card(); await wait(160); alive(); }
        renderBoard(e.cards.length); T?.setBoard(eng.state.board);
        render(); coachLine();
        await wait(350);
      }
      if (e.type === 'showdown') await showdown(e);
      if (e.type === 'handEnd') await handEnd(e);
    }
  }

  async function dealHoles() {
    const live = eng.state.players.filter((p) => !p.out);
    for (let r = 0; r < 2; r++) for (const p of live) {
      ctx.sfx.card();
      if (p.seat === 0) { $('.he-mycards').replaceChildren(...cards(p.hole.slice(0, r + 1), { anim: false })); T?.setMine?.(p.hole.slice(0, r + 1)); }
      else { seatEl(p.seat).querySelector('.he-hole').replaceChildren(...Array.from({ length: r + 1 }, backEl)); T?.setHole(CREW[p.seat], r + 1); }
      await wait(90); alive();
    }
    renderBoard(); T?.setBoard([]);
    coachLine();
  }

  function showAction(e) {
    const word = { fold: 'Fold', check: 'Check', call: `Call ${e.to}`, bet: `Bet ${e.to}`, raise: `Raise to ${e.to}`, allin: `ALL IN (${e.to})` }[e.kind];
    if (e.added) ctx.sfx.chip();
    if (e.seat !== 0) {
      const p = persona(e.seat), ci = CREW[e.seat];
      bubble(e.seat, `<b>${word}</b><br>${pickLine(p, e.kind)}`);
      T?.react(ci, e.kind === 'bet' ? 'raise' : e.kind);
      if (e.kind === 'fold') { T?.foldHole(ci); seatEl(e.seat).querySelector('.he-hole').innerHTML = ''; }
    } else {
      if (e.kind === 'fold') { $('.he-mycards').classList.add('mucked'); T?.muckMine?.(); }
    }
    T?.setPot(eng.pot(), eng.state.bb);
    render();
  }

  async function botTurn(seat) {
    const p = persona(seat), ci = CREW[seat];
    seatEl(seat).classList.add('thinking');
    T?.setTurn(ci); T?.react(ci, 'think');
    const d = decide(eng.viewFor(seat), p, read);
    await wait(d.think); alive();
    seatEl(seat).classList.remove('thinking');
    if (d.tell) {
      flags[seat].told = true;
      bubble(seat, `<i>${p.name.split(' ')[p.id === 'ace' ? 0 : 1]} ${p.tell.text}</i>`, 1600);
      T?.react(ci, p.tell.anim);
      await wait(900); alive();
    }
    if (d.bluff && (d.type === 'raise' || d.type === 'allin')) flags[seat].bluffed = true;
    await process(eng.act(seat, d));
  }

  function humanTurn() {
    const L = eng.legal(0);
    T?.setTurn('you');
    say(L.toCall ? `${L.toCall} to you.` : 'Your move.');
    const call = $('[data-a="call"]');
    call.textContent = L.canCheck ? 'Check' : L.toCall >= P(0).stack ? `All in ${L.toCall}` : `Call ${L.toCall}`;
    const raise = $('[data-a="raise"]');
    raise.disabled = !L.canRaise;
    raise.textContent = eng.state.currentBet ? 'Raise' : 'Bet';
    $('[data-a="fold"]').disabled = L.canCheck; // never fold for free
    $('.he-actions').classList.add('live');
    return new Promise((res) => { human = res; }).then(async (a) => {
      human = null;
      alive(); // destroy() wakes this with a fold after the DOM is gone
      $('.he-actions').classList.remove('live');
      $('.he-raisebox').classList.add('hidden');
      read.acts++; if (a.type === 'raise' || a.type === 'allin') read.aggr++;
      await process(eng.act(0, a));
    });
  }

  function openRaise() {
    const L = eng.legal(0), bb = eng.state.bb;
    const s = $('.he-slider');
    s.min = L.minTo; s.max = L.maxTo; s.step = bb; s.value = L.minTo;
    const presets = { min: L.minTo, half: L.currentBet + Math.round((L.pot + L.toCall) / 2), pot: L.currentBet + L.pot + L.toCall, all: L.maxTo };
    root.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { s.value = Math.max(L.minTo, Math.min(L.maxTo, presets[b.dataset.p])); sync(); ctx.sfx.chip(); }));
    const sync = () => { const v = +s.value; $('[data-a="confirm"]').textContent = v >= L.maxTo ? `ALL IN ${v}` : `${eng.state.currentBet ? 'Raise to' : 'Bet'} ${v}`; };
    s.oninput = sync; sync();
    $('.he-raisebox').classList.remove('hidden');
  }

  async function showdown(e) {
    say('Showdown! Cards up.');
    for (const [seat, h] of Object.entries(e.hands)) {
      const s = +seat;
      if (s === 0) continue;
      seatEl(s).classList.add('shown');
      seatEl(s).querySelector('.he-hole').replaceChildren(...cards(h.hole));
      T?.showHole(CREW[s], h.hole);
      bubble(s, `<b>${h.name}</b>`, 4000);
      ctx.sfx.card();
      await wait(450); alive();
    }
    const mine = e.hands[0];
    if (mine) $('.he-myhand').innerHTML = `<b>${mine.name}</b>`;
    lastShowdown = e.hands;
  }
  let lastShowdown = null;

  async function handEnd(e) {
    handsDone++;
    const winners = Object.keys(e.won).map(Number);
    const hands = e.showdown ? lastShowdown : null;
    lastShowdown = null;
    // highlight the winning five on the board
    if (hands) {
      const best = new Set(winners.flatMap((s) => hands[s].best.map((c) => `${c.value}${c.suit}`)));
      root.querySelectorAll('.he-board .card').forEach((c) => c.classList.toggle('win', best.has(c.dataset.key)));
    }
    winners.forEach((s) => { if (s) { seatEl(s).classList.add('winner'); T?.react(CREW[s], 'win'); } });
    // bluffs: stamped when revealed at showdown, sometimes shown off after winning uncontested
    for (const s of [1, 2, 3]) {
      if (!flags[s].bluffed) continue;
      const p = persona(s);
      const revealed = hands?.[s] && hands[s].cat <= 1;
      const shownOff = !e.showdown && winners[0] === s && Math.random() < 0.5;
      if (!revealed && !shownOff) continue;
      seatEl(s).classList.add('bluffed', 'shown');
      seatEl(s).querySelector('.he-hole').replaceChildren(...cards(P(s).hole));
      T?.showHole(CREW[s], P(s).hole);
      bubble(s, shownOff ? `${pickLine(p, 'showBluff')}` : `<b>${hands[s].name}</b> · bluffing!`, 4000);
      if (flags[s].told && !explained.has(p.id)) {
        explained.add(p.id);
        setTimeout(() => !destroyed && say(`Did you catch it? ${p.name} ${p.tell.text.replace(/ [^\w…]+$/, '')} when bluffing. Remember that.`), 1800);
      } else if (shownOff) setTimeout(() => !destroyed && say(`${p.name.split(' ')[0]} shows a bluff. Cheeky.`), 1500);
    }
    // the tells also show on strong hands: Rosa's glasses
    for (const s of [1, 2, 3]) {
      const p = persona(s);
      if (p.id === 'rosa' && flags[s].told && hands?.[s] && hands[s].cat >= 2 && !explained.has('rosa')) {
        explained.add('rosa');
        setTimeout(() => !destroyed && say('Notice Rosa touched her glasses before raising? She had it. She always does.'), 1800);
      }
    }
    const total = Object.values(e.won).reduce((a, b) => a + b, 0);
    const youWon = e.won[0] || 0;
    if (youWon) {
      banner(`You win <b>+${youWon}</b>${hands?.[0] ? ` · ${hands[0].name}` : ''}`, 'good');
      ctx.sfx.win(youWon >= buyIn);
      if (youWon >= buyIn * 1.5) ctx.celebrate?.(youWon);
      T?.reactAll('lose', winners.map((s) => CREW[s]));
    } else {
      const w = winners[0];
      banner(`${persona(w).name} wins ${total}${hands?.[w] ? ` · ${hands[w].name}` : ''}`);
      bubble(w, pickLine(persona(w), 'win'), 2500);
      ctx.sfx.lose();
    }
    T?.setPot(0, eng.state.bb); T?.setTurn(null);
    render();
    await wait(900); alive();
    await afterHand();
  }

  async function afterHand() {
    for (const s of [1, 2, 3]) {
      const p = P(s);
      if (p.stack > 0 || p.out) continue;
      if (rebuys[s] < REBUYS) {
        rebuys[s]++;
        eng.addChips(s, buyIn);
        bubble(s, pickLine(persona(s), 'bust'), 2600);
      } else {
        p.out = true;
        bubble(s, 'I\'m done. Good game.', 2600);
        T?.npcPresent(CREW[s], false);
      }
    }
    render();
    const botsLeft = [1, 2, 3].filter((s) => P(s).stack > 0);
    if (P(0).stack <= 0) {
      ctx.economy.settle(ticket, 0, { label: 'Hold\'em: busted' });
      ticket = null;
      banner('Busted! The regulars thank you for your donation. 🃏', 'bad');
      say('Happens to the best. Buy back in when you\'re ready.');
      $('.he-after').classList.remove('hidden');
      $('[data-a="next"]').textContent = 'Buy back in';
      $('[data-a="cashout"]').classList.add('hidden');
      return;
    }
    if (!botsLeft.length) {
      say('You cleaned out my whole table. Respect.');
      return cashOut(true);
    }
    $('[data-a="next"]').textContent = 'Next hand';
    $('[data-a="cashout"]').classList.remove('hidden');
    $('.he-after').classList.remove('hidden');
  }

  async function tableOver() { if (P(0).stack > 0) cashOut(true); }

  function cashOut(cleaned = false) {
    if (!ticket) return lobby();
    const stack = P(0).stack;
    const out = ctx.economy.settle(ticket, stack, { label: `Hold'em: cashed out ${stack}`, refund: !handsDone });
    ticket = null;
    const net = out?.net ?? stack - buyIn;
    if (net > 0) { ctx.sfx.win(net >= buyIn); if (net >= buyIn) ctx.celebrate?.(net); }
    ctx.toast(cleaned ? `You cleaned out the table: ${net >= 0 ? '+' : ''}${net}` : `Cashed out ${stack} (${net >= 0 ? '+' : ''}${net})`, net >= 0 ? 'good' : 'bad');
    eng = null;
    lobby();
  }

  // ---------- input ----------
  function onClick(e) {
    const bi = e.target.closest('[data-buyin]');
    if (bi) return sitDown(+bi.dataset.buyin);
    const b = e.target.closest('button[data-a]');
    if (!b || b.disabled) return;
    const a = b.dataset.a;
    if (a === 'coach') { coach = !coach; b.classList.toggle('off', !coach); if (eng) coachLine(); return; }
    if (a === 'next') {
      if (!ticket) { eng = null; return lobby(); }
      return playHand().catch((err) => { if (err !== STOP) console.error(err); });
    }
    if (a === 'cashout') return cashOut();
    if (!human) return;
    ctx.sfx.click();
    if (a === 'fold') human({ type: 'fold' });
    if (a === 'call') human({ type: eng.legal(0).canCheck ? 'check' : 'call' });
    if (a === 'raise') openRaise();
    if (a === 'cancel') $('.he-raisebox').classList.add('hidden');
    if (a === 'confirm') { const v = +$('.he-slider').value; human(v >= eng.legal(0).maxTo ? { type: 'allin' } : { type: 'raise', to: v }); }
  }
  function onKey(e) {
    if (e.target.closest?.('input,textarea') && e.target.type !== 'range') return;
    const k = e.key.toLowerCase();
    const press = (sel) => { const b = $(sel); if (b && !b.disabled && b.offsetParent) { e.preventDefault(); b.click(); } };
    if (human) {
      if (k === 'f') press('[data-a="fold"]');
      if (k === 'c') press('[data-a="call"]');
      if (k === 'r') press('[data-a="raise"]');
      if (k === 'enter') press('[data-a="confirm"]');
    } else if (e.code === 'Space') press('[data-a="next"]');
  }
  root.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  lobby();

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      // leaving mid-hand: you get back what you put in this hand (like the other games' refunds)
      if (ticket) ctx.economy.settle(ticket, P(0).stack + eng.committed(0), { label: 'Left the Hold\'em table', refund: !handsDone });
      ticket = null;
      human?.({ type: 'fold' }); // wakes the loop, which then stops
      root.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
      root.querySelectorAll('.he-bubble').forEach((b) => clearTimeout(b._t));
      T?.reset();
      root.innerHTML = '';
    },
  };
}
