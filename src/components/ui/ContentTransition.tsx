import { useIsFocused } from 'expo-router';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated, Easing } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/** Animate entry and loading, leaving subsequent updates to the mounted list alone. */
export function ContentTransition({ loading, placeholder, children }: {
  loading: boolean; placeholder: ReactNode; children: ReactNode;
}) {
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(1));
  useLayoutEffect(() => {
    if (!focused || reduced) { opacity.setValue(1); return; }
    opacity.setValue(loading ? 1 : 0.65);
    const timing = (toValue: number, duration: number) => Animated.timing(opacity, {
      toValue, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true, isInteraction: false,
    });
    const animation = loading ? Animated.loop(Animated.sequence([timing(0.5, 520), timing(1, 520)])) : timing(1, 180);
    animation.start();
    return () => animation.stop();
  }, [focused, loading, reduced, opacity]);
  return <Animated.View style={{ flex: 1, opacity }}>{loading ? placeholder : children}</Animated.View>;
}
