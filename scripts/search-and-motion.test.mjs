import assert from 'node:assert/strict';
import test from 'node:test';
import { toastDestination } from '../src/components/chrome/toastMotion.ts';
import { reviewFilter, selectMatches } from '../src/features/library/reviewSearch.ts';
import { createBookSearch } from '../src/features/reader/searchBook.ts';

test('chapter scope preserves original indices, avoids unrelated reads and isolates prefix caches', async () => {
  const reads = [];
  const chapters = [0, 1, 2].map(chapter_index => ({ chapter_index }));
  const search = createBookSearch(chapters, async i => {
    reads.push(i);
    return ['cat', '📚 Cat\ncatfish', 'catalogue'][i];
  });
  async function find(term, chapterIndex, options = {}) {
    let rows = [];
    await search(term, () => false, hits => { rows = hits; }, { chapterIndex, ...options });
    return rows.map(hit => [hit.chapterIndex, hit.chapterOffset]);
  }
  assert.deepEqual(await find('cat', 1), [[1, 3], [1, 7]]);
  assert.deepEqual(reads, [1]);
  assert.deepEqual(await find('cat', 1, { wholeWords: true, matchCase: true }), []);
  assert.deepEqual(await find('cat', 1, { wholeWords: true }), [[1, 3]]);
  assert.deepEqual(await find('catalogue'), [[2, 0]]);
  assert.deepEqual(await find('cat'), [[0, 0], [1, 3], [1, 7], [2, 0]]);
  assert.deepEqual(await find('cat', 0), [[0, 0]]);
  assert.deepEqual(await find('cat', 2), [[2, 0]]);
  assert.deepEqual(await find('cat', 9), []);
  assert.deepEqual(reads, [1, 0, 2]);
});

test('repeated file searches decode each unchanged row once and refresh replaced rows', () => {
  let reads = 0;
  const cache = new WeakMap();
  const row = { name: 'title', ext: 'txt', get path() { reads++; return 'My%20Library'; } };
  for (const query of ['my', 'my lib', 'my library txt']) assert.ok(reviewFilter(query, cache)(row));
  assert.equal(reads, 1);
  assert.equal(reviewFilter('library', cache)({ ...row, path: 'Other' }), false);
});

test('file review matches paths, names and formats, preserving unrelated checks and sort order', () => {
  const files = [
    { name: 'North_Star.EPUB', path: '/Other/%a', ext: 'epub', selected: true },
    { name: 'North_Star.EPUB', path: 'root%2FMy%20Books', ext: 'epub', selected: false },
    { name: 'South star', path: '/My Books', ext: 'txt', selected: false },
  ];
  assert.equal(reviewFilter('  '), undefined);
  const accepts = reviewFilter('  MY books   star ePuB');
  assert.deepEqual(files.filter(accepts), [files[1]]);
  assert.equal(files.filter(reviewFilter('north star')).length, 2);
  const checked = selectMatches(files, accepts, 'all');
  assert.deepEqual(checked.map(f => f.selected), [true, true, false]);
  assert.equal(checked[0], files[0]);
  assert.deepEqual(selectMatches(checked, accepts, 'invert'), files);
  assert.deepEqual(selectMatches(checked, accepts, 'none'), files);
  assert.deepEqual(selectMatches(checked, reviewFilter('absent'), 'all'), checked);
});

test('Undo snaps back on slight movement and clears the screen on drags or diagonal throws', () => {
  const target = (x, y, vx = 0, vy = 0) => toastDestination(x, y, vx, vy, 360, 800);
  assert.equal(target(4, -7), null);
  assert.equal(target(3, 0, 900), null);
  assert.ok(target(0, -120).y < -800);
  assert.ok(target(0, 120).y > 800);
  assert.ok(target(-120, 0).x < -360);
  assert.ok(target(120, 0).x > 360);
  const tossed = target(15, -15, 540, -540);
  assert.ok(tossed.x > 360 && tossed.y === -tossed.x);
});
