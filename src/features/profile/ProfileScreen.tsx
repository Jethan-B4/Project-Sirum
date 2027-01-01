import { ProfilePassages } from './ProfilePassages';
import { PageFrame } from '@/components/ui/PagedList';
import { useIsFocused, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { usePhotoCrop } from '@/theme/usePhotoCrop';
import { MotionModal } from '@/components/ui/MotionModal';
import { RippleButton } from '@/components/ui/RippleButton';
import { Icon } from '@/components/ui/icon';
import { ReaderImagePopup } from '../reader/ReaderImagePopup';
import { useAuth } from '@/auth/session';
import { useChrome } from '@/components/chrome/app-bar';
import { PrimaryButton, Section } from '@/components/ui/controls';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { documents, isFinished, type ProfileBook, type ProfilePage, type ReadingMetric, type ReadingStats } from '@/db/repositories/documents';
import { Motif } from '@/theme/Backdrop';
import { looks } from '@/theme/personal';
import { discardPhoto, replacePhoto } from '@/theme/photos';
import { useAppTheme } from '@/theme/ThemeProvider';
import { SettingsPage } from '../settings/SettingsPage';
import { useSettings } from '../settings/SettingsProvider';
import { Avatar, useAvatarFrame, useProfile } from './ProfileButtons';

type OpenBook = (book: ProfileBook, metric: ReadingMetric) => void;

function BookList({ metric, revision, open }: { metric: ReadingMetric; revision: number; open: OpenBook }) {
  const [request, setRequest] = useState({ index: 0, step: 0 });
  const [page, setPage] = useState<ProfilePage | null>();
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    let active = true;
    documents.profileBooks(metric, request.index).then(result => {
      if (!active) return;
      setPage(result);
      if (result.index !== request.index) setRequest({ index: result.index, step: 0 });
    }).catch(() => { if (active) setPage(null); });
    return () => { active = false; };
  }, [metric, revision, focused, request.index]);
  const books = page?.rows;
  if (!page || !books?.length) return <Text className="font-ui text-mu py-3">{page === null ? 'Could not load books.' :
    books ? 'No matching books.' : 'Loading books…'}</Text>;
  return <View className="bg-surface-2 rounded-xl px-3 mb-2">
    <PageFrame index={page.index} total={page.total} step={request.step} onChange={setRequest}>
      {books.map(book => <RippleButton key={book.id} accessibilityRole="button"
        accessibilityHint="View annotations and bookmarks" onPress={() => open(book, metric)}
        className="border-t border-line py-3 flex-row items-center gap-1">
        <View className="flex-1 gap-1">
          <Text numberOfLines={2} className="font-ui text-tx font-semibold">{book.title}</Text>
          <Text numberOfLines={1} className="font-ui text-sm text-mu">{book.format.toUpperCase()} · {Math.round((book.percent ?? 0) * 100)}%{isFinished(book) ? ' · Finished' : ''}{book.author ? ' · ' + book.author : ''}</Text>
          <View className="flex-row items-center gap-2 flex-wrap">
            {(['bookmarks', 'highlights', 'notes'] as const).map(key => <View key={key} className="flex-row items-center gap-1">
              <Icon size={15} tone="accent" name={key === 'bookmarks' ? 'bookmark-outline' : key === 'notes' ? 'document-text-outline' : 'pencil-outline'} />
              <Text className="font-ui text-sm text-mu" accessibilityLabel={key + ' ' + book[key]}>{book[key]}</Text>
            </View>)}
          </View>
        </View>
        <Icon name="chevron-forward" tone="muted" size={16} />
      </RippleButton>)}
    </PageFrame>
  </View>;
}

function Statistics({ stats, revision, open }: { stats: ReadingStats; revision: number; open: OpenBook }) {
  const { total, finished, reading } = stats;
  const { accent, colors } = useAppTheme();
  const [expanded, setExpanded] = useState<ReadingMetric>();
  function metric(id: ReadingMetric, label: string, count: number, ratio?: number) {
    const on = expanded === id;
    return <View key={id}>
      <RippleButton accessibilityRole="button" aria-expanded={on}
        onPress={() => setExpanded(on ? undefined : id)} className="min-h-12 justify-center py-2 gap-2">
        <View className="flex-row items-center gap-2">
          <Text className="font-ui text-tx flex-1">{label}</Text>
          <Text className="font-ui text-tx font-semibold">{count}{id === 'all' ? '%' : ''}</Text>
          <Icon name={on ? 'chevron-up' : 'chevron-down'} tone="accent" size={16} />
        </View>
        {ratio !== undefined && <View style={{ height: 6, backgroundColor: colors.sf2, overflow: 'hidden', borderRadius: 4 }}>
          <View style={{ height: 6, backgroundColor: accent.hex, width: `${Math.round(ratio * 100)}%` }} />
        </View>}
      </RippleButton>
      {on && <BookList metric={id} revision={revision} open={open} />}
    </View>;
  }
  return <>
    <Section title="Reading progress" description="Tap a statistic to see its books on this device.">
      {total ? <>
        {metric('all', 'Average progress', Math.round(stats.average * 100), stats.average)}
        <Text className="font-ui text-accent font-semibold mt-3">{total} {total === 1 ? 'book' : 'books'}</Text>
        {metric('finished', 'Finished', finished, finished / total)}
        {metric('reading', 'In progress', reading, reading / total)}
        {metric('unread', 'Unread', total - finished - reading, (total - finished - reading) / total)}
      </> : <Text className="font-ui text-tx">Import a book to start your reading profile.</Text>}
    </Section>
    <Section title="Saved passages">
      {metric('bookmarks', 'Bookmarks', stats.bookmarks)}
      {metric('highlights', 'Highlights', stats.highlights)}
      {metric('notes', 'Notes', stats.notes)}
    </Section>
    {!!total && <Section title="Book formats">
      {stats.formats.map(row => metric(row.format as ReadingMetric, row.format.toUpperCase(), row.total, row.total / total))}
    </Section>}
  </>;
}

