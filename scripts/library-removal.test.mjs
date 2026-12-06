import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

// Substitute the native filesystem and repository boundary for this host test.
export const Paths = { document: 'private' };
export const documents = { async setRemoved() {} };
export class File {
  name = 'book.epub';
  uri = 'picked/book.epub';
  exists = true;
  hash = 'imported hash';
  async digest() { return this.hash; }
  delete() { this.exists = false; }
}
export class Directory {
  static async pickDirectoryAsync() { return new Directory(); }
  list() { return [original]; }
  get exists() { return privateCopyExists; }
  delete() { privateCopyExists = false; }
}

let original;
let privateCopyExists;
const book = { id: '25c5fe88-68d8-43af-b1b8-7d6aa70e5340', title: 'Book', content_hash: 'imported hash' };
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'expo-file-system' || specifier === '@/db/repositories/documents') {
      return { url: import.meta.url, shortCircuit: true };
    }
    return next(specifier, context);
  },
});
let removeDeviceFiles;
test.before(async () => {
  try {
    ({ removeDeviceFiles } = await import('../src/features/library/removeFiles.ts'));
  } finally {
    hooks.deregister();
  }
});

test.beforeEach(() => { original = new File(); privateCopyExists = true; });

test('a failed library removal preserves both files for the same retry', async t => {
  const commit = t.mock.method(documents, 'setRemoved');
  commit.mock.mockImplementationOnce(async () => { throw new Error('Commit failed'); });
  const failure = await removeDeviceFiles([book], true);
  assert.deepEqual(failure.removed, []);
  assert.match(failure.errors.join(' '), /Commit failed/);
  assert.ok(original.exists && privateCopyExists);
  assert.deepEqual(await removeDeviceFiles([book], true), { removed: [book.id], errors: [] });
  assert.equal(original.exists, false);
  assert.equal(privateCopyExists, false);
});

test('a file replaced during commit survives cleanup', async t => {
  t.mock.method(documents, 'setRemoved', async () => { original.hash = 'replacement hash'; });
  const result = await removeDeviceFiles([book], true);
  assert.deepEqual(result.removed, [book.id]);
  assert.match(result.errors.join(' '), /chosen folder/);
  assert.ok(original.exists);
  assert.equal(privateCopyExists, false);
});
