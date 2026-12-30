import test from 'node:test';
import assert from 'node:assert/strict';
import { countVisible, SettingDefaults, SettingKeys, settingsSnapshot } from '../src/lib/settingsKeys.ts';
import { translate } from '../src/lib/translations.ts';
import { readText } from '../src/formats/txt/readText.ts';
import { createBookSearch } from '../src/features/reader/searchBook.ts';
import { findSettings } from '../src/features/settings/settingsSearch.ts';

test('switching categories keeps filters and placements stable until edited or removed', () => {
  const { libraryFilters, libraryPlacements, activeCategory } = SettingKeys;
  const first = settingsSnapshot({ [libraryFilters]: '{"formats":["pdf"]}', [libraryPlacements]: '[{"slot":0,"id":"a"}]' });
  const next = settingsSnapshot({ ...first.raw, [activeCategory]: '"fiction"' }, first);
  assert.equal(next.values[activeCategory], 'fiction');
  assert.equal(next.values[libraryFilters], first.values[libraryFilters]);
  assert.equal(next.values[libraryPlacements], first.values[libraryPlacements]);
  const edited = settingsSnapshot({ [libraryFilters]: '{"formats":["epub"]}' }, next);
  assert.deepEqual(edited.values[libraryFilters], { formats: ['epub'] });
  assert.equal(edited.values[libraryPlacements], SettingDefaults[libraryPlacements]);
  assert.equal(settingsSnapshot({ [libraryFilters]: '{' }, edited).values[libraryFilters], SettingDefaults[libraryFilters]);
  assert.deepEqual(first.values[libraryFilters], { formats: ['pdf'] });
});

test('plain text preserves blank lines, punctuation and UTF-16 offsets in both byte orders', () => {
  const text = '# Café\r\n\r\n' + '📚'.repeat(2300) + '\n\n**word**';
  const bytes = Buffer.from('\uFEFF' + text, 'utf16le');
  for (const input of [bytes, Buffer.from(bytes).swap16(), Buffer.from(text)]) {
    assert.equal(readText(input, 'txt').text, text.replaceAll('\r', ''));
  }
});

test('Markdown ignores file targets, keeps code and falls back to source for large notes', () => {
  const { text, navigation } = readText(Buffer.from('[local](file:///example)\n\n~~~\nconst x = 4\n~~~\n\n<img src="remote">'), 'md');
  assert.match(text, /local/);
  assert.match(text, /const x = 4/);
  assert.deepEqual(navigation.links, []);
  assert.deepEqual(navigation.images, []);
  const large = '# Notes\n' + 'x'.repeat(1024 * 1024);
  assert.equal(readText(Buffer.from(large), 'md').text, large);
});

test('header and category counts independently support all three visibility modes', () => {
  assert.equal(SettingDefaults[SettingKeys.categoryCount], 'always');
  assert.equal(SettingDefaults[SettingKeys.headerCount], 'always');
  assert.deepEqual(['always', 'active', 'never'].map(mode => [countVisible(mode, true), countVisible(mode, false)]),
    [[true, true], [true, false], [false, false]]);
});

test('narrowing search reuses chapter text and skips nonmatches outside the cache', async () => {
  let reads = 0;
  const chapters = Array.from({ length: 600 }, (_, chapter_index) => ({ chapter_index }));
  const search = createBookSearch(chapters, async index => {
    reads++;
    return index === 599 ? '🐈 lantern' : 'nothing';
  });
  let rows;
  await search('lan', () => false, list => { rows = list; });
  assert.equal(reads, 600);
  await search('lantern', () => false, list => { rows = list; });
  assert.equal(reads, 601);
  assert.equal(rows[0].chapterIndex, 599);
  assert.equal(rows[0].chapterOffset, 3);
  await search('nothing', () => false, list => { rows = list; });
  assert.equal(rows.length, 200);
  assert.equal(reads, 601);
});

test('capped and failed searches cannot mask later or recovered matches', async () => {
  let failed = false;
  const search = createBookSearch([{ chapter_index: 0 }, { chapter_index: 1 }], async i => {
    if (i === 0) return 'foo\n'.repeat(200);
    if (!failed) { failed = true; throw Error('retry'); }
    return 'foobar';
  });
  let rows;
  await search('foo', () => false, list => { rows = list; });
  assert.equal(rows.length, 200);
  assert.equal(await search('foob', () => false, () => {}), 1);
  await search('foobar', () => false, list => { rows = list; });
  assert.equal(rows[0].chapterIndex, 1);
});

test('settings match localized labels, aliases and nested groups and omit unsupported platforms', () => {
  const find = (q, os = 'android') => findSettings(q, os, s => translate('es', s));
  assert.equal(find('  FONT  size ')[0].group, 'Typography');
  assert.equal(find('recuento de libros')[0].page, 'Library');
  assert.equal(find('OLED')[0].section, 'Theme');
  assert.equal(find('category count')[0].section, 'Book counts');
  assert.equal(find('count').some(item => item.section === 'Account'), false);
  assert.ok(find('backup').some(item => item.title === 'Export backup'));
  assert.equal(find('widget', 'ios').length, 0);
  assert.equal(find('backup', 'web').length, 0);
  assert.equal(find('     ').length, 0);
});

test('settings search locates the offline guide in Help', () => {
  for (const query of ['reader guide', 'gabay ng mambabasa']) {
    const [result] = findSettings(query, 'android', s => translate('fil', s));
    assert.deepEqual([result.page, result.section, result.title], ['Help', 'Getting started', 'Reader Guide']);
  }
});
