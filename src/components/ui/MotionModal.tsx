import React, { useLayoutEffect, useState } from 'react';
import { Animated, Easing, Modal, type ModalProps } from 'react-native';
import { ButtonHints } from './ButtonHint';
import { useMotion } from './useMotion';

// Preserve the outgoing contents while a panel fades, even if the caller clears its data.
export const RetainedContent = React.memo(function RetainedContent({ children }: { visible: boolean; children: React.ReactNode }) {
  return <>{children}</>;
}, (previous, next) => !next.visible || previous.children === next.children);

// Sheets and search animate their own surfaces while sharing the modal's exit lifetime.
export const ModalProgress = React.createContext<Animated.Value | null>(null);

export function MotionModal({ visible, children, motion, onShow, ...props }: ModalProps & { visible: boolean; motion?: 'sheet' | 'search' }) {
  const { duration, style } = useMotion();
  const [mounted, setMounted] = useState(visible);
  const [shown, setShown] = useState(false);
  const [opacity] = useState(() => new Animated.Value(duration ? 0 : Number(visible)));
  if (visible && !mounted) setMounted(true);
  if (!visible && mounted && (!duration || (motion && !shown))) setMounted(false);
  if (!mounted && shown) setShown(false);
  useLayoutEffect(() => {
    if (!mounted) return;
    if (!duration || (motion && !shown)) {
      opacity.setValue(duration ? 0 : Number(visible));
      return;
    }
    const animation = Animated.timing(opacity, {
      toValue: visible ? 1 : 0, duration: visible ? duration : Math.round(duration * 0.78),
      easing: motion ? Easing.inOut(Easing.cubic) : Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
    });
    animation.start(({ finished }) => { if (finished && !visible) setMounted(false); });
    return () => animation.stop();
  }, [visible, mounted, duration, opacity, shown, motion]);
  // Keep the native host alive for iOS callbacks that launch another presentation.
  if (!mounted && !props.onDismiss) return null;
  return <Modal {...props} visible={mounted} transparent animationType="none" onShow={event => {
    if (motion) setShown(true);
    onShow?.(event);
  }}>
    <Animated.View style={{ flex: 1, opacity: duration && !motion ? opacity : 1,
      transform: !duration || motion ? undefined : style === 'pop' ? [{ scale: opacity.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] :
        style === 'slide' ? [{ translateX: opacity.interpolate({ inputRange: [0, 1], outputRange: [32, 0] }) }] :
        style === 'up' ? [{ translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [32, 0] }) }] : undefined }} pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible} importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}>
      <ModalProgress.Provider value={motion && duration ? opacity : null}>
        <ButtonHints><RetainedContent visible={visible}>{children}</RetainedContent></ButtonHints>
      </ModalProgress.Provider>
    </Animated.View>
  </Modal>;
}
