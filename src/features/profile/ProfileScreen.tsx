import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { useAuth } from '@/auth/session';
import { useChrome } from '@/components/chrome/app-bar';
import { PrimaryButton, Section } from '@/components/ui/controls';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { documents, type ReadingStats } from '@/db/repositories/documents';
import { Motif } from '@/theme/Backdrop';
import { looks } from '@/theme/personal';
import { discardPhoto, replacePhoto } from '@/theme/photos';
import { useAppTheme } from '@/theme/ThemeProvider';
import { SettingsPage } from '../settings/SettingsPage';
import { useSettings } from '../settings/SettingsProvider';
import { Avatar, useProfile } from './ProfileButtons';

function Meter({ value, label, detail }: { value: number; label: string; detail: string }) {
  const { accent, colors } = useAppTheme();
  return <View accessible accessibilityLabel={label + ', ' + detail} className="my-2">
    <View className="flex-row justify-between gap-3 mb-1">
      <Text className="font-ui text-tx flex-1">{label}</Text>
      <Text className="font-ui text-tx font-semibold">{detail}</Text>
    </View>
    <View style={{ height: 7, backgroundColor: colors.sf2, overflow: 'hidden', borderRadius: 4 }}>
      <View style={{ height: 7, backgroundColor: accent.hex, width: Math.round(value * 100) + '%' as `${number}%` }} />
    </View>
  </View>;
}

function Statistics({ stats }: { stats: ReadingStats }) {
  const { total, finished, reading } = stats;
  return <>
    <Section title="Reading progress" description="Across all books on this device, including any you marked manually.">
      {total ? <>
        <Text className="text-3xl font-ui text-accent font-bold">{total} {total === 1 ? 'book' : 'books'}</Text>
        <Meter label="Finished" value={finished / total} detail={String(finished)} />
        <Meter label="In progress" value={reading / total} detail={String(reading)} />
        <Meter label="Unread" value={(total - finished - reading) / total} detail={String(total - finished - reading)} />
        <Meter label="Average progress" value={stats.average} detail={Math.round(stats.average * 100) + '%'} />
      </> : <Text className="font-ui text-tx">Import a book to start your reading profile.</Text>}
    </Section>
    <Section title="Saved passages">
      {(['bookmarks', 'highlights', 'notes'] as const).map(key => <View key={key} className="flex-row justify-between py-2">
        <Text className="font-ui text-tx capitalize">{key}</Text>
        <Text className="font-ui text-tx font-semibold">{stats[key]}</Text>
      </View>)}
    </Section>
    {!!total && <Section title="Book formats">
      {stats.formats.map(row => <Meter key={row.format} label={row.format.toUpperCase()} value={row.total / total} detail={String(row.total)} />)}
    </Section>}
  </>;
}

export default function ProfileScreen() {
  const { name, uri, key, local } = useProfile();
  const { session } = useAuth();
  const { toast } = useChrome();
  const { setJson, remove } = useSettings();
  const { personal, accent, colors } = useAppTheme();
  const router = useRouter();
  const confirm = useConfirmation('person-outline');
  const [stats, setStats] = useState<ReadingStats | null>();
  const [saving, setSaving] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    documents.readingStats().then(value => { if (active) setStats(value); })
      .catch(() => { if (active) setStats(null); });
    return () => { active = false; };
  }, []));
  async function changePicture(clear = false) {
    if (saving) return;
    setSaving(true);
    try {
      if (clear) { await remove(key); discardPhoto(local); }
      else await replacePhoto('avatar', local, photo => setJson(key, photo));
    } catch { toast('Could not update your picture. Choose a readable image up to 32 MB.'); }
    finally { setSaving(false); }
  }
  return <SettingsPage title="Profile">
    <View className="rounded-2xl mb-3 overflow-hidden bg-surface">
      <View style={{ height: 98, backgroundColor: colors.sf2, alignItems: 'flex-end' }}>
        <View style={{ width: 180, height: 98, marginRight: 8 }}>
          <Motif look={personal.look === 'classic' ? 'custom' : personal.look} color={accent.hex} />
        </View>
      </View>
      <View className="px-4 pb-3" style={{ marginTop: -45 }}>
        <Avatar size={86} uri={uri} />
        <Text className="font-ui text-tx text-2xl font-bold mt-2">{name}</Text>
        <Text className="font-ui text-mu text-sm mb-1">{session ? 'Google account' : 'Reading offline'} · {looks[personal.look].title}</Text>
        {Platform.OS !== 'web' && <View className="flex-row flex-wrap items-center gap-x-2">
          <PrimaryButton disabled={saving} label="Change picture" onPress={() => changePicture()} />
          {local && <PrimaryButton disabled={saving} ghost label="Reset picture" onPress={() => confirm('Reset picture?',
            'Remove the local picture and use the default for this profile. Your original image stays on the device.',
            'Reset', () => changePicture(true))} />}
        </View>}
        <PrimaryButton ghost label="Personalize appearance" onPress={() => router.push({ pathname: '/settings-appearance', params: { section: 'Personalize' } })} />
      </View>
    </View>
    {stats ? <Statistics stats={stats} /> : <Text className="font-ui text-mu">{stats === null ? 'Could not read library statistics.' : 'Loading statistics…'}</Text>}
  </SettingsPage>;
}
