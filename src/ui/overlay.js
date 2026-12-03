// OWNER: Person 5. Generic modal host used by every feature (quiz, casino, fact-check…).
//   openOverlay('quiz', ({ root, close }) => mountQuiz({ root, ..., onClose: close }))
// Opening an overlay releases the mouse and pauses movement; closing gives control back.
import { bus, EVENTS } from '../core/events.js';

let current = null;

export function openOverlay(name, mount, { title = '' } = {}) {
  closeOverlay();
  const el = document.createElement('div');
  el.className = 'overlay';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', title || name);
  el.innerHTML = `<div class="overlay-card" data-overlay="${name}">
      <header class="overlay-head"><h2>${title}</h2><button class="btn ghost overlay-close" aria-label="Close">✕ <kbd>Esc</kbd></button></header>
      <div class="overlay-body"></div></div>`;
  document.body.append(el);
  const root = el.querySelector('.overlay-body');
  const close = () => { if (current?.el === el) closeOverlay(); };
  el.querySelector('.overlay-close').addEventListener('click', close);
  current = { name, el, instance: null };
  bus.emit(EVENTS.OVERLAY_OPENED, { name });
  try { current.instance = mount({ root, close }) || null; }
  catch (err) { console.error(`[overlay] ${name} failed to mount`, err); root.textContent = 'This module failed to load. Check the console.'; }
  el.querySelector('button, input, textarea, [tabindex]')?.focus();
  return close;
}

export function closeOverlay() {
  if (!current) return;
  const { name, el, instance } = current;
  current = null;
  try { instance?.destroy?.(); } catch (err) { console.error(err); }
  el.remove();
  bus.emit(EVENTS.OVERLAY_CLOSED, { name });
}

export const isOverlayOpen = () => !!current;

window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) closeOverlay(); });
