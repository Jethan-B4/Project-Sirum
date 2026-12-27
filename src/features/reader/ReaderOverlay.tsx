import { MotionModal } from '@/components/ui/MotionModal';
import { useMotion } from '@/components/ui/useMotion';
import { ReadingDimmer } from '@/components/ui/ReadingDimmer';
import React, { createContext, useEffect, useLayoutEffect, useState } from 'react';
import { Animated, BackHandler, Easing, StyleSheet, View } from 'react-native';

export const ReaderMotion = createContext({ duration: 0, slide: false, pop: false, turn: false });

// Keep the last visible image or linked passage on screen while its backdrop fades.
const OverlayContents = React.memo(function OverlayContents({ children }: { visible: boolean; children: React.ReactNode }) {
  return <>{children}</>;
}, (previous, next) => !next.visible || previous.children === next.children);

/** Keep the surface mounted through dismissal so interrupted transitions reverse in place. */
export function ReaderOverlay({ visible, inline, search, onClose, onShow, children }: {
  visible: boolean; inline?: boolean; search?: boolean; onClose(): void; onShow?(): void; children: React.ReactNode;
}) {
  const { duration } = useMotion();
  const [mounted, setMounted] = useState(visible);
  const [progress] = useState(() => new Animated.Value(0));
  if (inline && visible && !mounted) setMounted(true);
  if (inline && !visible && !duration && mounted) setMounted(false);
  useLayoutEffect(() => {
    if (!inline) return;
    const target = visible ? 1 : 0;
    if (!duration || (!mounted && !visible)) {
      progress.setValue(target);
      return;
    }
    const animation = Animated.timing(progress, { toValue: target, duration: Math.round(duration * (visible ? 0.6 : 0.45)), easing: Easing.out(Easing.cubic),
      useNativeDriver: true, isInteraction: false });
    animation.start(({ finished }) => { if (finished && !visible) setMounted(false); });
    return () => animation.stop();
  }, [inline, visible, mounted, duration, progress]);
  useEffect(() => {
    if (!inline || !visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [inline, visible, onClose]);
  if (!inline) return <MotionModal search={search} visible={visible} onShow={onShow}
    statusBarTranslucent navigationBarTranslucent supportedOrientations={['portrait', 'landscape']} onRequestClose={onClose}>
    <View style={{ flex: 1 }} accessibilityViewIsModal>
      {children}
      <ReadingDimmer />
    </View>
  </MotionModal>;
  if (!visible && !mounted) return null;
  return <Animated.View pointerEvents={visible ? 'box-none' : 'none'} accessibilityElementsHidden={!visible}
    importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'} style={[StyleSheet.absoluteFill, { zIndex: 20, opacity: progress }]}>
    <OverlayContents visible={visible}>{children}</OverlayContents>
  </Animated.View>;
}
