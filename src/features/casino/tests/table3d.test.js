// Tests for the logic inside the 3D tables (no WebGL needed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { frontCell } from '../table3d/slots3d.js';
import { cells } from '../table3d/roulette3d.js';
import { chipBreakdown } from '../table3d/kit.js';
import { BET_TYPES, parseKey } from '../games/rouletteMath.js';

test('slot drums stop on the cell that was painted with the result', () => {
  const CSEG = (Math.PI * 2) / 12;
  for (let k = 0; k < 12; k++) for (const turns of [0, 3, 7]) {
    assert.equal(frontCell(-(k + 0.5) * CSEG + turns * Math.PI * 2), k);
  }
});

test('roulette layout: every number and every outside bet has one cell, no overlaps', () => {
  const nums = cells.map((c) => parseKey(c.key)).filter((k) => k.type === 'straight').map((k) => k.value).sort((a, b) => a - b);
  assert.deepEqual(nums, [...Array(37).keys()]);
  for (const c of cells) assert.ok(BET_TYPES[parseKey(c.key).type], c.key);
  for (const a of cells) for (const b of cells) {
    if (a === b) continue;
    const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    assert.ok(!overlap, `${a.key} overlaps ${b.key}`);
  }
});

test('chip stacks add up to the amount', () => {
  for (const amt of [10, 15, 35, 120, 385, 1000]) assert.equal(chipBreakdown(amt, 99).reduce((s, v) => s + v, 0), amt);
});
