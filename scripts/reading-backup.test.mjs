import { combineReadingData } from '../src/features/backup/syncMerge.ts';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync } from 'node:fs';
import test from 'node:test';
import { mergeSnapshot, parseSnapshot, snapshot } from '../src/features/backup/snapshot.ts';

const migrations = new URL('../src/db/migrations/', import.meta.url);
async function library(bookId) {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON');
  for (const file of readdirSync(migrations).filter(n => /^\d.*\.ts$/.test(n)).sort()) {
    db.exec((await import(new URL(file, migrations))).sql);
  }
  db.prepare('INSERT INTO documents(id,title,content_hash,created_at,updated_at) VALUES (?,?,?,?,?)')
    .run(bookId,'Test book','a'.repeat(64),'2026','2026');
  return { db,
    getAllAsync: (sql, ...args) => db.prepare(sql).all(...args.flat()),
    getFirstAsync: (sql, ...args) => db.prepare(sql).get(...args.flat()),
    runAsync: (sql, ...args) => db.prepare(sql).run(...args.flat()),
  };
}

test('reading backup matches reimported books and merges the same backup twice', async () => {
  const source = await library('original');
  const target = await library('reimported');
  try {
    source.db.exec(`INSERT INTO reading_progress(document_id,char_offset,percent,last_read_at,created_at,updated_at)
      VALUES ('original',11,0.11,'2026','2026','2026');
      INSERT INTO bookmarks(id,document_id,char_offset,label,created_at,updated_at) VALUES ('mark','original',11,'My place','2026','2026');
      INSERT INTO highlights(id,document_id,start_offset,end_offset,note,created_at,updated_at) VALUES ('hl','original',11,15,'My note','2026','2026');
      INSERT INTO library_categories VALUES ('category','Travel',0);
      INSERT INTO category_books VALUES ('category','original');
      INSERT INTO settings(key,value,updated_at) VALUES ('reader.book.original','{"size":125}','2026'),('device.theme','"sepia"','2026');
      INSERT INTO sync_state VALUES ('user_id','private-account');
      INSERT INTO import_log VALUES ('log','filename','secret-uri','failed',NULL,'2026');`);
    const raw = JSON.stringify(await snapshot(source));
    assert.doesNotMatch(raw, /private-account|secret-uri/);
    const saved = parseSnapshot(raw);
    for (let i=0; i<2; i++) {
      assert.deepEqual(await mergeSnapshot(target, saved, () => 'newCategory'), { matched: 1, missing: 0 });
    }
    assert.equal(target.getFirstAsync('SELECT percent FROM reading_progress WHERE document_id=?','reimported').percent, 0.11);
    assert.equal(target.getFirstAsync('SELECT label FROM bookmarks').label, 'My place');
    assert.equal(target.getFirstAsync('SELECT note FROM highlights').note, 'My note');
    assert.equal(target.getFirstAsync('SELECT count(*) AS total FROM category_books').total, 1);
    assert.equal(target.getFirstAsync('SELECT value FROM settings WHERE key=?','reader.book.reimported').value, '{"size":125}');
    assert.equal(target.getFirstAsync('SELECT dirty FROM settings WHERE key=?','device.theme').dirty, 0);
    // A permanently removed book can leave tombstoned annotations under its former ID.
    target.db.exec("UPDATE documents SET deleted_at='2026' WHERE id='reimported'; UPDATE bookmarks SET deleted_at='2026'; UPDATE highlights SET deleted_at='2026'");
    target.runAsync('INSERT INTO documents(id,title,content_hash,created_at,updated_at) VALUES (?,?,?,?,?)',
      'new-copy', 'Test book', 'a'.repeat(64), '2026', '2026');
    await mergeSnapshot(target, saved, () => 'unused');
    assert.equal(target.getFirstAsync('SELECT document_id FROM bookmarks WHERE deleted_at IS NULL').document_id, 'new-copy');
    assert.equal(target.getFirstAsync('SELECT document_id FROM highlights WHERE deleted_at IS NULL').document_id, 'new-copy');
    target.db.exec("UPDATE documents SET content_hash='different'");
    assert.deepEqual(await mergeSnapshot(target, saved, () => 'unused'), { matched: 0, missing: 1 });
  } finally { source.db.close(); target.db.close(); }
});

