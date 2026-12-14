import { requireOptionalNativeModule } from 'expo';
import { useEffect, useMemo, useState } from 'react';
import { Animated, PanResponder, Platform } from 'react-native';

const native = Platform.OS === 'android'
  ? requireOptionalNativeModule<{ readerEdge?: (top: number, height: number) => Promise<void> }>('SirumTextActions') : null;

export function useContentsEdge(enabled: boolean, width: number, top: number, height: number, reduced: boolean, open: () => void, tap: () => void) {
  const [dragging, setDragging] = useState(false);
  const [position] = useState(() => new Animated.Value(0));
  const panelWidth = Math.min(width * 0.78, 340);
  useEffect(() => {
    if (!enabled || height <= top) return;
    void native?.readerEdge?.(top, height - top).catch(() => {});
    return () => { void native?.readerEdge?.(0, 0).catch(() => {}); };
  }, [enabled, top, height, width]);
  const handlers = useMemo(() => createEdgeHandlers(enabled, panelWidth, position, reduced, open, tap, setDragging),
    [enabled, panelWidth, position, reduced, open, tap]);
  return { handlers, progress: dragging ? position : undefined, panelWidth, enabled };
}

function createEdgeHandlers(enabled: boolean, panelWidth: number, position: Animated.Value, reduced: boolean,
  open: () => void, tap: () => void, setDragging: (dragging: boolean) => void) {
  let active = false;
  function settle(show: boolean) {
    const finish = () => { if (show) open(); setDragging(false); };
    if (reduced) { finish(); return; }
    Animated.timing(position, { toValue: show ? 1 : 0, duration: 110, useNativeDriver: true })
      .start(({ finished }) => { if (finished) finish(); });
  }
  return PanResponder.create({
    onStartShouldSetPanResponder: () => enabled,
    onPanResponderGrant: () => { active = false; position.stopAnimation(); position.setValue(0); },
    onPanResponderMove: (_, g) => {
      if (!active && g.dx < -6 && -g.dx > Math.abs(g.dy)) { active = true; setDragging(true); }
      if (active) position.setValue(Math.max(0, Math.min(1, -g.dx / panelWidth)));
    },
    onPanResponderRelease: (_, g) => {
      if (active) settle(-g.dx > panelWidth / 3 || (g.dx < -18 && g.vx < -0.5));
      else if (Math.abs(g.dx) < 8 && Math.abs(g.dy) < 8) tap();
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderTerminate: () => { if (active) settle(false); },
  }).panHandlers;
}
