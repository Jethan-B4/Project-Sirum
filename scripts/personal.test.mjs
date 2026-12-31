import assert from 'node:assert/strict';
import test from 'node:test';
import { identity } from '../src/features/profile/identity.ts';
import { averageColor, contrast, mainTones, mix, preferences, tones, validPhoto } from '../src/theme/personal.ts';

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