test('loading and screen choices stay in folder backups and legacy lazy transitions still restore', async () => {
  const tx = await library('original');
  try {
    tx.db.exec(`INSERT INTO settings(key,value,updated_at) VALUES
      ('device.motionStyle','"fromLeft"','2026'),('device.loadingAnimation','"reader"','2026'),
      ('device.personalTheme','{"look":"nature","photo":{"file":"wallpaper-123.jpg"}}','2026'),
      ('device.avatar.guest','{"file":"avatar-456.jpg"}','2026'),
      ('device.avatar.account-id','{"file":"avatar-789.jpg"}','2026'),
      ('reader.transition','"lazy"','2026')`);
    const backup = await snapshot(tx);
    assert.equal(backup.preferences.length, 3);
    assert.deepEqual((await snapshot(tx, true)).preferences.map(p => p.key), ['reader.transition']);
    const change = (key, value) => parseSnapshot(JSON.stringify({ ...backup, preferences: [{ key, value: JSON.stringify(value) }] }));
    assert.doesNotThrow(() => change('device.motionStyle', 'lazy'));
    assert.throws(() => change('reader.transition', 'fromLeft'));
    assert.doesNotThrow(() => change('reader.transition', 'turn'));
    assert.doesNotThrow(() => change('reader.popupNotes', false));
    assert.throws(() => change('reader.popupNotes', 'true'));
    assert.throws(() => change('device.loadingAnimation', 'lazy'));
    assert.throws(() => change('device.avatar.guest', { file: 'avatar-123.jpg' }));
    assert.throws(() => change('device.personalTheme', { look: 'nature' }));
  } finally { tx.db.close(); }
});

test('invalid reading data and unusable preferences are rejected before restore', async () => {
  const source = await library('original');
  try {
    const backup = await snapshot(source);
    for (const changed of [
      {version: 2}, {memberships: [{document_id:'missing',category_id:'absent'}]},
      {preferences: [{key:'device.theme',value:'"unknown"'}]}, {bookmarks: [{}]},
      {preferences: [{key:'reader.book.original',value:'{"size":"large"}'}]},
      {preferences: [{key:'reader.style',value:'{"size":0}'}]},
      {preferences: [{key:'reader.book.original',value:'{"size":201}'}]},
      {preferences: [{key:'reader.style',value:'{"flow":"unknown"}'}]},
      {preferences: [{key:'reader.style',value:'{"lh":-2}'}]},
    ]) assert.throws(() => parseSnapshot(JSON.stringify({...backup,...changed})));
    for (const size of [18, 60, 200]) {
      const preferences = [{key:'reader.style',value:JSON.stringify({size})}];
      assert.doesNotThrow(() => parseSnapshot(JSON.stringify({...backup,preferences})));
    }
  } finally { source.db.close(); }
});

test('sync remaps IDs, keeps newer progress and edits, leaves device settings out and retains unmatched books', async () => {
  const a = await library('phone');
  const b = await library('tablet');
  try {
    for (const [tx, id, date, offset] of [[a,'phone','2026-01-03',8],[b,'tablet','2026-01-01',20]]) {
      tx.db.exec(`INSERT INTO reading_progress(document_id,char_offset,percent,last_read_at,created_at,updated_at)
        VALUES ('${id}',${offset},0.05,'${date}','${date}','${date}');
        INSERT INTO highlights(id,document_id,start_offset,end_offset,note,created_at,updated_at)
          VALUES ('shared','${id}',1,3,'${id}','${date}','${date}');
        INSERT INTO library_categories VALUES ('${id}', 'Travel',0);
        INSERT INTO category_books VALUES ('${id}','${id}');
        INSERT INTO settings(key,value,updated_at) VALUES ('reader.book.${id}','{"size":${100 + offset}}','2026'),
          ('device.theme','"sepia"','2026'),('device.searchHistory','["private"]','2026'),('device.launcherBooks','true','2026');`);
    }
    b.db.prepare('INSERT INTO documents(id,title,content_hash,created_at,updated_at) VALUES (?,?,?,?,?)')
      .run('other','Another','b'.repeat(64),'2026','2026');
    const phone = await snapshot(a);
    const tablet = await snapshot(b);
    const merged = combineReadingData(phone, tablet, 'cloud');
    assert.equal(merged.books.length, 2);
    assert.equal(merged.reading_progress[0].char_offset, 8);
    assert.equal(merged.highlights[0].note, 'phone');
    assert.equal(merged.highlights[0].document_id, 'tablet');
    assert.equal(merged.memberships.length, 1);
    assert.deepEqual(merged.preferences, [{key:'reader.book.tablet',value:'{"size":120}'}]);
    assert.doesNotMatch(JSON.stringify(merged), /private|device\./);
    assert.deepEqual(combineReadingData(phone, merged, 'cloud'), merged);
    const result = combineReadingData(phone, tablet, 'local');
    assert.equal(result.preferences[0].value,'{"size":108}');
    const changes = () => a.db.prepare('SELECT total_changes() AS total').get().total;
    const before = changes();
    assert.deepEqual(await mergeSnapshot(a, merged, () => 'new-id', phone), { matched: 1, missing: 1 });
    // IDs differ across devices, yet only the changed per-book preference should be written.
    assert.equal(changes() - before, 1);
    assert.equal(a.db.prepare("SELECT value FROM settings WHERE key='reader.book.phone'").get().value, '{"size":120}');
  } finally { a.db.close(); b.db.close(); }
});

