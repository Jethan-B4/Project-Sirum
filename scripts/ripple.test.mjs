import test from 'node:test';
import assert from 'node:assert/strict';
import { rippleBounds } from '../src/components/ui/ripple.ts';

test('round feedback remains centered inside the hit area, including edge presses', () => {
  assert.deepEqual(rippleBounds(48, 44, 24, 22, true), { diameter: 36, dx: 0, dy: 0 });
  assert.equal(rippleBounds(32, 44, 16, 22, true).diameter, 32);
  for (const [x, y] of [[48, 22], [0, 0], [-4, 48], [56, 52]]) {
    const { dx, dy } = rippleBounds(48, 44, x, y, true);
    assert.ok(Math.abs(Math.hypot(dx, dy) - 18) < 1e-6);
    assert.equal(Math.sign(dx), Math.sign(x - 24));
  }
});

test('checkbox feedback stays on the box even when the label is held', () => {
  for (const inset of [0, 8]) {
    for (const x of [0, inset + 18, 155, 320]) {
      assert.deepEqual(rippleBounds(320, 72, x, 61, true, inset), { diameter: 36, dx: 0, dy: 0 });
    }
  }
});

test('a held ripple covers the furthest corners without moving the button', () => {
  for (const [width, height] of [[320, 48], [64, 64], [113.5, 86], [96, 240]]) {
    const { diameter, dx, dy } = rippleBounds(width, height, -4, height + 5, false);
    assert.equal(dx, -width / 2);
    assert.equal(dy, height / 2);
    assert.ok(diameter >= Math.hypot(width, height));
  }
  assert.deepEqual(rippleBounds(80, 60, NaN, NaN, false), { diameter: 100, dx: 0, dy: 0 });
});
