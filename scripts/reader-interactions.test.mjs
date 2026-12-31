import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { settingsTabs, tabForSection } from '../src/features/settings/settingsTabs.ts';
import { findSettings } from '../src/features/settings/settingsSearch.ts';
import { summarizeImport } from '../src/features/library/importSummary.ts';
import { isLinkedBook, shouldReconnect } from '../src/formats/bookLocation.ts';
import { SettingKeys, resolveSetting } from '../src/lib/settingsKeys.ts';
import { hintPosition } from '../src/components/ui/hintPosition.ts';
import { swipePreviewStyle } from '../src/features/reader/swipe.ts';
import { drawerDestination, drawerWidth } from '../src/components/chrome/drawerGeometry.ts';

test('a staged chapter never drops the native transform during a motion change', () => {
  for (const travel of [-360, 360]) {
    for (const motion of ['fade', 'turn', 'slide', 'pop', 'none']) {
      for (const part of [0, 0.5, 1]) {
        const progress = { interpolate: ({ outputRange: [a, b] }) => a + (b - a) * part };
        const style = swipePreviewStyle(progress, travel, motion === 'slide', motion === 'pop', motion === 'turn');
        const [{ translateX }, { scale }] = style.transform;
        assert.equal(translateX, motion === 'slide' && part < 1 ? travel * (1 - part) : 0);
        assert.equal(scale, motion === 'pop' ? 0.94 + 0.06 * part : 1);
        assert.equal(style.opacity, motion === 'slide' || motion === 'turn' ? 1 : progress);
      }
    }
  }
});

test('hold labels follow the measured button and clear the safe edges', () => {
  const screen = { width: 360, height: 720 };
  const safe = { left: 12, right: 4, top: 28, bottom: 18 };
  const button = { x: 185, top: 38, bottom: 86 };
  const label = { width: 64, height: 32 };
  assert.deepEqual(hintPosition(button, label, screen, safe), { left: 153, top: 89 });
  assert.equal(hintPosition({ ...button, x: 335 }, label, screen, safe).left, 284);
  assert.deepEqual(hintPosition({ x: 31, top: 620, bottom: 668 },
    { width: 220, height: 72 }, screen, safe), { left: 20, top: 545 });
});

test('drawer drag commits only in the intended direction and clamps saved widths after rotation', () => {
  assert.equal(drawerWidth(360, 180), 228);
  assert.equal(drawerWidth(360, 540), 332);
  assert.equal(drawerWidth(900, 420), 420);
  assert.equal(drawerWidth(900, NaN), 320);
  assert.equal(drawerDestination(false, 300, 40, 0.1), false);
  assert.equal(drawerDestination(false, 300, 40, 0.8), true);
  assert.equal(drawerDestination(true, 300, -120, 0), false);
  assert.equal(drawerDestination(true, 300, -10, -1), true);
  assert.equal(drawerDestination(true, 300, 60, 0.9), true);
});

test('each tabbed settings card appears exactly once and search routes to its tab', () => {
  for (const [page, tabs] of Object.entries(settingsTabs)) {
    const source = readFileSync(new URL('../src/features/settings/' + page + 'Settings.tsx', import.meta.url), 'utf8');
    const sections = Array.from(source.matchAll(/<(?:Section|ThemeOptions|PersonalTheme)\s+title="([^"]+)"/g), m => m[1]);
    assert.deepEqual(tabs.flatMap(t => t.sections).sort(), sections.sort());
    for (const [i, tab] of tabs.entries()) {
      for (const section of tab.sections) assert.equal(tabForSection(tabs, section), i);
    }
    assert.equal(tabForSection(tabs, 'Unknown'), 0);
  }
  for (const [query, expected] of [['show attached notes', 'Notes'], ['font size', 'Reading style'],
    ['category count', 'Indicators'], ['button size', 'Layout'], ['loading animation', 'Motion'], ['page turn', 'Navigation'], ['wallpaper', 'Theme']]) {
    const [hit] = findSettings(query, 'android', s => s);
    const tabs = settingsTabs[hit.page];
    assert.equal(tabs[tabForSection(tabs, hit.section)].label, expected);
  }
});

test('only the annotations panel offers a note disclosure preference', () => {
  assert.deepEqual(findSettings('show notes by default', 'android', s => s), []);
  assert.equal(findSettings('show attached notes', 'android', s => s)[0].section, 'Contents panel');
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

test('device duplicates preserve a valid picker grant but repair missing or changed files', async () => {
  const grant = 'content://com.android.externalstorage.documents/tree/Books/document/Title.pdf';
  const device = 'file:///storage/emulated/0/Books/Title.pdf';
  const privateFile = 'file:///data/user/0/reader/files/books/a/original.pdf';
  const never = () => assert.fail('unexpected filesystem access');
  assert.equal(await shouldReconnect(grant, device, 'abc', never, async uri => {
    assert.equal(uri, grant);
    return 'abc';
  }), false);
  assert.equal(await shouldReconnect(grant, device, 'abc', never, async () => 'xyz'), true);
  assert.equal(await shouldReconnect(grant, device, 'abc', never, async () => { throw Error('Revoked'); }), true);
  assert.equal(await shouldReconnect(device, grant, 'abc', never, never), true);
  assert.equal(await shouldReconnect(device, device, 'abc', never, never), false);
  assert.equal(await shouldReconnect(privateFile, device, 'abc', () => true, never), false);
  assert.equal(await shouldReconnect(privateFile, device, 'abc', () => false, never), true);
  assert.equal(await shouldReconnect(null, privateFile, 'abc', never, never), true);
});

test('settings search understands tab names together with their nested controls', () => {
  for (const [query, title] of [['indicators category count', 'Book counts'], ['motion shimmer', 'Loading animation'],
    ['reading style indent', 'Reading display'], ['notes annotations', 'Contents panel']]) {
    const [hit] = findSettings(query, 'android', label => label);
    assert.equal(hit?.section, title, query);
  }
});

test('import feedback reports actual outcomes and retries only failed files', () => {
  const duplicate = { status: 'duplicate' };
  const failure = { status: 'error', name: 'Moved.pdf' };
  assert.equal(summarizeImport([duplicate]).summary, '1 already in library');
  const run = summarizeImport([failure, { status: 'added' }, duplicate, duplicate, { status: 'unsupported' }]);
  assert.equal(run.summary, '1 imported · 2 already in library · 1 skipped · 1 failed');
  assert.deepEqual(run.failedItems, [failure]);
});
