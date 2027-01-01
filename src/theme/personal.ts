import { relativeLuminance } from '../lib/color.ts';
import { byteHex, rgbChannels } from '../features/reader/themeColor.ts';

export const themeKey = 'device.personalTheme';
export const looks = {
  classic: { title: 'Classic', seed: '#37988e', detail: '#007a75' },
  nature: { title: 'Nature', seed: '#349659', detail: '#e0bf5d' },
  halloween: { title: 'Halloween', seed: '#ee651b', detail: '#8246ad' },
  ocean: { title: 'Ocean', seed: '#008ab7', detail: '#34daca' },
  robotic: { title: 'Robotic', seed: '#516b9a', detail: '#00def8' },
  space: { title: 'Space', seed: '#8853df', detail: '#f474bf' },
  snowy: { title: 'Snowy', seed: '#5c9bd8', detail: '#c2f7fa' },
  custom: { title: 'Custom', seed: '#ac4671', detail: '#ffd2a4' },
} as const;
export type Look = keyof typeof looks;
export type Photo = { file: string; color: string };
export type Preferences = { look: Look; custom: string; photo?: Photo; main: boolean; reader: boolean };

const validColor = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
export function validPhoto(value: Photo | undefined, kind: 'avatar' | 'wallpaper') {
  return value && validColor(value.color) && typeof value.file === 'string' &&
    value.file.startsWith(kind + '-') && /^(avatar|wallpaper)-[a-f0-9-]+\.(jpg|png)$/i.test(value.file) ? value : undefined;
}
export function preferences(raw?: Partial<Preferences>): Preferences {
  const photo = validPhoto(raw?.photo, 'wallpaper');
  return {
    look: raw?.look && Object.hasOwn(looks, raw.look) ? raw.look : 'classic',
    custom: validColor(raw?.custom) ? raw.custom : looks.custom.seed,
    photo, main: !!photo && raw?.main === true, reader: !!photo && raw?.reader === true,
  };
}

// BlurHash stores the linear-light average as four base-83 sRGB digits.
export function averageColor(hash: string | null) {
  if (!hash || hash.length < 6) return null;
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~';
  let rgb = 0;
  for (const digit of hash.slice(2, 6)) {
    const index = alphabet.indexOf(digit);
    if (index < 0) return null;
    rgb = rgb * 83 + index;
  }
  return rgb <= 0xffffff ? '#' + rgb.toString(16).padStart(6, '0') : null;
}

export function mix(from: string, to: string, ratio: number) {
  const target = rgbChannels(to);
  return '#' + rgbChannels(from).map((channel, i) => byteHex(channel + (target[i] - channel) * ratio)).join('');
}
export function contrast(a: string, b: string) {
  const x = relativeLuminance(a) + 0.05;
  const y = relativeLuminance(b) + 0.05;
  return Math.max(x, y) / Math.min(x, y);
}

export function tones(seed: string, dark: boolean, image: boolean) {
  const paper = dark ? '#000000' : '#ffffff';
  const ink = dark ? '#ffffff' : '#000000';
  const bg = mix(paper, seed, dark ? 0.13 : 0.08);
  const sf = mix(paper, seed, dark ? 0.19 : 0.025);
  const sf2 = mix(paper, seed, dark ? 0.23 : 0.15);
  // Test against even a white patch on dark paper or a black patch on light.
  const brightness = relativeLuminance(seed);
  const opacity = image ? 0.23 - (dark ? brightness : 1 - brightness) * 0.09 : 0;
  const worst = mix(bg, ink, opacity);
  const readable = (color: string) => {
    for (let i = 0; i < 20; i++) {
      const c = mix(color, ink, i / 20);
      if ([sf, sf2, bg, worst].every(base => contrast(c, base) >= 4.7)) return c;
    }
    return ink;
  };
  const ac = readable(seed);
  const acb = mix(paper, seed, dark ? 0.43 : 0.28);
  return { bg, sf, sf2, tx: ink, mu: readable(mix(mix(ink, paper, 0.35), seed, 0.1)), ln: mix(sf, ink, 0.27),
    ac, acb, soft: mix('#ffffff', seed, 0.26), opacity };
}

export function mainTones(settings: Preferences, dark: boolean) {
  const { look, custom, main, photo } = settings;
  if (look === 'classic' && !main) return undefined;
  const seed = look === 'custom' ? custom : looks[look].seed;
  const color = main && photo ? (look === 'classic' ? photo.color : mix(seed, photo.color, 0.42)) : seed;
  return tones(color, dark, main);
}
