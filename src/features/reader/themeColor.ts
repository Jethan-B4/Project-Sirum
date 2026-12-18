// Store the actual colors in reading preferences so saved books do not depend on preset order.
export const readingThemes = [
  ['Paper', '#ffffff', '#1a1a1a'],
  ['Sepia', '#f1e4c3', '#4a3a22'],
  ['Light', '#fafafa', '#1a1a1a'],
  ['Dark', '#121212', '#e6e6e6'],
  ['Black', '#000000', '#e6e6e6'],
  ['Sage', '#dce8da', '#20392a'],
  ['Mist', '#e0ecf5', '#1d3349'],
  ['Parchment', '#f4ecd8', '#4a3a22'],
  ['Blush', '#f8e1df', '#512c33'],
  ['Lavender', '#ece5f9', '#392d50'],
  ['Slate', '#2b2b2e', '#e0e0e0'],
  ['Espresso', '#30231f', '#f5dfc7'],
  ['Midnight', '#142238', '#dae7fa'],
  ['Forest', '#142e26', '#deefdc'],
  ['Plum', '#322137', '#f4def1'],
] as const;

// Balance page lengths so the last swipe never leads to a lone swatch on a wider screen.
export function themePageSize(width: number) {
  const capacity = Math.max(1, Math.floor(width / 44));
  const pages = Math.ceil(readingThemes.length / capacity);
  return Math.ceil(readingThemes.length / pages);
}

export function readingThemeIndex({ bg, tx }: { bg: string; tx: string }) {
  const page = parseHex(bg);
  const text = parseHex(tx);
  return readingThemes.findIndex(([, background, foreground]) => page === background && text === foreground);
}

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
