import assert from 'node:assert/strict';
import test from 'node:test';
import { categoryPages } from '../src/features/library/categoryPages.ts';
import { bookFile, toggleScanFormat } from '../src/features/library/bookFormats.ts';

test('scan checkboxes keep format order and retain the last check until cleared', () => {
  const pdf = toggleScanFormat([], 'pdf');
  const formats = toggleScanFormat(pdf, 'epub');
  assert.deepEqual(formats, ['epub', 'pdf']);
  assert.deepEqual(toggleScanFormat(formats, 'epub'), ['pdf']);
  assert.deepEqual(toggleScanFormat(pdf, 'pdf'), []);
  assert.deepEqual(toggleScanFormat(toggleScanFormat(formats, 'txt'), 'md'), ['epub', 'txt', 'pdf', 'md']);
});

test('category previews share entries, apply manual ordering and omit hidden books', () => {
  const list = [{ id: 'a' }, { id: 'b' }];
  const pages = categoryPages(list, ['b','c','a'], [
    { document_id: 'a', category_id: '1' }, { document_id: 'b', category_id: '1' },
    { document_id: 'c', category_id: '1' }, { document_id: 'a', category_id: '2' },
  ]);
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
