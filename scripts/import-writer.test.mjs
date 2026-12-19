import assert from 'node:assert/strict';
import test from 'node:test';
import { commitImport, queueImportWrite } from '../src/features/library/importWriter.ts';

test('an import log write cannot overlap a book transaction or its retry', async () => {
  const events = [];
  let attempts = 0;
  await Promise.all([
    queueImportWrite(async () => {
      events.push('log');
      await Promise.resolve();
      events.push('pruned');
    }),
    commitImport(async () => {
      events.push('book');
      if (++attempts === 1) throw new Error('Error code 5: database is locked');
    }),
    queueImportWrite(async () => events.push('next log')),
  ]);
  assert.deepEqual(events, ['log', 'pruned', 'book', 'book', 'next log']);
});

test('persistent locks and non-lock failures release the queue', async () => {
  let attempts = 0;
  await assert.rejects(commitImport(async () => {
    attempts++;
    throw new Error('SQLITE_BUSY');
  }), /SQLITE_BUSY/);
  assert.equal(attempts, 4);
  await assert.rejects(commitImport(async () => {
    attempts++;
    throw new Error('UNIQUE constraint failed');
  }), /UNIQUE/);
  assert.equal(attempts, 5);
  assert.equal(await queueImportWrite(async () => 42), 42);
});
