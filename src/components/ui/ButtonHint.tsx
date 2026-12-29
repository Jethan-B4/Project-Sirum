import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Text, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/theme/ThemeProvider';

type Hint = { label: string; x: number; y: number };
const HintContext = createContext<React.Dispatch<React.SetStateAction<Hint | null>>>(() => {});

/** Keep the original responder active. A native Modal would interrupt the hold. */
export function ButtonHints({ children }: { children: React.ReactNode }) {
  const [hint, setHint] = useState<Hint | null>(null);
  const { width, height } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const space = Math.min(244, width - safe.left - safe.right - 16);
  return <HintContext.Provider value={setHint}>
    {children}
    {hint && <View pointerEvents="none" style={{ position: 'absolute', zIndex: 1200, width: space,
      left: Math.max(safe.left + 8, Math.min(hint.x - space / 2, width - safe.right - space - 8)),
      ...(hint.y > height / 2 ? { bottom: height - hint.y + 40 } : { top: hint.y + 40 }),
      alignItems: 'center' }}>
      <Text accessibilityLiveRegion="polite" className="font-ui rounded-lg px-3 py-2 text-center"
        style={{ color: colors.bg, backgroundColor: colors.tx, elevation: 6 }}>{hint.label}</Text>
    </View>}
  </HintContext.Provider>;
}

export function useButtonHint(label: string) {
  const show = useContext(HintContext);
  const active = useRef<Hint | null>(null);
  useEffect(() => () => {
    const held = active.current;
    if (held) show(current => current === held ? null : current);
  }, [show]);
  return {
    delayLongPress: 360,
    onLongPress: ({ nativeEvent }: GestureResponderEvent) => {
      const hint = { label, x: nativeEvent.pageX, y: nativeEvent.pageY };
      active.current = hint;
      show(hint);
    },
    onPressOut: () => {
      const held = active.current;
      active.current = null;
      if (held) show(current => current === held ? null : current);
    },
  };
}
