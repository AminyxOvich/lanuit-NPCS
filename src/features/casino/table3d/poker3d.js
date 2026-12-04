// Texas Hold'em at the 3D table. The engine, the regulars' personalities and the payouts are
// games/holdem.js (unchanged rules, tested); this file only seats you at the 3D table instead of
// showing the big panel: Hold'em runs in an off-screen host, every button becomes a key in the
// key bar, Chrono's lines go to the status line, and the regulars' names, stacks and chat float
// above their heads. Your two cards lie face up in front of you (tableCrew setMine).
import * as THREE from 'three';
import { mountHoldem } from '../games/holdem.js';
import { textSprite } from './kit.js';
import { createBankroll } from './bankroll.js';

const CREW = { 1: 0, 2: 2, 3: 1 }; // holdem seat -> tableCrew person (same map as holdem.js)

export function createPoker3D(ctx) {
  const { room, ui, sfx } = ctx;
  const crew = room.crews?.poker;
  if (!crew?.table) throw new Error('no 3D poker table');
  room.seat('poker');
  // your own eyes in your chair: sitting tall over the felt, looking across the board at Chrono.
  // Your two cards and the option buttons lie on the felt right in front of you.
  const A = crew.table.anchors?.() || { felt: crew.playerSeat.look.y, pot: crew.playerSeat.look.clone() };
  const PS = crew.playerSeat;
  const seatW = (PS.seat || PS.eye).clone().setY(0);
  const centreW = (PS.centre || PS.look).clone().setY(0);
  const toTable = centreW.clone().sub(seatW).normalize();
  const view = {
    eye: seatW.clone().addScaledVector(toTable, 0.02).setY(A.felt + 0.74),
    look: null,
  };
  // about 27° down: Chrono's face at the top, the board in the middle, your cards and buttons at the bottom
  view.look = view.eye.clone().addScaledVector(toTable, 1).add(new THREE.Vector3(0, -0.51, 0));
  const onFelt = (d, up = 0) => seatW.clone().addScaledVector(toTable, d).setY(A.felt + up);
  room.lookFrom(view.eye, view.look, { onTable: true }); // the buttons lie on the table edge in front of you

  // off-screen but laid out (holdem.js checks offsetParent before pressing a button)
  const host = document.createElement('div');
  host.className = 'he-host';
  host.setAttribute('aria-hidden', 'true');
  Object.assign(host.style, { position: 'absolute', left: '-10000px', top: '0', width: '900px', pointerEvents: 'none' });
  (ctx.mount || document.body).appendChild(host);
  const tableSfx = { ...sfx, card: () => { sfx.card(); room.dealerDeal(); } };
  const game = mountHoldem(host, { economy: ctx.economy, sfx: tableSfx, toast: ctx.toast, celebrate: ctx.celebrate, showFact: () => {}, table: crew.table, get era() { return ctx.era; } });

  const $ = (s) => host.querySelector(s);
  const shown = (el) => !!el && !el.closest('.hidden') && !el.classList.contains('hidden');
  const btn = (a) => host.querySelector(`[data-a="${a}"]`);
  const usable = (a) => { const b = btn(a); return shown(b) && !b.disabled; };
  const press = (a) => { if (usable(a)) btn(a).click(); };

  // ---------- floating labels: each regular's name, stack and what they just said ----------
  const sprites = new THREE.Group(); sprites.name = 'poker-hud'; room.world.add(sprites);
  const seats = [1, 2, 3].map((s) => {
    const person = crew.npcs?.[CREW[s]];
    const w = person ? person.seat.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
    const tag = textSprite({ w: 640, h: 96, scale: 0.1 }); tag.position.copy(w).add(new THREE.Vector3(0, 1.42, 0));
    const bubble = textSprite({ w: 900, h: 120, scale: 0.11 }); bubble.position.copy(w).add(new THREE.Vector3(0, 1.66, 0));
    sprites.add(tag, bubble);
    return { s, tag, bubble, person };
  });
  // the pot and your own line (stack · hand · odds), on the felt in front of you
  const potTag = textSprite({ w: 512, h: 96, scale: 0.08 });
  const meTag = textSprite({ w: 1024, h: 96, scale: 0.075 });
  potTag.position.copy(A.pot).add(new THREE.Vector3(0, 0.16, 0));
  // your two cards: on the felt just past the buttons, close to you; your line floats right behind them
  // (the first bit of felt you can see past the rail, low in the picture)
  let mineAt = null;
  for (let y = -0.46; y < 0.1 && !mineAt; y += 0.04) { const p = room.tableSpot(view.eye, view.look, y); if (p && p.y - 0.03 < A.felt + 0.012) mineAt = p.addScaledVector(toTable, 0.07).add(new THREE.Vector3(0, -0.022, 0)); } // just above the felt
  mineAt ||= onFelt(0.92);
  crew.table.mineAt?.(mineAt, { onSurface: true });
  meTag.position.copy(mineAt).addScaledVector(toTable, 0.13).add(new THREE.Vector3(0, 0.06, 0));
  sprites.add(potTag, meTag);

  // ---------- reading the host ----------
  let dirty = true, buyIdx = -1;
  const mo = new MutationObserver(() => { dirty = true; });
  mo.observe(host, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'disabled'] });
  const scratch = document.createElement('div');
  const plain = (html) => { scratch.innerHTML = html.replace(/<br\s*\/?>/gi, ' · '); return scratch.textContent.replace(/\s+/g, ' ').trim(); };
  const text = (sel) => ($(sel)?.textContent || '').replace(/\s+/g, ' ').trim();
  const buyins = () => [...host.querySelectorAll('[data-buyin]')];
  const phase = () => {
    if (shown($('.he-lobby'))) return 'lobby';
    if ($('.he-actions')?.classList.contains('live')) return shown($('.he-raisebox')) ? 'raise' : 'turn';
    if (shown($('.he-after'))) return 'after';
    return 'wait';
  };

  function sync() {
    dirty = false;
    const ph = phase();
    // status line: the result banner when there is one, otherwise Chrono
    const banner = $('.he-banner');
    if (ph === 'lobby') {
      const b = buyins();
      if (!b.length) ui.status(text('.he-buyin') || 'Not enough tokens for a buy-in', 'bad');
      else { if (buyIdx < 0 || buyIdx >= b.length) buyIdx = Math.max(0, b.findIndex((x) => x.classList.contains('spin'))); ui.status(`Buy-in ${b[buyIdx].dataset.buyin} tokens · blinds ${text(`[data-buyin="${b[buyIdx].dataset.buyin}"] small`).replace('blinds ', '')} · everyone has a tell`, ''); }
    } else if (banner && banner.classList.contains('show')) ui.status(text('.he-banner'), banner.classList.contains('good') ? 'win' : banner.classList.contains('bad') ? 'lose' : '');
    else ui.status(text('.he-chrono-text'), ph === 'turn' || ph === 'raise' ? 'turn' : '');
    // labels
    const atTable = ph !== 'lobby';
    seats.forEach(({ s, tag, bubble }) => {
      const el = host.querySelector(`.he-seat[data-seat="${s}"]`);
      if (!el || !atTable) { tag.userData.set(''); bubble.userData.set(''); return; }
      const name = text(`.he-seat[data-seat="${s}"] .he-id b`), st = text(`.he-seat[data-seat="${s}"] .he-st`);
      const bet = text(`.he-seat[data-seat="${s}"] .he-bet`), badge = text(`.he-seat[data-seat="${s}"] .he-badge`);
      const folded = el.classList.contains('folded'), turn = el.classList.contains('turn'), win = el.classList.contains('winner');
      tag.userData.set(`${badge ? `[${badge}] ` : ''}${name} · ${st}${bet ? ` · in ${bet}` : ''}${folded ? ' · folded' : ''}`, {
        color: win ? '#7dffb2' : folded ? '#9aa' : turn ? '#111' : '#fff', bg: turn ? 'rgba(127,243,255,.92)' : 'rgba(8,10,16,.82)',
      });
      const b = el.querySelector('.he-bubble');
      bubble.userData.set(b?.classList.contains('show') ? plain(b.innerHTML) : '', { color: '#111', bg: 'rgba(255,255,255,.95)', border: 'rgba(0,0,0,.3)' });
    });
    const pot = text('.he-pot b');
    potTag.userData.set(atTable && +pot ? `POT ${pot}` : '', { color: '#ffd76a' });
    const mine = [text('.he-mybadge') && `[${text('.he-mybadge')}]`, text('.he-mystack'), text('.he-mybet'), text('.he-myhand')].filter(Boolean).join(' · ');
    meTag.userData.set(atTable ? `You · ${mine}` : '', { color: '#fff', bg: ph === 'turn' || ph === 'raise' ? 'rgba(20,60,40,.9)' : 'rgba(8,10,16,.82)' });
    ui.refresh();
  }

  // your money on the felt: tokens in the lobby (pick your buy-in), your table chips once seated
  // (on your turn a stack opens the raise and adds that much; Enter confirms)
  let pushed = 0;
  const num = (t) => +(String(t).match(/\d+/)?.[0] || 0);
  const bank = createBankroll(room, {
    values: () => (phase() === 'lobby' ? buyins().map((x) => +x.dataset.buyin).filter((v) => v > 0) : [1, 5, 10, 20, 50]),
    amount: () => (phase() === 'lobby' ? ctx.economy.coins() : num(text('.he-mystack'))),
    title: () => (phase() === 'lobby' ? 'Your tokens' : 'Your chips'),
    selected: () => (phase() === 'lobby' ? +(buyins()[buyIdx]?.dataset.buyin || 0) : null),
    canPick: (v) => (phase() === 'lobby' ? ctx.economy.coins() >= v : (phase() === 'raise' || (phase() === 'turn' && usable('raise')))),
    onPick: (v) => {
      if (phase() === 'lobby') { buyIdx = buyins().findIndex((x) => +x.dataset.buyin === v); return sync(); }
      if (phase() === 'turn') { press('raise'); pushed = 0; }
      const s = $('.he-slider');
      if (!s) return;
      pushed += v; // the chips you pushed in so far: raise to that (never below the minimum raise)
      s.value = Math.max(+s.min, Math.min(+s.max, pushed));
      s.dispatchEvent(new Event('input')); sync();
    },
    verb: (v) => (phase() === 'lobby' ? `buy in for ${v}` : phase() === 'raise' ? `push ${v} more in` : `raise: push ${v} in`),
  });
  room.setBankroll?.(bank, { ndcX: 0.45, ndcY: -0.16 }); // on the felt, right of your cards

  function sliderState() {
    const s = $('.he-slider');
    return s ? { min: +s.min, max: +s.max, value: +s.value } : { min: 0, max: 0, value: 0 };
  }
  function setSlider(frac) {
    const s = $('.he-slider');
    if (!s || frac == null) return;
    const min = +s.min, max = +s.max, step = +s.step || 1;
    const v = frac >= 0.995 ? max : Math.min(max, min + Math.round((frac * (max - min)) / step) * step);
    if (v === +s.value) return;
    s.value = v; s.dispatchEvent(new Event('input')); sfx.chip?.();
  }

  function slide(dir) {
    const s = $('.he-slider');
    if (!s) return;
    s.value = Math.max(+s.min, Math.min(+s.max, +s.value + dir * (+s.step || 1)));
    s.dispatchEvent(new Event('input'));
    sfx.chip?.();
  }

  const api = {
    title: "Texas Hold'em",
    controls() {
      const ph = phase();
      const b = buyins();
      const coachOn = !btn('coach')?.classList.contains('off');
      const common = [{ id: 'coach', caps: ['K'], keys: ['k'], label: `Coach ${coachOn ? 'on' : 'off'}`, on: ph !== 'lobby', active: coachOn }];
      if (ph === 'lobby') {
        return [
          { id: 'sit', caps: ['Space'], keys: [' ', 'Enter'], label: b.length ? `Sit down · ${b[buyIdx]?.dataset.buyin ?? ''}` : 'Sit down', on: b.length > 0 },
          { id: 'buyDown', caps: ['↓'], keys: ['ArrowDown', 'ArrowLeft'], label: 'Buy-in −', on: buyIdx > 0 },
          { id: 'buyUp', caps: ['↑'], keys: ['ArrowUp', 'ArrowRight'], label: 'Buy-in +', on: buyIdx < b.length - 1 },
        ];
      }
      if (ph === 'raise') {
        return [
          // one slider for the amount: drag along it (or ← → / ↓ ↑), Enter confirms
          { id: 'amount', label: text('[data-a="confirm"]') || 'Raise', on: true, slider: sliderState() },
          { id: 'confirm', caps: ['Enter'], keys: ['Enter', ' ', 'r'], label: 'Confirm', on: true, active: true },
          { id: 'cancel', caps: ['Bksp'], keys: ['Backspace', 'x'], label: 'Back', on: true },
          { id: 'less', keys: ['ArrowDown', 'ArrowLeft'], label: 'Less', on: true, hidden: true },
          { id: 'more', keys: ['ArrowUp', 'ArrowRight'], label: 'More', on: true, hidden: true },
        ];
      }
      const turn = ph === 'turn';
      const after = ph === 'after';
      return [
        { id: 'fold', caps: ['F'], keys: ['f'], label: 'Fold', on: turn && usable('fold'), hidden: after },
        { id: 'call', caps: ['C'], keys: ['c'], label: turn ? text('[data-a="call"]') : 'Check / Call', on: turn && usable('call'), hidden: after },
        { id: 'raise', caps: ['R'], keys: ['r'], label: turn ? text('[data-a="raise"]') : 'Raise', on: turn && usable('raise'), hidden: after },
        { id: 'next', caps: ['Space'], keys: [' ', 'Enter'], label: 'Next hand', on: after && usable('next'), hidden: !after },
        { id: 'cashout', caps: ['O'], keys: ['o'], label: 'Cash out', on: after && usable('cashout'), hidden: !after },
        ...common,
      ];
    },
    act(id, frac) {
      if (id === 'raise') pushed = 0;
      if (id === 'amount') { setSlider(frac); return sync(); }
      const b = buyins();
      switch (id) {
        case 'sit': if (b[buyIdx]) b[buyIdx].click(); break;
        case 'buyDown': buyIdx = Math.max(0, buyIdx - 1); sfx.click?.(); break;
        case 'buyUp': buyIdx = Math.min(b.length - 1, buyIdx + 1); sfx.click?.(); break;
        case 'less': slide(-1); break;
        case 'more': slide(1); break;
        default: press(id);
      }
      sync();
    },
    hoverInfo(ray) {
      const hit = ray.intersectObjects(seats.map((x) => x.person?.seat).filter(Boolean), true)[0];
      if (!hit) return null;
      const seat = seats.find((x) => { for (let o = hit.object; o; o = o.parent) if (o === x.person?.seat) return true; return false; });
      if (!seat || phase() === 'lobby') return seat ? `<b>${text(`.he-seat[data-seat="${seat.s}"] .he-id b`)}</b> · a regular` : null;
      const el = `.he-seat[data-seat="${seat.s}"]`;
      return `<b>${text(`${el} .he-id b`)}</b> · ${text(`${el} .he-st`)}<br>click to tease them`;
    },
    pick(ray) {
      // click a regular: they tell you how they feel about the hand (just for fun)
      const hit = ray.intersectObjects(seats.map((x) => x.person?.seat).filter(Boolean), true)[0];
      if (!hit) return false;
      const seat = seats.find((x) => { let o = hit.object; while (o) { if (o === x.person?.seat) return true; o = o.parent; } return false; });
      if (seat) { seat.person.who.react?.('glasses'); seat.bubble.userData.set(['Eyes on your own cards.', 'You looking at me?', 'Nice try.'][Math.floor(Math.random() * 3)], { color: '#111', bg: 'rgba(255,255,255,.95)' }); setTimeout(() => { dirty = true; }, 1800); }
      return true;
    },
    update() { if (dirty) sync(); },
    setDeck() {},
    destroy() {
      mo.disconnect();
      game.destroy(); // refunds or cashes out the stake, like leaving the 2D table
      host.remove();
      room.world.remove(sprites);
      sprites.traverse((o) => { o.material?.map?.dispose(); o.material?.dispose(); });
      bank.dispose();
    },
  };
  return api;
}
