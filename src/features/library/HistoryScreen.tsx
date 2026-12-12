import { SortableEntries } from '@/components/ui/SortableEntries';
import { rankedEntries, mergeVisibleOrder } from './manualOrder';
import { BookSelection, useBookSelection } from './BookSelection';
import { ContentTransition } from '@/components/ui/ContentTransition';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { AppBar, Screen, useChrome } from '@/components/chrome/app-bar';
import { IconButton } from '@/components/ui/icon';
import { useAppTheme } from '@/theme/ThemeProvider';
import { BookRow } from '@/components/ui/book';
import { SirumIllustration } from '@/components/ui/sirum-art';
import { BookListPlaceholder } from './BookListPlaceholder';
import { SectionLabel, SegmentedControl } from '@/components/ui/controls';
import { BottomSheet } from '@/components/ui/sheet';
import { documents, type HistoryDocument } from '@/db/repositories/documents';
import { useScrollIndicator, useSettings } from '@/features/settings/SettingsProvider';
import { FINISHED_THRESHOLD, SettingKeys } from '@/lib/settingsKeys';

export default function HistoryScreen() {
  const selection = useBookSelection();
  const showScrollbar = useScrollIndicator('main');
  const router = useRouter();
  const { get, set, setMany } = useSettings();
  const { toast } = useChrome();
  const navMode = get(SettingKeys.deviceNavMode);
  const [books, setBooks] = useState<HistoryDocument[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { colors } = useAppTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const term = useDeferredValue(query.trim().toLocaleLowerCase());
  const [showOptions, setShowOptions] = useState(false);
  const order = get(SettingKeys.historyOrder);
  const manualIds = get(SettingKeys.historyManualIds);
  const [filter, setFilter] = useState<'all' | 'reading' | 'finished'>('all');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      documents
        .listHistory()
        .then((rows) => {
          if (active) {
            setBooks(rows);
            setFailed(false);
          }
        })
        .catch(() => {
          if (active) setFailed(true);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  const visible = useMemo(() => {
    const rows = (books ?? []).filter((book) => {
      if (term && ![book.title, book.author, book.chapter_title].some((value) => value?.toLocaleLowerCase().includes(term))) return false;
      const finished = (book.percent ?? 0) >= FINISHED_THRESHOLD;
      return filter === 'all' || (filter === 'finished' ? finished : !finished);
    });
    return order === 'manual' ? rankedEntries(rows, manualIds) : order === 'oldest' ? rows.reverse() : rows;
  }, [books, filter, order, term, manualIds]);

  return (
    <Screen>
      {selection.ids ? <BookSelection history selection={selection} visible={visible} refresh={async () => setBooks(await documents.listHistory())} /> : <AppBar
        title="History"
        leading={navMode === 'side' ? 'menu' : 'none'}
        actions={[
          { icon: 'search', label: 'Search reading history', onPress: () => { setSearchOpen(!searchOpen); setQuery(''); } },
          {
            icon: 'options-outline',
            label: 'Filter and sort history',
            onPress: () => setShowOptions(true),
          },
        ]}
      />}
      {!selection.ids && searchOpen && (
        <View className="mx-3 mb-2 px-3 flex-row items-center rounded-xl bg-surface">
          <TextInput autoFocus accessibilityLabel="Search reading history" value={query} onChangeText={setQuery}
            placeholder="Title, author or chapter" placeholderTextColor={colors.mu}
            className="flex-1 py-2 font-ui text-tx" returnKeyType="search" />
          <IconButton icon="close" label="Close history search" onPress={() => { setQuery(''); setSearchOpen(false); }} />
        </View>
      )}
      <ContentTransition loading={books === null && !failed} placeholder={<BookListPlaceholder />}>
      <SortableEntries label={book => book.title} onEntryLift={() => selection.setIds(null)} onDrop={async items => {
          const base = order === 'manual' ? rankedEntries(books ?? [], manualIds) : [...(books ?? [])];
          if (order === 'oldest') base.reverse();
          try {
            await setMany({ [SettingKeys.historyManualIds]: mergeVisibleOrder(base.map(b => b.id), items.map(b => b.id)),
              [SettingKeys.historyOrder]: 'manual' });
          } catch { toast('Could not save history order'); }
        }} showsVerticalScrollIndicator={showScrollbar}
        data={visible}
        keyExtractor={(book) => book.id}
        contentContainerStyle={{ padding: 12, paddingBottom: 24 }}
        ListEmptyComponent={
          (
            <View className="items-center mt-10 gap-3">
              {!failed && <SirumIllustration name={books?.length ? 'search' : 'history'} />}
              <Text className="font-ui text-mu text-center">
                {failed
                  ? 'Could not load reading history.'
                  : books?.length
                    ? term ? 'No matching books in history.' : 'No books match this filter.'
                    : 'Nothing read yet.'}
              </Text>
            </View>
          )
        }
        renderItem={({ item }, moveBy) => (
          <BookRow
            book={item}
            position={
              item.chapter_title?.trim() && item.chapter_title !== item.title
                ? item.chapter_title
                : 'Chapter ' + (item.chapter_index + 1)
            }
            selected={selection.ids?.has(item.id)} onLongPress={selection.toggle} moveBy={moveBy}
            onPress={(book) => {
              if (selection.ids) { selection.toggle(book); return; }
              if (book.local_uri) documents.touchOpened(book.id).catch(() => {});
              router.push(('/reader/' + book.id) as never);
            }}
          />
        )}
      />
      </ContentTransition>
      <BottomSheet
        visible={showOptions}
        onClose={() => setShowOptions(false)}
        title="Reading history"
      >
        <SectionLabel>History order</SectionLabel>
        <SegmentedControl
          options={[
            ['newest', 'Newest first'],
            ['oldest', 'Oldest first'], ['manual', 'Manual order'],
          ]}
          value={order}
          onChange={v => set(SettingKeys.historyOrder, v)}
        />
        <SectionLabel>Reading status</SectionLabel>
        <SegmentedControl
          options={[
            ['all', 'All'],
            ['reading', 'In progress'],
            ['finished', 'Finished'],
          ]}
          value={filter}
          onChange={setFilter}
        />
      </BottomSheet>
    </Screen>
  );
}
