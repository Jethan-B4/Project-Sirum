import { useMemo } from 'react';
import { PanResponder, type PanResponderGestureState } from 'react-native';

/** Capture only movement toward the panel's closing edge. Leave list scrolling to its children. */
export function useDismissSwipe(direction: 'left' | 'right' | 'down' | 'horizontal', onClose: () => void, onDrag?: (dx: number) => void) {
  return useMemo(() => {
    function travel({ dx, dy }: PanResponderGestureState) {
      if (direction === 'horizontal') return Math.abs(dx);
      return direction === 'down' ? dy : direction === 'right' ? dx : -dx;
    }
    function towardEdge(gesture: PanResponderGestureState) {
      const cross = direction === 'down' ? gesture.dx : gesture.dy;
      return travel(gesture) > Math.abs(cross) * 1.5;
    }
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        gesture.numberActiveTouches === 1 && travel(gesture) > 12 && towardEdge(gesture),
      onPanResponderMove: (_, gesture) => onDrag?.(gesture.dx),
      onPanResponderTerminate: () => onDrag?.(0),
      onPanResponderRelease: (_, gesture) => {
        const velocity = direction === 'horizontal' ? Math.sign(gesture.dx) * gesture.vx
          : direction === 'down' ? gesture.vy : direction === 'right' ? gesture.vx : -gesture.vx;
        if (towardEdge(gesture) && (travel(gesture) >= 48 || (travel(gesture) >= 20 && velocity >= 0.6))) onClose();
        else onDrag?.(0);
      },
    }).panHandlers;
  }, [direction, onClose, onDrag]);
}
