import { Backdrop } from '@/theme/Backdrop';
import { isLinkedBook } from '@/formats/bookLocation';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { useTranslate } from '@/features/settings/useTranslate';
import { fromSource, sourceBook } from '@/formats/sourceBook';
import { prepareImages } from '@/formats/epub/bookImages';
import { useLoadingAnimation, useMotion } from '@/components/ui/useMotion';
import { SkeletonWave } from '@/components/ui/SkeletonWave';
import { ReadingDim, ReadingDimmer } from '@/components/ui/ReadingDimmer';
import { resolvePageColors } from './themeColor';
import { ContentTransition } from '@/components/ui/ContentTransition';
import { ReaderMotion, ReaderOverlay } from './ReaderOverlay';
import { BookPassage, type LoadedChapter } from './BookPassage';
import { ReaderImagePopup, type ReaderImage } from './ReaderImagePopup';
import { LinkPreview } from './LinkPreview';
import { createChapterCache, canPromoteNeighbor } from './chapterCache';
import { consumePassage, rememberPassage, type ReaderLocation } from './readerHistory';
import { PageFold, TurnFace } from './PageFold';
import { swipePreviewStyle } from './swipe';
import type { Direction } from './useSwipeTurn';
import { StatusBar } from 'expo-status-bar';
import { useIsFocused, useFocusEffect, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from 'react';
import { ActivityIndicator, AccessibilityInfo, Animated, BackHandler, Easing, Linking, AppState, Pressable, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { readChapterFile } from '@/formats/chapterStorage';
import Slider from '@react-native-community/slider';
import { useReaderBrightness } from './useReaderBrightness';
import { useKeepAwake } from 'expo-keep-awake';

import { AppBar, Screen, useChrome } from '@/components/chrome/app-bar';
import { Icon, IconButton, IconPressable } from '@/components/ui/icon';
import { RippleButton } from '@/components/ui/RippleButton';
import { bookmarks as bookmarksRepo } from '@/db/repositories/bookmarks';
import { chapters as chaptersRepo } from '@/db/repositories/chapters';
import { documents } from '@/db/repositories/documents';
import { highlights as highlightsRepo } from '@/db/repositories/highlights';
import * as Clipboard from 'expo-clipboard';
import { progress as progressRepo } from '@/db/repositories/progress';
import { useSettings } from '@/features/settings/SettingsProvider';
import {
  DEFAULT_READING_STYLE,
  normalizeStylePatch,
  readerBookKey,
  SettingKeys,
  brightnessPreference, readingDimOpacity, type BrightnessPreference,
  type ReadingStyle,
} from '@/lib/settingsKeys';
import { chapterFileStem, presentationFile, type ChapterNavigation } from '@/formats/types';
import { chapterNavigation, readSupplement } from '@/formats/epub/navigationCache';
import { linkedPassage, resolveBookLink } from '@/text/links';
import { contrastText, linkColor } from '@/lib/color';
import { chunkChapter } from '@/text/chunk';
import { useAppTheme } from '@/theme/ThemeProvider';
import { SirumIllustration } from '@/components/ui/sirum-art';
import { ThemePalettes } from '@/theme/palette';
import {
  bookPercent,
  bookSliderDestination,
  pagedSliderDestination, type SliderTarget,
  chapterTurnDestination,
  displayPercent,
  progressLabel,
} from '@/text/position';
import { ChunkedChapter } from './ChunkedChapter';
import type { ProgressInput } from '@/db/repositories/progress';
import { useContentsEdge } from './useContentsEdge';
import { ContentsPanel } from './ContentsPanel';
import { ReaderOptionsPopup } from './ReaderOptionsPopup';
import { DisplayPopup } from './DisplayPopup';
import { BASE_FONT_SIZE, readingFontFamily } from './ReadingStyleEditor';
import { prepareReadingFont, useReadingFont } from './useReadingFont';
import { resumePosition, savedPassage } from './resume';
import { openSelectionApp, searchSelection, type SelectionAction } from './selectionApps';
import { SelectionMagnifier } from './SelectionMagnifier';
import { ReaderSelectionPopup } from './ReaderSelectionPopup';
import { characterRangeAt, characterSelection, DRAFT_HIGHLIGHT_ID, encodeHighlightStyle, heldPassage, moveRangeEdge, selectionStyle, wordRangeAt, type RangeEdge, type SelectionAnchor, type SelectionLayout } from './textSelection';
import { SearchOverlay } from './SearchOverlay';
import type { ReaderChapter, SearchResult } from './types';
import type { BookmarkRow } from '@/db/repositories/bookmarks';
import type { HighlightRow } from '@/db/repositories/highlights';
import type { DocumentRow } from '@/db/repositories/documents';
import { logger } from '@/lib/logger';
import { haptics } from '@/lib/haptics';

type Overlay = 'none' | 'menu' | 'panel' | 'display' | 'search';
type ResolvedBookLink = ReturnType<typeof resolveBookLink>;
type LinkPopupState = {
  label: string;
  target: ResolvedBookLink;
  preview: string;
  offset?: number;
  page?: LoadedChapter;
  section?: Awaited<ReturnType<typeof readSupplement>>;
  loading: boolean;
  error?: string;
};
type ReaderSelection = {
  chapterIndex: number;
  startOffset: number;
  endOffset: number;
  anchor: SelectionAnchor;
  heldOffset?: number;
  text: string;
  highlightId?: string;
  color: string;
  underline: boolean;
  note: string;
  picking?: RangeEdge;
};

// Hidden neighbors only need new content when the layout or marks change.
// Keep the same native text, gestures and scroll view when promoted.
const PassageSlot = React.memo(BookPassage, (prev, next) => !!prev.preview && !!next.preview &&
  prev.page === next.page && prev.highlights === next.highlights && prev.style.bg === next.style.bg &&
  prev.style.tx === next.style.tx && !!prev.footer === !!next.footer);

export default function ReaderScreen() {
  const { id, passage } = useLocalSearchParams<{ id: string; passage?: string }>();
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BookReader key={id} id={id} passage={typeof passage === 'string' ? passage : undefined} />
    </GestureHandlerRootView>
  );
}

function BookReader({ id, passage }: { id: string; passage?: string }) {
  const t = useTranslate();
  const router = useRouter();
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [viewportHeight, setViewportHeight] = useState(winHeight);
  const { get, getJson, setJson, has, set, remove } = useSettings();
  const { toast } = useChrome();
  const { accent, colors, name: themeName, paper } = useAppTheme();
  useKeepAwake();

  const percentageMode = get(SettingKeys.readerPercentageMode);
  const brightnessSetting = brightnessPreference(get(SettingKeys.deviceReaderBrightness));
  const searchHistory = get(SettingKeys.deviceSearchHistory);
  const activeHighlightStyle = get(SettingKeys.readerHighlightStyle);

  const [doc, setDoc] = useState<DocumentRow | null>(null);
  const pdf = doc?.format === 'pdf';
  const [chs, setChs] = useState<ReaderChapter[]>([]);
  const [loadError, setLoadError] = useState<{ message: string; storage?: boolean } | null>(null);
  const [overlay, setOverlay] = useState<Overlay>('none');
  const [toolbarHeight, setToolbarHeight] = useState(54);
  const [progressHeight, setProgressHeight] = useState(54);
  const [controlsVisible, setControlsVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  useEffect(() => {
    let pending = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      pending = false;
      setReducedMotion(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (pending) setReducedMotion(value); });
    return () => { pending = false; subscription.remove(); };
  }, []);
  const [screenReader, setScreenReader] = useState(false);
  useEffect(() => {
    let waitingForInitialValue = true;
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', (enabled) => {
      waitingForInitialValue = false;
      setScreenReader(enabled);
    });
    AccessibilityInfo.isScreenReaderEnabled().then((enabled) => {
      if (waitingForInitialValue) setScreenReader(enabled);
    });
    return () => { waitingForInitialValue = false; subscription.remove(); };
  }, []);
  const [activeChapter, setActiveChapter] = useState<{ index: number; page: LoadedChapter | null; requestedPage?: number; slot?: string }>({
    index: 0,
    page: null,
  });
  const chIdx = activeChapter.index;
  const loaded = activeChapter.page;
  const [frac, setFrac] = useState(0);
  const [scrub, setScrub] = useState<number | null>(null);
  const [sliderStart, setSliderStart] = useState<number | null>(null);
  const scrubFrame = useRef<number | undefined>(undefined);
  const nextScrub = useRef(0);
  useEffect(() => () => { if (scrubFrame.current !== undefined) cancelAnimationFrame(scrubFrame.current); }, []);
  const [bms, setBms] = useState<BookmarkRow[]>([]);
  const [hls, setHls] = useState<HighlightRow[]>([]);
  const [draftSelection, setSelection] = useState<ReaderSelection | null>(null);
  const selection = draftSelection?.chapterIndex === chIdx ? draftSelection : null;
  const [holdingText, setHoldingText] = useState(false);
  const selectionLayoutRef = useRef<SelectionLayout>({});
  const annotationWrite = useRef(false);
  const [savingAnnotation, setSavingAnnotation] = useState(false);
  const [pmDismissed, setPmDismissed] = useState(false);

  // Reading style: synced default + optional per-book override (changed fields only).
  const defaultStyle = useMemo<ReadingStyle>(
    () => ({
      ...DEFAULT_READING_STYLE,
      ...(normalizeStylePatch(
        getJson<Partial<ReadingStyle>>(SettingKeys.readerStyle)
      ) ?? {}),
    }),
    [getJson]
  );
  const bookKey = id ? readerBookKey(id) : '';
  const storedBookOverride = useMemo(
    () => (id ? normalizeStylePatch(getJson<Partial<ReadingStyle>>(bookKey)) : undefined),
    [getJson, id, bookKey]
  );
  // Show edits immediately and serialize their writes, including a reset after a rapid series of taps.
  const [pendingBookStyle, setPendingBookStyle] = useState<{ value?: Partial<ReadingStyle> } | null>(null);
  const styleWrites = useRef(Promise.resolve());
  const bookOverride = pendingBookStyle ? pendingBookStyle.value : storedBookOverride;
  const hasOverride = !!bookOverride && Object.keys(bookOverride).length > 0;
  const chosenStyle: ReadingStyle = { ...defaultStyle, ...(bookOverride ?? {}) };
  const style = { ...chosenStyle, ...(paper ? { bg: paper.bg, tx: paper.tx } : resolvePageColors(chosenStyle, ThemePalettes[themeName].bg)) };
  const turnByViewport = pdf || !screenReader && (style.flow === 'paged' || (style.flow === 'auto' && winWidth >= 700));

  const [searchMark, setSearchMark] = useState<{ ticket: number; result: SearchResult; presented?: boolean }>();
  useEffect(() => {
    if (!searchMark?.presented) return;
    const timer = setTimeout(() => setSearchMark(undefined), 2300);
    return () => clearTimeout(timer);
  }, [searchMark]);
  const [navigationRevision, setNavigationRevision] = useState(0);
  const passageRevision = useRef(0);
  const [ready, setReady] = useState(false);
  const activeText = loaded?.index === chIdx ? loaded.text : null;
  const missingLocalFile = ready && !!doc && (!doc.local_uri || !doc.text_dir);
  const nav = loaded?.index === chIdx ? loaded.nav : null;
  const fixedPdf = pdf && !(style.pdfText && activeText);
  const sources = useMemo(() => chs.map((row) => row.source_href), [chs]);
  const ch = chs[chIdx];
  const charCount = doc?.char_count ?? 0;
  const markedPosition = useRef<Pick<ProgressInput, 'chapterIndex' | 'chapterCharOffset'> | null>(null);
  const pending = useRef<ProgressInput | null>(null);
  const openingPassage = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastOffset = useRef(0);
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const value = pending.current;
    if (value) {
      pending.current = null;
      const mark = markedPosition.current;
      const moved = !!mark && (value.chapterIndex !== mark.chapterIndex || value.chapterCharOffset !== mark.chapterCharOffset);
      if (mark && !moved) return;
      void progressRepo.upsert(id, value, moved).then(() => {
        if (moved && markedPosition.current === mark) markedPosition.current = null;
      }).catch(() => toast('Reading position could not be saved'));
    }
  }, [id, toast]);

  useFocusEffect(useCallback(() => () => { flush(); setSelection(null); }, [flush]));
  const source = useMemo(() => doc?.local_uri && fromSource(doc.text_dir) ? sourceBook(doc) : null, [doc]);
  useEffect(() => {
    source?.activate();
    return () => source?.close();
  }, [source]);
  const mediaDir = source?.dir ?? doc?.text_dir;
  const supplementFor = async (uri: string, path: string, dir: string) => {
    if (!source) return readSupplement(uri, path, dir);
    const { text, navigation } = await source.read(path, true, true);
    if (!navigation) throw new Error('The linked section is unavailable.');
    return { text, navigation, firstHeading: undefined };
  };

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flush();
    });
    return () => { subscription.remove(); flush(); };
  }, [flush]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const catalog = Promise.all([chaptersRepo.list(id), bookmarksRepo.list(id).catch(() => []), highlightsRepo.list(id).catch(() => [])]);
      const opening = Promise.all([documents.getById(id), progressRepo.get(id)]).then(async ([d, saved]) => {
        const index = saved?.chapter_index ?? 0;
        let page: LoadedChapter | null = null;
        if (!passage && d?.text_dir && d.local_uri && !fromSource(d.text_dir) && index >= 0) {
          const dir = d.text_dir + '/';
          try {
            const [text, nav] = await Promise.all([
              readChapterFile(dir + chapterFileStem(index) + '.txt'),
              d.format === 'epub' ? readChapterFile(dir + presentationFile(index)).then(raw => JSON.parse(raw) as ChapterNavigation) : null,
            ]);
            await prepareImages(d.text_dir, nav);
            page = { index, text, nav };
          } catch { /* Legacy or missing files go through the normal chapter loader after resolving the saved position. */ }
        }
        return { d, saved, page };
      });
      const [[rows, bm, hl], { d, saved, page }] = await Promise.all([catalog, opening]);

      if (cancelled) return;
      if (!d) throw new Error('Book could not be found.');
      const prior = resumePosition(rows, saved);
      const target = savedPassage(passage, bm, hl, rows);
      const { row, index, offset } = target ?? prior;
      openingPassage.current = !!target;
      if (d.completion_tag && saved) markedPosition.current = { chapterIndex: prior.index, chapterCharOffset: prior.offset };
      lastOffset.current = (row?.start_offset ?? 0) + offset;
      setFrac(row?.char_count ? offset / row.char_count : 0);
      setActiveChapter({ index, page: page?.index === index ? page : null });
      setChs(rows);
      setDoc(d);
      setBms(bm);
      setHls(hl);
      setReady(true);
    })().catch((e) => { if (!cancelled) setLoadError({ message: String(e) }); });
    return () => { cancelled = true; };
  }, [id, passage]);

  const readChapter = useCallback((index: number) => {
    if (source) return source.read(chs[index].source_href, false).then(section => section.text);
    const file = chapterFileStem(index) + '.txt';
    return readChapterFile(doc?.text_dir + '/' + file);
  }, [doc?.text_dir, source, chs]);

  const publisherFont = style.fam === 'book';
  const chapterCache = useMemo(() => createChapterCache(async (index: number) => {
    const row = chs[index];
    if (!row) throw new Error('Chapter is not available.');
    if (source) {
      const { text, navigation } = await source.read(row.source_href);
      if (publisherFont) await prepareReadingFont(navigation?.bookFont, mediaDir);
      return { index, text, nav: navigation };
    }
    const storedIndex = row.chapter_index;
    const [text, presentation] = await Promise.all([
      readChapter(storedIndex),
      doc?.format === 'epub' && doc.local_uri && doc.text_dir
        ? chapterNavigation(doc.local_uri, doc.text_dir, chs, storedIndex).catch(() => null) : null,
    ]);
    await Promise.all([prepareImages(doc?.text_dir, presentation),
      publisherFont && prepareReadingFont(presentation?.bookFont, mediaDir)]);
    return { index, text, nav: presentation };
  }, page => doc?.format !== 'epub' || page.nav !== null), [chs, doc, readChapter, source, mediaDir, publisherFont]);
  const loadChapter = chapterCache.load;

  // Decode the requested passage immediately. Keep speculative layout and image
  // work out of the route animation, even when the JS thread appears idle.
  const { bookDuration } = useMotion();
  const [opened, setOpened] = useState(!bookDuration);
  useEffect(() => {
    if (opened) return;
    const timer = setTimeout(() => setOpened(true), bookDuration);
    return () => clearTimeout(timer);
  }, [opened, bookDuration]);
  const [neighbors, setNeighbors] = useState<LoadedChapter[]>([]);
  const [dragPreview, setDragPreview] = useState<{ slot: string; progress: Animated.Value } | null>(null);
  const stageNeighbors = !pdf && !screenReader && style.flow !== 'continuous';
  const slotFor = useCallback((index: number) => navigationRevision + '/near/' + index, [navigationRevision]);
  useEffect(() => {
    source?.focus(chIdx);
    chapterCache.focus(chIdx, loaded?.index === chIdx ? loaded : undefined);
    if (loaded?.index !== chIdx || (!opened && style.flow !== 'continuous')) return;
    let active = true;
    const preload = () => {
      const adjacent = [chIdx + 1, chIdx - 1].filter(index => index >= 0 && index < chs.length);
      if (!adjacent.length) return;
      for (const index of adjacent) {
        void loadChapter(index).then(page => {
          if (!active || pdf || chapterCache.peek(index) !== page) return;
          // A large illustration on one side must not hold up the other.
          React.startTransition(() => setNeighbors(previous => [
            ...previous.filter(item => item.index !== index && adjacent.includes(item.index)), page,
          ]));
        }).catch(error => logger.warn('Adjacent chapter preload failed', { error: String(error), index }));
      }
    };
    const idle = style.flow === 'continuous' ? undefined : requestIdleCallback(preload, { timeout: 350 });
    if (idle === undefined) preload();
    return () => { active = false; if (idle !== undefined) cancelIdleCallback(idle); };
  }, [opened, chs.length, chIdx, loaded, chapterCache, loadChapter, source, pdf, style.flow]);

  useEffect(() => {
    if (missingLocalFile || !ch || loaded?.index === chIdx) return;
    let cancelled = false;
    loadChapter(chIdx).then((page) => {
      if (!cancelled) {
        setLoadError(null);
        if (openingPassage.current) {
          const local = Math.min(page.text.length, Math.max(0, lastOffset.current - ch.start_offset));
          lastOffset.current = ch.start_offset + local;
          setFrac(page.text.length ? local / page.text.length : 0);
        } else if (source) {
          // Spine imports can use estimated chapter lengths until the text is decoded.
          const mark = markedPosition.current;
          if (mark && mark.chapterIndex === chIdx && mark.chapterCharOffset === ch.char_count && ch.char_count > 0) {
            mark.chapterCharOffset = page.text.length;
            lastOffset.current = ch.start_offset + page.text.length;
          }
          const local = Math.max(0, lastOffset.current - ch.start_offset);
          setFrac(page.text.length ? Math.min(1, local / page.text.length) : 0);
        }
        setActiveChapter(current => current.index === page.index ? { ...current, page } : current);
      }
    }).catch(() => {
      if (!cancelled) setLoadError({ message: isLinkedBook(doc?.local_uri) ? 'Cannot read the linked file. Import the original book again to reconnect it.' : 'This chapter could not be read from device storage.', storage: true });
    });
    return () => { cancelled = true; };
  }, [ch, chIdx, loaded?.index, loadChapter, missingLocalFile, doc?.local_uri, source]);

  const readForSearch = useCallback((index: number) => {
    const page = loaded?.index === index ? loaded : chapterCache.peek(index);
    return page ? Promise.resolve(page.text) : readChapter(index);
  }, [chapterCache, loaded, readChapter]);

  const showPosition = useCallback((index: number, displayOffset: number, length = activeText?.length) => {
    const row = chs[index];
    const fraction = length ? Math.min(1, displayOffset / length) : 0;
    setFrac((previous) => {
      if (index !== chIdx || fraction === 0 || displayPercent(previous) !== displayPercent(fraction)) return fraction;
      const previousGlobal = row.start_offset + previous * row.char_count;
      return displayPercent(bookPercent(previousGlobal, charCount)) === displayPercent(bookPercent(row.start_offset + fraction * row.char_count, charCount))
        ? previous : fraction;
    });
  }, [chs, chIdx, charCount, activeText]);

  const recordPosition = useCallback((index: number, offset: number, displayOffset = offset, length = activeText?.length) => {
    const row = chs[index];
    const global = row.start_offset + offset;
    if (pdf) { lastOffset.current = global; return; }
    showPosition(index, displayOffset, length);
    if (global === lastOffset.current && index === chIdx) return;
    lastOffset.current = global;
    pending.current = {
      charOffset: global, chapterIndex: index, chapterCharOffset: offset,
      percent: bookPercent(row.start_offset + (length ? offset / length * row.char_count : 0), charCount),
      snippet: loaded?.index === index ? loaded.text.slice(offset, offset + 100) : undefined,
    };
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 750);
  }, [chs, chIdx, loaded, charCount, flush, showPosition, activeText, pdf]);

  // Browsing a profile never writes progress. Only commit a jump after its text loads.
  useEffect(() => {
    if (!openingPassage.current || !loaded || !ch || loaded.index !== chIdx) return;
    openingPassage.current = false;
    if (pdf) return;
    const offset = lastOffset.current - ch.start_offset;
    const within = loaded.text.length ? offset / loaded.text.length : 0;
    pending.current = { charOffset: lastOffset.current, chapterIndex: chIdx, chapterCharOffset: offset,
      percent: bookPercent(ch.start_offset + within * ch.char_count, charCount), snippet: loaded.text.slice(offset, offset + 100) };
    flush();
  }, [pdf, loaded, ch, chIdx, charCount, flush]);

  // A fixed page has no moving text offset. Record the first page as well.
  useEffect(() => {
    if (!pdf || !loaded || !ch || loaded.index !== chIdx) return;
    pending.current = { charOffset: ch.start_offset, chapterIndex: chIdx, chapterCharOffset: 0,
      percent: bookPercent(chIdx + 1, charCount), snippet: ch.title ?? undefined };
    flush();
  }, [pdf, loaded, ch, chIdx, charCount, flush]);

  const request = useRef(0);
  const [direction, setDirection] = useState(1);
  useEffect(() => () => { request.current++; }, []);
  const [chapterLoading, setChapterLoading] = useState(false);
  const [renderingChapter, startChapterTransition] = useTransition();
  const [swipeTarget, setSwipeTarget] = useState<{ index: number; ticket: number } | null>(null);
  const [slowTurn, setSlowTurn] = useState(false);
  const waitingForTurn = chapterLoading;
  if (!waitingForTurn && slowTurn) setSlowTurn(false);
  useEffect(() => {
    if (!waitingForTurn) return;
    const timer = setTimeout(() => setSlowTurn(true), 220);
    return () => clearTimeout(timer);
  }, [waitingForTurn]);
  const [history, setHistory] = useState<ReaderLocation[]>([]);
  const returning = useRef(false);
  const [supplementVisible, setSupplementVisible] = useState(false);
  const [supplement, setSupplement] = useState<{
    section: Awaited<ReturnType<typeof readSupplement>>;
    path: string; offset: number; revision: number;
  } | null>(null);
  const supplementOffset = useRef(0);
  const currentLocation = useCallback((): ReaderLocation => supplementVisible && supplement
    ? { path: supplement.path, offset: supplementOffset.current }
    : { chapter: chIdx, offset: Math.max(0, Math.min(loaded?.text.length || ch?.char_count || 0, lastOffset.current - (ch?.start_offset ?? 0))) },
  [supplementVisible, supplement, chIdx, ch, loaded]);

  const skipEntrance = useRef(false);
  function restoreSliderOrigin(revision: number) {
    setScrub(null);
    setSliderStart(null);
    skipEntrance.current = true;
    passageRevision.current = revision;
    setActiveChapter(current => ({ index: current.index, page: current.page }));
    setNavigationRevision(revision);
  }
  const jumpToChapter = useCallback(async (index: number, fraction = 0, prepared?: LoadedChapter, action: 'jump' | 'swipe' | 'preview' | 'continuous' | 'slider' | { backTo: ReaderLocation } = 'jump', pageNumber?: number,
    passage?: { offset: number; result?: SearchResult; enterText?: () => void }) => {
    const mode = action === 'preview' ? 'swipe' : action;
    const row = chs[index];
    if (!row) return false;
    if (mode !== 'slider') { setScrub(null); setSliderStart(null); }
    const ticket = ++request.current;
    const origin = currentLocation();
    setSwipeTarget(mode === 'swipe' && !pdf ? { index, ticket } : null);
    const cached = prepared ?? (loaded?.index === index ? loaded : chapterCache.peek(index));
    setOverlay('none');
    setChapterLoading(!cached);
    try {
      const page = cached ?? await loadChapter(index);
      if (request.current !== ticket) return false;
      // A bookmark, link or search hit carries a local UTF-16 offset. A scrub
      // or swipe is proportional to the rendered passage, independent of markup.
      const units = mode === 'jump' || typeof mode === 'object' ? row.char_count : page.text.length;
      const local = passage?.offset ?? (typeof mode === 'object' && 'chapter' in mode.backTo ? mode.backTo.offset : undefined);
      const offset = pdf && local == null
        ? (mode === 'swipe' && style.pdfText && index < chIdx ? page.text.length : 0)
        : Math.min(page.text.length, local ?? Math.round(units * Math.max(0, Math.min(1, fraction))));
      const backwards = index === chIdx ? row.start_offset + offset < lastOffset.current : index < chIdx;
      const revision = passageRevision.current = ticket;
      skipEntrance.current = action === 'preview' || !!passage?.result || mode === 'continuous' || mode === 'slider';
      startChapterTransition(() => {
        setScrub(null);
        setSliderStart(null);
        // PDF pages use chapter storage, but a normal page turn isn't a jump.
        if (!pdf || mode !== 'swipe') {
          setHistory(items => typeof mode === 'object' ? consumePassage(items, mode.backTo) : rememberPassage(items, origin, { chapter: index, offset }));
        }
        setSupplementVisible(false);
        setDirection(backwards ? -1 : 1);
        const reuse = stageNeighbors && neighbors.includes(page) &&
          canPromoteNeighbor(chIdx, index, offset, page.text.length, mode, !!passage);
        // Unlock with the committed chapter. A promoted or empty passage
        // may have no further layout or scroll event to signal presentation.
        setSwipeTarget(null);
        setDragPreview(null);
        setActiveChapter({ index, page, requestedPage: pageNumber, slot: reuse ? slotFor(index) : undefined });
        recordPosition(index, offset, offset, page.text.length);
        setSelection(null);
        setControlsVisible(false);
        setLoadError(null);
        passage?.enterText?.();
        setSearchMark(passage?.result ? { ticket, result: passage.result } : undefined);
        setNavigationRevision(revision);
      });
      if (mode !== 'continuous') haptics.impact();
      return true;
    } catch {
      if (request.current === ticket) {
        if (mode === 'slider') restoreSliderOrigin(ticket);
        setSwipeTarget(null);
        if (typeof mode === 'object') setHistory(items => consumePassage(items, mode.backTo));
        toast('This chapter could not be opened');
      }
      return false;
    } finally {
      if (request.current === ticket) setChapterLoading(false);
    }
  }, [pdf, style.pdfText, chs, chIdx, loaded, chapterCache, loadChapter, recordPosition, toast, currentLocation, setSwipeTarget, setHistory, setDirection, stageNeighbors, neighbors, slotFor]);

  const [readerImage, setReaderImage] = useState<ReaderImage | null>(null);
  const [linkPopup, setLinkPopup] = useState<LinkPopupState | null>(null);
  const linkRequest = useRef(0);
  const supplementChunks = useMemo(() => chunkChapter(0, supplement?.section.text ?? '', 0,
    supplement?.section.navigation.images, supplement?.section.navigation.paragraphs), [supplement]);
  function closeLinkPopup() {
    linkRequest.current++;
    setLinkPopup(null);
  }
  async function followLink(href: string, label: string) {
    setOverlay('none');
    const source = supplementVisible && supplement ? '/' + supplement.path.split('/').map(encodeURIComponent).join('/') : ch?.source_href ?? '';
    const target = resolveBookLink(href, source, sources, nav?.packageDir);
    const requestId = ++linkRequest.current;
    setLinkPopup({ label, target, preview: '', loading: target.kind !== 'external' && target.kind !== 'missing' });
    if (target.kind === 'external' || target.kind === 'missing') return;
    try {
      if (target.kind === 'supplement') {
        if (!doc?.local_uri || !doc.text_dir) throw new Error('The linked section is unavailable.');
        const section = supplement?.path === target.path
          ? supplement.section
          : await supplementFor(doc.local_uri, target.path, doc.text_dir);
        await prepareImages(doc.text_dir, section.navigation);
        const offset = target.fragment
          ? section.navigation.anchors.find(([id]) => id === target.fragment)?.[1]
          : 0;
        if (offset == null) throw new Error('The linked passage could not be found.');
        if (linkRequest.current !== requestId) return;
        setLinkPopup({ label, target, preview: linkedPassage(section.text, offset, section.navigation.paragraphs),
          offset, section, loading: false });
        return;
      }
      const page = loaded?.index === target.index && loaded.nav ? loaded : await loadChapter(target.index);
      const offset = target.fragment
        ? page.nav?.anchors.find(([id]) => id === target.fragment)?.[1]
        : 0;
      if (offset == null) throw new Error('The linked passage could not be found.');
      if (linkRequest.current !== requestId) return;
      setLinkPopup({ label, target, preview: linkedPassage(page.text, offset, page.nav?.paragraphs),
        page, offset, loading: false });
    } catch {
      if (linkRequest.current === requestId) {
        setLinkPopup((current) => current && ({ ...current, loading: false, error: 'The linked passage is unavailable.' }));
      }
    }
  }

  async function openLinkDestination() {
    const link = linkPopup;
    if (!link || link.loading || link.error || link.target.kind === 'missing') return;
    const requestId = linkRequest.current;
    const destination = link.target;
    const section = link.section;
    const offset = link.offset;
    try {
      if (destination.kind === 'external') {
        setLinkPopup({ ...link, loading: true });
        await Linking.openURL(destination.address);
        if (linkRequest.current !== requestId) return;
      } else if (destination.kind === 'supplement' && section && offset != null) {
        request.current++;
        const origin = currentLocation();
        setHistory(items => rememberPassage(items, origin, { path: destination.path, offset }));
        supplementOffset.current = offset;
        setSupplement((previous) => ({ section, path: destination.path, offset,
          revision: (previous?.revision ?? 0) + 1 }));
        setSupplementVisible(true);
      } else if (destination.kind === 'internal' && offset != null) {
        void jumpToChapter(destination.index, offset / (chs[destination.index].char_count || 1), link.page);
      } else {
        throw new Error('The linked passage is unavailable.');
      }
      closeLinkPopup();
    } catch {
      if (linkRequest.current === requestId) setLinkPopup({ ...link, loading: false, error: 'This link could not be opened.' });
    }
  }

  function jumpToText(index: number, offset: number, result?: SearchResult) {
    // Commit the view switch with the destination. A canceled or failed jump
    // must leave the original PDF view intact.
    void jumpToChapter(index, 0, undefined, 'jump', undefined, { offset, result,
      enterText: pdf && !style.pdfText ? () => applyStyle({ pdfText: true }) : undefined });
  }
  const jumpToOffset = (offset: number, index: number) => {
    const row = chs[index];
    if (row) jumpToText(index, Math.max(0, offset - row.start_offset));
  };
  const onSearchResult = (result: SearchResult) => jumpToText(result.chapterIndex, result.chapterOffset, result);

  // --- Bookmarks -----------------------------------------------------------------
  const addBookmark = useCallback(async () => {
    if (!doc || !ch || charCount <= 0) return;
    if (activeText === null) return;
    const local = pdf ? 0 : Math.max(0, Math.min(ch.char_count, lastOffset.current - ch.start_offset));
    const snippet = activeText.slice(Math.max(0, local - 40), local + 60).replace(/\s+/g, ' ').trim();
    await bookmarksRepo.create({
      id: '',
      document_id: doc.id,
      char_offset: ch.start_offset + local,
      chapter_index: chIdx,
      chapter_char_offset: local,
      label: null,
      snippet: snippet || (pdf ? ch.title : null),
    });
    setBms(await bookmarksRepo.list(doc.id));
    haptics.success();
    toast('Bookmark added');
  }, [doc, ch, charCount, chIdx, activeText, toast, pdf]);

  const deleteBookmark = useCallback(
    async (bid: string) => {
      await bookmarksRepo.softDelete(bid).catch(() => {});
      if (doc) setBms(await bookmarksRepo.list(doc.id).catch(() => []));
      haptics.warning();
      toast('Bookmark removed', {
        label: 'Undo',
        onPress: async () => {
          await bookmarksRepo.restore(bid).catch(() => {});
          if (doc) setBms(await bookmarksRepo.list(doc.id).catch(() => []));
          haptics.success();
        },
      }, 5000);
    },
    [doc, toast]
  );

  const updateHighlightNote = useCallback(async (hid: string, note: string) => {
    try {
      const stored = note.trim() || null;
      const saved = await highlightsRepo.update(hid, { note: stored });
      setHls(rows => rows.map(row => row.id === hid ? saved : row));
      return true;
    } catch {
      toast('Note could not be saved');
      return false;
    }
  }, [toast]);

  const deleteHighlight = useCallback(async (hid: string) => {
    if (annotationWrite.current) return;
    annotationWrite.current = true;
    setSavingAnnotation(true);
    try {
      await highlightsRepo.softDelete(hid);
      setHls(rows => rows.filter(row => row.id !== hid));
      setSelection(current => current?.highlightId === hid ? null : current);
      haptics.warning();
      toast('Highlight removed', {
        label: 'Undo',
        onPress: async () => {
          try {
            await highlightsRepo.restore(hid);
            if (doc) setHls(await highlightsRepo.list(doc.id));
            haptics.success();
          } catch { toast('Highlight could not be restored'); }
        },
      }, 5000);
    } catch {
      toast('Highlight could not be removed');
    } finally {
      annotationWrite.current = false;
      setSavingAnnotation(false);
    }
  }, [doc, toast]);

  const saveSelection = useCallback(async (note: string) => {
    if (!doc || !selection || annotationWrite.current) return;
    if (hls.some(h => h.id !== selection.highlightId && h.chapter_index === selection.chapterIndex &&
      h.start_offset === selection.startOffset && h.end_offset === selection.endOffset)) {
      toast('This passage already has a highlight');
      return;
    }
    annotationWrite.current = true;
    setSavingAnnotation(true);
    const storedColor = encodeHighlightStyle(selection);
    const storedNote = note.trim() || null;
    try {
      let saved: HighlightRow;
      if (selection.highlightId) {
        saved = await highlightsRepo.update(selection.highlightId, { color: storedColor, note: storedNote,
          range: { start: selection.startOffset, end: selection.endOffset } });
      } else {
        saved = await highlightsRepo.create({
          document_id: doc.id,
          start_offset: selection.startOffset,
          end_offset: selection.endOffset,
          chapter_index: selection.chapterIndex,
          color: storedColor,
          note: storedNote,
        });
        if (storedColor !== activeHighlightStyle) {
          await set(SettingKeys.readerHighlightStyle, storedColor)
            .catch(() => toast('Highlight saved. The default style could not be updated.'));
        }
      }
      setHls(rows => [...rows.filter(row => row.id !== saved.id), saved].sort((a, b) => a.start_offset - b.start_offset));
      setSelection(null);
    } catch {
      toast('Highlight could not be saved');
    } finally {
      annotationWrite.current = false;
      setSavingAnnotation(false);
    }
  }, [activeHighlightStyle, doc, hls, selection, set, toast]);

  // --- Display popup ---------------------------------------------------------------
  function writeBookStyle(value?: Partial<ReadingStyle>) {
    if (!id) return;
    const edit = { value };
    setPendingBookStyle(edit);
    styleWrites.current = styleWrites.current.then(() => value ? setJson(bookKey, value) : remove(bookKey))
      .catch(() => toast('Book styling could not be saved'))
      .then(() => setPendingBookStyle(current => current === edit ? null : current));
  }
  const applyStyle = (patch: Partial<ReadingStyle>) => writeBookStyle({ ...bookOverride, ...patch });
  const resetBook = () => writeBookStyle();

  const setBrightness = useCallback(
    (v: BrightnessPreference) => {
      void set(SettingKeys.deviceReaderBrightness, v).catch(() => toast('Brightness could not be saved'));
    },
    [set, toast]
  );

  const devicePercent = useReaderBrightness(brightnessSetting, true);

  // --- Search history ---------------------------------------------------------------
  const addHistory = useCallback(
    (q: string) => {
      const next = [q, ...searchHistory.filter((h) => h !== q)].slice(0, 10);
      void set(SettingKeys.deviceSearchHistory, next);
    },
    [searchHistory, set]
  );
  const confirm = useConfirmation();
  const clearHistory = useCallback(() => {
    void set(SettingKeys.deviceSearchHistory, []);
  }, [set]);

  // --- Progress label ---------------------------------------------------------------
  const continuous = !pdf && style.flow === 'continuous';
  const bookScope = pdf || (turnByViewport ? get(SettingKeys.pageScope) : percentageMode) === 'book';
  const progressFraction = bookScope && ch ? bookPercent(ch.start_offset + frac * ch.char_count, charCount) : frac;
  const percent = displayPercent(scrub === null ? progressFraction : scrub / 100);
  const percentLabel = progressLabel(percent, bookScope ? 'book' : 'chapter', chIdx, chs.length,
    get(SettingKeys.readerProgressChapterCount));

  // Ask-once progress display prompt (plan 5.8): multi-chapter docs only.
  const pmPrompt =
    !turnByViewport && !!doc && doc.chapter_count > 1 && !has(SettingKeys.readerPercentageMode) && !pmDismissed;

  async function returnToPassage() {
    if (returning.current) return;
    const previous = history.at(-1);
    if (!previous) { setSupplementVisible(false); return; }
    returning.current = true;
    let ticket = request.current;
    const discard = () => setHistory(items => consumePassage(items, previous));
    try {
      if ('chapter' in previous) {
        if (supplementVisible && chIdx === previous.chapter && lastOffset.current === (ch?.start_offset ?? 0) + previous.offset) {
          setSupplementVisible(false);
          discard();
        } else {
          await jumpToChapter(previous.chapter, previous.offset / (chs[previous.chapter]?.char_count || 1), undefined, { backTo: previous });
        }
      } else {
        ticket = ++request.current;
        if (!doc?.local_uri || !doc.text_dir) throw new Error('Missing book');
        const section = supplement?.path === previous.path ? supplement.section : await supplementFor(doc.local_uri, previous.path, doc.text_dir);
        if (ticket !== request.current) return;
        supplementOffset.current = previous.offset;
        setSupplement(current => ({ section, path: previous.path, offset: previous.offset, revision: (current?.revision ?? 0) + 1 }));
        setSupplementVisible(true);
        discard();
      }
    } catch {
      if (request.current !== ticket) return;
      toast('The previous passage is unavailable');
      discard();
    } finally { returning.current = false; }
  }
  // Native modals receive Android Back themselves. Other system Back actions
  // go through the route guard so the reader can restore the previous passage.
  const [leavingForLibrary, setLeavingForLibrary] = useState(false);
  const hasReaderLayer = overlay !== 'none' || !!selection || !!readerImage || !!linkPopup || supplementVisible || pmPrompt;
  const handleBackInBook = !leavingForLibrary && (hasReaderLayer || history.length > 0 || chapterLoading || !!swipeTarget);
  function readerBack() {
    if (readerImage) setReaderImage(null);
    else if (linkPopup) closeLinkPopup();
    else if (pmPrompt) setPmDismissed(true);
    else if (overlay !== 'none') setOverlay('none');
    else if (selection) { if (!annotationWrite.current) setSelection(null); }
    else if (chapterLoading) {
      const canceled = ++request.current;
      setChapterLoading(false);
      if (sliderStart !== null || scrub !== null) restoreSliderOrigin(canceled);
      if (swipeTarget) {
        // Release the settled gesture preview immediately, even if its disk read is still pending.
        skipEntrance.current = true;
        passageRevision.current = canceled;
        setDragPreview(null);
        setActiveChapter(current => ({ ...current, slot: undefined }));
        setNavigationRevision(canceled);
        setSwipeTarget(null);
      }
    }
    else void returnToPassage();
  }
  const disableBackGuard = usePreventRemove(handleBackInBook, readerBack);
  const exiting = useRef(false);
  function openLibrary() {
    if (exiting.current) return;
    exiting.current = true;
    request.current++;
    setLeavingForLibrary(true);
    disableBackGuard();
    router.dismissTo('/');
  }
  const backAction = useRef(readerBack);
  useLayoutEffect(() => { backAction.current = readerBack; });
  useFocusEffect(useCallback(() => {
    // A deep-linked reader can be the only route, with no route removal for Android to intercept.
    if (router.canGoBack() || hasReaderLayer || !handleBackInBook) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { backAction.current(); return true; });
    return () => subscription.remove();
  }, [handleBackInBook, hasReaderLayer, router]));

  const bookFont = useReadingFont('book', supplementVisible ? supplement?.section.navigation.bookFont : loaded?.nav?.bookFont, mediaDir);
  const fontFamily = style.fam === 'book' ? bookFont : readingFontFamily(style.fam);
  const fontSize = BASE_FONT_SIZE * (style.size / 100);
  const passageStyle = { color: style.tx, fontFamily, fontSize, fontWeight: style.wt,
    lineHeight: Math.round(fontSize * (style.bookLineHeight ? 1.25 : style.lh)), textAlign: style.align };
  const marginH = (winWidth * style.mar) / 100 + Math.max(insets.left, insets.right);
  // Keep the same safe area on both sides of a turn when Android hides the status bar.
  const [pageInset, setPageInset] = useState({ width: winWidth, top: insets.top });
  if (pageInset.width !== winWidth || insets.top > pageInset.top) {
    setPageInset({ width: winWidth, top: insets.top });
  }
  const passageTop = pageInset.top;
  const layoutKey = JSON.stringify([id, winWidth, viewportHeight, passageTop, insets.bottom, marginH, fontFamily, style]);
  const [measurement, setMeasurement] = useState(() => ({ layoutKey: '', counts: new Map<number, number>(), index: -1, page: 1 }));
  const countPages = useCallback((current: number, total: number) => {
    setMeasurement(old => {
      const same = old.layoutKey === layoutKey;
      if (same && old.index === chIdx && old.page === current && old.counts.get(chIdx) === total) return old;
      const counts = same && old.counts.get(chIdx) === total ? old.counts : new Map(same ? old.counts : []).set(chIdx, total);
      return { layoutKey, counts, index: chIdx, page: current };
    });
  }, [chIdx, layoutKey]);
  const pageCounts = measurement.counts;
  const currentPage = !pdf && measurement.index === chIdx ? measurement.page : 1;
  const chapterPages = pdf ? 1 : pageCounts.get(chIdx) ?? 1;
  const pageEnds = useMemo(() => {
    if (!turnByViewport || !bookScope) return [];
    if (pdf) return chs.map((_, i) => i + 1);
    const columns = Math.max(1, (winWidth - marginH * 2) / (fontSize * 0.52));
    const lines = Math.max(1, (viewportHeight - passageTop - insets.bottom) / (fontSize * (style.bookLineHeight ? 1.25 : style.lh)) - 1);
    let total = 0;
    return chs.map((row, index) => total += pageCounts.get(index) ?? Math.max(1, Math.ceil(row.char_count / (columns * lines))));
  }, [turnByViewport, bookScope, pdf, chs, pageCounts, winWidth, marginH, fontSize, viewportHeight, passageTop, insets.bottom, style.bookLineHeight, style.lh]);
  const pageTotal = bookScope ? pageEnds.at(-1) ?? 1 : chapterPages;
  const sliderDestination = useCallback((value: number): SliderTarget => {
    if (turnByViewport) return pagedSliderDestination(value, chIdx, chapterPages, pageEnds);
    return bookScope ? bookSliderDestination(value, chs, charCount) : { index: chIdx, fraction: value / 100 };
  }, [turnByViewport, chIdx, chapterPages, pageEnds, bookScope, chs, charCount]);
  const target = useMemo(() => scrub === null ? undefined : sliderDestination(scrub), [scrub, sliderDestination]);
  const foreignIndex = target && target.index !== chIdx ? target.index : undefined;
  const [previewPage, setPreviewPage] = useState<LoadedChapter | null>(null);
  if (foreignIndex === undefined && previewPage !== null) setPreviewPage(null);
  const previewRead = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    if (foreignIndex === undefined) return;
    let active = true;
    // Let the thumb pass over chapters. Queue only the latest destination behind an outstanding read.
    const timer = setTimeout(() => {
      previewRead.current = previewRead.current.then(async () => {
        if (!active) return;
        try {
          const page = await loadChapter(foreignIndex);
          if (active) setPreviewPage(page);
        } catch { /* The final jump reports an unreadable chapter if the user releases here. */ }
      });
    }, 45);
    return () => { active = false; clearTimeout(timer); };
  }, [foreignIndex, loadChapter]);
  const foreignPage = foreignIndex === undefined ? undefined :
    (previewPage?.index === foreignIndex ? previewPage : chapterCache.peek(foreignIndex));
  function previewSlider(value: number) {
    nextScrub.current = value;
    scrubFrame.current ??= requestAnimationFrame(() => {
      scrubFrame.current = undefined;
      setScrub(nextScrub.current);
    });
  }
  function finishSlider(value: number) {
    if (scrubFrame.current !== undefined) cancelAnimationFrame(scrubFrame.current);
    scrubFrame.current = undefined;
    setScrub(value);
    const destination = sliderDestination(value);
    void jumpToChapter(destination.index, destination.fraction,
      foreignPage?.index === destination.index ? foreignPage : undefined, 'slider', destination.page);
  }
  const pageNumber = scrub === null ? currentPage + (pageEnds[chIdx - 1] ?? 0) : 1 + Math.round(scrub / 100 * (pageTotal - 1));
  const displayedTotal = !pdf && bookScope && pageCounts.size < chs.length ? '~' + pageTotal : String(pageTotal);
  const label = !turnByViewport ? percentLabel : get(SettingKeys.pageLabel) === 'words'
    ? 'Page ' + pageNumber + ' of ' + displayedTotal : pageNumber + '/' + displayedTotal;
  const focused = useIsFocused();
  if (draftSelection && (!focused || overlay !== 'none' || readerImage || linkPopup || supplementVisible)) setSelection(null);
  const showControls = controlsVisible || screenReader || !!loadError || missingLocalFile;
  const canTapReader = overlay === 'none' && !selection && !linkPopup && !readerImage && !supplementVisible && !chapterLoading && !renderingChapter;
  const openContents = useCallback(() => setOverlay('panel'), []);
  const tapContentsEdge = useCallback(() => {
    if (showControls) setOverlay('menu');
    else setControlsVisible(true);
  }, [showControls]);
  const widthKey = 'device.contentsWidth.' + id;
  const contentsEdge = useContentsEdge(focused && canTapReader && !!loaded && !screenReader && !pmPrompt && !holdingText,
    winWidth, insets.top, toolbarHeight, reducedMotion, showControls, openContents, tapContentsEdge, getJson<number>(widthKey));
  const hideStatusBar = !showControls && (overlay === 'none' || overlay === 'panel') &&
    !readerImage && !linkPopup && !supplementVisible && !pmPrompt;
  const loadingAnimation = useLoadingAnimation('reader');
  const transition = get(SettingKeys.readerTransition);
  const speeds = transition === 'turn' ? { fast: 210, normal: 340, slow: 520 } : { fast: 130, normal: 220, slow: 360 };
  const duration = reducedMotion || transition === 'none' ? 0 : speeds[get(SettingKeys.readerTransitionSpeed)];
  const readerMotion = useMemo(() => ({ duration, slide: transition === 'slide', pop: transition === 'pop', turn: transition === 'turn' }), [duration, transition]);
  const [chromeMotion] = useState(() => new Animated.Value(0));
  const [pageMotion] = useState(() => new Animated.Value(1));
  useLayoutEffect(() => {
    pageMotion.stopAnimation();
    pageMotion.setValue(1);
  }, [transition, duration, pageMotion]);
  const animatePage = useCallback(() => {
    pageMotion.stopAnimation();
    pageMotion.setValue(duration ? 0 : 1);
    if (duration) Animated.timing(pageMotion, { toValue: 1, duration,
      easing: readerMotion.turn ? Easing.inOut(Easing.quad) : Easing.out(Easing.cubic),
      useNativeDriver: true, isInteraction: false }).start();
  }, [duration, pageMotion, readerMotion.turn]);
  const lastRevision = useRef(0);
  useLayoutEffect(() => {
    if (lastRevision.current !== navigationRevision) {
      if (skipEntrance.current) pageMotion.setValue(1);
      else animatePage();
    }
    skipEntrance.current = false;
    lastRevision.current = navigationRevision;
  }, [animatePage, navigationRevision, pageMotion]);
  useEffect(() => {
    const toValue = showControls ? 1 : 0;
    if (!duration) { chromeMotion.setValue(toValue); pageMotion.setValue(1); return; }
    const animation = Animated.timing(chromeMotion, { toValue, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false });
    animation.start();
    return () => animation.stop();
  }, [chromeMotion, pageMotion, duration, showControls]);
  const chromeStyle = (edge: number) => ({
    opacity: chromeMotion,
    transform: [{ translateY: chromeMotion.interpolate({ inputRange: [0, 1], outputRange: [transition === 'slide' ? edge : 0, 0] }) }],
  });

  // Edge taps can step by viewport. Horizontal drags always target an adjacent chapter.

  const [selectionScrolling, setSelectionScrolling] = useState(false);
  const scrollIdle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(scrollIdle.current), []);
  function pauseSelectionToolbar() {
    if (!selection || selection.picking) return;
    setSelectionScrolling(true);
    clearTimeout(scrollIdle.current);
    scrollIdle.current = setTimeout(() => setSelectionScrolling(false), 180);
  }
  function dismissScrolledSelection() {
    if (selection && !selection.picking && !holdingText && !annotationWrite.current) setSelection(null);
  }
  function hideReaderControls() { setOverlay('none'); setControlsVisible(false); pauseSelectionToolbar(); }
  function holdRange(origin: number, end: number, anchor: SelectionAnchor) {
    if (!ch || !activeText) return;
    const range = heldPassage(activeText, origin, end);
    if (!range) return;
    const { start: startOffset, end: endOffset } = range;
    setHoldingText(true);
    setControlsVisible(false);
    setSelection({ chapterIndex: chIdx, startOffset: ch.start_offset + startOffset, endOffset: ch.start_offset + endOffset,
      text: activeText.slice(startOffset, endOffset), anchor, heldOffset: end, ...selectionStyle(null, activeHighlightStyle), note: '' });
  }
  const openTextSelection = useCallback((page: LoadedChapter, offset: number, anchor: SelectionAnchor, highlightId?: string, picking?: RangeEdge) => {
    if (page.index !== chIdx) return;
    const chapter = chs[page.index];
    if (!chapter) return;
    const absoluteOffset = chapter.start_offset + Math.max(0, Math.min(page.text.length, offset));
    const existing = picking ? undefined : (highlightId ? hls.find(highlight => highlight.id === highlightId) : undefined) ??
      hls.findLast(highlight => highlight.chapter_index === page.index &&
        highlight.start_offset <= absoluteOffset && highlight.end_offset > absoluteOffset);
    const range = existing
      ? { start: existing.start_offset - chapter.start_offset, end: existing.end_offset - chapter.start_offset }
      : wordRangeAt(page.text, offset) ?? characterRangeAt(page.text, offset);
    if (!range) return;
    setSelection({
      chapterIndex: page.index,
      startOffset: chapter.start_offset + range.start,
      endOffset: chapter.start_offset + range.end,
      anchor,
      picking,
      text: page.text.slice(range.start, range.end),
      highlightId: existing?.id,
      ...selectionStyle(existing?.color ?? null, activeHighlightStyle),
      note: existing?.note ?? '',
    });
    setControlsVisible(false);
    setOverlay('none');
  }, [activeHighlightStyle, chIdx, chs, hls]);

  const selectAllCurrentChapter = useCallback(() => {
    if (!ch || activeText == null || !activeText.length) return;
    setSelection(current => current ? { ...current,
      startOffset: ch.start_offset,
      endOffset: ch.start_offset + activeText.length,
      text: activeText,
      picking: undefined,
    } : null);
  }, [activeText, ch]);

  const pickRangeWord = useCallback((start: number, end: number, anchor: SelectionAnchor) => {
    if (!ch || !activeText) return;
    setSelection(current => {
      if (!current?.picking) return current;
      const range = moveRangeEdge({ start: current.startOffset, end: current.endOffset }, current.picking,
        { start: ch.start_offset + start, end: ch.start_offset + end });
      return { ...current, anchor, startOffset: range.start, endOffset: range.end,
        text: activeText.slice(range.start - ch.start_offset, range.end - ch.start_offset),
        picking: current.picking === 'start' ? 'end' : undefined };
    });
  }, [activeText, ch]);

  const dragRangeEdge = useCallback((fixed: number, offset: number) => {
    if (!ch || !activeText) return;
    const range = characterSelection(activeText, fixed, offset);
    if (!range) return;
    const startOffset = ch.start_offset + range.start;
    const endOffset = ch.start_offset + range.end;
    setSelection(current => !current || (current.startOffset === startOffset && current.endOffset === endOffset)
      ? current : { ...current, startOffset, endOffset, text: activeText.slice(range.start, range.end) });
  }, [ch, activeText]);

  const performSelectionAction = useCallback(async (action: SelectionAction) => {
    const text = selection?.text;
    if (!text?.trim()) return;
    try {
      if (action === 'copy') {
        await Clipboard.setStringAsync(text);
        toast('Copied to clipboard');
        setSelection(null);
        return;
      }
      if (action === 'share') {
        await Share.share({ message: text });
        setSelection(null);
        return;
      }
      if (action === 'search') await searchSelection(text.trim());
      else await openSelectionApp(action, text.trim());
      setSelection(null);
    } catch {
      toast('This action could not be opened');
    }
  }, [selection, toast]);

  const editingHighlightId = selection?.highlightId;
  const highlightsByChapter = useMemo(() => {
    type Mark = Pick<HighlightRow, 'id' | 'start_offset' | 'end_offset' | 'color' | 'note'>;
    const groups = new Map<number, Mark[]>();
    for (const mark of hls) {
      if (mark.id === editingHighlightId) continue;
      const index = mark.chapter_index;
      const base = chs[index]?.start_offset ?? 0;
      const items = groups.get(index) ?? [];
      items.push({ ...mark, start_offset: mark.start_offset - base, end_offset: mark.end_offset - base });
      groups.set(index, items);
    }
    return groups;
  }, [chs, hls, editingHighlightId]);
  const chapterHighlights = useMemo(() => {
    const marks = highlightsByChapter.get(chIdx);
    const hit = searchMark?.ticket === navigationRevision && searchMark.result.chapterIndex === chIdx ? searchMark.result : null;
    if (!ch || (!hit && (!selection || selection.chapterIndex !== chIdx))) return marks;
    const draft = selection ? { id: DRAFT_HIGHLIGHT_ID, start_offset: selection.startOffset - ch.start_offset,
      end_offset: selection.endOffset - ch.start_offset, color: encodeHighlightStyle(selection), note: selection.note } : {
        id: DRAFT_HIGHLIGHT_ID, start_offset: hit!.chapterOffset, end_offset: hit!.chapterOffset + hit!.match.length,
        color: '#ffdf66', note: null,
      };
    const result = marks?.slice() ?? [];
    const next = result.findIndex(mark => mark.start_offset > draft.start_offset);
    result.splice(next < 0 ? result.length : next, 0, draft);
    return result;
  }, [highlightsByChapter, chIdx, selection, ch, navigationRevision, searchMark]);

  function passageProps(page: LoadedChapter) {
    const fixed = pdf && !(style.pdfText && page.text);
    const cover = fixed || !pdf && page.index === 0 && (!!doc?.cover_uri || (page.nav?.images?.length === 1 && !page.text.trim()));
    return { safeTop: cover ? 0 : passageTop, safeBottom: cover ? 0 : insets.bottom, style, fixedPage: fixed, coverUri: pdf ? null : doc?.cover_uri, bookTitle: doc?.title ?? '', viewportHeight, margin: marginH,
      mediaDir, fallbackTitle: doc?.format === 'txt' ? chs[page.index]?.title : undefined,
      startPadding: cover ? 0 : screenReader ? Math.max(0, toolbarHeight - insets.top) + 4 : 4,
      endPadding: (screenReader ? progressHeight + 4 : insets.bottom + 6) - (cover ? 0 : insets.bottom) + (selection?.picking && !turnByViewport ? 116 : 0),
      highlights: page.index === chIdx ? chapterHighlights : highlightsByChapter.get(page.index),
      onPickRange: page.index === chIdx && selection?.picking ? pickRangeWord : undefined,
      onSelectHighlight: (highlightId: string, anchor: SelectionAnchor) => {
        const highlight = hls.find(item => item.id === highlightId);
        const chapter = chs[page.index];
        if (highlight && chapter) openTextSelection(page, highlight.start_offset - chapter.start_offset, anchor, highlightId);
      } };
  }
  function neighborView(step: Direction) {
    const index = chIdx + step;
    if (index < 0 || index >= chs.length) return;
    const height = Math.max(1, viewportHeight - passageTop - insets.bottom);
    const page = chapterCache.peek(index) ?? neighbors.find(item => item.index === index);
    return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height, overflow: 'hidden' }}>
      {page ? <BookPassage key={index} {...passageProps(page)} safeTop={0} safeBottom={0} preview page={page}
        initialOffset={step < 0 ? page.text.length : 0} onMove={() => {}} onLink={followLink} footer={nextButtonFor(index)} />
        : chapterTitlePage(index, false)}
    </View>;
  }
  function nextButtonFor(index: number) {
    const foreground = style.tx;
    return !pdf && get(SettingKeys.readerNextButton) && index + 1 < chs.length && (
      <View style={{ marginHorizontal: Math.max(16, marginH), paddingVertical: 2, alignItems: 'flex-end' }}>
        <RippleButton accessibilityRole="button" onPress={(event) => {
          event.stopPropagation();
          jumpToChapter(index + 1);
        }} accessibilityLabel={'Next chapter, ' + (chs[index + 1].title ?? (index + 2))}
          rippleColor={foreground}
          style={{
            minHeight: 44, paddingHorizontal: 12, borderRadius: 22, overflow: 'hidden', justifyContent: 'center', alignItems: 'center',
          }}>
          <Text style={{ color: foreground, fontFamily, fontSize: fontSize * 0.9, fontWeight: style.wt }}>{continuous ? '↓  ' + (chs[index + 1].title || 'Next chapter') : 'Next chapter'}</Text>
          <View style={{ alignSelf: 'stretch', height: 1, marginTop: 3, backgroundColor: foreground }} />
        </RippleButton>
      </View>
    );
  }
  function chapterTitlePage(index: number, buffering: boolean) {
    return <View style={{ flex: 1, backgroundColor: style.bg, paddingHorizontal: marginH, paddingTop: insets.top + 24, gap: 16, overflow: 'hidden' }}>
      <Text accessibilityRole="header" style={{ color: style.tx, fontFamily, fontSize: fontSize * 1.2 }}>
        {chs[index]?.title || 'Chapter ' + (index + 1)}
      </Text>
      {buffering && <View accessible accessibilityRole="progressbar" accessibilityLabel={pdf ? 'Loading page' : 'Loading chapter'} style={{ width: '100%', gap: 12, overflow: 'hidden' }}>
        {Array.from({ length: Math.ceil(viewportHeight / 22) }, (_, i) => (
          <View key={i} style={{ width: `${[65, 92, 84, 96, 72, 88, 57][i % 7]}%`, height: 10, borderRadius: 3, backgroundColor: style.tx, opacity: 0.12 }} />
        ))}
        <SkeletonWave area="reader" tint={style.tx} />
      </View>}
    </View>;
  }
  function prepareChapter(step: Direction, atEnd: boolean) {
    const target = chapterTurnDestination(chIdx, step, chs.length, atEnd);
    if (!target || pdf) return null;
    // Share the speculative read with the committed turn. A canceled drag never moves progress.
    const cached = chapterCache.preview(target.index);
    const staged = stageNeighbors && cached && neighbors.includes(cached);
    if (turnByViewport && !staged) return null;
    const slot = slotFor(target.index);
    return { view: staged ? null : chapterTitlePage(target.index, loadingAnimation && !reducedMotion),
      present: staged ? (progress: Animated.Value | null) => setDragPreview(progress ? { slot, progress } : null) : undefined,
      commit: () => jumpToChapter(target.index, target.fraction, undefined, 'preview') };
  }

  return (
    <ReadingDim.Provider value={readingDimOpacity(brightnessSetting)}><ReaderMotion.Provider value={readerMotion}>
      {focused && <StatusBar style={themeName === 'dark' ? 'light' : 'dark'} hidden={hideStatusBar}
          animated={!reducedMotion} hideTransitionAnimation="fade" />}
      <Animated.View pointerEvents={leavingForLibrary ? 'none' : 'auto'} className="flex-1" style={{ backgroundColor: style.bg }} onLayout={e => setViewportHeight(e.nativeEvent.layout.height)}>
        {paper && <Backdrop reader />}
        <Animated.View className="absolute top-0 left-0 right-0 z-10 bg-surface border-b border-line"
          pointerEvents={showControls ? 'auto' : 'none'} accessibilityElementsHidden={!showControls}
          importantForAccessibility={showControls ? 'auto' : 'no-hide-descendants'}
          style={[chromeStyle(-12), { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]} onLayout={(e) => setToolbarHeight(e.nativeEvent.layout.height)}>
          <AppBar compact
            title={doc?.title ?? 'Reader'}
            leading="back"
            backLabel="Return to Library"
            onBack={openLibrary}
            actions={[
              ...(pdf ? [{
                icon: 'expand-outline' as const, label: 'Zoom in', onPress: () => {
                  const image = loaded?.nav?.images?.[0];
                  if (image && mediaDir) setReaderImage({ uri: mediaDir + '/' + image.file, label: image.alt || 'PDF page' });
                },
              }] : []),
              ...(!pdf || nav?.pdfTextAvailable ? [{
                icon: 'search' as const,
                label: 'Search in book',
                onPress: () => setOverlay('search'),
              }] : []),
            ]}
            customAction={
              <View className="flex-row items-center">
                <IconPressable accessibilityRole="button" accessibilityLabel={t('Display options')}
                  onPress={() => setOverlay('display')} className="min-h-11 min-w-11 items-center justify-center">
                  <Text className="font-ui text-tx text-[17px] font-semibold">Aa</Text>
                </IconPressable>
                {showControls && <GestureDetector gesture={contentsEdge.gesture}>
                  <View collapsable={false}>
                    <IconButton icon="ellipsis-vertical" label="More"
                      onPress={() => setOverlay(o => o === 'menu' ? 'none' : 'menu')} />
                  </View>
                </GestureDetector>}
                {!showControls && <View className="w-11" />}
              </View>
            }
          />
        </Animated.View>

        <ReaderOptionsPopup visible={overlay === 'menu'} onClose={() => setOverlay('none')} toolbarHeight={toolbarHeight}>
          <View>
            {(
              [
                ['bookmark', 'Add bookmark'],
                ['create-outline', 'Select passage'],
                ['list', 'Contents'],
                ['settings-outline', 'Settings'],
              ] as const
            ).filter(([icon]) => !fixedPdf || icon !== 'create-outline').map(([icon, label]) => (
              <RippleButton
                key={label}
                disabled={icon === 'create-outline' && !activeText?.length}
                onPress={() => {
                  setOverlay(icon === 'list' ? 'panel' : 'none');
                  if (icon === 'bookmark') void addBookmark();
                  if (icon === 'create-outline' && loaded && ch && activeText?.length) {
                    const offset = Math.max(0, Math.min(activeText.length - 1, lastOffset.current - ch.start_offset));
                    openTextSelection(loaded, offset, { x: winWidth / 2, y: toolbarHeight }, undefined, 'start');
                  }
                  if (icon === 'settings-outline') router.push({ pathname: '/settings', params: { from: 'reader' } });
                }}
                className="flex-row items-center gap-3 px-5 py-3.5">
                <Icon name={icon} size={18} tone="default" />
                <Text className="font-ui text-tx text-[15px]">{t(label)}</Text>
              </RippleButton>
            ))}
          </View>
        </ReaderOptionsPopup>

        {missingLocalFile || loadError?.storage ? (
          <View className="flex-1 bg-bg gap-3 items-center justify-center px-8">
            <SirumIllustration name="missing" />
            <Text className="font-ui text-tx text-center text-lg font-semibold">Book file unavailable</Text>
            <Text className="font-ui text-mu text-center">{loadError?.message ?? `“${doc?.title}” is in your library. Its file is missing from this device.`}</Text>
          </View>
        ) : loadError ? (
          <View className="flex-1 items-center justify-center px-8">
            <Text className="font-ui text-mu text-center">{loadError.message}</Text>
          </View>
        ) : ready && chs.length === 0 ? (
          <View className="flex-1 items-center justify-center px-8">
            <Text className="font-ui text-mu text-center">No readable text found.</Text>
          </View>
        ) : (
          <ContentTransition area="reader" loading={!ch || activeText === null} placeholder={chapterTitlePage(chIdx, true)}>
            {ch && activeText !== null && <>
            <Animated.View pointerEvents={swipeTarget ? 'none' : 'auto'} accessibilityElementsHidden={!!swipeTarget}
              importantForAccessibility={swipeTarget ? 'no-hide-descendants' : 'auto'} style={{ flex: 1,
              ...(readerMotion.turn && duration ? {
                opacity: pageMotion.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.74, 1, 1] }),
                transform: [{ scale: 1 }, { translateX: pageMotion.interpolate({ inputRange: [0, 1], outputRange: [direction * 14, 0] }) }],
              } : {
              opacity: pageMotion.interpolate({ inputRange: [0, 1], outputRange: [fixedPdf ? 0.8 : 0.24, 1] }),
              transform: [{ scale: pageMotion.interpolate({ inputRange: [0, 1], outputRange: [transition === 'pop' ? 0.94 : 1, 1] }) },
                { translateX: pageMotion.interpolate({
              inputRange: [0, 1], outputRange: [transition === 'slide' ? direction * winWidth * 0.35 : 0, 0],
            }) }] }) }}>
              {[loaded!, ...(stageNeighbors ? neighbors.filter(page => Math.abs(page.index - chIdx) === 1) : [])].map(page => {
                const active = page.index === chIdx;
                const slot = active ? activeChapter.slot ?? 'active/' + navigationRevision : slotFor(page.index);
                const sliding = !active && dragPreview?.slot === slot;
                return <Animated.View key={fixedPdf ? 'fixed-pdf' : [slot, turnByViewport, continuous, winWidth, viewportHeight,
                  passageTop, insets.bottom, marginH, style.fam, style.size, style.lh, style.wt, style.align, style.indentParagraphs,
                  style.indentLength, style.paragraphSpacing, style.headingAlign, style.headingDivider, style.customizeDivider,
                  style.dividerLength, style.dividerOrigin, style.dividerStyle, style.dividerTop, style.dividerBottom, style.bookLineHeight].join('/')}
                  pointerEvents={active ? 'auto' : 'none'} accessibilityElementsHidden={!active}
                  importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
                  style={[StyleSheet.absoluteFill, sliding
                    ? swipePreviewStyle(dragPreview.progress, (page.index - chIdx) * winWidth, readerMotion.slide, readerMotion.pop, readerMotion.turn)
                    : { opacity: active ? 1 : 0, transform: [{ translateX: 0 }, { scale: 1 }] }]}>
                <TurnFace turn={sliding && readerMotion.turn ? {
                  progress: dragPreview.progress, travel: (page.index - chIdx) * winWidth, paper: style.bg,
                } : undefined}>
                {!active ? <PassageSlot {...passageProps(page)} page={page} preview paged={turnByViewport}
                  initialOffset={page.index < chIdx ? page.text.length : 0} onMove={() => {}} onLink={followLink}
                  onHoldRange={holdRange} onImage={setReaderImage} footer={nextButtonFor(page.index)} /> :
                <PassageSlot
                  {...passageProps(loaded!)} selectionLayoutRef={selectionLayoutRef} onImage={pdf ? undefined : setReaderImage} page={loaded!}
                  scrubTarget={target?.index === chIdx ? target : undefined}
                  onPresented={searchMark?.ticket === navigationRevision && !searchMark.presented ? () => {
                    setSearchMark(mark => mark?.ticket === navigationRevision ? { ...mark, presented: true } : mark);
                  } : undefined}
                  initialOffset={() => Math.max(0, Math.min(activeText.length, lastOffset.current - ch.start_offset))}
                  onDisplayPosition={offset => {
                    if (scrub === null && navigationRevision === passageRevision.current && !markedPosition.current) showPosition(chIdx, offset);
                  }}
                  onMove={(offset, displayOffset) => {
                    if (scrub === null && navigationRevision === passageRevision.current) recordPosition(chIdx, offset, displayOffset);
                  }} onLink={followLink}
                  onHoldRange={fixedPdf ? undefined : holdRange} onHoldEnd={() => setHoldingText(false)} onPassageScroll={pauseSelectionToolbar}
                  onToggleControls={selection && !selection.picking ? dismissScrolledSelection : canTapReader ? () => setControlsVisible(value => !value) : undefined}
                  initialPage={turnByViewport ? activeChapter.requestedPage : undefined}
                  onPageMetrics={countPages}
                  continuation={continuous ? { previous: neighborView(-1), next: neighborView(1),
                    height: Math.max(1, viewportHeight - passageTop - insets.bottom),
                    cross: step => jumpToChapter(chIdx + step, step < 0 ? 1 : 0, undefined, 'continuous') } : undefined}
                  onScrollStart={hideReaderControls} paged={turnByViewport} edgeTaps={!screenReader && get(SettingKeys.readerEdgeTaps)}
                  onPageTurn={step => {
                    const origin = currentLocation();
                    setHistory(items => rememberPassage(items, origin));
                    haptics.impact(); setDirection(step); hideReaderControls(); animatePage();
                  }}
                  prepareChapter={prepareChapter}
                  onChapterSwipe={!continuous && chs.length > 1 && !screenReader && !selection ? (step, atEnd) => {
                    const target = chapterTurnDestination(chIdx, step, chs.length, atEnd);
                    if (target) void jumpToChapter(target.index, target.fraction, undefined, 'swipe');
                  } : undefined}
                  footer={nextButtonFor(chIdx)} />}
                </TurnFace>
                </Animated.View>;
              })}
              {foreignIndex !== undefined && target && foreignPage && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: style.bg }]}>
                <BookPassage key={foreignIndex} {...passageProps(foreignPage)} page={foreignPage}
                  paged={turnByViewport} preview scrubTarget={target} initialOffset={Math.round(target.fraction * foreignPage.text.length)}
                  onMove={() => {}} onLink={followLink} footer={nextButtonFor(foreignIndex)} />
              </View>}

            </Animated.View>

            {readerMotion.turn && duration > 0 && <PageFold progress={pageMotion} travel={direction * winWidth} paper={style.bg} />}

            {/* Bottom bar: chapter title, percent, scrubber (prototype `.bot`) */}
            <Animated.View className="absolute bottom-0 left-0 right-0 z-10 bg-surface border-t border-line"
              pointerEvents={showControls ? 'auto' : 'none'} accessibilityElementsHidden={!showControls}
              importantForAccessibility={showControls ? 'auto' : 'no-hide-descendants'}
              style={[chromeStyle(12), { paddingTop: 3, paddingBottom: insets.bottom, paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]}
              onLayout={(e) => setProgressHeight(e.nativeEvent.layout.height)}>
              <View className="flex-row justify-between items-center gap-3">
                <Text
                  numberOfLines={1}
                  className="font-ui text-tx text-[15px] font-semibold flex-1">
                  {chs[target?.index ?? chIdx]?.title ?? `Chapter ${(target?.index ?? chIdx) + 1}`}
                </Text>
                <Text className="font-ui text-tx text-[15px] font-semibold">
                  {label}
                </Text>
              </View>
              <Slider
                accessibilityLabel={bookScope ? 'Book position' : 'Chapter position'}
                style={{ width: '100%', height: 28 }}
                minimumValue={0}
                maximumValue={100}
                value={sliderStart ?? (turnByViewport ? (pageNumber - 1) / Math.max(1, pageTotal - 1) * 100 : progressFraction * 100)}
                disabled={bookScope ? charCount === 0 : ch.char_count === 0}
                onSlidingStart={() => setSliderStart(turnByViewport ? (currentPage - 1 + (pageEnds[chIdx - 1] ?? 0)) / Math.max(1, pageTotal - 1) * 100 : progressFraction * 100)}
                onValueChange={previewSlider}
                onSlidingComplete={finishSlider}
                minimumTrackTintColor={accent.hex}
                maximumTrackTintColor={colors.ln}
                thumbTintColor={accent.hex}
              />
            </Animated.View>
            </>}
          </ContentTransition>
        )}
        {slowTurn && waitingForTurn && !continuous && (loadingAnimation && !reducedMotion
          ? <View pointerEvents="none" style={StyleSheet.absoluteFill}>{chapterTitlePage(swipeTarget?.index ?? chIdx, true)}</View>
          : <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
          <View className="rounded-full bg-surface p-3"><ActivityIndicator accessibilityLabel={pdf ? 'Loading page' : 'Loading chapter'} color={accent.hex} /></View>
        </View>)}
        {!showControls && contentsEdge.enabled && <GestureDetector gesture={contentsEdge.gesture}><View collapsable={false} accessible={false}
          testID="reader-contents-edge" importantForAccessibility="no" style={{ position: 'absolute', zIndex: 11,
            right: 0, top: insets.top, width: 44, height: Math.max(44, toolbarHeight - insets.top) }} /></GestureDetector>}
        {/* Overflow panel: contents / annotations / bookmarks */}
        <ContentsPanel fixedPages={pdf} passageStyle={passageStyle} pageColor={style.bg}
          visible={overlay === 'panel' || !!contentsEdge.progress}
          onSaveWidth={value => setJson(widthKey, value).catch(() => toast('Could not save the panel width'))}
          drag={contentsEdge.progress} panelWidth={contentsEdge.panelWidth}
          onClose={() => setOverlay('none')}
          chapters={chs}
          currentIndex={chIdx}
          bookmarks={bms}
          highlights={hls}
          readChapter={readForSearch}
          onJumpChapter={jumpToChapter}
          onJumpOffset={jumpToOffset}
          onDeleteBookmark={deleteBookmark}
          onDeleteHighlight={deleteHighlight}
          onUpdateHighlightNote={updateHighlightNote}
        />

        {selection && holdingText && activeText && <SelectionMagnifier chapter={activeText} offset={selection.heldOffset ?? 0}
          start={selection.startOffset - (ch?.start_offset ?? 0)} end={selection.endOffset - (ch?.start_offset ?? 0)}
          anchor={selection.anchor} fontFamily={fontFamily} />}
        {selection && !holdingText && <ReaderSelectionPopup passageStyle={passageStyle} pageColor={style.bg} key={selection.highlightId} chapter={activeText ?? ''} fontFamily={fontFamily}
          {...selection} scrolling={selectionScrolling}
          start={selection.startOffset - (ch?.start_offset ?? 0)} end={selection.endOffset - (ch?.start_offset ?? 0)}
          layoutRef={selectionLayoutRef} onDragEdge={dragRangeEdge} busy={savingAnnotation}
          onClose={() => { if (!annotationWrite.current) setSelection(null); }}
          onSelectAll={selectAllCurrentChapter}
          onPickEdge={picking => setSelection(current => current ? { ...current, picking } : current)}
          onAction={performSelectionAction}
          onRemove={selection.highlightId ? () => void deleteHighlight(selection.highlightId!) : undefined}
          onColor={color => setSelection(current => current ? { ...current, color } : current)}
          onUnderline={() => setSelection(current => current ? { ...current, underline: !current.underline } : current)}
          onSave={saveSelection}
        />}

        {/* Aa display popup (flow, brightness, theme, size, align, margin) */}
        <DisplayPopup
          visible={overlay === 'display'}
          toolbarHeight={toolbarHeight}
          onClose={() => setOverlay('none')}
          style={chosenStyle} paged={turnByViewport}
          pdf={pdf ? !nav?.pdfTextAvailable ? 'unsupported' : activeText ? 'available' : 'empty' : undefined}
          hasOverride={hasOverride}
          headingDetected={doc?.format === 'txt' || !!nav?.paragraphs?.some(paragraph => paragraph.heading)}
          onResetBook={() => confirm('Reset book styling?', 'Remove custom display settings for this book and use your reader defaults.', 'Reset', resetBook, true)}
          bookFont={bookFont}
          brightness={brightnessSetting}
          devicePercent={devicePercent}
          onBrightness={setBrightness}
          onPatch={applyStyle}
        />

        <ReadingDimmer />
      </Animated.View>

      <ReaderOverlay visible={!!readerImage || !!linkPopup || supplementVisible}
        onClose={readerImage ? () => setReaderImage(null) : linkPopup ? closeLinkPopup : returnToPassage}>
        {supplementVisible && supplement && (
          <View style={{ flex: 1 }} pointerEvents={linkPopup || readerImage ? 'none' : 'auto'}
            accessibilityElementsHidden={!!linkPopup || !!readerImage} importantForAccessibility={linkPopup || readerImage ? 'no-hide-descendants' : 'auto'}>
            <Screen showNav={false}>
              <View style={{ flex: 1, backgroundColor: style.bg }}>
                <View className="flex-row items-center gap-2 px-3 py-2">
                  <Text numberOfLines={1} className="flex-1 font-ui font-semibold" style={{ color: style.tx }}>
                    {supplement.section.firstHeading ?? supplement.path}
                  </Text>
                  <IconButton icon="close" label="Back to previous passage" tone={style.tx} onPress={returnToPassage} />
                </View>
                <ChunkedChapter key={[supplement.revision, style.indentParagraphs, style.indentLength, style.paragraphSpacing,
                  style.headingAlign, style.headingDivider, style.customizeDivider, style.dividerLength, style.dividerOrigin, style.dividerStyle, style.dividerTop, style.dividerBottom, style.bookLineHeight].join('/')} chunks={supplementChunks}
                  onImage={setReaderImage} pageColor={style.bg} linkText={supplement.section.text}
                  publisherStyles={supplement.section.navigation.styles} paragraphs={supplement.section.navigation.paragraphs} mediaDir={mediaDir}
                  headingAlign={style.headingAlign} headingDivider={style.customizeDivider ? style.headingDivider : 'publisher'}
                  dividerAppearance={style} paragraphSpacing={style.paragraphSpacing} dividerTop={style.dividerTop} dividerBottom={style.dividerBottom} bookLineHeight={style.bookLineHeight}
                  length={supplement.section.text.length} links={supplement.section.navigation.links}
                  linkColor={linkColor(style.bg)} onLink={followLink} initialOffset={supplement.offset}
                  margin={winWidth * style.mar / 100} textStyle={{ color: style.tx, fontFamily, fontSize, lineHeight: Math.round(fontSize * (style.bookLineHeight ? 1.25 : style.lh)) }}
                  indent={style.indentParagraphs ? style.indentLength : 0} onMove={offset => { supplementOffset.current = offset; }} footer={null}>{null}</ChunkedChapter>
              </View>
            </Screen>
          </View>
        )}
        {readerImage && <ReaderImagePopup key={readerImage.uri} image={readerImage} onClose={() => setReaderImage(null)}
          onLink={() => { setReaderImage(null); if (readerImage.href) void followLink(readerImage.href, readerImage.label); }} />}
        {linkPopup && <LinkPreview label={linkPopup.label} target={linkPopup.target} preview={linkPopup.preview}
          loading={linkPopup.loading} error={linkPopup.error} onClose={closeLinkPopup} onOpen={openLinkDestination} />}
      </ReaderOverlay>

      {/* In-book search with history */}
      <SearchOverlay currentChapter={chIdx} pdf={pdf}
        visible={overlay === 'search'}
        pageColor={style.bg}
        passageStyle={passageStyle}
        onClose={() => setOverlay('none')}
        chapters={chs}
        readChapter={readForSearch}
        history={searchHistory}
        onAddHistory={addHistory}
        onClearHistory={() => confirm('Clear search history?', 'Remove recent book searches from this device. Your reading history stays in place.', 'Clear history', clearHistory, true)}
        onResult={onSearchResult}
      />

      {/* Ask-once: progress display mode (plan 5.8) */}
      <ReaderOverlay visible={pmPrompt} onClose={() => setPmDismissed(true)}>
        <View className="flex-1 items-center justify-center bg-black/60 px-6">
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss progress options" className="absolute inset-0" onPress={() => setPmDismissed(true)} />
          <View className="bg-surface rounded-[20px] p-5 w-full max-w-[340px]">
            <Text className="font-ui text-tx text-lg font-semibold">How should reading progress be shown?</Text>
            <Text className="font-ui text-mu mt-2">
              Whole book, or the current chapter. You can change this later in Settings → Reader → Navigation → Progress display.
            </Text>
            <View className="flex-row flex-wrap justify-end mt-4 gap-2">
              <RippleButton className="px-4 py-2 rounded-full"
                onPress={() => { setPmDismissed(true); void set(SettingKeys.readerPercentageMode, 'chapter'); }}>
                <Text className="font-ui text-accent font-semibold">{t('Current chapter')}</Text>
              </RippleButton>
              <RippleButton
                className="px-4 py-2 rounded-full" rippleColor={contrastText(accent.hex)}
                style={{ backgroundColor: accent.hex }}
                onPress={() => { setPmDismissed(true); void set(SettingKeys.readerPercentageMode, 'book'); }}>
                <Text className="font-ui font-semibold" style={{ color: contrastText(accent.hex) }}>{t('Whole book')}</Text>
              </RippleButton>
            </View>
          </View>
        </View>
      </ReaderOverlay>
    </ReaderMotion.Provider></ReadingDim.Provider>
  );
}
