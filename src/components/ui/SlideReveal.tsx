import { useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useMotion } from './useMotion';

/** Measure at natural width and keep the content mounted until the fold finishes. */
export function SlideReveal({ expanded, children }: { expanded: boolean; children: ReactNode }) {
  const { duration } = useMotion();
  const [mounted, setMounted] = useState(expanded);
  const [height, setHeight] = useState(0);
  const [open, setOpen] = useState(expanded);
  const [progress] = useState(() => new Animated.Value(expanded ? 1 : 0));
  if (expanded && !mounted) setMounted(true);
  if (open && !expanded) setOpen(false);
  if (!expanded && mounted && !duration) setMounted(false);
  useLayoutEffect(() => {
    if (!duration || !mounted || open) {
      progress.setValue(Number(expanded));
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: Number(expanded), duration: Math.round(duration * 0.72),
      easing: Easing.out(Easing.cubic), useNativeDriver: false, isInteraction: false,
    });
    animation.start(({ finished }) => {
      if (!finished) return;
      if (expanded) setOpen(true);
      else setMounted(false);
    });
    return () => animation.stop();
  }, [duration, expanded, mounted, open, progress]);

  if (!mounted) return null;
  const measuring = !open && !!duration;
  return <Animated.View pointerEvents={expanded ? 'auto' : 'none'} accessibilityElementsHidden={!expanded}
    importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}
    style={{ overflow: 'hidden', height: measuring ? Animated.multiply(progress, height) : undefined, opacity: progress }}>
    <View style={measuring ? { position: 'absolute', top: 0, left: 0, right: 0 } : undefined} onLayout={e => setHeight(e.nativeEvent.layout.height)}>
      {children}
    </View>
  </Animated.View>;
}
