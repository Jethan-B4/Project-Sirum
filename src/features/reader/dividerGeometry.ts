import type { DividerAppearance } from '../../lib/settingsKeys';

export function dividerGeometry(viewport: number, available: number, vw: number, origin: DividerAppearance['dividerOrigin']) {
  const half = available / 2;
  const oneSided = origin === 'centerLeft' || origin === 'centerRight';
  const length = Math.min(viewport * vw / 100, oneSided ? half : available);
  const left = origin === 'left' ? 0 : origin === 'right' ? available - length :
    origin === 'centerRight' ? half : origin === 'centerLeft' ? half - length : (available - length) / 2;
  return { length, left };
}
