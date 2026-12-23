import { RippleButton } from '@/components/ui/RippleButton';
import { useTranslate } from '@/features/settings/useTranslate';
import { ThemedScrollView as ScrollView, renderThemedScroll } from '@/components/ui/ThemedScrollView';
import { contentsWidth } from './useContentsEdge';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { SettingKeys } from '@/lib/settingsKeys';
import { useSettings, useScrollIndicator } from '@/features/settings/SettingsProvider';
import { ReaderOverlay } from './ReaderOverlay';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, FlatList, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '@/theme/ThemeProvider';
import { contrastText } from '@/lib/color';
import { Icon, IconPressable, type IconName } from '@/components/ui/icon';
import { pressFeedback } from '@/components/ui/press-feedback';
import { useDismissSwipe } from '@/components/ui/useDismissSwipe';
import type { BookmarkRow } from '@/db/repositories/bookmarks';
import type { HighlightRow } from '@/db/repositories/highlights';
import type { ReaderChapter } from './types';
import { decodeHighlightStyle } from './textSelection';

function AnnotationOptionsButton({ expanded, onOpen }: { expanded: boolean; onOpen(x: number, y: number, bottom: number): void }) {
  const trigger = useRef<React.ComponentRef<typeof View>>(null);
  return <IconPressable ref={trigger} collapsable={false} accessibilityRole="button" accessibilityLabel="Highlight options" aria-expanded={expanded}
    onPress={() => trigger.current?.measureInWindow((x, y, width, height) => onOpen(x + width, y, y + height))}
    className="h-11 w-11 items-center justify-center">
    <Icon name="ellipsis-vertical" size={18} tone="muted" />
  </IconPressable>;
}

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
  visible, drag, panelWidth, onSaveWidth, fixedPages,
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
  fixedPages?: boolean;
  visible: boolean; drag?: Animated.Value; panelWidth: number; onSaveWidth(width: number): Promise<void>;
  onClose: () => void;
  chapters: ReaderChapter[];
  currentIndex: number;
  bookmarks: BookmarkRow[];
  highlights: HighlightRow[];
  readChapter(index: number): Promise<string>;
  /** Jump to a chapter index, optionally at a 0–1 fraction of that chapter. */
  onJumpChapter(index: number, fraction?: number): void;
  /** Jump to a global UTF-16 offset. */
  onJumpOffset(offset: number, index: number): void;
  onDeleteBookmark(id: string): void;
  onDeleteHighlight(id: string): void;
  onUpdateHighlightNote(id: string, note: string): Promise<boolean>;
}) {
  const showScrollbar = useScrollIndicator('reader');
  const insets = useSafeAreaInsets();
  const { accent, colors } = useAppTheme();
  const { fontScale, width, height } = useWindowDimensions();
  const { get } = useSettings();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [draftWidth, setDraftWidth] = useState<number>();
  const origin = useRef(panelWidth);
  const displayedWidth = contentsWidth(width, draftWidth ?? panelWidth);
  const resize = usePanGesture({
    enabled: visible && !drag, activateAfterLongPress: 420, maxPointers: 1, runOnJS: true,
    shouldCancelWhenOutside: false,
    onActivate: () => { origin.current = displayedWidth; setDraftWidth(displayedWidth); },
    onUpdate: e => setDraftWidth(contentsWidth(width, origin.current - e.translationX)),
    onDeactivate: e => {
      if (e.canceled) setDraftWidth(undefined);
      else void onSaveWidth(contentsWidth(width, origin.current - e.translationX)).finally(() => setDraftWidth(undefined));
    },
  });
  const t = useTranslate();
  const panelRoot = useRef<React.ComponentRef<typeof View>>(null);
  const rowHeight = Math.max(52, Math.ceil(42 * fontScale + 12));
  const [tab, setTab] = useState<Tab>('toc');
  const [menu, setMenu] = useState<{ row: HighlightRow; x: number; y: number; bottom: number }>();
  const [frame, setFrame] = useState({ width, height });
  if (frame.width !== width || frame.height !== height) {
    setFrame({ width, height }); setMenu(undefined);
  }
  const [editingId, setEditingId] = useState<string | null>(null);
  const menuHighlightVisible = menu && (expanded[menu.row.id + '/highlight'] ?? get(SettingKeys.expandHighlight));
  const [noteDraft, setNoteDraft] = useState('');
  const [wasVisible, setWasVisible] = useState(visible);
  if (wasVisible !== visible) {
    setWasVisible(visible);
    if (!visible) { setExpanded({}); setMenu(undefined); setEditingId(null); setDraftWidth(undefined); }
  }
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
    setMenu(undefined);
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
    <ReaderOverlay inline visible={visible} onClose={menu ? () => setMenu(undefined) : close}>
      <View ref={panelRoot} collapsable={false} pointerEvents="box-none" className="flex-1">
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)', opacity: drag ?? 1 }]} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close contents"
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="box-none" className="flex-1 flex-row justify-end">
        <Animated.View
          className="bg-surface h-full"
          style={{ width: displayedWidth, transform: [{ translateX: drag ? drag.interpolate({ inputRange: [0, 1], outputRange: [panelWidth, 0] }) : 0 }], paddingTop: insets.top, paddingRight: insets.right, paddingBottom: insets.bottom }}>
          <View {...swipe} className="flex-1">
          {/* Tab bar */}
          <View className="flex-row border-b border-line pt-3">
            {TABS.map(([key, icon, label]) => {
              const on = tab === key;
              return (
                <RippleButton
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={t(label)}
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
                </RippleButton>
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
                  placeholder={fixedPages && tab === 'toc' ? 'Find page' : t(SEARCH_PLACEHOLDER[tab])}
                  placeholderTextColor={colors.mu}
                  autoCorrect={false}
                  autoCapitalize="none"
                  className="flex-1 font-ui text-tx text-[14px] py-2 px-2"
                />
                {!!query && (
                  <RippleButton
                    accessibilityRole="button"
                    accessibilityLabel="Clear search"
                    onPress={() => setQuery('')}
                    className={`p-1 ${pressFeedback}`}>
                    <Icon name="close-circle" size={16} tone="muted" />
                  </RippleButton>
                )}
              </View>
              <View className="flex-row gap-1.5">
                {SORT_LABELS[tab].map(([key, label]) => {
                  const on = sort === key;
                  return (
                    <RippleButton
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
                        {t(label)}
                      </Text>
                    </RippleButton>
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
                <Text className="font-ui text-mu px-6 py-8">{fixedPages ? 'No matching pages.' : t('No matching chapters.')}</Text>
              }
              renderItem={({ item: { ch, index: i } }) => {
                const on = i === currentIndex;
                return (
                  <RippleButton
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
                  </RippleButton>
                );
              }} />
          ) : tab === 'ann' ? (
            <FlatList renderScrollComponent={renderThemedScroll} showsVerticalScrollIndicator={showScrollbar}
              key="annotations"
              data={annItems}
              keyExtractor={item => item.id}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={<Text className="font-ui text-mu px-6 py-8">
                {t(highlights.length ? 'No matching annotations.' : 'No highlights or notes yet.')}
              </Text>}
              renderItem={({ item: h }) => {
                  const snippet = snippets[snippetKey(h)];
                  const { color } = decodeHighlightStyle(h.color);
                  const showHighlight = expanded[h.id + '/highlight'] ?? get(SettingKeys.expandHighlight);
                  const showNote = expanded[h.id + '/note'] ?? get(SettingKeys.expandNote);
                  const jump = () => { close(); onJumpOffset(h.start_offset, h.chapter_index); };
                  return (
                    <View className="px-4 pb-3 border-b border-line">
                      <View className="flex-row items-center min-h-11 gap-2">
                        <View className="h-4 w-4 rounded-full border border-line" style={{ backgroundColor: color ?? colors.mu }} />
                        <RippleButton accessibilityRole="button" accessibilityLabel={'Open passage in ' + chapterTitle(h.chapter_index)}
                          onPress={jump} className="flex-1 min-h-11 justify-center">
                        <Text numberOfLines={2} className="font-ui text-tx text-[13px] font-semibold">
                          {chapterTitle(h.chapter_index)}
                        </Text></RippleButton>
                        {!!h.note && <RippleButton accessibilityRole="button" accessibilityLabel={showNote ? 'Hide note' : 'Show note'}
                          accessibilityState={{ expanded: showNote }} className="min-h-11 flex-row items-center gap-1 active:opacity-70"
                          onPress={() => setExpanded(old => ({ ...old, [h.id + '/note']: !showNote }))}>
                          <Text className="font-ui text-[13px] font-semibold text-mu">{t('Note')}</Text>
                          <Icon name={showNote ? 'chevron-down' : 'chevron-forward'} size={15} tone="muted" />
                        </RippleButton>}
                        <AnnotationOptionsButton expanded={menu?.row.id === h.id} onOpen={(x, y, bottom) => {
                          panelRoot.current?.measureInWindow((left, top) => setMenu({ row: h, x: x - left, y: y - top, bottom: bottom - top }));
                        }} />
                      </View>
                      {showHighlight && <RippleButton accessibilityRole="button" onPress={jump} className={pressFeedback}>
                        <Text className="text-tx font-serif text-[16px] leading-[21px]">{snippet || 'Selected passage'}</Text>
                      </RippleButton>}
                      {!!h.note && showNote && <Text className="mt-2 border-l-2 pl-2 font-ui text-tx text-[14px]"
                        style={{ borderLeftColor: color ?? colors.ln }}>{h.note}</Text>}
                      {editingId === h.id && (
                        <View className="mt-2">
                          <TextInput value={noteDraft} onChangeText={setNoteDraft} multiline
                            placeholder={t('Add a note')} className="font-ui text-tx text-[14px] rounded-lg border border-line bg-surface px-3 py-2" />
                          <View className="flex-row justify-end gap-3 mt-2">
                            <RippleButton accessibilityRole="button" onPress={() => setEditingId(null)} className={`px-2 py-1 ${pressFeedback}`}>
                              <Text className="font-ui text-mu text-[13px]">{t('Cancel')}</Text>
                            </RippleButton>
                            <RippleButton accessibilityRole="button" onPress={async () => {
                              if (await onUpdateHighlightNote(h.id, noteDraft)) {
                                setEditingId(current => current === h.id ? null : current);
                              }
                            }} className={`px-2 py-1 ${pressFeedback}`}>
                              <Text className="font-ui text-[13px]" style={{ color: accent.hex }}>{t('Save note')}</Text>
                            </RippleButton>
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
                <Text className="font-ui text-mu px-6 py-8">{t('No matching bookmarks.')}</Text>
              ) : (
                bmItems.map((b) => {
                  const frac = bookmarkFraction(b);
                  return (
                    <View key={b.id} className="flex-row items-center">
                      <RippleButton
                        className={`flex-1 px-6 py-3.5 ${pressFeedback}`}
                        onPress={() => {
                          close();
                          onJumpChapter(b.chapter_index, frac);
                        }}>
                        <Text numberOfLines={1} className="font-ui text-tx text-[15px]">
                          {chapterTitle(b.chapter_index)}
                        </Text>
                        <Text className="font-ui text-mu text-[13px]">
                          {!fixedPages && frac != null ? `${Math.round(frac * 100)}% of chapter` : 'Bookmark'}
                        </Text>
                      </RippleButton>
                      <RippleButton
                        accessibilityRole="button"
                        accessibilityLabel="Delete bookmark"
                        onPress={() => onDeleteBookmark(b.id)}
                        className={`p-2 mr-2 ${pressFeedback}`}>
                        <Icon name="trash-outline" size={16} tone="muted" />
                      </RippleButton>
                    </View>
                  );
                })
              )}
          </ScrollView>)}
          </View>
          <GestureDetector gesture={resize}><View collapsable={false} accessible accessibilityRole="adjustable"
            accessibilityLabel="Contents panel width" accessibilityHint="Hold and drag the left edge to resize"
            accessibilityValue={{ text: Math.round(displayedWidth) + ' points' }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={e => void onSaveWidth(contentsWidth(width, displayedWidth + (e.nativeEvent.actionName === 'increment' ? 24 : -24)))}
            style={{ position: 'absolute', top: insets.top, bottom: insets.bottom, left: 0, width: 16, justifyContent: 'center', alignItems: 'center' }}>
            <View style={{ width: 3, height: 38, borderRadius: 2, backgroundColor: draftWidth === undefined ? colors.ln : accent.hex }} />
          </View></GestureDetector>
        </Animated.View>
        </View>
        {menu && <View style={StyleSheet.absoluteFill} accessibilityViewIsModal onAccessibilityEscape={() => setMenu(undefined)}>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss highlight options" onPress={() => setMenu(undefined)} style={StyleSheet.absoluteFill} />
          <View className="absolute rounded-xl border border-line bg-surface-2 px-1 shadow-lg" style={{
            right: Math.max(8, width - menu.x), width: Math.min(200, displayedWidth - 16),
            ...(height - insets.bottom - menu.bottom < 156 * Math.max(1, fontScale) && menu.y > height / 2
              ? { bottom: height - menu.y } : { top: menu.bottom }) }}>
            <RippleButton accessibilityRole="button" className={`min-h-11 justify-center px-3 ${pressFeedback}`} onPress={() => {
              setExpanded(old => ({ ...old, [menu.row.id + '/highlight']: !menuHighlightVisible }));
              setMenu(undefined);
            }}><Text className="font-ui text-tx">{t(menuHighlightVisible ? 'Hide highlight' : 'Show highlight')}</Text></RippleButton>
            <RippleButton accessibilityRole="button" className={`min-h-11 justify-center px-3 ${pressFeedback}`} onPress={() => {
              setNoteDraft(menu.row.note ?? ''); setEditingId(menu.row.id); setMenu(undefined);
            }}><Text className="font-ui text-tx">{t(menu.row.note ? 'Edit note' : 'Add note')}</Text></RippleButton>
            <RippleButton accessibilityRole="button" className={`min-h-11 justify-center px-3 ${pressFeedback}`} onPress={() => {
              onDeleteHighlight(menu.row.id); setMenu(undefined);
            }}><Text className="font-ui text-tx">{t('Delete highlight')}</Text></RippleButton>
          </View>
        </View>}
      </View>
    </ReaderOverlay>
  );
}
