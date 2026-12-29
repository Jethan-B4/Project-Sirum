import { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePanGesture } from 'react-native-gesture-handler';
import { useMotion } from '@/components/ui/useMotion';
import { useSettings } from '@/features/settings/SettingsProvider';
import { drawerDestination, drawerWidth } from './drawerGeometry';

const key = 'device.drawerWidth';

export function useDrawerMotion() {
  const { getJson, setJson } = useSettings();
  const { duration } = useMotion();
  const safe = useSafeAreaInsets();
  const available = useWindowDimensions().width - safe.right;
  const [draft, setDraft] = useState<number>();
  const width = drawerWidth(available, draft ?? getJson<number>(key));
  const [visible, setVisible] = useState(false);
  const [position] = useState(() => new Animated.Value(0));
  const settle = useCallback((open: boolean) => {
    position.stopAnimation();
    if (!duration) {
      position.setValue(Number(open));
      setVisible(open);
      return;
    }
    setVisible(true);
    Animated.timing(position, { toValue: Number(open), duration: Math.round(duration * 0.65), useNativeDriver: true })
      .start(({ finished }) => { if (finished && !open) setVisible(false); });
  }, [duration, position]);
  const open = useCallback(() => settle(true), [settle]);
  const close = useCallback(() => settle(false), [settle]);
  const handlers = useMemo(() => {
    function drag(fromOpen: boolean) {
      return PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => g.numberActiveTouches === 1 &&
          (fromOpen ? -g.dx : g.dx) > Math.max(8, Math.abs(g.dy) * 1.5),
        onPanResponderGrant: () => { position.stopAnimation(); setVisible(true); },
        onPanResponderMove: (_, g) => position.setValue(Math.min(1, Math.max(0, Number(fromOpen) + g.dx / width))),
        onPanResponderRelease: (_, g) => settle(drawerDestination(fromOpen, width, g.dx, g.vx)),
        onPanResponderTerminate: () => settle(fromOpen),
      }).panHandlers;
    }
    return { pull: drag(false), push: drag(true) };
  }, [position, settle, width]);

  const start = useRef(width);
  const save = (next: number) => setJson(key, drawerWidth(available, next));
  const resize = usePanGesture({
    enabled: visible, activateAfterLongPress: 420, maxPointers: 1, runOnJS: true, shouldCancelWhenOutside: false,
    onActivate: () => { start.current = width; setDraft(width); },
    onUpdate: e => setDraft(drawerWidth(available, start.current + e.translationX)),
    onDeactivate: e => {
      if (e.canceled) setDraft(undefined);
      else void save(start.current + e.translationX).finally(() => setDraft(undefined));
    },
  });
  const slide = position.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] });
  return { ...handlers, visible, width, open, close, resize, save, resizing: draft !== undefined, slide, position };
}
