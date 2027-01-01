import { useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { usePanGesture } from 'react-native-gesture-handler';
import { useMotion } from '@/components/ui/useMotion';
import { shouldTurn } from '../reader/swipe';

export function useCategoryTurn(ids: string[], active: string, width: number, enabled: boolean, select: (id: string) => void) {
  const { duration } = useMotion();
  const index = ids.indexOf(active);
  const [jump, setJump] = useState<{ from: string; to: string }>();
  const settling = useRef(false);
  const [destination, setDestination] = useState<string>();
  const preview = useRef<string | undefined>(undefined);
  function highlight(id?: string) {
    if (preview.current === id) return;
    preview.current = id;
    setDestination(id);
  }
  // Keep a single native transform. Neighboring pages retain their coordinates across a turn.
  const origin = -Math.max(0, index) * width;
  const [x] = useState(() => new Animated.Value(origin));
  if (destination && (destination === active || !enabled || !ids.includes(destination))) setDestination(undefined);
  if (jump && (jump.from !== active || !enabled || !ids.includes(jump.to))) setJump(undefined);
  useLayoutEffect(() => {
    settling.current = false;
    preview.current = undefined;
    x.setValue(origin);
    return () => x.stopAnimation();
  }, [x, origin, active, enabled, ids]);

  function settle(target: string | undefined, distance: number) {
    if (settling.current || !enabled) return;
    const step = target ? Math.sign(ids.indexOf(target) - index) : 0;
    highlight(target);
    if (!duration) { if (target) select(target); return; }
    settling.current = true;
    const toValue = -step * width;
    Animated.timing(x, { toValue: origin + toValue, duration: Math.round(duration * Math.min(1, Math.abs(toValue - distance) / width)),
      easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false }).start(({ finished }) => {
        if (finished && target) select(target);
        else { settling.current = false; highlight(); }
      });
  }
  function drag(distance: number) {
    if (!duration || settling.current) return;
    // Change the pill once at the swipe threshold, never on every animation frame.
    highlight(shouldTurn(width, distance, 0, 0, false) ? ids[index + (distance < 0 ? 1 : -1)] : undefined);
    x.setValue(origin + Math.max(index < ids.length - 1 ? -width : 0, Math.min(index > 0 ? width : 0, distance)));
  }
  const options = {
    enabled, activeOffsetX: [-14, 14] as [number, number], failOffsetY: [-12, 12] as [number, number],
    maxPointers: 1, runOnJS: true,
    onUpdate: (event: { translationX: number }) => drag(event.translationX),
    onDeactivate: (e: { translationX: number; translationY: number; velocityX: number; canceled: boolean }) => {
      const commit = shouldTurn(width, e.translationX, e.translationY, e.velocityX, e.canceled);
      settle(commit ? ids[index + (e.translationX < 0 ? 1 : -1)] : undefined, e.translationX);
    },
  };
  const categorySwipe = usePanGesture(options);
  const headerSwipe = usePanGesture(options);
  function go(id: string) {
    if (id === active || settling.current) return;
    if (!enabled || !duration) { highlight(id); select(id); return; }
    if (Math.abs(ids.indexOf(id) - index) > 1) setJump({ from: active, to: id });
    settle(id, 0);
  }
  const neighbors = jump && jump.from === active ? [active, jump.to] : ids.slice(Math.max(0, index - 1), index + 2);
  const pages = (enabled && duration && index >= 0 ? neighbors : [active]).map(id => ({
    id, offset: Math.sign(ids.indexOf(id) - index) * width - origin,
  }));
  // A distant jump only moves one viewport. Never infer the selected tab from x.
  return { categorySwipe, headerSwipe, go, pages, x, indicated: destination ?? active };
}
