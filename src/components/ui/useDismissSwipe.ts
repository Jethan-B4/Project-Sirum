import { useMemo } from 'react';
import { PanResponder, type PanResponderGestureState } from 'react-native';

/** Capture only movement toward the panel's closing edge. Leave list scrolling to its children. */
export function useDismissSwipe(direction: 'left' | 'right' | 'down', onClose: () => void) {
  return useMemo(() => {
    function travel({ dx, dy }: PanResponderGestureState) {
      return direction === 'down' ? dy : direction === 'right' ? dx : -dx;
    }
    function towardEdge(gesture: PanResponderGestureState) {
      const cross = direction === 'down' ? gesture.dx : gesture.dy;
      return travel(gesture) > Math.abs(cross) * 1.5;
    }
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        gesture.numberActiveTouches === 1 && travel(gesture) > 12 && towardEdge(gesture),
      onPanResponderRelease: (_, gesture) => {
        const velocity = direction === 'down' ? gesture.vy : direction === 'right' ? gesture.vx : -gesture.vx;
        if (towardEdge(gesture) && (travel(gesture) >= 48 || (travel(gesture) >= 20 && velocity >= 0.6))) onClose();
      },
    }).panHandlers;
  }, [direction, onClose]);
}
