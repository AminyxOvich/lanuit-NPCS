// OWNER: Person 5. Top bar (era / coins / XP / location), crosshair, "E" hint, toasts, start screen.
import { bus, EVENTS } from '../core/events.js';
import { gameStore } from '../core/gameStore.js';
import { getEra } from '../core/config.js';

export function mountHud(root) {
  root.innerHTML = `
    <header class="hud-top">
      <div class="brand">MUSEUM <b>2046</b></div>
      <div class="hud-loc"><small>YOU ARE IN</small><b data-loc></b></div>
      <div class="hud-stats">
        <span class="chip" title="Virtual tokens — no real money">✳ <b data-coins></b> tokens</span>
        <span class="chip">✦ <b data-xp></b> XP</span>
        <button class="btn ghost" data-reset title="Reset progress">Start over</button>
      </div>
    </header>
    <div class="crosshair" aria-hidden="true"></div>
    <div class="hint" data-hint hidden><kbd>E</kbd><span></span></div>
    <div class="toasts" aria-live="polite"></div>
    <div class="start" data-start>
      <div class="start-card">
        <h1>MUSEUM <b>2046</b></h1>
        <p>We travelled to 2046 and brought back humanity's achievements. Walk through four eras, from 2006 to 2046.</p>
        <ul class="keys">
          <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk · <kbd>Shift</kbd> run</li>
          <li>Mouse to look · <kbd>←</kbd><kbd>→</kbd> turn</li>
          <li><kbd>E</kbd> interact · <kbd>Esc</kbd> free the mouse</li>
        </ul>
        <button class="btn primary" data-enter>Enter the museum</button>
      </div>
    </div>`;

  const $ = (s) => root.querySelector(s);
  const render = (s) => {
    $('[data-coins]').textContent = s.coins;
    $('[data-xp]').textContent = s.xp;
    const era = getEra(s.currentEra);
    $('[data-loc]').textContent = s.currentRoom === 'hub' ? 'The Hub' : `Era ${era.index} · ${era.label}`;
  };
  render(gameStore.getSnapshot());
  gameStore.subscribe(render);

  $('[data-reset]').addEventListener('click', () => {
    if (confirm('Reset all progress and start again?')) { gameStore.reset(); location.reload(); }
  });

  bus.on(EVENTS.EXHIBIT_FOCUSED, ({ target }) => {
    const hint = $('[data-hint]');
    hint.hidden = !target;
    if (target) hint.querySelector('span').textContent = target.label;
  });

  bus.on(EVENTS.TOAST, ({ text }) => {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = text;
    $('.toasts').append(t);
    setTimeout(() => t.remove(), 4000);
  });

  return {
    /** Shows the start / pause card; resolves the click handler. */
    showStart(onEnter, label = 'Enter the museum') {
      const s = $('[data-start]'); s.hidden = false;
      const b = $('[data-enter]'); b.textContent = label;
      b.onclick = () => { s.hidden = true; onEnter(); };
    },
    hideStart() { $('[data-start]').hidden = true; },
  };
}
