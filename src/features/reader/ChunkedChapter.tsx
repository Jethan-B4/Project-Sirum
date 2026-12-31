import { ThemedScrollView } from '@/components/ui/ThemedScrollView';
import { useScrollIndicator } from '@/features/settings/SettingsProvider';
import React, { useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type TextStyle, type NativeScrollEvent, type LayoutChangeEvent } from 'react-native';
import { Image } from 'expo-image';
import type { ReaderImage } from './ReaderImagePopup';
import { HeaderDivider } from './HeaderDivider';
import { ReaderCover } from './ReaderCover';
import { PassageUnderline } from './PassageUnderline';
import {
  GestureDetector,
  useSimultaneousGestures,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import { TurnFace } from './PageFold';
import { useSwipeTurn, type Direction, type TurnDestination } from './useSwipeTurn';
import { ReaderMotion } from './ReaderOverlay';
import { linksInRange } from '@/text/links';
import { paginate, pageIndex, type LineBox } from '@/text/pagination';
import { passageScrollEnd, visibleReadingOffset } from '@/text/position';
import type { BookLink, ChapterNavigation } from '@/formats/types';
import type { DividerAppearance, HeadingAlignment, HeadingDivider } from '@/lib/settingsKeys';
import { type Chunk, findChunkForOffset, paragraphRows } from '@/text/chunk';
import type { HighlightRow } from '@/db/repositories/highlights';
import { decodeHighlightStyle, DRAFT_HIGHLIGHT_ID, noteMarkers, offsetOnLine, passageTokens } from './textSelection';
import type { SelectionAnchor, SelectionLayout, SelectionLine } from './textSelection';
import { contrastText } from '@/lib/color';
import { Icon } from '@/components/ui/icon';

const OVERSCAN = 3;

/** Sample elapsed time only when the thumb actually moves to another position. */
function scrubTiming(previous?: number) {
  const now = Date.now();
  return { now, elapsed: previous == null ? Infinity : now - previous };
}
type Line = { offset: number; y: number; x?: number; width?: number; length?: number; height?: number; prefix?: number };
type TextFrame = { top?: number; left?: number; textLeft?: number; lines?: Line[] };
type Frame = TextFrame & { rows?: Map<number, TextFrame> };
type PickRange = (start: number, end: number, anchor: SelectionAnchor) => void;

function passageLine(frame: Frame, target: number, byOffset: boolean) {
  if (frame.top == null) return;
  let row: TextFrame = frame;
  let top = frame.top;
  if (frame.rows) {
    let best = -Infinity;
    for (const [offset, candidate] of frame.rows) {
      if (candidate.top == null) continue;
      const at = byOffset ? offset : frame.top + candidate.top;
      if (at <= target && at > best) { row = candidate; best = at; }
    }
    if (row === frame) return;
    top += row.top!;
  }
  const line = row.lines?.findLast((line) => (byOffset ? line.offset : top + line.y) <= target);
  if (line) return { offset: line.offset, y: top + line.y };
}

const LinkedText = React.memo(function LinkedText({ chunk, linkText, links, styles, highlights, textStyle, color, onLink, onSelectHighlight, onPickRange, inkOnly = false }: {
  inkOnly?: boolean;
  styles: ChapterNavigation['styles']; textStyle: TextStyle;
  chunk: Chunk; linkText: string; links: BookLink[];
  highlights?: Pick<HighlightRow, 'id' | 'start_offset' | 'end_offset' | 'color' | 'note'>[];
  color: string; onLink(href: string, label: string): void;
  onPickRange?: PickRange;
  onSelectHighlight?: (id: string, anchor: SelectionAnchor) => void;
}) {
  const text = chunk.text.replace(/\n$/, '');
  const end = chunk.startOffset + text.length;
  const spans = styles ? linksInRange(styles, chunk.startOffset, end) : [];
  function words(from: number, to: number) {
    const slice = text.slice(from, to);
    if (!onPickRange) return slice;
    return Array.from(passageTokens(slice), match => {
      const token = match[0];
      if (!token.trim()) return token;
      const start = chunk.startOffset + from + match.index;
      return <Text key={start} onPress={inkOnly ? undefined : event => {
        event.stopPropagation();
        onPickRange(start, start + token.length, { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY });
      }}>{token}</Text>;
    });
  }
  function styledText(from: number, to: number, linked = false) {
    const annotations = highlights?.filter(highlight =>
      highlight.start_offset < chunk.startOffset + to && highlight.end_offset > chunk.startOffset + from) ?? [];
    if (!linked && !spans.length && !annotations.length) return words(from, to);
    const nodes: React.ReactNode[] = [];
    const draft = annotations.find(item => item.id === DRAFT_HIGHLIGHT_ID);
    let cursor = from;
    while (cursor < to) {
      const absolute = chunk.startOffset + cursor;
      const span = spans.find(item => item.start <= absolute && item.end > absolute);
      const highlight = draft && draft.start_offset <= absolute && draft.end_offset > absolute ? draft :
        annotations.findLast(item => item.start_offset <= absolute && item.end_offset > absolute);
      const nextSpan = spans.find(item => item.start > absolute);
      const nextHighlight = annotations.find(item => item.start_offset > absolute);
      const stop = Math.min(to,
        span ? span.end - chunk.startOffset : nextSpan ? nextSpan.start - chunk.startOffset : to,
        highlight ? highlight.end_offset - chunk.startOffset : to,
        nextHighlight ? nextHighlight.start_offset - chunk.startOffset : to);
      if (stop <= cursor) break;
      const { bold, italic, underline, strike, scale, smallCaps } = span?.style ?? {};
      const fontSize = textStyle.fontSize ?? 17;
      const annotationStyle = highlight ? decodeHighlightStyle(highlight.color) : null;
      const pigment = annotationStyle?.underline ? annotationStyle.color || '#f4e88b' : undefined;
      const decorationLine = [
        (pigment ? Platform.OS === 'web' : linked || underline || highlight?.note) ? 'underline' : '',
        strike ? 'line-through' : '',
      ].filter(Boolean).join(' ');
      const style: TextStyle = {
        ...(bold && { fontWeight: 'bold' }),
        ...(italic && { fontStyle: 'italic' }),
        ...(smallCaps && { fontVariant: ['small-caps'] }),
        ...(!inkOnly && decorationLine && { textDecorationLine: decorationLine as TextStyle['textDecorationLine'] }),
        ...(highlight?.note && !annotationStyle?.underline && { textDecorationStyle: 'dotted' }),
        ...(scale && scale !== 1 ? { fontSize: fontSize * scale, lineHeight: Math.round((textStyle.lineHeight ?? fontSize) * scale) } : {}),
        ...(inkOnly && pigment && { backgroundColor: pigment }),
        ...(!inkOnly && pigment && Platform.OS === 'web' && { textDecorationColor: pigment, textDecorationStyle: 'solid',
          textDecorationThickness: '0.12em', textUnderlineOffset: '0.08em', textDecorationSkipInk: 'none' }),
        ...(!inkOnly && !pigment && annotationStyle?.color && { backgroundColor: annotationStyle.color, color: contrastText(annotationStyle.color) }),
      };
      nodes.push(<Text key={`${cursor}-${stop}`} style={style}
        onPress={!inkOnly && !onPickRange && highlight && highlight.id !== DRAFT_HIGHLIGHT_ID && onSelectHighlight ? event => {
          event.stopPropagation();
          onSelectHighlight(highlight.id, { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY });
        } : undefined}>{words(cursor, stop)}</Text>);
      cursor = stop;
    }
    return nodes;
  }
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  for (const link of linksInRange(links, chunk.startOffset, end)) {
    const from = Math.max(0, link.start - chunk.startOffset);
    const to = Math.min(end, link.end) - chunk.startOffset;
    if (cursor < from) parts.push(styledText(cursor, from));
    parts.push(<Text key={link.start} accessibilityRole={inkOnly || onPickRange ? undefined : 'link'} onPress={inkOnly || onPickRange ? undefined : (event) => {
      event.stopPropagation();
      onLink(link.href, linkText.slice(link.start, link.end));
    }}
      style={{ color: inkOnly ? 'transparent' : color }}>{styledText(from, to, true)}</Text>);
    cursor = to;
  }
  return <>{parts}{styledText(cursor, text.length)}</>;
});

function PassageText({ part, linkText, styles, links, highlights, textStyle, color, pageColor, onLink, onLines, onTextLeft, nativeSelection, onSelectHighlight, onPickRange, heading, indent = 0 }: {
  pageColor: string;
  part: Chunk; linkText: string; styles: ChapterNavigation['styles']; links: BookLink[]; textStyle: TextStyle;
  highlights?: Pick<HighlightRow, 'id' | 'start_offset' | 'end_offset' | 'color' | 'note'>[];
  color: string; onLink(href: string, label: string): void; onLines(lines: Line[]): void; onTextLeft(x: number): void;
  nativeSelection?: boolean;
  onPickRange?: PickRange;
  onSelectHighlight?: (id: string, anchor: SelectionAnchor) => void;
  heading?: boolean;
  indent?: number;
}) {
  const prefix = '\u2003'.repeat(indent);
  const scale = styles ? linksInRange(styles, part.startOffset, part.startOffset + part.text.length)
    .reduce((largest, span) => Math.max(largest, span.style.scale ?? 1), 1) : 1;
  const typography = scale > 1 ? { ...textStyle, lineHeight: Math.ceil((textStyle.lineHeight ?? 17) * scale) } : textStyle;
  const ink = Platform.OS !== 'web' && highlights?.some(mark => mark.start_offset < part.startOffset + part.text.length &&
    mark.end_offset > part.startOffset && decodeHighlightStyle(mark.color).underline);
  const linked = { chunk: part, linkText, links, styles, highlights, textStyle, color, onLink, onSelectHighlight, onPickRange };
  const notes = highlights?.filter(h => h.note && h.start_offset >= part.startOffset &&
    h.start_offset < part.startOffset + part.text.length);
  const showNotes = !!notes?.length && !!onSelectHighlight;
  const [noteLines, setNoteLines] = useState<SelectionLine[]>([]);
  const measureLeft = (event: LayoutChangeEvent) => onTextLeft(event.nativeEvent.layout.x);
  const passage = (
    <Text key={showNotes ? 'noted' : 'plain'}
      accessibilityRole={heading ? 'header' : undefined}
      style={[typography, { includeFontPadding: false, flexGrow: 1, flexShrink: 1 }]}
      onLayout={ink || showNotes ? undefined : measureLeft}
      selectable={nativeSelection && !onPickRange}
      onTextLayout={(e) => {
        let cursor = 0;
        const displayed = prefix + part.text;
        const lines = e.nativeEvent.lines.map((line) => {
          const match = displayed.indexOf(line.text, cursor);
          const local = match < 0 ? cursor : match;
          cursor = local + line.text.length;
          return { offset: part.startOffset + Math.max(0, local - prefix.length), y: line.y, x: line.x,
            width: line.width, height: line.height, prefix: Math.max(0, prefix.length - local),
            length: Math.max(0, line.text.length - Math.max(0, prefix.length - local)) };
        });
        if (showNotes) setNoteLines(previous => previous.length === lines.length && lines.every((line, i) =>
          line.offset === previous[i].offset && line.y === previous[i].y && line.height === previous[i].height)
          ? previous : lines);
        onLines(lines);
      }}
    >
      {prefix}<LinkedText {...linked} />
    </Text>
  );
  if (!ink && !showNotes) return passage;
  return <View style={{ flexGrow: 1, flexShrink: 1 }} onLayout={measureLeft}>
    {ink && <PassageUnderline textStyle={{ ...typography, includeFontPadding: false }} pageColor={pageColor}>{prefix}<LinkedText {...linked} inkOnly /></PassageUnderline>}
    {passage}
    {showNotes && noteMarkers(notes, noteLines).map(row => (
      <View key={row.top} pointerEvents={onPickRange ? 'none' : 'box-none'}
        style={{ position: 'absolute', top: row.top, right: 0, maxWidth: '100%', flexDirection: 'row', gap: 2 }}>
      {row.notes.map(h => {
        const pigment = decodeHighlightStyle(h.color).color ?? '#f4e88b';
        return <Pressable key={h.id} pointerEvents={h.id === DRAFT_HIGHLIGHT_ID ? 'none' : 'auto'}
          accessible={h.id !== DRAFT_HIGHLIGHT_ID} accessibilityRole="button" accessibilityLabel={'Open note: ' + h.note}
          onPress={event => onSelectHighlight(h.id, { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY })}
          className="items-center justify-center rounded-full active:opacity-90"
          style={{ width: row.size, height: row.size, flexShrink: 1, backgroundColor: pigment, opacity: 0.56 }}>
          <Icon name="chatbox-ellipses-outline" size={row.size * 0.72} tone={contrastText(pigment)} />
        </Pressable>;
      })}
    </View>))}
  </View>;
}

/** Keep a few native text blocks around the visible passage, in source order. */
type ChapterProps = {
  onHoldRange?: (origin: number, end: number, anchor: SelectionAnchor) => void;
  onHoldEnd?: () => void;
  onPassageScroll?: () => void;
  pageColor: string;
  onImage?: (image: ReaderImage) => void;
  onPresented?: () => void;
  selectionLayoutRef?: React.RefObject<SelectionLayout>;
  onPickRange?: PickRange;
  chunks: Chunk[];
  linkText: string;
  links: BookLink[];
  linkColor: string;
  onLink(href: string, label: string): void;
  length: number;
  initialOffset: number | (() => number);
  onDisplayPosition?(offset: number): void;
  onMove(offset: number, displayOffset?: number): void;
  onToggleControls?: () => void;
  onScrollStart?: () => void;
  onChapterSwipe?: (direction: -1 | 1, atEnd?: boolean) => void;
  paged?: boolean;
  preview?: boolean;
  initialPage?: number;
  scrubTarget?: { fraction: number; page?: number };
  onPageMetrics?: (page: number, total: number) => void;
  continuation?: { previous?: React.ReactNode; next?: React.ReactNode; height: number; cross(step: Direction): Promise<boolean> };
  onPageTurn?: (direction: -1 | 1) => void;
  margin: number;
  textStyle: TextStyle;
  publisherStyles?: ChapterNavigation['styles'];
  highlights?: Pick<HighlightRow, 'id' | 'start_offset' | 'end_offset' | 'color' | 'note'>[];
  onSelectHighlight?: (id: string, anchor: SelectionAnchor) => void;
  paragraphs?: ChapterNavigation['paragraphs'];
  mediaDir?: string | null;
  startPadding?: number;
  endPadding?: number;
  /** Full viewport for the opening illustration of an image-only cover chapter. */
  coverHeight?: number;
  fixedPage?: { file: string; alt?: string; aspect?: number };
  pdfLinks?: ChapterNavigation['pdfLinks'];
  customCoverUri?: string;
  leadingCover?: { uri: string; label: string; height: number };
  children: React.ReactNode;
  footer: React.ReactNode;
  safeTop?: number;
  safeBottom?: number;
  edgeTaps?: boolean;
  indent?: number;
  headingAlign?: HeadingAlignment;
  dividerAppearance?: DividerAppearance;
  headingDivider?: HeadingDivider;
  dividerTop?: number;
  dividerBottom?: number;
  bookLineHeight?: boolean;
  paragraphSpacing?: number;
  prepareChapter?: (step: Direction, atEnd: boolean) => TurnDestination | null;
};

export function ChunkedChapter(props: ChapterProps) {
  const showScrollbar = useScrollIndicator('reader');
  const {
    chunks,
    onImage,
    onPresented,
    linkText,
    links,
    linkColor,
    onLink,
    length,
    initialOffset: requestedOffset,
    onMove,
    onToggleControls,
    onScrollStart,
    onChapterSwipe,
    paged = false,
    onPageTurn, edgeTaps, indent = 0, prepareChapter, headingAlign = 'publisher',
    dividerAppearance, headingDivider = 'publisher', dividerTop = 4, dividerBottom = 0, bookLineHeight, paragraphSpacing = 0, safeTop = 0, safeBottom = 0,
    margin,
    textStyle,
    publisherStyles,
    highlights,
    selectionLayoutRef,
    onPickRange,
    onSelectHighlight,
    paragraphs,
    mediaDir,
    endPadding = 12,
    startPadding = 12,
    coverHeight,
    leadingCover,
    children,
    footer,
  } = props;
  // Capture the entry passage once. Normal scroll feedback also updates the parent slider.
  const [initialOffset] = useState(() => Math.max(0, Math.min(length,
    typeof requestedOffset === 'function' ? requestedOffset() : requestedOffset)));
  const target = initialOffset === 0 ? 0 : findChunkForOffset(chunks, initialOffset);
  const targetRow = useMemo(() => {
    const chunk = chunks[target];
    if (!initialOffset || !chunk?.text || !paragraphs?.length) return;
    return paragraphRows(chunk, paragraphs).findLast((row) => row.startOffset <= initialOffset)?.startOffset;
  }, [chunks, initialOffset, paragraphs, target]);
  const { height, width } = useWindowDimensions();
  // Stable native slots keep the entire chapter scrollable during momentum. Only the
  // text near the viewport needs native paragraph and line measurements.
  const [range, setRange] = useState(() => ({
    start: Math.max(0, target - OVERSCAN), end: target + OVERSCAN + 1, heights: new Map<number, number>(),
  }));
  const virtual = chunks.length > 12;
  const start = virtual ? range.start : 0;
  const end = virtual ? Math.min(chunks.length, range.end) : chunks.length;
  const slots = useRef(new Map<number, { top: number; height: number }>());
  const estimates = useMemo(() => {
    if (!virtual) return [];
    const columns = Math.max(1, Math.floor((width - 2 * margin) / ((textStyle.fontSize ?? 17) * 0.52)));
    return chunks.map(chunk => chunk.image
      ? Math.min(height * 0.75, (width - 2 * margin) / (chunk.image.aspect || 1.5)) + 12
      : chunk.text.trimEnd().split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / columns)), 0)
        * (textStyle.lineHeight ?? 24));
  }, [virtual, chunks, width, height, margin, textStyle.fontSize, textStyle.lineHeight]);
  const visibleRows = useMemo(() => paragraphs?.length
    ? chunks.slice(start, end).map((chunk) => paragraphRows(chunk, paragraphs)) : undefined, [chunks, paragraphs, start, end]);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const interactivePress = useRef(false);
  const frames = useRef(new Map<number, Frame>());
  const dimensions = useRef({ viewport: 0, content: 0 });
  const previousHeight = props.continuation?.previous ? props.continuation.height : 0;
  const nextBoundary = useRef(Infinity);
  const crossing = useRef(false);
  const seeking = useRef(initialOffset > 0 || previousHeight > 0 || !!props.initialPage);
  const revealAtY = useRef<number | undefined>(undefined);
  const revealFrame = useRef<number | undefined>(undefined);
  useLayoutEffect(() => () => {
    if (revealFrame.current !== undefined) cancelAnimationFrame(revealFrame.current);
  }, []);
  const moving = useRef(false);
  const scrollY = useRef(0);
  const { duration: motionDuration } = useContext(ReaderMotion);
  const [scrubShift] = useState(() => new Animated.Value(0));
  const lastSeek = useRef<{ y: number; time: number; page?: number } | null>(null);
  const [visibleSlots, setVisibleSlots] = useState({ first: target, last: target + 1 });
  const lastReported = useRef<{ anchor: number; display: number } | undefined>(undefined);
  const [pageTail, setPageTail] = useState(0);
  const [mask, setMask] = useState(0);
  const naturalHeight = useRef(0);
  const pageStarts = useRef<number[]>([]);
  const footerBox = useRef<LineBox | null>(null);
  const pageFrame = useRef<number | undefined>(undefined);
  const measuredPages = useRef('');
  useLayoutEffect(() => () => {
    if (pageFrame.current !== undefined) cancelAnimationFrame(pageFrame.current);
  }, []);
  function alignLastPage() {
    if (!paged || props.fixedPage || pageFrame.current !== undefined) return;
    // A single native layout pass can report hundreds of rows and line boxes.
    pageFrame.current = requestAnimationFrame(() => {
      pageFrame.current = undefined;
      const { viewport } = dimensions.current;
      if (!viewport || !naturalHeight.current) return;
      const boxes: LineBox[] = [];
      let lastParagraphTop: number | undefined;
      for (const [index, frame] of frames.current) {
        if (frame.top == null) continue;
        if (chunks[index]?.image) {
          const slot = slots.current.get(index);
          if (slot) boxes.push(slot);
          continue;
        }
        for (const row of frame.rows?.values() ?? [frame]) {
          const origin = frame.top + (frame.rows ? row.top ?? 0 : 0);
          if (frame.rows && index === chunks.length - 1 && row.top != null && row.lines?.[0]?.height) {
            lastParagraphTop = Math.max(lastParagraphTop ?? 0, origin + row.lines[0].y);
          }
          for (const line of row.lines ?? []) {
            if (line.height) boxes.push({ top: origin + line.y, height: line.height });
          }
        }
      }
      if (footerBox.current) boxes.push(footerBox.current);
      const layout = paginate(naturalHeight.current, viewport, startPadding, endPadding, boxes,
        leadingCover?.height ?? coverHeight, lastParagraphTop);
      const y = scrollY.current;
      const wasLast = pageStarts.current.length > 1 && Math.abs(y - pageStarts.current.at(-1)!) < 1;
      pageStarts.current = layout.starts;
      setPageTail(layout.padding);
      if (!seeking.current && !props.scrubTarget && y > 0) {
        const before = pageIndex(layout.starts, y);
        const after = layout.starts[before + 1];
        const snap = wasLast ? layout.starts.at(-1)! :
          after && after - y < y - layout.starts[before] ? after : layout.starts[before];
        if (Math.abs(snap - y) > 0.5) scroll.current?.scrollTo({ y: snap, animated: false });
      }
      reportPage(y);
      restore();
    });
  }
  function pages(y: number) {
    const starts = pageStarts.current;
    if (!paged || !starts.length) return;
    return { current: pageIndex(starts, y) + 1, total: starts.length, starts, end: starts.at(-1)! };
  }
  function reportPage(y: number) {
    const page = pages(y);
    if (!page) return;
    const next = page.starts[page.current];
    setMask(next === undefined ? 0 : Math.max(0, dimensions.current.viewport - (next - y + startPadding)));
    if (measuredPages.current === page.current + '/' + page.total) return;
    measuredPages.current = page.current + '/' + page.total;
    props.onPageMetrics?.(page.current, page.total);
  }
  function nextScrollY(step: Direction) {
    if (props.fixedPage || !paged) return null;
    const page = pages(scrollY.current);
    if (!page) return undefined;
    const next = page.current + step;
    if (next < 1 || next > page.total) return null;
    return page.starts[next - 1];
  }
  function scrollToPage(y: number) {
    seeking.current = false;
    moving.current = true;
    scroll.current?.scrollTo({ y, animated: false });
  }
  function turn(step: Direction) {
    const y = nextScrollY(step);
    if (y === null) onChapterSwipe?.(step, step < 0);
    else if (y !== undefined) { onPageTurn?.(step); scrollToPage(y); }
  }
  const swipe = useSwipeTurn(width, (paged || !!onChapterSwipe) && !!onToggleControls,
    // In paged mode only an actual chapter boundary has a prepared neighbor.
    step => !onChapterSwipe || props.fixedPage || nextScrollY(step) !== null
      ? null : prepareChapter?.(step, step < 0) ?? null,
    step => turn(step), onScrollStart, paged);
  const tap = useTapGesture({
    enabled: !!onToggleControls,
    runOnJS: true,
    cancelsTouchesInView: false,
    cancelsJSResponder: false,
    maxDuration: 250,
    maxDistance: 12,
    onActivate: event => {
      const x = event.x;
      requestAnimationFrame(() => {
        if (!onToggleControls || swipe.suppressTap() || interactivePress.current) {
          interactivePress.current = false;
          return;
        }
        swipe.cancel();
        if (edgeTaps && (x < width / 3 || x > width * 2 / 3)) turn(x < width / 3 ? -1 : 1);
        else onToggleControls();
      });
    },
  });
  function previewScrub() {
    const destination = props.scrubTarget;
    if (!destination) { lastSeek.current = null; return false; }
    const { content, viewport } = dimensions.current;
    if (!content || !viewport) return true;
    const last = slots.current.get(chunks.length - 1);
    const end = last ? passageScrollEnd(last, viewport) : Math.max(0, content - viewport);
    const offset = Math.round(length * destination.fraction);
    let y = previousHeight + destination.fraction * Math.max(0, end - previousHeight);
    if (destination.page !== undefined) {
      const layout = pages(0);
      if (!layout) return true;
      y = layout.starts[destination.page - 1] ?? layout.end;
    } else if (offset > 0 && offset < length && chunks.length) {
      const index = findChunkForOffset(chunks, offset);
      const frame = frames.current.get(index);
      const line = frame && passageLine(frame, offset, true);
      const slot = slots.current.get(index);
      if (line) y = line.y - startPadding;
      else if (slot) y = slot.top + slot.height * (offset - chunks[index].startOffset) / Math.max(1, chunks[index].text.length);
      y = Math.max(previousHeight, Math.min(y, end));
    }
    const previous = lastSeek.current;
    if (previous && Math.abs(previous.y - y) < 0.5) return true;
    const { now, elapsed } = scrubTiming(previous?.time);
    const distance = y - (previous?.y ?? scrollY.current);
    seeking.current = false;
    moving.current = false;
    lastSeek.current = { y, time: now, page: destination.page };
    // Closely spaced slider events supply their own scroll animation. Ease isolated short moves.
    const easeScroll = !!motionDuration && !paged && elapsed > 100 && Math.abs(distance) < viewport * 0.6;
    scroll.current?.scrollTo({ y, animated: easeScroll });
    if (paged && motionDuration && distance && previous?.page !== destination.page) {
      scrubShift.setValue(Math.sign(distance) * Math.min(24, width * 0.05));
      Animated.timing(scrubShift, { toValue: 0, duration: Math.min(100, motionDuration, Math.max(45, elapsed)),
        useNativeDriver: true, isInteraction: false }).start();
    }
    return true;
  }
  useLayoutEffect(() => { previewScrub(); });
  function restore() {
    if (paged && !props.fixedPage && !pageStarts.current.length) return;
    if (previewScrub()) return;
    const viewportHeight = dimensions.current.viewport;
    const lastSlot = slots.current.get(chunks.length - 1);
    if (viewportHeight && lastSlot && lastSlot.height > 0 && !passageScrollEnd(lastSlot, viewportHeight)) {
      props.onDisplayPosition?.(length);
    }
    if (!seeking.current && (!onPresented || revealFrame.current !== undefined)) return;
    const frame = frames.current.get(target);
    const { content, viewport } = dimensions.current;
    if (!content || !viewport || (chunks.length && frame?.top == null)) return;
    if (seeking.current) {
      const last = slots.current.get(chunks.length - 1);
      if (initialOffset === length && chunks.length && !last) return;
      let y = last ? passageScrollEnd(last, viewport) : content - viewport;
      if (initialOffset === 0) y = previousHeight;
      else if (initialOffset !== length) {
        if (!frame) return;
        if (targetRow !== undefined) {
          const row = frame.rows?.get(targetRow);
          if (row?.top == null || !row.lines?.length) return;
        }
        const line = passageLine(frame, initialOffset, true);
        if (!line) return;
        y = line.y - startPadding;
      }
      const page = pages(y);
      if (page && props.initialPage) {
        y = page.starts[props.initialPage - 1] ?? page.end;
        moving.current = true;
      } else if (page) y = initialOffset === length && length ? page.end : page.starts[page.current - 1];
      if (page && y > content - viewport + 0.5) return;
      y = Math.max(0, Math.min(Math.max(previousHeight, y), content - viewport));
      if (last) {
        const end = passageScrollEnd(last, viewport);
        props.onDisplayPosition?.(end ? visibleReadingOffset(initialOffset, length, y, end, viewport) : length);
      }
      if (onPresented) revealAtY.current = y;
      scroll.current?.scrollTo({ y, animated: false });
      seeking.current = false;
    }
    if (revealAtY.current !== undefined && Math.abs(revealAtY.current - scrollY.current) > 1) return;
    if (onPresented && revealFrame.current === undefined) revealFrame.current = requestAnimationFrame(onPresented);
  }

  // An adjacent passage can already be measured and scrolled to its last
  // page when it becomes active. Publish those metrics without a second seek.
  const wasPreview = useRef(props.preview);
  useLayoutEffect(() => {
    if (wasPreview.current && !props.preview) {
      measuredPages.current = '';
      // Some hosts defer scroll commands on fully transparent views.
      if (initialOffset > 0 && initialOffset === length && scrollY.current === 0) seeking.current = true;
      reportPage(scrollY.current);
      restore();
    }
    wasPreview.current = props.preview;
  });
  function updateFrame(index: number, change: Frame) {
    frames.current.set(index, { ...frames.current.get(index), ...change });
    alignLastPage();
    restore();
    selectionLayoutRef?.current.onChange?.();
  }

  function updateRow(index: number, offset: number, change: TextFrame) {
    const frame = frames.current.get(index) ?? {};
    frame.rows ??= new Map();
    frame.rows.set(offset, { ...frame.rows.get(offset), ...change });
    frames.current.set(index, frame);
    alignLastPage();
    restore();
    selectionLayoutRef?.current.onChange?.();
  }

  function markInteractiveTap() {
    interactivePress.current = true;
    requestAnimationFrame(() => requestAnimationFrame(() => { interactivePress.current = false; }));
  }
  function handleLink(href: string, label: string) {
    markInteractiveTap();
    onLink(href, label);
  }
  const visibleSelectionLines = useCallback((): SelectionLine[] => {
    const result: SelectionLine[] = [];
    for (const [index, frame] of frames.current) {
      if (frame.top == null || index < start || index >= end) continue;
      const rows = frame.rows ? frame.rows.values() : [frame];
      for (const row of rows) {
        const top = safeTop + frame.top + (frame.rows ? row.top ?? 0 : 0) - scrollY.current;
        for (const line of row.lines ?? []) {
          const y = top + line.y;
          if (!line.length || !line.height || !line.width || y + line.height <= safeTop + (paged ? startPadding : 0) ||
            y >= safeTop + dimensions.current.viewport - mask - 0.25) continue;
          result.push({ offset: line.offset, length: line.length, prefix: line.prefix ?? 0,
            x: margin + (row.left ?? 0) + (row.textLeft ?? 0) + (line.x ?? 0),
            y, width: line.width, height: line.height });
        }
      }
    }
    return result.sort((a, b) => a.offset - b.offset);
  }, [start, end, safeTop, margin, paged, startPadding, mask]);
  useLayoutEffect(() => {
    if (!selectionLayoutRef) return;
    const selectionLayout = selectionLayoutRef.current;
    selectionLayout.readLines = visibleSelectionLines;
    selectionLayout.onChange?.();
    return () => { selectionLayout.readLines = undefined; };
  }, [selectionLayoutRef, visibleSelectionLines]);

  const held = useRef<{ origin: number; last: number; lines: SelectionLine[] } | null>(null);
  const hold = usePanGesture({
    enabled: !!props.onHoldRange && !onPickRange,
    activateAfterLongPress: 380, maxPointers: 1, runOnJS: true,
    onActivate: event => {
      const lines = visibleSelectionLines();
      const x = event.absoluteX, y = event.absoluteY;
      const line = lines.find(l => y >= l.y && y <= l.y + l.height && x >= l.x && x <= l.x + l.width);
      if (!line) return;
      const origin = offsetOnLine(line, x);
      held.current = { origin, last: origin, lines };
      props.onHoldRange?.(origin, origin, { x, y });
    },
    onUpdate: event => {
      const active = held.current;
      if (!active) return;
      const x = event.absoluteX, y = event.absoluteY;
      const distance = (line: SelectionLine) => Math.abs(y - line.y - line.height / 2);
      const line = active.lines.reduce((a, b) => distance(a) <= distance(b) ? a : b);
      const offset = offsetOnLine(line, x);
      if (offset === active.last) return;
      active.last = offset;
      props.onHoldRange?.(active.origin, offset, { x, y });
    },
    onFinalize: () => {
      if (held.current) { held.current = null; props.onHoldEnd?.(); }
    },
  });
  const pan = useCompetingGestures(hold, swipe.pan);
  const readerGestures = useSimultaneousGestures(pan, tap);

  function handleSelectHighlight(id: string, anchor: SelectionAnchor) {
    markInteractiveTap();
    onSelectHighlight?.(id, anchor);
  }

  function slotAt(y: number) {
    let lo = 0, hi = chunks.length - 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if ((slots.current.get(mid)?.top ?? Infinity) <= y) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
  function track(event: NativeScrollEvent) {
    if (!seeking.current && Math.abs(scrollY.current - event.contentOffset.y) >= 1) props.onPassageScroll?.();
    selectionLayoutRef?.current.onChange?.();
    const y = scrollY.current = Math.max(0, event.contentOffset.y);
    reportPage(y);
    if (props.continuation && !props.scrubTarget && moving.current && !crossing.current && !seeking.current) {
      const step = previousHeight && y < 2 ? -1 : y >= nextBoundary.current - 1 ? 1 : 0;
      if (step) {
        crossing.current = true;
        void props.continuation.cross(step).then(opened => { if (!opened) crossing.current = false; });
        return;
      }
    }
    if (onPresented && revealAtY.current !== undefined && revealFrame.current === undefined) restore();
    if (seeking.current || !chunks.length || !slots.current.size) return;
    const anchorY = y + (paged ? startPadding : 0) + 1;
    const visible = slotAt(anchorY);
    const bottom = slotAt(y + event.layoutMeasurement.height);
    if (visible !== visibleSlots.first || bottom !== visibleSlots.last) setVisibleSlots({ first: visible, last: bottom });
    if (virtual && ((visible <= start + 1 && start > 0) || (bottom >= end - 2 && end < chunks.length))) {
      const next = { start: Math.max(0, visible - OVERSCAN), end: Math.min(chunks.length, bottom + OVERSCAN + 1) };
      if (next.start !== start || next.end !== end) {
        const heights = new Map(range.heights);
        for (let i = start; i < end; i++) {
          const slot = slots.current.get(i);
          if (slot) heights.set(i, slot.height);
        }
        setRange({ ...next, heights });
      }
    }
    if (!moving.current || crossing.current || y < previousHeight) return;
    const frame = frames.current.get(visible);
    const line = frame && passageLine(frame, anchorY, false);
    const last = slots.current.get(chunks.length - 1);
    const viewport = event.layoutMeasurement.height;
    const scrollEnd = last && passageScrollEnd(last, viewport);
    if (scrollEnd === 0) return; // Only the footer can scroll.
    const anchor = line?.offset ?? chunks[visible].startOffset;
    const atEnd = scrollEnd !== undefined && y >= scrollEnd - 1;
    const offset = atEnd ? length : anchor;
    const display = atEnd ? length : visibleReadingOffset(anchor, length, Math.max(0, y - previousHeight), Math.max(0, (scrollEnd ?? Infinity) - previousHeight), viewport);
    if (lastReported.current?.anchor !== offset || lastReported.current.display !== display) {
      lastReported.current = { anchor: offset, display };
      onMove(offset, display);
    }
  }

  // Keep the current passage mounted while an overlay temporarily disables reader taps.
  const interactivePassage = !!props.fixedPage || !!props.onHoldRange || !!onToggleControls;
  // A fixed PDF page is already paginated. Text overlap, scroll padding and
  // the cover backdrop would introduce an extra screen and a second bitmap.
  const content = props.fixedPage && mediaDir ? (
    <PdfPage page={props.fixedPage} dir={mediaDir} links={props.pdfLinks} onLink={handleLink} onPresented={onPresented} />
  ) : (
    <View style={{ flex: 1 }}>
    <ThemedScrollView gestureScroll={interactivePassage} pageColor={props.pageColor} showsVerticalScrollIndicator={showScrollbar}
      ref={scroll}
      {...(interactivePassage && { requireToFail: [hold, swipe.pan] })}
      style={{ flex: 1, marginTop: safeTop, marginBottom: safeBottom }}
      contentOffset={previousHeight ? { x: 0, y: previousHeight } : undefined}
      scrollEnabled={!paged && !props.preview} scrollEventThrottle={16}
      maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
      contentContainerStyle={{ paddingTop: startPadding, paddingBottom: endPadding }}
      onLayout={(e) => {
        dimensions.current.viewport = e.nativeEvent.layout.height;
        alignLastPage();
        reportPage(scrollY.current);
        if (revealAtY.current !== undefined && revealFrame.current === undefined) seeking.current = true;
        restore();
      }}
      onContentSizeChange={(_, height) => {
        dimensions.current.content = height;
        reportPage(scrollY.current);
        if (revealAtY.current !== undefined && revealFrame.current === undefined) seeking.current = true;
        restore();
      }}
      onScrollBeginDrag={() => {
        swipe.cancel();
        onScrollStart?.();
        seeking.current = false;
        moving.current = true;
      }}
      onScrollEndDrag={(e) => {
        track(e.nativeEvent);
      }}
      onMomentumScrollBegin={() => {
        moving.current = true;
      }}
      onMomentumScrollEnd={(e) => {
        track(e.nativeEvent);
        moving.current = false;
      }}
      onScroll={(e) => track(e.nativeEvent)}
    >
      {props.continuation?.previous}
      {leadingCover && <Pressable accessibilityRole="imagebutton" accessibilityLabel={'View ' + leadingCover.label}
        disabled={!onImage} onPress={e => {
          e.stopPropagation();
          markInteractiveTap();
          onImage?.({ uri: leadingCover.uri, label: leadingCover.label });
        }}>
        <ReaderCover {...leadingCover} />
      </Pressable>}
      {children}
      {chunks.map((chunk, index) => {
        const mounted = index >= start && index < end;
        const onLayout = (event: LayoutChangeEvent) => {
          const { y: top, height: slotHeight } = event.nativeEvent.layout;
          slots.current.set(index, { top, height: slotHeight });
          if (mounted) updateFrame(index, { top });
          else frames.current.delete(index);
        };
        if (!mounted) return <View key={index} collapsable={false} onLayout={onLayout}
          style={{ height: range.heights.get(index) ?? estimates[index] }} />;
        const pickWord = index >= visibleSlots.first - 1 && index <= visibleSlots.last + 1 ? onPickRange : undefined;
        const illustration = chunk.image;
        if (illustration && mediaDir) {
          const fullCover = chunk.chunkIndex === 0 && coverHeight;
          const uri = (fullCover && props.customCoverUri) || mediaDir + '/' + illustration.file;
          const picture = fullCover ? <ReaderCover uri={uri} label={illustration.alt || 'Book cover'}
            height={fullCover} /> : <Image cachePolicy="memory" accessibilityLabel={illustration.alt || 'Illustration'} accessible
            source={{ uri: mediaDir + '/' + illustration.file }} contentFit="contain"
            style={{ width: '100%', height: Math.min(height * 0.75, (width - 2 * margin) / (illustration.aspect || 1.5)) }} />;
          return <View key={chunk.chunkIndex} style={{ marginHorizontal: fullCover ? 0 : margin, paddingVertical: fullCover ? 0 : 6 }}
            onLayout={(e) => { onLayout(e); updateFrame(index, { lines: [{ offset: chunk.startOffset, y: 0 }] }); }}>
            {onImage ? <Pressable accessibilityRole="imagebutton" accessibilityLabel={'View ' + (illustration.alt || 'illustration')}
              onPress={e => { e.stopPropagation(); markInteractiveTap(); onImage({ uri,
                label: illustration.alt || (fullCover ? 'Book cover' : 'Illustration'), href: illustration.href }); }}>{picture}</Pressable>
              : illustration.href ? <Pressable accessibilityRole="link" accessibilityLabel={illustration.alt || 'Linked illustration'}
              onPress={(e) => { e.stopPropagation(); handleLink(illustration.href!, illustration.alt || 'Linked illustration'); }}>{picture}</Pressable> : picture}
          </View>;
        }
        const font = textStyle.fontSize ?? 17;
        const lineHeight = textStyle.lineHeight ?? font;
        return (
          <View key={chunk.chunkIndex} collapsable={false} style={{ marginHorizontal: margin }}
            onLayout={onLayout}>
            {visibleRows ? visibleRows[chunk.chunkIndex - start].map((row) => {
              const block = row.paragraph;
              const align = block?.heading && headingAlign !== 'publisher' ? headingAlign : block?.align;
              const customDivider = block?.heading && headingDivider !== 'publisher';
              const rowStyle = { ...textStyle, textAlign: align ?? textStyle.textAlign,
                ...(bookLineHeight && block?.lineHeight && { lineHeight: Math.round(font * block.lineHeight) }) };
              // Adjust only real paragraph boundaries. A continued row or explicit line break keeps its leading.
              const adjustment = paragraphSpacing && row.first && row.startOffset > 0 && !block.afterLineBreak && row.text.trim()
                ? paragraphSpacing : 0;
              const depth = block?.indent ?? 0;
              const endsBlock = row.text.endsWith('\n') || row.startOffset + row.text.length === length;
              if (block?.hidden) return <View key={row.startOffset} collapsable={false}
                onLayout={(e) => updateRow(chunk.chunkIndex, row.startOffset, { top: e.nativeEvent.layout.y, lines: [{ offset: row.startOffset, y: 0 }] })} />;
              return (
                <React.Fragment key={row.startOffset}>
                  <View style={{
                    flexDirection: 'row', alignItems: 'flex-start',
                    marginStart: Math.min(width * 0.25, Math.max(0, depth - 1) * font * 1.5),
                    marginTop: row.first ? Math.max(0, block.gap + adjustment) * font + block.blankLines * (rowStyle.lineHeight ?? lineHeight) : 0,
                    width: block?.widthEm ? Math.min(width - 2 * margin, block.widthEm * font) : undefined,
                    maxWidth: block?.maxWidthPercent != null ? `${block.maxWidthPercent}%` : '100%',
                    alignSelf: block?.centerBlock && (block.widthEm || block.maxWidthPercent) ? 'center' : 'stretch',
                    borderBottomColor: textStyle.color, borderBottomWidth: endsBlock && !customDivider ? block?.ruleBelow : 0,
                    paddingBottom: endsBlock ? (block?.paddingBelow ?? 0) * font : 0,
                  }} onLayout={(e) => updateRow(chunk.chunkIndex, row.startOffset, { top: e.nativeEvent.layout.y, left: e.nativeEvent.layout.x })}>
                    {depth > 0 && <Text style={[textStyle, { minWidth: font * 1.3, marginEnd: font * 0.3, textAlign: 'right' }]}>
                      {row.first ? block.marker : undefined}
                    </Text>}
                    <PassageText pageColor={props.pageColor} part={row} linkText={linkText} indent={row.first && !block?.heading && !block?.marker && align !== 'center' && align !== 'right' && row.text.trim() ? indent : 0} heading={block?.heading} styles={publisherStyles} links={links} highlights={highlights} textStyle={rowStyle} color={linkColor} onLink={handleLink} nativeSelection={!props.onHoldRange} onPickRange={pickWord} onSelectHighlight={handleSelectHighlight}
                      onTextLeft={textLeft => updateRow(chunk.chunkIndex, row.startOffset, { textLeft })}
                      onLines={(lines) => updateRow(chunk.chunkIndex, row.startOffset, { lines })} />
                  </View>
                  {endsBlock && customDivider &&
                    <HeaderDivider appearance={dividerAppearance} mode={headingDivider} margin={margin} color={textStyle.color} top={dividerTop} bottom={dividerBottom} thickness={block.ruleBelow} />}
                </React.Fragment>
              );
            }) : <PassageText pageColor={props.pageColor} part={chunk} linkText={linkText} styles={publisherStyles} links={links} highlights={highlights} textStyle={textStyle} color={linkColor} onLink={handleLink} nativeSelection={!props.onHoldRange} onPickRange={pickWord} onSelectHighlight={handleSelectHighlight}
              onTextLeft={textLeft => updateFrame(chunk.chunkIndex, { textLeft })}
              onLines={(lines) => updateFrame(chunk.chunkIndex, { lines })} />}
          </View>
        );
      })}
      {paged ? <View collapsable={false} onLayout={event => {
        const { y: top, height } = event.nativeEvent.layout;
        footerBox.current = { top, height };
        alignLastPage();
      }}>{footer}</View> : footer}
      {paged && <View collapsable={false} style={{ height: pageTail }} onLayout={e => {
        naturalHeight.current = e.nativeEvent.layout.y + endPadding;
        alignLastPage();
      }} />}
      {props.continuation?.next && <View onLayout={e => { nextBoundary.current = e.nativeEvent.layout.y; }}>
        {props.continuation.next}
      </View>}
    </ThemedScrollView>
    {paged && startPadding > 0 && <View style={{ position: 'absolute', left: 0, right: 0, top: safeTop,
      backgroundColor: props.pageColor, height: startPadding }} />}
    {paged && mask > 0 && <View style={{ position: 'absolute', left: 0, right: 0, bottom: safeBottom,
      backgroundColor: props.pageColor, height: mask }} />}
    </View>
  );
  const scrubStyle = { opacity: 1, transform: [{ translateX: scrubShift }] };
  if (!interactivePassage) return props.preview && paged
    ? <Animated.View style={[{ flex: 1 }, scrubStyle]}>{content}</Animated.View> : content;
  return (
    <GestureDetector gesture={readerGestures} touchAction="pan-y">
      <View accessible={false} style={{ flex: 1, overflow: 'hidden' }}>
        <Animated.View style={[{ flex: 1 }, swipe.activeStyle ?? scrubStyle]}>{content}</Animated.View>
        {swipe.preview?.view != null && <Animated.View key={swipe.preview.step} pointerEvents="none" accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, swipe.previewStyle]}>
          <TurnFace turn={swipe.fold && { ...swipe.fold, paper: props.pageColor }}>
            {swipe.preview.view}
          </TurnFace>
        </Animated.View>}
      </View>
    </GestureDetector>
  );
}

