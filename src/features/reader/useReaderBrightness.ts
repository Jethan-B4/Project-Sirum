import * as Brightness from 'expo-brightness';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { createBrightnessSession } from './brightnessSession';

const updateBrightness = createBrightnessSession({
  async captureRestore() {
    if (Platform.OS === 'android') return Brightness.restoreSystemBrightnessAsync;
    const original = await Brightness.getBrightnessAsync();
    return () => Brightness.setBrightnessAsync(original);
  },
  set: Brightness.setBrightnessAsync,
});

export function useReaderBrightness(percent: number) {
  const level = useRef(percent);
  const refresh = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    level.current = percent;
    refresh.current?.();
  }, [percent]);

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;
    let active = AppState.currentState === 'active';
    let windowFocused = true;
    const apply = () => { void updateBrightness(active && windowFocused ? level.current / 100 : null).catch(() => {}); };
    refresh.current = apply;
    const state = AppState.addEventListener('change', next => { active = next === 'active'; apply(); });
    const blur = Platform.OS === 'android' && AppState.addEventListener('blur', () => { windowFocused = false; apply(); });
    const focus = Platform.OS === 'android' && AppState.addEventListener('focus', () => { windowFocused = true; apply(); });
    apply();
    return () => {
      state.remove();
      if (blur) blur.remove();
      if (focus) focus.remove();
      refresh.current = undefined;
      void updateBrightness(null).catch(() => {});
    };
  }, []));
}
