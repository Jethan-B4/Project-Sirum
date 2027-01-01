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

test('v1.9.1 data survives the completion-tag upgrade without changing history or offsets', async () => {
  const { migrations } = await import('../src/db/migrations/index.ts');
  const old = new DatabaseSync(':memory:');
  try {
    old.exec('PRAGMA foreign_keys = ON');
    for (const migration of migrations.filter(m => m.version <= 6)) old.exec(migration.sql);
    old.exec(`
      PRAGMA user_version = 6;
      INSERT INTO documents(id,title,content_hash,local_uri,created_at,updated_at,history_hidden_at)
        VALUES ('book','Before upgrade','hash','content://books/file','2026','2026','2026');
      INSERT INTO reading_progress(document_id,char_offset,percent,last_read_at,created_at,updated_at)
        VALUES ('book',412,0.5,'2026','2026','2026');
      INSERT INTO highlights(id,document_id,start_offset,end_offset,note,created_at,updated_at)
        VALUES ('note','book',410,415,'Keep this note','2026','2026');
      INSERT INTO bookmarks(id,document_id,char_offset,created_at,updated_at)
        VALUES ('mark','book',401,'2026','2026');
      INSERT INTO library_categories VALUES ('group','Research',0);
      INSERT INTO category_books VALUES ('group','book');
      INSERT INTO settings(key,value,updated_at) VALUES ('device.navMode','"side"','2026');
    `);
    const read = () => old.prepare(`
      SELECT d.local_uri, d.history_hidden_at, p.char_offset, p.percent, h.note,
             b.char_offset AS bookmark, c.category_id, s.value
        FROM documents d JOIN reading_progress p ON p.document_id=d.id
        JOIN highlights h ON h.document_id=d.id JOIN bookmarks b ON b.document_id=d.id
        JOIN category_books c ON c.document_id=d.id JOIN settings s ON s.key='device.navMode'
    `).get();
    const before = read();
    assert.equal(before.char_offset, 412);
    for (const { version, sql } of migrations.filter(m => m.version > 6)) {
      old.exec(`BEGIN; ${sql} PRAGMA user_version = ${version}; COMMIT;`);
    }
    assert.deepEqual(read(), before);
    assert.equal(old.prepare('SELECT completion_tag FROM documents').get().completion_tag, null);
    assert.throws(() => old.exec("UPDATE documents SET completion_tag='other'"), /CHECK/);
    assert.deepEqual(old.prepare('PRAGMA foreign_key_check').all(), []);
    assert.equal(old.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  } finally { old.close(); }
});

test('launcher limits unpinned results and keeps distant placement candidates available', async () => {
  const { documents } = await import('../src/db/repositories/documents.ts');
  const { applyLibraryPlacements } = await import('../src/features/library/manualOrder.ts');
  sqlite.exec('SAVEPOINT launcher');
  try {
    for (const id of ['z1','z2','z3','z4','z5']) {
      sqlite.prepare('INSERT INTO documents(id,title,content_hash,created_at,updated_at) VALUES (?,?,?,?,?)')
        .run(id,id,id,'2026','2026');
    }
    sqlite.exec("UPDATE documents SET deleted_at='2026' WHERE id='z2'");
    const sort = { orderMode: 'fixed', sort: 'title', sortDirection: 'asc' };
    const ids = rows => rows.map(row => row.id);
    assert.deepEqual(ids(await documents.listLauncherRows(sort, false)), ['z1','z3','z4']);
    const all = await documents.listLauncherRows(sort, true);
    assert.deepEqual(ids(await documents.listOrderIds(sort)), ids(all));
    assert.deepEqual(applyLibraryPlacements(ids(all), [{ id: 'z5', slot: 0 }]).slice(0, 3), ['z5','z1','z3']);
  } finally { sqlite.exec('ROLLBACK TO launcher; RELEASE launcher'); }
});

test('category removal, history hiding and reading-data erasure preserve their distinct scopes', async () => {
  const { documents, isFinished } = await import('../src/db/repositories/documents.ts');
  const { progress } = await import('../src/db/repositories/progress.ts');
  const { categories } = await import('../src/db/repositories/categories.ts');
  sqlite.exec(`
    INSERT INTO documents (id, title, content_hash, local_uri, created_at, updated_at)
      VALUES ('a','Example','hash','file:///book.epub','2020','2020');
    INSERT INTO document_chapters(document_id,chapter_index,start_offset,char_count) VALUES ('a',0,0,16);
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
  assert.equal((await progress.get('a')).percent, 1);
  assert.equal(isFinished((await documents.listHistory())[0]), true);
  await categories.removeBooks('one', ['a']);
  assert.equal((await categories.books('one'))[0].included, 0);
  assert.equal((await categories.books('two'))[0].included, 1);
  await documents.clearHistory(['a'], false);
  assert.deepEqual(await documents.listHistory(), []);
  assert.equal((await progress.get('a')).char_offset, 16);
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

test('completion moves to the actual endpoints without inventing visits or disturbing notes', async () => {
  const { documents, isFinished } = await import('../src/db/repositories/documents.ts');
  const { progress } = await import('../src/db/repositories/progress.ts');
  sqlite.exec(`INSERT INTO documents(id,title,content_hash,created_at,updated_at)
    VALUES ('c','Unopened','ccc','2026','2026'),('d','Complete','ddd','2026','2026');
    INSERT INTO document_chapters(document_id,chapter_index,start_offset,char_count)
      VALUES ('c',0,0,200),('c',1,200,21),('d',0,0,200),('d',1,200,21)`);
  await progress.upsert('d', { charOffset: 221, chapterIndex: 1, chapterCharOffset: 21, percent: 1 });
  const pair = async () => (await documents.list()).filter(book => ['c','d'].includes(book.id));
  assert.equal((await pair()).filter(isFinished).length, 1);
  assert.equal(await documents.markFinished(await pair(), true), 1);
  assert.equal(await documents.markFinished(await pair(), true), 0);
  assert.equal((await documents.listHistory()).some(book => book.id === 'c'), false);
  const end = await progress.get('c');
  assert.deepEqual([end.char_offset, end.chapter_index, end.chapter_char_offset, end.percent], [221, 1, 21, 1]);
  assert.equal(await documents.markFinished(await pair(), false), 2);
  assert.equal((await pair()).some(isFinished), false);
  const start = await progress.get('d');
  assert.deepEqual([start.char_offset, start.chapter_index, start.chapter_char_offset, start.percent], [0, 0, 0, 0]);
  assert.equal(await documents.markFinished(await pair(), false), 0);
  assert.equal((await documents.listHistory()).some(book => book.id === 'c'), false);
  await progress.upsert('d', { charOffset: 87, chapterIndex: 0, chapterCharOffset: 87, percent: .4 }, true);
  assert.equal((await pair()).find(book => book.id === 'd').completion_tag, null);
  assert.equal((await documents.list({ status: ['inProgress'] })).some(book => book.id === 'd'), true);
  assert.equal((await progress.get('c')).percent, 0);
  assert.ok((await documents.list({ status: ['unread'] })).some(book => book.id === 'c'));
});

test('PDF completion uses page indexes and profile totals ignore deleted books and notes', async () => {
  const { documents } = await import('../src/db/repositories/documents.ts');
  const { progress } = await import('../src/db/repositories/progress.ts');
  const before = await documents.readingStats();
  sqlite.exec(`
    INSERT INTO documents(id,title,format,content_hash,created_at,updated_at)
      VALUES ('pdf','Preview','pdf','pdfhash','2026','2026');
    INSERT INTO document_chapters(document_id,chapter_index,start_offset,char_count)
      VALUES ('pdf',0,0,1),('pdf',1,1,1);
    INSERT INTO highlights (id,document_id,start_offset,end_offset,note,created_at,updated_at)
      VALUES ('pdfnote','pdf',1,3,'Saved','2026','2026'),('empty','pdf',3,5,'  ','2026','2026');
    INSERT INTO bookmarks(id,document_id,char_offset,created_at,updated_at) VALUES ('page','pdf',1,'2026','2026');
  `);
  const pdf = () => documents.list({ formats: ['pdf'] });
  await documents.markFinished(await pdf(), true);
  const end = await progress.get('pdf');
  assert.deepEqual([end.char_offset, end.chapter_index, end.chapter_char_offset, end.percent], [1, 1, 0, 1]);
  const after = await documents.readingStats();
  assert.equal(after.total, before.total + 1);
  assert.equal(after.finished, before.finished + 1);
  assert.equal(after.notes, before.notes + 1);
  assert.equal(after.highlights, before.highlights + 2);
  assert.equal(after.bookmarks, before.bookmarks + 1);
  const listed = async metric => (await documents.profileBooks(metric)).filter(row => row.id === 'pdf');
  for (const metric of ['all', 'finished', 'pdf', 'bookmarks', 'notes', 'highlights']) {
    const rows = await listed(metric);
    assert.equal(rows.length, 1);
    assert.deepEqual([rows[0].bookmarks, rows[0].highlights, rows[0].notes], [1, 2, 1]);
  }
  for (const metric of ['epub', 'unread', 'reading']) assert.deepEqual(await listed(metric), []);
  sqlite.exec("UPDATE highlights SET deleted_at='2027' WHERE id='pdfnote'");
  assert.deepEqual(await listed('notes'), []);
  assert.equal((await listed('highlights'))[0].highlights, 1);
  await documents.markFinished(await pdf(), false);
  assert.equal((await progress.get('pdf')).chapter_index, 0);
  assert.equal((await listed('unread')).length, 1);
  await documents.setRemoved(['pdf'], true);
  assert.deepEqual(await listed('all'), []);
  assert.deepEqual(await documents.readingStats(), before);
});

test('select all completion handles multiple batches and a book removed during confirmation', async () => {
  const { documents } = await import('../src/db/repositories/documents.ts');
  sqlite.exec(`WITH RECURSIVE seq(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM seq WHERE i<302)
    INSERT INTO documents(id,title,content_hash,created_at,updated_at)
      SELECT 'qa-'||i,'Group '||i,'qa-'||i,'2026','2026' FROM seq;
    INSERT INTO document_chapters(document_id,chapter_index,start_offset,char_count)
      SELECT id,0,0,99 FROM documents WHERE id LIKE 'qa-%'`);
  const books = await documents.list({ search: 'Group ' });
  await documents.setRemoved([books[0].id], true);
  assert.equal(await documents.markFinished(books, true), 301);
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM reading_progress WHERE document_id LIKE 'qa-%' AND percent=1 AND char_offset=99").get().n, 301);
  assert.equal((await documents.listHistory()).some(book => book.id.startsWith('qa-')), false);
});
