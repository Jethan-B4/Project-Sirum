import { Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/theme/ThemeProvider';
import { contrastText } from '@/lib/color';
import { graphemeAt, type SelectionAnchor } from './textSelection';

export function SelectionMagnifier({ chapter, offset, anchor, fontFamily, start, end }: {
  chapter: string; start: number; end: number; offset: number; anchor: SelectionAnchor; fontFamily?: string;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors, accent } = useAppTheme();
  const range = graphemeAt(chapter, offset);
  if (!range) return null;
  const lensWidth = Math.min(216, width - insets.left - insets.right - 12);
  const left = Math.max(insets.left + 6, Math.min(anchor.x - lensWidth / 2, width - insets.right - lensWidth - 6));
  const top = anchor.y - 92 >= insets.top ? anchor.y - 92 : Math.min(height - insets.bottom - 48, anchor.y + 42);
  const type = { fontFamily, fontSize: 25, color: colors.tx };
  const before = chapter.slice(Math.max(0, range.start - 28), range.start).split('\n').pop() ?? '';
  const after = chapter.slice(range.end, range.end + 28).split('\n')[0];
  const leftCut = Math.max(0, before.length - (range.start - start));
  const rightCut = Math.max(0, end - range.end);
  const selected = { backgroundColor: accent.hex, color: contrastText(accent.hex) };
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    className="absolute flex-row items-center rounded-xl border border-line bg-surface-2 px-2 shadow-lg"
    style={{ left, top, zIndex: 25, width: lensWidth, height: 46, overflow: 'hidden' }}>
    <Text allowFontScaling={false} numberOfLines={1} ellipsizeMode="head" style={[type, { flex: 1, textAlign: 'right' }]}>{before.slice(0, leftCut)}<Text style={selected}>{before.slice(leftCut)}</Text></Text>
    <Text allowFontScaling={false} numberOfLines={1} style={[type, { textDecorationLine: 'underline', backgroundColor: '#ffdf66', color: '#171717', paddingHorizontal: 2, borderRadius: 4 }]}>{chapter.slice(range.start, range.end).replace(/\s/g, '␣')}</Text>
    <Text allowFontScaling={false} numberOfLines={1} style={[type, { flex: 1 }]}><Text style={selected}>{after.slice(0, rightCut)}</Text>{after.slice(rightCut)}</Text>
  </View>;
}
