import { SkeletonWave } from '@/components/ui/SkeletonWave';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSettings } from '@/features/settings/SettingsProvider';
import { SettingKeys } from '@/lib/settingsKeys';

export function SettingsPlaceholder() {
  const { height } = useWindowDimensions();
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading options"
    className="flex-1 overflow-hidden p-3 gap-3">
    {Array.from({ length: Math.ceil(height / 76) }, (_, i) => (
      <View key={i} className="rounded-xl bg-surface p-4 gap-3">
        <View className="h-3 w-1/3 bg-surface-2 rounded" /><View className="h-4 w-2/3 bg-surface-2 rounded" />
      </View>
    ))}
    <SkeletonWave />
  </View>;
}

export function ContentTransition({ loading, placeholder, children }: {
  loading: boolean; placeholder: ReactNode; children: ReactNode;
}) {
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const { get } = useSettings();
  const duration = { fast: 180, balanced: 300, relaxed: 440 }[get(SettingKeys.motionTiming)];
  const [entered, setEntered] = useState(false);
  useFocusEffect(useCallback(() => {
    if (reduced) return;
    const timer = setTimeout(() => setEntered(true), duration / 2);
    return () => { clearTimeout(timer); setEntered(false); };
  }, [duration, reduced]));

  const pending = loading || (focused && !reduced && !entered);
  const [reveal] = useState(() => new Animated.Value(0));
  const [covered, setCovered] = useState(true);
  if (pending && !covered) setCovered(true);
  useLayoutEffect(() => {
    if (pending || reduced || !focused) {
      reveal.setValue(pending ? 0 : 1);
      return;
    }
    const animation = Animated.timing(reveal, {
      toValue: 1, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true, isInteraction: false,
    });
    animation.start(({ finished }) => { if (finished) setCovered(false); });
    return () => animation.stop();
  }, [pending, reduced, focused, duration, reveal]);

  return <View style={{ flex: 1, overflow: 'hidden' }}>
    {!loading && <Animated.View pointerEvents={pending ? 'none' : 'auto'} accessibilityElementsHidden={pending}
      importantForAccessibility={pending ? 'no-hide-descendants' : 'auto'} style={{ flex: 1, opacity: reveal }}>
      {children}
    </Animated.View>}
    {(pending || (covered && focused && !reduced)) && <Animated.View pointerEvents="none"
      accessibilityElementsHidden={!pending} importantForAccessibility={pending ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, { opacity: reveal.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
      {placeholder}
    </Animated.View>}
  </View>;
}
