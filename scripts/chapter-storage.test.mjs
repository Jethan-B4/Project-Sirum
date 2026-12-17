import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { packChapter, unpackChapter } from '../src/formats/chapterCompression.ts';
import { searchBook } from '../src/features/reader/searchBook.ts';

export const documentDirectory = 'file:///local/';
const dir = documentDirectory + 'books/aaaa-bbbb/chapters';
const files = new Map();
let interrupt = false;
export class File {
  constructor(...parts) { this.uri = parts.join('/'); }
  get exists() { return files.has(this.uri); }
  get size() { return files.get(this.uri).length; }
  async text() { return readAsStringAsync(this.uri); }
  async bytes() { return files.get(this.uri); }
  create() { files.set(this.uri, new Uint8Array()); }
  async write(bytes) { files.set(this.uri, bytes); }
  delete() { files.delete(this.uri); }
  async move(to) {
    if (interrupt) throw new Error('full');
    files.set(to.uri, await this.bytes());
    this.delete();
    this.uri = to.uri;
  }
}
export const writeAsStringAsync = async (uri, text) => files.set(uri, Buffer.from(text));
export const readAsStringAsync = async uri => files.get(uri).toString();
export const readDirectoryAsync = async () => [...files.keys()].map(f => f.slice(dir.length + 1));
export const deleteAsync = async uri => files.delete(uri);
registerHooks({ resolve(name, ctx, next) {
  if (name.startsWith('expo-file-system')) return { url: import.meta.url, shortCircuit: true };
  if (name === './chapterCompression') return next(name + '.ts', ctx);
  return next(name, ctx);
} });
const chapter = 'Book 📚, café, 青.\n'.repeat(950);
test('chapter compression preserves offsets, accepts plain imports and survives an interrupted replacement', async () => {
  const { readChapterFile, writeChapterFile, compactChapters } = await import('../src/formats/chapterStorage.ts');
  const plain = dir + '/0000.txt';
  const layout = dir + '/0000.presentation-v8.json';
  await writeAsStringAsync(plain, chapter);
  await writeAsStringAsync(dir + '/original.txt', chapter);
  await writeChapterFile(layout, JSON.stringify({chapter}));
  assert.equal(await readChapterFile(plain), chapter);
  assert.equal(JSON.parse(await readChapterFile(layout)).chapter, chapter);
  interrupt = true;
  await assert.rejects(compactChapters(dir), /full/);
  assert.equal(await readChapterFile(plain), chapter);
  interrupt = false;
  assert.ok(await compactChapters(dir) > 0);
  assert.equal(await readChapterFile(plain), chapter);
  assert.equal(await compactChapters(dir), 0);
  assert.ok(files.has(dir + '/original.txt'));
  assert.equal(packChapter('short'), undefined);
  assert.equal(packChapter('X'.repeat(1024 * 1024 + 1)), undefined);
  assert.throws(() => unpackChapter(new Uint8Array(2)));
});
test('search shows context across short lines while targeting the exact chapter offset', async () => {
  const prefix = 'start '.repeat(28) + '\n';
  let row;
  await searchBook([{chapter_index:0}], 'NEEDLE', async () => prefix + 'needle\n' + 'after '.repeat(60),
    () => false, hits => { row = hits[0]; });
  assert.equal(row.chapterOffset, prefix.length);
  assert.equal(row.match, 'needle');
  assert.ok(row.before.length > 40 && row.after.length > 150);
  assert.doesNotMatch(row.before + row.after, /\n/);
});
