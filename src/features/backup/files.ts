import { notify, requestNotices } from '@/lib/notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FS from 'expo-file-system/legacy';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { getDb } from '@/db/client';
import { getAndroidId } from 'expo-application';
import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { uuid } from '@/lib/uuid';
import { mergeSnapshot, parseSnapshot, snapshot } from './snapshot';

export const SCAN_URI_KEY = 'sirum.scanFolderUri';
export const scheduleKey = 'sirum.backup.interval';
export const failureKey = 'sirum.backup.failure';
export type Frequency = 'off' | 'daily' | 'weekly';
type Saved = { folder: string; current: string; previous?: string; time: number };
const savedKey = 'sirum.backup.saved';
const folderKey = 'sirum.backup.directory';
type BackupFolder = { uri: string; bookmark?: string };
type IOSFolderAccess = {
  pickBackupDirectory(): Promise<BackupFolder | null>;
  listBackupDirectory(bookmark: string): Promise<string[]>;
  writeBackupFile(bookmark: string, name: string, content: string): Promise<string>;
  readBackupFile(bookmark: string, name: string, limit: number): Promise<string>;
};
const ios = Platform.OS === 'ios' ? requireOptionalNativeModule<IOSFolderAccess>('SirumTextActions') : null;
const android = Platform.OS === 'android' ? requireOptionalNativeModule<{
  saveBackup?(tree: string, name: string, content: string): Promise<string>;
}>('SirumTextActions') : null;

async function backupName() {
  const id = Platform.OS === 'android' ? getAndroidId() :
    (await (await getDb()).getFirstAsync<{value: string}>("SELECT value FROM sync_state WHERE key='device_id'"))?.value;
  if (!id) throw new Error('Could not identify this device for backup.');
  const token = await digestStringAsync(CryptoDigestAlgorithm.SHA256, 'sirum.backup.v1:' + id);
  return 'Sirum reading backup ' + token.slice(0, 24) + '.json';
}

const maxBytes = 32 * 1024 * 1024;
const sizeLimitLabel = maxBytes.toLocaleString() + ' B';
let working = false;
const listeners = new Set<() => void>();

export function subscribeBackupStatus(refresh: () => void) {
  listeners.add(refresh);
  return () => { listeners.delete(refresh); };
}

export async function recordBackupFailure(message: string) {
  await AsyncStorage.setItem(failureKey, message);
  for (const refresh of listeners) refresh();
}

export async function backupDirectory(): Promise<BackupFolder | null> {
  const stored = await AsyncStorage.getItem(folderKey);
  return stored ? JSON.parse(stored) : null;
}

export async function chooseBackupDirectory(): Promise<BackupFolder | null> {
  const current = await backupDirectory();
  let chosen: BackupFolder | null;
  if (Platform.OS === 'android') {
    const initialUri = current?.uri ?? await AsyncStorage.getItem(SCAN_URI_KEY);
    const result = await FS.StorageAccessFramework.requestDirectoryPermissionsAsync(initialUri ?? undefined);
    chosen = result.granted ? { uri: result.directoryUri } : null;
  } else if (ios?.pickBackupDirectory) {
    chosen = await ios.pickBackupDirectory();
  } else {
    try { chosen = { uri: (await Directory.pickDirectoryAsync(current?.uri)).uri }; }
    catch (error) {
      if (error instanceof Error && /cancel/i.test(error.message)) return null;
      throw error;
    }
  }
  if (chosen) {
    await AsyncStorage.setItem(folderKey, JSON.stringify(chosen));
    for (const refresh of listeners) refresh();
  }
  return chosen;
}

export async function lastBackup(folder: string): Promise<Saved | null> {
  const value = await AsyncStorage.getItem(savedKey + ':' + folder) ?? await AsyncStorage.getItem(savedKey);
  const saved: Saved | null = value ? JSON.parse(value) : null;
  return saved?.folder === folder ? saved : null;
}

// The background worker can start in a separate JS runtime. A short SQLite lease
// serializes work across runtimes without locking reader writes during file I/O.
async function exclusive<T>(action: 'export' | 'restore' | 'scheduled', operation: () => Promise<T>) {
  if (working) throw new Error('A backup operation is already running.');
  working = true;
  const manual = action !== 'scheduled';
  const restoring = action === 'restore';
  try {
    if (manual) {
      await requestNotices();
      notify('backup', restoring ? 'Restoring backup' : 'Saving backup', 'Preparing reading data…', -1);
    }
    const db = await getDb();
    const lease = Date.now() + 15 * 60 * 1000 + ':' + uuid();
    const claim = await db.runAsync(
      "INSERT INTO sync_state(key,value) VALUES ('local:backupLease',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE CAST(value AS INTEGER) < ?",
      lease, Date.now());
    if (!claim.changes) throw new Error('Another backup operation is in progress. Try again later.');
    let result: T;
    try { result = await operation(); }
    finally { await db.runAsync("DELETE FROM sync_state WHERE key='local:backupLease' AND value=?", lease); }
    if (manual) notify('backup', restoring ? 'Backup restored' : 'Backup saved and verified',
      restoring ? 'Open your library to review the restored data.' : 'Keep original book files separately.');
    return result;
  } catch (error) {
    if (manual) notify('backup', 'Backup could not finish', 'Review your backup settings and try again.');
    throw error;
  } finally { working = false; }
}

export function folderName(uri: string) {
  let decoded = uri;
  try { decoded = decodeURIComponent(uri); } catch {}
  return decoded.split('/').pop()?.split(':').pop() || decoded;
}

