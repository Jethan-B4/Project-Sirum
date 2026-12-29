import { SearchHeader } from '@/components/ui/SearchTransition';
import { ClearPlacements } from '@/features/library/LibraryActions';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { categoryPages } from './categoryPages';
import { useCategoryTurn } from './useCategoryTurn';
import { MotionModal } from '@/components/ui/MotionModal';
import { useTranslate } from '@/features/settings/useTranslate';
import { ThemedScrollView as ScrollView } from '@/components/ui/ThemedScrollView';
import { SortableEntries } from '@/components/ui/SortableEntries';
import { useLibraryOrder } from './useLibraryOrder';
import { useWelcomeTour } from '@/features/settings/WelcomeTour';
import { ContentTransition } from '@/components/ui/ContentTransition';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBar, MenuButton, Screen, useChrome } from '@/components/chrome/app-bar';
import { BookCard, BookCover, BookRow } from '@/components/ui/book';
import { SirumIllustration } from '@/components/ui/sirum-art';
import { BookSelection, useBookSelection } from './BookSelection';
import { BookListPlaceholder } from './BookListPlaceholder';
import { Icon, IconButton } from '@/components/ui/icon';
import { RippleButton } from '@/components/ui/RippleButton';
import { CheckboxRow, PrimaryButton, SectionDivider, SectionLabel, SegmentedControl, ToggleRow } from '@/components/ui/controls';
import { BottomSheet } from '@/components/ui/sheet';
import { categories, type LibraryCategory } from '@/db/repositories/categories';
import { documents, type LibraryDocument, type LibrarySortEntry } from '@/db/repositories/documents';
import { useScrollIndicator, useSettings } from '@/features/settings/SettingsProvider';
import { type AppTheme, useAppTheme } from '@/theme/ThemeProvider';
import { contrastText } from '@/lib/color';
import { logger } from '@/lib/logger';
import {
  SettingKeys,
  countVisible,
  documentFormats,
  libraryProgressIndicators,
  type DocumentFormat,
  type LibraryFilters,
  type ReadingStatus,
} from '@/lib/settingsKeys';

const STATUS_OPTIONS: readonly (readonly [ReadingStatus, string])[] = [
  ['unread', 'Unread'],
  ['inProgress', 'In progress'],
  ['finished', 'Finished'],
];

