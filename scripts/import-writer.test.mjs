import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { commitImport, queueImportWrite } from '../src/features/library/importWriter.ts';

let db;
export const getDb = () => ({
  getFirstAsync: (sql, ...values) => db.prepare(sql).get(...values),
});

test('reimport detects a missing, partial or misnumbered chapter index', async () => {
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === '../client' && context.parentURL?.endsWith('/repositories/chapters.ts')) {
        return { url: import.meta.url, shortCircuit: true };
      }
      return next(specifier, context);
    },
  });
  db = new DatabaseSync(':memory:');
  try {
    const { chapters } = await import('../src/db/repositories/chapters.ts');
    db.exec(`CREATE TABLE document_chapters (document_id TEXT, chapter_index INTEGER,
      PRIMARY KEY (document_id, chapter_index))`);
    assert.equal(await chapters.hasCompleteIndex('a', 0), false);
    assert.equal(await chapters.hasCompleteIndex('a', 3), false);
    db.exec("INSERT INTO document_chapters VALUES ('a',0),('a',2),('b',1)");
    assert.equal(await chapters.hasCompleteIndex('a', 3), false);
    db.exec("INSERT INTO document_chapters VALUES ('a',3)");
    assert.equal(await chapters.hasCompleteIndex('a', 3), false);
    db.exec("UPDATE document_chapters SET chapter_index=1 WHERE chapter_index=3");
    assert.equal(await chapters.hasCompleteIndex('a', 3), true);
  } finally {
    hooks.deregister();
    db.close();
  }
});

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
