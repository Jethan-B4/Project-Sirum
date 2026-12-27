import { RippleButton } from '@/components/ui/RippleButton';
import { useTranslate } from '@/features/settings/useTranslate';
import { ThemedScrollView as ScrollView } from '@/components/ui/ThemedScrollView';
import { useScrollIndicator, useSettings } from '@/features/settings/SettingsProvider';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Dimensions, Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextStyle, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconPressable } from '@/components/ui/icon';
import { useAppTheme } from '@/theme/ThemeProvider';
import { contrastText } from '@/lib/color';
import { ReaderOverlay } from './ReaderOverlay';
import { usePopupMotion } from '@/components/ui/usePopupMotion';
import { SettingKeys } from '@/lib/settingsKeys';
import { SlideReveal } from '@/components/ui/SlideReveal';
import { NoteDisclosure } from './Disclosure';
import { SelectionMagnifier } from './SelectionMagnifier';
import { caretOnLine, graphemeAt, measuredLine, selectionEndpoints, type RangeEdge, type SelectionAnchor, type SelectionLayout, type SelectionLine } from './textSelection';
import { selectionApps, type SelectionAction, type SelectionApp } from './selectionApps';
import { getAvailableVoicesAsync } from 'expo-speech';
import { usePassageSpeech } from './usePassageSpeech';

const COLORS = [
  ['Yellow', '#f4e88b'], ['Green', '#c8ef9b'], ['Mint', '#70d5b1'],
  ['Blue', '#83c4ed'], ['Pink', '#ef8e91'], ['Purple', '#c2a0ef'],
  ['Amber', '#ffc65c'], ['Coral', '#ff9872'], ['Sky', '#9fdaff'], ['Lavender', '#d8c7ff'],
] as const;

