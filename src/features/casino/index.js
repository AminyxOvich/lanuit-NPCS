// OWNER: Person 1 (feat/casino). "Casino du temps", CGI challenge "All in sur l'expérience utilisateur".
//
// CONTRACT (do not change without telling Person 5):
//   mountCasino({ root, getCoins, eraId, onCasinoResult, onClose }) -> { destroy() }
//   onCasinoResult({ won, reward, bet })   // reward = tokens won (added), bet = tokens lost if !won
// The casino NEVER edits gameStore and NEVER unlocks eras itself — progression.js does.
// Virtual tokens only. No real money, no purchases.
//
// Current state: placeholder 3-reel slot so the flow works end to end.
// TODO(Person 1): replace the inside with the MIT HTML5 Slot Machine (keep its LICENSE notice,
// add it to docs/ASSET_CREDITS.md), era-themed symbols, odds shown to the player, casino room.
import { RULES } from '../../core/config.js';

const SYMBOLS = ['📱', '🛰️', '🧬', '🔭', '🤖', '🌍'];
const PAYOUT = { three: 5, two: 2 }; // multiplier of the bet

export function mountCasino({ root, getCoins, onCasinoResult }) {
  let bet = RULES.MIN_BET, spinning = false, timer = 0;
  root.innerHTML = `
    <p class="muted">Virtual tokens only. Three of a kind pays ×${PAYOUT.three}, two of a kind ×${PAYOUT.two}.
       Odds: three ≈ ${(100 / 36).toFixed(1)}%, two ≈ ${(100 * 15 / 36).toFixed(0)}%.</p>
    <div class="reels" aria-live="polite"><span>❔</span><span>❔</span><span>❔</span></div>
    <div class="row">
      <label>Bet <input type="number" min="${RULES.MIN_BET}" step="10" value="${bet}" class="bet"></label>
      <button class="btn primary spin">Spin</button>
      <span class="muted">You have <b class="coins"></b> tokens</span>
    </div>
    <p class="result" aria-live="polite"></p>`;
  const $ = (s) => root.querySelector(s);
  const showCoins = () => { $('.coins').textContent = getCoins(); };
  showCoins();

  $('.spin').addEventListener('click', () => {
    if (spinning) return;
    bet = Math.max(RULES.MIN_BET, Math.floor(+$('.bet').value || 0));
    if (bet > getCoins()) { $('.result').textContent = 'Not enough tokens for that bet.'; return; }
    spinning = true;
    const reels = [...root.querySelectorAll('.reels span')];
    const final = reels.map(() => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]);
    let ticks = 0;
    timer = setInterval(() => {
      ticks++;
      reels.forEach((r, n) => { r.textContent = ticks > 8 + n * 4 ? final[n] : SYMBOLS[(ticks + n) % SYMBOLS.length]; });
      if (ticks > 16) {
        clearInterval(timer); spinning = false;
        const same = Math.max(...final.map((s) => final.filter((x) => x === s).length));
        const won = same >= 2, reward = won ? bet * (same === 3 ? PAYOUT.three : PAYOUT.two) - bet : 0;
        $('.result').textContent = won ? `You win ${reward} tokens!` : `You lose ${bet} tokens.`;
        onCasinoResult({ won, reward, bet });
        setTimeout(showCoins, 0);
      }
    }, 70);
  });
  return { destroy() { clearInterval(timer); } };
}
