import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Animated, StyleSheet } from 'react-native';

type Turn = { progress: Animated.Value; travel: number; paper: string };

// The front edge travels with the finger. The back of the leaf bows out most
// halfway through the turn and flattens against the paper at either end.
export function PageFold({ progress, travel, paper }: Turn) {
  const forward = travel > 0;
  const depth = Math.min(104, Math.abs(travel) * 0.24);
  const lift = progress.interpolate({ inputRange: [0, 0.16, 0.48, 0.82, 1], outputRange: [0, 0.68, 1, 0.66, 0] });
  return <Animated.View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
    style={[styles.edge, { left: forward ? -depth : undefined, right: forward ? undefined : -depth,
      width: depth * 2, opacity: progress.interpolate({ inputRange: [0, 0.09, 0.88, 1], outputRange: [0, 1, 1, 0] }),
      transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [travel, 0] }) },
        { scaleX: forward ? lift : Animated.multiply(lift, -1) }] }]}>
    <LinearGradient colors={['#00000000', '#0000003d', '#00000000']} locations={[0, 0.34, 1]}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
    <LinearGradient colors={['#00000042', '#ffffff48', '#ffffff0a', '#00000052']}
      locations={[0, 0.2, 0.56, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
      style={[styles.reverse, { backgroundColor: paper }]} />
  </Animated.View>;
}

// Counter-translate the destination inside a moving clip. Keep native text,
// images and the scroll offset intact when a prepared chapter becomes active.
export function TurnFace({ turn, children }: { turn?: Turn; children: ReactNode }) {
  const move = (sign: number) => ({ transform: [{ translateX: turn ? turn.progress.interpolate({
    inputRange: [0, 1], outputRange: [sign * turn.travel, 0],
  }) : 0 }] });
  return <>
    <Animated.View style={[styles.clip, turn && { backgroundColor: turn.paper }, move(1)]}>
      <Animated.View style={[styles.page, move(-1)]}>{children}</Animated.View>
    </Animated.View>
    {turn && <PageFold {...turn} />}
  </>;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  clip: { flex: 1, overflow: 'hidden' },
  edge: { position: 'absolute', top: 0, bottom: 0 },
  reverse: { position: 'absolute', top: '-4%', bottom: '-4%', right: '49%', width: '37%',
    borderTopLeftRadius: 16, borderBottomLeftRadius: 48, transformOrigin: 'right center',
    transform: [{ skewX: '-1.8deg' }] },
});
