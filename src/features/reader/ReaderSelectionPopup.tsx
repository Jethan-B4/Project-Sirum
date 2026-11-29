import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/ui/icon';
import { pressFeedback } from '@/components/ui/press-feedback';
import { useAppTheme } from '@/theme/ThemeProvider';
import { contrastText } from '@/lib/color';
import { ReaderOverlay } from './ReaderOverlay';
import type { RangeEdge, SelectionAnchor } from './textSelection';
import { usePassageSpeech } from './usePassageSpeech';

const COLORS = [
  ['Yellow', '#f4e88b'], ['Green', '#c8ef9b'], ['Mint', '#70d5b1'],
  ['Blue', '#83c4ed'], ['Pink', '#ef8e91'], ['Purple', '#c2a0ef'],
] as const;
export type SelectionAction = 'copy' | 'share' | 'search' | 'ask' | 'reddit' | 'dictionary' | 'apps';

export function ReaderSelectionPopup({
  text, anchor, color, underline, note, picking, busy, onClose, onSelectAll, onAction, onColor, onUnderline, onPickEdge, onRemove, onSave,
}: {
  text: string;
  anchor: SelectionAnchor;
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
  const insets = useSafeAreaInsets();
  const { accent, colors } = useAppTheme();
  const { height, width } = useWindowDimensions();
  const [more, setMore] = useState(false);
  const [draftNote, setDraftNote] = useState(note);
  const speech = usePassageSpeech(text);
  const [popupHeight, setPopupHeight] = useState(160);
  const [availableHeight, setAvailableHeight] = useState(height);
  const bottom = availableHeight - insets.bottom - 8;
  const minTop = insets.top + 8;
  const fitsBelow = anchor.y + 10 + popupHeight <= bottom;
  const top = Math.max(minTop, Math.min(fitsBelow ? anchor.y + 10 : anchor.y - popupHeight - 10, bottom - popupHeight));
  const popupWidth = Math.min(more ? 210 : 350, width - insets.left - insets.right - 16);
  const left = Math.max(insets.left + 8, Math.min(anchor.x - popupWidth / 2, width - insets.right - 8 - popupWidth));

  if (picking) return <ReaderOverlay inline visible onClose={() => onPickEdge()}>
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end', paddingBottom: insets.bottom + 6,
      paddingLeft: insets.left + 8, paddingRight: insets.right + 8 }]}>
      <View className="self-center max-w-[380px] rounded-xl border border-line bg-surface-2 px-3">
        <Text accessibilityLiveRegion="polite" className="font-ui text-tx text-center text-[14px] pt-2">
          {picking === 'start' ? 'Tap the first word of the passage' : 'Tap the last word of the passage'}
        </Text>
        <View className="flex-row">
          <Action label="Start" selected={picking === 'start'} onPress={() => onPickEdge('start')} />
          <Action label="End" selected={picking === 'end'} onPress={() => onPickEdge('end')} />
          <Action label="Done" onPress={() => onPickEdge()} />
        </View>
      </View>
    </View>
  </ReaderOverlay>;

  return (
    <ReaderOverlay inline visible onClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View className="flex-1" onLayout={e => setAvailableHeight(e.nativeEvent.layout.height)}>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss selection actions" onPress={onClose}
            style={StyleSheet.absoluteFill} />
          <View accessibilityViewIsModal pointerEvents={busy ? 'none' : 'auto'}
            onLayout={e => setPopupHeight(e.nativeEvent.layout.height)}
            className="absolute overflow-hidden rounded-xl border border-line bg-surface-2 shadow-lg"
            style={{ top, left, width: popupWidth, maxHeight: Math.max(1, bottom - minTop) }}>
            <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
              {more ? <View className="px-2 py-1">
                <Action label="Select all" onPress={() => { setMore(false); onSelectAll(); }} />
                <Action label="Ask Gemini" onPress={() => onAction('ask')} />
                <Action label={speech.speaking ? 'Stop reading' : 'Read aloud'} onPress={speech.toggle} />
                <Action label="Reddit search" onPress={() => onAction('reddit')} />
                <Action label="Dictionary" onPress={() => onAction('dictionary')} />
                <Action label="More apps" onPress={() => onAction('apps')} />
                {onRemove && <Action label="Remove highlight" onPress={onRemove} />}
                <Action label="Back" onPress={() => setMore(false)} />
              </View> : <>
              <Pressable accessibilityRole="button" accessibilityLabel="Adjust selected passage"
                onPress={() => onPickEdge('end')} className={`min-h-9 flex-row items-center gap-2 px-3 border-b border-line ${pressFeedback}`}>
                <Text numberOfLines={1} className="flex-1 font-ui text-mu text-[13px]">{text.length <= 120 ? text : text.slice(0, 120) + '…'}</Text>
                <Text className="font-ui text-[12px] font-semibold" style={{ color: accent.hex }}>Adjust range</Text>
              </Pressable>
              <View className="flex-row items-center px-1">
                <Action label="Copy" onPress={() => onAction('copy')} />
                <Action label="Share" onPress={() => onAction('share')} />
                <Action label="Search" onPress={() => onAction('search')} />
                <Pressable accessibilityRole="button" accessibilityLabel="More selection actions" aria-expanded={more}
                  className={`min-h-11 px-3 justify-center ${pressFeedback}`} onPress={() => setMore(value => !value)}>
                  <Icon name="ellipsis-vertical" size={20} tone="muted" />
                </Pressable>
              </View>
              <View className="flex-row items-center border-t border-line px-1">
                <ScrollView horizontal accessibilityRole="radiogroup" accessibilityLabel="Highlight color" keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-around' }}>
                  {COLORS.map(([name, swatch]) => (
                    <Pressable key={swatch} accessibilityRole="radio" accessibilityLabel={name + ' highlight'}
                      aria-checked={color === swatch} onPress={() => onColor(swatch)}
                      className={`h-11 w-11 items-center justify-center ${pressFeedback}`}>
                      <View className="h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: swatch }}>
                        {color === swatch && <Icon name="checkmark" size={16} tone={contrastText(swatch)} />}
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
                <Pressable accessibilityRole="switch" accessibilityLabel="Underline" aria-checked={underline}
                  onPress={onUnderline} className={`h-11 w-11 items-center justify-center border-l border-line ${underline ? 'bg-bg' : ''} ${pressFeedback}`}>
                  <Text className="font-ui text-[18px] font-semibold" style={{ color: underline ? colors.tx : colors.mu,
                    textDecorationLine: 'underline', textDecorationColor: underline ? color : colors.mu }}>U</Text>
                </Pressable>
              </View>
              <View className="flex-row items-center border-t border-line px-3">
                <TextInput value={draftNote} onChangeText={setDraftNote} accessibilityLabel="Highlight note" placeholder="Tap to add a note"
                  placeholderTextColor={colors.mu} multiline style={{ maxHeight: 76 }} className="min-h-11 flex-1 font-ui text-tx text-[14px] py-2" />
                <Pressable accessibilityRole="button" accessibilityLabel="Save highlight" disabled={busy}
                  className={`ml-2 min-h-11 justify-center px-2 ${pressFeedback}`} onPress={() => onSave(draftNote)}>
                  <Text className="font-ui font-semibold text-[14px]" style={{ color: accent.hex }}>{busy ? 'Saving…' : 'Save'}</Text>
                </Pressable>
              </View>
              </>}
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </ReaderOverlay>
  );
}

function Action({ label, onPress, selected }: { label: string; onPress(): void; selected?: boolean }) {
  return <Pressable accessibilityRole="button" aria-selected={selected} onPress={onPress}
    className={`min-h-11 grow items-center justify-center px-2 ${pressFeedback}`}>
    <Text className={`font-ui text-[13px] ${selected ? 'text-accent font-semibold' : 'text-tx'}`}>{label}</Text>
  </Pressable>;
}
