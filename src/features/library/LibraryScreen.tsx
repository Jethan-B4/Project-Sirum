import { ContentTransition } from '@/components/ui/ContentTransition';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { BackHandler, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBar, Screen, useChrome } from '@/components/chrome/app-bar';
import { BookCard, BookRow } from '@/components/ui/book';
import { SirumIllustration, SirumLogo } from '@/components/ui/sirum-art';
import { BookSelection } from './BookSelection';
import { SelectionButton, SelectionToolbar, SelectionTools, type SelectionAction } from './SelectionTools';
import { removeDeviceFiles } from './removeFiles';
import { BookListPlaceholder } from './BookListPlaceholder';
import { Icon, IconButton } from '@/components/ui/icon';
import { pressFeedback } from '@/components/ui/press-feedback';
import { Chip, PrimaryButton, SectionLabel, SegmentedControl } from '@/components/ui/controls';
import { BottomSheet } from '@/components/ui/sheet';
import { categories, type LibraryCategory } from '@/db/repositories/categories';
import { documents, type LibraryDocument } from '@/db/repositories/documents';
import { useScrollIndicator, useSettings } from '@/features/settings/SettingsProvider';
import { type AppTheme, useAppTheme } from '@/theme/ThemeProvider';
import { contrastText } from '@/lib/color';
import { haptics } from '@/lib/haptics';
import { logger } from '@/lib/logger';
import {
  SettingKeys,
  libraryProgressIndicators,
  type DocumentFormat,
  type LibraryFilters,
  type ReadingStatus,
} from '@/lib/settingsKeys';

const FORMATS: DocumentFormat[] = ['epub', 'txt', 'pdf'];
const STATUS_OPTIONS: readonly (readonly [ReadingStatus, string])[] = [
  ['unread', 'Unread'],
  ['inProgress', 'In progress'],
  ['finished', 'Finished'],
];

