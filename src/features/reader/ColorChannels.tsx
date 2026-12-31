import * as Clipboard from 'expo-clipboard';
import Slider from '@react-native-community/slider';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { IconButton } from '@/components/ui/icon';
import { SegmentedControl } from '@/components/ui/controls';
import { useAppTheme } from '@/theme/ThemeProvider';
import { byteHex, colorOpacity, fromHsv, parseHex, rgbChannels, squareSelection, toHsv } from './themeColor';

function Channel({ label, value, max, display, tint, onChange }: {
  label: string; value: number; max: number; display?: string; tint: string; onChange(value: number): void;
}) {
  const { colors, accent } = useAppTheme();
  return <View>
    <View className="flex-row flex-wrap justify-between gap-x-2">
      <Text className="font-ui text-tx">{label}</Text><Text className="font-ui text-mu">{display ?? Math.round(value)}</Text>
    </View>
    <Slider accessibilityLabel={label} value={value} minimumValue={0} maximumValue={max} step={1} onValueChange={onChange}
      style={{ width: '100%', height: 38 }} minimumTrackTintColor={tint} maximumTrackTintColor={colors.ln} thumbTintColor={accent.hex} />
  </View>;
}

export function ColorChannels({ color, onColor, onValid, onDrag, opaque = false }: {
  opaque?: boolean;
  color: string; onColor(color: string): void; onValid(valid: boolean): void; onDrag(dragging: boolean): void;
}) {
  const { accent, colors } = useAppTheme();
  const [mode, setMode] = useState<'square' | 'rgb'>('square');
  const [input, setInput] = useState(color.toUpperCase());
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [pasteMessage, setPasteMessage] = useState('');
  const [hsv, setHsv] = useState(() => toHsv(color));
  const [size, setSize] = useState({ width: 0, height: 0 });
  const window = useWindowDimensions();
  const sideBySide = window.width >= 600 && window.width > window.height;
  const drag = useRef<{
    finger: GestureResponderEvent['nativeEvent']['identifier'];
    left: number; top: number; width: number; height: number;
  } | null>(null);
  function update(hex: string, fromSquare = false) {
    const next = parseHex(hex)!;
    setPasteMessage('');
    onColor(next);
    setInput(next.toUpperCase());
    onValid(true);
    if (!fromSquare) setHsv(toHsv(next));
  }
  async function paste() {
    const text = await Clipboard.getStringAsync().catch(() => '');
    if (!mounted.current) return;
    const hex = parseHex(text);
    if (hex && (!opaque || hex.length === 7)) update(hex);
    else setPasteMessage('Copy a hex color, then tap Paste.');
  }
  function changeSquare(next: typeof hsv) {
    setHsv(next);
    update(fromHsv(next.hue, next.saturation, next.value) + color.slice(7), true);
  }
  function startDrag({ nativeEvent: touch }: GestureResponderEvent) {
    if (!size.width || !size.height) return;
    const bounds = { ...size, left: touch.pageX - touch.locationX, top: touch.pageY - touch.locationY };
    drag.current = { ...bounds, finger: touch.identifier };
    onDrag(true);
    changeSquare({ hue: hsv.hue, ...squareSelection(touch.pageX, touch.pageY, bounds) });
  }
  function moveDrag({ nativeEvent }: GestureResponderEvent) {
    const bounds = drag.current;
    if (!bounds) return;
    const touch = nativeEvent.changedTouches.find(point => point.identifier === bounds.finger);
    if (touch) changeSquare({ hue: hsv.hue, ...squareSelection(touch.pageX, touch.pageY, bounds) });
  }
  function endDrag() {
    drag.current = null;
    onDrag(false);
  }
  const hueColor = fromHsv(hsv.hue, 1, 1);
  const opacity = Math.round(colorOpacity(color) * 100);
  return <View className="mt-3 gap-2">
    <Text className="font-ui text-tx">Hex color</Text>
    <View className="flex-row items-center gap-1">
      <TextInput accessibilityLabel="Hex color" autoCapitalize="none" autoCorrect={false} spellCheck={false}
        value={input} placeholder={opaque ? '#RRGGBB' : '#RRGGBB or #RRGGBBAA'} placeholderTextColor={colors.mu}
        className="flex-1 font-ui text-tx border border-line rounded-lg px-3 min-h-11" returnKeyType="done"
        onChangeText={text => {
          setPasteMessage('');
          setInput(text);
          const hex = parseHex(text);
          const valid = !!hex && (!opaque || hex.length === 7);
          onValid(valid);
          if (valid) { onColor(hex); setHsv(toHsv(hex)); }
        }} />
      <IconButton icon="clipboard-outline" label="Paste hex color" onPress={paste} />
    </View>
    {!!pasteMessage && <Text accessibilityLiveRegion="polite" className="font-ui text-mu">{pasteMessage}</Text>}
    {(!parseHex(input) || (opaque && parseHex(input)?.length !== 7)) && <Text accessibilityLiveRegion="polite" className="font-ui text-mu">
      {opaque ? 'Enter 3 or 6 hex digits.' : 'Enter 3, 4, 6 or 8 hex digits.'}</Text>}
    <SegmentedControl options={[['square', 'Color square'], ['rgb', 'RGB sliders']]} value={mode} onChange={setMode} />
    <View style={{ flexDirection: mode === 'square' && sideBySide ? 'row' : 'column', gap: 8 }}>
      {mode === 'square' && <View style={sideBySide ? { flex: 1 } : undefined}>
        <View testID="reading-color-square" accessible={false} style={{ width: '100%', maxWidth: window.height * 0.6, aspectRatio: 1, alignSelf: 'center', overflow: 'hidden', backgroundColor: hueColor, borderRadius: 8 }}
          onLayout={({ nativeEvent: { layout } }) => {
            if (layout.width !== size.width || layout.height !== size.height) {
              if (drag.current) endDrag();
              setSize({ width: layout.width, height: layout.height });
            }
          }} onStartShouldSetResponder={() => true}
          onResponderGrant={startDrag} onResponderMove={moveDrag}
          onResponderTerminationRequest={() => false} onResponderRelease={e => { moveDrag(e); endDrag(); }} onResponderTerminate={endDrag}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <LinearGradient colors={['#ffffff', '#ffffff00']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={['#00000000', '#000000']} style={StyleSheet.absoluteFill} />
            <View style={{ position: 'absolute', left: Math.max(0, Math.min(size.width - 16, hsv.saturation * size.width - 8)),
              top: Math.max(0, Math.min(size.height - 16, (1 - hsv.value) * size.height - 8)), width: 16, height: 16,
              backgroundColor: color.slice(0, 7), borderRadius: 8, borderWidth: 2, borderColor: hsv.value > 0.65 ? '#222222' : '#ffffff' }} />
          </View>
        </View>
      </View>}
      <View style={mode === 'square' && sideBySide ? { flex: 1, justifyContent: 'center' } : undefined}>
        {mode === 'square'
          ? <Channel label="Hue" value={hsv.hue} max={360} display={Math.round(hsv.hue) + '°'} tint={hueColor}
              onChange={hue => changeSquare({ ...hsv, hue })} />
          : (['Red', 'Green', 'Blue'] as const).map((name, i) => <Channel key={name} label={name} value={rgbChannels(color)[i]}
              max={255} tint={['#cc5050', '#469063', '#4c82ce'][i]}
              onChange={n => update(color.slice(0, 1 + 2 * i) + byteHex(n) + color.slice(3 + 2 * i))} />)}
        {!opaque && <Channel label="Opacity" max={100} value={opacity} display={opacity + '%'} tint={accent.hex}
          onChange={n => update(color.slice(0, 7) + byteHex(255 * n / 100), true)} />}
      </View>
    </View>
  </View>;
}
