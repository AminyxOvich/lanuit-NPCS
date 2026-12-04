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
  const maxEra = o.era || 1; // skins up to the player's current era can be previewed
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
        <div class="coins" title="Virtual tokens"><span>🪙</span><b>0</b></div>
        <div class="session" title="Tokens won or lost this visit"><span>SESSION</span><b>0</b></div>
        <div class="session xp hidden" title="Experience earned at the casino this visit"><span>XP</span><b>0</b></div>
        <button class="icon-btn practice-off hidden" data-act="practice-off" title="Leave the practice table">Practice ✕</button>
        <button class="icon-btn" data-act="mute" title="Sound on/off">🔊</button>
      </div>
    </header>
    <nav class="dock">
      <div class="games">${Object.entries(GAMES).map(([id, g]) => `<button class="game-btn" data-game="${id}"><span>${g.icon}</span>${g.name}</button>`).join('')}</div>
      <div class="era-switch">${ERA_IDS.map((id) => `<button data-era="${id}" title="${ERAS[id].name}">${ERAS[id].years}</button>`).join('')}</div>
    </nav>
    <div class="hover-hint hidden"></div>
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
    <div class="cz-toasts"></div>
    <div class="bigwin hidden"><div class="bw-text"></div></div>
    <div class="modal hidden"></div>`;
  container.appendChild(root);
  const $ = (s) => root.querySelector(s);

  let room = null;
  try {
    room = new CasinoRoom($('.casino-3d'), {
      onSelect: (station, opts) => open(station, opts),
      onHover: (station, theme) => {
        const hint = $('.hover-hint');
        if (!station) return hint.classList.add('hidden');
        hint.textContent = `Play ${theme ? THEME_NAMES[theme] : GAMES[station].name}`;
        hint.classList.remove('hidden');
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

  function open(id, opts = {}) {
    const g = GAMES[id];
    if (!g || destroyed) return;
    sfx.unlock();
    if (active?.id === id && !opts.theme) return;
    closeGame();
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
    if (o.onClose) o.onClose();
    else root.closest('.overlay')?.querySelector('.overlay-close')?.click();
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.game) return open(b.dataset.game);
    if (b.dataset.era) { sfx.click(); return setEra(+b.dataset.era); }
    switch (b.dataset.act) {
      case 'close': closeGame(); break;
      case 'fact': showFact(active?.id || 'casino'); break;
      case 'practice-off': if (!economy.stopPractice()) toast('Finish the current round first', 'bad'); syncHud(); break;
      case 'mute': sfx.setMuted(!sfx.muted); b.textContent = sfx.muted ? '🔇' : '🔊'; break;
    }
  });
  // Esc inside a game goes back to the casino floor instead of closing the whole casino.
  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    if (!$('.modal').classList.contains('hidden')) { $('.modal').classList.add('hidden'); e.stopImmediatePropagation(); return; }
    if (active) { closeGame(); e.stopImmediatePropagation(); }
  };
  window.addEventListener('keydown', onKey, true);

  applyEra();
  sfx.unlock();
  Object.values(ERAS).forEach((x) => x.id <= maxEra && x.deck && preloadDeck(x.deck, () => {}));

  return {
    open,
    close: closeGame,
    setEra,
    refresh: syncHud,
    destroy() {
      if (destroyed) return;
      closeGame(); // games refund any open stake through report()
      destroyed = true;
      window.removeEventListener('keydown', onKey, true);
      room?.dispose();
      root.remove();
    },
  };
}
