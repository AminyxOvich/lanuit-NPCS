// OWNER: Person 5. Shared constants + content loading.
import eras from '../data/eras.json';
import quizzes from '../data/quizzes.json';
import factchecks from '../data/factchecks.json';
import anomalies from '../data/anomalies.json';

export const ERA_IDS = eras.map((e) => e.id);
export const CONTENT = { eras, quizzes, factchecks, anomalies };

export const getEra = (id) => eras.find((e) => e.id === id);
export const nextEraId = (id) => ERA_IDS[ERA_IDS.indexOf(id) + 1] || null;

export const RULES = Object.freeze({
  QUIZ_PASS_RATIO: 2 / 3,   // 2 of 3 correct
  XP_PER_EXHIBIT: 10,
  XP_PER_CORRECT_ANSWER: 15,
  XP_PER_ANOMALY: 40,
  MIN_BET: 10,
});
