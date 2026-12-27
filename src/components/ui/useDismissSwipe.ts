import { useMemo } from 'react';
import { PanResponder, type PanResponderGestureState } from 'react-native';

/** Capture only movement toward the panel's closing edge. Leave list scrolling to its children. */
export function useDismissSwipe(direction: 'left' | 'right', onClose: () => void) {
  return useMemo(() => {
    const sign = direction === 'right' ? 1 : -1;
    const travel = (gesture: PanResponderGestureState) => sign * gesture.dx;
    const towardEdge = (gesture: PanResponderGestureState) => travel(gesture) > Math.abs(gesture.dy) * 1.5;
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        gesture.numberActiveTouches === 1 && travel(gesture) > 12 && towardEdge(gesture),
      onPanResponderRelease: (_, gesture) => {
        const velocity = sign * gesture.vx;
        if (towardEdge(gesture) && (travel(gesture) >= 48 || (travel(gesture) >= 20 && velocity >= 0.6))) onClose();
      },
    }).panHandlers;
  }, [direction, onClose]);
}
