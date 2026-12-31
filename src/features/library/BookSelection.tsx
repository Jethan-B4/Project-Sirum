import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Text, View } from 'react-native';
import { useTranslate } from '@/features/settings/useTranslate';
import { haptics } from '@/lib/haptics';
import { useCoverEditor } from './CoverButton';
import { BottomSheet } from '@/components/ui/sheet';
import { PrimaryButton, SegmentedControl, ToggleRow } from '@/components/ui/controls';
import { useChrome } from '@/components/chrome/app-bar';
import { categories, type LibraryCategory } from '@/db/repositories/categories';
import { Icon } from '@/components/ui/icon';
import { RippleButton } from '@/components/ui/RippleButton';
import { SearchField } from '@/components/ui/SearchTransition';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { documents, needsCompletion, type LibraryDocument } from '@/db/repositories/documents';
import { SelectionButton, SelectionTools } from './SelectionTools';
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
  const [groups, setGroups] = useState<(LibraryCategory & { included: number })[]>();
  const [destination, setDestination] = useState<string>();
  const [query, setQuery] = useState('');
  const confirm = useConfirmation('book-outline');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const selected = visible.filter(b => ids?.has(b.id));
  const custom = category && category !== 'all';
  const modes: Removal[] = history ? ['history','reset'] : custom ? ['category','library','device'] : ['library','device'];
  useEffect(() => {
    if (sheet !== 'organize') return;
    let active = true;
    Promise.all([categories.list(), categories.memberships()]).then(([rows, memberships]) => {
      if (!active) return;
      const counts = new Map<string, number>();
      for (const m of memberships) if (ids?.has(m.document_id)) {
        counts.set(m.category_id, (counts.get(m.category_id) ?? 0) + 1);
      }
      setGroups(rows.filter(g => g.id !== 'all').map(g => ({ ...g, included: counts.get(g.id) ?? 0 })));
    })
      .catch(() => { if (active) setError('Could not load categories.'); });
    return () => { active = false; };
  }, [sheet, ids]);
  const matches = groups?.filter(g => g.name.toLowerCase().includes(query.trim().toLowerCase()));
  const target = groups?.find(group => group.id === destination);

  async function apply(targetId?: string) {
    if (lock.current || !selected.length) return;
    lock.current = true; setBusy(true); setError('');
    const keys = selected.map(book => book.id);
    try {
      if (targetId) {
        await categories.assignBooks(targetId, keys, move);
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
      if (targetId) setIds(null);
      else setIds(current => current && new Set());
      setSheet(undefined);
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The change could not be saved.'); }
    finally { lock.current = false; setBusy(false); }
  }
  function open(which: 'remove' | 'organize') {
    setDestination(undefined); setQuery(''); setGroups(undefined);
    setMode(modes[0]); setOriginals(false); setMove(false); setError(''); setSheet(which);
  }
  function askToMark(finished: boolean) {
    const count = selected.filter(b => needsCompletion(b, finished)).length;
    const action = finished ? 'Mark as finished' : 'Mark as unfinished';
    confirm(action + '?', 'Move ' + count + (count === 1 ? ' book' : ' books') +
      (finished ? ' to the end (100%).' : ' to the beginning (0%).') +
      ' This replaces the saved position. Bookmarks, highlights and notes stay in place.', action, () => void mark(finished));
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
    <View className="flex-row items-center px-2 flex-wrap">
      <SelectionButton icon="close" label="Exit selection" onPress={() => setIds(null)} />
      <Text className="font-ui text-tx flex-1">{selected.length} {t('selected')}</Text>
      <SelectionTools count={visible.length} selected={selected.length}
        onChange={action => setIds(new Set(visible.filter(b => action === 'all' || (action === 'invert' && !ids?.has(b.id))).map(b => b.id)))}
        actions={[
          { icon: 'checkmark-done-circle-outline', label: 'Mark as finished', disabled: busy || !selected.some(b => needsCompletion(b, true)), onPress: () => askToMark(true) },
          { icon: 'time-outline', label: 'Mark as unfinished', disabled: busy || !selected.some(b => needsCompletion(b, false)), onPress: () => askToMark(false) },
          { icon: 'pricetags-outline', label: 'Add or move to category', disabled: busy || !selected.length, onPress: () => open('organize') },
          { icon: 'image-outline', label: 'Edit book cover', disabled: busy || selected.length !== 1 || !selected[0].local_uri, onPress: () => choose(selected[0]) },
          { icon: 'trash-outline', label: 'Remove selected entries', disabled: busy || !selected.length, onPress: () => open('remove') },
        ]} />
    </View>
    {editor}
    <BottomSheet visible={!!sheet} onClose={() => { if (!busy) setSheet(undefined); }}
      title={sheet === 'organize' ? 'Organize selected books' : 'Remove selected entries?'} avoidKeyboard
      footer={sheet === 'organize' ? <View className="border-t border-line flex-row items-center justify-between px-4 py-1 gap-2">
        <PrimaryButton ghost label="Cancel" disabled={busy} onPress={() => setSheet(undefined)} />
        <PrimaryButton label={busy ? 'Saving…' : move ? 'Move books' : 'Add books'} disabled={!target || busy}
          onPress={() => { if (target) void apply(target.id); }} />
      </View> : undefined}>
      <Text className="font-ui text-mu py-2">{selected.length} selected</Text>
      {sheet === 'organize' ? <>
        <SegmentedControl options={[[false,'Add to'],[true,'Move to']]} value={move} disabled={busy}
          onChange={value => { setMove(value); setDestination(undefined); }} />
        <Text className="font-ui text-mu py-2">{move ? 'Remove these books from all other categories.' : 'Keep these books in their current categories.'}</Text>
        {groups && groups.length > 5 && <SearchField autoFocus={false} value={query}
          onChangeText={q => { setQuery(q); setDestination(undefined); }} placeholder="Find a category" />}
        {!groups && !error && <Text className="font-ui text-mu">Loading categories…</Text>}
        <View accessibilityRole="radiogroup">
          {matches?.map(g => {
            const checked = destination === g.id;
            const full = g.included === selected.length;
            const disabled = busy || (!move && full);
            return <RippleButton key={g.id} accessibilityRole="radio" accessibilityState={{ checked, disabled }}
              disabled={disabled} onPress={() => setDestination(g.id)}
              className={'flex-row items-center gap-3 min-h-14 px-3 py-2 rounded-xl' + (checked ? ' bg-surface-2' : '')}>
              <Icon name="folder-outline" tone={checked ? 'accent' : 'muted'} size={22} />
              <View className="flex-1">
                <Text className="font-ui text-tx text-base">{g.name}</Text>
                <Text className="font-ui text-mu text-sm">{g.total} {g.total === 1 ? 'book' : 'books'}
                  {full ? ' · Already includes all' : g.included ? ' · ' + g.included + ' selected here' : ''}</Text>
              </View>
              <Icon name={checked ? 'radio-button-on' : 'radio-button-off'} tone={checked ? 'accent' : 'muted'} size={22} />
            </RippleButton>;
          })}
        </View>
        {!!groups?.length && !matches?.length && <Text className="font-ui text-mu py-3">No matching categories.</Text>}
        {groups?.length === 0 && <Text className="font-ui text-mu">Create a category in Settings to organize books.</Text>}
        {groups?.length === 0 && <PrimaryButton ghost label="Categories" onPress={() => {
          setSheet(undefined); router.push('/settings-categories');
        }} />}
      </> : <>
        <SegmentedControl options={modes.map(m => [m,labels[m]] as const)} value={mode} onChange={setMode} disabled={busy} />
        <Text className="font-ui text-mu py-2">{{ category: 'The books stay in your library and other categories.', library: 'Your reading data and local files are kept.',
          device: 'Permanently erase Sirum’s copies and remove these books from the library.', history: 'Keep progress, bookmarks, highlights and notes. Reading again returns the book to History.',
          reset: 'Permanently reset progress and completion tags and remove bookmarks, highlights and notes for these books. The book files stay in your library.' }[mode]}</Text>
        {mode === 'device' && <ToggleRow label="Also erase matching originals in a folder I choose"
          disabled={busy} value={originals} onChange={setOriginals} />}
        <PrimaryButton label={busy ? 'Saving…' : labels[mode]} disabled={busy || !selected.length} onPress={() => void apply()} />
      </>}
      {!!error && <Text accessibilityLiveRegion="polite" className="font-ui text-tx py-2">{error}</Text>}
      {sheet !== 'organize' && <PrimaryButton ghost label="Close" disabled={busy} onPress={() => setSheet(undefined)} />}
    </BottomSheet>
  </>;
}
