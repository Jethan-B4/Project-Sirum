import { RippleButton } from '@/components/ui/RippleButton';
import { useTranslate } from '@/features/settings/useTranslate';
import { ThemedScrollView as ScrollView, renderThemedScroll } from '@/components/ui/ThemedScrollView';
import { useScrollIndicator } from '@/features/settings/SettingsProvider';
import { ReaderOverlay } from './ReaderOverlay';
import React, { useEffect, useMemo, useState } from 'react';
import { Animated, FlatList, Keyboard, Text, TextInput, View, useWindowDimensions, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SearchBody, SearchField } from '@/components/ui/SearchTransition';
import { ModalProgress } from '@/components/ui/MotionModal';
import { SlideReveal } from '@/components/ui/SlideReveal';
import { ToggleRow } from '@/components/ui/controls';
import { Icon, IconButton } from '@/components/ui/icon';
import { SirumIllustration } from '@/components/ui/sirum-art';
import type { ReaderChapter, SearchResult } from './types';

import { RESULT_CAP, createBookSearch } from './searchBook';
import { useDelayedLoading } from '@/components/ui/ContentTransition';
import { SkeletonWave } from '@/components/ui/SkeletonWave';

function SearchPlaceholder() {
  const [height, setHeight] = useState(0);
  const rows = Math.ceil(height / 60);
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Searching book"
    className="overflow-hidden" style={{ flex: 1, minHeight: 60 }} onLayout={e => setHeight(e.nativeEvent.layout.height)}>
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
      {Array.from({ length: rows }, (_, i) => <View key={i} className="gap-2 px-5 py-4 border-b border-line">
        <View className="h-3 w-4/5 rounded bg-line" /><View className="h-2 w-1/3 rounded bg-line" />
      </View>)}
    </View>
    <SkeletonWave area="reader" />
  </View>;
}

/**
 * Full-screen in-book search (prototype `.sv`): empty query shows recent
 * searches (device-local history, last 10); typing shows live results with
 * the match highlighted; tapping a result jumps to that position.
 */
