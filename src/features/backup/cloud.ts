import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { notify, requestNotices } from '@/lib/notifications';
import { supabase } from '@/auth/supabase';
import { getDb } from '@/db/client';
import { uuid } from '@/lib/uuid';
import { mergeSnapshot, validateSnapshot, snapshot, type Snapshot } from './snapshot';
import { cloudCopy, sameContents, combineReadingData, type PreferenceSource } from './syncMerge';

const table = 'reading_snapshots';
export async function cloudStatus(user: string) {
  const { data, error } = await supabase.from(table).select('revision,updated_at').eq('user_id', user).maybeSingle();
  if (error) throw error;
  return data;
}

export async function removeCloudCopy(user: string, revision: string) {
  const { data, error } = await supabase.from(table).delete().eq('user_id', user).eq('revision', revision).select('user_id').maybeSingle();
  if (error || !data) throw new Error('Cloud copy changed or unavailable');
}

function signature(data: Snapshot) {
  return digestStringAsync(CryptoDigestAlgorithm.SHA256, JSON.stringify({ ...cloudCopy(data), created: '' }));
}
type Checkpoint = { hash: string; preference: PreferenceSource; revision: string; missing: number; otherHash?: string };

// A digest can stand in for the omitted arrays only when the last merge
// established that they were identical on this device and the server.
function withoutReadingActivity(data: Snapshot): Snapshot {
  return { ...cloudCopy(data), books: [], reading_progress: [] };
}

async function download(user: string, local: Snapshot, previous?: Checkpoint) {
  if (previous?.otherHash && previous.otherHash === await signature(withoutReadingActivity(local))) {
    const { data, error } = await supabase.from(table)
      .select('revision,updated_at,books:payload->books,reading_progress:payload->reading_progress')
      .eq('user_id', user).eq('revision', previous.revision).maybeSingle();
    if (!error && data && data.revision === previous.revision &&
        Array.isArray(data.books) && Array.isArray(data.reading_progress)) {
      const { revision, updated_at, books, reading_progress } = data;
      return { revision, updated_at, payload: { ...cloudCopy(local), books, reading_progress } };
    }
    // The server may have changed since the checkpoint or lack JSON projection.
  }
  const { data, error } = await supabase.from(table).select('revision,updated_at,payload').eq('user_id', user).maybeSingle();
  if (error) throw error;
  return data;
}

async function checkAccount(user: string) {
  if ((await supabase.auth.getSession()).data.session?.user.id !== user) throw new Error('Account changed');
}

export type SyncStep = { percent: number; label: string };
let progress: SyncStep | null = null;
const observers = new Set<() => void>();
export function observeSync(listener: () => void) {
  observers.add(listener);
  return () => { observers.delete(listener); };
}
export function syncProgress() { return progress; }
function report(percent: number, label: string) {
  progress = label ? { percent, label } : null;
  for (const listener of observers) listener();
}

export async function syncReadingData(user: string, preference: PreferenceSource, t: (label: string) => string = label => label) {
  if (progress) throw new Error('Sync is already running');
  function stage(percent: number, label: string) {
    report(percent, label);
    if (percent < 100) notify('sync', t('Syncing reading data'), t(label) + ' · ' + percent + '%', percent);
  }
  report(0, 'Preparing sync');
  try {
    await requestNotices();
    stage(10, 'Checking reading data');
    const db = await getDb();
    const key = 'local:sync:v1:' + user;
    const checkpoint = await db.getFirstAsync<{value: string}>('SELECT value FROM sync_state WHERE key=?', key);
    let local!: Snapshot;
    await db.withExclusiveTransactionAsync(async tx => { local = await snapshot(tx, true); });
    const hash = await signature(local);
    let previous: Checkpoint | undefined;
    // A lost or unreadable optimization marker only requires a full sync.
    try { if (checkpoint) previous = JSON.parse(checkpoint.value); } catch {}
    if (previous?.hash === hash && previous.preference === preference) {
      stage(20, 'Checking cloud revision');
      const status = await cloudStatus(user);
      await checkAccount(user);
      if (status && status.revision === previous.revision) {
        stage(100, 'Sync complete');
        notify('sync', t('Sync complete'), t(previous.missing ? 'Some books are missing on this device.' : 'Reading data is up to date.'));
        return { status, missing: Number(previous.missing), unchanged: true };
      }
    }
    stage(30, 'Checking for cloud changes');
    const data = await download(user, local, previous?.hash === hash ? undefined : previous);
    const remote = data ? validateSnapshot(data.payload) : null;
    stage(50, 'Matching books and annotations');
    const payload = combineReadingData(local, remote, preference);
    await checkAccount(user);
    let status;
    if (data && remote && sameContents(payload, remote)) {
      status = { revision: data.revision, updated_at: data.updated_at };
    } else {
      if (new TextEncoder().encode(JSON.stringify(payload)).length > 33554432) throw new Error('Snapshot too large');
      stage(65, 'Uploading changes to the cloud');
      // Compare and swap. Concurrent first uploads conflict on the owner primary key.
      const write = data
        ? supabase.from(table).update({ payload }).eq('user_id', user).eq('revision', data.revision)
        : supabase.from(table).insert({ user_id: user, payload });
      const saved = await write.select('revision,updated_at').maybeSingle();
      if (saved.error || !saved.data) throw new Error('Upload conflict or network failure');
      status = saved.data;
    }
    await checkAccount(user);
    stage(85, 'Finalizing cloud sync');
    let missing = 0;
    await db.withExclusiveTransactionAsync(async tx => {
      const current = await snapshot(tx, true);
      if (!sameContents(cloudCopy(local), cloudCopy(current))) throw new Error('Local data changed');
      const apply = !sameContents(payload, cloudCopy(current));
      if (apply) {
        stage(90, 'Applying cloud changes on this device');
        missing = (await mergeSnapshot(tx, payload, uuid, current)).missing;
      }
      const saved = apply ? await snapshot(tx, true) : current;
      const other = withoutReadingActivity(saved);
      const marker: Checkpoint = { hash: apply ? await signature(saved) : hash, revision: status.revision, preference, missing };
      if (sameContents(other, withoutReadingActivity(payload))) marker.otherHash = await signature(other);
      await tx.runAsync('INSERT OR REPLACE INTO sync_state(key,value) VALUES (?,?)', key, JSON.stringify(marker));
    });
    stage(100, 'Sync complete');
    notify('sync', t('Sync complete'), t(missing ? 'Some books are missing on this device.' : 'Reading data synced.'));
    return { status, missing, unchanged: false };
  } catch (error) {
    notify('sync', t('Sync failed'), t('Check your connection and try again.'));
    throw error;
  } finally { report(0, ''); }
}
