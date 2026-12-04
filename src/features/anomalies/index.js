// OWNER: Person 4 (feat/ai-mcp-matrix). Challenge "Bug dans la matrice".
//
// CONTRACT:
//   getActiveAnomaly(eraId, snapshot) -> anomaly | null   // which exhibit to swap when the gallery is (re)built
//   checkAnomaly(eraId, anomalyId)    -> anomaly | null   // called when the player inspects a suspicious object
// Discovery is reported by main.js through bus EVENTS.ANOMALY_FOUND; progression.js unlocks the next era.
import { CONTENT } from '../../core/config.js';

/**
 * Return the active anomaly to inject into `eraId` when the visitor failed the quiz
 * and has not yet passed it. Picks the first undiscovered anomaly for that era so
 * repeated visits or replays surface fresh glitches.
 */
export function getActiveAnomaly(eraId, snapshot) {
  if (!snapshot?.failedQuiz?.[eraId] || snapshot?.quizPassed?.[eraId]) return null;
  const discovered = snapshot.discoveredAnomalies || [];
  const candidates = CONTENT.anomalies.filter((a) => a.eraId === eraId && !discovered.includes(a.id));
  if (!candidates.length) return null;
  return candidates[0];
}

/** Validate an inspected anomaly against the museum anomaly catalog. */
export function checkAnomaly(eraId, anomalyId) {
  return CONTENT.anomalies.find((a) => a.eraId === eraId && a.id === anomalyId) || null;
}

/** Helper for Chrono & MCP: returns a hint for any currently active anomaly in `eraId`. */
export function getAnomalyHint(eraId, snapshot) {
  const active = getActiveAnomaly(eraId, snapshot);
  return active ? active.hint : null;
}

/** List all anomalies configured for an era. */
export function getEraAnomalies(eraId) {
  return CONTENT.anomalies.filter((a) => a.eraId === eraId);
}
