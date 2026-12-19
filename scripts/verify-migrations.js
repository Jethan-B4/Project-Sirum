#!/usr/bin/env node
// Run the app's migration list using the same Node 24 runtime as the test suite.
const assert = require('node:assert/strict');
const { registerHooks } = require('node:module');
const { DatabaseSync } = require('node:sqlite');
const { pathToFileURL } = require('node:url');

const entry = require.resolve('../src/db/migrations/index.ts');
const entryURL = pathToFileURL(entry).href;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    // Metro resolves the registry's relative TypeScript imports without extensions.
    if (context.parentURL === entryURL && specifier.startsWith('./') && !specifier.endsWith('.ts')) {
      return nextResolve(specifier + '.ts', context);
    }
    return nextResolve(specifier, context);
  },
});
const { migrations } = require(entry);
hooks.deregister();

const db = new DatabaseSync(':memory:');
try {
  assert.ok(migrations.length, 'Missing migrations');
  db.exec('PRAGMA foreign_keys = ON');
  for (const [index, { version, sql }] of migrations.entries()) {
    assert.equal(version, index + 1, 'Migrations must be consecutive and ordered');
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.exec(`PRAGMA user_version = ${version}`);
      assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
      db.exec('COMMIT');
    } catch (cause) {
      db.exec('ROLLBACK');
      throw new Error(`Migration v${version} failed`, { cause });
    }
  }
  const { user_version } = db.prepare('PRAGMA user_version').get();
  assert.equal(user_version, migrations.length);
  console.log(`Applied ${migrations.length} migrations. Schema version ${user_version}.`);
} finally {
  db.close();
}
