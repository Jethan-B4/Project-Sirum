import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { ReaderOptionsPopup } from './ReaderOptionsPopup';
import { Icon, IconButton } from '@/components/ui/icon';
import { pressFeedback } from '@/components/ui/press-feedback';
import { ColorSwatches, SectionLabel, SegmentedControl } from '@/components/ui/controls';
import { useAppTheme } from '@/theme/ThemeProvider';
import { contrastText } from '@/lib/color';
import { SettingKeys, type ReadingStyle } from '@/lib/settingsKeys';
import { useScrollIndicator, useSettings } from '@/features/settings/SettingsProvider';
import { BG_SWATCHES, FAMILIES, ParagraphIndentControl, TX_SWATCHES, WEIGHTS } from './ReadingStyleEditor';

const THEMES = [
  ['Paper', '#ffffff', '#1a1a1a'], ['Slate', '#2b2b2e', '#e0e0e0'],
  ['Black', '#000000', '#e6e6e6'], ['Sepia', '#f1e4c3', '#4a3a22'],
] as const;
const FLOWS = [
  ['auto', 'Auto', 'phone-portrait-outline'], ['paged', 'Paged', 'book-outline'], ['scrolled', 'Scrolled', 'reorder-three-outline'],
] as const;
type Page = 'main' | 'type' | 'colors' | 'layout';

function StepRow({ label, value, atMin, atMax, onStep }: {
  label: string; value: string; atMin: boolean; atMax: boolean; onStep(direction: number): void;
}) {
  return <View className="flex-row items-center min-h-11">
    <View className="flex-1">
      <Text className="font-ui text-tx text-[14px] font-medium">{label}</Text>
      <Text className="font-ui text-mu text-xs">{value}</Text>
    </View>
    {([-1, 1] as const).map(step => {
      const disabled = step < 0 ? atMin : atMax;
      return <Pressable key={step} accessibilityRole="button" accessibilityLabel={(step < 0 ? 'Decrease ' : 'Increase ') + label.toLowerCase()}
        disabled={disabled} accessibilityState={{ disabled }} onPress={() => onStep(step)}
        className={`w-11 h-11 items-center justify-center ${disabled ? 'opacity-30' : ''} ${pressFeedback}`}>
        <Icon name={step < 0 ? 'remove' : 'add'} size={20} />
      </Pressable>;
    })}
  </View>;
}