export default function ProfileScreen() {
  const { name, uri, key, local } = useProfile();
  const avatarFrame = useAvatarFrame(86);
  const { session } = useAuth();
  const { toast } = useChrome();
  const { setJson, remove } = useSettings();
  const { personal, accent, colors } = useAppTheme();
  const router = useRouter();
  const confirm = useConfirmation('person-outline');
  const [selection, setSelection] = useState<{ book: ProfileBook; initial: 'ann' | 'bm' }>();
  const [revision, setRevision] = useState(0);
  const close = useCallback(() => setSelection(undefined), []);
  const [stats, setStats] = useState<ReadingStats | null>();
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState(false);
  const { frame, editor } = usePhotoCrop();
  const afterClose = useRef<() => void>(undefined);
  function dismissPicture(task?: () => void) {
    setViewing(false);
    if (Platform.OS === 'ios') afterClose.current = task;
    else task?.();
  }
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    let active = true;
    documents.readingStats().then(value => { if (active) setStats(value); })
      .catch(() => { if (active) setStats(null); });
    return () => { active = false; };
  }, [revision, focused]);
  async function changePicture(clear = false) {
    if (saving) return;
    setSaving(true);
    try {
      if (clear) { await remove(key); discardPhoto(local); }
      else await replacePhoto('avatar', local, frame, photo => setJson(key, photo));
    } catch { toast('Could not update your picture. Choose a readable image up to 32 MB.'); }
    finally { setSaving(false); }
  }
  return <>
    {editor}
    <MotionModal visible={viewing} statusBarTranslucent navigationBarTranslucent onRequestClose={() => dismissPicture()}
      onDismiss={() => { const task = afterClose.current; afterClose.current = undefined; task?.(); }}>
      <ReaderImagePopup image={{ uri: uri ?? '', label: name }} onClose={() => dismissPicture()}
        placeholder={<Avatar size={116} />}
        actions={Platform.OS !== 'web' && <>
          {local && <PrimaryButton disabled={saving} ghost label="Reset picture" onPress={() => dismissPicture(() =>
            confirm('Reset picture?', 'Remove the local picture and use the default for this profile. Your original image stays on the device.',
              'Reset', () => changePicture(true)))} />}
          <PrimaryButton disabled={saving} label="Change picture" onPress={() => dismissPicture(() => changePicture())} />
        </>} />
    </MotionModal>
    <View style={{ flex: 1 }} accessibilityElementsHidden={!!selection} importantForAccessibility={selection ? 'no-hide-descendants' : 'auto'}>
    <SettingsPage title="Profile">
    <View className="rounded-2xl mb-3 overflow-hidden bg-surface">
      <View style={{ height: 98, backgroundColor: colors.sf2, alignItems: 'flex-end' }}>
        <View style={{ width: 180, height: 98, marginRight: 8 }}>
          <Motif look={personal.look === 'classic' ? 'custom' : personal.look} color={accent.hex} />
        </View>
      </View>
      <View className="px-4 pb-3" style={{ marginTop: -45 }}>
        <RippleButton rippleFrame={avatarFrame} accessibilityRole="button" disabled={saving} accessibilityLabel="View profile picture"
          onPress={() => setViewing(true)} className="self-start">
          <Avatar size={86} uri={uri} />
          <View className="absolute bottom-0 right-0 p-1 rounded-full bg-surface border border-line">
            <Icon name="camera-outline" size={18} tone="accent" />
          </View>
        </RippleButton>
        <Text className="font-ui text-tx text-2xl font-bold mt-2">{name}</Text>
        <Text className="font-ui text-mu text-sm mb-1">{session ? 'Google account' : 'Reading offline'} · {looks[personal.look].title}</Text>
        {saving && <Text className="text-mu font-ui" accessibilityLiveRegion="polite">Preparing picture…</Text>}
        <PrimaryButton ghost label="Personalize appearance" onPress={() => router.push({ pathname: '/settings-appearance', params: { section: 'Personalize' } })} />
      </View>
    </View>
    {stats ? <Statistics stats={stats} revision={revision} open={(book, metric) => setSelection({
      book, initial: metric === 'bookmarks' || (!book.highlights && book.bookmarks) ? 'bm' : 'ann',
    })} /> : <Text className="font-ui text-mu">{stats === null ? 'Could not read library statistics.' : 'Loading statistics…'}</Text>}
    </SettingsPage>
    </View>
    {selection && <ProfilePassages selection={selection} close={close} refresh={() => setRevision(n => n + 1)} />}
  </>;
}
