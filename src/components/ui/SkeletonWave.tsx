import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions } from 'react-native';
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
      toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    }));
    const frame = requestAnimationFrame(() => wave.start());
    return () => { cancelAnimationFrame(frame); wave.stop(); };
  }, [focused, enabled, progress]);
  if (!focused || !enabled) return null;
  const band = width * 0.46;
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-band - 2, width + 2] });
  return <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: band, opacity: 0.09, transform: [{ translateX }] }}>
    <LinearGradient colors={['transparent', tint ?? colors.tx, 'transparent']}
      start={{ x: 0, y: 0.48 }} end={{ x: 1, y: 0.52 }} style={StyleSheet.absoluteFill} />
  </Animated.View>;
}
