import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/theme/ThemeProvider';

import { hintPosition } from './hintPosition';

type Hint = { label: string; x: number; top: number; bottom: number };
const HintContext = createContext<React.Dispatch<React.SetStateAction<Hint | null>>>(() => {});

/** Keep the original responder active. A native Modal would interrupt the hold. */
export function ButtonHints({ children }: { children: React.ReactNode }) {
  const [hint, setHint] = useState<Hint | null>(null);
  return <HintContext.Provider value={setHint}>
    {children}
    {hint && <HintBubble hint={hint} />}
  </HintContext.Provider>;
}

function HintBubble({ hint }: { hint: Hint }) {
  const window = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const [size, setSize] = useState<{ width: number; height: number }>();
  const measure = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    if (layout.width !== size?.width || layout.height !== size.height) setSize(layout);
  };
  return <View pointerEvents="none" onLayout={measure} className="absolute"
    style={{ zIndex: 1200, elevation: 6, maxWidth: Math.min(244, window.width - safe.left - safe.right - 16),
      ...(size ? hintPosition(hint, size, window, safe) : { opacity: 0 }) }}>
    <Text accessibilityLiveRegion="polite" className="font-ui rounded-lg px-3 py-2 text-center"
      style={{ color: colors.bg, backgroundColor: colors.tx }}>{hint.label}</Text>
  </View>;
}

export function useButtonHint(label: string, inset = 0) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const show = useContext(HintContext);
  const active = useRef<Hint | null>(null);
  useEffect(() => () => {
    const held = active.current;
    if (held) show(current => current === held ? null : current);
  }, [show]);
  return {
    ref,
    delayLongPress: 360,
    onLongPress: () => {
      const hint = { label, x: 0, top: 0, bottom: 0 };
      active.current = hint;
      ref.current?.measure((_x, _y, width, height, pageX, pageY) => {
        // A release or unmount can win the race with native layout measurement.
        if (active.current !== hint || !width || !height) return;
        hint.x = pageX + width / 2;
        hint.top = pageY + inset;
        hint.bottom = pageY + height - inset;
        show(hint);
      });
    },
    onPressOut: () => {
      const held = active.current;
      active.current = null;
      if (held) show(current => current === held ? null : current);
    },
  };
}
