import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useAppTheme } from '@/theme/ThemeProvider';
import { rippleBounds, type RippleFrame } from './ripple';

type Props = Omit<ComponentProps<typeof Pressable>, 'android_ripple'> & {
  circle?: boolean;
  /** A centered visual surface inside a larger hit target. */
  rippleFrame?: RippleFrame;
  /** Clip feedback to a 36dp checkbox slot, even when the label receives the tap. */
  checkboxInset?: number;
  rippleColor?: string;
};
type Wave = ReturnType<typeof rippleBounds> & { spread: Animated.Value; opacity: Animated.Value };

/** Clip a child to the actual rounded button. Android foreground drawables
 * can paint square corners even when the Pressable clips its children. */
export function RippleButton({ checkboxInset, circle = checkboxInset != null, rippleFrame, rippleColor, className, children, onLayout,
  onPressIn, onPressOut, ...props }: Props) {
  const { accent } = useAppTheme();
  const reduced = useReducedMotion();
  const bounds = useRef({ width: 0, height: 0 });
  const [wave, setWave] = useState<Wave | null>(null);
  const active = useRef<Wave | null>(null);
  useEffect(() => {
    if (!wave || reduced) return;
    const grow = Animated.timing(wave.spread, { toValue: 1, duration: wave.duration,
      easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false });
    grow.start();
    return () => grow.stop();
  }, [wave, reduced]);

  return <Pressable {...props} className={`overflow-hidden ${className ?? ''}`}
    onLayout={event => {
      bounds.current = event.nativeEvent.layout;
      onLayout?.(event);
    }}
    onPressIn={event => {
      const { width, height } = bounds.current;
      const { locationX, locationY } = event.nativeEvent;
      if (width && height && !props.disabled && !props.accessibilityState?.disabled && !props['aria-disabled']) {
        active.current = { ...rippleBounds(width, height, locationX, locationY, circle, checkboxInset, rippleFrame),
          spread: new Animated.Value(reduced ? 1 : 0), opacity: new Animated.Value(circle ? 0.24 : 0.18) };
        setWave(active.current);
      }
      onPressIn?.(event);
    }}
    onPressOut={event => {
      const released = active.current;
      active.current = null;
      if (reduced) setWave(null);
      else if (released) {
        Animated.timing(released.opacity, { toValue: 0, duration: 165, useNativeDriver: true, isInteraction: false })
          .start(() => setWave(current => current === released ? null : current));
      }
      onPressOut?.(event);
    }}>
    {state => <>
      {typeof children === 'function' ? children(state) : children}
      {wave && <View pointerEvents="none" style={[styles.center, checkboxInset != null && { alignItems: 'flex-start', paddingStart: checkboxInset }]}>
        <View style={{ overflow: 'hidden', width: wave.clipWidth, height: wave.clipHeight, borderRadius: wave.radius }}>
          <Animated.View style={{
            position: 'absolute', width: wave.waveWidth, height: wave.waveHeight,
            borderRadius: Math.min(wave.waveWidth, wave.waveHeight) / 2,
            left: '50%', top: '50%', marginLeft: -wave.waveWidth / 2, marginTop: -wave.waveHeight / 2,
            backgroundColor: rippleColor ?? accent.hex, opacity: wave.opacity,
            transform: [
              { translateX: wave.spread.interpolate({ inputRange: [0, 1], outputRange: [wave.dx, 0] }) },
              { translateY: wave.spread.interpolate({ inputRange: [0, 1], outputRange: [wave.dy, 0] }) },
              { scale: wave.spread },
            ],
          }} />
        </View>
      </View>}
    </>}
  </Pressable>;
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFill, zIndex: 10, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
