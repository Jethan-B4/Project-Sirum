import { ThemedScrollView as ScrollView, renderThemedScroll } from '@/components/ui/ThemedScrollView';
import { useScrollIndicator } from '@/features/settings/SettingsProvider';
import { ReaderOverlay } from './ReaderOverlay';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, FlatList, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '@/theme/ThemeProvider';
import { contrastText } from '@/lib/color';
import { Icon, type IconName } from '@/components/ui/icon';
import { pressFeedback } from '@/components/ui/press-feedback';
import { useDismissSwipe } from '@/components/ui/useDismissSwipe';
import type { BookmarkRow } from '@/db/repositories/bookmarks';
import type { HighlightRow } from '@/db/repositories/highlights';
import type { ReaderChapter } from './types';
import { decodeHighlightStyle } from './textSelection';

function snippetKey(h: HighlightRow) {
  return h.id + '/' + h.start_offset + '/' + h.end_offset;
}

type Tab = 'toc' | 'ann' | 'bm';
type SortKey = 'asc' | 'desc';

const TABS: readonly (readonly [Tab, IconName, string])[] = [
  ['toc', 'list', 'Contents'],
  ['ann', 'pencil', 'Annotations'],
  ['bm', 'bookmark', 'Bookmarks'],
];

/**
 * Right-side contents panel (prototype `.pn`): Contents / Annotations /
 * Bookmarks tabs. Tapping an item jumps to that position in the book.
 */