export function SearchOverlay({
  visible,
  onClose,
  chapters, currentChapter, pdf,
  readChapter,
  history,
  onAddHistory,
  onClearHistory,
  onResult,
  passageStyle,
  pageColor,
}: {
  passageStyle: TextStyle;
  pageColor: string;
  visible: boolean;
  onClose: () => void;
  chapters: ReaderChapter[];
  currentChapter: number;
  pdf: boolean;
  readChapter(index: number): Promise<string>;
  history: string[];
  onAddHistory(query: string): void;
  onClearHistory(): void;
  onResult(result: SearchResult): void;
}) {
  const t = useTranslate();
  const showScrollbar = useScrollIndicator('reader');
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const columns = Math.max(1, Math.floor((width - 40) / ((passageStyle.fontSize ?? 17) * fontScale * 0.58)));
  const prefix = Math.min(96, Math.floor(columns * 0.7));
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWords, setWholeWords] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [local, setLocal] = useState(false);
  const chapterIndex = local ? currentChapter : undefined;
  const scopeLabel = t(pdf ? 'Current page only' : 'Current chapter only');
  const filtered = local || matchCase || wholeWords;
  const [query, changeQuery] = useState('');
  function setQuery(text: string) {
    if (text === query) return;
    if (text.trim() !== query.trim()) setScan({ query: '', results: [], status: '' });
    changeQuery(text);
  }

  const [scan, setScan] = useState({ query: '', results: [] as SearchResult[], status: '' });
  const term = query.trim();
  const scanKey = JSON.stringify([term, matchCase, wholeWords, chapterIndex]);
  const results = scan.query === scanKey ? scan.results : [];
  const status = scan.query === scanKey ? scan.status : 'Searching...';
  const placeholders = useDelayedLoading(visible && !!term && status === 'Searching...');
  const search = useMemo(() => visible ? createBookSearch(chapters, readChapter) : null, [visible, chapters, readChapter]);
  useEffect(() => {
    if (!search || !term) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      search(
        term,
        () => cancelled,
        (next) => {
          if (!cancelled) setScan({ query: scanKey, results: next, status: 'Searching...' });
        },
        { matchCase, wholeWords, chapterIndex },
      )
        .then((skipped) => {
          if (cancelled) return;
          setScan((prev) => {
            const results = prev.query === scanKey ? prev.results : [];
            const status = [
              results.length === RESULT_CAP && `Showing the first ${RESULT_CAP} matching lines. Try a longer phrase to narrow your search.`,
              skipped && 'Some chapters could not be searched.',
            ].filter(Boolean).join(' ');
            return { query: scanKey, results, status };
          });
        })
        .catch(() => {
          if (!cancelled) setScan(prev => ({ query: scanKey, results: prev.query === scanKey ? prev.results : [], status: 'Search could not finish.' }));
        });
    }, term.length === 1 ? 140 : 85);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [term, search, scanKey, matchCase, wholeWords, chapterIndex]);

  const submit = () => {
    const q = query.trim();
    if (q) onAddHistory(q);
  };

  return (
    <ReaderOverlay search visible={visible} onClose={optionsOpen ? () => setOptionsOpen(false) : onClose}>
      <ModalProgress.Consumer>{progress => <View style={{ flex: 1 }}>
        <View style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}>
          <Animated.View pointerEvents="none" className="absolute inset-0 bg-surface" style={{ opacity: progress?.interpolate({
            inputRange: [0, 0.32, 1], outputRange: [0, 1, 1],
          }) ?? 1 }} />
          <View className="flex-row items-center gap-1 px-2 py-0.5">
            <IconButton icon="arrow-back" label="Back" size={22} onPress={optionsOpen ? () => setOptionsOpen(false) : onClose} />
            <SearchField><TextInput
              autoFocus autoCorrect={false} onFocus={() => setOptionsOpen(false)}
              value={query}
              onChangeText={setQuery} accessibilityLabel={t('Search in book')}
              onSubmitEditing={submit}
              placeholder={t('Search in book')}
              returnKeyType="search"
              className="min-h-11 px-4 py-2 font-ui text-tx text-[16px]"
            /></SearchField>
            {query.length > 0 && (
              <Animated.View style={{ opacity: progress?.interpolate({
                inputRange: [0, 0.36, 0.8, 1], outputRange: [0, 0, 1, 1],
              }) ?? 1 }}>
                <IconButton icon="close" label="Clear search" size={20} tone="muted" onPress={() => setQuery('')} />
              </Animated.View>
            )}
            <IconButton icon="ellipsis-vertical" size={22} tone={filtered || optionsOpen ? 'accent' : 'default'}
              label="Search options" expanded={optionsOpen}
              onPress={() => { Keyboard.dismiss(); setOptionsOpen(open => !open); }} />
          </View>
        </View>
        <SearchBody>
          <View style={{ flex: 1, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }}>
            <SlideReveal expanded={optionsOpen}>
              <ScrollView className="border-b border-line px-5" style={{ maxHeight: Math.max(88, height - insets.top - insets.bottom - 132) }} keyboardShouldPersistTaps="handled">
                <ToggleRow label="Match case" value={matchCase} onChange={setMatchCase} />
                <ToggleRow label="Whole words" value={wholeWords} onChange={setWholeWords} />
                <ToggleRow label={scopeLabel} value={local} onChange={setLocal} />
              </ScrollView>
            </SlideReveal>
            {!optionsOpen && filtered && <Text className="px-5 pb-1 font-ui text-accent text-sm">
              {[local && scopeLabel, matchCase && t('Match case'), wholeWords && t('Whole words')].filter(Boolean).join(' · ')}
            </Text>}
            {!!query.trim() && <Text accessibilityLiveRegion="polite" className="px-5 pb-2 font-ui text-mu text-sm">
              {results.length === RESULT_CAP ? 'First ' + RESULT_CAP : results.length} {t(results.length === 1 ? 'result' : 'results')}
              {status === 'Searching...' ? ' · ' + t('Searching…') : ''}
            </Text>}
            {!query.trim() ? (
              <ScrollView showsVerticalScrollIndicator={showScrollbar} keyboardShouldPersistTaps="handled">
                {history.map((h, i) => (
                  <RippleButton
                    key={`${h}-${i}`}
                    onPress={() => { setOptionsOpen(false); setQuery(h); }}
                    className="flex-row items-center gap-5 px-5 py-4"
                  >
                    <Icon name="time-outline" size={18} tone="muted" />
                    <Text className="font-ui text-tx text-[16px] flex-1">{h}</Text>
                  </RippleButton>
                ))}
                {history.length > 0 && (
                  <RippleButton onPress={onClearHistory}  className="px-5 py-4">
                    <Text className="font-ui text-mu text-[13px]">{t('Clear history')}</Text>
                  </RippleButton>
                )}
              </ScrollView>
            ) : results.length === 0 && status !== 'Searching...' ? (
              <View className="items-center gap-3 px-6 py-8">
                {!status && <SirumIllustration name="search" />}
                <Text className="font-ui text-mu">{t(status || (local ? 'No matches found.' : 'No matches in this book.'))}</Text>
              </View>
            ) : (
              <FlatList key={scanKey} initialNumToRender={8} maxToRenderPerBatch={8} windowSize={5} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}
                ListFooterComponentStyle={status === 'Searching...' ? { flexGrow: 1, minHeight: 60 } : undefined}
                renderScrollComponent={renderThemedScroll} showsVerticalScrollIndicator={showScrollbar}
                ListFooterComponent={
                  status === 'Searching...' ? (placeholders ? <SearchPlaceholder /> : undefined)
                    : status ? <Text className="font-ui text-mu px-6 py-3">{status}</Text> : undefined
                }
                data={results}
                keyboardShouldPersistTaps="handled"
                keyExtractor={(row) => row.chapterIndex + '-' + row.chapterOffset}
                renderItem={({ item: r }) => (
                  <RippleButton
                    onPress={() => {
                      setOptionsOpen(false);
                      onAddHistory(query.trim());
                      onResult(r);
                    }}
                    style={{ backgroundColor: pageColor }}
                    className="px-5 py-3.5 border-b border-line"
                  >
                    <Text numberOfLines={3} style={passageStyle}>
                      {r.before.length > prefix ? '…' + Array.from(r.before).slice(-prefix).join('') : r.before}
                      <Text style={{ color: '#171717', backgroundColor: '#ffdf66' }}>
                        {r.match}
                      </Text>
                      {r.after}
                    </Text>
                    <Text numberOfLines={1} className="font-ui text-[12px] mt-1" style={{ color: passageStyle.color, opacity: 0.8 }}>{r.chapterTitle}</Text>
                  </RippleButton>
                )}
              />
            )}
          </View>
        </SearchBody>
      </View>}</ModalProgress.Consumer>
    </ReaderOverlay>
  );
}
