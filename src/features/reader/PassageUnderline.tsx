import { useState, type ReactNode } from 'react';
import { PixelRatio, StyleSheet, Text, View, type TextLayoutEvent, type TextStyle } from 'react-native';
import { underlineBand } from './textSelection';

/** The native text engine paints selected run backgrounds with exact glyph advances.
 * Expose a narrow band of that paint below each baseline, behind the readable text. */
export function PassageUnderline({ children, textStyle, pageColor }: {
  children: ReactNode; textStyle: TextStyle; pageColor: string;
}) {
  const [bands, setBands] = useState<{ top: number; bottom: number }[]>([]);
  function measure(event: TextLayoutEvent) {
    const ratio = PixelRatio.get();
    const next = event.nativeEvent.lines.map(line => underlineBand(line, ratio));
    setBands(previous => previous.length === next.length && previous.every((band, i) =>
      band.top === next[i].top && band.bottom === next[i].bottom) ? previous : next);
  }
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[StyleSheet.absoluteFill, { overflow: 'hidden', opacity: bands.length ? 1 : 0 }]}>
    <Text accessible={false} style={[textStyle, { color: 'transparent' }]} onTextLayout={measure}>{children}</Text>
    {bands.map(({ top }, i) => {
      const from = i ? bands[i - 1].bottom : 0;
      return <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: from,
        height: Math.max(0, top - from), backgroundColor: pageColor }} />;
    })}
    <View style={{ position: 'absolute', left: 0, right: 0, top: bands.at(-1)?.bottom ?? 0, bottom: 0, backgroundColor: pageColor }} />
  </View>;
}
