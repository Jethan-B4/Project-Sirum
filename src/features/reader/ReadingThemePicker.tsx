import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ThemePalettes } from '@/theme/palette';
import { ColorChannels } from './ColorChannels';
import { resolvePageColors } from './themeColor';
import { BottomSheet } from '@/components/ui/sheet';
import { Icon } from '@/components/ui/icon';
import { PrimaryButton, SectionLabel } from '@/components/ui/controls';
import { contrastText } from '@/lib/color';
import type { ReadingStyle } from '@/lib/settingsKeys';
import { useAppTheme } from '@/theme/ThemeProvider';

type PageColors = Pick<ReadingStyle, 'bg' | 'tx'>;
type Preset = readonly [name: string, background: string, text: string];
const readerPresets: readonly Preset[] = [
  ['Paper', '#ffffff', '#1a1a1a'], ['Slate', '#2b2b2e', '#e0e0e0'],
  ['Black', '#000000', '#e6e6e6'], ['Sepia', '#f1e4c3', '#4a3a22'],
];
export const defaultPresets: readonly Preset[] = [
  ['Light', '#fafafa', '#1a1a1a'], ['Dark', '#121212', '#e6e6e6'],
  readerPresets[2], ['Sepia', '#f4ecd8', '#4a3a22'],
];

function ColorEditor({ initial, onApply, onClose }: {
  initial: PageColors; onApply(colors: PageColors): void; onClose(): void;
}) {
  const { colors, accent, name } = useAppTheme();
  const [draft, setDraft] = useState<PageColors>(initial);
  const [target, setTarget] = useState<keyof PageColors>('bg');
  const [valid, setValid] = useState(true);
  const [dragging, setDragging] = useState(false);
  const preview = resolvePageColors(draft, ThemePalettes[name].bg);
  return <BottomSheet visible avoidKeyboard scrollEnabled={!dragging} onClose={onClose} title="Customize reading theme" footer={
    <View className="flex-row flex-wrap items-center justify-end gap-x-3 gap-y-2 px-4 pt-3 pb-1 border-t border-line">
      <PrimaryButton ghost label="Cancel" onPress={onClose} />
      <PrimaryButton disabled={!valid} label="Apply colors" onPress={() => { onApply(draft); onClose(); }} />
    </View>}>
    <View className="my-3 rounded-xl border border-line p-4" style={{ backgroundColor: preview.bg }}>
      <Text style={{ fontFamily: 'serif', fontSize: 20, color: preview.tx }}>A page from your book</Text>
    </View>
    <View className="flex-row gap-2">
      {([['bg', 'Page'], ['tx', 'Text']] as const).map(([key, label]) => (
        <Pressable key={key} accessibilityRole="radio" disabled={!valid && target !== key} accessibilityState={{ checked: target === key, disabled: !valid && target !== key }}
          onPress={() => { if (target !== key) { setTarget(key); setValid(true); } }} className="flex-1 min-h-11 flex-row gap-2 items-center justify-center rounded-xl border"
          style={{ borderColor: target === key ? accent.hex : colors.ln }}>
          <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: draft[key], borderWidth: 1, borderColor: colors.mu }} />
          <Text className="font-ui text-tx">{label}</Text>
        </Pressable>
      ))}
    </View>
    <ColorChannels key={target} color={draft[target]} onColor={color => setDraft(pair => ({ ...pair, [target]: color }))}
      onValid={setValid} onDrag={setDragging} />
  </BottomSheet>;
}

export function ReadingThemePicker({ value, onChange, presets = readerPresets }: {
  value: PageColors; onChange(colors: PageColors): void; presets?: readonly Preset[];
}) {
  const { colors, accent, name } = useAppTheme();
  const [editing, setEditing] = useState(false);
  const preview = resolvePageColors(value, ThemePalettes[name].bg);
  const active = presets.find(([, bg, tx]) => value.bg.toLowerCase() === bg && value.tx.toLowerCase() === tx);
  return <>
    <SectionLabel>Theme</SectionLabel>
    <View className="flex-row flex-wrap items-center">
      {presets.map(([name, bg, tx]) => (
        <Pressable key={name} accessibilityRole="radio" accessibilityLabel={name + ' theme'}
          accessibilityState={{ checked: active?.[0] === name }} onPress={() => onChange({ bg, tx })}
          className="w-12 h-12 items-center justify-center">
          <View style={{ backgroundColor: bg, borderColor: colors.mu, borderWidth: 1, borderRadius: 18,
            width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
            {active?.[0] === name && <Icon name="checkmark" size={20} tone={tx} />}
          </View>
        </Pressable>
      ))}
      <Pressable accessibilityRole="button" accessibilityLabel="Customize reading theme" accessibilityState={{ selected: !active }}
        className="w-12 h-12 items-center justify-center" onPress={() => setEditing(true)}>
        <View className="w-9 h-9 rounded-full items-center justify-center" style={!active && {
          backgroundColor: preview.bg, borderWidth: 2, borderColor: accent.hex }}>
          <Icon name="ellipsis-horizontal" size={21} tone={active ? colors.tx : contrastText(preview.bg)} />
        </View>
      </Pressable>
    </View>
    {editing && <ColorEditor initial={{ bg: value.bg, tx: value.tx }} onApply={onChange} onClose={() => setEditing(false)} />}
  </>;
}