test('restores sparse chapter offsets onto a legacy book and back without moving notes', async () => {
  const source = await library('first');
  const target = await library('second');
  try {
    source.db.exec("INSERT INTO document_chapters VALUES('first',2,'Chapter','part.xhtml',500,80);" +
      "INSERT INTO highlights(id,document_id,start_offset,end_offset,chapter_index,note,created_at,updated_at) VALUES('hl','first',512,517,2,'Note','2026','2026');" +
      "INSERT INTO bookmarks(id,document_id,char_offset,chapter_index,chapter_char_offset,created_at,updated_at) VALUES('mark','first',514,2,14,'2026','2026');");
    target.db.exec("INSERT INTO document_chapters VALUES('second',1,'Part','part.xhtml',180,45);");
    await mergeSnapshot(target, await snapshot(source), () => 'unused');
    const data = await snapshot(target);
    assert.equal(data.highlights[0].chapter_index, 1);
    assert.equal(data.highlights[0].start_offset, 192);
    assert.equal(data.highlights[0].end_offset, 197);
    assert.equal(data.bookmarks[0].char_offset, 194);
    await mergeSnapshot(source, data, () => 'unused');
    assert.equal((await snapshot(source)).highlights[0].start_offset, 512);
  } finally { source.db.close(); target.db.close(); }
});

test('PDF page bookmarks, text ranges and Markdown highlights survive backup and cloud merges while counts stay local', async () => {
  const source = await library('original');
  const target = await library('copy');
  try {
    for (const [db, id] of [[source, 'original'], [target, 'copy']]) {
      db.runAsync("UPDATE documents SET format='pdf', chapter_count=4, char_count=4 WHERE id=?", id);
      for (let i = 0; i < 4; i++) {
        db.runAsync('INSERT INTO document_chapters VALUES (?,?,?,?,?,1)', id, i, 'Page ' + (i + 1), String(i), i);
      }
      db.runAsync("INSERT INTO documents(id,format,title,content_hash,created_at,updated_at) VALUES (?,'md','Notes',?,'2026','2026')",
        id + '-md', 'b'.repeat(64));
      db.runAsync("INSERT INTO document_chapters VALUES (?,0,'Notes',NULL,0,128)", id + '-md');
    }
    source.db.exec("INSERT INTO reading_progress(document_id,char_offset,chapter_index,percent,last_read_at,created_at,updated_at) VALUES ('original',1,1,0.5,'2026','2026','2026');" +
      "INSERT INTO bookmarks(id,document_id,char_offset,chapter_index,snippet,created_at,updated_at) VALUES ('mark','original',1,1,'Page 2','2026','2026');" +
      "INSERT INTO highlights(id,document_id,start_offset,end_offset,note,created_at,updated_at) VALUES ('hl','original-md',7,12,'Notes','2026','2026');" +
      "INSERT INTO highlights(id,document_id,chapter_index,start_offset,end_offset,note,created_at,updated_at) VALUES ('pdf-range','original',1,25,30,'PDF note','2026','2026');");
    source.runAsync("INSERT INTO settings(key,value,updated_at) VALUES ('device.headerCount',?,'2026'),('device.categoryCount',?,'2026')",
      JSON.stringify('never'), JSON.stringify('active'));
    const file = parseSnapshot(JSON.stringify(await snapshot(source)));
    const cloud = combineReadingData(file, await snapshot(target), 'local');
    assert.deepEqual(cloud.preferences, []);
    for (const data of [cloud, file]) {
      assert.deepEqual(await mergeSnapshot(target, data, () => 'unused'), { matched: 2, missing: 0 });
      const copy = await snapshot(target);
      assert.equal(copy.bookmarks.length, 1);
      assert.equal(copy.bookmarks[0].chapter_href, '1');
      assert.equal(copy.bookmarks[0].document_id, 'copy');
      assert.equal(copy.reading_progress[0].chapter_index, 1);
      assert.equal(copy.reading_progress[0].percent, 0.5);
      const md = copy.highlights.find(row => row.document_id === 'copy-md');
      assert.equal(md.start_offset, 7);
      const pdf = copy.highlights.find(row => row.document_id === 'copy');
      assert.deepEqual([pdf.chapter_index, pdf.start_offset - pdf.chapter_base, pdf.end_offset - pdf.chapter_base, pdf.note],
        [1, 24, 29, 'PDF note']);
      assert.equal(copy.preferences.length, data === file ? 2 : 0);
    }
    file.preferences[0].value = JSON.stringify('wrong');
    assert.throws(() => parseSnapshot(JSON.stringify(file)));
  } finally { source.db.close(); target.db.close(); }
});

