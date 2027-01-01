export type RippleFrame = { width: number; height: number; borderRadius: number };

/** Size the wave to the painted control. A larger hit area can enclose a smaller visible frame. */
export function rippleBounds(width: number, height: number, x: number, y: number,
  circle: boolean, checkboxInset?: number, frame?: RippleFrame) {
  const check = checkboxInset != null;
  const round = circle || check;
  const w = Math.min(width, check ? 36 : frame?.width ?? width);
  const h = Math.min(height, check ? 36 : frame?.height ?? height);
  const short = Math.min(w, h);
  const clipWidth = round ? short : w;
  const clipHeight = round ? short : h;
  const dx = check || !Number.isFinite(x) ? 0 : Math.min(clipWidth / 2, Math.max(-clipWidth / 2, x - width / 2));
  const dy = check || !Number.isFinite(y) ? 0 : Math.min(clipHeight / 2, Math.max(-clipHeight / 2, y - height / 2));
  const distance = Math.hypot(dx, dy);
  const clamp = round && distance > short / 2 ? short / (2 * distance) : 1;
  // The rounded ends need only cover the diagonal of the short side. Avoid a
  // screen-wide disk for a shallow list row or a tall book cover.
  const extra = round ? 0 : Math.ceil(short * (Math.SQRT2 - 1));
  return {
    clipWidth, clipHeight, radius: round ? short / 2 : frame?.borderRadius ?? 0,
    waveWidth: clipWidth + extra, waveHeight: clipHeight + extra,
    dx: dx * clamp, dy: dy * clamp,
    duration: Math.round(Math.min(300, 145 + Math.max(clipWidth, clipHeight) * 0.55)),
  };
}
