import * as Brightness from 'expo-brightness';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { createBrightnessSession } from './brightnessSession';
import type { BrightnessPreference } from '@/lib/settingsKeys';

const updateBrightness = createBrightnessSession({
  async capture() {
    const level = await Brightness.getBrightnessAsync();
    return { level, restore: Platform.OS === 'android' ? Brightness.restoreSystemBrightnessAsync : () => Brightness.setBrightnessAsync(level) };
  },
  set: Brightness.setBrightnessAsync,
});

/** Auto releases the window override so the OS can continue adjusting the display. */
export function useReaderBrightness(preference: BrightnessPreference, inReader: boolean) {
  const [devicePercent, setDevicePercent] = useState<number | null>(null);
  const level = useRef(preference);
  const refresh = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    level.current = preference;
    refresh.current?.();
  }, [preference]);

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;
    let active = AppState.currentState === 'active';
    let windowFocused = true;
    let revision = 0;
    const apply = async () => {
      const current = ++revision;
      const visible = active && windowFocused;
      const manual = level.current !== 'auto' ? level.current : null;
      await updateBrightness(visible && inReader && manual !== null ? manual / 100 : null);
      if (visible && current === revision && manual === null) {
        const native = await Brightness.getBrightnessAsync();
        if (current === revision) setDevicePercent(Math.round(native * 100));
      }
    };
    const refreshLevel = () => { void apply().catch(() => {}); };
    refresh.current = refreshLevel;
    const state = AppState.addEventListener('change', next => { active = next === 'active'; refreshLevel(); });
    const blur = Platform.OS === 'android' && AppState.addEventListener('blur', () => { windowFocused = false; refreshLevel(); });
    const focus = Platform.OS === 'android' && AppState.addEventListener('focus', () => { windowFocused = true; refreshLevel(); });
    const changes = Platform.OS === 'ios' && Brightness.addBrightnessListener(({ brightness }) => {
      if (active && level.current === 'auto') setDevicePercent(Math.round(brightness * 100));
    });
    refreshLevel();
    return () => {
      ++revision;
      state.remove();
      if (blur) blur.remove();
      if (focus) focus.remove();
      if (changes) changes.remove();
      refresh.current = undefined;
      if (inReader) void updateBrightness(null).catch(() => {});
    };
  }, [inReader]));
  return devicePercent;
}