export function ContentsPanel({
  visible, drag, panelWidth,
  onClose,
  chapters,
  currentIndex,
  bookmarks,
  highlights,
  readChapter,
  onJumpChapter,
  onJumpOffset,
  onDeleteBookmark,
  onDeleteHighlight,
  onUpdateHighlightNote,
}: {
  visible: boolean; drag?: Animated.Value; panelWidth: number;
  onClose: () => void;
  chapters: ReaderChapter[];
  currentIndex: number;
  bookmarks: BookmarkRow[];
  highlights: HighlightRow[];
  readChapter(index: number): Promise<string>;
  /** Jump to a chapter index, optionally at a 0–1 fraction of that chapter. */
  onJumpChapter(index: number, fraction?: number): void;
  /** Jump to a global UTF-16 offset. */
  onJumpOffset(offset: number): void;
  onDeleteBookmark(id: string): void;
  onDeleteHighlight(id: string): void;
  onUpdateHighlightNote(id: string, note: string): Promise<boolean>;
}) {
  const showScrollbar = useScrollIndicator('reader');
  const insets = useSafeAreaInsets();
  const { accent, colors } = useAppTheme();
  const { fontScale } = useWindowDimensions();
  const rowHeight = Math.max(52, Math.ceil(42 * fontScale + 12));
  const [tab, setTab] = useState<Tab>('toc');
  const [menuId, setMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  // Collapsible search/filter/sort tools — toggled by tapping the active tab icon.
  const [toolsOpen, setToolsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('asc');

  // All tabs default to ascending order (chapter position / oldest first).
  function resetTools() {
    setQuery('');
    setSort('asc');
    setToolsOpen(false);
    setEditingId(null);
    setMenuId(null);
  }
  // Close also resets the tools so the panel reopens clean.
  const close = () => {
    resetTools();
    onClose();
  };
  const swipe = useDismissSwipe('right', close);

  const [snippets, setSnippets] = useState<Record<string, string>>({});
  const snippetCache = useRef<Record<string, string>>({});
  useEffect(() => {
    if (!visible || tab !== 'ann') return;
    let cancelled = false;
    (async () => {
      const next: Record<string, string> = {};
      const grouped = new Map<number, HighlightRow[]>();
      for (const highlight of highlights) {
        const key = snippetKey(highlight);
        if (key in snippetCache.current) {
          next[key] = snippetCache.current[key];
          continue;
        }
        const group = grouped.get(highlight.chapter_index) ?? [];
        group.push(highlight);
        grouped.set(highlight.chapter_index, group);
      }
      for (const [index, group] of grouped) {
        if (cancelled) return;
        const row = chapters[index];
        if (!row) continue;
        const text = await readChapter(row.chapter_index).catch(() => null);
        if (cancelled) return;
        if (text == null) continue;
        for (const highlight of group) {
          const start = Math.max(0, highlight.start_offset - row.start_offset);
          const end = Math.max(start, highlight.end_offset - row.start_offset);
          next[snippetKey(highlight)] = text.slice(start, end).trim();
        }
      }
      if (!cancelled) { snippetCache.current = next; setSnippets(next); }
    })();
    return () => { cancelled = true; };
  }, [chapters, highlights, readChapter, tab, visible]);

  const chapterTitle = (index: number) =>
    chapters[index]?.title ?? `Chapter ${index + 1}`;

  const bookmarkFraction = (b: BookmarkRow) =>
    b.chapter_char_offset && chapters[b.chapter_index]?.char_count
      ? b.chapter_char_offset / chapters[b.chapter_index].char_count
      : undefined;

  // --- Search / sort tools -------------------------------------------------
  const q = query.trim().toLowerCase();

  const SORT_LABELS: Record<Tab, readonly [SortKey, string][]> = {
    toc: [['asc', 'Ascending'], ['desc', 'Descending']],
    ann: [['asc', 'Oldest'], ['desc', 'Newest']],
    bm: [['asc', 'Oldest'], ['desc', 'Newest']],
  };
  const SEARCH_PLACEHOLDER: Record<Tab, string> = {
    toc: 'Search chapters…',
    ann: 'Search highlights & notes…',
    bm: 'Search bookmarks…',
  };

  const tocItems = useMemo(() => {
    if (!visible || tab !== 'toc') return [];
    const rows = chapters.map((ch, index) => ({ ch, index }));
    const filtered = q ? rows.filter(({ ch }) => ch.title?.toLowerCase().includes(q)) : rows;
    return sort === 'desc' ? filtered.reverse() : filtered;
  }, [chapters, q, sort, tab, visible]);
  const tocInitial =
    q || sort === 'desc'
      ? 0
      : currentIndex;

  const annItems = useMemo(() => tab === 'ann' ? highlights.filter(h => !q ||
    [snippets[snippetKey(h)], h.note, chapters[h.chapter_index]?.title ?? `Chapter ${h.chapter_index + 1}`]
      .some(value => value?.toLowerCase().includes(q)))
    .sort((a, b) => sort === 'desc' ? b.created_at.localeCompare(a.created_at) : a.created_at.localeCompare(b.created_at)) : [],
    [tab, highlights, chapters, snippets, q, sort]);
  const bmItems = useMemo(() => tab === 'bm' ? bookmarks.filter(b => !q ||
    [b.label, b.snippet, chapters[b.chapter_index]?.title ?? `Chapter ${b.chapter_index + 1}`]
      .some(value => value?.toLowerCase().includes(q)))
    .sort((a, b) => sort === 'desc' ? b.created_at.localeCompare(a.created_at) : a.created_at.localeCompare(b.created_at)) : [],
    [tab, bookmarks, chapters, q, sort]);

  return (
    <ReaderOverlay inline visible={visible} onClose={close}>
      <View pointerEvents="box-none" className="flex-1">
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)', opacity: drag ?? 1 }]} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close contents"
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="box-none" className="flex-1 flex-row justify-end">
        <Animated.View {...swipe}
          className="bg-surface h-full"
          style={{ width: panelWidth, transform: [{ translateX: drag ? drag.interpolate({ inputRange: [0, 1], outputRange: [panelWidth, 0] }) : 0 }], paddingTop: insets.top, paddingRight: insets.right, paddingBottom: insets.bottom }}>
          {/* Tab bar */}
          <View className="flex-row border-b border-line pt-3">
            {TABS.map(([key, icon, label]) => {
              const on = tab === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    if (on) setToolsOpen((v) => !v);
                    else {
                      setTab(key);
                      resetTools();
                    }
                  }}
                  className={`flex-1 items-center pb-2 border-b-[3px] ${pressFeedback}`}
                  style={{ borderBottomColor: on ? accent.hex : 'transparent' }}>
                  <Icon name={icon} size={20} tone={on ? 'default' : 'muted'} />
                </Pressable>
              );
            })}
          </View>

          {/* Collapsible search / sort tools (tap the active tab icon to toggle) */}
          {toolsOpen && (
            <View className="border-b border-line px-4 py-2.5 gap-2">
              <View className="flex-row items-center rounded-lg border border-line bg-bg px-3">
                <Icon name="search" size={16} tone="muted" />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={SEARCH_PLACEHOLDER[tab]}
                  placeholderTextColor={colors.mu}
                  autoCorrect={false}
                  autoCapitalize="none"
                  className="flex-1 font-ui text-tx text-[14px] py-2 px-2"
                />
                {!!query && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear search"
                    onPress={() => setQuery('')}
                    className={`p-1 ${pressFeedback}`}>
                    <Icon name="close-circle" size={16} tone="muted" />
                  </Pressable>
                )}
              </View>
              <View className="flex-row gap-1.5">
                {SORT_LABELS[tab].map(([key, label]) => {
                  const on = sort === key;
                  return (
                    <Pressable
                      key={key}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      onPress={() => setSort(key)}
                      className={`rounded-full border px-3 py-1 ${pressFeedback}`}
                      style={{
                        borderColor: on ? accent.hex : colors.ln,
                        backgroundColor: on ? accent.hexStrong : 'transparent',
                      }}>
                      <Text
                        className="font-ui text-[12px] font-semibold"
                        style={{ color: on ? contrastText(accent.hexStrong) : colors.mu }}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {tab === 'toc' ? (
            <FlatList renderScrollComponent={renderThemedScroll} showsVerticalScrollIndicator={showScrollbar}
              key="chapters"
              keyboardShouldPersistTaps="handled"
              data={tocItems}
              initialScrollIndex={tocInitial}
              getItemLayout={(_, index) => ({ length: rowHeight, offset: rowHeight * index, index })}
              keyExtractor={(item) => String(item.ch.chapter_index)}
              ListEmptyComponent={
                <Text className="font-ui text-mu px-6 py-8">No matching chapters.</Text>
              }
              renderItem={({ item: { ch, index: i } }) => {
                const on = i === currentIndex;
                return (
                  <Pressable
                    key={ch.chapter_index}
                    onPress={() => {
                      close();
                      onJumpChapter(i);
                    }}
                    className={`px-6 justify-center ${pressFeedback}`}
                    style={{ height: rowHeight, backgroundColor: on ? accent.hexStrong : undefined }}>
                    <Text
                      numberOfLines={2}
                      className="font-ui text-tx text-[15px]"
                      style={on ? { color: contrastText(accent.hexStrong) } : undefined}>
                      {ch.title ?? `Chapter ${i + 1}`}
                    </Text>
                  </Pressable>
                );
              }} />
          ) : tab === 'ann' ? (
            <FlatList renderScrollComponent={renderThemedScroll} showsVerticalScrollIndicator={showScrollbar}
              key="annotations"
              data={annItems}
              keyExtractor={item => item.id}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={<Text className="font-ui text-mu px-6 py-8">
                {highlights.length ? 'No matching annotations.' : 'No highlights or notes yet.'}
              </Text>}
              renderItem={({ item: h }) => {
                  const snippet = snippets[snippetKey(h)];
                  const { color, underline } = decodeHighlightStyle(h.color);
                  return (
                    <View className="px-4 pb-3 border-b border-line">
                      <View className="flex-row items-center min-h-11 gap-2">
                        <View className="h-4 w-4 rounded-full border border-line" style={{ backgroundColor: color ?? colors.mu }} />
                        <Text numberOfLines={2} className="flex-1 font-ui text-tx text-[13px] font-semibold">
                          {chapterTitle(h.chapter_index)}
                        </Text>
                        <Pressable accessibilityRole="button" accessibilityLabel="Highlight options" aria-expanded={menuId === h.id}
                          onPress={() => setMenuId(menuId === h.id ? null : h.id)}
                          className={`h-11 w-11 items-center justify-center ${pressFeedback}`}>
                          <Icon name="ellipsis-vertical" size={18} tone="muted" />
                        </Pressable>
                      </View>
                      <Pressable accessibilityRole="button" accessibilityLabel={(underline ? 'Open underlined passage' : 'Open highlighted passage') + ' in ' + chapterTitle(h.chapter_index)}
                        onPress={() => { close(); onJumpOffset(h.start_offset); }} className={pressFeedback}>
                        <Text numberOfLines={10} className="text-tx font-serif text-[16px] leading-[21px]">
                          {snippet || 'Selected passage'}
                        </Text>
                        {!!h.note && <View className="mt-3 border-l-2 pl-2" style={{ borderLeftColor: color ?? colors.ln }}>
                          <Text className="font-ui text-mu text-[11px] tracking-wide">YOUR NOTE</Text>
                          <Text numberOfLines={5} className="font-ui text-tx text-[14px] mt-1">{h.note}</Text>
                        </View>}
                      </Pressable>
                      {menuId === h.id && (
                        <View className="mt-2 flex-row flex-wrap justify-end rounded-lg border border-line">
                          <Pressable accessibilityRole="button" onPress={() => {
                            setNoteDraft(h.note ?? '');
                            setEditingId(h.id);
                            setMenuId(null);
                          }} className={`px-3 py-2 ${pressFeedback}`}>
                            <Text className="font-ui text-tx text-[13px]">{h.note ? 'Edit note' : 'Add note'}</Text>
                          </Pressable>
                          <Pressable accessibilityRole="button" onPress={() => {
                            onDeleteHighlight(h.id);
                            setMenuId(null);
                          }} className={`px-3 py-2 ${pressFeedback}`}>
                            <Text className="font-ui text-tx text-[13px]">Delete highlight</Text>
                          </Pressable>
                        </View>
                      )}
                      {editingId === h.id && (
                        <View className="mt-2">
                          <TextInput value={noteDraft} onChangeText={setNoteDraft} multiline
                            placeholder="Add a note" className="font-ui text-tx text-[14px] rounded-lg border border-line bg-surface px-3 py-2" />
                          <View className="flex-row justify-end gap-3 mt-2">
                            <Pressable accessibilityRole="button" onPress={() => setEditingId(null)} className={`px-2 py-1 ${pressFeedback}`}>
                              <Text className="font-ui text-mu text-[13px]">Cancel</Text>
                            </Pressable>
                            <Pressable accessibilityRole="button" onPress={async () => {
                              if (await onUpdateHighlightNote(h.id, noteDraft)) {
                                setEditingId(current => current === h.id ? null : current);
                              }
                            }} className={`px-2 py-1 ${pressFeedback}`}>
                              <Text className="font-ui text-[13px]" style={{ color: accent.hex }}>Save note</Text>
                            </Pressable>
                          </View>
                        </View>
                      )}
                    </View>
                  );
              }} />
          ) : (
          <ScrollView showsVerticalScrollIndicator={showScrollbar} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingVertical: 8 }}>
            {bookmarks.length === 0 ? (
                <Text className="font-ui text-mu px-6 py-8">
                  No bookmarks yet. Use the menu, then Add bookmark.
                </Text>
              ) : bmItems.length === 0 ? (
                <Text className="font-ui text-mu px-6 py-8">No matching bookmarks.</Text>
              ) : (
                bmItems.map((b) => {
                  const frac = bookmarkFraction(b);
                  return (
                    <View key={b.id} className="flex-row items-center">
                      <Pressable
                        className={`flex-1 px-6 py-3.5 ${pressFeedback}`}
                        onPress={() => {
                          close();
                          onJumpChapter(b.chapter_index, frac);
                        }}>
                        <Text numberOfLines={1} className="font-ui text-tx text-[15px]">
                          {chapterTitle(b.chapter_index)}
                        </Text>
                        <Text className="font-ui text-mu text-[13px]">
                          {frac != null ? `${Math.round(frac * 100)}% of chapter` : 'Bookmark'}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Delete bookmark"
                        onPress={() => onDeleteBookmark(b.id)}
                        className={`p-2 mr-2 ${pressFeedback}`}>
                        <Icon name="trash-outline" size={16} tone="muted" />
                      </Pressable>
                    </View>
                  );
                })
              )}
          </ScrollView>)}
        </Animated.View>
        </View>
      </View>
    </ReaderOverlay>
  );
}
