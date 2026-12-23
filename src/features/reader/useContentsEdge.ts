import { requireOptionalNativeModule } from 'expo';
import { useEffect, useState } from 'react';
import { Animated, Platform } from 'react-native';
import { useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';

const native = Platform.OS === 'android'
  ? requireOptionalNativeModule<{ readerEdge?: (top: number, height: number) => Promise<void> }>('SirumTextActions') : null;

export function contentsWidth(windowWidth: number, saved?: number) {
  const max = Math.max(1, windowWidth - 24);
  const min = Math.min(max, 228);
  return Math.min(max, Math.max(min, Number.isFinite(saved) ? saved! : Math.min(windowWidth * 0.78, 340)));
}

export function useContentsEdge(enabled: boolean, width: number, top: number, height: number, reduced: boolean, toolbarVisible: boolean, open: () => void, tap: () => void, savedWidth?: number) {
  const [dragging, setDragging] = useState(false);
  if (!enabled && dragging) setDragging(false);
  const [position] = useState(() => new Animated.Value(0));
  const panelWidth = contentsWidth(width, savedWidth);
  useEffect(() => {
    if (!enabled || height <= top) return;
    void native?.readerEdge?.(top, height - top).catch(() => {});
    return () => { void native?.readerEdge?.(0, 0).catch(() => {}); };
  }, [enabled, top, height, width]);
  useEffect(() => {
    return () => position.stopAnimation();
  }, [enabled, position]);
  function settle(show: boolean) {
    const finish = () => { if (show) open(); setDragging(false); };
    if (reduced) { finish(); return; }
    Animated.timing(position, { toValue: show ? 1 : 0, duration: 110, useNativeDriver: true })
      .start(({ finished }) => { if (finished) finish(); });
  }
  const pan = usePanGesture({
    enabled, runOnJS: true, activeOffsetX: -6, failOffsetY: [-14, 14], shouldCancelWhenOutside: false,
    onActivate: () => { position.stopAnimation(); position.setValue(0); setDragging(true); },
    onUpdate: e => position.setValue(Math.max(0, Math.min(1, -e.translationX / panelWidth))),
    onDeactivate: e => settle(!e.canceled && (-e.translationX > panelWidth / 3 || (e.translationX < -18 && e.velocityX < -500))),
  });
  const touch = useTapGesture({ enabled: enabled && !toolbarVisible, runOnJS: true, maxDistance: 8, onActivate: tap });
  const gesture = useCompetingGestures(pan, touch);
  return { gesture, progress: dragging ? position : undefined, panelWidth, enabled };
}
