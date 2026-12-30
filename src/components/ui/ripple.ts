/** Grow from the touch towards the center. A centered disk of this size covers
 * the entire rectangle. Icon feedback stays inside the smaller visible circle. */
export function rippleBounds(width: number, height: number, x: number, y: number, circle: boolean, checkboxInset?: number) {
  if (checkboxInset != null) {
    // A tap on the text starts at the center of the box, never under the label.
    return { diameter: Math.min(36, width, height), dx: 0, dy: 0 };
  }
  const diameter = circle ? Math.min(36, width, height) : Math.ceil(Math.hypot(width, height));
  const dx = Number.isFinite(x) ? Math.min(width, Math.max(0, x)) - width / 2 : 0;
  const dy = Number.isFinite(y) ? Math.min(height, Math.max(0, y)) - height / 2 : 0;
  const distance = Math.hypot(dx, dy);
  const clamp = circle && distance > diameter / 2 ? diameter / (2 * distance) : 1;
  return { diameter, dx: dx * clamp, dy: dy * clamp };
}
