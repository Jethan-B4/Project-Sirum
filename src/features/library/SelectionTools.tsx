import { useTranslate } from '@/features/settings/useTranslate';
import { ButtonHints, useButtonHint } from '@/components/ui/ButtonHint';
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

export function MoreMenu({ children, trigger, triggerLabel, triggerFrame }: {
  triggerLabel?: string;
  triggerFrame?: React.ComponentProps<typeof RippleButton>['rippleFrame'];
  children(close: () => void): React.ReactNode;
  trigger?: React.ReactNode;
}) {
  const t = useTranslate();
  const anchor = useRef<React.ComponentRef<typeof View>>(null);
  const [position, setPosition] = useState<{ top: number; left: number }>();
  const open = () => anchor.current?.measureInWindow((x, y, _w, h) => setPosition({ top: y + h, left: x }));
  const { width, height } = useWindowDimensions();
  const { bottom, left, right, top: inset } = useSafeAreaInsets();
  const available = Math.max(0, width - left - right - 24);
  const { reduced } = useMotion();
  const close = () => setPosition(undefined);
  return <>
    <View ref={anchor} collapsable={false}>
      {trigger ? <RippleButton accessibilityRole="button" accessibilityLabel={triggerLabel} rippleFrame={triggerFrame}
        className="w-11 h-12 items-center justify-center" onPress={open}>{trigger}</RippleButton> : <SelectionButton icon="ellipsis-vertical" label="More" onPress={open} />}
    </View>
    <Modal visible={position != null} transparent statusBarTranslucent navigationBarTranslucent animationType={reduced ? 'none' : 'fade'} onRequestClose={close}>
      <ButtonHints>
      <View className={trigger ? 'flex-1 items-start' : 'flex-1 items-end'} onAccessibilityEscape={close}
        style={{ paddingTop: Math.max(inset + 6, Math.min(position?.top ?? 0, height / 3)),
          paddingLeft: trigger ? Math.max(left + 12, Math.min(position?.left ?? 0, width - right - 224)) : left + 12,
          paddingRight: right + 12, paddingBottom: bottom + 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={close} className="absolute inset-0 bg-black/30" />
        <ScrollView keyboardShouldPersistTaps="handled" style={{ minWidth: Math.min(184, available),
          maxWidth: Math.min(360, available), flexGrow: 0, flexShrink: 1, elevation: 8 }}
          className="rounded-2xl border border-line bg-surface" contentContainerStyle={{ paddingVertical: 4 }}>
          {children(close)}
        </ScrollView>
      </View>
      </ButtonHints>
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
      className="flex-row items-center gap-2 min-h-[48px] px-3 py-2" style={{ opacity: action.disabled ? 0.44 : 1 }}>
      <Icon name={action.icon} size={21} />
      <Text className="font-ui text-tx shrink text-base">{t(action.label)}</Text>
    </RippleButton>)}</MoreMenu>
  </View>;
}
