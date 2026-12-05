import { useScrollIndicator } from '@/features/settings/SettingsProvider';
import { ContentTransition } from '@/components/ui/ContentTransition';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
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
  const [editingBooks, setEditingBooks] = useState(false);
  const [remove, setRemove] = useState<string>();
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const revision = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++revision.current;
    try {
      const [rows, members] = await Promise.all([categories.list(), id ? categories.books(id) : []]);
      if (request !== revision.current) return;
      setGroups(rows);
      setBooks(members);
      setStatus('ready');
    } catch {
      if (request === revision.current) setStatus('error');
    }
  }, [id]);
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
  const current = groups.find(group => group.id === id);
  return <Screen showNav={from !== 'reader'}>
    <AppBar title={current?.name ?? 'Categories'} leading="back" count={current?.total} />
    <ContentTransition loading={status === 'loading'} placeholder={
      <View className="flex-1 items-center justify-center"><ActivityIndicator accessibilityLabel="Loading categories" /></View>}>
      {status === 'error' ? <PrimaryButton label="Retry loading categories" onPress={refresh} /> :
      id ? <FlatList showsVerticalScrollIndicator={showScrollbar} data={editingBooks ? books : books.filter(book => book.included)} keyExtractor={book => book.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        ListHeaderComponent={id === 'all' ? undefined :
          <View className="py-2"><PrimaryButton ghost label={editingBooks ? 'Done' : 'Edit books'}
            onPress={() => setEditingBooks(value => !value)} /></View>}
        ListEmptyComponent={<Text className="py-4 font-ui text-mu">{books.length ? 'This category is empty.' : 'Your library is empty.'}</Text>}
        renderItem={({ item }) => <Pressable disabled={!editingBooks || busy}
          accessibilityRole={editingBooks ? 'checkbox' : 'text'} accessibilityState={editingBooks ? { checked: !!item.included } : undefined}
          onPress={() => void change(() => categories.setIncluded(id, item.id, !item.included))}
          className={`min-h-14 flex-row items-center gap-3 border-b border-line py-2 ${pressFeedback}`}>
          {editingBooks && <Icon name={item.included ? 'checkbox' : 'square-outline'} tone={item.included ? 'accent' : 'muted'} />}
          <View className="flex-1"><Text className="font-ui text-base text-tx">{item.title}</Text>
            {item.author && <Text className="font-ui text-sm text-mu">{item.author}</Text>}</View>
        </Pressable>} /> :
      <ScrollView showsVerticalScrollIndicator={showScrollbar} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <View className="mb-4 flex-row items-center gap-2">
          <TextInput accessibilityLabel="New category name" placeholder="New category name" placeholderTextColor={colors.mu}
            returnKeyType="done" value={name} onChangeText={setName} onSubmitEditing={add} maxLength={80}
            className="min-h-11 flex-1 rounded-xl border border-line px-3 font-ui text-tx" />
          <PrimaryButton label="Add" onPress={add} disabled={busy || !name.trim()} />
        </View>
        {groups.map((group, i) => <View key={group.id} className="border-b border-line">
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
        </View>)}
      </ScrollView>}
    </ContentTransition>
  </Screen>;
}
