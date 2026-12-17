import { supabase } from '@/auth/supabase';
import { getDb } from '@/db/client';
import { uuid } from '@/lib/uuid';
import { mergeSnapshot, parseSnapshot, snapshot, type Snapshot } from './snapshot';
import { cloudCopy, combineReadingData, type PreferenceSource } from './syncMerge';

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
  return JSON.stringify({ ...cloudCopy(data), created: '' });
}
async function checkAccount(user: string) {
  if ((await supabase.auth.getSession()).data.session?.user.id !== user) throw new Error('Account changed');
}

let syncing = false;
export async function syncReadingData(user: string, preference: PreferenceSource) {
  if (syncing) throw new Error('Sync is already running');
  syncing = true;
  try {
    const { data, error } = await supabase.from(table).select('revision,payload').eq('user_id', user).maybeSingle();
    if (error) throw error;
    const remote = data ? parseSnapshot(JSON.stringify(data.payload)) : null;
    const db = await getDb();
    let local!: Snapshot;
    await db.withExclusiveTransactionAsync(async tx => { local = await snapshot(tx); });
    const payload = combineReadingData(local, remote, preference);
    if (new TextEncoder().encode(JSON.stringify(payload)).length > 33554432) throw new Error('Snapshot too large');
    await checkAccount(user);
    // Compare and swap. Concurrent first uploads conflict on the owner primary key.
    const write = data
      ? supabase.from(table).update({ payload }).eq('user_id', user).eq('revision', data.revision)
      : supabase.from(table).insert({ user_id: user, payload });
    const saved = await write.select('revision,updated_at').maybeSingle();
    if (saved.error || !saved.data) throw new Error('Upload conflict or network failure');
    await checkAccount(user);
    let missing = 0;
    await db.withExclusiveTransactionAsync(async tx => {
      if (signature(local) !== signature(await snapshot(tx))) throw new Error('Local data changed');
      missing = (await mergeSnapshot(tx, payload, uuid)).missing;
    });
    return { status: saved.data, missing };
  } finally { syncing = false; }
}
