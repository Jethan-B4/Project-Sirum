import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { Animated, Easing, useWindowDimensions } from 'react-native';
import type { LoadingArea } from '@/lib/settingsKeys';
import { useLoadingAnimation } from './useMotion';
import { useAppTheme } from '@/theme/ThemeProvider';

/** A single native animation sweeps across all the placeholders in a panel. */
export function SkeletonWave({ tint, area = 'main' }: { tint?: string; area?: LoadingArea }) {
  const { width } = useWindowDimensions();
  const { colors } = useAppTheme();
  const focused = useIsFocused();
  const enabled = useLoadingAnimation(area);
  const [progress] = useState(() => new Animated.Value(0));
  useLayoutEffect(() => {
    if (!focused || !enabled) return;
    progress.setValue(0);
    const wave = Animated.loop(Animated.timing(progress, {
      toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    }));
    const frame = requestAnimationFrame(() => wave.start());
    return () => { cancelAnimationFrame(frame); wave.stop(); };
  }, [focused, enabled, progress]);
  if (!focused || !enabled) return null;
  // Repeat one viewport apart. The first frame already has light on the
  // covers and the loop boundary renders exactly the same band positions.
  const band = width * 0.58;
  const translateX = Animated.multiply(progress, width);
  const color = tint ?? colors.tx;
  return <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width, opacity: 0.115, transform: [{ translateX }] }}>
    {[-0.66, 0.34].map(center => <LinearGradient key={center} colors={['transparent', color, 'transparent']}
      start={{ x: 0.1, y: 0.495 }} end={{ x: 0.9, y: 0.505 }}
      style={{ position: 'absolute', top: 0, bottom: 0, width: band, left: center * width - band / 2 }} />)}
  </Animated.View>;
}
