import { useTranslate } from '@/features/settings/useTranslate';
import { RippleButton } from '@/components/ui/RippleButton';
import { ScrollView, Text, View } from 'react-native';
import { Section, SegmentedControl, ToggleRow } from '@/components/ui/controls';
import { Icon } from '@/components/ui/icon';
import { contrastText } from '@/lib/color';
import { SettingKeys, accentChoices } from '@/lib/settingsKeys';
import { dynamicAvailable, resolveAccent, themePalette } from '@/theme/palette';
import { useAppTheme } from '@/theme/ThemeProvider';
import { useSettings } from './SettingsProvider';

const rgb = (value: string) => 'rgb(' + value.replace(/ /g, ',') + ')';

export function ThemeOptions({ title }: { title: string }) {
  const t = useTranslate();
  const { get, set } = useSettings();
  const { name, isDark, personal } = useAppTheme();
  const mode = get(SettingKeys.deviceTheme);
  const pureBlack = get(SettingKeys.pureBlack);
  const current = get(SettingKeys.deviceAccent);
  return <Section title={title} description={personal.main || personal.look !== 'classic'
    ? 'Choose Classic and switch off the main picture to use these accent, sepia and pure black colors.' : undefined}>
    <SegmentedControl options={[[ 'system', 'System'], ['light', 'Light'], ['dark', 'Dark']]}
      value={mode} onChange={v => set(SettingKeys.deviceTheme, v)} />
    <ScrollView horizontal showsHorizontalScrollIndicator={false}
      contentOffset={{ x: Math.max(0, accentChoices.findIndex(([key]) => key === current) - 1) * 98, y: 0 }} contentContainerStyle={{ gap: 12, paddingVertical: 16 }}>
      {accentChoices.map(([key, label]) => {
        const active = current === key;
        const tone = resolveAccent(key, !isDark);
        const palette = themePalette(name, pureBlack, key);
        return <RippleButton key={key} accessibilityRole="radio" accessibilityLabel={t(label)} accessibilityState={{ checked: active }}
          onPress={() => set(SettingKeys.deviceAccent, key)} className="items-center gap-2 rounded-2xl" style={{ width: 86 }}>
          <View style={{ width: 86, height: 130, borderRadius: 18, overflow: 'hidden', borderWidth: 3,
            borderColor: active ? tone.hex : rgb(palette.ln), backgroundColor: rgb(palette.bg) }}>
            <View style={{ flex: 1, padding: 9, gap: 10 }}>
              <View style={{ width: 47, height: 10, borderRadius: 5, backgroundColor: rgb(palette.tx) }} />
              <View style={{ width: 37, height: 51, backgroundColor: rgb(palette.sf2), padding: 5, borderRadius: 7 }}>
                <View style={{ height: 12, width: 22, borderRadius: 4, backgroundColor: tone.hex }} />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center', backgroundColor: rgb(palette.sf), padding: 8 }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: tone.hex }}>
                {active && <Icon name="checkmark" size={15} tone={contrastText(tone.hex)} />}
              </View>
              <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: rgb(palette.mu) }} />
            </View>
          </View>
          <Text className="font-ui text-tx text-center text-[13px]">{t(label)}</Text>
        </RippleButton>;
      })}
    </ScrollView>
    {current === 'dynamic' && !dynamicAvailable && <Text className="font-ui text-mu">Using a teal fallback. System colors require a native Android 12 or later build.</Text>}
    <ToggleRow label="Pure black dark mode" value={pureBlack} onChange={v => set(SettingKeys.pureBlack, v)} />
    <ToggleRow label="Sepia theme" value={mode === 'sepia'} onChange={v => set(SettingKeys.deviceTheme, v ? 'sepia' : 'system')} />
  </Section>;
}
