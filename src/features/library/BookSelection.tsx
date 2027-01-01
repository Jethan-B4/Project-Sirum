import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Keyboard, Text, TextInput, View } from 'react-native';
import { useTranslate } from '@/features/settings/useTranslate';
import { haptics } from '@/lib/haptics';
import { useCoverEditor } from './CoverButton';
import { BottomSheet } from '@/components/ui/sheet';
import { PrimaryButton, SegmentedControl, ToggleRow } from '@/components/ui/controls';
import { useChrome } from '@/components/chrome/app-bar';
import { categories, categoryNameError, type CategoryDestination } from '@/db/repositories/categories';
import { useAppTheme } from '@/theme/ThemeProvider';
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
  const { colors } = useAppTheme();
  const { choose, editor } = useCoverEditor(refresh);
  const [sheet, setSheet] = useState<'remove' | 'organize'>();
  const [mode, setMode] = useState<Removal>('library');
  const [originals, setOriginals] = useState(false);
  const [move, setMove] = useState(false);
  const [groups, setGroups] = useState<Awaited<ReturnType<typeof categories.destinations>>>();
  const [newName, setNewName] = useState<string>();
  const [destination, setDestination] = useState<string>();
  const [query, setQuery] = useState('');
  const confirm = useConfirmation('book-outline');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const selected = useMemo(() => visible.filter(b => ids?.has(b.id)), [visible, ids]);
  const custom = category && category !== 'all';
  const modes: Removal[] = history ? ['history','reset'] : custom ? ['category','library','device'] : ['library','device'];
  useEffect(() => {
    if (sheet !== 'organize') return;
    let active = true;
    categories.destinations(selected.map(book => book.id)).then(rows => { if (active) setGroups(rows); })
      .catch(() => { if (active) setError('Could not load categories.'); });
    return () => { active = false; };
  }, [sheet, selected]);
  const canMove = !!custom && groups?.find(g => g.id === category)?.included === selected.length;
  const moving = move && canMove;
  const creating = newName !== undefined;
  const nameError = creating && groups ? categoryNameError(newName, groups) : undefined;
  const matches = groups?.filter(g => g.name.toLowerCase().includes(query.trim().toLowerCase()));
  const target = matches?.find(g => g.id === destination && (moving ? g.id !== category : g.included < selected.length));
  const saveLabel = creating ? (moving ? 'Create & move' : 'Create & add') : moving ? 'Move books' : 'Add books';

  async function apply(to?: CategoryDestination) {
    if (lock.current || !selected.length) return;
    lock.current = true; setBusy(true); setError('');
    const keys = selected.map(book => book.id);
    try {
      if (to) {
        await categories.assignBooks(to, keys, moving ? category : undefined);
        toast(moving ? 'Books moved' : 'Books added to category');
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
      if (to) setIds(null);
      else setIds(current => current && new Set());
      setSheet(undefined);
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The change could not be saved.'); }
    finally { lock.current = false; setBusy(false); }
  }
  function open(which: 'remove' | 'organize') {
    setDestination(undefined); setQuery(''); setGroups(undefined); setNewName(undefined);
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
      footer={sheet === 'organize' ? <View className="border-t border-line flex-row flex-wrap items-center justify-between px-4 py-1 gap-x-2">
        <PrimaryButton ghost label="Cancel" disabled={busy} onPress={() => setSheet(undefined)} />
        <PrimaryButton label={busy ? 'Saving…' : saveLabel} disabled={busy || !groups || (creating ? !!nameError : !target)}
          onPress={() => {
            if (creating && !nameError) void apply({ name: newName });
            else if (target) void apply({ id: target.id });
          }} />
      </View> : undefined}>
      <View className="flex-row items-center justify-between gap-2">
        <Text className="font-ui text-mu py-2 shrink">{selected.length} {t('selected')}</Text>
        {sheet === 'organize' && groups && <RippleButton accessibilityRole="button" disabled={busy}
          className="flex-row items-center gap-1 min-h-12 shrink rounded-lg px-1"
          onPress={() => {
            Keyboard.dismiss();
            setError('');
            setNewName(creating ? undefined : query.trim().slice(0, 80));
          }}>
          <Icon name={creating ? 'list-outline' : 'add'} size={21} tone="accent" />
          <Text className="font-ui font-semibold text-accent shrink">{t(creating ? 'Existing categories' : 'New category')}</Text>
        </RippleButton>}
      </View>
      {sheet === 'organize' ? <>
        <SegmentedControl options={[[false,'Add to'],[true,'Move to']]} value={moving} disabled={busy}
          disabledOption={canMove ? undefined : true}
          onChange={value => { setMove(value); setDestination(undefined); setError(''); }} />
        <Text className="font-ui text-mu py-2">{moving ? 'Remove these books from all other categories.' :
          canMove || creating ? 'Keep existing categories.' : 'To move books, select them in a custom category.'}</Text>
        {creating ? <>
          <TextInput autoFocus accessibilityLabel="New category name" placeholder="New category name"
            placeholderTextColor={colors.mu} editable={!busy} returnKeyType="done" maxLength={80}
            value={newName} onChangeText={text => { setNewName(text); setError(''); }}
            className="min-h-12 rounded-xl border border-line px-3 font-ui text-tx" />
          {!!newName && !!nameError && <Text accessibilityLiveRegion="polite" className="font-ui text-tx pt-2">{nameError}</Text>}
        </> : <>
        {groups && groups.length > 5 && <SearchField autoFocus={false} value={query}
          onChangeText={q => { setQuery(q); setDestination(undefined); }} placeholder="Find a category" />}
        {!groups && !error && <Text className="font-ui text-mu">Loading categories…</Text>}
        <View accessibilityRole="radiogroup">
          {matches?.map(g => {
            const checked = destination === g.id;
            const full = g.included === selected.length;
            const disabled = busy || (moving ? g.id === category : full);
            return <RippleButton key={g.id} accessibilityRole="radio" accessibilityState={{ checked, disabled }}
              disabled={disabled} onPress={() => { setDestination(g.id); setError(''); }}
              style={{ opacity: disabled ? 0.55 : 1 }}
              className={'flex-row items-center gap-3 min-h-14 px-3 py-2 rounded-xl' + (checked ? ' bg-surface-2' : '')}>
              <Icon name="folder-outline" tone={checked ? 'accent' : 'muted'} size={22} />
              <View className="flex-1">
                <Text className="font-ui text-tx text-base">{g.name}</Text>
                <Text className="font-ui text-mu text-sm">{g.total} {g.total === 1 ? 'book' : 'books'}
                  {g.id === category && canMove ? ' · Current category' : full ? ' · Already includes all' : g.included ? ' · ' + g.included + ' selected here' : ''}</Text>
              </View>
              <Icon name={checked ? 'radio-button-on' : 'radio-button-off'} tone={checked ? 'accent' : 'muted'} size={22} />
            </RippleButton>;
          })}
        </View>
        {!!groups?.length && !matches?.length && <Text className="font-ui text-mu py-3">No matching categories.</Text>}
        {groups?.length === 0 && <Text className="font-ui text-mu">Tap New category to create your first one.</Text>}
        </>}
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
