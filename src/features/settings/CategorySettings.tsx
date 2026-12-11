import { SortableEntries } from '@/components/ui/SortableEntries';
import { useLibraryOrder } from '@/features/library/useLibraryOrder';
import { SettingKeys } from '@/lib/settingsKeys';
import { useScrollIndicator, useSettings } from '@/features/settings/SettingsProvider';
import { ContentTransition, SettingsPlaceholder } from '@/components/ui/ContentTransition';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { BookListPlaceholder } from '@/features/library/BookListPlaceholder';
import { BookSelection, useBookSelection } from '@/features/library/BookSelection';
import { EntryDetails, ViewChoice, type EntryView } from '@/features/library/EntryView';
import { Pressable, Text, TextInput, View } from 'react-native';
import { AppBar, Screen, useChrome } from '@/components/chrome/app-bar';
import { Icon, IconButton } from '@/components/ui/icon';
import { PrimaryButton } from '@/components/ui/controls';
import { pressFeedback } from '@/components/ui/press-feedback';
import { categories, type CategoryBook, type LibraryCategory } from '@/db/repositories/categories';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function CategorySettings() {
  const { category, from } = useLocalSearchParams<{ category?: string; from?: string }>();
  return <CategoryPage key={category ?? ''} id={category} from={from} />;
}

