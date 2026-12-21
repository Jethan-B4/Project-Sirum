import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';

const storage = new Map();
const files = new Map();
const snapshot = { books: [] };
let failedWrite = false;
let device = 'test-device';
export const getAndroidId = () => device;
export const CryptoDigestAlgorithm = { SHA256: 'sha256' };
export const digestStringAsync = async (algorithm, value) => createHash(algorithm).update(value).digest('hex');
let picked;
let pickerStart;
let available = true;
let registered = false;
const notices = [];
export const notify = (...args) => notices.push(args);
export const requestNotices = async () => {};
export const uuid = randomUUID;
export const Platform = { OS: 'android' };
export const requireOptionalNativeModule = () => null;
export const AppState = {};
export const BackgroundTaskStatus = { Available: 2 };
export const BackgroundTaskResult = { Success: 1, Failed: 2 };
export const defineTask = () => {};
export const isAvailableAsync = async () => available;
export const getStatusAsync = async () => BackgroundTaskStatus.Available;
export const registerTaskAsync = async () => { registered = true; };
export const unregisterTaskAsync = async () => { registered = false; };
export const isTaskRegisteredAsync = async () => registered;
export class File { constructor(uri) { this.uri = uri; } }
export class Directory {
  constructor(uri) { this.uri = uri; }
  list() { return [...files.keys()].filter(uri => uri.startsWith(this.uri + '/')).map(uri => new File(uri)); }
}
export const Paths = {};
export default {
  async getItem(key) { return storage.get(key) ?? null; },
  async setItem(key, value) { storage.set(key, value); },
  async removeItem(key) { storage.delete(key); },
};
export const getDb = async () => ({
  runAsync: async () => ({ changes: 1 }),
  withExclusiveTransactionAsync: async fn => fn({}),
});
async function makeSnapshot() { return snapshot; }
export { makeSnapshot as snapshot };
export const mergeSnapshot = () => {};
export const parseSnapshot = JSON.parse;
export const deleteAsync = async uri => { files.delete(uri); };
export const StorageAccessFramework = {
  async requestDirectoryPermissionsAsync(initialUri) {
    pickerStart = initialUri;
    return { granted: !!picked, directoryUri: picked };
  },
  async readDirectoryAsync(folder) { return [...files.keys()].filter(uri => uri.startsWith(folder + '/')); },
  async createFileAsync(folder, name) { const uri = folder + '/' + name + '.json'; assert.ok(!files.has(uri)); files.set(uri, ''); return uri; },
  async writeAsStringAsync(uri, content) { files.set(uri, failedWrite ? '{' : content); failedWrite = false; },
  async readAsStringAsync(uri) { return files.get(uri); },
};
const mocks = new Set(['expo-application','expo-crypto','@/lib/notifications','@react-native-async-storage/async-storage','expo','expo-background-task','expo-task-manager','expo-file-system/legacy','expo-file-system','react-native','@/db/client','@/lib/uuid','./snapshot']);
const hook = registerHooks({ resolve(name, context, next) {
  if (name === './files') return next('./files.ts', context);
  return mocks.has(name) ? { url: import.meta.url, shortCircuit: true } : next(name, context);
}});


test.before(async () => {
  await import('../src/features/backup/files.ts');
  await import('../src/features/backup/schedule.ts');
  hook.deregister();
});

test('choosing a separate backup directory reuses one file per device through folder changes and interrupted writes', async () => {
  const {exportBackup, lastBackup, backupDirectory, chooseBackupDirectory, findBackups, directoryPath, scheduleKey, SCAN_URI_KEY} = await import('../src/features/backup/files.ts');
  const folder = 'content://com.android.externalstorage.documents/tree/primary%3ADocuments%2FReading';
  const saved = () => lastBackup(folder);
  storage.set(SCAN_URI_KEY, 'scan-folder');
  storage.set(scheduleKey, 'weekly');
  await exportBackup(true);
  assert.equal(files.size, 0);
  assert.equal(await chooseBackupDirectory(), null);
  assert.equal(pickerStart, 'scan-folder');
  await assert.rejects(exportBackup(), /backup folder/);
  assert.equal(notices.at(-2)[3], -1);
  assert.equal(notices.at(-1)[1], 'Backup could not finish');
  picked = folder;
  await chooseBackupDirectory();
  assert.equal(directoryPath(folder), 'Internal storage/Documents/Reading');
  await exportBackup(true);
  const first = await saved();
  assert.equal(first.folder, folder);
  await exportBackup(true);
  assert.equal((await saved()).current, first.current);

  snapshot.books.push('second');
  await exportBackup();
  const second = await saved();
  assert.equal(first.current, second.current);
  assert.ok(notices.some(([,title]) => title === 'Backup saved and verified'));
  assert.match(first.current, /Sirum reading backup [0-9a-f]{24}\.json$/);
  failedWrite = true;
  await assert.rejects(exportBackup(), /verify/);
  assert.deepEqual(await saved(), second);
  assert.deepEqual(JSON.parse(files.get(second.current)).books, ['second']);

  failedWrite = false;
  picked = 'second-folder';
  await chooseBackupDirectory();
  assert.equal(pickerStart, folder);
  await exportBackup();
  picked = folder;
  await chooseBackupDirectory();
  picked = null;
  await chooseBackupDirectory();
  assert.equal((await backupDirectory()).uri, folder);
  assert.equal(storage.get(SCAN_URI_KEY), 'scan-folder');
  assert.deepEqual(await findBackups({uri: folder}, await saved()), [first.current]);
  assert.deepEqual(await findBackups({uri: folder}, null), [first.current]);
  snapshot.books.push('third');
  const now = Date.now;
  try {
    Date.now = () => second.time + 6 * 86400000;
    await exportBackup(true);
    assert.equal((await saved()).current, second.current);
    Date.now = () => second.time + 7 * 86400000;
    await exportBackup(true);
    assert.equal((await saved()).current, first.current);
    assert.deepEqual(JSON.parse(files.get(first.current)).books, ['second','third']);
  } finally { Date.now = now; }
  assert.equal((await StorageAccessFramework.readDirectoryAsync(folder)).length, 1);
  storage.delete('sirum.backup.saved:' + folder);
  await exportBackup();
  assert.equal((await saved()).current, first.current);
  files.delete(first.current);
  failedWrite = true;
  await assert.rejects(exportBackup(), /verify/);
  assert.equal((await StorageAccessFramework.readDirectoryAsync(folder)).length, 0);
  await exportBackup();
  assert.equal((await saved()).current, first.current);
  const original = files.get(first.current);
  device = 'other-device';
  snapshot.books.push('other');
  await exportBackup();
  assert.notEqual((await saved()).current, first.current);
  assert.equal(files.get(first.current), original);
  assert.equal((await StorageAccessFramework.readDirectoryAsync(folder)).length, 2);
});

test('only a registered worker shows an active schedule', async () => {
  const {chooseBackupDirectory, scheduleKey} = await import('../src/features/backup/files.ts');
  const {activeSchedule, configureSchedule} = await import('../src/features/backup/schedule.ts');
  storage.clear();
  picked = 'scheduled-folder';
  await chooseBackupDirectory();
  available = false;
  await assert.rejects(configureSchedule('daily'), /unavailable/);
  assert.equal(storage.get(scheduleKey), undefined);
  storage.set(scheduleKey, 'weekly');
  assert.equal(await activeSchedule(), 'off');
  available = true;
  assert.equal(await activeSchedule(), 'off');
  await configureSchedule('daily');
  assert.equal(await activeSchedule(), 'daily');
  await configureSchedule('off');
  assert.equal(registered, false);
});
