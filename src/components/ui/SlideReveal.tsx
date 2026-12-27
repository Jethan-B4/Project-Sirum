import { useLayoutEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useMotion } from './useMotion';

/** Measure at natural width. Keep folds on the UI thread and release hidden content after closing. */
export function SlideReveal({ expanded, children }: { expanded: boolean; children: ReactNode }) {
  const { duration } = useMotion();
  const [mounted, setMounted] = useState(expanded);
  const [open, setOpen] = useState(expanded);
  const height = useSharedValue(0);
  const progress = useSharedValue(Number(expanded));
  if (!expanded && open) setOpen(false);
  if (expanded && !mounted) setMounted(true);
  if (!expanded && mounted && !duration) setMounted(false);
  useLayoutEffect(() => {
    if (!duration || !mounted || open) {
      progress.set(Number(expanded));
      return;
    }
    progress.set(withTiming(Number(expanded), {
      duration: Math.round(duration * 0.72), easing: Easing.out(Easing.cubic),
    }, finished => {
      if (!finished) return;
      if (expanded) scheduleOnRN(setOpen, true);
      else scheduleOnRN(setMounted, false);
    }));
  }, [duration, expanded, mounted, open, progress]);
  const style = useAnimatedStyle(() => ({
    height: height.get() * progress.get(),
    opacity: progress.get(),
  }));

  if (!mounted) return null;
  const folding = !open && !!duration;
  return <Animated.View pointerEvents={expanded ? 'auto' : 'none'} accessibilityElementsHidden={!expanded}
    importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}
    style={[{ overflow: 'hidden' }, folding ? style : { height: 'auto', opacity: 1 }]}>
    <View style={folding ? { position: 'absolute', left: 0, right: 0, top: 0 } : undefined} onLayout={e => height.set(e.nativeEvent.layout.height)}>
      {children}
    </View>
  </Animated.View>;
}