export function directoryPath(uri: string) {
  try {
    const tree = uri.match(/^content:\/\/com\.android\.externalstorage\.documents\/tree\/([^/]+)/);
    if (tree) return decodeURIComponent(tree[1]).replace(/^primary:/, 'Internal storage/').replace(/^([^/:]+):/, '$1/');
    return decodeURIComponent(uri.replace(/^file:\/\//, ''));
  } catch { return uri; }
}

async function directoryEntries(folder: BackupFolder): Promise<string[]> {
  if (Platform.OS === 'android') return FS.StorageAccessFramework.readDirectoryAsync(folder.uri);
  if (folder.bookmark && ios) return ios.listBackupDirectory(folder.bookmark);
  return new Directory(folder.uri).list().filter(entry => entry instanceof File).map(file => file.uri);
}

export async function findBackups(folder: BackupFolder, saved: Saved | null) {
  const entries = await directoryEntries(folder);
  const backups = entries.filter(uri => {
    const name = folderName(uri);
    if (uri === saved?.current || uri === saved?.previous || /^Sirum reading backup.*\.json$/i.test(name)) return true;
    // Some document providers identify their files with opaque IDs.
    if (Platform.OS === 'android' && !name.includes('.')) {
      try { return new File(uri).type === 'application/json'; } catch { return false; }
    }
    return false;
  });
  return backups.sort((a, b) => Number(b === saved?.current) - Number(a === saved?.current) || a.localeCompare(b));
}

async function backupIsDue() {
  const frequency = await AsyncStorage.getItem(scheduleKey);
  if (frequency !== 'daily' && frequency !== 'weekly') return false;
  const folder = await backupDirectory();
  if (!folder) return false;
  const last = await lastBackup(folder.uri);
  const interval = (frequency === 'daily' ? 1 : 7) * 86400000;
  return !last || Date.now() - last.time >= interval;
}

export async function exportBackup(whenDue = false) {
  if (whenDue && (working || !(await backupIsDue()))) return;
  return exclusive(whenDue ? 'scheduled' : 'export', async () => {
    if (whenDue && !(await backupIsDue())) return;
    const folder = await backupDirectory();
    if (!folder) throw new Error('Choose a backup folder first.');
    const db = await getDb();
    let content = '';
    await db.withExclusiveTransactionAsync(async tx => { content = JSON.stringify(await snapshot(tx)); });
    if (new TextEncoder().encode(content).length > maxBytes) throw new Error('Reading data exceeds the backup limit of ' + sizeLimitLabel + '.');
    if (!whenDue) notify('backup', 'Saving backup', 'Writing and verifying your file…', 55);
    const name = await backupName();
    let uri: string;
    if (android?.saveBackup) {
      uri = await android.saveBackup(folder.uri, name, content);
    } else if (folder.bookmark && ios) {
      uri = await ios.writeBackupFile(folder.bookmark, name, content);
    } else {
      const entries = await directoryEntries(folder);
      const matches = entries.filter(entry => folderName(entry) === name);
      if (matches.length > 1) throw new Error('Multiple backups have this device name. Rename the extra copies first.');
      const existing = matches[0];
      if (Platform.OS === 'android') {
        // Expo Go fallback. Standalone Android resolves opaque provider IDs natively.
        const saf = FS.StorageAccessFramework;
        const previous = existing ? await saf.readAsStringAsync(existing) : null;
        uri = existing ?? await saf.createFileAsync(folder.uri, name.slice(0, -5), 'application/json');
        try {
          await saf.writeAsStringAsync(uri, content);
          if (await saf.readAsStringAsync(uri) !== content) throw new Error('Could not verify the saved backup.');
        } catch (error) {
          if (previous !== null) await saf.writeAsStringAsync(uri, previous);
          else await FS.deleteAsync(uri, { idempotent: true }).catch(() => {});
          throw error;
        }
      } else {
        const file = existing ? new File(existing) : new Directory(folder.uri).createFile(name, 'application/json');
        const previous = existing ? await file.text() : null;
        try {
          await file.write(content);
          if (await file.text() !== content) throw new Error('Could not verify the saved backup.');
        } catch (error) {
          if (previous !== null) await file.write(previous);
          else file.delete();
          throw error;
        }
        uri = file.uri;
      }
    }
    await AsyncStorage.setItem(savedKey + ':' + folder.uri, JSON.stringify({ folder: folder.uri, current: uri, time: Date.now() }));
    await AsyncStorage.removeItem(failureKey);
    for (const refresh of listeners) refresh();
  });
}

export async function readDetectedBackup(folder: BackupFolder, uri: string) {
  if (folder.bookmark && ios) return parseSnapshot(await ios.readBackupFile(folder.bookmark, folderName(uri), maxBytes));
  return readBackup(uri);
}

export async function readBackup(uri: string, reportedSize?: number) {
  if (reportedSize != null && reportedSize > maxBytes) throw new Error('Choose a Sirum backup of at most ' + sizeLimitLabel + '.');
  const source = new File(uri);
  const staged = Platform.OS === 'android' ? new File(Paths.cache, 'sirum-restore-' + uuid() + '.json') : null;
  try {
    if (staged) await source.copy(staged);
    const file = staged ?? source;
    if (!file.exists || file.size > maxBytes || file.size <= 0) throw new Error('Choose a nonempty Sirum backup of at most ' + sizeLimitLabel + '.');
    return parseSnapshot(await file.text());
  } finally {
    if (staged?.exists) staged.delete();
  }
}

export function restoreBackup(data: ReturnType<typeof parseSnapshot>) {
  return exclusive('restore', async () => {
    const db = await getDb();
    let result = { matched: 0, missing: 0 };
    await db.withExclusiveTransactionAsync(async tx => { result = await mergeSnapshot(tx, data, uuid); });
    return result;
  });
}
