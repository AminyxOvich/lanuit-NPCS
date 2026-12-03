// OWNER: Person 5 (core / integration). NOBODY ELSE EDITS THIS FILE.
// Everyone else calls the methods below. Need a new field or method? Ask Person 5.
//
// The one source of truth for player progress. Persists to localStorage and
// mirrors itself to the state bridge (/api/state) so the MCP server can see it.

import { ERA_IDS } from './config.js';

const STORAGE_KEY = 'museum2046:state:v1';

function newSessionId() {
  return (crypto.randomUUID?.() || String(Math.random()).slice(2)).slice(0, 12);
}

/** @returns {GameState} */
function initialState() {
  return {
    sessionId: newSessionId(),
    currentEra: ERA_IDS[0],          // '2006-2015' | '2016-2025' | '2026-2035' | '2036-2046'
    currentRoom: 'hub',              // 'hub' | 'gallery' | 'casino'
    coins: 100,                      // virtual tokens only — no real money, ever
    xp: 0,
    unlockedEras: [ERA_IDS[0]],
    discoveredExhibits: [],          // exhibit ids
    discoveredAnomalies: [],         // anomaly ids
    quizPassed: {},                  // { [eraId]: true }
    failedQuiz: {},                  // { [eraId]: true } -> triggers "Bug dans la matrice" changes
    visits: {},                      // { [eraId]: number }
    nearbyExhibits: [],              // ids near the player (for the MCP bridge)
    settings: { mascotMuted: false, mascotMinimized: false, sound: true },
  };
}

/**
 * @typedef {ReturnType<typeof initialState>} GameState
 */

let state = load();
const subscribers = new Set();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved === 'object') return { ...initialState(), ...saved };
  } catch { /* corrupted save -> start fresh */ }
  return initialState();
}

let syncTimer = 0;
function commit(patch, reason) {
  state = { ...state, ...patch };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  const snap = gameStore.getSnapshot();
  for (const fn of [...subscribers]) {
    try { fn(snap, reason); } catch (err) { console.error('[gameStore] subscriber failed', err); }
  }
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncToBridge, 250);
}

async function syncToBridge() {
  try {
    await fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(gameStore.getSnapshot()),
    });
  } catch { /* bridge is optional (e.g. static hosting) */ }
}

const uniq = (arr, v) => (arr.includes(v) ? arr : [...arr, v]);

export const gameStore = {
  /** Immutable copy of the current state. */
  getSnapshot() { return structuredClone(state); },

  /** @param {(snap: GameState, reason: string) => void} fn  @returns {() => void} unsubscribe */
  subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn); },

  setLocation(era, room) {
    const visits = { ...state.visits };
    if (room === 'gallery' && (state.currentEra !== era || state.currentRoom !== 'gallery')) {
      visits[era] = (visits[era] || 0) + 1;
    }
    commit({ currentEra: era, currentRoom: room, visits }, 'location');
  },
  setNearby(ids) {
    if (ids.join() === state.nearbyExhibits.join()) return;
    commit({ nearbyExhibits: ids }, 'nearby');
  },
  addXP(amount) { commit({ xp: Math.max(0, state.xp + amount) }, 'xp'); },
  addCoins(amount) { commit({ coins: Math.max(0, state.coins + amount) }, 'coins'); },
  unlockEra(era) {
    if (!ERA_IDS.includes(era)) throw new Error(`Unknown era ${era}`);
    commit({ unlockedEras: uniq(state.unlockedEras, era) }, 'unlock');
  },
  discoverExhibit(id) {
    if (state.discoveredExhibits.includes(id)) return false;
    commit({ discoveredExhibits: [...state.discoveredExhibits, id] }, 'exhibit');
    return true;
  },
  discoverAnomaly(id) {
    if (state.discoveredAnomalies.includes(id)) return false;
    commit({ discoveredAnomalies: [...state.discoveredAnomalies, id] }, 'anomaly');
    return true;
  },
  setQuizResult(era, passed) {
    commit({
      quizPassed: passed ? { ...state.quizPassed, [era]: true } : state.quizPassed,
      failedQuiz: passed ? state.failedQuiz : { ...state.failedQuiz, [era]: true },
    }, 'quiz');
  },
  setSetting(key, value) { commit({ settings: { ...state.settings, [key]: value } }, 'settings'); },

  /** Wipe progress (used by the "Start over" button and the demo reset). */
  reset() { commit(initialState(), 'reset'); },
};