export function ReaderSelectionPopup({
  chapter, fontFamily, passageStyle, pageColor, text, anchor, start, end, scrolling, layoutRef, onDragEdge, color, underline, note, picking, busy, onClose, onSelectAll, onAction, onColor, onUnderline, onPickEdge, onRemove, onSave,
}: {
  chapter: string; fontFamily?: string; passageStyle: TextStyle; pageColor: string;
  text: string;
  anchor: SelectionAnchor;
  layoutRef: React.RefObject<SelectionLayout>;
  start: number; end: number;
  scrolling: boolean;
  onDragEdge(fixed: number, offset: number): void;
  color: string;
  underline: boolean;
  note: string;
  busy: boolean;
  onClose(): void;
  onSelectAll(): void;
  onAction(action: SelectionAction): void;
  onColor(color: string): void;
  onUnderline(): void;
  picking?: RangeEdge;
  onPickEdge(edge?: RangeEdge): void;
  onRemove?: () => void;
  onSave(note: string): void;
}) {
  const showScrollbar = useScrollIndicator('reader');
  const insets = useSafeAreaInsets();
  const t = useTranslate();
  const { accent, colors } = useAppTheme();
  const { height, width } = useWindowDimensions();
  const { get } = useSettings();
  const [more, setMoreOpen] = useState(false);
  const [morph, setMorph] = useState(false);
  const transitions = usePopupMotion();
  function setMore(open: boolean) {
    setMorph(true);
    setMoreOpen(open);
  }
  // Resolve optional handlers together so the card doesn't resize after each native response.
  const [actions, setActions] = useState<{ term: string; apps: SelectionApp[]; canSpeak: boolean }>();
  const term = more && Platform.OS === 'ios' ? text.trim() : '';
  useEffect(() => {
    if (!more || actions?.term === term) return;
    let active = true;
    void Promise.all([
      selectionApps(term).catch(() => []),
      getAvailableVoicesAsync().then(voices => voices.length > 0).catch(() => false),
    ]).then(([apps, canSpeak]) => {
      if (active) setActions({ term, apps, canSpeak });
    });
    return () => { active = false; };
  }, [more, term, actions]);
  const [draftNote, setDraftNote] = useState(note);
  const [editingNote, setEditingNote] = useState(false);
  const noteInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [imeHeight, setImeHeight] = useState(0);
  useLayoutEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', e => setImeHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setImeHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const noteHeight = Platform.OS === 'android' && imeHeight > 0
    ? Math.max(1, Dimensions.get('screen').height - imeHeight - insets.bottom) : undefined;
  const compactNote = noteHeight !== undefined && noteHeight - insets.top < 260;
  const [dragging, setDragging] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const preparationFrame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(preparationFrame.current), []);
  function adjustRange() {
    setPreparing(true);
    preparationFrame.current = requestAnimationFrame(() => {
      preparationFrame.current = requestAnimationFrame(() => {
        onPickEdge('end');
        setPreparing(false);
      });
    });
  }
  const [lines, setLines] = useState<SelectionLine[]>([]);
  useLayoutEffect(() => {
    if (picking || editingNote) return;
    const layout = layoutRef.current;
    let frame: number | undefined;
    const measure = () => {
      frame = undefined;
      const next = layout.readLines?.() ?? [];
      // Native text layout can report the same lines on several consecutive frames.
      setLines(old => old.length === next.length && old.every((line, i) => {
        const row = next[i];
        return line.offset === row.offset && line.length === row.length && line.prefix === row.prefix &&
          line.width === row.width && line.height === row.height && line.x === row.x && line.y === row.y;
      }) ? old : next);
    };
    layout.onChange = () => { frame ??= requestAnimationFrame(measure); };
    measure();
    layout.onChange();
    return () => {
      layout.onChange = undefined;
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [layoutRef, width, height, picking, editingNote]);
  const glyphs = React.useMemo(() => Array.from(new Set(['n', '\u2003', ...lines.flatMap(line =>
    Array.from(chapter.slice(line.offset, line.offset + line.length)).filter(glyph => !/[\r\n]/.test(glyph)))])), [chapter, lines]);
  const [widths, setWidths] = useState(new Map<string, number>());
  const measured = React.useMemo(() => widths.size ? lines.map(line => measuredLine(line, chapter, widths)) : lines, [lines, widths, chapter]);
  const points = selectionEndpoints(measured, start, end);
  const [lens, setLens] = useState<{ offset: number; anchor: SelectionAnchor }>();
  const [showNote, setShowNote] = useState(() => !!anchor.openNote || get(SettingKeys.popupNotes));
  const [swapped, setSwapped] = useState(false);
  function drag(handle: RangeEdge, fixed: number, x: number, y: number) {
    let closest: SelectionLine | undefined;
    let distance = Infinity;
    for (const line of measured) {
      const dy = Math.abs(y - line.y - line.height / 2);
      if (dy < distance) { closest = line; distance = dy; }
    }
    if (closest) {
      const caret = caretOnLine(closest, x);
      const offset = Math.min(chapter.length - 1, Math.max(0, caret > fixed ? caret - 1 : caret));
      setLens({ offset, anchor: { x, y } });
      if (offset !== fixed) setSwapped(handle === 'start' ? offset > fixed : offset < fixed);
      onDragEdge(fixed, offset);
    }
  }
  const speech = usePassageSpeech(text);
  // Never start ZoomIn against a guessed window height. Read line geometry again
  // when the overlay has its bounds, before mounting the animated card.
  const [availableHeight, setAvailableHeight] = useState(0);
  const bottom = availableHeight - insets.bottom - 8;
  const minTop = insets.top + 8;
  // Keep the same edge pinned while changing menus or folding a long note.
  const above = Math.min(bottom, (points.start?.top ?? anchor.y) - 24);
  const below = Math.max(minTop, (points.end?.bottom ?? anchor.y) + 24);
  const roomAbove = above - minTop;
  const roomBelow = bottom - below;
  const pinAbove = roomAbove >= 222 || roomAbove > roomBelow;
  const room = pinAbove ? roomAbove : roomBelow;
  const placement = room < 184 ? { top: minTop, maxHeight: Math.max(1, bottom - minTop) }
    : pinAbove ? { bottom: availableHeight - above, maxHeight: roomAbove } : { top: below, maxHeight: roomBelow };
  const popupWidth = Math.min(more ? 208 : 322, width - insets.left - insets.right - 16);
  // Glyph advances arrive asynchronously. Refine the handles without moving the card.
  const center = anchor.x;
  const left = Math.max(insets.left + 8, Math.min(center - popupWidth / 2, width - insets.right - 8 - popupWidth));

  const cancel = () => { if (!busy) { Keyboard.dismiss(); setDraftNote(note); setEditingNote(false); } };
  const noteEditor = <ReaderOverlay inline={Platform.OS === 'android'} visible={editingNote} onClose={cancel} onShow={() => noteInput.current?.focus()}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        accessibilityViewIsModal className="flex-1 justify-center bg-black/55" style={{ maxHeight: noteHeight, paddingHorizontal: 24,
          paddingTop: insets.top, paddingBottom: noteHeight === undefined ? insets.bottom : 0 }}>
        <Pressable accessibilityLabel="Cancel note" onPress={cancel} style={StyleSheet.absoluteFill} />
        <Animated.View entering={transitions?.enter} className="w-full max-w-[480px] self-center rounded-xl border border-line bg-surface-2" style={{ maxHeight: '100%', padding: compactNote ? 6 : 16 }}>
          <ScrollView showsVerticalScrollIndicator={showScrollbar} keyboardShouldPersistTaps="handled" bounces={false}>
            <Text accessibilityRole="header" className="font-ui text-lg font-semibold text-tx">{t('Notes')}</Text>
            {!compactNote && <Text numberOfLines={2} className="mt-1 font-ui text-sm text-mu">{text.slice(0, 240)}</Text>}
            <TextInput ref={noteInput} autoFocus={Platform.OS === 'android'} disableFullscreenUI multiline editable={!busy} accessibilityLabel="Highlight note" placeholder={t('Write a note')}
              value={draftNote} onChangeText={setDraftNote} placeholderTextColor={colors.mu}
              style={{ minHeight: compactNote ? 40 : 56, maxHeight: 120, textAlignVertical: 'top' }} className="my-2 font-ui text-base text-tx" />
          </ScrollView>
            <View className="flex-row justify-end">
              <RippleButton accessibilityRole="button" disabled={busy} onPress={cancel} className="min-h-11 justify-center px-3">
                <Text className="font-ui text-mu">{t('Cancel')}</Text>
              </RippleButton>
              <RippleButton accessibilityRole="button" accessibilityLabel="Save note" disabled={busy} onPress={() => onSave(draftNote)}
                className="min-h-11 justify-center px-3">
                {busy ? <ActivityIndicator color={accent.hex} /> : <Text className="font-ui font-semibold text-accent">{t('Save')}</Text>}
              </RippleButton>
            </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </ReaderOverlay>;

  if (picking) return <ReaderOverlay inline visible onClose={() => onPickEdge()}>
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end', paddingBottom: insets.bottom + 6,
      paddingLeft: insets.left + 8, paddingRight: insets.right + 8 }]}>
      <View className="self-center max-w-[380px] rounded-xl border border-line bg-surface-2 px-3">
        <Text accessibilityLiveRegion="polite" className="font-ui text-tx text-center text-[14px] pt-2">
          {picking === 'start' ? 'Tap the first word or move the start by one character' : 'Tap the last word or move the end by one character'}
        </Text>
        <Text numberOfLines={2} className="text-center font-serif text-tx" ellipsizeMode={picking === 'start' ? 'tail' : 'head'}>
          {picking === 'start' ? text.slice(0, 200) : text.slice(-200)}
        </Text>
        <View className="flex-row">
          {([-1, 1] as const).map(direction => <Action key={direction}
            label={direction < 0 ? 'One earlier' : 'One later'} onPress={() => {
              const leading = picking === 'start';
              const moving = graphemeAt(chapter, leading ? start : end - 1);
              if (!moving) return;
              const offset = direction < 0 ? moving.start - 1 : moving.end;
              if (offset < 0 || offset >= chapter.length || (leading ? offset >= end : offset < start)) return;
              onDragEdge(leading ? end - 1 : start, offset);
            }} />)}
        </View>
        <View className="flex-row">
          <Action label={t('Start')} selected={picking === 'start'} onPress={() => onPickEdge('start')} />
          <Action label={t('End')} selected={picking === 'end'} onPress={() => onPickEdge('end')} />
          <Action label={t('Done')} onPress={() => onPickEdge()} />
        </View>
      </View>
    </View>
  </ReaderOverlay>;

  const noteHint = t(note ? 'Tap to edit note' : 'Tap to add note');
  const hideToolbar = dragging || scrolling || (lines.length > 0 && !lines.some(line => line.offset < end && line.offset + line.length > start));
  return (
    <>{noteEditor}<ReaderOverlay inline visible={!editingNote} onClose={more ? () => setMore(false) : onClose}>
        <View pointerEvents="box-none" className="flex-1" onLayout={e => {
          const visibleLines = layoutRef.current.readLines?.();
          if (visibleLines?.length) setLines(visibleLines);
          setAvailableHeight(e.nativeEvent.layout.height);
        }}>
          {more && <Pressable accessibilityLabel="Dismiss more actions" onPress={() => setMore(false)} style={StyleSheet.absoluteFill} />}
          <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
            style={{ position: 'absolute', width: 100, height: 1, opacity: 0, overflow: 'hidden' }}>
            <Text style={{ fontFamily, fontSize: 20 }} allowFontScaling={false} onTextLayout={e => {
              const rows = e.nativeEvent.lines;
              if (rows.length !== glyphs.length) return;
              // Bracket each glyph with a sentinel so trailing spaces have a measurable advance.
              const next = new Map(glyphs.map((glyph, i) => [glyph, Math.max(0, rows[i].width - rows[0].width * 2 / 3)]));
              setWidths(old => old.size === next.size && glyphs.every(g => old.get(g) === next.get(g)) ? old : next);
            }}>{glyphs.map(g => 'n' + g + 'n').join('\n')}</Text>
          </View>
          {dragging && lens && <SelectionMagnifier start={start} end={end} chapter={chapter} fontFamily={fontFamily} {...lens} />}
          {!scrolling && (['start', 'end'] as const).map(handle => {
            const edge = swapped ? (handle === 'start' ? 'end' : 'start') : handle;
            const point = points[edge];
            return point && <SelectionHandle key={handle} edge={edge} point={point} color={color}
              opposite={edge === 'start' ? end - 1 : start}
              onDrag={(pivot, x, y) => drag(handle, pivot, x, y)} onDragging={active => { setDragging(active); if (!active) setLens(undefined); }} />;
          })}
          {availableHeight > 0 && <Animated.View entering={transitions?.enter} layout={morph ? transitions?.layout : undefined} accessibilityViewIsModal={!hideToolbar} accessibilityElementsHidden={hideToolbar} importantForAccessibility={hideToolbar ? "no-hide-descendants" : "auto"} pointerEvents={busy || hideToolbar ? 'none' : 'auto'}
            className="absolute overflow-hidden rounded-xl border border-line bg-surface-2 shadow-lg"
            style={{ ...placement, left, opacity: hideToolbar ? 0 : 1, width: popupWidth,
              transformOrigin: [Math.max(0, Math.min(popupWidth, anchor.x - left)), pinAbove ? '100%' : '0%', 0],
              maxHeight: more ? Math.min(placement.maxHeight, 272) : placement.maxHeight }}>
            <Animated.View key={String(more)} entering={morph ? transitions?.reveal : undefined} style={{ flexShrink: 1 }}>
            {more && <View className="flex-row items-center border-b border-line">
              <IconPressable accessibilityRole="button" accessibilityLabel={t('Back')} onPress={() => setMore(false)}
                className="h-11 w-11 items-center justify-center"><Icon name="chevron-back" size={18} /></IconPressable>
              <Text className="font-ui text-tx font-semibold text-sm flex-1">{t('More')}</Text>
            </View>}
            <ScrollView showsVerticalScrollIndicator={showScrollbar} keyboardShouldPersistTaps="handled" bounces={false}>
              {more ? <View>
                <Action label={t('Select all')} onPress={() => { setMore(false); onSelectAll(); }} />
                {actions?.apps.map(app => <Action key={'className' in app ? app.kind + app.packageName + app.className : app.kind}
                  label={('actionLabel' in app && app.actionLabel) || app.label}
                  detail={'providerLabel' in app ? app.providerLabel : undefined} onPress={() => onAction(app)} />)}
                {actions?.canSpeak && <Action label={t(speech.speaking ? 'Stop reading' : 'Read aloud')} onPress={speech.toggle} />}
                <Action label={t('More apps')} onPress={() => onAction('share')} />
                {onRemove && <Action label={t('Remove highlight')} onPress={onRemove} />}
              </View> : <>
              <View className="flex-row items-center border-b border-line">
              <RippleButton accessibilityRole="button" accessibilityLabel="Adjust selected passage"
                disabled={preparing} onPress={adjustRange} className="min-h-11 flex-1 flex-row items-center gap-2 px-3">
                {preparing && <ActivityIndicator size="small" color={accent.hex} />}
                <Text accessibilityLiveRegion="polite" className="shrink font-ui text-[12px] font-semibold" style={{ color: accent.hex }}>{t(preparing ? 'Preparing…' : 'Adjust range')}</Text>
              </RippleButton>
                {!!note && <NoteDisclosure expanded={showNote} onPress={() => { setMorph(false); setShowNote(value => !value); }} />}
                <IconPressable accessibilityRole="button" accessibilityLabel="More selection actions" aria-expanded={more}
                  className="h-11 w-11 items-center justify-center" onPress={() => setMore(true)}>
                  <Icon name="ellipsis-vertical" size={20} tone="muted" />
                </IconPressable>
              </View>
              <View className="flex-row items-stretch">
                <Action label={t('Copy')} onPress={() => onAction('copy')} />
                <Action label={t('Share')} onPress={() => onAction('share')} />
                <Action label={t('Search')} onPress={() => onAction('search')} />
              </View>
              <View className="flex-row items-center border-t border-line">
                <ScrollView horizontal nestedScrollEnabled accessibilityLabel="Highlight color" keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
                  style={{ flex: 1 }} contentContainerStyle={{ alignItems: 'center' }}>
                  {onRemove && <IconPressable accessibilityRole="button" accessibilityLabel="Remove highlight" disabled={busy}
                    className="h-11 w-11 items-center justify-center" onPress={onRemove}>
                    <View className="h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: contrastText(color), borderWidth: 1.5, borderColor: color }}>
                      <Icon name="close" size={17} tone={color} />
                    </View>
                  </IconPressable>}
                  {COLORS.map(([name, swatch]) => (
                    <IconPressable key={swatch} accessibilityRole="radio" accessibilityLabel={name + ' highlight'}
                      aria-checked={color === swatch} onPress={() => onColor(swatch)}
                      className="h-11 w-11 items-center justify-center">
                      <View className="h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: swatch }}>
                        {color === swatch && <Icon name="checkmark" size={16} tone={contrastText(swatch)} />}
                      </View>
                    </IconPressable>
                  ))}
                </ScrollView>
                <IconPressable accessibilityRole="switch" accessibilityLabel="Underline" aria-checked={underline}
                  onPress={onUnderline} className="h-11 w-11 items-center justify-center border-l border-line">
                  <Text className="font-ui text-[18px] font-semibold" style={{ color: underline ? color : colors.mu }}>U</Text>
                  <View style={{ height: underline ? 3 : 1, width: 18, backgroundColor: underline ? color : colors.mu }} />
                </IconPressable>
              </View>
              <View className="flex-row items-stretch border-t border-line">
                <RippleButton accessibilityRole="button" accessibilityLabel={note && showNote ? t('Edit note') + ', ' + note : noteHint}
                  onPress={() => setEditingNote(true)} className="min-h-11 flex-1 justify-center px-3">
                  {!!note && <SlideReveal expanded={showNote}>
                    <Text className="my-2 rounded-lg border-l-2 p-2"
                      style={[passageStyle, { backgroundColor: pageColor, borderLeftColor: color }]}>{note}</Text>
                  </SlideReveal>}
                  {(!note || !showNote) && <Text className="font-ui text-mu text-[14px]">{noteHint}</Text>}
                </RippleButton>
                <RippleButton accessibilityRole="button" accessibilityLabel="Save highlight" disabled={busy}
                  className="min-h-11 justify-center px-4" onPress={() => onSave(note)}>
                  {busy ? <ActivityIndicator size="small" color={accent.hex} /> :
                    <Text className="font-ui font-semibold text-[14px]" style={{ color: accent.hex }}>{t('Save')}</Text>}
                </RippleButton>
              </View>
              </>}
            </ScrollView>
            </Animated.View>
          </Animated.View>}
        </View>
    </ReaderOverlay></>
  );
}