test('bulk merge bounds SQLite calls and remaps repeated highlights without changing unrelated rows', async () => {
  const source = await library('phone');
  const target = await library('tablet');
  try {
    const total = 2000;
    source.db.exec("INSERT INTO document_chapters VALUES('phone',0,'A','a.html',10,9000)");
    target.db.exec("INSERT INTO document_chapters VALUES('tablet',0,'A','a.html',20,9000)");
    const insert = source.db.prepare("INSERT INTO highlights(id,document_id,start_offset,end_offset,chapter_index,note,created_at,updated_at) VALUES(?,'phone',?,?,0,'Note','2026','2026')");
    for (let i = 0; i < total; i++) insert.run('h' + i, 10 + i * 3, 12 + i * 3);
    source.db.exec("INSERT INTO settings(key,value,updated_at) VALUES ('device.storageView','\"comprehensive\"','2026')");
    const data = await snapshot(source, true);
    assert.equal(data.preferences.length, 0);
    assert.equal((await snapshot(source)).preferences[0].key, 'device.storageView');
    let calls = 0;
    const counted = Object.fromEntries(['getAllAsync', 'runAsync', 'getFirstAsync'].map(method =>
      [method, (...args) => { calls++; return target[method](...args); }]));
    const current = await snapshot(target);
    await mergeSnapshot(counted, data, () => 'unused', current);
    assert.equal(calls, 50);
    const saved = await snapshot(target);
    assert.equal(saved.highlights.length, total);
    assert.equal(saved.highlights.find(r => r.id === 'h1999').start_offset, 20 + 1999 * 3);
    const changes = () => target.getFirstAsync('SELECT total_changes() AS n').n;
    const before = changes();
    await mergeSnapshot(counted, data, () => 'unused', saved);
    assert.equal(changes(), before);
  } finally { source.db.close(); target.db.close(); }
});

test('a conflicting ID anywhere in a batch aborts the transaction', async () => {
  const source = await library('phone');
  const target = await library('tablet');
  try {
    source.db.exec("INSERT INTO bookmarks(id,document_id,char_offset,created_at,updated_at) VALUES ('one','phone',1,'2026','2026'),('two','phone',2,'2026','2026')");
    target.runAsync("INSERT INTO documents(id,title,content_hash,created_at,updated_at) VALUES ('other','Other',?,'2026','2026')", 'c'.repeat(64));
    target.db.exec("INSERT INTO bookmarks(id,document_id,char_offset,created_at,updated_at) VALUES ('two','other',99,'2026','2026'); BEGIN");
    await assert.rejects(mergeSnapshot(target, await snapshot(source), () => 'unused'), /different book/);
    target.db.exec('ROLLBACK');
    const saved = await snapshot(target);
    assert.deepEqual(saved.bookmarks.map(row => row.char_offset), [99]);
  } finally { source.db.close(); target.db.close(); }
});

const sectionsRead = [];
export function sourceBook() {
  return {
    read: async path => {
      sectionsRead.push(path);
      return { text: path === 'empty' ? '' : 'abcdef' };
    },
    close: () => sectionsRead.push('closed'),
  };
}

