import { ReadingDimmer } from '@/components/ui/ReadingDimmer';
import { useScrollIndicator } from '@/features/settings/SettingsProvider';
import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDismissSwipe } from './useDismissSwipe';

/**
 * Bottom sheet (prototype `.sheet`): scrim + rounded panel sliding from the
 * bottom. Used for the library filter/sort sheet and the reader display sheet.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  children,
  footer,
  scrollEnabled = true,
  avoidKeyboard = false,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scrollEnabled?: boolean;
  avoidKeyboard?: boolean;
}) {
  const showScrollbar = useScrollIndicator('main');
  const insets = useSafeAreaInsets();
  const swipe = useDismissSwipe('down', onClose);
  return (
    <Modal
      supportedOrientations={['portrait', 'landscape']}
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end' }} enabled={avoidKeyboard && Platform.OS === 'ios'} behavior="padding">
        <Pressable accessibilityRole="button" accessibilityLabel="Close sheet" className="absolute inset-0 bg-black/55" onPress={onClose} />
        <View
          className="bg-surface rounded-t-[20px] max-h-[82%]"
          style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}>
          <View {...swipe} className="h-9 items-center justify-center">
            <View className="h-1 w-10 rounded-full bg-line" />
          </View>
          <ScrollView scrollEnabled={scrollEnabled} style={{ flexShrink: 1 }} showsVerticalScrollIndicator={showScrollbar} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            {title ? <Text className="font-ui text-tx text-base font-semibold">{title}</Text> : null}
            {children}
          </ScrollView>
          {footer}
          <ReadingDimmer />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
