import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

// Exercise the repository SQL against the shipped migrations without a native bridge.
const sqlite = new DatabaseSync(':memory:');
export const uuid = randomUUID;
export const getDb = () => ({
  getAllAsync: (sql, ...params) => sqlite.prepare(sql).all(...params.flat()),
  getFirstAsync: (sql, ...params) => sqlite.prepare(sql).get(...params.flat()) ?? null,
  runAsync: (sql, ...params) => sqlite.prepare(sql).run(...params.flat()),
  async withExclusiveTransactionAsync(write) {
    sqlite.exec('BEGIN');
    try {
      await write(getDb());
      sqlite.exec('COMMIT');
    } catch (err) {
      sqlite.exec('ROLLBACK');
      throw err;
    }
  },
});
const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '../client' || specifier === '@/lib/uuid') {
      return { url: import.meta.url, shortCircuit: true };
    }
    if (specifier.startsWith('.') && !specifier.endsWith('.ts')) {
      return next(specifier + '.ts', context);
    }
    return next(specifier, context);
  },
});

test.before(async () => {
  const { migrations } = await import('../src/db/migrations/index.ts');
  sqlite.exec('PRAGMA foreign_keys=ON');
  for (const migration of migrations) sqlite.exec(migration.sql);
});
test.after(() => { hook.deregister(); sqlite.close(); });

test('category removal, history hiding and reading-data erasure preserve their distinct scopes', async () => {
  const { documents, isFinished } = await import('../src/db/repositories/documents.ts');
  const { progress } = await import('../src/db/repositories/progress.ts');
  const { categories } = await import('../src/db/repositories/categories.ts');
  sqlite.exec(`
    INSERT INTO documents (id, title, content_hash, local_uri, created_at, updated_at)
      VALUES ('a','Example','hash','file:///book.epub','2020','2020');
    INSERT INTO library_categories VALUES ('one','First',1),('two','Second',2);
    INSERT INTO category_books VALUES ('one','a'),('two','a');
    INSERT INTO bookmarks (id,document_id,char_offset,created_at,updated_at) VALUES ('b','a',4,'2020','2020');
    INSERT INTO highlights (id,document_id,start_offset,end_offset,note,created_at,updated_at)
      VALUES ('h','a',2,4,'My note','2020','2020');
    INSERT INTO reading_progress (document_id,char_offset,percent,last_read_at,created_at,updated_at)
      VALUES ('a',4,.25,'2020','2020','2020');
  `);
  assert.equal((await categories.memberships()).length, 2);
  const [book] = await documents.list();
  assert.equal(isFinished(book), false);
  assert.equal(await documents.markFinished([book], true), 1);
  assert.equal((await documents.list({ status: ['finished'] }))[0].id, 'a');
  assert.equal((await documents.list({ status: ['inProgress'] })).length, 0);
  assert.equal((await progress.get('a')).percent, .25);
  assert.equal(isFinished((await documents.listHistory())[0]), true);
  await categories.removeBooks('one', ['a']);
  assert.equal((await categories.books('one'))[0].included, 0);
  assert.equal((await categories.books('two'))[0].included, 1);
  await documents.clearHistory(['a'], false);
  assert.deepEqual(await documents.listHistory(), []);
  assert.equal((await progress.get('a')).char_offset, 4);
  assert.equal(sqlite.prepare('SELECT note FROM highlights WHERE deleted_at IS NULL').get().note, 'My note');
  assert.equal(sqlite.prepare('SELECT id FROM bookmarks WHERE deleted_at IS NULL').get().id, 'b');
  await progress.upsert('a', { charOffset: 6, chapterIndex: 0, chapterCharOffset: 6, percent: .4 });
  assert.equal((await documents.listHistory())[0].id, 'a');
  await documents.clearHistory(['a'], true);
  assert.deepEqual(await documents.listHistory(), []);
  assert.equal(await progress.get('a'), null);
  assert.equal((await documents.list({ status: ['unread'] }))[0].completion_tag, null);
  for (const table of ['highlights', 'bookmarks']) {
    assert.ok(sqlite.prepare('SELECT deleted_at FROM ' + table).get().deleted_at);
  }
  assert.equal((await documents.list())[0].local_uri, 'file:///book.epub');
  assert.equal((await categories.books('two'))[0].included, 1);
});

test('mixed completion tags respect actual progress, preserve offsets and do not invent visits', async () => {
  const { documents, isFinished } = await import('../src/db/repositories/documents.ts');
  const { progress } = await import('../src/db/repositories/progress.ts');
  sqlite.exec(`INSERT INTO documents(id,title,content_hash,created_at,updated_at)
    VALUES ('c','Unopened','ccc','2026','2026'),('d','Complete','ddd','2026','2026')`);
  await progress.upsert('d', { charOffset: 221, chapterIndex: 1, chapterCharOffset: 21, percent: 1 });
  const pair = async () => (await documents.list()).filter(book => ['c','d'].includes(book.id));
  assert.equal((await pair()).filter(isFinished).length, 1);
  assert.equal(await documents.markFinished(await pair(), true), 1);
  assert.equal(await documents.markFinished(await pair(), true), 0);
  assert.equal((await documents.listHistory()).some(book => book.id === 'c'), false);
  assert.equal(await documents.markFinished(await pair(), false), 2);
  assert.equal((await pair()).some(isFinished), false);
  assert.equal((await progress.get('d')).char_offset, 221);
  assert.equal((await progress.get('d')).percent, 1);
  assert.equal((await documents.list({ status: ['inProgress'] })).some(book => book.id === 'd'), true);
  assert.equal((await documents.list({ status: ['unread'] })).some(book => book.id === 'c'), true);
});
