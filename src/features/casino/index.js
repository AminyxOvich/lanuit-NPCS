// OWNER: Person 1 (feat/casino). "Casino du temps", CGI challenge "All in sur l'expérience utilisateur".
//
// CONTRACT (do not change without telling Person 5):
//   mountCasino({ root, getCoins, eraId, onCasinoResult, onClose }) -> { destroy() }
//   onCasinoResult({ won, reward, bet })   // reward = tokens won (added), bet = tokens lost if !won
// The casino NEVER edits gameStore and NEVER unlocks eras itself — progression.js does.
// Virtual tokens only. No real money, no purchases.
//
// What's inside (all in this folder):
//   casino.js        3D casino floor + HUD + game panel + history facts
//   CasinoRoom.js    Three.js room: slot cabinets, roulette, blackjack and poker tables, era props
//   games/           slots (3 original themes), European roulette, blackjack, video poker
//   eras.js          4 era skins: 2006-2015, 2016-2025, 2026-2035, 2036-2046
//   facts.js         history facts per game/era (source: CasinoWow), future eras marked as scenario
//   economy.js       stake handling + the onCasinoResult mapping
// Every round reports exactly one onCasinoResult (a blackjack split reports one per hand).
// A push (stake returned) reports { won: false, reward: 0, bet: 0 }. Leaving mid-hand
// returns the stake (also bet: 0).
//
// OPTIONAL, backwards compatible: onCasinoXP({ xp, game, net }) after every real round
// (1 XP per 10 tokens bet + 1 per 10 tokens won). To use it, Person 5 adds one line in
// main.js openCasino():   onCasinoXP: ({ xp }) => gameStore.addXP(xp),
//
// Out of tokens: the casino offers a practice table with play chips. Practice rounds
// never call onCasinoResult or onCasinoXP, so the real game state is never touched.
import { RULES, ERA_IDS } from '../../core/config.js';
import { createCasino } from './casino.js';

export function mountCasino({ root, getCoins, eraId, onCasinoResult, onClose, onCasinoXP }) {
  const idx = ERA_IDS.indexOf(eraId);
  const era = idx >= 0 ? Math.min(4, idx + 1) : 1;
  root.closest('.overlay-card')?.classList.add('casino-fullscreen');
  root.classList.add('casino-host');
  const casino = createCasino({
    container: root,
    era,
    getCoins,
    report: (r) => onCasinoResult?.(r),
    reportXP: onCasinoXP ? (x) => onCasinoXP(x) : undefined,
    onClose,
    minBet: RULES.MIN_BET,
  });
  return { destroy: () => casino.destroy() };
}
