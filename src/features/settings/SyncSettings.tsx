import { SirumIllustration } from '@/components/ui/sirum-art';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { useTranslate } from '@/features/settings/useTranslate';
import { useDates } from '@/features/settings/useDates';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Platform, Text, View } from 'react-native';
import { ButtonRow, Section, PrimaryButton, SegmentedControl } from '@/components/ui/controls';
import { useAuth } from '@/auth/session';
import { signInWithGoogle } from '@/auth/google';
import { observeSync, syncProgress, cloudStatus, removeCloudCopy, syncReadingData } from '../backup/cloud';
import type { PreferenceSource } from '../backup/syncMerge';
import { useSettings } from './SettingsProvider';
import { SettingsPage } from './SettingsPage';

export default function SyncSettings() {
  const { session } = useAuth();
  return <AccountSync key={session?.user.id ?? 'offline'} />;
}

function AccountSync() {
  const t = useTranslate();
  const formatDate = useDates();
  const { session, isLoading, signOut } = useAuth();
  const { reload } = useSettings();
  const [source, setSource] = useState<PreferenceSource>('cloud');
  const [status, setStatus] = useState<Awaited<ReturnType<typeof cloudStatus>>>();
  const [message, setMessage] = useState('');
  const [running, setBusy] = useState(false);
  const step = useSyncExternalStore(observeSync, syncProgress);
  const busy = running || !!step;
  const confirm = useConfirmation('cloud-outline');
  const lock = useRef(false);
  const user = session?.user.id;
  const generation = useRef(0);

  // Reopening Settings during a sync should refresh its status once the owner finishes.
  const syncingElsewhere = !!step && !running;
  useEffect(() => {
    if (syncingElsewhere) return;
    const request = ++generation.current;
    if (user) void cloudStatus(user).then(row => {
      if (generation.current === request) setStatus(row);
    }).catch(() => {
      if (generation.current === request) setMessage('Cloud status unavailable. Check your connection and Supabase setup.');
    });
    return () => { if (generation.current === request) generation.current = request + 1; };
  }, [user, syncingElsewhere]);

  async function run(task: () => Promise<void>, failure: string) {
    if (lock.current || syncProgress()) return;
    lock.current = true;
    generation.current++;
    setBusy(true);
    setMessage('');
    try { await task(); }
    catch { setMessage(failure); }
    finally { setBusy(false); lock.current = false; }
  }

  return <SettingsPage title="Sync">
    <Section title="Account" description={session ? t('Signed in as') + ' ' + (session.user.email ?? 'a Google user') :
      'Reading offline needs no account. Signing in alone does not upload your library.'}>
      {!user && <View className="items-center pb-2"><SirumIllustration name="sync" size={96} /></View>}
      {user ? <PrimaryButton label="Sign out on this device" ghost disabled={busy}
        onPress={() => confirm('Sign out?', 'Your library stays on this device. Sign in again to sync.', 'Sign out',
          () => void run(signOut, 'Could not sign out. Please try again.'))} /> :
        <PrimaryButton label="Sign in with Google" disabled={isLoading || busy || Platform.OS === 'web'}
          onPress={() => void run(signInWithGoogle, 'Google sign-in failed. Check your connection and use a native Sirum build.')} />}
      {Platform.OS === 'web' && <Text className="font-ui text-mu">Open the mobile app to sign in.</Text>}
      {!step && (busy || !!message) && <Text accessibilityLiveRegion="polite" className="font-ui text-tx">{busy ? t('Working…') : t(message)}</Text>}
    </Section>
    {user && <Section title="Reading data" description="Sync now merges this device with your private Supabase copy. This includes titles, reading history, positions, bookmarks, notes, highlights, categories and reader preferences. Book files, covers, searches and device settings stay here.">
      <Text className="font-ui text-mu">{status ? t('Last cloud update') + ' · ' + formatDate(status.updated_at)
        : t(status === null ? 'No cloud copy yet.' : message ? 'Cloud status unavailable' : 'Cloud status pending')}</Text>
      <Text className="font-ui text-tx">{t('Import the same book files on each device. The latest reading position and edits win. Deletions do not sync. Older items can return. Switching accounts keeps this device’s library, so check the account before syncing.')}</Text>
      <Text className="font-ui text-mu">{t('When reading preferences differ, use')}</Text>
      <SegmentedControl<PreferenceSource> options={[[ 'cloud','Cloud'],['local','This device']]} value={source}
        onChange={setSource} disabled={busy} />
      {step && <View accessibilityRole="progressbar" accessibilityLabel={t(step.label)}
        accessibilityValue={{ min: 0, max: 100, now: step.percent }} className="my-3 gap-2">
        <Text accessibilityLiveRegion="polite" className="font-ui text-tx">{t('Syncing reading data')} · {step.percent}%{'\n'}{t(step.label)}</Text>
        <View className="rounded-full h-2 overflow-hidden bg-line">
          <View className="h-full bg-accent" style={{ width: (step.percent + '%') as import('react-native').DimensionValue }} />
        </View>
      </View>}
      <ButtonRow>
        <PrimaryButton label="Sync now" disabled={busy} onPress={() => confirm(
          'Sync reading data?', 'Sync with ' + (session?.user.email ?? 'your Google account') +
            '\n\nUpload and download changes to positions, notes, bookmarks and categories. Newer edits win. ' +
            (source === 'cloud' ? 'Cloud preferences take priority.' : 'This device’s preferences take priority.') +
            '\n\nBook files stay on this device.', 'Sync now', () => void run(async () => {
              const result = await syncReadingData(user, source, t);
              if (!result.unchanged) await reload();
              setStatus(result.status);
              setMessage(result.missing ? 'Synced. Import the ' + result.missing + ' missing book files and sync again.' : result.unchanged ? 'Reading data is up to date.' : 'Reading data synced.');
            }, 'Sync could not finish. Check your connection and retry to merge any changes.'))} />
        {status && <PrimaryButton label="Remove cloud data…" ghost disabled={busy} onPress={() => confirm(
          'Delete cloud copy?', 'This deletes all synced reading data for ' + (session?.user.email ?? 'this account') +
            '. Books and reading data on your devices stay in place.', 'Delete cloud copy', () => void run(async () => {
              await removeCloudCopy(user, status.revision);
              setStatus(null);
              setMessage('Cloud copy deleted.');
            }, 'Could not delete this copy. Reopen Sync to check for changes.'), true)} />}
      </ButtonRow>
    </Section>}
  </SettingsPage>;
}