function SelectionHandle({ edge, point, color, opposite, onDrag, onDragging }: {
  edge: RangeEdge; point: { x: number; top: number; bottom: number }; color: string;
  opposite: number; onDrag(pivot: number, x: number, y: number): void; onDragging(active: boolean): void;
}) {
  const leading = edge === 'start';
  const targetTop = leading ? point.top - 33 : point.bottom - 11;
  const finger = useSharedValue<{ left: number; top: number } | null>(null);
  const origin = useSharedValue({ x: 0, y: 0, top: 0, pivot: 0 });
  const pending = useRef<{ pivot: number; x: number; y: number } | null>(null);
  const frame = useRef<number | undefined>(undefined);
  useEffect(() => () => { if (frame.current !== undefined) cancelAnimationFrame(frame.current); }, []);
  function flush() {
    frame.current = undefined;
    const next = pending.current;
    pending.current = null;
    if (next) onDrag(next.pivot, next.x, next.y);
  }
  function move(pivot: number, x: number, y: number) {
    pending.current = { pivot, x, y };
    frame.current ??= requestAnimationFrame(flush);
  }
  function finish(pivot: number, x: number, y: number, canceled: boolean) {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;
    pending.current = null;
    if (!canceled) onDrag(pivot, x, y);
    onDragging(false);
  }
  const pan = usePanGesture({
    minDistance: 1, maxPointers: 1, shouldCancelWhenOutside: false,
    onActivate: () => {
      'worklet';
      origin.value = { x: point.x, y: (point.top + point.bottom) / 2, top: targetTop, pivot: opposite };
      scheduleOnRN(onDragging, true);
    },
    onUpdate: e => {
      'worklet';
      const x = origin.value.x + e.translationX;
      finger.value = { left: x - 22, top: origin.value.top + e.translationY };
      scheduleOnRN(move, origin.value.pivot, x, origin.value.y + e.translationY);
    },
    onDeactivate: e => {
      'worklet';
      finger.value = null;
      scheduleOnRN(finish, origin.value.pivot, origin.value.x + e.translationX, origin.value.y + e.translationY, e.canceled);
    },
  });
  const position = useAnimatedStyle(() => finger.value ?? { left: point.x - 22, top: targetTop });
  return <GestureDetector gesture={pan}><Animated.View accessible={false} testID={'selection-handle-' + edge}
    style={[{ position: 'absolute', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, position]}>
    <View pointerEvents="none" style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: color,
      transform: [{ translateX: leading ? -4 : 4 }], ...(leading ? { borderBottomRightRadius: 0 } : { borderTopLeftRadius: 0 }) }} />
  </Animated.View></GestureDetector>;
}

function Action({ label, detail, onPress, selected }: { label: string; detail?: string; onPress(): void; selected?: boolean }) {
  return <RippleButton accessibilityRole="button" accessibilityLabel={detail ? label + ', ' + detail : label}
    aria-selected={selected} onPress={onPress}
    className="min-h-11 grow shrink items-center justify-center px-2 py-2">
    <Text className={`font-ui text-center text-[13px] ${selected ? 'text-accent font-semibold' : 'text-tx'}`}>{label}</Text>
    {!!detail && <Text className="font-ui text-center text-xs text-mu">{detail}</Text>}
  </RippleButton>;
}