export default function LibraryScreen() {
  const showScrollbar = useScrollIndicator('main');
  const router = useRouter();
  const { get, set, has } = useSettings();
  const { toast, openDrawer } = useChrome();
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
  const sort = get(SettingKeys.librarySort);
  const sortDirection = get(SettingKeys.librarySortDirection);
  const filters = get(SettingKeys.libraryFilters);
  const onboardingSeen = get(SettingKeys.deviceOnboardingSeen);

  const [tab, setTab] = useState('all');
  const [categoryTabs, setCategoryTabs] = useState<LibraryCategory[]>([]);
  const [search, setSearch] = useState('');
  const searchTerm = useDeferredValue(search.trim());
  const [findOpen, setFindOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [books, setBooks] = useState<LibraryDocument[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const reload = useRef<(() => void) | null>(null);
  const [orderPrompt, setOrderPrompt] = useState(false);
  const [orderPromptDismissed, setOrderPromptDismissed] = useState(false);
  const [alwaysUseChoice, setAlwaysUseChoice] = useState(true);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [selection, setSelection] = useState<Set<string> | null>(null);
  const [action, setAction] = useState<'delete' | 'category' | null>(null);
  const [purge, setPurge] = useState(false);
  const [originals, setOriginals] = useState(false);
  const [move, setMove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const selectedBooks = useMemo(() => selection?.size ? books.filter(book => selection.has(book.id)) : [], [books, selection]);
  const selecting = selection !== null;

  useFocusEffect(useCallback(() => {
    if (!selecting) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!lock.current) setSelection(null);
      return true;
    });
    return () => back.remove();
  }, [selecting]));
  useFocusEffect(useCallback(() => () => { setAction(null); }, []));

  const { tour } = useLocalSearchParams<{ tour?: string }>();
  const showOnboarding = tour === 'welcome' || (!onboardingSeen && !onboardingDismissed);

  const load = useCallback(async (active: () => boolean) => {
    const [list, groups] = await Promise.all([
      documents.list({
        categoryId: tab,
        search: searchTerm || undefined,
        orderMode,
        sort,
        sortDirection,
        formats: filters.formats,
        status: filters.status,
      }),
      categories.list(),
    ]);
    if (!active()) return;
    setCategoryTabs(groups);
    if (!groups.some(group => group.id === tab)) {
      setLoadState('loading');
      setTab('all');
      return;
    }
    setBooks(list);
    setLoadState('ready');

    // Ask-once library order prompt (plan 5.9): two or more books, no stored choice.
    if (groups[0].total >= 2 && !has(SettingKeys.libraryOrderMode) && !orderPromptDismissed && onboardingSeen) {
      setOrderPrompt(true);
    }
  }, [tab, searchTerm, orderMode, sort, sortDirection, filters, has, orderPromptDismissed, onboardingSeen]);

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

  const dismissOnboarding = useCallback(async () => {
    if (tour === 'welcome') router.setParams({ tour: undefined });
    setOnboardingDismissed(true);
    await set(SettingKeys.deviceOnboardingSeen, true);
    if (books.length >= 2 && !has(SettingKeys.libraryOrderMode) && !orderPromptDismissed) {
      setOrderPrompt(true);
    }
  }, [books.length, has, orderPromptDismissed, set, router, tour]);

  const filtered = !!(searchTerm || filters.status?.length || filters.formats?.length || tab !== 'all');
  const emptyCategory = tab !== 'all' && categoryTabs.find(category => category.id === tab)?.total === 0;

  function toggleBook(book: LibraryDocument) {
    setSelection(previous => {
      const next = new Set(previous);
      if (next.has(book.id)) next.delete(book.id);
      else next.add(book.id);
      return next;
    });
  }

  function selectVisible(mode: SelectionAction) {
    setSelection(new Set(books.filter(book => mode === 'all' || (mode === 'invert' && !selection?.has(book.id))).map(book => book.id)));
  }

  function openAction(value: 'delete' | 'category') {
    setError('');
    setPurge(false);
    setOriginals(false);
    setMove(false);
    setAction(value);
  }

  async function applyAction(category?: string) {
    if (lock.current || !selectedBooks.length) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const ids = selectedBooks.map(book => book.id);
    try {
      if (category) {
        await categories.assignBooks(category, ids, move);
        toast(move ? 'Books moved' : 'Books added to category');
      } else if (purge) {
        const result = await removeDeviceFiles(selectedBooks, originals);
        if (result.errors.length) {
          const removed = new Set(result.removed);
          setSelection(new Set(ids.filter(id => !removed.has(id))));
          setError(result.errors.join('\n'));
          reload.current?.();
          return;
        }
        toast('Deleted ' + ids.length + ' from this device');
      } else {
        await documents.setRemoved(ids, true);
        toast('Removed from library (' + ids.length + ')', { label: 'Undo', onPress: async () => {
          try { await documents.setRemoved(ids, false); reload.current?.(); }
          catch { toast('Could not undo removal'); }
        } }, 5000);
      }
      haptics.success();
      setSelection(new Set());
      setAction(null);
      reload.current?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not complete this action.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const header = selecting ? <SelectionToolbar><View className="px-3 py-1">
    <View className="flex-row items-center">
      <SelectionButton icon="close" label="Exit selection" onPress={() => setSelection(null)} />
      <Text className="flex-1 font-ui text-tx font-semibold">{selectedBooks.length} selected</Text>
      <SelectionTools onChange={selectVisible} />
    </View>
    <View className="flex-row justify-end">
      <SelectionButton disabled={!selectedBooks.length} icon="pricetags-outline" label="Add or move to category" onPress={() => openAction('category')} />
      <SelectionButton disabled={!selectedBooks.length} icon="trash-outline" label="Delete selected books" onPress={() => openAction('delete')} />
    </View>
  </View></SelectionToolbar> : findOpen ? (
    <View style={styles.searchHeader}>
      {navMode === 'side' && <IconButton icon="menu" label="Menu" onPress={openDrawer} />}
      <View style={styles.searchInputWrapper}>
        <Icon name="search" size={18} tone="muted" />
        <TextInput
          autoFocus
          value={search}
          onChangeText={setSearch}
          placeholder="Search titles or authors…"
          placeholderTextColor={colors.mu}
          style={styles.searchInput}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch('')} hitSlop={8} className={pressFeedback}>
            <Icon name="close-circle" size={18} tone="muted" />
          </Pressable>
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
  ) : (
    <AppBar
      title={navMode === 'side' ? 'My Books' : 'Library'}
      count={loadState === 'ready' ? books.length : undefined}
      leading={navMode === 'side' ? 'menu' : 'none'}
      actions={[
        { icon: 'search', label: 'Search', onPress: () => setFindOpen(true) },
        { icon: 'options-outline', label: 'View, sort and filter', onPress: () => setSheetOpen(true) },
      ]}
    />
  );

  const tabs = (
      <View style={styles.tabBarWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBarContent}>
          {categoryTabs.map(({ id: key, name: label, total: count }) => {
            const on = tab === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => { if (key !== tab) { setLoadState('loading'); setTab(key); } }}
                className={pressFeedback} style={[styles.tabButton, on && styles.tabButtonActive]}>
                <Text style={[styles.tabButtonText, on && styles.tabButtonTextActive]}>{label}</Text>
                <View style={[styles.tabCountBadge, on && styles.tabCountBadgeActive]}>
                  <Text style={[styles.tabCountText, on && styles.tabCountTextActive]}>{count}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );

  return (
    <Screen>
      {selecting && tab !== 'all' ? <BookSelection selection={{ ids: selection, setIds: setSelection, toggle: toggleBook }}
        visible={books} category={tab} refresh={() => { reload.current?.(); }} /> : header}
      {!selecting && tabs}

      <ContentTransition key={tab} loading={loadState === 'loading'}
        placeholder={<BookListPlaceholder columns={viewMode === 'grid' ? gridSize : undefined} />}>
      {loadState === 'failed' ? (
        <Text className="font-ui text-mu text-center mt-10">Could not load your library.</Text>
      ) : books.length === 0 ? (
        <ScrollView showsVerticalScrollIndicator={showScrollbar} contentContainerStyle={styles.emptyContainer}>
          <View style={{ marginBottom: 16 }}><SirumIllustration name={filtered ? 'search' : 'library'} /></View>
          <Text style={styles.emptyTitle}>
            {emptyCategory ? 'This category is empty' : filtered
              ? 'No matching books found'
              : 'Your library is empty'}
          </Text>
          <Text style={styles.emptySubtitle}>
            {emptyCategory ? 'Choose books from your library to add here.' : filtered
              ? 'Try adjusting your search terms or clearing filters.'
              : 'Import an EPUB or TXT book to start reading offline.'}
          </Text>

          {emptyCategory && <Pressable accessibilityRole="button" className={pressFeedback} style={styles.emptyPrimaryButton}
            onPress={() => router.push({ pathname: '/settings-categories', params: { category: tab } })}>
            <Text style={[styles.emptyPrimaryButtonText, { color: contrastText(accent.hex) }]}>Manage category</Text>
          </Pressable>}
          {!search && !(filters.status?.length || filters.formats?.length) && tab === 'all' && (
            <View style={styles.emptyActionsRow}>
              <Pressable
                className={pressFeedback} style={styles.emptyPrimaryButton}
                onPress={() => router.navigate('/import')}>
                <Icon name="add" size={18} tone="onAccent" />
                <Text style={[styles.emptyPrimaryButtonText, { color: contrastText(accent.hex) }]}>Import Books</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      ) : viewMode === 'list' ? (
        <FlatList showsVerticalScrollIndicator={showScrollbar}
          data={books}
          keyExtractor={(b) => b.id}
          renderItem={({ item }) => (
            <BookRow
              book={item}
              {...progressIndicators}
              selected={selecting ? selection.has(item.id) : undefined}
              onPress={selecting ? toggleBook : openBook}
              onLongPress={toggleBook}
            />
          )}
          contentContainerStyle={styles.listContent}
        />
      ) : (
        <FlatList showsVerticalScrollIndicator={showScrollbar}
          data={books}
          key={`grid-${gridSize}`}
          keyExtractor={(b) => b.id}
          numColumns={gridSize}
          columnWrapperStyle={gridSize > 1 ? { gap: 12 } : undefined}
          contentContainerStyle={styles.gridContent}
          renderItem={({ item }) => (
            <View style={{ width: cardWidth }}>
              <BookCard
                book={item}
                {...progressIndicators}
                gridSize={gridSize}
                showDetails={showDetails}
                selected={selecting ? selection.has(item.id) : undefined}
                onPress={selecting ? toggleBook : openBook}
                onLongPress={toggleBook}
              />
            </View>
          )}
        />
      )}

      </ContentTransition>

      <FilterSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        filters={filters}
        orderMode={orderMode}
        sort={sort}
        sortDirection={sortDirection}
      />

      <BottomSheet visible={action != null} onClose={() => { if (!lock.current) setAction(null); }}
        title={action === 'category' ? 'Organize selected books' : 'Remove from library?'}>
        <Text className="font-ui text-mu my-2">{selectedBooks.length === 1 ? selectedBooks[0].title : selectedBooks.length + ' books selected'}</Text>
        {action === 'category' ? <>
          <SegmentedControl options={[[false, 'Add to'], [true, 'Move to']]} value={move} disabled={busy} onChange={setMove} />
          <Text className="font-ui text-mu my-2">{move ? 'Replace existing category memberships with the chosen category.' : 'Keep existing categories and add the books to another.'}</Text>
          {categoryTabs.filter(group => group.id !== 'all').map(group =>
            <PrimaryButton key={group.id} ghost disabled={busy} label={group.name} onPress={() => void applyAction(group.id)} />)}
          {categoryTabs.length <= 1 && <PrimaryButton ghost label="Create a category in Settings" onPress={() => {
            setAction(null); router.push('/settings-categories');
          }} />}
        </> : <>
          <Text className="font-ui text-mu">Library removal can be undone. Choose which files to erase below.</Text>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: purge }} disabled={busy}
            className="flex-row items-center gap-2 py-3" onPress={() => setPurge(!purge)}>
            <Icon name={purge ? 'checkbox' : 'square-outline'} tone="accent" />
            <Text className="flex-1 font-ui text-tx">Permanently delete Sirum’s copies from this device</Text>
          </Pressable>
          {purge && <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: originals }} disabled={busy}
            className="flex-row items-center gap-2 py-3" onPress={() => setOriginals(!originals)}>
            <Icon name={originals ? 'checkbox' : 'square-outline'} tone="accent" />
            <Text className="flex-1 font-ui text-tx">Also delete matching originals from a folder I choose</Text>
          </Pressable>}
          <PrimaryButton disabled={busy || !selectedBooks.length} label={busy ? 'Removing…' : purge && originals ? 'Choose folder and delete' : purge ? 'Permanently delete' : 'Remove from library'}
            onPress={() => void applyAction()} />
        </>}
        {!!error && <Text accessibilityLiveRegion="polite" className="font-ui text-tx py-2">{error}</Text>}
        <PrimaryButton ghost disabled={busy} label="Close" onPress={() => setAction(null)} />
      </BottomSheet>

      {/* First-run Onboarding Modal */}
      <Modal
        supportedOrientations={['portrait', 'landscape']}
        visible={showOnboarding}
        transparent
        animationType="fade"
        onRequestClose={dismissOnboarding}>
        <View style={styles.modalOverlay}>
          <ScrollView showsVerticalScrollIndicator={showScrollbar}
            style={{ maxHeight: '92%', flexGrow: 0, width: '100%', maxWidth: 360 }}
            contentContainerStyle={[
              styles.modalBox,
              {
                backgroundColor: isDark ? '#1d1d22' : '#ffffff',
                borderColor: isDark ? '#32323c' : '#e4e4ec',
                padding: 24,
                maxWidth: 360,
              },
            ]}>
            <View style={{ alignItems: 'center', marginBottom: 16 }}>
              <SirumLogo />
              <Text style={[styles.modalTitle, { fontSize: 21, fontWeight: '800', marginTop: 12, textAlign: 'center', color: isDark ? '#ffffff' : '#111111' }]}>
                Welcome to Sirum
              </Text>
              <Text style={{ fontSize: 13.5, color: isDark ? '#92929e' : '#64646e', textAlign: 'center', marginTop: 4 }}>
                Private, local-first reading for all your books
              </Text>
            </View>

            <View style={{ gap: 14, marginVertical: 8 }}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                <SirumIllustration name="offline" size={52} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: isDark ? '#f4f4f6' : '#18181b' }}>
                    100% Offline by Default
                  </Text>
                  <Text style={{ fontSize: 12.5, lineHeight: 17, color: isDark ? '#92929e' : '#5e5e68', marginTop: 2 }}>
                    Import EPUB and TXT books and read offline. Your books and annotations stay on this device.
                  </Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                <SirumIllustration name="sync" size={52} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: isDark ? '#f4f4f6' : '#18181b' }}>
                    No account needed
                  </Text>
                  <Text style={{ fontSize: 12.5, lineHeight: 17, color: isDark ? '#92929e' : '#5e5e68', marginTop: 2 }}>
                    You can read and take notes without signing in. Optional sync is planned for a future release.
                  </Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                <View style={[styles.modalIconBox, { width: 32, height: 32, borderRadius: 8, backgroundColor: isDark ? '#262630' : '#eef2ff' }]}>
                  <Icon name="shield-checkmark-outline" size={17} tone={accent.hex} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: isDark ? '#f4f4f6' : '#18181b' }}>
                    Private & Tracker-Free
                  </Text>
                  <Text style={{ fontSize: 12.5, lineHeight: 17, color: isDark ? '#92929e' : '#5e5e68', marginTop: 2 }}>
                    No analytics, telemetry, or reading surveillance. Your library remains completely your own.
                  </Text>
                </View>
              </View>
            </View>

            <Pressable
              className={pressFeedback}
              style={[
                styles.modalPrimaryButton,
                {
                  backgroundColor: accent.hex,
                  marginTop: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingVertical: 12,
                },
              ]}
              onPress={dismissOnboarding}>
              <Text style={[styles.modalPrimaryButtonText, { color: contrastText(accent.hex), fontSize: 15, fontWeight: '700' }]}>
                Get Started
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>

      {/* Ask-once: library order (plan 5.9) */}
      <Modal
        supportedOrientations={['portrait', 'landscape']}
        visible={orderPrompt && !orderPromptDismissed}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setOrderPrompt(false);
          setOrderPromptDismissed(true);
        }}>
        <View style={styles.modalOverlay}>
          <ScrollView showsVerticalScrollIndicator={showScrollbar} style={{ maxHeight: '95%', flexGrow: 0, width: '100%', maxWidth: 340 }}
            contentContainerStyle={[
              styles.modalBox,
              {
                backgroundColor: isDark ? '#1d1d22' : '#ffffff',
                borderColor: isDark ? '#32323c' : '#e4e4ec',
              },
            ]}>
            <View style={styles.modalHeaderRow}>
              <View style={[styles.modalIconBox, { backgroundColor: isDark ? '#2a2a34' : '#eef2ff' }]}>
                <Icon name="swap-vertical" size={20} tone={accent.hex} />
              </View>
              <Text style={[styles.modalTitle, { color: isDark ? '#ffffff' : '#18181b' }]}>
                Library Order
              </Text>
            </View>

            <Text style={[styles.modalBody, { color: isDark ? '#a0a0ab' : '#555562' }]}>
              Choose how you want your books arranged:
            </Text>

            <View style={styles.modalOptionsContainer}>
              <Text style={[styles.modalOptionDesc, { color: isDark ? '#92929e' : '#5e5e68' }]}>
                • <Text style={{ fontWeight: '700', color: isDark ? '#f0f0f5' : '#1a1a20' }}>Recent first:</Text> Opening a book moves it to the top.
              </Text>
              <Text style={[styles.modalOptionDesc, { color: isDark ? '#92929e' : '#5e5e68' }]}>
                • <Text style={{ fontWeight: '700', color: isDark ? '#f0f0f5' : '#1a1a20' }}>Keep my order:</Text> Preserves your sort & filter order without rearranging.
              </Text>
            </View>

            {/* Always use this choice toggle */}
            <Pressable
              onPress={() => setAlwaysUseChoice((v) => !v)}
              className={pressFeedback} style={styles.alwaysUseRow}>
              <View
                style={[
                  styles.checkboxBox,
                  {
                    borderColor: alwaysUseChoice ? accent.hex : isDark ? '#484856' : '#bbbbc6',
                    backgroundColor: alwaysUseChoice ? accent.hex : 'transparent',
                  },
                ]}>
                {alwaysUseChoice && <Icon name="checkmark" size={13} tone={contrastText(accent.hex)} />}
              </View>
              <Text style={[styles.alwaysUseText, { color: isDark ? '#e4e4eb' : '#222226' }]}>
                Always use this choice
              </Text>
            </Pressable>

            <Text style={[styles.modalNote, { color: isDark ? '#70707c' : '#888894' }]}>
              Note: You can change this choice anytime in Settings → Library.
            </Text>

            <View style={styles.modalActions}>
              <Pressable
                className={pressFeedback} style={[
                  styles.modalGhostButton,
                  {
                    backgroundColor: isDark ? '#282830' : '#f0f0f4',
                    borderColor: isDark ? '#383844' : '#dcdce2',
                  },
                ]}
                onPress={() => chooseOrder('fixed')}>
                <Text style={[styles.modalGhostButtonText, { color: isDark ? '#ffffff' : '#18181b' }]}>
                  Keep my order
                </Text>
              </Pressable>
              <Pressable
                className={pressFeedback} style={[styles.modalPrimaryButton, { backgroundColor: accent.hex }]}
                onPress={() => chooseOrder('recent')}>
                <Text style={[styles.modalPrimaryButtonText, { color: contrastText(accent.hex) }]}>Recent first</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </Modal>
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
  const sortDisabled = orderMode === 'recent';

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

      <SectionLabel>Grid Columns</SectionLabel>
      <SegmentedControl<number>
        options={[
          [2, '2 Columns'],
          [3, '3 Columns'],
          [4, '4 Columns'],
        ]}
        value={gridSize}
        disabled={viewMode === 'list'}
        onChange={async (v) => {
          await set(SettingKeys.deviceGridSize, v as 2 | 3 | 4);
          await set(SettingKeys.deviceViewMode, 'grid');
        }}
      />

      <SectionLabel>Book type label</SectionLabel>
      <SegmentedControl options={[[true, 'Show'], [false, 'Hide']]}
        value={get(SettingKeys.deviceShowFormatBadge)}
        onChange={value => set(SettingKeys.deviceShowFormatBadge, value)} />

      <SectionLabel>
        Sort Order{sortDisabled ? ' (Disabled while Recently Opened is active)' : ''}
      </SectionLabel>
      <SegmentedControl
        options={[
          ['title', 'Title'],
          ['author', 'Author'],
          ['added', 'Date added'],
          ['lastRead', 'Last read'],
          ['progress', 'Progress'],
        ]}
        value={sort}
        disabled={sortDisabled}
        onChange={(v) => set(SettingKeys.librarySort, v)}
      />
      <SegmentedControl
        options={[
          ['asc', 'Ascending (A–Z)'],
          ['desc', 'Descending (Z–A)'],
        ]}
        value={sortDirection}
        disabled={sortDisabled}
        onChange={(v) => set(SettingKeys.librarySortDirection, v)}
      />

      <SectionLabel>Format Filter</SectionLabel>
      <View style={styles.chipRow}>
        {FORMATS.map((f) => (
          <Chip
            key={f}
            label={f.toUpperCase()}
            selected={(filters.formats ?? []).includes(f)}
            onPress={() => applyFilters({ formats: toggle(filters.formats, f) as DocumentFormat[] })}
          />
        ))}
      </View>

      <SectionLabel>Reading Status</SectionLabel>
      <View style={styles.chipRow}>
        {STATUS_OPTIONS.map(([v, label]) => (
          <Chip
            key={v}
            label={label}
            selected={(filters.status ?? []).includes(v)}
            onPress={() => applyFilters({ status: toggle(filters.status, v) as ReadingStatus[] })}
          />
        ))}
      </View>

      <View style={styles.sheetDoneRow}>
        <Chip label="Done" selected onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

function useLibraryStyles() {
  const theme = useAppTheme();
  return useMemo(() => createStyles(theme), [theme]);
}

const createStyles = ({ colors, accent }: AppTheme) => StyleSheet.create({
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
    color: colors.tx,
    fontWeight: '600',
  },
  tabCountBadge: {
    backgroundColor: colors.sf,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  tabCountBadgeActive: {
    backgroundColor: accent.hex,
  },
  tabCountText: {
    fontSize: 11,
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
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 4,
  },
  sheetDoneRow: {
    alignItems: 'flex-end',
    marginTop: 16,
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
  alwaysUseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
    paddingVertical: 4,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alwaysUseText: {
    fontSize: 13.5,
    fontWeight: '600',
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