/** Keep the native image mounted between turns and match links to the fitted page. */
function PdfPage({ page, dir, links, onLink, onPresented }: {
  page: NonNullable<ChapterProps['fixedPage']>; dir: string; links: ChapterProps['pdfLinks'];
  onLink: ChapterProps['onLink']; onPresented?: () => void;
}) {
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const aspect = page.aspect ?? 1;
  const width = Math.min(frame.width, frame.height * aspect);
  const height = width / aspect;
  return <View style={{ flex: 1 }} onLayout={e => setFrame(e.nativeEvent.layout)}>
    <Image cachePolicy="memory" accessible accessibilityLabel={page.alt}
      source={{ uri: dir + '/' + page.file }} contentFit="contain" style={{ flex: 1 }} onLoadEnd={onPresented} />
    {links?.map((link, i) => {
      const label = /^\d+$/.test(link.href) ? 'Page ' + (Number(link.href) + 1) : link.href;
      return <Pressable key={i} accessibilityRole="link" accessibilityLabel={label}
        onPress={() => onLink(link.href, label)} style={{ position: 'absolute',
          left: (frame.width - width) / 2 + link.left * width, top: (frame.height - height) / 2 + link.top * height,
          width: (link.right - link.left) * width, height: (link.bottom - link.top) * height }} />;
    })}
  </View>;
}
