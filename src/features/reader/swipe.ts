import type { Animated } from 'react-native';

export function swipePreviewStyle(progress: Animated.Value, travel: number, slide: boolean, pop: boolean, turn: boolean) {
  // Keep the same transform list when a hidden neighbor starts sliding or
  // fading, then becomes active. RN validates a removed transform as null.
  const translateX = !turn && slide ? progress.interpolate({ inputRange: [0, 1], outputRange: [travel, 0] }) : 0;
  const scale = !turn && pop ? progress.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) : 1;
  return { opacity: turn || slide ? 1 : progress, transform: [{ translateX }, { scale }] };
}

// Gesture Handler reports velocity in logical pixels per second.
export function shouldTurn(width: number, x: number, y: number, velocity: number, canceled: boolean) {
  const distance = Math.abs(x);
  if (canceled || distance < 16 || distance < Math.abs(y) * 1.35) return false;
  if (x * velocity < 0 && Math.abs(velocity) >= 450) return false;
  return distance >= Math.min(84, width * 0.21) || (x * velocity > 0 && Math.abs(velocity) >= 540);
}
