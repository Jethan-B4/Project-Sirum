import { createContext, useContext, useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';

export const ReadingDim = createContext<number | null>(null);

/** Native modals have separate surfaces, so their content receives the same dimming as the passage. */
export function ReadingDimmer() {
  const target = useContext(ReadingDim);
  return target === null ? null : <DimLayer target={target} />;
}

function DimLayer({ target }: { target: number }) {
  const [opacity] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(opacity, { toValue: target, duration: 200, useNativeDriver: true, isInteraction: false });
    animation.start();
    return () => animation.stop();
  }, [target, opacity]);
  return <Animated.View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
    style={[StyleSheet.absoluteFill, { zIndex: 50, backgroundColor: 'black', opacity }]} />;
}
