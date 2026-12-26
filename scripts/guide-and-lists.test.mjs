import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { guideIndex, searchGuide } from '../src/features/settings/guideSearch.ts';
import { listPage } from '../src/components/ui/pagination.ts';
import { findSettings } from '../src/features/settings/settingsSearch.ts';

test('guide results follow visible text, preserve numbered steps and ignore link destinations', () => {
  const guide = guideIndex('# Topic\n\n1. One\n2. A **formatted** [link](https://hidden.example)\n\n| Option |\n| --- |\n| Display |');
  const [hit] = searchGuide(guide.entries, ' FORMATTED   Link ');
  assert.equal(hit.match, 'formatted link');
  assert.equal(hit.title, 'Topic');
  assert.equal(guide.tokens[hit.index].start, 2);
  assert.equal(searchGuide(guide.entries, 'Display').length, 1);
  for (const query of ['hidden.example', '  ', '[.*]']) assert.deepEqual(searchGuide(guide.entries, query), []);
});

test('real guide anchors and settings search lead to the relevant sections', () => {
  const guide = guideIndex(readFileSync(new URL('../guide/reader-guide.md', import.meta.url), 'utf8'));
  const index = guide.anchors.get('highlights-and-notes');
  assert.equal(guide.entries[index].title, 'Highlights and notes');
  assert.ok(searchGuide(guide.entries, 'magnifier').some(hit => hit.title === 'Select a passage'));
  assert.equal(findSettings('lazy loading', 'android', text => text)[0].section, 'Loading animation');
});

test('paging preserves order and bounds as rows change', () => {
  const data = Array.from({ length: 12 }, (_, i) => i);
  assert.deepEqual([0, 1, 2].flatMap(i => listPage(data, i).rows), data);
  assert.deepEqual(listPage(data, 9), { index: 2, total: 3, rows: [10, 11] });
  assert.deepEqual(listPage(data.slice(0, 5), 2), { index: 0, total: 1, rows: [0, 1, 2, 3, 4] });
  assert.equal(listPage(data, -1).index, 0);
  assert.deepEqual(listPage([], 1), { index: 0, total: 0, rows: [] });
});
