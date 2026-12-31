import { vars } from 'nativewind';
import React, { createContext, useContext, useMemo } from 'react';
import { View } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { useSettings } from '@/features/settings/SettingsProvider';
import { mainTones, preferences, themeKey, tones, type Preferences } from './personal';
import { SettingKeys } from '@/lib/settingsKeys';
import {
  appFontFamily,
  hexToRgb,
  resolveAccent,
  resolveThemeName,
  themeVars,
  themePalette,
  type ThemePalette,
  type ResolvedAccent,
  type ResolvedThemeName,
} from './palette';

export interface AppTheme {
  /** 'system' resolved against the OS, then mapped to a concrete palette. */
  name: ResolvedThemeName;
  colors: ThemePalette;
  isDark: boolean;
  isPureBlack: boolean;
  isLight: boolean;
  accent: ResolvedAccent;
  appFont: string;
  personal: Preferences;
  imageOpacity: number;
  paper?: ReturnType<typeof tones>;
}

const AppThemeContext = createContext<AppTheme | null>(null);

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme();
  const { get, getJson } = useSettings();
  const raw = getJson<Preferences>(themeKey);
  const look = raw?.look, custom = raw?.custom, main = raw?.main, reader = raw?.reader;
  const file = raw?.photo?.file, color = raw?.photo?.color;
  const personal = useMemo(() => preferences({ look, custom, main, reader,
    photo: file && color ? { file, color } : undefined }), [look, custom, main, reader, file, color]);

  const themeChoice = get(SettingKeys.deviceTheme);
  const pureBlack = get(SettingKeys.pureBlack);
  const accentChoice = get(SettingKeys.deviceAccent);
  const fontChoice = get(SettingKeys.deviceAppFont);

  const { theme, varStyle } = useMemo(() => {
    const name = resolveThemeName(themeChoice, scheme);
    const isDark = name === 'dark';
    const p = mainTones(personal, isDark);
    const palette = p ? { bg: hexToRgb(p.bg), sf: hexToRgb(p.sf), sf2: hexToRgb(p.sf2),
      tx: hexToRgb(p.tx), mu: hexToRgb(p.mu), ln: hexToRgb(p.ln) } : themePalette(name, pureBlack, accentChoice);
    const accent = p ? { ac: p.ac, acb: p.acb, soft: p.soft, hex: p.ac, hexStrong: p.acb }
      : resolveAccent(accentChoice, !isDark);
    const nativeColor = (rgb: string) => 'rgb(' + rgb.replace(/ /g, ',') + ')';
    const theme: AppTheme = {
      name, personal, imageOpacity: p?.opacity ?? 0,
      paper: personal.reader && personal.photo ? tones(personal.photo.color, isDark, true) : undefined,
      colors: { bg: nativeColor(palette.bg), sf: nativeColor(palette.sf), sf2: nativeColor(palette.sf2),
        tx: nativeColor(palette.tx), mu: nativeColor(palette.mu), ln: nativeColor(palette.ln) },
      isDark,
      isPureBlack: isDark && pureBlack && !p,
      isLight: !isDark,
      accent,
      appFont: appFontFamily(fontChoice),
    };
    return { theme, varStyle: vars(themeVars(name, accentChoice, fontChoice, pureBlack, palette, accent)) as object };
  }, [scheme, themeChoice, accentChoice, fontChoice, pureBlack, personal]);

  return (
    <AppThemeContext.Provider value={theme}>
      <View style={[{ flex: 1 }, varStyle]}>{children}</View>
    </AppThemeContext.Provider>
  );
}

export function useAppTheme(): AppTheme {
  const ctx = useContext(AppThemeContext);
  if (!ctx) throw new Error('useAppTheme must be used inside <AppThemeProvider>');
  return ctx;
}
