import test from 'node:test';
import assert from 'node:assert/strict';
import { rippleBounds } from '../src/components/ui/ripple.ts';

test('round feedback remains centered inside the hit area, including edge presses', () => {
  assert.equal(rippleBounds(48, 44, 24, 22, true).radius, 22);
  assert.equal(rippleBounds(86, 86, 10, 4, true).clipWidth, 86);
  assert.equal(rippleBounds(32, 44, 16, 22, true).waveWidth, 32);
  for (const [x, y] of [[48, 22], [0, 0], [-4, 48], [56, 52]]) {
    const { dx, dy } = rippleBounds(48, 44, x, y, true);
    assert.ok(Math.abs(Math.hypot(dx, dy) - 22) < 1e-6);
    assert.equal(Math.sign(dx), Math.sign(x - 24));
  }
});

test('checkbox feedback stays on the box even when the label is held', () => {
  for (const inset of [0, 8]) {
    for (const x of [0, inset + 18, 155, 320]) {
      const { waveWidth, waveHeight, dx, dy } = rippleBounds(320, 72, x, 61, true, inset);
      assert.deepEqual([waveWidth, waveHeight, dx, dy], [36, 36, 0, 0]);
    }
  }
});

test('a held ripple covers the furthest corners without moving the button', () => {
  for (const [width, height] of [[320, 48], [64, 64], [113.5, 86], [96, 240]]) {
    const { waveWidth, waveHeight, dx, dy } = rippleBounds(width, height, -4, height + 5, false);
    assert.equal(dx, -width / 2);
    assert.equal(dy, height / 2);
    const short = Math.min(width, height);
    assert.ok(Math.min(waveWidth, waveHeight) >= Math.SQRT2 * short);
    assert.equal(waveWidth - waveHeight, width - height);
  }
  const center = rippleBounds(80, 60, NaN, NaN, false);
  assert.deepEqual([center.dx, center.dy], [0, 0]);
});

test('inset feedback follows the visible shape and speed scales with its dimensions', () => {
  const icon = rippleBounds(48, 48, 0, 0, true, undefined, { width: 36, height: 36, borderRadius: 18 });
  assert.equal(icon.waveWidth, 36);
  const cell = rippleBounds(48, 48, 48, 0, false, undefined, { width: 42, height: 30, borderRadius: 7 });
  assert.deepEqual([cell.clipWidth, cell.clipHeight, cell.dx, cell.dy, cell.radius], [42, 30, 21, -15, 7]);
  const row = rippleBounds(380, 48, 50, 2, false);
  assert.ok(row.waveHeight < 70 && row.duration > icon.duration && row.duration <= 300);
});
