// OWNER: Person 5 (core / integration). Others: import and use, don't edit.
//
// A tiny event bus so modules talk without importing each other.
//   import { bus, EVENTS } from '../core/events.js';
//   const off = bus.on(EVENTS.EXHIBIT_OPENED, ({ exhibit }) => { ... });
//   bus.emit(EVENTS.EXHIBIT_OPENED, { exhibit });
//   off(); // unsubscribe

/** Every event name in the game. Add new ones here (ask Person 5), never use raw strings. */
export const EVENTS = Object.freeze({
  // world
  ROOM_ENTERED: 'room:entered',          // { eraId, roomId }
  ERA_LOADED: 'era:loaded',              // { eraId, changed }  changed = an anomaly was placed
  EXHIBIT_FOCUSED: 'exhibit:focused',    // { target | null }  (crosshair hover)
  EXHIBIT_OPENED: 'exhibit:opened',      // { exhibit, eraId }
  // progression
  QUIZ_REQUESTED: 'quiz:requested',      // { eraId }
  QUIZ_RESULT: 'quiz:result',            // { passed, score, total, eraId }
  FAILURE_CHOICES: 'progress:failure',   // { eraId }  -> show retry / explore / casino
  CASINO_REQUESTED: 'casino:requested',  // { eraId }
  CASINO_RESULT: 'casino:result',        // { won, reward, bet }
  ANOMALY_FOUND: 'anomaly:found',        // { anomaly, eraId }
  ERA_UNLOCKED: 'era:unlocked',          // { eraId, reason }
  FACTCHECK_REQUESTED: 'factcheck:requested',
  // ui
  OVERLAY_OPENED: 'ui:overlay-opened',   // { name }  -> world releases pointer lock
  OVERLAY_CLOSED: 'ui:overlay-closed',   // { name }
  TOAST: 'ui:toast',                     // { text }
  MASCOT_SAY: 'mascot:say',              // { text, mood? }
});

const listeners = new Map();

export const bus = {
  on(name, fn) {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(fn);
    return () => listeners.get(name)?.delete(fn);
  },
  once(name, fn) {
    const off = bus.on(name, (p) => { off(); fn(p); });
    return off;
  },
  emit(name, payload = {}) {
    if (import.meta.env?.DEV) console.debug('[bus]', name, payload);
    for (const fn of [...(listeners.get(name) || [])]) {
      try { fn(payload); } catch (err) { console.error(`[bus] listener for "${name}" failed`, err); }
    }
  },
};