export default function LibraryScreen() {
  const showScrollbar = useScrollIndicator('main');
  const router = useRouter();
  const t = useTranslate();
  const { get, set, has } = useSettings();
  const { libraryVisit } = useChrome();
  const { isDark, accent, colors } = useAppTheme();
  const styles = useLibraryStyles();
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const contentWidth = width - insets.left - insets.right;

  const navMode = get(SettingKeys.deviceNavMode);
  const viewMode = get(SettingKeys.deviceViewMode);
  const gridSize = Math.min(get(SettingKeys.deviceGridSize), Math.max(2, Math.floor(contentWidth / (78 * fontScale)))) as 2 | 3 | 4;
  const cardWidth = Math.max(0, (contentWidth - 24 - 12 * (gridSize - 1)) / gridSize);
  const showDetails = get(SettingKeys.deviceShowDetails);
  const progressIndicators = libraryProgressIndicators[get(SettingKeys.deviceLibraryProgress)];
  const orderMode = get(SettingKeys.libraryOrderMode);
  const hasOrder = has(SettingKeys.libraryOrderMode);
  const sort = get(SettingKeys.librarySort);
  const sortDirection = get(SettingKeys.librarySortDirection);
  const filterKey = JSON.stringify(get(SettingKeys.libraryFilters));
  const filters = useMemo<LibraryFilters>(() => JSON.parse(filterKey), [filterKey]);
  const onboardingSeen = get(SettingKeys.deviceOnboardingSeen);

  const tab = get(SettingKeys.activeCategory);
  const [categoryTabs, setCategoryTabs] = useState<LibraryCategory[]>([]);
  const [search, setSearch] = useState('');
  const searchTerm = useDeferredValue(search.trim());
  const queryKey = useMemo(() => JSON.stringify([searchTerm, filterKey, orderMode, sort, sortDirection]),
    [searchTerm, filterKey, orderMode, sort, sortDirection]);
  const [findOpen, setFindOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [memberships, setMemberships] = useState<Awaited<ReturnType<typeof categories.memberships>>>([]);
  const [books, setBooks] = useState<LibraryDocument[]>([]);
  const [baseRows, setBaseRows] = useState<LibrarySortEntry[]>([]);
  const [loadedQuery, setLoadedQuery] = useState('');
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const bulk = useBookSelection();
  const { ids: selection, setIds: setSelection, toggle: toggleBook } = bulk;
  const selecting = selection !== null;
  const setTab = useCallback((key: string) => {
    setSelection(null);
    void set(SettingKeys.activeCategory, key).catch(() => setLoadState('failed'));
  }, [set, setSelection]);
  const [lastVisit, setLastVisit] = useState(libraryVisit);
  if (libraryVisit !== lastVisit) {
    setLastVisit(libraryVisit);
    setSearch(''); setFindOpen(false); setSelection(null);
  }
  const reload = useRef<(() => void) | null>(null);
  const [orderPrompt, setOrderPrompt] = useState(false);
  const [orderPromptDismissed, setOrderPromptDismissed] = useState(false);
  const [alwaysUseChoice, setAlwaysUseChoice] = useState(true);
  const { active: tourActive } = useWelcomeTour();
  useFocusEffect(useCallback(() => {
    if (selecting || !findOpen) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setFindOpen(false); setSearch(''); return true;
    });
    return () => back.remove();
  }, [selecting, findOpen]));
  useFocusEffect(useCallback(() => () => setSheetOpen(false), []));

  const load = useCallback(async (active: () => boolean) => {
    const filtered = !!(searchTerm || filters.formats?.length || filters.status?.length);
    const sorting = { orderMode, sort, sortDirection };
    const [list, groups, links, allRows] = await Promise.all([
      documents.list({
        search: searchTerm || undefined,
        ...sorting,
        formats: filters.formats,
        status: filters.status,
      }),
      categories.list(),
      categories.memberships(),
      filtered ? documents.listOrderRows(sorting) : null,
    ]);
    if (!active()) return;
    setCategoryTabs(groups);
    setMemberships(links);
    setLoadedQuery(queryKey);
    setBooks(list);
    setBaseRows(allRows ?? list);
    setLoadState('ready');

    // Ask-once library order prompt (plan 5.9): two or more books, no stored choice.
    if (groups[0].total >= 2 && !hasOrder && !orderPromptDismissed && onboardingSeen) {
      setOrderPrompt(true);
    }
  }, [queryKey, searchTerm, orderMode, sort, sortDirection, filters, hasOrder, orderPromptDismissed, onboardingSeen]);

  useFocusEffect(
    useCallback(() => {
      let version = 0;
      reload.current = () => {
        const request = ++version;
        load(() => version === request).catch(e => {
          logger.error('Library load failed', e);
          if (version === request) setLoadState('failed');
        });
      };
      reload.current();
      // Keep the current list visible during a reader push or pop. A different
      // query still shows its placeholder until its own results arrive.
      return () => { version++; reload.current = null; };
    }, [load])
  );

  const openBook = useCallback(
    async (book: LibraryDocument) => {
      if (book.local_uri) documents.touchOpened(book.id).catch(() => {});
      router.push(`/reader/${book.id}` as never);
    },
    [router]
  );

  const chooseOrder = useCallback(
    async (mode: 'recent' | 'fixed') => {
      setOrderPrompt(false);
      setOrderPromptDismissed(true);
      if (alwaysUseChoice) {
        await set(SettingKeys.libraryOrderMode, mode);
      }
    },
    [alwaysUseChoice, set]
  );

  const { ids: orderedIds, move: moveBook } = useLibraryOrder(baseRows);
  const pages = useMemo(() => categoryPages(books, orderedIds, memberships), [books, orderedIds, memberships]);
  const tabIds = useMemo(() => categoryTabs.map(group => group.id), [categoryTabs]);
  const active = categoryTabs.find(group => group.id === tab);
  const currentTab = active?.id ?? 'all';
  const turn = useCategoryTurn(tabIds, currentTab, contentWidth,
    navMode !== 'side' && tabIds.length > 1 && !selecting && !sheetOpen && !findOpen &&
    loadState === 'ready' && loadedQuery === queryKey, setTab);
  function reorder(_items: LibraryDocument[], moved: LibraryDocument, target: LibraryDocument) {
    moveBook(moved.id, target.id);
  }

  const tabStrip = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const tabCenters = useRef(new Map<string, number>());
  const reduced = useReducedMotion();
  const revealTab = useCallback(() => {
    const center = tabCenters.current.get(currentTab);
    if (center != null) tabStrip.current?.scrollTo({ x: Math.max(0, center - contentWidth / 2), animated: !reduced });
  }, [contentWidth, reduced, currentTab]);
  React.useEffect(revealTab, [revealTab, selecting]);

  const sideCategory = navMode === 'side' && currentTab !== 'all';
  const count = sideCategory
    ? (countVisible(get(SettingKeys.categoryCount), true) ? active?.total : undefined)
    : (countVisible(get(SettingKeys.headerCount), currentTab === 'all') ? categoryTabs[0]?.total : undefined);
  const header = <SearchHeader open={findOpen} inset={58} toolbar={
    <GestureDetector gesture={turn.headerSwipe}><View collapsable={false}><AppBar
      title={navMode !== 'side' ? 'Library' : currentTab === 'all' ? 'My Books' :
        <Text numberOfLines={1} className="font-ui text-tx text-[22px] font-semibold flex-shrink">{active?.name}</Text>}
      count={count}
      leading={navMode === 'side' ? 'menu' : 'none'}
      actions={[
        { icon: 'search', label: 'Search', onPress: () => setFindOpen(true) },
        { icon: navMode === 'side' ? 'ellipsis-vertical' : 'options-outline', label: 'View, sort and filter', onPress: () => setSheetOpen(true) },
      ]}
    /></View></GestureDetector>
  }>
    <View style={styles.searchHeader}>
      {navMode === 'side' && <MenuButton />}
      <View style={styles.searchInputWrapper}>
        <Icon name="search" size={18} tone="muted" />
        <TextInput
          autoFocus
          value={search}
          onChangeText={setSearch}
          placeholder={t('Search titles or authors…')}
          placeholderTextColor={colors.mu}
          style={styles.searchInput}
        />
        {search.length > 0 && (
          <RippleButton circle accessibilityRole="button" accessibilityLabel={t('Clear search')}
            onPress={() => setSearch('')} hitSlop={8} className="h-9 w-9 items-center justify-center">
            <Icon name="close-circle" size={18} tone="muted" />
          </RippleButton>
        )}
      </View>
      <IconButton
        icon="close"
        label="Close search"
        onPress={() => {
          setFindOpen(false);
          setSearch('');
        }}
      />
    </View>
  </SearchHeader>;

  const tabs = (
      <View style={styles.tabBarWrapper}>
        <ScrollView ref={tabStrip} horizontal onContentSizeChange={revealTab} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBarContent}>
          {categoryTabs.map(({ id: key, name: label, total: count }) => {
            const on = currentTab === key;
            return (
              <RippleButton
                key={key}
                onLayout={({ nativeEvent: { layout } }) => {
                  tabCenters.current.set(key, layout.x + layout.width / 2);
                  if (on) revealTab();
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => turn.go(key)}
                style={[styles.tabButton, on && styles.tabButtonActive]}>
                <Text style={[styles.tabButtonText, on && styles.tabButtonTextActive]}>{key === 'all' ? t(label) : label}</Text>
                {countVisible(get(SettingKeys.categoryCount), on) && <View style={[styles.tabCountBadge, on && styles.tabCountBadgeActive]}>
                  <Text style={[styles.tabCountText, on && styles.tabCountTextActive]}>{count}</Text>
                </View>}
              </RippleButton>
            );
          })}
        </ScrollView>
      </View>
    );

  return (
    <Screen>
      <GestureHandlerRootView style={{ flex: 1 }}>
      {selecting ? <BookSelection selection={bulk} visible={pages.get(currentTab) ?? []}
        category={currentTab} refresh={() => reload.current?.()} /> : header}
      {!selecting && navMode !== 'side' && tabs}

      <GestureDetector gesture={turn.categorySwipe} touchAction="pan-y">
      <View collapsable={false} style={{ flex: 1, overflow: 'hidden' }}>
      <ContentTransition keepContent={loadState === 'ready'} loading={loadState === 'loading' || (loadState === 'ready' && loadedQuery !== queryKey)}
        placeholder={<BookListPlaceholder details={showDetails} columns={viewMode === 'grid' ? gridSize : undefined} />}>
      {turn.pages.map(({ id, offset }) => {
        const displayed = pages.get(id) ?? [];
        const filtered = !!(searchTerm || filters.status?.length || filters.formats?.length || id !== 'all');
        const emptyCategory = id !== 'all' && categoryTabs.find(group => group.id === id)?.total === 0;
        const hidden = id !== currentTab;
        return <Animated.View key={id} pointerEvents={hidden ? 'none' : 'auto'}
          accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
          style={[StyleSheet.absoluteFill, { left: offset, right: -offset, transform: [{ translateX: turn.x }] }]}>
            {loadState === 'failed' ? (
              <Text className="font-ui text-mu text-center mt-10">Could not load your library.</Text>
            ) : displayed.length === 0 ? (
              <ScrollView showsVerticalScrollIndicator={showScrollbar} contentContainerStyle={styles.emptyContainer}>
                <View style={{ marginBottom: 16 }}><SirumIllustration name={filtered ? 'search' : 'library'} /></View>
                <Text style={styles.emptyTitle}>
                  {t(emptyCategory ? 'This category is empty' : filtered
                    ? 'No matching books found'
                    : 'Your library is empty')}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {emptyCategory ? 'Choose books from your library to add here.' : filtered
                    ? 'Try adjusting your search terms or clearing filters.'
                    : 'Import an EPUB, PDF, TXT or Markdown file to start reading offline.'}
                </Text>

                {emptyCategory && <RippleButton accessibilityRole="button" rippleColor={contrastText(accent.hex)} style={styles.emptyPrimaryButton}
                  onPress={() => router.push({ pathname: '/settings-categories', params: { category: id } })}>
                  <Text style={[styles.emptyPrimaryButtonText, { color: contrastText(accent.hex) }]}>Manage category</Text>
                </RippleButton>}
                {!search && !(filters.status?.length || filters.formats?.length) && id === 'all' && (
                  <View style={styles.emptyActionsRow}>
                    <RippleButton
                      rippleColor={contrastText(accent.hex)} style={styles.emptyPrimaryButton}
                      onPress={() => router.navigate('/import')}>
                      <Icon name="add" size={18} tone="onAccent" />
                      <Text style={[styles.emptyPrimaryButtonText, { color: contrastText(accent.hex) }]}>{t('Import Books')}</Text>
                    </RippleButton>
                  </View>
                )}
              </ScrollView>
            ) : viewMode === 'list' ? (
              <SortableEntries label={book => book.title} disabled={hidden} windowSize={5} onEntryLift={() => setSelection(null)} onDrop={reorder} showsVerticalScrollIndicator={showScrollbar}
                data={displayed}
                keyExtractor={(b) => b.id}
                renderItem={({ item }, moveBy) => (
                  <BookRow
                    book={item}
                    {...progressIndicators}
                    selected={selecting ? selection.has(item.id) : undefined}
                    onPress={selecting ? toggleBook : openBook}
                    onLongPress={toggleBook} moveBy={moveBy}
                  />
                )}
                contentContainerStyle={styles.listContent}
              />
            ) : (
              <SortableEntries label={book => book.title} disabled={hidden} windowSize={5} onEntryLift={() => setSelection(null)} onDrop={reorder} showsVerticalScrollIndicator={showScrollbar}
                data={displayed}
                renderCover={(book, width, height) => <BookCover title={book.title} author={book.author} coverUri={book.cover_uri}
                  width={width} height={height} />}
                key={`grid-${gridSize}`}
                keyExtractor={(b) => b.id}
                numColumns={gridSize}
                columnWrapperStyle={gridSize > 1 ? { gap: 12 } : undefined}
                contentContainerStyle={styles.gridContent}
                renderItem={({ item }, moveBy) => (
                  <View style={{ width: cardWidth }}>
                    <BookCard
                      book={item}
                      {...progressIndicators}
                      gridSize={gridSize}
                      showDetails={showDetails}
                      selected={selecting ? selection.has(item.id) : undefined}
                      onPress={selecting ? toggleBook : openBook}
                      onLongPress={toggleBook} moveBy={moveBy}
                    />
                  </View>
                )}
              />
            )}

        </Animated.View>;
      })}
      </ContentTransition>
      </View>
      </GestureDetector>
      </GestureHandlerRootView>

      <FilterSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        filters={filters}
        orderMode={orderMode}
        sort={sort}
        sortDirection={sortDirection}
      />

      {/* Ask-once: library order (plan 5.9) */}
      <MotionModal
        supportedOrientations={['portrait', 'landscape']}
        visible={orderPrompt && !orderPromptDismissed && !tourActive}
        onRequestClose={() => {
          setOrderPrompt(false);
          setOrderPromptDismissed(true);
        }}>
        <View style={styles.modalOverlay}>
          <ScrollView showsVerticalScrollIndicator={showScrollbar} style={{ maxHeight: '95%', flexGrow: 0, width: '100%', maxWidth: 340 }}
            contentContainerStyle={[
              styles.modalBox,
              {
                backgroundColor: colors.sf,
                borderColor: colors.ln,
              },
            ]}>
            <View style={styles.modalHeaderRow}>
              <View style={[styles.modalIconBox, { backgroundColor: colors.sf2 }]}>
                <Icon name="swap-vertical" size={20} tone={accent.hex} />
              </View>
              <Text style={[styles.modalTitle, { color: isDark ? '#ffffff' : '#18181b' }]}>
                {t('Library order')}
              </Text>
            </View>

            <Text style={[styles.modalBody, { color: isDark ? '#a0a0ab' : '#555562' }]}>
              Choose how you want your books arranged:
            </Text>

            <View style={styles.modalOptionsContainer}>
              <Text style={[styles.modalOptionDesc, { color: isDark ? '#92929e' : '#5e5e68' }]}>
                • <Text style={{ fontWeight: '700', color: isDark ? '#f0f0f5' : '#1a1a20' }}>Recent first:</Text> Most recently opened books come first.
              </Text>
              <Text style={[styles.modalOptionDesc, { color: isDark ? '#92929e' : '#5e5e68' }]}>
                • <Text style={{ fontWeight: '700', color: isDark ? '#f0f0f5' : '#1a1a20' }}>Keep my order:</Text> Books follow the selected field. You can drag books into position with either choice.
              </Text>
            </View>

            <ToggleRow label="Always use this choice" value={alwaysUseChoice} onChange={setAlwaysUseChoice} />

            <Text style={[styles.modalNote, { color: isDark ? '#70707c' : '#888894' }]}>
              Change this later in Settings → Library → Order.
            </Text>

            <View style={styles.modalActions}>
              <RippleButton
                style={[
                  styles.modalGhostButton,
                  {
                    backgroundColor: colors.sf2,
                    borderColor: colors.ln,
                  },
                ]}
                onPress={() => chooseOrder('fixed')}>
                <Text style={[styles.modalGhostButtonText, { color: isDark ? '#ffffff' : '#18181b' }]}>
                  {t('Keep my order')}
                </Text>
              </RippleButton>
              <RippleButton
                rippleColor={contrastText(accent.hex)} style={[styles.modalPrimaryButton, { backgroundColor: accent.hex }]}
                onPress={() => chooseOrder('recent')}>
                <Text style={[styles.modalPrimaryButtonText, { color: contrastText(accent.hex) }]}>{t('Recent first')}</Text>
              </RippleButton>
            </View>
          </ScrollView>
        </View>
      </MotionModal>
    </Screen>
  );
}

