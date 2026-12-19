import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { relativeLuminance } from '../src/lib/color.ts';
import { readingThemes, readingThemeIndex, themePageSize } from '../src/features/reader/themeColor.ts';
import { accentChoices, DEFAULT_READING_STYLE } from '../src/lib/settingsKeys.ts';

export const Platform = { OS: 'android', select: options => options.android ?? options.default };
export const requireOptionalNativeModule = () => null;

test('pure black applies to both surface levels for every accent and preserves the other palettes', async () => {
  const hooks = registerHooks({ resolve(name, context, next) {
    return name === 'expo' || name === 'react-native' ? { url: import.meta.url, shortCircuit: true } : next(name, context);
  }});
  try {
    const { themeVars, themePalette, resolveAccent } = await import('../src/theme/palette.ts');
    for (const [accent] of accentChoices) {
      if (['rose', 'amber', 'teal'].includes(accent)) {
        for (const theme of ['dark', 'light', 'sepia']) {
          const ink = relativeLuminance(resolveAccent(accent, theme !== 'dark').hex);
          const palette = themePalette(theme, false, accent);
          for (const surface of [palette.bg, palette.sf, palette.sf2]) {
            const paper = relativeLuminance('#' + surface.split(' ').map(x => Number(x).toString(16).padStart(2,'0')).join(''));
            assert.ok((Math.max(ink, paper)+0.05)/(Math.min(ink, paper)+0.05) >= 4.5, accent + ' on ' + theme);
          }
        }
      }
      const vars = themeVars('dark', accent, 'system', true);
      const standard = themeVars('dark', accent, 'system', false);
      for (const key of ['--bg', '--sf', '--sf2']) {
        assert.equal(vars[key], '0 0 0');
        assert.notEqual(standard[key], '0 0 0');
      }
      for (const key of ['--tx', '--ln', '--mu', '--ac']) {
        assert.equal(vars[key], standard[key]);
        assert.notEqual(vars[key], '0 0 0');
      }
      for (const name of ['light','sepia']) {
        assert.deepEqual(themePalette(name, true, accent), themePalette(name, false, accent));
      }
    }
  } finally { hooks.deregister(); }
});

test('reader colors recognize existing defaults, preserve custom opacity and offer distinct high-contrast pairs', () => {
  assert.equal(readingThemes[readingThemeIndex(DEFAULT_READING_STYLE)][0], 'Dark');
  assert.equal(readingThemes[readingThemeIndex({ bg: '#F4ECD8', tx: '#4a3a22' })][0], 'Parchment');
  assert.equal(readingThemes[readingThemeIndex({ bg: '#000', tx: '#e6e6e6ff' })][0], 'Black');
  assert.equal(readingThemeIndex({ bg: '#00000080', tx: '#e6e6e6' }), -1);
  assert.equal(readingThemeIndex({ bg: '#ffffff', tx: '#030405' }), -1);
  assert.equal(readingThemes.length, 15);
  for (const [i, [name, bg, tx]] of readingThemes.entries()) {
    assert.equal(readingThemeIndex({ bg, tx }), i);
    const [low, high] = [bg, tx].map(relativeLuminance).sort((a,b) => a-b);
    assert.ok((high + 0.05) / (low + 0.05) >= 7, name);
  }
});

test('theme swipes fill the row with whole touch targets across popup and settings widths', () => {
  // At 288 dp the panel reserves two borders, padding, a divider and the custom button.
  assert.equal(themePageSize(288 - 2 - 20 - 1 - 44), 5);
  assert.equal(themePageSize(660), 15);
  for (let width = 44; width <= 800; width++) {
    const count = themePageSize(width);
    assert.ok(width / count >= 44);
    assert.equal(Math.ceil(readingThemes.length / count), Math.ceil(readingThemes.length / Math.floor(width / 44)));
    const last = readingThemes.length % count || count;
    if (count > 2) assert.ok(last > 1);
  }
});
