import Animated from 'react-native-reanimated';
import { usePopupMotion } from '@/components/ui/usePopupMotion';
import { ReaderOverlay } from './ReaderOverlay';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Anchor both reader menus to the toolbar's trailing edge inside the safe area. */
export function ReaderOptionsPopup({ visible, onClose, toolbarHeight, wide, page, children }: {
  visible: boolean; onClose(): void; toolbarHeight: number; wide?: boolean; page?: string; children: React.ReactNode;
}) {
  const motion = usePopupMotion();
  const insets = useSafeAreaInsets();
  return (
    <ReaderOverlay visible={visible} inline onClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss reader options"
        style={[StyleSheet.absoluteFill, wide && { backgroundColor: 'rgba(0,0,0,0.38)' }]} onPress={onClose} />
      <View pointerEvents="box-none" style={{ flex: 1, alignItems: 'flex-end', marginLeft: insets.left + 12,
        marginRight: insets.right + 12, marginTop: toolbarHeight + 4, marginBottom: insets.bottom + 8 }}>
        <Animated.View entering={motion?.enter} layout={wide ? motion?.layout : undefined} className="rounded-xl bg-surface-2 overflow-hidden border border-line"
          style={{ transformOrigin: [wide ? '80%' : '96%', '0%', 0], width: '100%', maxWidth: wide ? 288 : 280, maxHeight: wide ? '78%' : '100%' }}>
          {wide ? <Animated.View key={page} entering={motion?.reveal} style={{ flexShrink: 1 }}>
            {children}
          </Animated.View> : children}
        </Animated.View>
      </View>
    </ReaderOverlay>
  );
}