// --- Filter / sort / view bottom sheet ----------------------------------------

function FilterSheet({
  visible,
  onClose,
  filters,
  orderMode,
  sort,
  sortDirection,
}: {
  visible: boolean;
  onClose: () => void;
  filters: LibraryFilters;
  orderMode: 'recent' | 'fixed';
  sort: 'title' | 'author' | 'added' | 'lastRead' | 'progress';
  sortDirection: 'asc' | 'desc';
}) {
  const styles = useLibraryStyles();
  const { get, set } = useSettings();
  const viewMode = get(SettingKeys.deviceViewMode);
  const gridSize = get(SettingKeys.deviceGridSize);

  const toggle = <T,>(list: T[] | undefined, v: T): T[] => {
    const arr = list ?? [];
    return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
  };

  const applyFilters = async (patch: Partial<LibraryFilters>) => {
    await set(SettingKeys.libraryFilters, { ...filters, ...patch });
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="View, sort and filter">
      <SectionLabel>Layout</SectionLabel>
      <SegmentedControl<'grid' | 'list'>
        options={[
          ['grid', 'Grid View'],
          ['list', 'List View'],
        ]}
        value={viewMode}
        onChange={async (v) => {
          await set(SettingKeys.deviceViewMode, v);
        }}
      />

      {viewMode === 'list' ? <>
        <SectionLabel>Book length</SectionLabel>
        <SegmentedControl options={[[ 'chapters', 'Chapters'], ['pages', 'Estimated pages']]}
          value={get(SettingKeys.listLength)} onChange={v => set(SettingKeys.listLength, v)} />
      </> : <>
      <SectionLabel>Grid columns</SectionLabel>
      <SegmentedControl<number>
        options={[
          [2, '2 Columns'],
          [3, '3 Columns'],
          [4, '4 Columns'],
        ]}
        value={gridSize}
        onChange={async (v) => {
          await set(SettingKeys.deviceGridSize, v as 2 | 3 | 4);
          await set(SettingKeys.deviceViewMode, 'grid');
        }}
      />

      </>}
      <CheckboxRow label="Show book type label" checked={get(SettingKeys.deviceShowFormatBadge)}
        onPress={() => set(SettingKeys.deviceShowFormatBadge, !get(SettingKeys.deviceShowFormatBadge))} />

      <SectionDivider>Library order</SectionDivider>
      <SegmentedControl options={[['recent', 'Recent'], ['fixed', 'Sort by field']]} value={orderMode}
        onChange={value => set(SettingKeys.libraryOrderMode, value)} />
      <ClearPlacements />
      {orderMode === 'fixed' && <>
      <SectionLabel>Sort by</SectionLabel>
      <SegmentedControl
        options={[
          ['title', 'Title'],
          ['author', 'Author'],
          ['added', 'Date added'],
          ['lastRead', 'Last read'],
          ['progress', 'Progress'],
        ]}
        value={sort}
        onChange={(v) => set(SettingKeys.librarySort, v)}
      />
      <SegmentedControl
        options={[
          ['asc', 'Ascending (A–Z)'],
          ['desc', 'Descending (Z–A)'],
        ]}
        value={sortDirection}
        onChange={(v) => set(SettingKeys.librarySortDirection, v)}
      />

      </>}
      <SectionDivider>Filter books</SectionDivider>
      <SectionLabel>Format</SectionLabel>
      <View style={styles.checkboxRow}>
        {documentFormats.map((f) => (
          <CheckboxRow
            key={f}
            label={f.toUpperCase()}
            checked={(filters.formats ?? []).includes(f)}
            onPress={() => applyFilters({ formats: toggle(filters.formats, f) as DocumentFormat[] })}
          />
        ))}
      </View>

      <SectionLabel>Reading status</SectionLabel>
      <View style={styles.checkboxRow}>
        {STATUS_OPTIONS.map(([v, label]) => (
          <CheckboxRow
            key={v}
            label={label}
            checked={(filters.status ?? []).includes(v)}
            onPress={() => applyFilters({ status: toggle(filters.status, v) as ReadingStatus[] })}
          />
        ))}
      </View>
      <PrimaryButton ghost label="Clear filters" disabled={!filters.formats?.length && !filters.status?.length}
        onPress={() => set(SettingKeys.libraryFilters, {})} />
    </BottomSheet>
  );
}

