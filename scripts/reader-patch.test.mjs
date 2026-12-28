import test from 'node:test';
import assert from 'node:assert/strict';
import { pageIndex, paginate } from '../src/text/pagination.ts';
import { plainLinks, resolveBookLink } from '../src/text/links.ts';
import { createBookSearch } from '../src/features/reader/searchBook.ts';
import { loadAnnotationPreviews, snippetKey } from '../src/features/reader/annotationPreviews.ts';
import { readText } from '../src/formats/txt/readText.ts';
import { SettingDefaults, SettingKeys, animateLoading, parseSetting, screenTransitions, readerTransitions } from '../src/lib/settingsKeys.ts';

test('paged text cuts only between measured rows, including mixed headings and images', () => {
  const boxes = [
    { top: 4, height: 31 }, { top: 42, height: 23 }, { top: 65, height: 23 },
    { top: 88, height: 23 }, { top: 113, height: 65 }, { top: 178, height: 23 },
  ];
  const layout = paginate(207, 100, 4, 6, boxes.reverse());
  assert.deepEqual(layout, { starts: [0, 84, 174], padding: 67 });
  assert.deepEqual([0, 83, 84, 152, 174, 190].map(y => pageIndex(layout.starts, y)), [0, 0, 1, 1, 2, 2]);
});

test('the last page can borrow a short paragraph without adding a page or splitting a line', () => {
  const boxes = Array.from({ length: 20 }, (_, i) => ({ top: 4 + i * 10, height: 10 }));
  const original = paginate(210, 100, 4, 6, boxes);
  assert.deepEqual(original.starts, [0, 90, 180]);
  const grouped = paginate(210, 100, 4, 6, boxes, 0, 164);
  assert.deepEqual(grouped, { starts: [0, 90, 160], padding: 50 });
  assert.deepEqual(paginate(210, 100, 4, 6, boxes, 0, 154), original, 'leave long paragraphs alone');
  assert.deepEqual(paginate(210, 100, 4, 6, boxes, 0, 169), original, 'do not split an overlapping line');
  assert.deepEqual(paginate(90, 100, 4, 6, boxes.slice(0, 8), 0, 64).starts, [0]);
});

test('a full-screen cover keeps the bottom margin off the next page', () => {
  assert.deepEqual(paginate(524, 500, 0, 24, [], 500), { starts: [0], padding: 0 });
  const lines = Array.from({ length: 25 }, (_, i) => ({ top: 500 + i * 20, height: 20 }));
  assert.deepEqual(paginate(1024, 500, 0, 24, lines, 500).starts, [0, 500, 960]);
});

test('changing viewport or typography never duplicates or cuts fractional-height lines', () => {
  for (const viewport of [231, 412.25, 601, 777]) {
    const top = 6, bottom = 11;
    let y = top;
    const boxes = Array.from({ length: 500 }, (_, i) => {
      const height = i % 7 === 0 ? 45.25 : 18.75;
      if (i % 5 === 0) y += 4;
      const box = { top: y, height };
      y += height;
      return box;
    });
    const { starts, padding } = paginate(y + bottom, viewport, top, bottom, boxes);
    assert.equal(starts.at(-1) + viewport, y + bottom + padding);
    for (const line of boxes) {
      const cuts = starts.slice(1).map(start => start + top);
      assert.ok(!cuts.some(cut => cut > line.top && cut < line.top + line.height));
    }
  }
  assert.deepEqual(paginate(500, 500, 0, 0, []).starts, [0]);
  assert.equal(paginate(950, 500, 0, 0, [{top: 0, height: 800}]).starts.length, 2);
});

test('Markdown heading jumps, duplicate headings, plain web addresses and contact links preserve offsets', () => {
  const { text, navigation } = readText(Buffer.from('[second](#go-now-1)\n\n# Go now!\n\n# Go now!\n\n[Contact](mailto:a@example.org)'), 'md');
  assert.deepEqual(navigation.links.map(link => link.href), ['#go-now-1', 'mailto:a@example.org']);
  assert.deepEqual(navigation.anchors, [['go-now', text.indexOf('Go now!')], ['go-now-1', text.lastIndexOf('Go now!')]]);
  assert.equal(resolveBookLink(navigation.links[0].href, '', [null]).index, 0);
  const txt = '📕 www.example.org, mailto:a@example.org tel:123.';
  const links = plainLinks(txt);
  assert.deepEqual(links.map(link => link.href), ['https://www.example.org', 'mailto:a@example.org', 'tel:123']);
  assert.equal(txt.slice(links[0].start, links[0].end), 'www.example.org');
});

