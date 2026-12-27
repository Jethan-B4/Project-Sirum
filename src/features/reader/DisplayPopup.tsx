import { RippleButton } from '@/components/ui/RippleButton';
import { useTranslate } from '@/features/settings/useTranslate';
import { ThemedScrollView as ScrollView } from '@/components/ui/ThemedScrollView';
import React, { useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { BrightnessControl } from './BrightnessControl';
import { ReaderOptionsPopup } from './ReaderOptionsPopup';
import { Icon, IconButton, IconPressable } from '@/components/ui/icon';
import { OptionGroup, SectionDivider, SectionLabel, SegmentedControl } from '@/components/ui/controls';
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
  const t = useTranslate();
  return <View className="flex-row items-center min-h-12">
    <View className="flex-1">
      <Text className="font-ui text-tx text-[14px] font-medium">{t(label)}</Text>
      <Text className="font-ui text-mu text-xs">{value}</Text>
    </View>
    {([-1, 1] as const).map(step => {
      const disabled = step < 0 ? atMin : atMax;
      return <IconPressable key={step} accessibilityRole="button" accessibilityLabel={(step < 0 ? 'Decrease ' : 'Increase ') + label.toLowerCase()}
        disabled={disabled} accessibilityState={{ disabled }} onPress={() => onStep(step)}
        className={`w-12 h-12 items-center justify-center ${disabled ? 'opacity-30' : ''}`}>
        <Icon name={step < 0 ? 'remove' : 'add'} size={20} />
      </IconPressable>;
    })}
  </View>;
}

