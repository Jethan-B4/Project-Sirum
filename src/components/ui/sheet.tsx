import { ThemedScrollView as ScrollView } from '@/components/ui/ThemedScrollView';
import { ReadingDimmer } from '@/components/ui/ReadingDimmer';
import { useScrollIndicator } from '@/features/settings/SettingsProvider';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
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
  const reduced = useReducedMotion();
  return <Modal supportedOrientations={['portrait', 'landscape']} visible={visible} transparent animationType={reduced ? "none" : "fade"}
    onRequestClose={props.onClose} statusBarTranslucent navigationBarTranslucent>
    <KeyboardAvoidingView style={{ flex: 1 }} enabled={props.avoidKeyboard && Platform.OS === 'ios'} behavior="padding">
      <SheetPanel {...props} />
    </KeyboardAvoidingView>
  </Modal>;
}

function SheetPanel({ onClose, title, children, footer, scrollEnabled = true }: Omit<SheetProps, 'visible'>) {
  const showScrollbar = useScrollIndicator('main');
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [available, setAvailable] = useState(windowHeight);
  const [bodyHeight, setBodyHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const padding = Math.max(12, insets.bottom + 8);
  const maximum = Math.max(1, available - insets.top - 12);
  const compact = Math.min(maximum * 0.68, bodyHeight ? bodyHeight + 44 + footerHeight + padding : maximum * 0.68);
  const [height] = useState(() => new Animated.Value(compact));
  const snap = useCallback((target: number) => {
    height.stopAnimation();
    if (reduced) height.setValue(target);
    else Animated.timing(height, { toValue: target, duration: 170, useNativeDriver: false }).start();
  }, [height, reduced]);
  useEffect(() => { snap(expanded ? maximum : compact); }, [compact, maximum, expanded, snap]);

  const gesture = useMemo(() => {
    let start = compact;
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > 5 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => { height.stopAnimation(current => { start = current; }); },
      onPanResponderMove: (_, g) => height.setValue(Math.max(44, Math.min(maximum, start - g.dy))),
      onPanResponderRelease: (_, g) => {
        if (!expanded && (g.dy > Math.min(92, compact * 0.25) || (g.dy > 26 && g.vy > 0.8))) { onClose(); return; }
        const next = Math.abs(g.dy) < 15 ? expanded : g.dy < 0;
        setExpanded(next);
        snap(next ? maximum : compact);
      },
      onPanResponderTerminate: () => snap(expanded ? maximum : compact),
    });
  }, [compact, expanded, height, maximum, onClose, snap]);

  return <View style={{ flex: 1, justifyContent: 'flex-end' }} onLayout={e => setAvailable(e.nativeEvent.layout.height)}>
    <Pressable accessibilityRole="button" accessibilityLabel="Close sheet" className="absolute inset-0 bg-black/55" onPress={onClose} />
    <Animated.View className="bg-surface rounded-t-[20px] overflow-hidden" style={{ height, paddingBottom: padding }}>
      <View {...gesture.panHandlers}>
        <Pressable accessibilityRole="button" accessibilityLabel={expanded ? 'Collapse sheet' : 'Expand sheet'}
          accessibilityState={{ expanded }} onPress={() => setExpanded(v => !v)} className="h-11 items-center justify-center">
          <View className="h-1 w-10 rounded-full bg-line" />
        </Pressable>
      </View>
      <ScrollView style={{ flex: 1 }} scrollEnabled={scrollEnabled} showsVerticalScrollIndicator={showScrollbar}
        onContentSizeChange={(_, h) => setBodyHeight(h)} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }}>
        {title && <Text accessibilityRole="header" className="font-ui text-tx text-base font-semibold">{title}</Text>}
        {children}
      </ScrollView>
      {footer && <View onLayout={e => setFooterHeight(e.nativeEvent.layout.height)}>{footer}</View>}
      <ReadingDimmer />
    </Animated.View>
  </View>;
}
