import { RippleButton } from '@/components/ui/RippleButton';
import { useTranslate } from '@/features/settings/useTranslate';
import Slider from '@react-native-community/slider';
import React from 'react';
import { ChoiceDropdown, type ChoiceProps } from './ChoiceDropdown';
import { Switch, Text, View, useWindowDimensions } from 'react-native';

import { contrastText } from '@/lib/color';
import { useAppTheme } from '@/theme/ThemeProvider';
import { Icon } from './icon';

export function ToggleRow({ label, value, onChange, disabled = false }: {
  label: string; value: boolean; onChange(value: boolean): void; disabled?: boolean;
}) {
  const t = useTranslate();
  const { accent } = useAppTheme();
  return <RippleButton accessibilityRole="switch" accessibilityLabel={t(label)} accessibilityState={{ checked: value, disabled }}
    disabled={disabled} onPress={() => onChange(!value)} className="flex-row items-center justify-between gap-3 min-h-12">
    <Text className="flex-1 font-ui text-tx">{t(label)}</Text>
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Switch accessible={false} disabled={disabled} value={value} trackColor={{ true: accent.hex }} />
    </View>
  </RippleButton>;
}

/** Selectable chip (prototype `.chip`). */
export function Chip({
  label,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  disabled?: boolean;
}) {
  const t = useTranslate();
  const { accent, colors } = useAppTheme();
  return (
    <RippleButton
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`border min-h-12 justify-center rounded-2xl px-3 py-1.5 mr-1.5 mb-1.5 ${
        selected ? 'border-accent' : 'border-line'
      } ${disabled ? 'opacity-40' : ''}`}
      style={{ borderColor: selected ? accent.hex : colors.ln, backgroundColor: selected ? accent.acb : colors.sf }}>
      <Text
        className="font-ui text-tx"
        style={selected ? { color: contrastText(accent.acb) } : undefined}>
        {t(label)}
      </Text>
    </RippleButton>
  );
}

/** Keep short choices inline and present longer lists above the current screen. */
export function SegmentedControl<T extends string | number | boolean>(props: ChoiceProps<T>) {
  const t = useTranslate();
  const { value, onChange, disabled } = props;
  const options = props.options.map(([key, text]) => [key, t(text)] as const);
  const { colors, accent } = useAppTheme();
  const activeText = contrastText(accent.acb);
  const { width, fontScale } = useWindowDimensions();
  const [space, setSpace] = React.useState(0);
  const [wrapped, setWrapped] = React.useState('');
  if (options.length > 3) return <ChoiceDropdown {...props} options={options} />;
  // A popup can be much narrower than its window. Reserve the checkmark in every segment.
  const cell = ((space || width - 56) - 2) / options.length;
  const signature = JSON.stringify([cell, fontScale, options]);
  const crowded = wrapped === signature || options.some(([, label]) => label.length * 7.6 * fontScale + 30 > cell);
  return <View onLayout={e => setSpace(e.nativeEvent.layout.width)}>
    {crowded ? <ChoiceDropdown {...props} options={options} /> :
      <View className="flex-row rounded-full overflow-hidden my-1" accessibilityRole="radiogroup"
      style={{ borderWidth: 1, borderColor: colors.ln, opacity: disabled ? 0.45 : 1 }}>
      {options.map(([key, label], index) => {
        const active = key === value;
        return <RippleButton key={String(key)} accessibilityRole="radio" accessibilityLabel={label}
          accessibilityState={{ checked: active, disabled }} disabled={disabled} onPress={() => onChange(key)}
          className="flex-1 min-h-12 flex-row justify-center items-center px-1 py-1 gap-1"
          style={{ borderStartWidth: index ? 1 : 0, borderColor: colors.ln, backgroundColor: active ? accent.acb : 'transparent' }}>
          {active && <Icon name="checkmark" size={15} tone={activeText} />}
          <Text className="font-ui text-tx text-center text-sm shrink"
            onTextLayout={e => { if (e.nativeEvent.lines.length > 1) setWrapped(signature); }} style={active && { color: activeText, fontWeight: '600' }}>{label}</Text>
        </RippleButton>;
      })}
      </View>}
  </View>;
}

export const SettingsTarget = React.createContext<{
  section?: string;
  group?: string;
  reveal(y: number): void;
} | null>(null);

