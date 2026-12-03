// OWNER: Person 4 (feat/ai-mcp-matrix). Challenge "Bug dans la matrice".
//
// CONTRACT:
//   getActiveAnomaly(eraId, snapshot) -> anomaly | null   // which exhibit to swap when the gallery is (re)built
//   checkAnomaly(eraId, anomalyId)    -> anomaly | null   // called when the player inspects a suspicious object
// Discovery is reported by main.js through bus EVENTS.ANOMALY_FOUND; progression.js unlocks the next era.
//
// Rule used now: after a FAILED quiz, coming back to the era swaps one exhibit for its anomaly.
// TODO(Person 4): more anomalies per era, subtler visual changes (textures, wrong dates on plaques), mascot hints.
import { CONTENT } from '../../core/config.js';

export function getActiveAnomaly(eraId, snapshot) {
  if (!snapshot.failedQuiz?.[eraId] || snapshot.quizPassed?.[eraId]) return null;
  return CONTENT.anomalies.find((a) => a.eraId === eraId && !snapshot.discoveredAnomalies.includes(a.id)) || null;
}

export function checkAnomaly(eraId, anomalyId) {
  return CONTENT.anomalies.find((a) => a.eraId === eraId && a.id === anomalyId) || null;
}
