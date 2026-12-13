import assert from 'node:assert/strict';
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
