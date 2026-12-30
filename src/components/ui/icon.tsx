import { useTranslate } from '@/features/settings/useTranslate';
import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, View } from 'react-native';
import { RippleButton } from './RippleButton';
import { useButtonSize } from './useButtonSize';
import { useButtonHint } from './ButtonHint';

import { contrastText } from '@/lib/color';
import { useAppTheme } from '@/theme/ThemeProvider';


export type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Tone = 'default' | 'muted' | 'accent' | 'onAccent' | (string & {});

function useIconColor(tone: Tone): string {
  const { accent, colors } = useAppTheme();
  if (tone === 'accent') return accent.hex;
  if (tone === 'onAccent') return contrastText(accent.hex);
  if (tone === 'muted') return colors.mu;
  if (tone === 'default') return colors.tx;
  return tone; // concrete color passed through
}

interface IconProps {
  name: IconName;
  size?: number;
  tone?: Tone;
  style?: object;
}

/** Theme-aware Ionicons wrapper (the prototype's stroke icons map to these). */
export function Icon({ name, size = 24, tone = 'default', style }: IconProps) {
  const color = useIconColor(tone);
  return <Ionicons name={name} size={size} color={color} style={style} />;
}

/** Keep the feedback inside the icon while preserving the full touch target. */
export function IconPressable({ children, ...props }: Omit<React.ComponentProps<typeof Pressable>, 'children'> & { children: React.ReactNode }) {
  return <RippleButton {...props} circle>
    <View pointerEvents="none" style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </View>
  </RippleButton>;
}

/** Circular icon button used in app bars and cards (prototype `.ib`). */
export function IconButton({
  icon,
  label,
  onPress,
  tone = 'default',
  size, expanded, disabled,
}: {
  icon: IconName;
  expanded?: boolean;
  disabled?: boolean;
  label: string;
  onPress?: () => void;
  tone?: Tone;
  size?: number;
}) {
  const color = useIconColor(tone);
  const t = useTranslate();
  const metrics = useButtonSize();
  const hint = useButtonHint(t(label));
  return (
    <IconPressable
      {...hint}
      accessibilityRole="button"
      aria-expanded={expanded}
      accessibilityLabel={t(label)}
      accessibilityState={{ disabled }}
      onPress={disabled ? undefined : onPress}
      style={{ width: metrics.target, height: metrics.target, opacity: disabled ? 0.45 : 1 }}
      className="items-center justify-center">
      <Ionicons name={icon} size={size ?? metrics.icon} color={color} />
    </IconPressable>
  );
}

/** Play affordance overlaid on covers (prototype `.pl`). */
export function PlayBadge() {
  const { accent } = useAppTheme();
  return (
    <View
      className="absolute bottom-2 right-2 w-[34px] h-[34px] rounded-[10px] items-center justify-center"
      style={{ backgroundColor: accent.hexStrong }}>
      <Ionicons name="play" size={18} color={contrastText(accent.hexStrong)} />
    </View>
  );
}
