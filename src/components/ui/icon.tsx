import { useTranslate } from '@/features/settings/useTranslate';
import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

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
  const { accent } = useAppTheme();
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return <Pressable {...props}
    onPressIn={event => {
      if (!reduced) scale.set(withSequence(withTiming(0.94, { duration: 80 }), withDelay(230, withTiming(0.87, { duration: 150 }))));
      props.onPressIn?.(event);
    }}
    onPressOut={event => {
      scale.set(reduced ? 1 : withSpring(1, { damping: 16, stiffness: 280 }));
      props.onPressOut?.(event);
    }}>
    {({ pressed }) => <Animated.View pointerEvents="none" style={[{ width: 36, height: 36, borderRadius: 18,
      justifyContent: 'center', alignItems: 'center', borderWidth: 1,
      borderColor: pressed ? accent.hex + '70' : 'transparent',
      backgroundColor: pressed ? accent.hex + '33' : 'transparent' }, motion]}>
      {children}
    </Animated.View>}
  </Pressable>;
}

/** Circular icon button used in app bars and cards (prototype `.ib`). */
export function IconButton({
  icon,
  label,
  onPress,
  tone = 'default',
  size = 24,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  tone?: Tone;
  size?: number;
}) {
  const color = useIconColor(tone);
  const t = useTranslate();
  return (
    <IconPressable
      accessibilityRole="button"
      accessibilityLabel={t(label)}
      onPress={onPress}
      hitSlop={4}
      className="min-w-11 min-h-11 items-center justify-center">
      <Ionicons name={icon} size={size} color={color} />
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
