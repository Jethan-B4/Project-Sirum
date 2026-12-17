import { useDates } from '@/features/settings/useDates';
import { useEffect, useRef, useState } from 'react';
import { Platform, Text } from 'react-native';
import { Section, PrimaryButton, SegmentedControl } from '@/components/ui/controls';
import { useAuth } from '@/auth/session';
import { signInWithGoogle } from '@/auth/google';
import { cloudStatus, removeCloudCopy, syncReadingData } from '../backup/cloud';
import type { PreferenceSource } from '../backup/syncMerge';
import { useSettings } from './SettingsProvider';
import { SettingsPage } from './SettingsPage';

export default function SyncSettings() {
  const { session } = useAuth();
  return <AccountSync key={session?.user.id ?? 'offline'} />;
}

function AccountSync() {
  const formatDate = useDates();
  const { session, isLoading, signOut } = useAuth();
  const { reload } = useSettings();
  const [source, setSource] = useState<PreferenceSource>('cloud');
  const [status, setStatus] = useState<Awaited<ReturnType<typeof cloudStatus>>>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const lock = useRef(false);
  const user = session?.user.id;
  const generation = useRef(0);

  useEffect(() => {
    const request = ++generation.current;
    if (user) void cloudStatus(user).then(row => {
      if (generation.current === request) setStatus(row);
    }).catch(() => {
      if (generation.current === request) setMessage('Cloud status unavailable. Check your connection and Supabase setup.');
    });
    return () => { if (generation.current === request) generation.current = request + 1; };
  }, [user]);

  async function run(task: () => Promise<void>, failure: string) {
    if (lock.current) return;
    lock.current = true;
    generation.current++;
    setBusy(true);
    setMessage('');
    try { await task(); }
    catch { setMessage(failure); }
    finally { setBusy(false); lock.current = false; }
  }

  return <SettingsPage title="Sync">
    <Section title="Account" description={session ? 'Signed in as ' + (session.user.email ?? 'a Google user') :
      'Reading offline needs no account. Signing in alone does not upload your library.'}>
      {user ? <PrimaryButton label="Sign out on this device" ghost disabled={busy}
        onPress={() => void run(signOut, 'Could not sign out. Please try again.')} /> :
        <PrimaryButton label="Sign in with Google" disabled={isLoading || busy || Platform.OS === 'web'}
          onPress={() => void run(signInWithGoogle, 'Google sign-in failed. Check your connection and use a native Sirum build.')} />}
      {Platform.OS === 'web' && <Text className="font-ui text-mu">Open the mobile app to sign in.</Text>}
      {(busy || !!message) && <Text accessibilityLiveRegion="polite" className="font-ui text-tx">{busy ? 'Working…' : message}</Text>}
    </Section>
    {user && <Section title="Reading data" description="Sync now merges this device with your private Supabase copy. This includes titles, reading history, positions, bookmarks, notes, highlights, categories and reader preferences. Book files, covers, searches and device settings stay here.">
      <Text className="font-ui text-mu">{status ? 'Last cloud update · ' + formatDate(status.updated_at)
        : status === null ? 'No cloud copy yet.' : message ? 'Cloud status unavailable' : 'Cloud status pending'}</Text>
      <Text className="font-ui text-tx">Import the same book files on each device. The latest reading position and edits win. Deletions do not sync. Older items can return. Switching accounts keeps this device’s library, so check the account before syncing.</Text>
      <Text className="font-ui text-mu">When reading preferences differ, use</Text>
      <SegmentedControl<PreferenceSource> options={[[ 'cloud','Cloud'],['local','This device']]} value={source}
        onChange={setSource} disabled={busy} />
      <PrimaryButton label="Sync now" disabled={busy || confirm} onPress={() => void run(async () => {
        const result = await syncReadingData(user, source);
        await reload();
        setStatus(result.status);
        setMessage(result.missing ? 'Synced. Import the ' + result.missing + ' missing book files and sync again.' : 'Reading data synced.');
      }, 'Sync could not finish. Check your connection and retry to merge any changes.')} />
      {status && (confirm ? <>
        <Text className="font-ui text-tx">Delete the entire cloud copy? Books and data on your devices stay in place.</Text>
        <PrimaryButton label="Delete cloud copy" disabled={busy} onPress={() => void run(async () => {
          await removeCloudCopy(user, status.revision);
          setStatus(null);
          setConfirm(false);
          setMessage('Cloud copy deleted.');
        }, 'Could not delete this copy. Reopen Sync to check for changes.')} />
        <PrimaryButton label="Cancel" ghost disabled={busy} onPress={() => setConfirm(false)} />
      </> : <PrimaryButton label="Remove cloud data…" ghost disabled={busy} onPress={() => setConfirm(true)} />)}
    </Section>}
  </SettingsPage>;
}
