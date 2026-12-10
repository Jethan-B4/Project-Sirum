import Slider from '@react-native-community/slider';
import React from 'react';
import { ChoiceDropdown, type ChoiceProps } from './ChoiceDropdown';
import { Pressable, Text, View } from 'react-native';

import { contrastText } from '@/lib/color';
import { useAppTheme } from '@/theme/ThemeProvider';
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
  const { accent } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`border rounded-2xl px-3 py-1.5 mr-1.5 mb-1.5 ${
        selected ? 'border-accent' : 'border-line'
      } ${disabled ? 'opacity-40' : ''} ${pressFeedback}`}
      style={selected ? { backgroundColor: accent.acb } : undefined}>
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
  if (options.length > 3) return <ChoiceDropdown {...props} />;
  return (
    <View className="flex-row flex-wrap">
      {options.map(([v, label]) => (
        <Chip
          key={String(v)}
          label={label}
          selected={value === v}
          disabled={disabled}
          onPress={() => onChange(v)}
        />
      ))}
    </View>
  );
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
  return <View className="border-t border-line mt-3 pt-3 mb-1">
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
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  display?: string;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  const { accent, colors } = useAppTheme();
  return (
    <View className="mb-3">
      <View className="flex-row justify-between mb-1">
        <Text className="font-ui text-mu text-[13px]">{label}</Text>
        <Text className="font-ui text-mu text-[13px] font-semibold">{display ?? value}</Text>
      </View>
      <Slider
        accessibilityLabel={label}
        minimumValue={min}
        maximumValue={max}
        step={step}
        value={value}
        onValueChange={onChange}
        minimumTrackTintColor={accent.hex}
        maximumTrackTintColor={colors.sf2}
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
  const { accent } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className={`rounded-full px-5 py-2.5 self-start mt-1 ${disabled ? 'opacity-40' : ''} ${pressFeedback}`}
      style={{ backgroundColor: ghost ? 'transparent' : accent.hex }}>
      <Text
        className={ghost ? 'font-ui text-accent font-semibold' : 'font-ui font-semibold'}
        style={ghost ? undefined : { color: contrastText(accent.hex) }}>
        {label}
      </Text>
    </Pressable>
  );
}
