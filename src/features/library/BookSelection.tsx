import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Switch, Text, View } from 'react-native';
import { useTranslate } from '@/features/settings/useTranslate';
import { haptics } from '@/lib/haptics';
import { useCoverEditor } from './CoverButton';
import { BottomSheet } from '@/components/ui/sheet';
import { PrimaryButton, SegmentedControl } from '@/components/ui/controls';
import { useChrome } from '@/components/chrome/app-bar';
import { categories, type LibraryCategory } from '@/db/repositories/categories';
import { documents, isFinished, type LibraryDocument } from '@/db/repositories/documents';
import { SelectionButton, SelectionTools, SelectionToolbar } from './SelectionTools';
import { removeDeviceFiles } from './removeFiles';

export function useBookSelection() {
  const [ids, setIds] = useState<Set<string> | null>(null);
  useFocusEffect(useCallback(() => () => setIds(null), []));
  useFocusEffect(useCallback(() => {
    if (!ids) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { setIds(null); return true; });
    return () => back.remove();
  }, [ids]));
  function toggle(book: LibraryDocument) {
    setIds(current => {
      const next = new Set(current);
      if (next.has(book.id)) next.delete(book.id); else next.add(book.id);
      return next;
    });
  }
  return { ids, setIds, toggle };
}

type Removal = 'category' | 'library' | 'device' | 'history' | 'reset';
const labels: Record<Removal,string> = {
  category: 'Remove from this category', library: 'Remove from library', device: 'Delete device copies',
  history: 'Hide from history', reset: 'Erase reading data',
};

