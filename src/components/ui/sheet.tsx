import { ModalProgress, MotionModal } from '@/components/ui/MotionModal';
import { useTranslate } from '@/features/settings/useTranslate';
import { ThemedScrollView as ScrollView } from '@/components/ui/ThemedScrollView';
import { ReadingDimmer } from '@/components/ui/ReadingDimmer';
import { useMotion } from './useMotion';
import { useScrollIndicator } from '@/features/settings/SettingsProvider';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { Animated as Native, KeyboardAvoidingView, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { GestureDetector, GestureHandlerRootView, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface SheetProps {
  visible: boolean;
  onClose(): void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scrollEnabled?: boolean;
  avoidKeyboard?: boolean;
}

export function BottomSheet({ visible, ...props }: SheetProps) {
  return <MotionModal motion="sheet" supportedOrientations={['portrait', 'landscape']} visible={visible}
    onRequestClose={props.onClose} statusBarTranslucent navigationBarTranslucent>
    <GestureHandlerRootView style={{ flex: 1 }}><KeyboardAvoidingView style={{ flex: 1 }} enabled={!!props.avoidKeyboard} behavior="padding">
      <SheetPanel {...props} />
    </KeyboardAvoidingView></GestureHandlerRootView>
  </MotionModal>;
}

function SheetPanel({ onClose, title, children, footer, avoidKeyboard, scrollEnabled = true }: Omit<SheetProps, 'visible'>) {
  const t = useTranslate();
  const showScrollbar = useScrollIndicator('main');
  const { duration } = useMotion();
  const progress = React.useContext(ModalProgress);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [available, setAvailable] = useState(windowHeight);
  const [bodyHeight, setBodyHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const padding = Math.max(12, insets.bottom + 8);
  const maximum = Math.max(1, available - insets.top - 12);
  // Let a form use the space left above the keyboard, including its action row.
  const limit = avoidKeyboard && available < 600 ? maximum : maximum * 0.68;
  const compact = Math.min(limit, bodyHeight ? bodyHeight + 44 + footerHeight + padding : limit);
  const height = useSharedValue(compact);
  const start = useSharedValue(0);
  const dragging = useSharedValue(false);

  const ready = bodyHeight > 0 && (!footer || footerHeight > 0);
  const measured = useRef(false);
  useLayoutEffect(() => {
    if (dragging.get() || !ready) return;
    const target = expanded ? maximum : compact;
    // Don't animate down from the provisional scroll viewport on first measurement.
    height.set(measured.current && duration ? withTiming(target, { duration }) : target);
    measured.current = true;
  }, [compact, maximum, expanded, height, dragging, duration, ready]);
  const panelStyle = useAnimatedStyle(() => ({ height: height.get() }));
  const pan = usePanGesture({
    activeOffsetY: [-4, 4], maxPointers: 1, shouldCancelWhenOutside: false,
    onActivate: () => {
      'worklet';
      dragging.set(true);
      cancelAnimation(height);
      start.set(height.get());
    },
    onUpdate: e => {
      'worklet';
      height.set(Math.min(maximum, Math.max(44, start.get() - e.translationY)));
    },
    onDeactivate: e => {
      'worklet';
      dragging.set(false);
      const dy = e.translationY;
      if (!e.canceled && !expanded && (dy > Math.min(92, compact * 0.25) || (dy > 26 && e.velocityY > 800))) {
        scheduleOnRN(onClose);
        return;
      }
      const next = e.canceled || Math.abs(dy) < 15 ? expanded : dy < 0;
      height.set(withTiming(next ? maximum : compact, { duration }));
      if (next !== expanded) scheduleOnRN(setExpanded, next);
    },
  });
  const toggle = () => setExpanded(value => !value);
  const tap = useTapGesture({ maxDistance: 6, onActivate: () => { 'worklet'; scheduleOnRN(toggle); } });
  const grip = useCompetingGestures(pan, tap);

  return <View style={{ flex: 1, justifyContent: 'flex-end' }} onLayout={e => setAvailable(e.nativeEvent.layout.height)}>
    <Native.View style={[StyleSheet.absoluteFill, { opacity: progress ?? 1 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close sheet" className="flex-1 bg-black/55" onPress={onClose} />
    </Native.View>
    <Native.View style={{ opacity: ready ? 1 : 0, transform: progress ? [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [expanded ? maximum : compact, 0] }) },
    ] : undefined }}>
      <Animated.View className="bg-surface border-t border-line rounded-t-[20px] overflow-hidden" style={[panelStyle, { paddingBottom: padding }]}>
        <GestureDetector gesture={grip}>
          <View collapsable={false} accessible accessibilityRole="button" accessibilityLabel={expanded ? 'Collapse sheet' : 'Expand sheet'}
            accessibilityState={{ expanded }} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={toggle}
            className="h-11 items-center justify-center">
            <View className="h-1 w-10 rounded-full bg-line" />
          </View>
        </GestureDetector>
        <ScrollView style={{ flex: 1 }} scrollEnabled={scrollEnabled} showsVerticalScrollIndicator={showScrollbar}
          onContentSizeChange={(_, h) => setBodyHeight(h)} keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }}>
          {title && <Text accessibilityRole="header" className="font-ui text-tx text-base font-semibold">{t(title)}</Text>}
          {children}
        </ScrollView>
        {footer && <View onLayout={e => setFooterHeight(e.nativeEvent.layout.height)}>{footer}</View>}
        <ReadingDimmer />
      </Animated.View>
    </Native.View>
  </View>;
}