test('legacy EPUB restore skips empty sections and stops at the last annotation', async () => {
  const target = await library('book');
  const hook = registerHooks({ resolve(name, context, next) {
    return name === '../../formats/sourceBook' ? { url: import.meta.url, shortCircuit: true } : next(name, context);
  }});
  try {
    target.db.exec("UPDATE documents SET format='epub', text_dir='book/spine', local_uri='book.epub';" +
      "INSERT INTO document_chapters VALUES ('book',0,'A','first',0,50),('book',1,'B','empty',50,50)," +
      "('book',2,'C','second',100,50),('book',3,'D','unused',150,50);");
    const data = await snapshot(target);
    data.highlights.push({ id: 'legacy', document_id: 'book', chapter_index: 1, start_offset: 7,
      end_offset: 10, note: null, color: null, created_at: '2026', updated_at: '2026' });
    await mergeSnapshot(target, data, () => 'unused');
    assert.deepEqual(sectionsRead, ['first', 'empty', 'second', 'closed']);
    const [mark] = (await snapshot(target)).highlights;
    assert.deepEqual([mark.chapter_index, mark.start_offset, mark.end_offset], [2, 101, 104]);
  } finally { hook.deregister(); target.db.close(); }
});

test('restore batches completion changes and skips unchanged remapped settings on repeat', async () => {
  const source = await library('phone');
  const target = await library('tablet');
  try {
    for (let i = 1; i <= 160; i++) {
      for (const [tx, prefix] of [[source, 'phone'], [target, 'tablet']]) {
        tx.runAsync('INSERT INTO documents(id,title,content_hash,created_at,updated_at) VALUES (?,?,?,?,?)',
          prefix + i, 'Book', String(i).padStart(64, '0'), '2026', '2026');
      }
      source.runAsync('INSERT INTO settings(key,value,updated_at) VALUES (?,?,?)',
        'reader.book.phone' + i, JSON.stringify({size: 100 + i % 5}), '2026');
    }
    source.runAsync('INSERT INTO settings(key,value,updated_at) VALUES (?,?,?)',
      'device.libraryPlacements', JSON.stringify([{id: 'phone1', slot: 3}]), '2026');
    source.db.exec("UPDATE documents SET completion_tag='finished',completion_at='2026-12-20'");
    const data = await snapshot(source);
    let writes = 0;
    let bookWrites = 0;
    const counted = { ...target, runAsync(sql, ...args) {
      if (sql.startsWith('INSERT INTO settings')) writes++;
      if (sql.includes('UPDATE documents')) bookWrites++;
      return target.runAsync(sql, ...args);
    } };
    await mergeSnapshot(counted, data, () => 'unused');
    assert.equal(bookWrites, 3);
    assert.equal(target.getFirstAsync("SELECT COUNT(*) n FROM documents WHERE completion_tag='finished'").n, 161);
    assert.equal(writes, 3);
    assert.equal(target.getFirstAsync('SELECT count(*) AS n FROM settings WHERE dirty=1').n, 160);
    assert.equal(target.getFirstAsync('SELECT value FROM settings WHERE dirty=0').value,
      JSON.stringify([{id: 'tablet1', slot: 3}]));
    target.db.exec("UPDATE settings SET updated_at='original',dirty=0");
    await mergeSnapshot(counted, data, () => 'unused');
    assert.equal(writes, 3);
    assert.equal(target.getFirstAsync("SELECT count(*) AS n FROM settings WHERE dirty=0 AND updated_at='original'").n, 161);
    await mergeSnapshot(counted, await snapshot(source, true), () => 'unused', await snapshot(target, true));
    assert.equal(writes, 3);
  } finally { source.db.close(); target.db.close(); }
});

