import { View, type ColorValue } from 'react-native';
import type { HeadingDivider } from '@/lib/settingsKeys';

export function HeaderDivider({ mode, margin, color, top, bottom, thickness = 1 }: {
  mode: HeadingDivider; margin: number; color?: ColorValue; thickness?: number; top: number; bottom: number;
}) {
  if (mode !== 'full' && mode !== 'inset') return null;
  return <View style={[{ height: thickness || 1, backgroundColor: color, marginTop: top, marginBottom: bottom },
    mode === 'full' ? { marginHorizontal: -margin } : { width: '80%', alignSelf: 'center' }]} />;
}
