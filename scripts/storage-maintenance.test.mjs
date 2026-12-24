import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

let marker = null;
let trims = 0;
let clears = 0;
let success = false;
export default {
  async getItem() { return marker; },
  async setItem(_, value) { marker = value; },
};
export const Image = { async clearDiskCache() { clears++; return success; } };
export const requireOptionalNativeModule = () => ({ async trimTemporaryFiles() { trims++; } });
export const Paths = { cache: 'cache' };
export const startActivityAsync = () => {};
let cached;
let transfer;
export class File {
  get exists() { return !!cached; }
  get size() { return cached.size; }
  async digest() { return cached.hash; }
  delete() { cached = null; }
  static async downloadFileAsync() {
    cached = transfer;
    if (transfer.interrupted) throw new Error('interrupted');
  }
}
registerHooks({ resolve(name, ctx, next) {
  if (['expo', 'expo-image', 'expo-file-system', 'expo-intent-launcher', '@react-native-async-storage/async-storage'].includes(name)) {
    return { url: import.meta.url, shortCircuit: true };
  }
  return next(name, ctx);
} });

test('startup retries a failed image cache migration and manual clearing still works afterward', async () => {
  const { trimTemporaryFiles } = await import('../src/features/settings/storageMaintenance.ts');
  assert.equal(await trimTemporaryFiles(), false);
  assert.equal(marker, null);
  success = true;
  assert.equal(await trimTemporaryFiles(), true);
  assert.equal(await trimTemporaryFiles(), true);
  assert.equal(clears, 2);
  assert.equal(await trimTemporaryFiles(true), true);
  assert.equal(clears, 3);
  assert.equal(trims, 4);
});

test('private book totals sort by disk use and separate recoverable copies from active titles', async () => {
  const { summarizeBooks } = await import('../src/features/settings/storageMaintenance.ts');
  const rows = [
    { id: 'a', deleted_at: null, size_bytes: 30 },
    { id: 'b', deleted_at: null, size_bytes: 8 },
    { id: 'c', deleted_at: 'removed', size_bytes: 100 },
    { id: 'd', deleted_at: null, size_bytes: 10 },
  ];
  const { books, retained } = summarizeBooks(rows, { bookBytes: { a: 40, b: 90, c: 120 } });
  assert.equal(retained, 120);
  assert.deepEqual(books.map(b => [b.id, b.bytes]), [['b', 90], ['a', 40], ['d', null]]);
  assert.deepEqual(summarizeBooks(rows).books.map(b => b.bytes), [30, 10, 8]);
});

test('only older imports and recoverable extractions need the storage check after upgrading', async () => {
  const { summarizeBooks } = await import('../src/features/settings/storageMaintenance.ts');
  const rows = ['/chapters', '/chapters', '/spine', '/source', null].map((text_dir, index) => ({
    id: String(index), deleted_at: index === 1 ? 'removed' : null, size_bytes: null, text_dir,
  }));
  assert.equal(summarizeBooks(rows).olderImports, 2);
  assert.equal(summarizeBooks(rows.slice(2)).olderImports, 0);
});

test('interrupted or invalid APKs are discarded and a verified download can be reused', async () => {
  const { verifiedApkFile } = await import('../src/features/updates/androidInstaller.ts');
  const download = () => verifiedApkFile({ size: 50, digest: 'ok' }, 'sirum-update.apk', () => {});
  transfer = { size: 20, interrupted: true };
  await assert.rejects(download(), /interrupted/);
  assert.equal(cached, null);
  transfer = { size: 50, hash: 'corrupt' };
  await assert.rejects(download(), /invalid APK/);
  assert.equal(cached, null);
  transfer = { size: 50, hash: 'ok' };
  await download();
  transfer = { interrupted: true };
  await download();
  assert.equal(cached.hash, 'ok');
});

test('the chart uses non-overlapping storage categories, even if cache stats lag', async () => {
  const { storageBreakdown } = await import('../src/features/settings/storageMaintenance.ts');
  assert.deepEqual(storageBreakdown({ app: 80, data: 23, cache: 8 }), { total: 103, app: 80, user: 15, cache: 8 });
  assert.deepEqual(storageBreakdown({ app: 0, data: 0, cache: 9 }), { total: 0, app: 0, user: 0, cache: 0 });
});

test('widget metadata is bounded and only includes public book fields', async () => {
  const { launcherBook } = await import('../src/features/library/launcherBook.ts');
  const book = { id: 'abc', title: '  Title ', format: 'epub', author: 'Author', percent: 0.4,
    local_uri: 'private', cover_uri: 'file:///cover.png', notes: 'private' };
  assert.deepEqual(launcherBook(book), { id: 'abc', title: 'Title', cover: 'file:///cover.png', details: '40% \u00b7 EPUB \u00b7 Author' });
  const empty = launcherBook({ ...book, author: null, title: '', percent: null, cover_uri: null });
  assert.deepEqual(empty, { id: 'abc', title: 'Untitled', cover: '', details: 'EPUB' });
  assert.equal(launcherBook({ ...book, title: 'A'.repeat(240) }).title.length, 160);
});