/** Grouped settings card (prototype `.set`). */
export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  const t = useTranslate();
  const { colors, accent, isPureBlack } = useAppTheme();
  const target = React.useContext(SettingsTarget);
  const selected = target?.section === title;
  return (
    <View className="bg-surface rounded-[14px] p-3.5 mb-3"
      onLayout={selected ? e => target.reveal(e.nativeEvent.layout.y) : undefined}
      style={(selected || isPureBlack) && { borderWidth: 1, borderColor: selected ? accent.hex : colors.ln }}>
      <Text accessibilityRole="header" className="font-ui text-tx text-base font-semibold">{t(title)}</Text>
      {description ? <Text className="font-ui text-mu text-[13px] mt-1 mb-2">{t(description)}</Text> : <View className="mb-1" />}
      {children}
    </View>
  );
}

export function OptionGroup({ title, detail, children }: {
  title: string; detail?: string; children: React.ReactNode;
}) {
  const t = useTranslate();
  const target = React.useContext(SettingsTarget);
  const [expanded, setExpanded] = React.useState(target?.group === title);
  return <View className="border-t border-line mt-2">
    <RippleButton accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(v => !v)}
      className="min-h-12 flex-row gap-2 py-3 items-center">
      <View className="flex-1">
        <Text className="font-ui text-tx font-semibold">{t(title)}</Text>
        {!!detail && <Text className="font-ui text-mu text-[13px] mt-1">{detail}</Text>}
      </View>
      <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={18} tone="muted" />
    </RippleButton>
    {expanded && children}
  </View>;
}

/** Section heading inside sheets/pages (prototype `h3`). */
export function SectionDivider({ children }: { children: React.ReactNode }) {
  const t = useTranslate();
  const { colors } = useAppTheme();
  return <View style={{ borderTopColor: colors.ln, borderTopWidth: 1 }} className="mt-4 pt-3 mb-1">
    <Text accessibilityRole="header" className="font-ui text-tx font-semibold">{typeof children === 'string' ? t(children) : children}</Text>
  </View>;
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  const t = useTranslate();
  return <Text className="font-ui text-mu text-[13px] font-medium mt-4 mb-2">{typeof children === 'string' ? t(children) : children}</Text>;
}

/** Labeled range slider (prototype `.sl` with input[type=range]). */
export function SliderRow({
  label,
  value,
  display,
  commitUnit,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  display?: string;
  commitUnit?: string;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  const t = useTranslate();
  const { accent, colors } = useAppTheme();
  const [draft, setDraft] = React.useState<number | null>(null);
  return (
    <View className="mb-3">
      <View className="flex-row flex-wrap gap-x-2 justify-between mb-1">
        <Text className="font-ui text-mu text-[13px]">{t(label)}</Text>
        <Text className="font-ui text-mu text-[13px] font-semibold">{commitUnit ? (draft ?? value) + commitUnit : display ?? value}</Text>
      </View>
      <Slider
        accessibilityLabel={t(label)}
        minimumValue={min}
        maximumValue={max}
        step={step}
        value={value}
        onValueChange={commitUnit ? setDraft : onChange}
        onSlidingComplete={commitUnit ? final => { setDraft(null); onChange(final); } : undefined}
        minimumTrackTintColor={accent.hex}
        maximumTrackTintColor={colors.ln}
        thumbTintColor={accent.hex}
      />
    </View>
  );
}

export function ButtonRow({ children }: { children: React.ReactNode }) {
  return <View className="flex-row flex-wrap items-center gap-2">{children}</View>;
}

/** Primary button (prototype `.btn`). */
export function PrimaryButton({
  label, literal,
  onPress,
  disabled,
  ghost,
}: {
  label: string; literal?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  ghost?: boolean;
}) {
  const t = useTranslate();
  const { accent } = useAppTheme();
  return (
    <RippleButton
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 max-w-full justify-center self-start mt-1 py-2 rounded-full ${ghost ? 'px-2' : 'px-5'} ${disabled ? 'opacity-40' : ''}`}
      rippleColor={ghost ? undefined : contrastText(accent.hex)}
      style={{ backgroundColor: ghost ? 'transparent' : accent.hex }}>
      <Text
        className={ghost ? 'font-ui text-accent font-semibold underline' : 'font-ui font-semibold'}
        style={ghost ? undefined : { color: contrastText(accent.hex) }}>
        {literal ? label : t(label)}
      </Text>
    </RippleButton>
  );
}
