import { ThemedScrollView as ScrollView } from '@/components/ui/ThemedScrollView';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BrightnessControl } from './BrightnessControl';
import { ReaderOptionsPopup } from './ReaderOptionsPopup';
import { Icon, IconButton } from '@/components/ui/icon';
import { pressFeedback } from '@/components/ui/press-feedback';
import { SectionDivider, SectionLabel, SegmentedControl } from '@/components/ui/controls';
import { useAppTheme } from '@/theme/ThemeProvider';
import { ReadingThemePicker } from './ReadingThemePicker';
import { type BrightnessPreference, SettingKeys, type ReadingStyle } from '@/lib/settingsKeys';
import { useScrollIndicator, useSettings } from '@/features/settings/SettingsProvider';
import { DividerControl, FontChoice, LineHeightControl, ParagraphControls, TEXT_SIZE_STEP, WEIGHTS } from './ReadingStyleEditor';

const FLOWS = [
  ['auto', 'Auto', 'phone-portrait-outline'], ['paged', 'Paged', 'book-outline'], ['scrolled', 'Scrolled', 'reorder-three-outline'], ['continuous', 'Continuous', 'swap-vertical-outline'],
] as const;
type Page = 'main' | 'type' | 'layout';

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

export function DisplayPopup({ visible, toolbarHeight, onClose, style, paged, bookFont, hasOverride, headingDetected, onResetBook, brightness, devicePercent, onBrightness, onPatch }: {
  visible: boolean; toolbarHeight: number; onClose(): void; style: ReadingStyle; paged: boolean; bookFont: string; hasOverride: boolean; headingDetected: boolean;
  onResetBook(): void; brightness: BrightnessPreference; devicePercent: number | null; onBrightness(value: BrightnessPreference): void; onPatch(patch: Partial<ReadingStyle>): void;
}) {
  const showScrollbar = useScrollIndicator('reader');
  const [page, setPage] = useState<Page>('main');
  const { accent, colors } = useAppTheme();
  const { get, set } = useSettings();
  const progressKey = paged ? SettingKeys.pageScope : SettingKeys.readerPercentageMode;
  const title = { main: 'Reading style', type: 'Typography', layout: 'Layout' }[page];
  function close() { setPage('main'); onClose(); }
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
          <View className="flex-row pb-1 border-b border-line">
            {FLOWS.map(([flow, name, icon]) => {
              const selected = style.flow === flow;
              return <Pressable key={flow} accessibilityRole="radio" aria-checked={selected} accessibilityLabel={name + ' reading flow'}
                onPress={() => onPatch({ flow })} className={`flex-1 items-center py-2 ${pressFeedback}`}>
                <Icon name={icon} size={22} tone={selected ? 'accent' : 'muted'} />
                <Text className="mt-1 font-ui text-xs" style={{ color: selected ? accent.hex : colors.mu }}>{name}</Text>
              </Pressable>;
            })}
          </View>
          <BrightnessControl preference={brightness} devicePercent={devicePercent} onChange={onBrightness} />
          <ReadingThemePicker value={style} onChange={onPatch} />
          <StepRow label="Text size" value={style.size + '%'} atMin={style.size <= 60} atMax={style.size >= 200}
            onStep={d => onPatch({ size: Math.min(200, Math.max(60, style.size + TEXT_SIZE_STEP * d)) })} />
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
          <FontChoice value={style.fam} bookFont={bookFont} onChange={fam => onPatch({ fam })} />
          <SectionLabel>Weight</SectionLabel>
          <SegmentedControl options={WEIGHTS} value={style.wt} onChange={wt => onPatch({ wt })} />
          <LineHeightControl style={style} onChange={onPatch} />
        </>}
        {page === 'layout' && <>
          <SectionDivider>Paragraphs</SectionDivider>
          <ParagraphControls style={style} onChange={onPatch} />
          {headingDetected && <>
            <SectionDivider>Chapter headings</SectionDivider>
            <SectionLabel>Alignment</SectionLabel>
            <SegmentedControl options={[['publisher','Publisher'],['left','Left'],['center','Center'],['right','Right']]}
              value={style.headingAlign} onChange={headingAlign => onPatch({ headingAlign })} />
            <DividerControl style={style} onChange={onPatch} />
          </>}
          <SectionDivider>Progress bar (all books)</SectionDivider>
          <SegmentedControl options={[['book','Whole book'],['chapter','Current chapter']]} value={get(progressKey)}
            onChange={v => set(progressKey,v)} />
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
