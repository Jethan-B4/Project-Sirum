import { useMemo } from 'react';
import { Easing, FadeIn, LinearTransition, ZoomIn } from 'react-native-reanimated';
import { useMotion } from './useMotion';

// Animate the card only. Leave the backdrop and interactive anchors stationary.
export function usePopupMotion() {
  const { duration } = useMotion();
  return useMemo(() => {
    if (!duration) return;
    const time = Math.round(duration * 0.78);
    const ease = Easing.out(Easing.cubic);
    return {
      enter: ZoomIn.duration(time).easing(ease),
      layout: LinearTransition.duration(time).easing(ease),
      reveal: FadeIn.withInitialValues({ opacity: 0.32 }).duration(Math.round(time * 0.7)).easing(ease),
    };
  }, [duration]);
}
