import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { accentChoices } from '../src/lib/settingsKeys.ts';
import { languages, translate } from '../src/lib/translations.ts';
import { validateSnapshot } from '../src/features/backup/snapshot.ts';

export { validateSnapshot };
export const CryptoDigestAlgorithm = { SHA256: 'sha256' };
export const digestStringAsync = async (algorithm, value) => createHash(algorithm).update(value).digest('hex');
export const uuid = randomUUID;
const notices = [];
export const notify = (...args) => notices.push(args);
export const requestNotices = async () => {};
let local = { format: 'sirum-reading-data', version: 1, books: [], categories: [], memberships: [],
  reading_progress: [], bookmarks: [], highlights: [], preferences: [] };
let projections = 0;
let marker, remote, conflict = false, reads = 0, writes = 0, merges = 0;
export const snapshot = async () => ({ ...local, created: new Date().toISOString() });
export const mergeSnapshot = async (_, data) => { merges++; local = data; return { missing: 0 }; };
export const getDb = async () => ({
  getFirstAsync: async () => marker,
  withExclusiveTransactionAsync: async fn => fn({ runAsync: async (_, key, value) => {
    assert.equal(key, 'local:sync:v1:owner');
    marker = { value };
  } }),
});
export const supabase = {
  auth: { getSession: async () => ({ data: { session: { user: { id: 'owner' } } } }) },
  from(table) {
    assert.equal(table, 'reading_snapshots');
    let fields, change, revision;
    return {
      eq(key, value) { if (key === 'revision') revision = value; else assert.equal(value, 'owner'); return this; },
      insert(row) { assert.equal(row.user_id, 'owner'); change = row.payload; return this; },
      update(row) { change = row.payload; return this; },
      select(columns) { fields = columns; return this; },
      async maybeSingle() {
        if (change) {
          if (conflict || (remote && remote.revision !== revision)) return { data: null };
          writes++;
          remote = { revision: randomUUID(), updated_at: new Date().toISOString(), payload: change };
        }
        if (fields.includes('payload->')) {
          projections++;
          if (remote.revision !== revision) return { data: null };
          const { books, reading_progress } = remote.payload;
          return { data: { revision, updated_at: remote.updated_at, books, reading_progress } };
        }
        if (fields.includes('payload')) { reads++; return { data: remote }; }
        return { data: { revision: remote.revision, updated_at: remote.updated_at } };
      },
    };
  },
};
const mocks = new Set(['expo-crypto','@/lib/notifications','@/auth/supabase','@/db/client','@/lib/uuid','./snapshot']);
const hook = registerHooks({ resolve(name, context, next) {
  if (name === './syncMerge') return next('./syncMerge.ts', context);
  return mocks.has(name) ? { url: import.meta.url, shortCircuit: true } : next(name, context);
}});
test('manual sync skips unchanged transfers, handles cloud edits and releases progress on conflict', async () => {
  const cloud = await import('../src/features/backup/cloud.ts');
  hook.deregister();
  const stages = [];
  const stop = cloud.observeSync(() => stages.push(cloud.syncProgress()?.percent));
  const sync = () => cloud.syncReadingData('owner', 'cloud');
  const first = sync();
  await assert.rejects(sync(), /already running/);
  await first;
  assert.ok(notices.some(([, , body]) => body === 'Uploading changes to the cloud · 65%'));
  assert.equal(notices.at(-2)[2], 'Finalizing cloud sync · 85%');
  assert.ok(!notices.some(([, , body]) => body.includes('on this device')));
  assert.deepEqual(stages, [0,10,30,50,65,85,100,undefined]);
  assert.deepEqual([reads,writes,merges], [1,1,0]);
  local = { ...local, preferences: [{key:'device.language',value:'"fil"'}] };
  assert.equal((await sync()).unchanged, true);
  assert.deepEqual([reads,writes,merges], [1,1,0]);
  remote.revision = randomUUID();
  remote.payload.categories = [{ position: 0, name: 'Stories', id: 'cloud' }];
  await sync();
  assert.deepEqual([reads,writes,merges], [2,1,1]);
  assert.equal(notices.at(-2)[2], 'Applying cloud changes on this device · 90%');
  assert.equal(notices.filter(([, , , percent]) => percent === 65).length, 1);
  assert.equal((await sync()).unchanged, true);
  local = { ...local, categories: [...local.categories, {position: 1, name:'New', id:'local'}] };
  const before = marker;
  conflict = true;
  await assert.rejects(sync(), /conflict/);
  assert.equal(marker, before);
  assert.equal(cloud.syncProgress(), null);
  assert.equal(notices.at(-1)[1], 'Sync failed');
  conflict = false;
  await sync();
  assert.equal(writes, 2);
  assert.equal(notices.at(-1)[1], 'Sync complete');
  // Reading activity on the same device can reuse a matching, revision-bound set of annotations.
  const fullReads = reads;
  local = { ...local, books: [{id:'a',content_hash:'f'.repeat(64),title:'Book',last_opened_at:'2026-12-01',history_hidden_at:null}] };
  await sync();
  assert.deepEqual([reads, projections], [fullReads, 1]);
  assert.equal(remote.payload.categories.length, 2);
  local.books = [{ ...local.books[0], last_opened_at:'2026-12-02' }];
  remote = { ...remote, revision:randomUUID(), payload:{...remote.payload, categories:[...remote.payload.categories,
    { id:'third', name:'Other device', position:2 }]} };
  await sync();
  assert.deepEqual([reads, projections], [fullReads+1, 2]);
  assert.equal(local.categories.length, 3);
  assert.equal(remote.payload.books[0].last_opened_at,'2026-12-02');
  stop();
});

test('language choices translate navigation, preserve unknown text and validate in backups', async () => {
  assert.equal(translate('fil', 'History'), 'Kasaysayan');
  assert.equal(translate('zh', 'Library'), '书库');
  assert.equal(translate('ja', 'Settings'), '設定');
  assert.equal(translate('de', 'Reading style'), 'Lesestil');
  assert.equal(translate('id', 'History'), 'Riwayat');
  for (const [accent] of accentChoices) {
    validateSnapshot({ ...await snapshot(), preferences: [{key:'device.accent', value:JSON.stringify(accent)}] });
  }
  for (const [language] of languages) {
    assert.equal(translate(language, 'A novel'), 'A novel');
    validateSnapshot({ ...await snapshot(), preferences: [{key:'device.language',value:JSON.stringify(language)}] });
  }
  const data = await snapshot();
  for (const size of ['compact', 'standard', 'large']) {
    validateSnapshot({ ...data, preferences: [{ key: 'device.buttonSize', value: JSON.stringify(size) }] });
  }
  assert.throws(() => validateSnapshot({ ...data, preferences: [{ key: 'device.buttonSize', value: '"invalid"' }] }));
  assert.throws(() => validateSnapshot({ ...data, preferences: [{key:'device.language',value:'"bogus"'}] }));
});
