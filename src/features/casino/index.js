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
import * as THREE from 'three';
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

/**
 * The casino as a ROOM of the museum (not an overlay): built far east in the museum's own scene,
 * drawn by the museum renderer, walked with the museum's player controller.
 *   const wing = mountCasinoWing({ scene, camera, renderer, player, uiRoot, getCoins, onCasinoResult, onExit })
 *   wing.enter(eraId)   // when the player walks through the casino doors in the rotunda
 *   wing.update()       // every frame (cheap while you are elsewhere)
 *   onExit()            // you walked back out through the casino doors: put the player in the rotunda
 * player = { setEnabled(on), lock(), setColliders(list) }: setEnabled(false) while seated at a table
 * (mouse free for the table); the host should not show its pause screen for that unlock.
 */
export function mountCasinoWing({ scene, camera, renderer, player, uiRoot, eraId, getCoins, onCasinoResult, onCasinoXP, onExit, origin }) {
  const eraIdx = (id) => { const i = ERA_IDS.indexOf(id); return i >= 0 ? Math.min(4, i + 1) : 1; };
  const host = { scene, camera, renderer, player, origin: origin || new THREE.Vector3(80, 0, 0) };
  const box = document.createElement('div');
  box.className = 'casino-wing-host';
  (uiRoot || document.body).appendChild(box);
  const casino = createCasino({
    container: box,
    era: eraIdx(eraId),
    getCoins,
    report: (r) => onCasinoResult?.(r),
    reportXP: onCasinoXP ? (x) => onCasinoXP(x) : undefined,
    minBet: RULES.MIN_BET,
    host,
    // while you are inside, the museum's own top bar and crosshair step aside for the casino's
    onExit: () => { document.body.classList.remove('in-casino'); onExit?.(); },
  });
  return {
    enter: (id) => { document.body.classList.add('in-casino'); casino.enter(id ? eraIdx(id) : undefined); },
    update: () => casino.update(),
    get inside() { return casino.inside; },
    destroy: () => { document.body.classList.remove('in-casino'); casino.destroy(); box.remove(); },
  };
}
