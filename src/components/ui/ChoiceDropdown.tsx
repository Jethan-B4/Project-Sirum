import Animated from 'react-native-reanimated';
import { usePopupMotion } from './usePopupMotion';
import { RippleButton } from '@/components/ui/RippleButton';
import { ThemedScrollView as ScrollView } from '@/components/ui/ThemedScrollView';
import { ReadingDimmer } from '@/components/ui/ReadingDimmer';
import { type ComponentRef, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/theme/ThemeProvider';
import { contrastText } from '@/lib/color';
import { Icon } from './icon';

export type ChoiceProps<T extends string | number | boolean> = {
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  disabledOption?: NoInfer<T>;
  fontForOption?: (value: NoInfer<T>) => string;
};

export function ChoiceDropdown<T extends string | number | boolean>({
  options, value, onChange, disabled, disabledOption, fontForOption,
}: ChoiceProps<T>) {
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const [open, setOpen] = useState(false);
  type Rect = { x: number; y: number; width: number; height: number };
  const [placement, setPlacement] = useState<{ anchor: Rect; frame: Rect }>();
  const generation = useRef(0);
  const shown = useRef(false);
  const [menuReady, setMenuReady] = useState(false);
  const { fontScale } = useWindowDimensions();
  const motion = usePopupMotion();
  const insets = useSafeAreaInsets();
  const { colors, accent, appFont } = useAppTheme();
  const current = options.find(([key]) => key === value)?.[1] ?? String(value);
  const textStyle = (key: T) => ({ fontFamily: fontForOption?.(key) ?? appFont, color: colors.tx, fontSize: 16 });
  const overlayRoot = useRef<ComponentRef<typeof View>>(null);
  function measureOverlay() {
    if (!shown.current) return;
    const request = ++generation.current;
    overlayRoot.current?.measureInWindow((x, y, width, height) => {
      if (!width || !height || generation.current !== request) return;
      const frame = { x, y, width, height };
      trigger.current?.measureInWindow((x, y, width, height) => {
        if (width && height && generation.current === request) {
          setPlacement({ frame, anchor: { x, y, width, height } });
        }
      });
    });
  }
  function close() {
    generation.current++;
    shown.current = false;
    setMenuReady(false);
    setOpen(false);
    setPlacement(undefined);
  }
  const { anchor, frame } = placement ?? {};
  const gap = 8;
  const triggerTop = (anchor?.y ?? 0) - (frame?.y ?? 0);
  const triggerBottom = triggerTop + (anchor?.height ?? 0);
  const topLimit = insets.top + 6;
  const bottomLimit = (frame?.height ?? 0) - insets.bottom - 6;
  const below = Math.max(0, bottomLimit - triggerBottom - gap);
  const above = Math.max(0, triggerTop - gap - topLimit);
  const rowHeight = Math.max(44, Math.ceil(24 * fontScale) + 16);
  const up = below < options.length * (rowHeight + 6) + 2 && above > below;
  const menuWidth = Math.min(anchor?.width ?? 0, (frame?.width ?? 0) - insets.left - insets.right - 12);
  return <>
    <RippleButton ref={trigger} accessibilityRole="combobox" accessibilityLabel={current}
      accessibilityState={{ expanded: open, disabled }} disabled={disabled} onPress={() => setOpen(true)} style={{ borderColor: open ? 'transparent' : colors.ln, backgroundColor: 'transparent' }}
      className="my-1 min-h-11 rounded-xl border border-line px-3 flex-row items-center justify-between">
      <Text style={[textStyle(value), { flex: 1 }]}>{current}</Text><Icon name={open ? 'chevron-up' : 'chevron-down'} size={17} />
    </RippleButton>
    {open && <Modal onShow={() => { shown.current = true; measureOverlay(); }} transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent
      supportedOrientations={['portrait', 'landscape']} onRequestClose={close}>
      <View ref={overlayRoot} collapsable={false} style={{ flex: 1 }} onLayout={measureOverlay} onAccessibilityEscape={close}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss choices" onPress={close} style={StyleSheet.absoluteFill} />
        {frame && anchor && <Animated.View entering={motion?.enter} accessibilityViewIsModal accessibilityElementsHidden={!menuReady}
          importantForAccessibility={menuReady ? 'auto' : 'no-hide-descendants'}
          onLayout={e => setMenuReady(e.nativeEvent.layout.height > 2)} style={{ opacity: menuReady ? 1 : 0, transformOrigin: ['50%', up ? '100%' : '0%', 0],
          position: 'absolute', left: Math.max(insets.left + 6, Math.min(anchor.x - frame.x, frame.width - insets.right - menuWidth - 6)),
          ...(up ? { bottom: frame.height - triggerTop + gap } : { top: triggerBottom + gap }),
          width: menuWidth, maxHeight: up ? above : below, backgroundColor: colors.sf, borderColor: colors.mu,
          borderWidth: 1, borderRadius: 12, overflow: 'hidden', elevation: 8,
        }}>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            {options.map(([key, label]) => <RippleButton key={String(key)} accessibilityRole="radio" disabled={key === disabledOption}
              rippleColor={key === value ? contrastText(accent.hex) : undefined}
              accessibilityState={{ checked: key === value, disabled: key === disabledOption }} onPress={() => { close(); onChange(key); }}
              style={{ minHeight: rowHeight, opacity: key === disabledOption ? 0.45 : 1, paddingHorizontal: 12, paddingVertical: 6, flexDirection: 'row',
                alignItems: 'center', gap: 8, borderRadius: 8, margin: 3, backgroundColor: key === value ? accent.hex : colors.sf }}>
              <Text style={[textStyle(key), { flex: 1 }, key === value && { color: contrastText(accent.hex), fontWeight: 'bold' }]}>{label}</Text>
              {key === value && <Icon name="checkmark" size={18} tone={contrastText(accent.hex)} />}
            </RippleButton>)}
          </ScrollView>
          <ReadingDimmer />
        </Animated.View>}
      </View>
    </Modal>}
  </>;
}
