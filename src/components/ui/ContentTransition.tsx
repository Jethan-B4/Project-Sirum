import { SkeletonWave } from '@/components/ui/SkeletonWave';
import { useIsFocused } from 'expo-router';
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useLoadingAnimation } from './useMotion';

export function SettingsPlaceholder() {
  const { height } = useWindowDimensions();
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading options"
    className="flex-1 overflow-hidden p-3 gap-3">
    {Array.from({ length: Math.ceil(height / 76) }, (_, i) => (
      <View key={i} className="rounded-xl bg-surface p-4 gap-3">
        <View className="h-3 w-1/3 bg-line rounded" /><View className="h-4 w-2/3 bg-line rounded" />
      </View>
    ))}
    <SkeletonWave />
  </View>;
}

/** Give a cached read a chance to finish before mounting a full set of placeholder views. */
export function useDelayedLoading(loading: boolean) {
  const focused = useIsFocused();
  const [waiting, setWaiting] = useState(false);
  if ((!loading || !focused) && waiting) setWaiting(false);
  useEffect(() => {
    if (!loading || !focused) return;
    const timer = setTimeout(() => setWaiting(true), 100);
    return () => clearTimeout(timer);
  }, [loading, focused]);
  return waiting;
}

/** Crossfade only after a real wait. Never cover ready content on focus. */
export function ContentTransition({ loading, placeholder, children, keepContent, area = 'main' }: {
  loading: boolean; placeholder: ReactNode; children: ReactNode; keepContent?: boolean; area?: 'main' | 'reader';
}) {
  const focused = useIsFocused();
  const animate = useLoadingAnimation(area) && focused;
  const [reveal] = useState(() => new Animated.Value(1));
  const [covered, setCovered] = useState(false);
  const waiting = useDelayedLoading(loading);
  if (waiting && !covered) setCovered(true);
  if (!loading && !animate && covered) setCovered(false);
  useLayoutEffect(() => {
    if (loading || !animate || !covered) {
      reveal.setValue(loading && covered ? 0 : 1);
      return;
    }
    const animation = Animated.timing(reveal, {
      toValue: 1, duration: 180, easing: Easing.inOut(Easing.ease), useNativeDriver: true, isInteraction: false,
    });
    animation.start(({ finished }) => { if (finished) setCovered(false); });
    return () => animation.stop();
  }, [loading, animate, covered, reveal]);

  return <View style={{ flex: 1, overflow: 'hidden' }}>
    {(!loading || (keepContent && !covered)) && <Animated.View pointerEvents={loading ? 'none' : 'auto'}
      accessibilityElementsHidden={loading} importantForAccessibility={loading ? 'no-hide-descendants' : 'auto'}
      style={{ flex: 1, opacity: covered && animate ? reveal : 1 }}>{children}</Animated.View>}
    {covered && <Animated.View pointerEvents="none"
      accessibilityElementsHidden={!loading} importantForAccessibility={loading ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, { opacity: loading ? 1 : Animated.subtract(1, reveal) }]}>
      {placeholder}
    </Animated.View>}
  </View>;
}
