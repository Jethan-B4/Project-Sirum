import Slider from '@react-native-community/slider';
import React from 'react';
import { ChoiceDropdown, type ChoiceProps } from './ChoiceDropdown';
import { Pressable, Text, View } from 'react-native';

import { contrastText } from '@/lib/color';
import { useAppTheme } from '@/theme/ThemeProvider';
import { Icon } from './icon';
import { pressFeedback } from './press-feedback';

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
  const { accent, colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`border rounded-2xl px-3 py-1.5 mr-1.5 mb-1.5 ${
        selected ? 'border-accent' : 'border-line'
      } ${disabled ? 'opacity-40' : ''} ${pressFeedback}`}
      style={{ borderColor: selected ? accent.hex : colors.ln, backgroundColor: selected ? accent.acb : colors.sf }}>
      <Text
        className="font-ui text-tx"
        style={selected ? { color: contrastText(accent.acb) } : undefined}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Keep short choices inline and present longer lists above the current screen. */
export function SegmentedControl<T extends string | number | boolean>(props: ChoiceProps<T>) {
  const { options, value, onChange, disabled } = props;
  const { colors, accent } = useAppTheme();
  const activeText = contrastText(accent.acb);
  if (options.length > 3) return <ChoiceDropdown {...props} />;
  return <View className="flex-row rounded-full overflow-hidden my-1" accessibilityRole="radiogroup"
    style={{ borderWidth: 1, borderColor: colors.ln, opacity: disabled ? 0.45 : 1 }}>
    {options.map(([key, label], index) => {
      const active = key === value;
      return <Pressable key={String(key)} accessibilityRole="radio" accessibilityLabel={label}
        accessibilityState={{ checked: active, disabled }} disabled={disabled} onPress={() => onChange(key)}
        className={`flex-1 min-h-11 flex-row justify-center items-center px-1 py-1 gap-1 ${pressFeedback}`}
        style={{ borderStartWidth: index ? 1 : 0, borderColor: colors.ln, backgroundColor: active ? accent.acb : 'transparent' }}>
        {active && <Icon name="checkmark" size={15} tone={activeText} />}
        <Text className="font-ui text-tx text-center text-sm shrink" style={active && { color: activeText, fontWeight: '600' }}>{label}</Text>
      </Pressable>;
    })}
  </View>;
}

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
  return (
    <View className="bg-surface rounded-[14px] p-3.5 mb-3">
      <Text className="font-ui text-tx text-base font-semibold">{title}</Text>
      {description ? <Text className="font-ui text-mu text-[13px] mt-1 mb-2">{description}</Text> : <View className="mb-1" />}
      {children}
    </View>
  );
}

/** Section heading inside sheets/pages (prototype `h3`). */
export function SectionDivider({ children }: { children: React.ReactNode }) {
  const { colors } = useAppTheme();
  return <View style={{ borderTopColor: colors.ln, borderTopWidth: 1 }} className="mt-4 pt-3 mb-1">
    <Text accessibilityRole="header" className="font-ui text-tx font-semibold">{children}</Text>
  </View>;
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <Text className="font-ui text-mu text-[13px] font-medium mt-4 mb-2">{children}</Text>;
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
  const { accent, colors } = useAppTheme();
  const [draft, setDraft] = React.useState<number | null>(null);
  return (
    <View className="mb-3">
      <View className="flex-row justify-between mb-1">
        <Text className="font-ui text-mu text-[13px]">{label}</Text>
        <Text className="font-ui text-mu text-[13px] font-semibold">{commitUnit ? (draft ?? value) + commitUnit : display ?? value}</Text>
      </View>
      <Slider
        accessibilityLabel={label}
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

/** Primary button (prototype `.btn`). */
export function PrimaryButton({
  label,
  onPress,
  disabled,
  ghost,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  ghost?: boolean;
}) {
  const { accent, colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className={`rounded-full px-5 py-2.5 self-start mt-1 ${disabled ? 'opacity-40' : ''} ${pressFeedback}`}
      style={{ backgroundColor: ghost ? 'transparent' : accent.hex, borderWidth: ghost ? 1 : 0, borderColor: colors.ln }}>
      <Text
        className={ghost ? 'font-ui text-accent font-semibold' : 'font-ui font-semibold'}
        style={ghost ? undefined : { color: contrastText(accent.hex) }}>
        {label}
      </Text>
    </Pressable>
  );
}
