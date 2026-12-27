import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { settingsTabs, tabForSection } from '../src/features/settings/settingsTabs.ts';
import { findSettings } from '../src/features/settings/settingsSearch.ts';
import { isLinkedBook } from '../src/formats/bookLocation.ts';
import { SettingKeys, resolveSetting } from '../src/lib/settingsKeys.ts';

test('each tabbed settings card appears exactly once and search routes to its tab', () => {
  for (const [page, tabs] of Object.entries(settingsTabs)) {
    const source = readFileSync(new URL('../src/features/settings/' + page + 'Settings.tsx', import.meta.url), 'utf8');
    const sections = Array.from(source.matchAll(/<(?:Section|ThemeOptions)\s+title="([^"]+)"/g), m => m[1]);
    assert.deepEqual(tabs.flatMap(t => t.sections).sort(), sections.sort());
    for (const [i, tab] of tabs.entries()) {
      for (const section of tab.sections) assert.equal(tabForSection(tabs, section), i);
    }
    assert.equal(tabForSection(tabs, 'Unknown'), 0);
  }
  for (const [query, expected] of [['show notes by default', 'Notes'], ['font size', 'Reading style'],
    ['category count', 'Indicators'], ['loading animation', 'Motion'], ['page turn', 'Navigation']]) {
    const [hit] = findSettings(query, 'android', s => s);
    const tabs = settingsTabs[hit.page];
    assert.equal(tabs[tabForSection(tabs, hit.section)].label, expected);
  }
});

test('highlight toolbar note preference is independent of the annotations panel', () => {
  assert.equal(resolveSetting(SettingKeys.popupNotes, null), true);
  assert.equal(resolveSetting(SettingKeys.popupNotes, 'false'), false);
  assert.equal(resolveSetting(SettingKeys.expandNote, null), false);
});

test('linked book verification covers picker and shared volume originals only', () => {
  for (const path of ['content://com.android.externalstorage.documents/book', 'file:///storage/emulated/0/Books/abc.epub',
    'file:///storage/09FD-B773/abc.pdf', 'file:///mnt/media_rw/A/abc.md', 'file:///sdcard/abc.txt']) {
    assert.ok(isLinkedBook(path));
  }
  for (const path of [null, undefined, 'file:///data/user/0/app/files/books/abc/original.md', 'file:///storage2/abc.txt',
    'https://storage/books', 'file:///var/mobile/Documents/abc.txt']) assert.ok(!isLinkedBook(path));
});
