export type LineBox = { top: number; height: number };

/**
 * Coordinates are relative to the scroll content. Preserve gaps, but move a
 * cut through a line or illustration back to its top. Unmounted chunks use
 * their estimated heights until their native line boxes are available.
 */
export function paginate(height: number, viewport: number, top: number, bottom: number, boxes: LineBox[], coverHeight = 0, lastParagraphTop?: number) {
  const room = Math.max(1, viewport - top - bottom);
  const starts = [0];
  const lines = boxes.filter(box => box.height > 0 && box.height <= room).sort((a, b) => a.top - b.top);
  let index = 0;
  let position = 0;
  // The opening artwork extends into the margins. Count only real content
  // after it, otherwise the bottom safe area becomes a blank second page.
  if (coverHeight > 0) {
    if (height <= coverHeight + bottom + 0.5) return { starts, padding: 0 };
    position = coverHeight;
    starts.push(position);
  }
  while (position + viewport < height - 0.5) {
    const edge = position + top + room;
    while (index < lines.length && lines[index].top + lines[index].height <= edge) index++;
    const line = lines[index];
    const cut = line && line.top < edge ? line.top - top : position + room;
    // Never stall on oversized content, overlapping boxes or rounding noise.
    position = cut > position + 0.5 ? cut : position + room;
    starts.push(position);
  }
  // Keep a short final paragraph with its footer instead of stranding a line
  // or the Next chapter button. Only move the final cut, never add a page.
  if (lastParagraphTop !== undefined && starts.length > 1) {
    const cut = lastParagraphTop - top;
    if (cut > starts[starts.length - 2] + 0.5 && cut < position - 0.5 &&
      height - bottom - lastParagraphTop <= room / 2 &&
      !lines.some(box => box.top < lastParagraphTop && box.top + box.height > lastParagraphTop)) {
      position = cut;
      starts[starts.length - 1] = cut;
    }
  }
  return { starts, padding: Math.max(0, position + viewport - height) };
}

export function pageIndex(starts: number[], y: number) {
  let low = 0, high = starts.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (starts[mid] <= y + 0.5) low = mid;
    else high = mid - 1;
  }
  return low;
}
