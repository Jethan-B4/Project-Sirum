import { useTranslate } from '@/features/settings/useTranslate';
import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/theme/ThemeProvider';
import { contrastText } from '@/lib/color';
import { Icon, type IconName } from './icon';
import { MotionModal } from './MotionModal';
import { PrimaryButton } from './controls';

type Prompt = {
  title: string; message: string; action: string; icon: IconName;
  destructive: boolean; onConfirm(): void;
};
const Confirmation = createContext<((prompt: Prompt) => void) | null>(null);

export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const t = useTranslate();
  const { accent } = useAppTheme();
  const safe = useSafeAreaInsets();
  const [prompt, setPrompt] = useState<Prompt>();
  const active = useRef<Prompt | null>(null);
  const pending = useRef<(() => void) | null>(null);
  const fill = prompt?.destructive ? '#b3261e' : accent.acb;
  function dismiss(accept = false) {
    const request = active.current;
    if (!request) return;
    active.current = null;
    setPrompt(undefined);
    if (!accept) return;
    // iOS must finish closing this dialog before presenting a document picker.
    if (Platform.OS === 'ios') pending.current = request.onConfirm;
    else request.onConfirm();
  }
  return <Confirmation.Provider value={request => {
    if (active.current || pending.current) return;
    active.current = request;
    setPrompt(request);
  }}>
    {children}
    <MotionModal visible={!!prompt} statusBarTranslucent navigationBarTranslucent
      onRequestClose={() => dismiss()} onDismiss={() => {
        const run = pending.current;
        pending.current = null;
        run?.();
      }}>
      <View className="flex-1 items-center justify-center bg-black/60"
        style={{ paddingHorizontal: Math.max(safe.left, safe.right) + 20, paddingVertical: Math.max(safe.top, safe.bottom) + 12 }}>
        <Pressable accessible={false} className="absolute inset-0" onPress={() => dismiss()} />
        {prompt && <View accessibilityViewIsModal onAccessibilityEscape={() => dismiss()}
          className="w-full max-w-[420px] max-h-full rounded-2xl border border-line bg-surface p-4">
          <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled">
            <View className="flex-row items-center gap-3">
              <View className="rounded-xl p-2" style={{ backgroundColor: fill }}>
                <Icon name={prompt.destructive ? 'warning-outline' : prompt.icon} tone={contrastText(fill)} />
              </View>
              <Text accessibilityRole="header" className="flex-1 font-ui font-semibold text-tx text-lg">{t(prompt.title)}</Text>
            </View>
            <Text className="font-ui text-tx text-base my-4">{t(prompt.message)}</Text>
            <View className="flex-row flex-wrap justify-end gap-x-1 border-t border-line pt-2">
              <PrimaryButton ghost label="Cancel" onPress={() => dismiss()} />
              <PrimaryButton label={prompt.action} destructive={prompt.destructive} onPress={() => dismiss(true)} />
            </View>
          </ScrollView>
        </View>}
      </View>
    </MotionModal>
  </Confirmation.Provider>;
}

export function useConfirmation(icon: IconName = 'help-circle-outline') {
  const show = useContext(Confirmation);
  if (!show) throw new Error('Missing ConfirmationProvider');
  return (title: string, message: string, action: string, onConfirm: () => void, destructive = false) => {
    show({ title, message, action, onConfirm, destructive, icon });
  };
}
