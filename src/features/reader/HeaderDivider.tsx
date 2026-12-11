import { useState } from 'react';
import { View, useWindowDimensions, type ColorValue } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import type { DividerAppearance, HeadingDivider } from '@/lib/settingsKeys';
import { dividerGeometry } from './dividerGeometry';

export function HeaderDivider({ mode, appearance, margin, color = '#888888', top, bottom, thickness = 1 }: {
  mode: HeadingDivider; appearance?: DividerAppearance; margin: number; color?: ColorValue;
  thickness?: number; top: number; bottom: number;
}) {
  const { width } = useWindowDimensions();
  const [available, setAvailable] = useState(0);
  if (mode === 'none' || mode === 'publisher') return null;
  const { length, left } = dividerGeometry(width, available, appearance?.dividerLength ?? (mode === 'full' ? 100 : 80),
    appearance?.dividerOrigin ?? 'center');
  const variant = appearance?.dividerStyle ?? 'solid';
  const stroke = Math.max(1, thickness);
  const height = variant === 'solid' || variant === 'dashed' ? stroke : Math.max(8, stroke * 4);
  const mid = height / 2;
  const radius = Math.min(3, length / 4);
  const wave = variant === 'wave' ? 'M0 ' + mid + ' ' + 'q3 -5 6 0 t6 0 '.repeat(Math.ceil(length / 12)) : '';
  return <View pointerEvents="none" accessible={false} onLayout={e => setAvailable(e.nativeEvent.layout.width)}
    style={{ marginHorizontal: -margin, marginTop: top, marginBottom: bottom, height, overflow: 'hidden', direction: 'ltr' }}>
    {length > 0 && <Svg width={length} height={height} style={{ position: 'absolute', left }}>
      {variant === 'wave' ? <Path d={wave} fill="none" stroke={color} strokeWidth={stroke} /> :
        <Line x1={variant === 'circles' ? radius : 0} x2={variant === 'circles' ? length - radius : length}
          y1={variant === 'double' ? mid - stroke : mid} y2={variant === 'double' ? mid - stroke : mid}
          stroke={color} strokeWidth={stroke} strokeDasharray={variant === 'dashed' ? '5 4' : undefined} />}
      {variant === 'double' && <Line x2={length} y1={mid + stroke} y2={mid + stroke} stroke={color} strokeWidth={stroke} />}
      {variant === 'diamond' && <Path fill={color} d={`M ${length/2} 0 l ${radius} ${mid} -${radius} ${mid} -${radius} -${mid} Z`} />}
      {variant === 'circles' && <><Circle cx={radius} cy={mid} r={radius} fill={color} />
        <Circle cx={length-radius} cy={mid} r={radius} fill={color} /></>}
    </Svg>}
  </View>;
}
