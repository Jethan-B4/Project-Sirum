import { useState } from 'react';
import { useTranslate } from '@/features/settings/useTranslate';
import { RippleButton } from '@/components/ui/RippleButton';
import { ScrollView, Text, View } from 'react-native';
import { ThemePalettes } from '@/theme/palette';
import { ColorChannels } from './ColorChannels';
import { readingThemes, readingThemeIndex, resolvePageColors, themePageSize } from './themeColor';
import { BottomSheet } from '@/components/ui/sheet';
import { Icon } from '@/components/ui/icon';
import { PrimaryButton } from '@/components/ui/controls';
import { contrastText } from '@/lib/color';
import type { ReadingStyle } from '@/lib/settingsKeys';
import { useAppTheme } from '@/theme/ThemeProvider';

const swatchFrame = { width: 32, height: 32, borderRadius: 16 };

type PageColors = Pick<ReadingStyle, 'bg' | 'tx'>;

function ColorEditor({ initial, visible, onApply, onClose }: {
  initial: PageColors; visible: boolean; onApply(colors: PageColors): void; onClose(): void;
}) {
  const t = useTranslate();
  const { colors, accent, name } = useAppTheme();
  const [draft, setDraft] = useState<PageColors>(initial);
  const [target, setTarget] = useState<keyof PageColors>('bg');
  const [valid, setValid] = useState(true);
  const [dragging, setDragging] = useState(false);
  const preview = resolvePageColors(draft, ThemePalettes[name].bg);
  return <BottomSheet visible={visible} avoidKeyboard scrollEnabled={!dragging} onClose={onClose} title="Customize reading theme" footer={
    <View className="flex-row flex-wrap items-center justify-end gap-x-3 gap-y-2 px-4 pt-3 pb-1 border-t border-line">
      <PrimaryButton ghost label="Cancel" onPress={onClose} />
      <PrimaryButton disabled={!valid} label="Apply colors" onPress={() => { onApply(draft); onClose(); }} />
    </View>}>
    <View className="my-3 rounded-xl border border-line p-4" style={{ backgroundColor: preview.bg }}>
      <Text style={{ fontFamily: 'serif', fontSize: 20, color: preview.tx }}>{t('A page from your book')}</Text>
    </View>
    <View className="flex-row gap-2">
      {([['bg', 'Page'], ['tx', 'Text']] as const).map(([key, label]) => (
        <RippleButton key={key} accessibilityRole="radio" disabled={!valid && target !== key} accessibilityState={{ checked: target === key, disabled: !valid && target !== key }}
          onPress={() => { if (target !== key) { setTarget(key); setValid(true); } }} className="flex-1 min-h-11 flex-row gap-2 items-center justify-center rounded-xl border"
          style={{ borderColor: target === key ? accent.hex : colors.ln }}>
          <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: draft[key], borderWidth: 1, borderColor: colors.mu }} />
          <Text className="font-ui text-tx">{t(label)}</Text>
        </RippleButton>
      ))}
    </View>
    <ColorChannels key={target} color={draft[target]} onColor={color => setDraft(pair => ({ ...pair, [target]: color }))}
      onValid={setValid} onDrag={setDragging} />
  </BottomSheet>;
}

export function ReadingThemePicker({ value, onChange }: {
  value: PageColors; onChange(colors: PageColors): void;
}) {
  const t = useTranslate();
  const { colors, accent, name } = useAppTheme();
  const [editing, setEditing] = useState(false);
  const [session, setSession] = useState(0);
  const [width, setWidth] = useState(0);
  const preview = resolvePageColors(value, ThemePalettes[name].bg);
  const index = readingThemeIndex(value);
  const active = readingThemes[index];

  const perPage = themePageSize(width);
  const pageCount = Math.ceil(readingThemes.length / perPage);
  const selectedPage = Math.floor(Math.max(index, 0) / perPage);
  const [page, setPage] = useState<number | null>(null);

  const visiblePage = page ?? selectedPage;
  return <>
    <View className="flex-row items-center gap-2 mt-1">
      <Text className="font-ui text-mu text-[13px] font-medium">{t('Theme')}</Text>
      {width > 0 && pageCount > 1 && <View className="flex-row items-center gap-1" accessible={false}>
        {Array.from({ length: pageCount }, (_, i) => <View key={i} style={{ width: i === visiblePage ? 10 : 5,
          height: 5, borderRadius: 3, backgroundColor: i === visiblePage ? accent.hex : colors.mu, opacity: i === visiblePage ? 1 : 0.55 }} />)}
      </View>}
      <Text numberOfLines={1} className="flex-1 text-right font-ui text-tx text-[13px]">{t(active?.[0] ?? 'Custom')}</Text>
    </View>
    <View className="flex-row items-center mb-1">
      {/* Measure before mounting so the native scroll view starts on a complete page. */}
      <View style={{ flex: 1, height: 44 }} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && <ScrollView horizontal nestedScrollEnabled pagingEnabled showsHorizontalScrollIndicator={false}
          contentOffset={{ x: selectedPage * width, y: 0 }} keyboardShouldPersistTaps="handled" accessibilityLabel={t('Theme')}
          onScroll={e => {
            setPage(Math.max(0, Math.min(pageCount - 1, Math.round(e.nativeEvent.contentOffset.x / width))));
          }} scrollEventThrottle={32}>
          {Array.from({ length: pageCount }, (_, group) => (
            <View key={group} className="flex-row" style={{ width }}>
              {readingThemes.slice(group * perPage, (group + 1) * perPage).map(([label, bg, tx]) => {
                const selected = active?.[0] === label;
                return <RippleButton circle rippleFrame={swatchFrame} rippleColor={tx} key={label} accessibilityRole="radio" accessibilityLabel={t(label)}
                  accessibilityState={{ checked: selected }} onPress={() => onChange({ bg, tx })}
                  className="flex-1 items-center justify-center">
                  <View className="items-center justify-center rounded-full" style={{ backgroundColor: bg, width: 32, height: 32,
                    borderWidth: selected ? 2 : 1, borderColor: selected ? accent.hex : colors.mu }}>
                    {selected ? <Icon name="checkmark" size={18} tone={tx} /> :
                      <Text allowFontScaling={false} style={{ fontFamily: 'serif', fontSize: 14, color: tx }}>Aa</Text>}
                  </View>
                </RippleButton>;
              })}
            </View>
          ))}
        </ScrollView>}
      </View>
      <View className="h-6 w-px bg-line" />
      <RippleButton circle rippleFrame={swatchFrame} accessibilityRole="button" accessibilityLabel={t('Customize reading theme')} accessibilityState={{ selected: !active }}
        className="items-center justify-center" style={{ width: 44, height: 44 }} onPress={() => { setSession(n => n + 1); setEditing(true); }}>
        <View className="items-center justify-center rounded-full" style={{ width: 32, height: 32, backgroundColor: active ? 'transparent' : preview.bg,
          borderWidth: active ? 0 : 2, borderColor: accent.hex }}>
          <Icon name="ellipsis-horizontal" size={21} tone={active ? colors.tx : contrastText(preview.bg)} />
        </View>
      </RippleButton>
    </View>
    {session > 0 && <ColorEditor key={session} visible={editing} initial={{ bg: value.bg, tx: value.tx }} onApply={onChange} onClose={() => setEditing(false)} />}
  </>;
}
