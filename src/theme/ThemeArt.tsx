import { useIsFocused } from 'expo-router';
import { memo, useEffect, useState } from 'react';
import { Animated, AppState, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useMotion } from '@/components/ui/useMotion';
import { useSetting } from '@/features/settings/SettingsProvider';
import { SettingKeys } from '@/lib/settingsKeys';
import { type Look } from './personal';

const symbols = {
  nature: 'M3 18 Q1 6 21 3 Q22 21 8 20 M2 22 Q8 14 16 9 M10 14 L10 10 M10 14 L15 14',
  halloween: 'M2 7 Q8 6 10 12 L10 8 L12 10 L14 8 L14 12 Q16 6 22 7 Q18 10 21 14 Q16 12 15 17 L12 20 L9 17 Q8 12 3 14 Q6 10 2 7 Z',
  ocean: 'M8 20 L2 11 Q1 5 6 6 Q7 2 10 4 Q12 1 14 4 Q18 2 18 6 Q23 5 22 11 L16 20 Z M6 6 L10 19 M12 4 V19 M18 6 L14 19 M8 21 H16',
  robotic: 'M10 2 H14 L15 5 L18 4 L21 7 L19 10 L22 11 V14 L19 15 L20 18 L17 21 L14 19 L13 22 H10 L9 19 L6 20 L3 17 L5 14 L2 13 V10 L5 9 L4 6 L7 3 L10 5 Z M8 12 A4 4 0 1 0 16 12 A4 4 0 1 0 8 12',
  space: 'M12 2 L14 9 L21 12 L14 14 L12 22 L10 14 L3 12 L10 9 Z M18 4 H22 M20 2 V6',
  snowy: 'M12 2 V22 M9 4 L12 7 L15 4 M9 20 L12 17 L15 20 M3 7 L21 17 M3 17 L21 7 M4 11 L8 10 L7 6 M17 18 L16 14 L20 13 M4 13 L8 14 L7 18 M17 6 L16 10 L20 11',
};
type ScenicLook = keyof typeof symbols;
export function scenic(look: Look): look is ScenicLook {
  return look !== 'classic' && look !== 'custom';
}

export const ThemeSymbol = memo(function ThemeSymbol({ look, color, size = 15 }: { look: Look; color: string; size?: number }) {
  if (!scenic(look)) return null;
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={symbols[look]} stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  </View>;
});

// One native timeline per visible menu. No timers, touches or animation on the reading surface.
export function Scenery({ look, color }: { look: ScenicLook; color: string }) {
  const enabled = useSetting(SettingKeys.deviceThemeMotion);
  const focused = useIsFocused();
  const { reduced } = useMotion();
  const [phase] = useState(() => new Animated.Value(0));
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const animated = enabled && focused && !reduced;
  useEffect(() => {
    phase.setValue(0);
    if (!animated) return;
    const loop = Animated.loop(Animated.timing(phase, { toValue: 1, duration: look === 'ocean' ? 9000 : 15000,
      isInteraction: false, easing: Easing.linear, useNativeDriver: true }));
    const start = () => { loop.reset(); loop.start(); };
    if (AppState.currentState === 'active') start();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') start();
      else loop.stop();
    });
    return () => { subscription.remove(); loop.stop(); };
  }, [phase, animated, look]);
  const wave = look === 'ocean';
  const falling = look === 'nature' || look === 'snowy';
  const gears = look === 'robotic';
  return <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} onLayout={e => {
    const { width, height } = e.nativeEvent.layout;
    setFrame(prev => prev.width === width && prev.height === height ? prev : { width, height });
  }}>
    {wave && <Animated.View style={{ position: 'absolute', bottom: '12%', opacity: 0.19,
      transform: [{ translateX: phase.interpolate({ inputRange: [0, 1], outputRange: [-128, 0] }) }] }}>
      <Svg width={frame.width + 150} height={76}>
        {[0, 1, 2].map(i => <Path key={i} stroke={color} strokeWidth={2} fill="none"
          d={`M0 ${18 + i * 17} ` + 'q32 -24 64 0 t64 0 '.repeat(Math.ceil(frame.width / 128) + 2)} />)}
      </Svg>
    </Animated.View>}
    {[0.11, 0.72, 0.32, 0.88, 0.54].map((left, i) => {
      const t = Animated.modulo(Animated.add(phase, i * 0.4 + 0.11), 1);
      const sign = i % 2 ? 1 : -1;
      const drift = (wave ? 12 : 32) * sign;
      const distance = falling ? frame.height * 0.66 : wave ? -65 : 18 * sign;
      return <Animated.View key={i} style={{ position: 'absolute', left: left * frame.width,
        top: (falling ? 0.06 * (i % 4) : wave ? 0.76 : 0.16 + i * 0.15) * frame.height,
        opacity: t.interpolate({ inputRange: [0, 0.24, 0.75, 1], outputRange: [0, 0.17, 0.12, 0] }),
        transform: [
          { translateY: Animated.multiply(t, distance) },
          { translateX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, gears ? 0 : drift, look === 'halloween' ? -drift : 0] }) },
          { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', (gears ? 360 : falling ? 145 : 25) * sign + 'deg'] }) },
          { scale: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.75, look === 'space' ? 1.45 : 1, 0.75] }) },
        ] }}>
        <ThemeSymbol look={look} size={(gears ? 38 : 19) + i * 3} color={color} />
      </Animated.View>;
    })}
  </View>;
}
