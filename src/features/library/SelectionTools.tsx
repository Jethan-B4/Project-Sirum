import { useTranslate } from '@/features/settings/useTranslate';
import { useButtonHint } from '@/components/ui/ButtonHint';
import { useButtonSize } from '@/components/ui/useButtonSize';
import React, { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RippleButton } from '@/components/ui/RippleButton';
import { useMotion } from '@/components/ui/useMotion';
import { Icon, IconPressable, type IconName } from '@/components/ui/icon';

export type SelectionAction = 'all' | 'invert' | 'none';

export function SelectionButton({ icon, label, crossed, disabled, onPress }: {
  icon: IconName; label: string; crossed?: boolean; disabled?: boolean; onPress(): void;
}) {
  const t = useTranslate();
  const size = useButtonSize();
  const hint = useButtonHint(t(label));
  return <IconPressable {...hint} accessibilityRole="button" accessibilityLabel={t(label)} accessibilityState={{ disabled }}
    className="items-center justify-center" style={{ width: size.target, height: size.target }}
    onPress={() => { if (!disabled) onPress(); }}>
    <View style={{ opacity: disabled ? 0.45 : 1, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size.icon} />
      {crossed && <View className="absolute"><Icon name="close" size={14} /></View>}
    </View>
  </IconPressable>;
}

type Action = { label: string; icon: IconName; disabled?: boolean; onPress(): void };

export function MoreMenu({ children }: { children(close: () => void): React.ReactNode }) {
  const t = useTranslate();
  const anchor = useRef<React.ComponentRef<typeof View>>(null);
  const [top, setTop] = useState<number>();
  const { height } = useWindowDimensions();
  const { bottom, right, top: inset } = useSafeAreaInsets();
  const { reduced } = useMotion();
  const close = () => setTop(undefined);
  return <>
    <View ref={anchor} collapsable={false}>
      <SelectionButton icon="ellipsis-vertical" label="More"
        onPress={() => anchor.current?.measureInWindow((_, y, _w, h) => setTop(y + h))} />
    </View>
    <Modal visible={top != null} transparent statusBarTranslucent animationType={reduced ? 'none' : 'fade'} onRequestClose={close}>
      <View className="flex-1 items-end" style={{ paddingTop: Math.max(inset, Math.min(top ?? 0, height / 3)), paddingRight: right + 12, paddingBottom: bottom + 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={close} className="absolute inset-0 bg-black/30" />
        <ScrollView style={{ maxWidth: 320, width: '90%', flexGrow: 0, elevation: 8 }}
          className="rounded-2xl border border-line bg-surface" contentContainerStyle={{ paddingVertical: 6 }}>
          {children(close)}
        </ScrollView>
      </View>
    </Modal>
  </>;
}

export function SelectionTools({ onChange, actions, count, selected }: {
  onChange(action: SelectionAction): void; actions: Action[]; count: number; selected: number;
}) {
  const t = useTranslate();
  const menu: Action[] = [
    { icon: 'swap-vertical', label: 'Invert selection', disabled: !count, onPress: () => onChange('invert') },
    ...actions,
  ];
  return <View className="flex-row items-center">
    <SelectionButton icon="checkbox-outline" label="Select all" disabled={selected === count} onPress={() => onChange('all')} />
    <SelectionButton icon="square-outline" crossed label="Unselect all" disabled={!selected} onPress={() => onChange('none')} />
    <MoreMenu>{close => menu.map(action => <RippleButton key={action.label} accessibilityRole="button" disabled={action.disabled}
      accessibilityState={{ disabled: action.disabled }} accessibilityLabel={t(action.label)}
      onPress={() => { close(); action.onPress(); }}
      className="flex-row items-center gap-3 min-h-12 px-4 py-3" style={{ opacity: action.disabled ? 0.44 : 1 }}>
      <Icon name={action.icon} size={21} />
      <Text className="font-ui text-tx flex-1 text-base">{t(action.label)}</Text>
    </RippleButton>)}</MoreMenu>
  </View>;
}
