// OWNER: Person 1 (casino). Your money on the table: your tokens as real chip stacks, one stack
// per chip value, lying in front of you at every game. Click a stack to bet that chip.
//
//   const bank = createBankroll(room, { values: BETS, amount: () => economy.coins(),
//     selected: () => BETS[betIdx], canPick: (v) => phase === 'bet', onPick: (v) => { ... } });
//   room.setBankroll(bank)   // the room places it on the table, hovers and clicks it
//   bank.dispose()           // when the game closes
//
// The stacks always add up to exactly what you own (virtual tokens, no real money). The tallest
// stack is capped for looks; each stack's label gives its real count.
import * as THREE from 'three';
import { CHIP, chipColumn, textSprite } from './kit.js';

const MAX_SHOWN = 14; // chips drawn per stack (the label tells the real number)
const SCALE = 1.35;  // a little bigger than life, so you can read and click them from your seat

/** Split an amount into chips, spread over every value so each stack has some to pick from. */
export function splitBankroll(amount, values) {
  const vals = [...values].sort((a, b) => a - b);
  const count = Object.fromEntries(vals.map((v) => [v, 0]));
  let left = Math.max(0, Math.floor(amount));
  // a few of each value first (small to big), then the rest in the biggest chips that fit
  for (let pass = 0; pass < 3; pass++) for (const v of vals) if (left >= v) { count[v]++; left -= v; }
  for (const v of [...vals].reverse()) { const n = Math.floor(left / v); count[v] += n; left -= n * v; }
  return { count, loose: left }; // loose: change smaller than the smallest chip
}

export function createBankroll(room, { values: valuesOpt, amount, selected = () => null, canPick = () => true, onPick, title = 'Your tokens', verb = (v) => `bet ${v}` }) {
  const values = { get list() { return typeof valuesOpt === 'function' ? valuesOpt() : valuesOpt; } };
  const titleOf = () => (typeof title === 'function' ? title() : title);
  const group = new THREE.Group(); group.name = 'bankroll';
  room.world.add(group);
  const ring = new THREE.Mesh(new THREE.RingGeometry(CHIP.r * 1.15, CHIP.r * 1.45, 32), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.renderOrder = 11; group.add(ring);
  const label = textSprite({ w: 640, h: 96, scale: 0.034 }); label.position.set(0, 0.17, 0); group.add(label);
  const gap = CHIP.r * 2.5;
  let stacks = [], sig = '';

  function rebuild(total) {
    stacks.forEach((s) => group.remove(s.holder));
    const list = values.list;
    const { count, loose } = splitBankroll(total, list);
    const vals = [...list].sort((a, b) => a - b);
    const shown = vals.filter((v) => count[v] > 0); // only the chips you have
    stacks = shown.map((v, i) => {
      const holder = new THREE.Group();
      holder.position.set((i - (shown.length - 1) / 2) * gap, 0, 0);
      const col = chipColumn(v, Math.min(MAX_SHOWN, count[v])); holder.add(col);
      // a hit box a bit bigger than the stack, so short stacks are easy to click
      const h = Math.max(0.03, Math.min(MAX_SHOWN, count[v]) * CHIP.t + 0.01);
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(CHIP.r * 1.2, CHIP.r * 1.2, h, 12), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.y = h / 2; holder.add(hit);
      const tag = textSprite({ w: 256, h: 96, scale: 0.03 });
      tag.position.y = h + 0.026; holder.add(tag);
      tag.userData.set(`${v} ×${count[v]}`, { color: '#fff', bg: 'rgba(8,10,16,.78)' });
      group.add(holder);
      return { v, n: count[v], holder, hit, tag, col };
    });
    label.position.set(0, 0.13, -0.02);
    label.userData.set(`${titleOf()}: ${Math.floor(total)}${loose ? ` (incl. ${loose} change)` : ''}`, { color: '#ffd166' });
  }

  function refresh() {
    const total = Math.floor(amount() || 0);
    const sel = selected();
    const s = `${total}|${values.list.join()}|${titleOf()}`;
    if (s !== sig) { sig = s; rebuild(total); }
    const on = stacks.find((x) => x.v === sel);
    ring.visible = !!on;
    stacks.forEach((x) => { x.holder.position.y = x === on ? 0.012 : 0; });
    if (on) ring.position.set(on.holder.position.x, 0.002, 0);
  }

  const api = {
    group,
    /** Lay it on the table at point, its row facing you (eye). */
    placeAt(point, eye) {
      group.position.copy(point);
      const d = eye.clone().sub(point).setY(0);
      group.rotation.set(0, Math.atan2(d.x, d.z), 0);
      group.scale.setScalar(SCALE);
      group.visible = true;
      refresh();
    },
    update: refresh,
    /** The stack under the ray: { value, count, can } or null. */
    hit(ray) {
      if (!group.visible) return null;
      const h = ray.intersectObjects(stacks.map((x) => x.hit), false)[0];
      const st = h && stacks.find((x) => x.hit === h.object);
      return st ? { value: st.v, count: st.n, can: st.n > 0 && canPick(st.v) } : null;
    },
    pick(v) { if (canPick(v)) { onPick?.(v); refresh(); return true; } return false; },
    tip(h) {
      if (!h) return null;
      if (!h.count) return `<b>${h.value} chips</b> · you have none of these left`;
      return `<b>${h.value} chips</b> · you have ${h.count}${h.can ? `<br>click: ${verb(h.value)}` : ' · not now'}`;
    },
    dispose() {
      room.world.remove(group);
      group.traverse((o) => { if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); } else if (o.isMesh && o.material?.visible === false) { o.geometry.dispose(); o.material.dispose(); } });
      ring.geometry.dispose(); ring.material.dispose();
      if (room.bankroll === api) room.bankroll = null;
    },
  };
  return api;
}
