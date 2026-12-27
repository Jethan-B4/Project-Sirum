// Gesture Handler reports velocity in points per second.
export function toastDestination(x: number, y: number, vx: number, vy: number, width: number, height: number) {
  'worklet';
  const speed = Math.hypot(vx, vy);
  const distance = Math.hypot(x, y);
  const fling = speed >= 700 && distance >= 10;
  if (!fling && distance < Math.min(110, width * 0.26)) return null;
  const dx = fling ? vx / speed : x / distance;
  const dy = fling ? vy / speed : y / distance;
  // Travel far enough for the trailing corner to clear the viewport, even diagonally.
  const travel = Math.min(
    dx ? (width + 24 - Math.sign(dx) * x) / Math.abs(dx) : Infinity,
    dy ? (height + 24 - Math.sign(dy) * y) / Math.abs(dy) : Infinity,
  );
  return { x: x + travel * dx, y: y + travel * dy };
}