export function BookSelection({ selection, visible, category, history, refresh }: {
  selection: ReturnType<typeof useBookSelection>; visible: LibraryDocument[]; category?: string; history?: boolean;
  refresh(): void | Promise<void>;
}) {
  const { ids, setIds } = selection;
  const { toast } = useChrome();
  const t = useTranslate();
  const router = useRouter();
  const { choose, editor } = useCoverEditor(refresh);
  const [sheet, setSheet] = useState<'remove' | 'organize'>();
  const [mode, setMode] = useState<Removal>('library');
  const [originals, setOriginals] = useState(false);
  const [move, setMove] = useState(false);
  const [groups, setGroups] = useState<LibraryCategory[]>([]);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const selected = visible.filter(b => ids?.has(b.id));
  const custom = category && category !== 'all';
  const modes: Removal[] = history ? ['history','reset'] : custom ? ['category','library','device'] : ['library','device'];
  useEffect(() => {
    if (sheet !== 'organize') return;
    let active = true;
    categories.list().then(rows => { if (active) setGroups(rows.filter(g => g.id !== 'all')); })
      .catch(() => { if (active) setError('Could not load categories.'); });
    return () => { active = false; };
  }, [sheet]);

  async function apply(destination?: string) {
    if (lock.current || !selected.length) return;
    lock.current = true; setBusy(true); setError('');
    const keys = selected.map(book => book.id);
    try {
      if (destination) {
        await categories.assignBooks(destination, keys, move);
        toast(move ? 'Books moved' : 'Books added to category');
      }
      else if (mode === 'category' && category) await categories.removeBooks(category, keys);
      else if (mode === 'library') {
        await documents.setRemoved(keys, true);
        toast('Removed from library', { label: 'Undo', onPress: async () => {
          try { await documents.setRemoved(keys, false); await refresh(); } catch { toast('Could not undo removal'); }
        } });
      } else if (mode === 'device') {
        const result = await removeDeviceFiles(selected, originals);
        if (result.errors.length) {
          const removed = new Set(result.removed);
          setIds(current => current && new Set(keys.filter(key => !removed.has(key)))); setError(result.errors.join('\n')); await refresh(); return;
        }
      } else await documents.clearHistory(keys, mode === 'reset');
      haptics.success();
      setIds(current => current && new Set()); setSheet(undefined); await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The change could not be saved.'); }
    finally { lock.current = false; setBusy(false); }
  }
  function open(which: 'remove' | 'organize') {
    setMode(modes[0]); setOriginals(false); setMove(false); setError(''); setSheet(which);
  }
  async function mark(finished: boolean) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const changed = await documents.markFinished(selected, finished);
      setIds(null);
      await refresh();
      toast(t(finished ? 'Finished' : 'Unfinished') + ' · ' + changed);
    } catch { toast('Could not update reading status.'); }
    finally { lock.current = false; setBusy(false); }
  }

  return <>
    <SelectionToolbar><View className="flex-row items-center px-2 flex-wrap">
      <SelectionButton icon="close" label="Exit selection" onPress={() => setIds(null)} />
      <Text className="font-ui text-tx flex-1">{selected.length} {t('selected')}</Text>
      <SelectionTools count={visible.length} selected={selected.length}
        onChange={action => setIds(new Set(visible.filter(b => action === 'all' || (action === 'invert' && !ids?.has(b.id))).map(b => b.id)))}
        actions={[
          { icon: 'checkmark-done-circle-outline', label: 'Mark as finished', disabled: busy || selected.every(isFinished), onPress: () => mark(true) },
          { icon: 'time-outline', label: 'Mark as unfinished', disabled: busy || !selected.some(isFinished), onPress: () => mark(false) },
          { icon: 'pricetags-outline', label: 'Add or move to category', disabled: busy || !selected.length, onPress: () => open('organize') },
          { icon: 'image-outline', label: 'Edit book cover', disabled: busy || selected.length !== 1 || !selected[0].local_uri, onPress: () => choose(selected[0]) },
          { icon: 'trash-outline', label: 'Remove selected entries', disabled: busy || !selected.length, onPress: () => open('remove') },
        ]} />
    </View></SelectionToolbar>
    {editor}
    <BottomSheet visible={!!sheet} onClose={() => { if (!busy) setSheet(undefined); }}
      title={sheet === 'organize' ? 'Organize selected books' : 'Remove selected entries?'}>
      <Text className="font-ui text-mu py-2">{selected.length} selected</Text>
      {sheet === 'organize' ? <>
        <SegmentedControl options={[[false,'Add to'],[true,'Move to']]} value={move} disabled={busy} onChange={setMove} />
        <Text className="font-ui text-mu py-2">{move ? 'Replace existing memberships with the chosen category.' : 'Keep existing category memberships.'}</Text>
        {groups.map(g => <PrimaryButton key={g.id} ghost disabled={busy} literal label={g.name} onPress={() => void apply(g.id)} />)}
        {!groups.length && <Text className="font-ui text-mu">Create a category in Settings to organize books.</Text>}
        {!groups.length && <PrimaryButton ghost label="Categories" onPress={() => {
          setSheet(undefined); router.push('/settings-categories');
        }} />}
      </> : <>
        <SegmentedControl options={modes.map(m => [m,labels[m]] as const)} value={mode} onChange={setMode} disabled={busy} />
        <Text className="font-ui text-mu py-2">{{ category: 'The books stay in your library and other categories.', library: 'Your reading data and local files are kept.',
          device: 'Permanently erase Sirum’s copies and remove these books from the library.', history: 'Keep progress, bookmarks, highlights and notes. Reading again returns the book to History.',
          reset: 'Permanently reset progress and completion tags and remove bookmarks, highlights and notes for these books. The book files stay in your library.' }[mode]}</Text>
        {mode === 'device' && <View className="flex-row items-center"><Text className="font-ui text-tx flex-1">Also erase matching originals in a folder I choose</Text>
          <Switch accessibilityLabel="Delete matching originals" disabled={busy} value={originals} onValueChange={setOriginals} /></View>}
        <PrimaryButton label={busy ? 'Saving…' : labels[mode]} disabled={busy || !selected.length} onPress={() => void apply()} />
      </>}
      {!!error && <Text accessibilityLiveRegion="polite" className="font-ui text-tx py-2">{error}</Text>}
      <PrimaryButton ghost label="Close" disabled={busy} onPress={() => setSheet(undefined)} />
    </BottomSheet>
  </>;
}