function CategoryPage({ id, from }: { id?: string; from?: string }) {
  const showScrollbar = useScrollIndicator('main');
  const router = useRouter();
  const { colors } = useAppTheme();
  const { toast } = useChrome();
  const [groups, setGroups] = useState<LibraryCategory[]>([]);
  const [books, setBooks] = useState<CategoryBook[]>([]);
  const [name, setName] = useState('');
  const selection = useBookSelection();
  const [entryView, setEntryView] = useState<EntryView>('book');
  const [editingBooks, setEditingBooks] = useState(false);
  const [remove, setRemove] = useState<string>();
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const revision = useRef(0);
  const { get } = useSettings();
  const orderMode = get(SettingKeys.libraryOrderMode);
  const sort = get(SettingKeys.librarySort);
  const sortDirection = get(SettingKeys.librarySortDirection);
  const refresh = useCallback(async () => {
    const request = ++revision.current;
    try {
      const [rows, members] = await Promise.all([categories.list(), id ? categories.books(id, { orderMode, sort, sortDirection }) : []]);
      if (request !== revision.current) return;
      setGroups(rows);
      setBooks(members);
      setStatus('ready');
    } catch {
      if (request === revision.current) setStatus('error');
    }
  }, [id, orderMode, sort, sortDirection]);
  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { revision.current++; };
  }, [refresh]));

  async function change(write: () => Promise<void>) {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    try {
      await write();
      await refresh();
    } catch {
      toast('Could not save the category change');
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  function add() {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (groups.some(group => group.name.toLowerCase() === trimmed.toLowerCase())) {
      toast('A category with that name already exists');
      return;
    }
    void change(async () => { await categories.create(trimmed); setName(''); });
  }
  const baseIds = useMemo(() => books.map(book => book.id), [books]);
  const { ids, move: moveBook } = useLibraryOrder(baseIds);
  const visible = useMemo(() => {
    const byId = new Map(books.map(book => [book.id, book]));
    return ids.map(key => byId.get(key)!).filter(book => editingBooks || book.included);
  }, [books, ids, editingBooks]);
  const current = groups.find(group => group.id === id);
  return <Screen showNav={false}>
    {id && selection.ids ? <BookSelection selection={selection} visible={visible} category={id} refresh={refresh} /> :
      <AppBar title={current?.name ?? 'Categories'} leading="back" count={current?.total} />}
    <ContentTransition loading={status === 'loading'} placeholder={
      id ? <BookListPlaceholder /> : <SettingsPlaceholder />}>
      {status === 'error' ? <PrimaryButton label="Retry loading categories" onPress={refresh} /> :
      id ? <SortableEntries label={book => book.title} disabled={busy || editingBooks || !!selection.ids}
        onDrop={(_items, moved, target) => moveBook(moved.id, target.id)} showsVerticalScrollIndicator={showScrollbar} data={visible} keyExtractor={book => book.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        ListHeaderComponent={<View><ViewChoice value={entryView} onChange={setEntryView} />
          {id !== 'all' && !selection.ids && <PrimaryButton ghost label={editingBooks ? 'Done' : 'Edit books'}
            onPress={() => setEditingBooks(value => !value)} />}</View>}
        ListEmptyComponent={<Text className="py-4 font-ui text-mu">{books.length ? 'This category is empty.' : 'Your library is empty.'}</Text>}
        renderItem={({ item }) => {
          const checked = selection.ids ? selection.ids.has(item.id) : editingBooks && !!item.included;
          return <Pressable disabled={busy} accessibilityRole={selection.ids || editingBooks ? 'checkbox' : 'button'}
            accessibilityState={{ checked }} onLongPress={() => selection.toggle(item)}
            onPress={() => {
              if (selection.ids) selection.toggle(item);
              else if (editingBooks) void change(() => categories.setIncluded(id, item.id, !item.included));
              else router.push(('/reader/' + item.id) as never);
            }}
            className={`min-h-14 flex-row items-center gap-3 border-b border-line py-2 ${pressFeedback}`}
            style={checked && { backgroundColor: colors.sf2 }}>
            {(selection.ids || editingBooks) && <Icon name={checked ? 'checkbox' : 'square-outline'} tone={checked ? 'accent' : 'muted'} />}
            <EntryDetails view={entryView} title={item.title} author={item.author} cover={item.cover_uri}
              name={item.import_name} path={item.local_uri} size={item.size_bytes} format={item.format} />
          </Pressable>;
        }} /> :
      <SortableEntries data={groups.slice(1)} keyExtractor={group => group.id} label={group => group.name} disabled={busy}
        onDrop={items => void change(() => categories.reorder(items.map(group => group.id)))}
        showsVerticalScrollIndicator={showScrollbar} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        ListHeaderComponent={<View><View className="mb-4 flex-row items-center gap-2">
          <TextInput accessibilityLabel="New category name" placeholder="New category name" placeholderTextColor={colors.mu}
            returnKeyType="done" value={name} onChangeText={setName} onSubmitEditing={add} maxLength={80}
            className="min-h-11 flex-1 rounded-xl border border-line px-3 font-ui text-tx" />
          <PrimaryButton label="Add" onPress={add} disabled={busy || !name.trim()} />
        </View>
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/settings-categories', params: { category: 'all', ...(from && { from }) } })}
            className="min-h-14 justify-center border-b border-line">
            <Text className="font-ui text-base text-tx">All</Text><Text className="font-ui text-sm text-mu">{groups[0]?.total ?? 0} books</Text>
          </Pressable></View>}
        renderItem={({ item: group, index }) => {
          const i = index + 1;
          return <View key={group.id} className="border-b border-line">
          <View className="min-h-14 flex-row items-center">
            <Pressable accessibilityRole="button" disabled={busy} className={`flex-1 py-3 ${pressFeedback}`}
              onPress={() => router.push({ pathname: '/settings-categories', params: { category: group.id, ...(from && { from }) } })}>
              <Text className="font-ui text-base text-tx">{group.name}</Text>
              <Text className="font-ui text-sm text-mu">{group.total} {group.total === 1 ? 'book' : 'books'}</Text>
            </Pressable>
            {i > 1 && <IconButton icon="arrow-up" label={'Move ' + group.name + ' up'}
              onPress={() => void change(() => categories.swap(group.id, groups[i - 1].id))} />}
            {i > 0 && i + 1 < groups.length && <IconButton icon="arrow-down" label={'Move ' + group.name + ' down'}
              onPress={() => void change(() => categories.swap(group.id, groups[i + 1].id))} />}
            {i > 0 && <IconButton icon="trash-outline" label={'Delete ' + group.name} onPress={() => setRemove(group.id)} />}
          </View>
          {remove === group.id && <View className="pb-3">
            <Text className="font-ui text-tx">Delete “{group.name}”? Its books will stay in All.</Text>
            <View className="flex-row"><PrimaryButton ghost label="Cancel" onPress={() => setRemove(undefined)} />
              <PrimaryButton label="Delete category" disabled={busy} onPress={() => void change(async () => {
                await categories.remove(group.id); setRemove(undefined);
              })} /></View>
          </View>}
        </View>;
        }} />}
    </ContentTransition>
  </Screen>;
}
