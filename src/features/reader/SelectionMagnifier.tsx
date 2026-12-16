import { Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/theme/ThemeProvider';
import { graphemeAt, type SelectionAnchor } from './textSelection';

export function SelectionMagnifier({ chapter, offset, anchor, fontFamily }: {
  chapter: string; offset: number; anchor: SelectionAnchor; fontFamily?: string;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const range = graphemeAt(chapter, offset);
  if (!range) return null;
  const lensWidth = Math.min(188, width - insets.left - insets.right - 12);
  const left = Math.max(insets.left + 6, Math.min(anchor.x - lensWidth / 2, width - insets.right - lensWidth - 6));
  const top = anchor.y - 92 >= insets.top ? anchor.y - 92 : Math.min(height - insets.bottom - 48, anchor.y + 42);
  const type = { fontFamily, fontSize: 25, color: colors.tx };
  const before = chapter.slice(Math.max(0, range.start - 28), range.start).split('\n').pop();
  const after = chapter.slice(range.end, range.end + 28).split('\n')[0];
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    className="absolute flex-row items-center rounded-xl border border-line bg-surface-2 px-2 shadow-lg"
    style={{ left, top, zIndex: 25, width: lensWidth, height: 46, overflow: 'hidden' }}>
    <Text allowFontScaling={false} numberOfLines={1} ellipsizeMode="head" style={[type, { flex: 1, textAlign: 'right' }]}>{before}</Text>
    <Text allowFontScaling={false} numberOfLines={1} style={[type, { textDecorationLine: 'underline' }]}>{chapter.slice(range.start, range.end).replace(/\s/g, '␣')}</Text>
    <Text allowFontScaling={false} numberOfLines={1} style={[type, { flex: 1 }]}>{after}</Text>
  </View>;
}