test('completion tags and clears follow their own timestamp across reimports and older snapshots', async () => {
  const source = await library('source');
  const target = await library('target');
  try {
    source.db.exec("UPDATE documents SET completion_tag='finished',completion_at='2026-12-12'");
    const remote = await snapshot(source);
    target.db.exec("UPDATE documents SET last_opened_at='2026-12-13'");
    const local = await snapshot(target);
    const merged = combineReadingData(local, remote, 'local');
    assert.equal(merged.books[0].completion_tag, 'finished');
    assert.equal(merged.books[0].last_opened_at, '2026-12-13');
    await mergeSnapshot(target, merged, () => 'unused', local);
    assert.equal((await snapshot(target)).books[0].completion_tag, 'finished');
    target.db.exec("UPDATE documents SET completion_tag=NULL,completion_at='2026-12-14'");
    assert.equal(combineReadingData(await snapshot(target), remote, 'cloud').books[0].completion_tag, null);
    delete remote.books[0].completion_at;
    assert.throws(() => parseSnapshot(JSON.stringify(remote)));
    delete remote.books[0].completion_tag;
    await mergeSnapshot(target, parseSnapshot(JSON.stringify(remote)), () => 'unused');
    assert.equal((await snapshot(target)).books[0].completion_at, '2026-12-14');
  } finally { source.db.close(); target.db.close(); }
});

test('manual endpoints use the receiving index while older labels keep their exact passage', async () => {
  const a = await library('source'), b = await library('dest');
  try {
    a.db.exec(`UPDATE documents SET format='epub', completion_tag='finished', completion_at='2026-12-15';
      INSERT INTO document_chapters VALUES('source',1,'Old','old.xhtml',100,40);
      INSERT INTO reading_progress(document_id,char_offset,chapter_index,chapter_char_offset,percent,last_read_at,created_at,updated_at)
        VALUES('source',140,1,40,1,'2026-12-01','2026-12-01','2026-12-15');`);
    b.db.exec(`UPDATE documents SET format='epub';
      INSERT INTO document_chapters VALUES ('dest',0,'First','cover.xhtml',0,20),
        ('dest',1,'Same','old.xhtml',20,70),('dest',2,'New','end.xhtml',90,700);`);
    const position = () => Object.values(b.getFirstAsync(
      'SELECT chapter_index,chapter_char_offset,char_offset,percent,last_read_at FROM reading_progress'));
    const restore = async () => mergeSnapshot(b, await snapshot(a), () => 'unused', await snapshot(b));
    await restore();
    assert.deepEqual(position(), [2,700,790,1,'2026-12-01']);
    const before = b.getFirstAsync('SELECT total_changes() AS n').n;
    await restore();
    assert.equal(b.getFirstAsync('SELECT total_changes() AS n').n, before);
    a.db.exec("UPDATE documents SET completion_at='2026-12-16'");
    await restore();
    assert.deepEqual(position(), [1,40,60,1,'2026-12-01']);
    a.db.exec(`UPDATE documents SET completion_tag='unfinished';
      UPDATE reading_progress SET chapter_index=0,chapter_char_offset=0,char_offset=0,percent=0,updated_at='2026-12-16';`);
    await restore();
    assert.deepEqual(position(), [0,0,0,0,'2026-12-01']);
    b.db.exec("UPDATE documents SET format='pdf'");
    a.db.exec("UPDATE documents SET completion_tag='finished'; UPDATE reading_progress SET percent=1");
    await restore();
    assert.deepEqual(position(), [2,0,90,1,'2026-12-01']);
  } finally { a.db.close(); b.db.close(); }
});

test('later reading on another device wins over a manual endpoint in either sync direction', async () => {
  const a = await library('phone'), b = await library('tablet');
  try {
    a.db.exec(`UPDATE documents SET completion_tag='finished',completion_at='2026-12-15';
      INSERT INTO reading_progress(document_id,char_offset,percent,last_read_at,created_at,updated_at)
        VALUES('phone',100,1,'2026-12-01','2026-12-01','2026-12-15');`);
    b.db.exec(`INSERT INTO reading_progress(document_id,char_offset,percent,last_read_at,created_at,updated_at)
      VALUES('tablet',40,0.4,'2026-12-16','2026-12-01','2026-12-16');`);
    const phone = await snapshot(a), tablet = await snapshot(b);
    for (const [from, to] of [[phone, tablet], [tablet, phone]]) {
      const merged = combineReadingData(from, to, 'cloud');
      assert.equal(merged.books[0].completion_tag, null);
      assert.equal(merged.books[0].completion_at, '2026-12-16');
      assert.equal(merged.reading_progress[0].percent, 0.4);
      assert.deepEqual(combineReadingData(from, merged, 'cloud'), merged);
    }
    phone.books[0].completion_at = '2026-12-14';
    assert.equal(combineReadingData(phone, tablet, 'local').books[0].completion_tag, 'finished');
  } finally { a.db.close(); b.db.close(); }
});
