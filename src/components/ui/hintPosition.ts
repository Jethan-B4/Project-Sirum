type Size = { width: number; height: number };
type Insets = { left: number; right: number; top: number; bottom: number };

/** Center on the button, shifting only as far as needed to keep the label visible. */
export function hintPosition(anchor: { x: number; top: number; bottom: number },
  label: Size, window: Size, safe: Insets) {
  const gap = 3;
  const left = Math.max(safe.left + 8, Math.min(anchor.x - label.width / 2, window.width - safe.right - 8 - label.width));
  const above = anchor.top - gap - label.height;
  const below = anchor.bottom + gap;
  const end = window.height - safe.bottom - label.height;
  const useAbove = above >= safe.top && (anchor.top > window.height / 2 || below > end);
  return { left, top: Math.max(safe.top, Math.min(useAbove ? above : below, end)) };
}
