// OWNER: Person 5. On-screen move pad + "E" button for touch screens.
// It does not touch the player controller (Person 2): it presses the same keys a keyboard would
// (KeyW/KeyA/KeyS/KeyD, KeyE), so movement, collisions and interactions stay in one place.
// Looking around on touch already works by dragging on the scene.

const DEAD_ZONE = 0.25;

function press(code, down) {
  window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code.replace('Key', '').toLowerCase(), bubbles: true }));
}

export function isTouchDevice() {
  return matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
}

export function mountTouchControls(root) {
  root.innerHTML = `
    <div class="touch-pad" aria-label="Move pad: drag to walk">
      <div class="touch-knob"></div>
    </div>
    <button class="touch-act" aria-label="Interact (E)">E</button>`;
  const pad = root.querySelector('.touch-pad');
  const knob = root.querySelector('.touch-knob');
  const act = root.querySelector('.touch-act');
  const held = new Set();
  let pointer = null;

  function setKeys(want) {
    for (const k of held) if (!want.has(k)) { press(k, false); held.delete(k); }
    for (const k of want) if (!held.has(k)) { press(k, true); held.add(k); }
  }

  function move(e) {
    const r = pad.getBoundingClientRect();
    const radius = r.width / 2;
    let x = (e.clientX - (r.left + radius)) / radius;
    let y = (e.clientY - (r.top + radius)) / radius;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    knob.style.transform = `translate(${x * radius * 0.6}px, ${y * radius * 0.6}px)`;
    const want = new Set();
    if (y < -DEAD_ZONE) want.add('KeyW');
    if (y > DEAD_ZONE) want.add('KeyS');
    if (x < -DEAD_ZONE) want.add('KeyA');
    if (x > DEAD_ZONE) want.add('KeyD');
    setKeys(want);
  }

  function release() {
    pointer = null;
    knob.style.transform = '';
    setKeys(new Set());
  }

  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault(); pointer = e.pointerId;
    try { pad.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
    move(e);
  });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === pointer) move(e); });
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);
  act.addEventListener('pointerdown', (e) => { e.preventDefault(); press('KeyE', true); press('KeyE', false); });
  window.addEventListener('blur', release);

  root.hidden = false;
  return {
    setVisible(v) { root.hidden = !v; if (!v) release(); },
  };
}
