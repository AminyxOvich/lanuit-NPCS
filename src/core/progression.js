// OWNER: Person 5. The ONLY place that decides "what happens next".
// Feature modules report results (quiz, casino, anomaly); this file turns them
// into store changes. Rule: the player always has a way forward.
//
//   Era exit -> quiz -> pass  -> unlock next era
//                    -> fail  -> choices: retry quiz | explore (find the anomaly) | casino
//   casino win  -> unlock next era
//   anomaly hit -> unlock next era
//   casino loss -> back to choices (no permanent lock)

import { bus, EVENTS } from './events.js';
import { gameStore } from './gameStore.js';
import { RULES, nextEraId, getEra } from './config.js';

function unlockNext(eraId, reason) {
  const next = nextEraId(eraId);
  if (!next) {
    bus.emit(EVENTS.MASCOT_SAY, { text: 'You reached 2046. The archive is complete — thank you for visiting!', mood: 'happy' });
    return;
  }
  if (gameStore.getSnapshot().unlockedEras.includes(next)) return;
  gameStore.unlockEra(next);
  bus.emit(EVENTS.ERA_UNLOCKED, { eraId: next, reason });
  bus.emit(EVENTS.TOAST, { text: `Era ${getEra(next).label} unlocked — find its portal in the hub.` });
}

export function initProgression() {
  bus.on(EVENTS.EXHIBIT_OPENED, ({ exhibit }) => {
    if (gameStore.discoverExhibit(exhibit.id)) gameStore.addXP(RULES.XP_PER_EXHIBIT);
  });

  bus.on(EVENTS.QUIZ_RESULT, ({ passed, score, eraId }) => {
    gameStore.addXP(score * RULES.XP_PER_CORRECT_ANSWER);
    gameStore.setQuizResult(eraId, passed);
    if (passed) unlockNext(eraId, 'quiz');
    else bus.emit(EVENTS.FAILURE_CHOICES, { eraId });
  });

  bus.on(EVENTS.CASINO_RESULT, ({ won, reward = 0, bet = 0 }) => {
    gameStore.addCoins(won ? reward : -bet);
    const { currentEra, failedQuiz, quizPassed } = gameStore.getSnapshot();
    // A casino win only unlocks when the player is stuck on a failed quiz.
    // (A loss changes nothing else: main.js shows the failure choices again when the casino closes.)
    if (won && failedQuiz[currentEra] && !quizPassed[currentEra]) unlockNext(currentEra, 'casino');
  });

  bus.on(EVENTS.ANOMALY_FOUND, ({ anomaly, eraId }) => {
    if (!gameStore.discoverAnomaly(anomaly.id)) return;
    gameStore.addXP(RULES.XP_PER_ANOMALY);
    unlockNext(eraId, 'anomaly');
  });
}