test('search filters preserve UTF-16 jumps, match a later whole word and cannot hide an extended term', async () => {
  const chapters = [{chapter_index: 0}, {chapter_index: 1}];
  const lines = ['📕 cater cat\nÉCat caté\nCat', 'catalogue'];
  const search = createBookSearch(chapters, async i => lines[i]);
  let rows = [];
  const scan = (q, opts) => search(q, () => false, results => { rows = results; }, opts);
  await scan('cat', { wholeWords: true, matchCase: true });
  assert.deepEqual(rows.map(hit => hit.chapterOffset), [9]);
  await scan('cat', { wholeWords: true });
  assert.deepEqual(rows.map(hit => hit.match), ['cat', 'Cat']);
  await scan('catalogue', { wholeWords: true });
  assert.equal(rows[0].chapterIndex, 1);
  await scan('cat');
  assert.equal(rows.length, 4);
});

test('backspacing reuses complete results even when the chapter is too large to retain', async () => {
  let reads = 0;
  const search = createBookSearch([{chapter_index: 0}], async () => { reads++; return 'lantern' + 'x'.repeat(1100000); });
  let rows;
  for (const term of ['lan', 'lantern', 'lan']) await search(term, () => false, r => { rows = r; });
  assert.equal(reads, 2);
  assert.equal(rows[0].match, 'lan');
});

test('overlapping searches share the read and the canceled scan cannot publish', async () => {
  let resolve, count = 0, canceled = false;
  const search = createBookSearch([{chapter_index: 0}], () => new Promise(done => { resolve = done; count++; }));
  const first = search('one', () => canceled, () => assert.fail());
  canceled = true;
  let rows;
  const second = search('two', () => false, r => { rows = r; });
  resolve('one two');
  await Promise.all([first, second]);
  assert.equal(count, 1);
  assert.equal(rows[0].chapterOffset, 4);
});

test('screen direction, page style and loading scope are independent and accept old lazy preferences', () => {
  assert.equal(SettingDefaults[SettingKeys.motionStyle], 'slide');
  assert.equal(parseSetting(SettingKeys.motionStyle, '"fromLeft"'), 'slide');
  assert.equal(parseSetting(SettingKeys.motionStyle, '"up"'), 'up');
  assert.equal(SettingDefaults[SettingKeys.readerTransition], 'fade');
  assert.deepEqual(screenTransitions.map(([key]) => key), ['slide', 'up', 'fade', 'pop', 'none']);
  assert.deepEqual(readerTransitions.map(([key]) => key), ['fade', 'slide', 'turn', 'pop', 'none']);
  for (const key of [SettingKeys.motionStyle, SettingKeys.readerTransition]) {
    assert.equal(parseSetting(key, '"lazy"'), 'fade');
    assert.equal(parseSetting(key, '"slide"'), 'slide');
  }
  for (const area of ['main', 'reader']) {
    for (const choice of ['both', 'main', 'reader', 'none']) {
      assert.equal(animateLoading(choice, area, false), choice === area || choice === 'both');
      assert.equal(animateLoading(choice, area, true), false);
    }
  }
});

test('annotation previews publish early, reuse partial work and distinguish overlapping PDF offsets', async () => {
  const chapters = [0, 1].map(i => ({ chapter_index: i, start_offset: i }));
  const marks = [0, 0, 1].map((chapter_index, i) => ({
    id: String(i), chapter_index, start_offset: i === 1 ? 5 : 1, end_offset: i === 1 ? 8 : 4,
  }));
  const reads = [];
  const read = async i => { reads.push(i); return [' red sky', 'sun'][i]; };
  let cache = {};
  const load = cancelled => loadAnnotationPreviews(chapters, marks, cache, read, cancelled, next => { cache = next; });
  await load(() => !!cache[snippetKey(marks[0])]);
  assert.deepEqual(reads, [0]);
  assert.deepEqual(Object.values(cache), ['red', 'sky']);
  await load(() => false);
  await load(() => false);
  assert.deepEqual(reads, [0, 1]);
  assert.equal(cache[snippetKey(marks[2])], 'sun');
});

test('a failed preview does not hide other chapters or prevent retry on reopen', async () => {
  const chapters = [0, 1].map(i => ({ chapter_index: i, start_offset: i }));
  const marks = chapters.map(({ chapter_index: i }) => ({
    id: String(i), chapter_index: i, start_offset: i, end_offset: i + 1,
  }));
  let cache = {};
  const load = read => loadAnnotationPreviews(chapters, marks, cache, read, () => false, next => { cache = next; });
  await load(async i => { if (!i) throw Error('unavailable'); return 'B'; });
  assert.deepEqual(Object.values(cache), ['B']);
  await load(async i => { assert.equal(i, 0); return 'A'; });
  assert.equal(cache[snippetKey(marks[0])], 'A');
});
