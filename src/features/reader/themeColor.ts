/** Map the original finger's screen position to the nearest point on the field. */
export function squareSelection(pageX: number, pageY: number, bounds: { left: number; top: number; width: number; height: number }) {
  const clamp = (value: number) => Math.max(0, Math.min(1, value));
  return {
    saturation: clamp((pageX - bounds.left) / bounds.width),
    value: 1 - clamp((pageY - bounds.top) / bounds.height),
  };
}

export function parseHex(input: string): string | null {
  let hex = input.trim().replace(/^#/, '').toLowerCase();
  if (!/^(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(hex)) return null;
  if (hex.length <= 4) hex = [...hex].map(c => c + c).join('');
  if (hex.length === 8 && hex.endsWith('ff')) hex = hex.slice(0, 6);
  return '#' + hex;
}

export function byteHex(value: number) {
  return Math.round(value).toString(16).padStart(2, '0');
}

export function rgbChannels(hex: string) {
  return [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));
}

export function colorOpacity(hex: string) {
  return hex.length === 9 ? parseInt(hex.slice(7), 16) / 255 : 1;
}

function composite(foreground: string, background: number[]) {
  const alpha = colorOpacity(foreground);
  if (alpha === 1) return foreground.slice(0, 7);
  return '#' + rgbChannels(foreground).map((channel, i) => byteHex(channel * alpha + background[i] * (1 - alpha))).join('');
}

// App palettes provide a space-separated RGB triple. Resolve both layers once so
// repeated chapter surfaces and the color preview have the same appearance.
export function resolvePageColors(colors: { bg: string; tx: string }, baseRgb: string) {
  const bg = composite(colors.bg, baseRgb.split(' ').map(Number));
  return { bg, tx: composite(colors.tx, rgbChannels(bg)) };
}

export function toHsv(hex: string) {
  const [r, g, b] = rgbChannels(hex).map(channel => channel / 255);
  const value = Math.max(r, g, b);
  const delta = value - Math.min(r, g, b);
  let sector = 0;
  if (delta) {
    if (value === r) sector = (g - b) / delta;
    else if (value === g) sector = (b - r) / delta + 2;
    else sector = (r - g) / delta + 4;
  }
  return { hue: (sector * 60 + 360) % 360, saturation: value ? delta / value : 0, value };
}

export function fromHsv(hue: number, saturation: number, value: number) {
  const channel = (offset: number) => {
    const k = (offset + hue / 60) % 6;
    return byteHex(255 * value * (1 - saturation * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return '#' + channel(5) + channel(3) + channel(1);
}
