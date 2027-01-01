import assert from 'node:assert/strict';
import test from 'node:test';
import { categoryPages, createLibraryBrowse, indexMemberships } from '../src/features/library/categoryPages.ts';
import { bookFile, toggleScanFormat } from '../src/features/library/bookFormats.ts';

test('scan checkboxes keep format order and retain the last check until cleared', () => {
  const pdf = toggleScanFormat([], 'pdf');
  const formats = toggleScanFormat(pdf, 'epub');
  assert.deepEqual(formats, ['epub', 'pdf']);
  assert.deepEqual(toggleScanFormat(formats, 'epub'), ['pdf']);
  assert.deepEqual(toggleScanFormat(pdf, 'pdf'), []);
  assert.deepEqual(toggleScanFormat(toggleScanFormat(formats, 'txt'), 'md'), ['epub', 'txt', 'pdf', 'md']);
});

test('Library searches reuse category metadata and full ordering until a refresh', async () => {
  const rows = [{ id: '1' }, { id: '2' }];
  let calls = 0;
  const browse = createLibraryBrowse({
    list: async ({ search }) => { calls++; return search ? rows.slice(1) : rows; },
    listOrderIds: async () => { calls++; return rows; },
  }, {
    list: async () => { calls++; return [{ id: 'all' }]; },
    memberships: async () => { calls++; return []; },
  }, { orderMode: 'recent' });
  const first = await browse.read({});
  const [a, b] = await Promise.all([browse.read({ search: 'x' }), browse.read({ search: 'xy' })]);
  assert.equal(calls, 5);
  assert.equal(a.order, first.order);
  assert.equal(b.memberships, first.memberships);
  assert.deepEqual(b.rows, [rows[1]]);
  browse.reset();
  const refreshed = await browse.read({ search: 'x' });
  assert.equal(calls, 9);
  assert.notEqual(refreshed.tabs, first.tabs);
  assert.deepEqual(refreshed.order, rows);
});

test('category previews share entries, apply manual ordering and omit hidden books', () => {
  const list = [{ id: 'a' }, { id: 'b' }];
  const pages = categoryPages(list, ['b','c','a'], indexMemberships([
    { document_id: 'a', category_id: '1' }, { document_id: 'b', category_id: '1' },
    { document_id: 'c', category_id: '1' }, { document_id: 'a', category_id: '2' },
  ]));
  assert.deepEqual(pages.get('all'), [list[1], list[0]]);
  assert.deepEqual(pages.get('1'), pages.get('all'));
  assert.equal(pages.get('2')[0], list[0]);
});

test('picker and Open with prefer known extensions and fall back to supported MIME types', () => {
  assert.deepEqual(bookFile('Story.MD', 'text/plain'), { name: 'Story.MD', ext: 'md' });
  assert.equal(bookFile('Diary', 'text/x-markdown').name, 'Diary.md');
  assert.equal(bookFile('Story','application/epub+zip').name, 'Story.epub');
  assert.equal(bookFile('Manual','application/pdf').name, 'Manual.pdf');
  assert.equal(bookFile('Poem','text/plain; charset=UTF-8').name, 'Poem.txt');
  assert.equal(bookFile('Unknown','application/octet-stream').ext, undefined);
});