export function DisplayPopup({ visible, toolbarHeight, onClose, style, hasOverride, headingDetected, onResetBook, brightness, onBrightness, onPatch }: {
  visible: boolean; toolbarHeight: number; onClose(): void; style: ReadingStyle; hasOverride: boolean; headingDetected: boolean;
  onResetBook(): void; brightness: number; onBrightness(value: number): void; onPatch(patch: Partial<ReadingStyle>): void;
}) {
  const showScrollbar = useScrollIndicator('reader');
  const [page, setPage] = useState<Page>('main');
  const [dragBrightness, setDragBrightness] = useState<number | null>(null);
  const { accent, colors } = useAppTheme();
  const { get, set } = useSettings();
  const title = { main: 'Reading style', type: 'Typography', colors: 'Page colors', layout: 'Layout' }[page];
  const activeTheme = THEMES.find(([, bg, tx]) => bg === style.bg.toLowerCase() && tx === style.tx.toLowerCase());
  function close() { setPage('main'); setDragBrightness(null); onClose(); }
  return (
    <ReaderOptionsPopup visible={visible} onClose={close} toolbarHeight={toolbarHeight} wide>
      <View className="flex-row items-center border-b border-line px-3">
        {page !== 'main' && <IconButton icon="chevron-back" label="Back to reading style" onPress={() => setPage('main')} />}
        <Text accessibilityRole="header" className="flex-1 font-ui text-tx font-semibold text-base">{title}</Text>
        <IconButton icon="close" label="Close reading style" onPress={close} />
      </View>
      <ScrollView showsVerticalScrollIndicator={showScrollbar} key={page} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1 }}
        contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 8 }}>
        {page === 'main' && <>
          <Text className="text-center font-ui text-mu text-xs mb-1">Reading flow</Text>
          <View className="flex-row rounded-xl bg-bg p-1">
            {FLOWS.map(([flow, name, icon]) => {
              const selected = style.flow === flow;
              return <Pressable key={flow} accessibilityRole="radio" aria-checked={selected} accessibilityLabel={name + ' reading flow'}
                onPress={() => onPatch({ flow })} className={`flex-1 items-center py-2 rounded-lg ${pressFeedback}`}
                style={{ backgroundColor: selected ? colors.sf2 : 'transparent' }}>
                <Icon name={icon} size={22} tone={selected ? 'accent' : 'muted'} />
                <Text className="mt-1 font-ui text-xs" style={{ color: selected ? accent.hex : colors.mu }}>{name}</Text>
              </Pressable>;
            })}
          </View>
          <View className="flex-row items-center h-11 border-b border-line">
            <Icon name="sunny-outline" size={16} tone="muted" />
            <Slider accessibilityLabel="Screen brightness" style={{ flex: 1, height: 42 }} minimumValue={20} maximumValue={100}
              step={5} value={brightness} minimumTrackTintColor={accent.hex} maximumTrackTintColor={colors.ln} thumbTintColor={accent.hex}
              onValueChange={setDragBrightness} onSlidingComplete={v => { setDragBrightness(null); onBrightness(v); }} />
            <Text className="font-ui text-mu text-xs">{dragBrightness ?? brightness}%</Text>
          </View>
          <View className="flex-row items-center flex-wrap py-1">
            <Text className="flex-1 font-ui text-tx text-[14px] font-medium">Theme</Text>
            {THEMES.map(([name, bg, tx]) => {
              const selected = activeTheme?.[0] === name;
              return <Pressable key={name} accessibilityRole="radio" accessibilityLabel={name + ' theme'} aria-checked={selected}
                onPress={() => onPatch({ bg, tx })} className={`h-11 w-10 items-center justify-center ${pressFeedback}`}>
                <View className="w-7 h-7 rounded-full items-center justify-center" style={{ backgroundColor: bg, borderWidth: 1, borderColor: colors.mu }}>
                  {selected && <Icon name="checkmark" size={16} tone={tx} />}
                </View>
              </Pressable>;
            })}
            <Pressable accessibilityRole="button" accessibilityLabel="Custom page colors" accessibilityState={{ selected: !activeTheme }}
              onPress={() => setPage('colors')} className={`h-11 w-11 items-center justify-center ${pressFeedback}`}>
              <View className="h-7 w-7 items-center justify-center rounded-full"
                style={!activeTheme && { backgroundColor: style.bg, borderColor: accent.hex, borderWidth: 2 }}>
                <Icon name="ellipsis-horizontal" size={18} tone={activeTheme ? 'default' : style.tx} />
              </View>
            </Pressable>
          </View>
          <StepRow label="Text size" value={style.size + '%'} atMin={style.size <= 60} atMax={style.size >= 200}
            onStep={d => onPatch({ size: Math.min(200, Math.max(60, style.size + 10 * d)) })} />
          <View className="flex-row items-center">
            <Text className="flex-1 font-ui text-tx text-[14px] font-medium">Text alignment</Text>
            {(['left','justify'] as const).map(align => <Pressable key={align} accessibilityRole="radio" aria-checked={style.align === align}
              accessibilityLabel={align === 'left' ? 'Align left' : 'Justify text'} onPress={() => onPatch({ align })}
              className={`h-11 w-11 items-center justify-center ${pressFeedback}`}>
              <View style={{ width: 20, gap: 3 }}>
                {[20, 13, 20, 16].map((line, i) => <View key={i} style={{ height: 2, width: align === 'left' ? line : 20,
                  backgroundColor: align === style.align ? accent.hex : colors.mu }} />)}
              </View>
            </Pressable>)}
          </View>
          <StepRow label="Side margins" value={style.mar + '%'} atMin={style.mar <= 0} atMax={style.mar >= 10}
            onStep={d => onPatch({ mar: Math.max(0, Math.min(10, style.mar + d)) })} />
          <View className="flex-row border-t border-line mt-1">
            {([['type','Typography','text-outline'], ['layout','Layout','options-outline']] as const).map(([next, label, icon]) =>
              <Pressable key={next} accessibilityRole="button" onPress={() => setPage(next)}
                className={`flex-1 min-h-11 flex-row gap-2 items-center justify-center ${pressFeedback}`}>
                <Icon name={icon} size={16} tone="muted" /><Text className="font-ui text-tx text-[13px]">{label}</Text>
              </Pressable>)}
          </View>
        </>}
        {page === 'type' && <>
          <SectionLabel>Typeface</SectionLabel>
          <SegmentedControl options={FAMILIES} value={style.fam} onChange={fam => onPatch({ fam })} />
          <SectionLabel>Weight</SectionLabel>
          <SegmentedControl options={WEIGHTS} value={style.wt} onChange={wt => onPatch({ wt })} />
          <StepRow label="Line height" value={style.lh.toFixed(1) + '×'} atMin={style.lh <= 1.2} atMax={style.lh >= 2.2}
            onStep={d => onPatch({ lh: Math.max(1.2, Math.min(2.2, Math.round((style.lh + d * 0.1) * 10) / 10)) })} />
        </>}
        {page === 'colors' && <>
          <ColorSwatches label="Background" value={style.bg} options={BG_SWATCHES} onChange={bg => onPatch({ bg, tx: contrastText(bg) })} />
          <ColorSwatches label="Text" value={style.tx} options={TX_SWATCHES} onChange={tx => onPatch({ tx })} />
        </>}
        {page === 'layout' && <>
          <ParagraphIndentControl style={style} onChange={onPatch} />
          {headingDetected && <>
            <SectionLabel>Chapter heading alignment</SectionLabel>
            <SegmentedControl options={[['publisher','Publisher'],['left','Left'],['center','Center'],['right','Right']]}
              value={style.headingAlign} onChange={headingAlign => onPatch({ headingAlign })} />
            <SectionLabel>Chapter heading underline</SectionLabel>
            <SegmentedControl options={[['publisher','Publisher'],['on','On'],['off','Off']]}
              value={style.headingUnderline} onChange={headingUnderline => onPatch({ headingUnderline })} />
          </>}
          <SectionLabel>Progress bar (all books)</SectionLabel>
          <SegmentedControl options={[['book','Whole book'],['chapter','Current chapter']]} value={get(SettingKeys.readerPercentageMode)}
            onChange={v => set(SettingKeys.readerPercentageMode,v)} />
        </>}
      </ScrollView>
      <View className="border-t border-line px-2">
        <Pressable accessibilityRole="button" disabled={!hasOverride} accessibilityState={{ disabled: !hasOverride }} onPress={onResetBook}
          className={`min-h-11 flex-row items-center gap-2 px-2 self-start ${hasOverride ? '' : 'opacity-50'} ${pressFeedback}`}>
          <Icon name="refresh-outline" size={16} tone="muted" /><Text className="font-ui text-mu text-[13px]">Reset Book Styling</Text>
        </Pressable>
      </View>
    </ReaderOptionsPopup>
  );
}
