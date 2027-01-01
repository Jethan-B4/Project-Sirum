export type Size = { width: number; height: number };
export type Crop = Size & { originX: number; originY: number };

export function coverSize(source: Size, frame: Size): Size {
  const scale = Math.max(frame.width / source.width, frame.height / source.height);
  return { width: source.width * scale, height: source.height * scale };
}

// Match the centered image's on-screen transform. Round once, then keep the
// entire pixel rectangle in bounds even at the last pixel of a panorama.
export function cropRect(source: Size, frame: Size, zoom: number, x: number, y: number): Crop {
  const scale = Math.max(frame.width / source.width, frame.height / source.height) * zoom;
  const width = Math.min(source.width, Math.max(1, Math.round(frame.width / scale)));
  const height = Math.min(source.height, Math.max(1, Math.round(frame.height / scale)));
  const origin = (total: number, visible: number, pan: number) =>
    Math.min(total - visible, Math.max(0, Math.round((total - visible) / 2 - pan / scale)));
  return { width, height, originX: origin(source.width, width, x), originY: origin(source.height, height, y) };
}
