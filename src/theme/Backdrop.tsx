import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { looks, type Look } from './personal';
import { scenic, Scenery } from './ThemeArt';
import { photoUri } from './photos';
import { useAppTheme } from './ThemeProvider';

// The same small line drawings identify the choices, menu and profile banner.
const patterns: Record<Look, string> = {
  classic: '',
  custom: 'M0 78 Q35 15 70 55 T140 35 T210 45 M0 90 Q35 27 70 67 T140 47 T210 57 M0 102 Q35 39 70 79 T140 59 T210 69',
  nature: 'M1 98 Q62 32 176 12 M16 83 Q3 32 52 16 Q58 55 16 83 M43 63 Q86 42 114 67 Q66 93 43 63 M79 42 Q76 12 119 4 Q105 39 79 42 M115 29 Q170 20 184 49 Q137 56 115 29 M76 99 Q112 57 190 64 M121 76 Q157 65 172 94 Q136 97 121 76',
  halloween: 'M4 41 Q24 30 30 44 L34 34 L40 44 Q59 26 74 34 Q55 38 51 50 Q40 48 36 64 Q28 49 19 53 Q22 42 4 41 M108 8 Q97 33 128 29 A21 21 0 1 1 108 8 M140 50 C115 35 104 88 137 88 C174 96 184 42 150 49 L155 34 L145 34 Z M126 67 L132 58 L137 67 Z M146 67 L152 58 L157 67 Z M125 73 L136 78 L142 74 L149 78 L158 72',
  ocean: 'M-8 35 Q20 8 46 35 T100 35 T154 35 T208 35 M-8 50 Q20 23 46 50 T100 50 T154 50 T208 50 M-8 66 Q20 39 46 66 T100 66 T154 66 T208 66 M-8 82 Q20 55 46 82 T100 82 T154 82 T208 82',
  robotic: 'M0 15 H45 L80 50 H125 L154 21 H200 M0 28 H40 L75 63 H135 L164 34 H200 M0 76 H40 L58 94 H130 M14 0 V15 M90 50 V17 H118 M118 12 h10 v10 h-10 Z M130 89 h10 v10 h-10 Z M112 63 V81 M108 81 h8 v8 h-8 Z M46 76 h-8 v-8 h8 Z',
  space: 'M76 55 A36 36 0 1 0 148 55 A36 36 0 1 0 76 55 M77 56 C-40 134 260 15 149 41 M38 13 L41 26 L53 29 L41 32 L38 45 L35 32 L23 29 L35 26 Z M171 62 l2 9 10 2 -10 3 -2 9 -3 -9 -9 -3 9 -2 Z M149 9 l3 6 M65 10 l-2 4 M22 68 l4 -3',
  snowy: 'M0 95 L50 37 L88 90 L116 56 L162 98 M32 58 L49 55 L60 62 L62 54 M97 80 L112 72 L120 76 L124 67 M150 4 V60 M140 10 L150 20 L160 10 M140 54 L150 44 L160 54 M126 18 L174 46 M126 46 L174 18 M126 30 L136 24 V12 M164 52 V40 L175 34 M126 34 L136 40 V52 M164 12 V24 L175 30',
};

export const Motif = memo(function Motif({ look, color }: { look: Look; color: string }) {
  if (!patterns[look]) return null;
  return <Svg width="100%" height="100%" viewBox="0 0 190 100" preserveAspectRatio="xMidYMid meet">
    <Path d={patterns[look]} stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </Svg>;
});

export const Backdrop = memo(function Backdrop({ reader = false }: { reader?: boolean }) {
  const { personal, imageOpacity, paper, accent } = useAppTheme();
  const { photo, look } = personal;
  const opacity = reader ? (paper?.opacity ?? 0) * 0.65 : imageOpacity;
  if (!opacity && (reader || look === 'classic')) return null;
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    {photo && opacity ? <Image source={{ uri: photoUri(photo) }} contentFit="cover" cachePolicy="memory"
      style={[StyleSheet.absoluteFill, { opacity }]} /> : !reader && <>
      <LinearGradient colors={[looks[look].detail + '16', accent.hex + '00', accent.hex + '10']} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', bottom: 0, right: -28, width: '88%', aspectRatio: 1.9, opacity: 0.13 }}>
        <Motif look={look} color={accent.hex} />
      </View>
    </>}
    {!reader && scenic(look) && <Scenery color={accent.hex} look={look} />}
  </View>;
});
