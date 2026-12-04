// The casino shell: 3D room + HUD + game panel + history facts.
// Used by index.js (mountCasino). It never writes to gameStore: coins are read with
// getCoins() and every round is reported through report({ won, reward, bet }).
import './casino.css';
import { CasinoRoom } from './CasinoRoom.js';
import { createEconomy, CASINO_RULES } from './economy.js';
import { ERAS, ERA_IDS, getEra } from './eras.js';
import { randomFact } from './facts.js';
import { sfx } from './audio.js';
import { mountSlots } from './games/slots.js';
import { mountRoulette } from './games/roulette.js';
import { mountBlackjack } from './games/blackjack.js';
import { mountPoker } from './games/poker.js';
import { mountHoldem } from './games/holdem.js';
import { setCardDeck } from './games/cards.js';
import { createBlackjack3D } from './table3d/blackjack3d.js';
import { createRoulette3D } from './table3d/roulette3d.js';
import { createSlots3D } from './table3d/slots3d.js';
import { createPoker3D } from './table3d/poker3d.js';

// Playable 3D tables (used whenever WebGL works); the 2D panels stay as the fallback.
// Poker (Texas Hold'em vs the regulars): the engine is games/holdem.js, played at the 3D table through table3d/poker3d.js.
const GAMES3D = { slots: createSlots3D, roulette: createRoulette3D, blackjack: createBlackjack3D, poker: createPoker3D };
const FLOOR_KEYS = { 1: 'slots', 2: 'roulette', 3: 'blackjack', 4: 'poker' };

const deckUrl = (deck) => `${import.meta.env.BASE_URL}assets/casino/cards/${deck}.webp`;
const deckReady = {}; // deck -> true once the image loaded (falls back to CSS cards otherwise)
function preloadDeck(deck, done) {
  if (deckReady[deck] !== undefined) return done(deckReady[deck]);
  const img = new Image();
  img.onload = () => { deckReady[deck] = true; done(true); };
  img.onerror = () => { deckReady[deck] = false; done(false); };
  img.src = deckUrl(deck);
}

export const GAMES = {
  slots: { name: 'Slots', icon: '🎰', mount: mountSlots },
  roulette: { name: 'Roulette', icon: '🎡', mount: mountRoulette },
  blackjack: { name: 'Blackjack', icon: '🂡', mount: mountBlackjack },
  poker: { name: "Texas Hold'em", icon: '♠️', mount: mountHoldem },  // the poker table: you vs 3 regulars, Chrono deals
  videopoker: { name: 'Video Poker', icon: '🃏', mount: mountPoker, facts: 'poker' }, // the machine game (no seat)
};

const THEME_NAMES = { savanna: 'Savanna Fortune', pharaoh: 'Sands of the Pharaoh', howl: 'Moonlight Howl' };

/**
 * @param {object} o
 * @param {HTMLElement} o.container
 * @param {number} o.era              1..4 (museum era the player is in)
 * @param {() => number} o.getCoins
 * @param {(r:{won:boolean,reward:number,bet:number}) => void} o.report
 * @param {(x:{xp:number,game:string,net:number}) => void} [o.reportXP]  optional XP channel
 * @param {() => void} [o.onClose]
 * @param {(evt:{type:string,detail:object}) => void} [o.onEvent]
 * @param {number} [o.minBet]
 */
