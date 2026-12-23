import React, { useLayoutEffect, useState } from 'react';
import { Animated, Easing, Modal, type ModalProps } from 'react-native';
import { useMotion } from './useMotion';

// Preserve the outgoing contents while a panel fades, even if the caller clears its data.
const Contents = React.memo(function Contents({ children }: { visible: boolean; children: React.ReactNode }) {
  return <>{children}</>;
}, (previous, next) => !next.visible || previous.children === next.children);

export function MotionModal({ visible, children, ...props }: ModalProps & { visible: boolean }) {
  const { duration, style } = useMotion();
  const [mounted, setMounted] = useState(visible);
  const [opacity] = useState(() => new Animated.Value(0));
  if (visible && !mounted) setMounted(true);
  useLayoutEffect(() => {
    if (!mounted) return;
    const animation = Animated.timing(opacity, {
      toValue: visible ? 1 : 0, duration: visible ? duration : Math.round(duration * 0.65),
      easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
    });
    animation.start(({ finished }) => { if (finished && !visible) setMounted(false); });
    return () => animation.stop();
  }, [visible, mounted, duration, opacity]);
  if (!mounted) return null;
  return <Modal {...props} visible transparent animationType="none">
    <Animated.View style={{ flex: 1, opacity: duration ? opacity : 1,
      transform: !duration ? undefined : style === 'pop' ? [{ scale: opacity.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] :
        style === 'slide' ? [{ translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [32, 0] }) }] : undefined }} pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible} importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}>
      <Contents visible={visible}>{children}</Contents>
    </Animated.View>
  </Modal>;
}
