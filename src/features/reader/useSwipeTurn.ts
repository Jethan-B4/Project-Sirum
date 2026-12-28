import { shouldTurn } from './swipe';
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing } from 'react-native';
import { usePanGesture } from 'react-native-gesture-handler';
import { ReaderMotion } from './ReaderOverlay';

export type Direction = -1 | 1;
export type TurnDestination = { view: ReactNode; present?(value: Animated.Value | null): void; commit(): Promise<boolean> };
type Drag = {
  step: Direction; destination: TurnDestination;
};

export function useSwipeTurn(width: number, enabled: boolean,
  prepare: (step: Direction) => TurnDestination | null,
  immediate: (step: Direction) => void, onStart?: () => void, paged = false) {
  const { duration, slide, pop, turn } = useContext(ReaderMotion);
  const [progress] = useState(() => new Animated.Value(0));
  const [preview, setPreview] = useState<{ step: Direction; view: ReactNode } | null>(null);
  const drag = useRef<Drag | null>(null);
  const lastSwipe = useRef(0);
  const fraction = useRef(0);
  useEffect(() => () => { drag.current = null; progress.stopAnimation(); }, [progress]);

  function clear() {
    drag.current?.destination.present?.(null);
    drag.current = null;
    fraction.current = 0;
    progress.stopAnimation();
    progress.setValue(0);
    setPreview(null);
  }
  function settle(current: Drag, commit: boolean) {
    const toValue = commit ? 1 : 0;
    Animated.timing(progress, { toValue, duration: Math.round(duration * Math.abs(toValue - fraction.current)),
      easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false }).start(({ finished }) => {
      if (!finished || drag.current !== current) return;
      if (!commit) { clear(); return; }
      // The destination remounts the passage on success. Keep its preview visible until then.
      const dismiss = () => { if (drag.current === current) clear(); };
      void current.destination.commit().then(opened => { if (!opened) dismiss(); }, dismiss);
    });
  }
  function update(x: number) {
    if ((paged && !turn) || !duration || (x === 0 && !drag.current)) return;
    const step = x === 0 ? drag.current!.step : x < 0 ? 1 : -1;
    const current = drag.current;
    if (!current || current.step !== step) {
      if (current) clear();
      const destination = prepare(step);
      if (!destination) return;
      drag.current = { step, destination };
      destination.present?.(progress);
      setPreview({ step, view: destination.view });
    }
    fraction.current = Math.min(1, Math.abs(x) / width);
    progress.setValue(fraction.current);
  }
  const pan = usePanGesture({
    enabled, activeOffsetX: [-12, 12], failOffsetY: [-12, 12], maxPointers: 1, runOnJS: true,
    onActivate: e => { clear(); onStart?.(); update(e.translationX); },
    onUpdate: e => update(e.translationX),
    onDeactivate: e => {
      lastSwipe.current = Date.now();
      const commit = shouldTurn(width, e.translationX, e.translationY, e.velocityX, e.canceled);
      const step = e.translationX < 0 ? 1 : -1;
      const current = drag.current;
      if (current) settle(current, commit && current.step === step);
      else if (commit && (paged || !duration)) immediate(step);
    },
  });
  const travel = (preview?.step ?? 1) * width;
  const activeStyle = !preview || turn ? undefined : slide
    ? { transform: [{ translateX: Animated.multiply(progress, -travel) }] }
    : { opacity: Animated.subtract(1, progress) };
  return { pan, preview, activeStyle, fold: preview && turn ? { progress, travel } : undefined,
    previewStyle: swipePreviewStyle(progress, travel, slide, pop, turn),
    cancel: clear, suppressTap: () => Date.now() - lastSwipe.current < 150 };
}

export function swipePreviewStyle(progress: Animated.Value, travel: number, slide: boolean, pop: boolean, turn: boolean) {
  if (turn) return undefined;
  return slide
    ? { transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [travel, 0] }) }] }
    : { opacity: progress, transform: pop
      ? [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] : undefined };
}