export function DisplayPopup({ pdf, visible, toolbarHeight, onClose, style, paged, bookFont, hasOverride, headingDetected, onResetBook, brightness, devicePercent, onBrightness, onPatch }: {
  pdf?: 'available' | 'empty' | 'unsupported';
  visible: boolean; toolbarHeight: number; onClose(): void; style: ReadingStyle; paged: boolean; bookFont: string; hasOverride: boolean; headingDetected: boolean;
  onResetBook(): void; brightness: BrightnessPreference; devicePercent: number | null; onBrightness(value: BrightnessPreference): void; onPatch(patch: Partial<ReadingStyle>): void;
}) {
  const t = useTranslate();
  const { width, fontScale } = useWindowDimensions();
  const available = Math.min(width - 24, 288) - 22;
  const flowColumns = FLOWS.some(([, name]) => t(name).length * 6.5 * fontScale > available / 4) ? 2 : 4;
  const stackLinks = Math.max(t('Typography').length, t('Layout').length) * 7.2 * fontScale + 30 > available / 2;
  const showScrollbar = useScrollIndicator('reader');
  const [page, setPage] = useState<Page>('main');
  const { accent, colors } = useAppTheme();
  const { get, set } = useSettings();
  const progressKey = paged ? SettingKeys.pageScope : SettingKeys.readerPercentageMode;
  const title = { main: 'Reading style', type: 'Typography', layout: 'Layout' }[page];
  function close() { setPage('main'); onClose(); }
  return (
    <ReaderOptionsPopup visible={visible} onClose={close} toolbarHeight={toolbarHeight} page={page} wide>
      <View className="flex-row items-center border-b border-line px-3">
        {page !== 'main' && <IconButton icon="chevron-back" label="Back to reading style" onPress={() => setPage('main')} />}
        <Text accessibilityRole="header" className="flex-1 font-ui text-tx font-semibold text-base">{t(title)}</Text>
        <IconButton icon="close" label="Close reading style" onPress={close} />
      </View>
      <ScrollView showsVerticalScrollIndicator={showScrollbar} key={page} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1 }}
        contentContainerStyle={{ paddingHorizontal: 10, paddingVertical: 4 }}>
        {page === 'main' && <>
          {pdf ? <>
            <SectionLabel>PDF view</SectionLabel>
            {pdf !== 'unsupported' && <SegmentedControl options={[[false, 'Original'], [true, 'Text']]}
              value={style.pdfText} onChange={pdfText => onPatch({ pdfText })} />}
            <Text className="font-ui text-mu text-xs py-1">
              {pdf === 'unsupported' ? 'Text view requires a device with PDF text extraction.' :
                pdf === 'empty' ? 'This page has no readable text. Showing the original.' :
                'Text view supports highlights, notes and typography. Original keeps the page layout.'}
            </Text>
          </> : <>
          <Text className="text-center font-ui text-mu text-xs mb-1">{t('Reading flow')}</Text>
          <View className="flex-row flex-wrap pb-1 border-b border-line">
            {FLOWS.map(([flow, name, icon]) => {
              const selected = style.flow === flow;
              return <RippleButton key={flow} accessibilityRole="radio" aria-checked={selected} accessibilityLabel={t(name)}
                onPress={() => onPatch({ flow })} className="min-h-12 items-center justify-center py-1.5" style={{ width: flowColumns === 2 ? '50%' : '25%' }}>
                <Icon name={icon} size={22} tone={selected ? 'accent' : 'muted'} />
                <Text className="mt-1 text-center font-ui text-xs max-w-full" style={{ color: selected ? accent.hex : colors.mu }}>{t(name)}</Text>
              </RippleButton>;
            })}
          </View>
          </>}
          <BrightnessControl preference={brightness} devicePercent={devicePercent} onChange={onBrightness} />
          {(!pdf || style.pdfText && pdf !== 'unsupported') && <>
          <ReadingThemePicker value={style} onChange={onPatch} />
          <StepRow label="Text size" value={style.size + '%'} atMin={style.size <= 60} atMax={style.size >= 200}
            onStep={d => onPatch({ size: Math.min(200, Math.max(60, style.size + TEXT_SIZE_STEP * d)) })} />
          <View className="flex-row items-center">
            <Text className="flex-1 font-ui text-tx text-[14px] font-medium">{t('Text alignment')}</Text>
            {(['left','justify'] as const).map(align => <IconPressable key={align} accessibilityRole="radio" aria-checked={style.align === align}
              accessibilityLabel={align === 'left' ? 'Align left' : 'Justify text'} onPress={() => onPatch({ align })}
              className="h-12 w-12 items-center justify-center">
              <View style={{ width: 20, gap: 3 }}>
                {[20, 13, 20, 16].map((line, i) => <View key={i} style={{ height: 2, width: align === 'left' ? line : 20,
                  backgroundColor: align === style.align ? accent.hex : colors.mu }} />)}
              </View>
            </IconPressable>)}
          </View>
          <StepRow label="Side margins" value={style.mar + '%'} atMin={style.mar <= 0} atMax={style.mar >= 10}
            onStep={d => onPatch({ mar: Math.max(0, Math.min(10, style.mar + d)) })} />
          <View className="border-t border-line mt-1" style={{ flexDirection: stackLinks ? 'column' : 'row' }}>
            {([['type','Typography','text-outline'], ['layout','Layout','options-outline']] as const).map(([next, label, icon]) =>
              <RippleButton key={next} accessibilityRole="button" onPress={() => setPage(next)}
                className="min-h-12 flex-row gap-1.5 items-center justify-center" style={{ flex: stackLinks ? undefined : 1 }}>
                <Icon name={icon} size={16} tone="muted" /><Text className="shrink text-center font-ui text-tx text-[13px]">{t(label)}</Text>
              </RippleButton>)}
          </View>
          </>}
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
          {headingDetected && <OptionGroup title="Chapter headings">
            <SectionLabel>Alignment</SectionLabel>
            <SegmentedControl options={[['publisher','Publisher'],['left','Left'],['center','Center'],['right','Right']]}
              value={style.headingAlign} onChange={headingAlign => onPatch({ headingAlign })} />
            <DividerControl style={style} onChange={onPatch} />
          </OptionGroup>}
          {!pdf && <>
          <SectionDivider>Progress bar (all books)</SectionDivider>
          <SegmentedControl options={[['book','Whole book'],['chapter','Current chapter']]} value={get(progressKey)}
            onChange={v => set(progressKey,v)} />
          </>}
        </>}
      </ScrollView>
      <View className="border-t border-line">
        <RippleButton accessibilityRole="button" disabled={!hasOverride} accessibilityState={{ disabled: !hasOverride }} onPress={onResetBook}
          className={`min-h-12 flex-row items-center gap-2 px-4 ${hasOverride ? '' : 'opacity-50'}`}>
          <Icon name="refresh-outline" size={16} tone="muted" /><Text className="shrink font-ui text-mu text-[13px]">{t('Reset Book Styling')}</Text>
        </RippleButton>
      </View>
    </ReaderOptionsPopup>
  );
}
