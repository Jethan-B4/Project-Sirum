import React, { useContext, useLayoutEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { ModalProgress, RetainedContent } from './MotionModal';
import { useMotion } from './useMotion';

// Keep the toolbar in place while the search surface grows out of its trailing action.
// The field and its text move separately so glyphs and touch targets never stretch.
function searchStyles(progress: Animated.Value | null, inset: number) {
  if (!progress) return {};
  const reveal = progress.interpolate({ inputRange: [0, 0.34, 0.78, 1], outputRange: [0, 0, 1, 1] });
  return {
    surface: {
      opacity: progress.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 1, 1] }),
      transform: [
        { translateX: progress.interpolate({ inputRange: [0, 0.75, 1], outputRange: [-inset, 0, 0] }) },
        { scaleX: progress.interpolate({ inputRange: [0, 0.75, 1], outputRange: [0.12, 1, 1] }) },
      ],
    },
    input: { opacity: reveal, transform: [{ translateX: progress.interpolate({ inputRange: [0, 0.75, 1], outputRange: [28, 0, 0] }) }] },
  };
}

export function SearchField({ children }: { children: React.ReactNode }) {
  const styles = searchStyles(useContext(ModalProgress), 46);
  return <View className="flex-1">
    <Animated.View pointerEvents="none" className="absolute inset-0 rounded-full bg-surface-2 border border-line"
      style={[{ transformOrigin: 'right center' }, styles.surface]} />
    <Animated.View style={styles.input}>{children}</Animated.View>
  </View>;
}

export function SearchBody({ children }: { children: React.ReactNode }) {
  const progress = useContext(ModalProgress);
  const { height: screenHeight } = useWindowDimensions();
  const [measuredHeight, setMeasuredHeight] = useState(0);
  const height = measuredHeight || screenHeight;
  // Move a clip and its contents in opposite directions. The list keeps its full
  // layout during the reveal, including when Android resizes for the keyboard.
  const slide = (from: number) => progress ? { transform: [{ translateY: progress.interpolate({
    inputRange: [0, 0.14, 1], outputRange: [from, from, 0],
  }) }] } : undefined;
  return <View style={styles.clip} onLayout={e => setMeasuredHeight(e.nativeEvent.layout.height)}>
    <Animated.View style={[styles.clip, slide(-height)]}>
      <Animated.View className="flex-1 bg-surface" style={slide(height - 16)}>{children}</Animated.View>
    </Animated.View>
  </View>;
}

export function SearchHeader({ open, children, toolbar, inset = 12 }: {
  open: boolean; children: React.ReactNode; toolbar: React.ReactNode; inset?: number;
}) {
  const { duration } = useMotion();
  const [progress] = useState(() => new Animated.Value(Number(open)));
  const [mounted, setMounted] = useState(open);
  const [expanded, setExpanded] = useState(open);
  if (!open && expanded) setExpanded(false);
  if (open && !mounted) setMounted(true);
  if (!open && mounted && !duration) setMounted(false);
  useLayoutEffect(() => {
    if (!duration || !mounted) {
      progress.setValue(Number(open));
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: Number(open), duration: Math.round(duration * (open ? 0.84 : 0.6)),
      easing: Easing.inOut(Easing.cubic), useNativeDriver: true, isInteraction: false,
    });
    animation.start(({ finished }) => {
      if (!finished) return;
      if (open) setExpanded(true);
      else setMounted(false);
    });
    return () => animation.stop();
  }, [duration, mounted, open, progress]);
  const motion = searchStyles(duration ? progress : null, inset);
  return <View>
    {(!open || (duration > 0 && !expanded)) && <View key="toolbar" collapsable={false}
      pointerEvents={open ? 'none' : 'auto'} accessibilityElementsHidden={open}
      importantForAccessibility={open ? 'no-hide-descendants' : 'auto'} style={open ? StyleSheet.absoluteFill : undefined}>
      {toolbar}
    </View>}
    {mounted && <View key="search" pointerEvents={open ? 'auto' : 'none'} accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'} style={!open ? StyleSheet.absoluteFill : undefined}>
      <Animated.View className="absolute inset-0 bg-bg" style={[{ transformOrigin: 'right center' }, motion.surface]} />
      <Animated.View style={motion.input}>
        <RetainedContent visible={open}>{children}</RetainedContent>
      </Animated.View>
    </View>}
  </View>;
}

const styles = StyleSheet.create({ clip: { flex: 1, overflow: 'hidden' } });