function useLibraryStyles() {
  const theme = useAppTheme();
  return useMemo(() => createStyles(theme), [theme]);
}

const createStyles = ({ colors, accent, isPureBlack }: AppTheme) => StyleSheet.create({
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    paddingBottom: 8,
    paddingHorizontal: 12,
  },
  searchInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.sf2,
    borderRadius: 24,
    borderWidth: isPureBlack ? 1 : 0,
    borderColor: colors.ln,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.tx,
    padding: 0,
  },
  tabBarWrapper: {
    borderBottomWidth: 1,
    borderBottomColor: colors.ln,
    backgroundColor: colors.bg,
  },
  tabBarContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'transparent',
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: colors.sf2,
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.mu,
  },
  tabButtonTextActive: {
    color: isPureBlack ? accent.hex : colors.tx,
    fontWeight: '600',
  },
  tabCountBadge: {
    minWidth: 22,
    alignItems: 'center',
    backgroundColor: colors.sf2,
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  tabCountBadgeActive: {
    backgroundColor: accent.hex,
  },
  tabCountText: {
    fontVariant: ['tabular-nums'],
    fontSize: 12,
    color: colors.mu,
    fontWeight: '600',
  },
  tabCountTextActive: {
    color: contrastText(accent.hex),
  },
  gridContent: {
    padding: 12,
    paddingBottom: 32,
    gap: 12,
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  emptyContainer: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.tx,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.mu,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  emptyActionsRow: {
    flexDirection: 'row',
    marginTop: 24,
    gap: 12,
  },
  emptyPrimaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: accent.hex,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
    shadowColor: accent.hex,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  emptyPrimaryButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  checkboxRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalBox: {
    borderRadius: 24,
    padding: 22,
    width: '100%',
    maxWidth: 340,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 10,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
  },
  modalBody: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 12,
  },
  modalOptionsContainer: {
    marginTop: 10,
    gap: 6,
  },
  modalOptionDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  modalNote: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 8,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 20,
  },
  modalGhostButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  modalGhostButtonText: {
    fontWeight: '600',
    fontSize: 13.5,
  },
  modalPrimaryButton: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
  },
  modalPrimaryButtonText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 13.5,
  },
});