export function createCasino(o) {
  const container = o.container;
  let maxEra = o.era || 1; // skins up to the player's current era can be previewed
  let era = maxEra;
  let active = null;
  let roundCount = 0;
  let destroyed = false;

  const emit = (type, detail = {}) => {
    o.onEvent?.({ type, detail, era });
    handleInternal(type, detail);
  };
  const economy = createEconomy({
    getCoins: o.getCoins,
    report: o.report,
    reportXP: (x) => o.reportXP?.(x),
    emit,
    rules: { ...CASINO_RULES, minBet: o.minBet || CASINO_RULES.minBet },
  });

  const root = document.createElement('div');
  root.className = 'casino-root';
  root.innerHTML = `
    <div class="casino-3d"></div>
    <header class="hud">
      <div class="era-badge"><small></small><b></b></div>
      <div class="goal"><div class="goal-text"></div></div>
      <div class="wallet">
        <div class="coins" title="Virtual tokens"><span>🪙</span><b>0</b><small class="inplay hidden"></small></div>
        <div class="session" title="Tokens won or lost this visit"><span>SESSION</span><b>0</b></div>
        <div class="session xp hidden" title="Experience earned at the casino this visit"><span>XP</span><b>0</b></div>
        <button class="icon-btn practice-off hidden" data-act="practice-off" title="Leave the practice table">Practice ✕</button>
        <button class="icon-btn" data-act="mute" title="Sound on/off">🔊</button>
      </div>
    </header>
    <nav class="dock">
      <div class="floor-help"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk · <kbd>Shift</kbd> run</span><span>click: look with the mouse (<kbd>Esc</kbd> frees it)</span><span><kbd>E</kbd> sit</span><span><kbd>F</kbd> face the table</span><span><kbd>1</kbd>–<kbd>4</kbd> go to a table</span></div>
      <div class="games">${Object.entries(GAMES).map(([id, g]) => `<button class="game-btn" data-game="${id}"><span>${g.icon}</span>${g.name}</button>`).join('')}</div>
      <div class="era-switch">${ERA_IDS.map((id) => `<button data-era="${id}" title="${ERAS[id].name}">${ERAS[id].years}</button>`).join('')}</div>
    </nav>
    <div class="hover-hint hidden"></div>
    <div class="cz-prompt hidden"><kbd>E</kbd><span></span><i class="cz-face"><kbd>F</kbd> face the table</i></div>
    <div class="cz-cross"></div>
    <div class="cz-tip hidden"></div>
    <section class="panel hidden" role="dialog" aria-modal="true">
      <div class="panel-head">
        <h2></h2>
        <span class="era-tag"></span>
        <button class="icon-btn" data-act="close" title="Back to the casino floor (Esc)">✕ Floor</button>
      </div>
      <div class="panel-body">
        <div class="game-mount"></div>
        <aside class="fact-card">
          <div class="fact-kicker">Did you know?</div>
          <div class="fact-year"></div>
          <p class="fact-text"></p>
          <a class="fact-src" target="_blank" rel="noopener">Source: CasinoWow history</a>
          <button class="btn small" data-act="fact">Another fact</button>
          <div class="fact-note">Virtual museum tokens only. No real money, no purchases.</div>
          <div class="fact-note credits">3D cards: <a href="https://sketchfab.com/3d-models/game-ready-playing-card-asset-pack-892c388e0e3e494c959205ebb12e8d2d" target="_blank" rel="noopener">Oxygen3D</a> · Poker table: <a href="https://sketchfab.com/3d-models/poker-table-a48473a5ae7c437496a7aa388f8c458b" target="_blank" rel="noopener">Pieter Ferreira</a> (CC-BY 4.0)</div>
        </aside>
      </div>
    </section>
    <section class="playbar hidden" aria-live="polite">
      <div class="pb-head">
        <b class="pb-title"></b>
        <span class="pb-status"></span>
        <div class="pb-side">
          <button class="pb-key" data-act="recenter" title="Put the table back in the middle of the view (Q)"><span class="caps"><kbd>Q</kbd></span>Recenter</button>
          <button class="pb-key" data-act="facts" title="History facts (I)"><span class="caps"><kbd>I</kbd></span>Facts</button>
          <button class="pb-key" data-act="close" title="Stand up and go back to the casino floor"><span class="caps"><kbd>Esc</kbd></span>Stand up</button>
        </div>
      </div>
      <div class="pb-keys"></div>
    </section>
    <div class="fact-dock hidden"></div>
    <div class="cz-toasts"></div>
    <div class="bigwin hidden"><div class="bw-text"></div></div>
    <div class="modal hidden"></div>`;
  container.appendChild(root);
  const $ = (s) => root.querySelector(s);

  let room = null;
  try {
    room = new CasinoRoom($('.casino-3d'), {
      host: o.host || null, // museum wing mode (see index.js mountCasinoWing)
      onExit: () => { closeGame(); root.classList.add('wing-away'); o.onExit?.(); },
      onSelect: (station, opts) => open(station, opts),
      onHover: (station, theme) => {
        const hint = $('.hover-hint');
        if (!station) return hint.classList.add('hidden');
        hint.textContent = `Play ${theme ? THEME_NAMES[theme] : station === 'poker' ? 'Texas Hold\u2019em' : GAMES[station].name} · or press ${Object.keys(FLOOR_KEYS).find((k) => FLOOR_KEYS[k] === station)}`;
        hint.classList.remove('hidden');
      },
      // walking the floor: a "press E" prompt floats over the table you face or point at
      onPrompt: (p) => {
        const el = $('.cz-prompt');
        if (!p || active || !$('.modal').classList.contains('hidden')) { el.classList.add('hidden'); prompt = null; return; }
        prompt = p;
        const name = p.theme ? THEME_NAMES[p.theme] : p.station === 'poker' ? 'Texas Hold\u2019em' : GAMES[p.station].name;
        const key = Object.keys(FLOOR_KEYS).find((k) => FLOOR_KEYS[k] === p.station);
        el.querySelector('span').textContent = `Play ${name}`;
        el.querySelector('.cz-face').classList.toggle('hidden', !!p.aimed);
        el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
        el.classList.remove('hidden');
      },
      // at a table: what the thing under the cursor does, next to the cursor
      onBarAct: (id, frac) => { if (!active?.three) return; sfx.unlock(); if (frac == null) sfx.click?.(); active.api.act(id, frac); ui.refresh(); },
      onBankPick: () => { if (!active?.three) return; sfx.unlock(); sfx.chip?.(); ui.refresh(); },
      onTip: (text, at) => {
        const el = $('.cz-tip');
        if (!text || !at) return el.classList.add('hidden');
        el.innerHTML = text;
        el.style.transform = `translate(${Math.round(at.x + 16)}px, ${Math.round(at.y + 18)}px)`;
        el.classList.remove('hidden');
      },
    });
    if (import.meta.env?.DEV) window.casinoRoom = room; // debugging handle (dev only)
  } catch (err) {
    console.warn('[casino] WebGL unavailable, running 2D only', err);
    root.classList.add('no-webgl');
  }

  function applyEra() {
    const e = getEra(era);
    for (const [k, v] of Object.entries(e.ui)) root.style.setProperty(k, v);
    root.dataset.era = era;
    $('.era-badge small').textContent = e.years + (era !== maxEra ? ' · preview' : '');
    $('.era-badge b').textContent = e.name;
    $('.panel .era-tag').textContent = `${e.years} skin`;
    $('.goal-text').innerHTML = `<b>${e.name}</b> · ${e.tagline}`;
    room?.setEra(era, e.deck ? deckUrl(e.deck) : null);
    room?.tableBar.setEra({ accent: e.ui['--c-accent'] || '#ffd166' });
    setCardDeck(e.deck && deckReady[e.deck] ? deckUrl(e.deck) : null);
    if (e.deck && deckReady[e.deck] === undefined) {
      const forEra = era;
      preloadDeck(e.deck, (ok) => {
        if (!ok || destroyed || era !== forEra) return;
        setCardDeck(deckUrl(e.deck)); // cards dealt from now on use the image deck
      });
    }
    sfx.setEra(era);
    economy.setEra(era);
    syncHud();
  }

  function syncHud() {
    if (destroyed) return;
    $('.coins b').textContent = economy.coins().toLocaleString();
    // a running round holds its stake: say so, so the balance never seems to vanish
    const held = economy.pending();
    $('.coins .inplay').textContent = held ? `+${held.toLocaleString()} on the table` : '';
    $('.coins .inplay').classList.toggle('hidden', !held);
    $('.coins').classList.toggle('practice', economy.practice);
    $('.coins').title = economy.practice ? 'Practice chips: not real tokens, no rewards' : 'Virtual tokens';
    $('.practice-off').classList.toggle('hidden', !economy.practice);
    $('.session.xp').classList.toggle('hidden', !o.reportXP);
    $('.session.xp b').textContent = '+' + economy.session().xp;
    const net = economy.session().net;
    const s = $('.session b');
    s.textContent = (net > 0 ? '+' : '') + net;
    s.className = net > 0 ? 'up' : net < 0 ? 'down' : '';
    root.querySelectorAll('[data-era]').forEach((b) => {
      const id = +b.dataset.era;
      b.classList.toggle('active', id === era);
      b.disabled = id > maxEra;
      b.textContent = (id > maxEra ? '🔒 ' : '') + ERAS[id].years;
      b.title = id > maxEra ? 'Unlock this era in the museum first' : `${ERAS[id].name} skin`;
    });
  }

  function toast(msg, kind = '') {
    const t = document.createElement('div');
    t.className = `cz-toast ${kind}`;
    t.textContent = msg;
    $('.cz-toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3100);
  }

  function celebrate(amount) {
    room?.celebrate(amount);
    const bw = $('.bigwin');
    bw.querySelector('.bw-text').innerHTML = `BIG WIN<br><b>+${Math.round(amount).toLocaleString()}</b>`;
    bw.classList.remove('hidden', 'show'); void bw.offsetWidth; bw.classList.add('show');
    clearTimeout(celebrate._t);
    celebrate._t = setTimeout(() => bw.classList.add('hidden'), 2400);
  }

  function showFact(game) {
    const f = randomFact(game, era);
    $('.fact-year').innerHTML = `${f.year}${f.speculative ? ' <span class="spec">Scenario</span>' : ''}`;
    $('.fact-text').textContent = f.text;
    const src = $('.fact-src');
    src.style.display = f.source ? '' : 'none';
    if (f.source) src.href = f.source;
    const card = $('.fact-card');
    card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
  }

  function modal(html, buttons) {
    const m = $('.modal');
    m.innerHTML = `<div class="modal-card">${html}<div class="modal-btns">${buttons.map((b, i) => `<button class="btn ${i === 0 ? 'spin' : ''}" data-i="${i}">${b.label}</button>`).join('')}</div></div>`;
    m.classList.remove('hidden');
    m.onclick = (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      m.classList.add('hidden');
      buttons[+b.dataset.i].onClick?.();
    };
  }

  function handleInternal(type, detail) {
    if (destroyed) return;
    if (type === 'coins' || type === 'practice') syncHud();
    if ((type === 'coins' || type === 'outcome' || type === 'practice') && active?.three) ui.refresh();
    if (type === 'practice') toast(detail.on ? `Practice table: ${detail.chips} play chips, nothing is won or lost for real` : 'Back to real tokens', 'good');
    if (type === 'outcome') {
      syncHud();
      roundCount++;
      if (roundCount % 3 === 0 && active) showFact(GAMES[active.id].facts || active.id);
    }
    if (type === 'bankrupt') {
      setTimeout(() => {
        if (destroyed) return;
        if (detail.practice) {
          modal('<h3>Practice chips gone</h3><p>Practice is over. Your real tokens are untouched.</p>',
            [{ label: 'Back to the museum', onClick: () => leave() }, { label: 'Stay and watch', onClick: () => { economy.stopPractice(); syncHud(); } }]);
          return;
        }
        modal(
          `<h3>Out of tokens</h3><p>Exhibits, quizzes and hidden anomalies in the museum help you move on.</p>
           <p class="muted">Or keep learning the games at the practice table: ${economy.rules.practiceChips} play chips, no rewards, nothing reported.</p>`,
          [{ label: 'Back to the museum', onClick: () => leave() },
            { label: 'Practice table', onClick: () => { economy.startPractice(); syncHud(); } },
            { label: 'Stay and watch' }],
        );
      }, 1200);
    }
  }

  const ui = {
    status(text, kind = '') { const el = $('.pb-status'); el.textContent = text; el.className = `pb-status ${kind}`; },
    refresh() {
      if (!active?.three || !active.api) return;
      room?.tableBar.set(active.api.controls()); // the same options as buttons on the table itself
      $('.pb-keys').innerHTML = active.api.controls().filter((c) => !c.hidden).map((c) =>
        `<button class="pb-key ${c.on ? '' : 'off'} ${c.active ? 'active' : ''}" data-ctl="${c.id}" ${c.on ? '' : 'disabled'}><span class="caps">${(c.caps || []).map((k) => `<kbd>${k}</kbd>`).join('')}</span>${c.label}</button>`).join('');
      syncHud();
    },
  };
  const currentDeck = () => { const e = getEra(era); return e.deck ? deckUrl(e.deck) : null; };

  function open3D(id, opts) {
    const create = GAMES3D[id];
    if (!room || !create || root.classList.contains('no-webgl')) return false;
    let api;
    active = { id, three: true, api: null };
    try {
      api = create({ room, economy, sfx, ui, toast, celebrate, mount: root, deckUrl: currentDeck(), get era() { return getEra(era); } }, opts);
    } catch (err) {
      console.warn('[casino] 3D table failed, using the 2D panel', err);
      active = null;
      return false;
    }
    active.api = api;
    room.setPlaying(id, api);
    root.classList.add('playing');
    $('.pb-title').textContent = `${GAMES[id].icon} ${api.title || GAMES[id].name}`;
    $('.playbar').classList.remove('hidden');
    $('.fact-dock').appendChild($('.fact-card'));
    // the fact card shows for a few seconds when you sit down, then I brings it back
    factsHidden = false;
    $('.fact-dock').classList.remove('hidden');
    clearTimeout(open3D._t);
    open3D._t = setTimeout(() => { if (active?.three && !destroyed) { factsHidden = true; $('.fact-dock').classList.add('hidden'); } }, 9000);
    showFact(id);
    ui.refresh();
    root.querySelectorAll('.game-btn').forEach((b) => b.classList.toggle('active', b.dataset.game === id));
    emit('open', { game: id, mode: '3d' });
    return true;
  }
  let factsHidden = false;
  let prompt = null;

  function open(id, opts = {}) {
    const g = GAMES[id];
    if (!g || destroyed) return;
    sfx.unlock();
    if (active?.id === id && !opts.theme) return;
    closeGame();
    if (open3D(id, opts)) return;
    $('.panel h2').innerHTML = `<span>${g.icon}</span> ${g.name}`;
    $('.panel').classList.remove('hidden');
    $('.panel').dataset.game = id;
    root.classList.add('panel-open');
    // Card tables: you sit down facing Chrono, the hologram dealer, who deals each card (tableCrew.js).
    const seated = (id === 'blackjack' || id === 'poker') && !!room?.crews;
    root.classList.toggle('seated', seated);
    const tableSfx = seated ? { ...sfx, card: () => { sfx.card(); room.dealerDeal(); } } : sfx;
    const table = seated ? room.crews[id].table || null : null; // 3D props + NPC reactions (optional)
    const ctx = { economy, sfx: tableSfx, toast, celebrate, showFact, table, get era() { return era; } };
    active = { id, api: g.mount($('.game-mount'), ctx, opts) };
    if (seated) room.seat(id); else room?.focus(id);
    showFact(g.facts || id);
    root.querySelectorAll('.game-btn').forEach((b) => b.classList.toggle('active', b.dataset.game === id));
    emit('open', { game: id });
  }

  function closeGame() {
    if (!active) return;
    if (active.three) {
      const id = active.id;
      active.api?.destroy();
      active = null;
      room.setPlaying(null, null);
      room.stand(id);
      root.classList.remove('playing');
      $('.playbar').classList.add('hidden');
      $('.fact-dock').classList.add('hidden');
      $('.panel-body').appendChild($('.fact-card'));
      root.querySelectorAll('.game-btn').forEach((b) => b.classList.remove('active'));
      syncHud();
      return;
    }
    active.api?.destroy();
    active = null;
    $('.panel').classList.add('hidden');
    root.classList.remove('panel-open', 'seated');
    room?.stand();
    root.querySelectorAll('.game-btn').forEach((b) => b.classList.remove('active'));
    syncHud();
  }

  function setEra(id) {
    if (!ERAS[id] || id > maxEra) return;
    const wasOpen = active?.id;
    era = id;
    applyEra();
    if (wasOpen) { active.api?.destroy(); active = null; open(wasOpen); }
  }

  function leave() {
    if (o.host) return room?.exit(); // walk out to the museum
    if (o.onClose) o.onClose();
    else root.closest('.overlay')?.querySelector('.overlay-close')?.click();
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.ctl && active?.three) { sfx.unlock(); active.api.act(b.dataset.ctl); return ui.refresh(); }
    if (b.dataset.game) return open(b.dataset.game);
    if (b.dataset.era) { sfx.click(); return setEra(+b.dataset.era); }
    switch (b.dataset.act) {
      case 'close': closeGame(); break;
      case 'fact': showFact(active?.id || 'casino'); break;
      case 'recenter': room?.recenter(); break;
      case 'facts': factsHidden = !factsHidden; $('.fact-dock').classList.toggle('hidden', factsHidden); break;
      case 'practice-off': if (!economy.stopPractice()) toast('Finish the current round first', 'bad'); syncHud(); break;
      case 'mute': sfx.setMuted(!sfx.muted); b.textContent = sfx.muted ? '🔇' : '🔊'; break;
    }
  });
  // Esc inside a game goes back to the casino floor instead of closing the whole casino.
  // At a 3D table every action has a key (shown in the key bar); on the floor 1-4 go to a table.
  const onKey = (e) => {
    if (destroyed || e.ctrlKey || e.metaKey || e.altKey) return;
    if (o.host && !room?.inside) return; // wing mode: only while you are in the casino
    if (e.target?.closest?.('input, textarea, select')) return;
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.key === 'Escape') {
      if (!$('.modal').classList.contains('hidden')) { $('.modal').classList.add('hidden'); stop(); return; }
      if (active) { closeGame(); stop(); }
      return;
    }
    if (!$('.modal').classList.contains('hidden')) return;
    // digits by physical key, so they work on AZERTY keyboards too (no Shift needed)
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(e.code || '')?.[1];
    const key = digit ?? (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    if (!active) {
      if (FLOOR_KEYS[key]) { stop(); open(FLOOR_KEYS[key]); return; }
      // walking, exactly like the museum rooms (physical keys: WASD on QWERTY = ZQSD on AZERTY)
      if (WALK_CODES.has(e.code)) { if (o.host) return; stop(); room?.walkKey(e.code, true); return; } // wing: the museum walks
      if (e.code === 'KeyE' && prompt) { stop(); open(prompt.station, prompt.theme ? { theme: prompt.theme } : {}); return; }
      if (e.code === 'KeyF') { stop(); room?.recenter(); }
      return;
    }
    if (key === 'q') { stop(); room?.recenter(); return; }
    if (!active.three) return;
    if (key === 'i') { stop(); factsHidden = !factsHidden; $('.fact-dock').classList.toggle('hidden', factsHidden); return; }
    if (key === 'm') { stop(); $('[data-act="mute"]').click(); return; }
    if (/^[0-9]$/.test(key) && active.api.onDigit) { stop(); active.api.onDigit(key); return; }
    const ctl = active.api.controls().find((c) => c.keys?.includes(key));
    if (!ctl) return;
    stop();
    if (e.repeat && !key.startsWith('Arrow')) return;
    sfx.unlock();
    if (ctl.on) active.api.act(ctl.id);
    ui.refresh();
  };
  window.addEventListener('keydown', onKey, true);
  const WALK_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
  const onKeyUp = (e) => { if (!o.host && WALK_CODES.has(e.code)) room?.walkKey(e.code, false); };
  const onBlur = () => room?.walker?.clearKeys();
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('blur', onBlur);
  // the crosshair shows while the mouse is locked (click the room to lock it, Esc frees the cursor)
  const onLock = () => root.classList.toggle('fp-locked', !!room?.walker?.locked);
  document.addEventListener('pointerlockchange', onLock);

  applyEra();
  sfx.unlock();
  Object.values(ERAS).forEach((x) => x.id <= maxEra && x.deck && preloadDeck(x.deck, () => {}));

  if (o.host) root.classList.add('wing', 'wing-away');
  return {
    open,
    close: closeGame,
    setEra,
    refresh: syncHud,
    room,
    /** Wing mode: walk in (the casino door in the rotunda). */
    enter(eraIdx) {
      if (!room || destroyed) return;
      if (eraIdx) { maxEra = Math.max(maxEra, eraIdx); if (eraIdx !== era) { era = eraIdx; applyEra(); } }
      root.classList.remove('wing-away');
      syncHud();
      room.enter();
    },
    update() { room?.update(); },
    get inside() { return !!room?.inside; },
    destroy() {
      if (destroyed) return;
      closeGame(); // games refund any open stake through report()
      destroyed = true;
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('pointerlockchange', onLock);
      room?.dispose();
      root.remove();
    },
  };
}
