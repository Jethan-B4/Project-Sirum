// Gesture Handler reports velocity in logical pixels per second.
export function shouldTurn(width: number, x: number, y: number, velocity: number, canceled: boolean) {
  const distance = Math.abs(x);
  if (canceled || distance < 16 || distance < Math.abs(y) * 1.35) return false;
  if (x * velocity < 0 && Math.abs(velocity) >= 450) return false;
  return distance >= Math.min(84, width * 0.21) || (x * velocity > 0 && Math.abs(velocity) >= 540);
}
