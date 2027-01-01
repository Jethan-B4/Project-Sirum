import assert from 'node:assert/strict';
import test from 'node:test';
import { coverSize, cropRect } from '../src/theme/crop.ts';
import { savedPassage } from '../src/features/reader/resume.ts';
import { identity } from '../src/features/profile/identity.ts';
import { createDateFormatter } from '../src/features/settings/dateFormatter.ts';
import { averageColor, contrast, mainTones, mix, preferences, tones, validPhoto } from '../src/theme/personal.ts';

test('shared row formatters respect date order, date-only calls and invalid dates', () => {
  const input = new Date(2026, 3, 27, 14, 35).getTime();
  const day = createDateFormatter('en', 'day', '24');
  const month = createDateFormatter('en', 'month', '12');
  assert.equal(day('invalid'), 'Unknown date');
  assert.match(day(input, false), /^27 Apr 2026$/);
  assert.match(month(input, false), /^Apr 27, 2026$/);
  assert.ok(day(input).startsWith(day(input, false) + ' · '));
  assert.equal(day(new Date(input).toISOString()), day(input));
});

test('crop is the visible portion of the centered cover, including pan, zoom and extreme aspect ratios', () => {
  assert.deepEqual(cropRect({ width: 900, height: 900 }, { width: 200, height: 300 }, 1, 0, 0),
    { originX: 150, originY: 0, width: 600, height: 900 });
  const original = { width: 1200, height: 800 };
  const square = { width: 200, height: 200 };
  assert.deepEqual(coverSize(original, square), { width: 300, height: 200 });
  assert.deepEqual(cropRect(original, square, 1, 0, 0), { originX: 200, originY: 0, width: 800, height: 800 });
  assert.deepEqual(cropRect(original, square, 2, -100, 50), { originX: 600, originY: 100, width: 400, height: 400 });
  for (const [w, h] of [[11, 733], [1151, 321], [7, 1], [1, 1]]) {
    for (const zoom of [1, 1.75, 6]) for (const move of [-1000, 0, 725]) {
      const r = cropRect({ width: w, height: h }, { width: 168, height: 335 }, zoom, move, -move);
      assert.ok(r.originX >= 0 && r.originY >= 0 && r.width >= 1 && r.height >= 1);
      assert.ok(r.originX + r.width <= w && r.originY + r.height <= h);
    }
  }
});

test('the profile opens only a live passage from this book, respecting shared chapter boundaries', () => {
  const rows = [{ start_offset: 0, char_count: 25 }, { start_offset: 25, char_count: 10 }];
  const bm = [{ id: 'saved', chapter_index: 1, char_offset: 25 }];
  const hl = [{ id: 'note', chapter_index: 1, start_offset: 33 }];
  assert.deepEqual(savedPassage('bm:saved', bm, hl, rows), { row: rows[1], index: 1, offset: 0 });
  assert.equal(savedPassage('ann:note', bm, hl, rows).offset, 8);
  assert.equal(savedPassage('ann:saved', bm, hl, rows), undefined);
  assert.equal(savedPassage('bm:saved', bm, hl, []), undefined);
  assert.equal(savedPassage('ann:note', bm, [], rows), undefined);
});

test('Google display data is optional, HTTPS only and isolated from Guest overrides', () => {
  const guest = identity();
  assert.deepEqual(guest, { name: 'Guest', key: 'device.avatar.guest', avatar: undefined });
  const account = identity({ id: 'A', email: 'first@example.org', user_metadata: {
    full_name: ' Reader Name ', avatar_url: 'file:///a', picture: 'https://example.org/avatar.jpg' } });
  assert.equal(account.avatar, 'https://example.org/avatar.jpg');
  assert.equal(account.name, 'Reader Name');
  assert.notEqual(account.key, guest.key);
  assert.equal(identity({ id: 'B', email: 'next@example.org', user_metadata: { name: {}, picture: 'http://example.org/a' } }).name, 'next');
});

test('wallpaper targets are independent and restored preferences cannot point outside the photo directory', () => {
  const photo = { file: 'wallpaper-abcd-2345.jpg', color: '#018aca' };
  for (const main of [true, false]) for (const reader of [true, false]) {
    const settings = preferences({ photo, main, reader });
    assert.equal(settings.main, main);
    assert.equal(settings.reader, reader);
    assert.equal(!!mainTones(settings, true), main);
    assert.deepEqual(settings.photo, photo);
  }
  assert.equal(validPhoto(photo, 'avatar'), undefined);
  const transparent = { file: 'avatar-f00d.png', color: '#eecc88' };
  assert.deepEqual(validPhoto(transparent, 'avatar'), transparent);
  assert.equal(validPhoto({ ...photo, file: 'wallpaper-../../private.jpg' }, 'wallpaper'), undefined);
  assert.deepEqual(preferences({ look: 'unknown', custom: 'NaN', reader: true }), preferences());
});

test('BlurHash average color uses only the four DC digits', () => {
  assert.equal(averageColor('000000'), '#000000');
  assert.equal(averageColor('A0TSUAabcdef'), '#ffffff');
  assert.equal(averageColor(null), null);
  assert.equal(averageColor('00!!!!'), null);
});

test('adaptive backgrounds keep text and primary controls readable on either extreme of a photo', () => {
  for (const dark of [true, false]) for (const seed of ['#000000','#ffffff','#888888','#ff0000','#0000ff','#00ff00','#ffff00','#ff00ff']) {
    const theme = tones(seed, dark, true);
    for (const ink of [theme.tx, theme.mu, theme.ac]) {
      for (const bg of [theme.bg, theme.sf, theme.sf2, ...['#ffffff','#000000'].map(c => mix(theme.bg, c, theme.opacity))]) {
        assert.ok(contrast(ink, bg) >= 4.5, [ink, bg, seed].join(' / '));
      }
    }
    assert.ok(theme.opacity > 0 && theme.opacity < 1);
  }
});
