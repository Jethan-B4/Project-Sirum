import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import type { ImageRef } from 'expo-image-manipulator';
import { GestureDetector, usePanGesture, usePinchGesture, useTapGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useAppTheme } from '@/theme/ThemeProvider';
import { coverSize, cropRect, type Crop, type Size } from '@/theme/crop';
import { IconButton } from './icon';
import { PrimaryButton } from './controls';

function avatarMask(side: number, r: number) {
  const edge = side - r;
  return `M0 0 H${side} V${side} H0 Z M${r} 0 H${edge} A${r} ${r} 0 0 1 ${side} ${r}
    V${edge} A${r} ${r} 0 0 1 ${edge} ${side} H${r} A${r} ${r} 0 0 1 0 ${edge} V${r} A${r} ${r} 0 0 1 ${r} 0 Z`;
}

function clamp(value: number, limit: number) {
  'worklet';
  return Math.max(-limit, Math.min(limit, value));
}

export function ZoomImage({ image, label, view, onSize, crop }: {
  image: string | ImageRef; label: string; view: Size; onSize?(size: Size): void;
  crop?: { source: Size; avatar: boolean; allowOriginal?: boolean; onApply(rect: Crop): void; onCancel(): void };
}) {
  const { colors, personal } = useAppTheme();
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const initial = useSharedValue({ scale: 1, x: 0, y: 0 });
  const { width, height } = crop ? coverSize(crop.source, view) : view;
  const radius = crop?.avatar ? view.width / (personal.look === 'robotic' ? 5 : 2) : 4;
  function zoom(next: number, focusX = 0, focusY = 0, fromX = focusX, fromY = focusY) {
    'worklet';
    const value = Math.max(1, Math.min(6, next));
    const ratio = value / scale.get();
    x.set(clamp(focusX + (x.get() - fromX) * ratio, Math.max(0, (width * value - view.width) / 2)));
    y.set(clamp(focusY + (y.get() - fromY) * ratio, Math.max(0, (height * value - view.height) / 2)));
    scale.set(value);
  }
  const pinch = usePinchGesture({
    onActivate: e => { 'worklet'; initial.set({ scale: scale.get(), x: e.focalX - view.width / 2, y: e.focalY - view.height / 2 }); },
    onUpdate: e => {
      'worklet';
      const fx = e.focalX - view.width / 2, fy = e.focalY - view.height / 2;
      zoom(initial.get().scale * e.scale, fx, fy, initial.get().x, initial.get().y);
      initial.set({ scale: initial.get().scale, x: fx, y: fy });
    },
  });
  const pan = usePanGesture({
    maxPointers: 1, onUpdate: e => {
      'worklet';
      if (e.numberOfPointers !== 1) return;
      x.set(clamp(x.get() + e.changeX, Math.max(0, (width * scale.get() - view.width) / 2)));
      y.set(clamp(y.get() + e.changeY, Math.max(0, (height * scale.get() - view.height) / 2)));
    },
  });
  const doubleTap = useTapGesture({
    numberOfTaps: 2, maxDistance: 12,
    onActivate: e => {
      'worklet';
      if (scale.get() > 1) zoom(1);
      else zoom(2.5, 0, 0, e.x - view.width / 2, e.y - view.height / 2);
    },
  });
  const gestures = useSimultaneousGestures(pinch, pan, doubleTap);
  const transform = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }] }));
  return <>
    <View style={[view, { alignSelf: 'center', backgroundColor: colors.sf2, borderRadius: 4,
      shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowRadius: 4, shadowOpacity: 0.24, elevation: 3 }]}>
    <GestureDetector gesture={gestures}>
      <View collapsable={false} style={{ flex: 1, overflow: 'hidden', borderRadius: 4 }}>
        <Animated.View style={[{ position: 'absolute', width, height, top: (view.height - height) / 2, left: (view.width - width) / 2 }, transform]}>
          <Image cachePolicy="memory" source={typeof image === 'string' ? { uri: image } : image} contentFit={crop ? 'fill' : 'contain'} style={StyleSheet.absoluteFill}
            accessible accessibilityLabel={label} accessibilityHint="Double tap to zoom or reset. Pinch to zoom and drag to move." onLoad={e => {
              if (e.source.width && e.source.height) onSize?.({ width: e.source.width, height: e.source.height });
              setStatus('ready');
            }} onError={() => setStatus('failed')} />
        </Animated.View>
        {crop && <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {crop.avatar ? <Svg width={view.width} height={view.height}>
            <Path fill="#0009" fillRule="evenodd" d={avatarMask(view.width, radius)} />
          </Svg> : [1, 2].map(n => <View key={n} style={StyleSheet.absoluteFill}>
            <View style={{ position: 'absolute', left: view.width * n / 3, height: '100%', width: 1, backgroundColor: '#ffffff66' }} />
            <View style={{ position: 'absolute', top: view.height * n / 3, width: '100%', height: 1, backgroundColor: '#ffffff66' }} />
          </View>)}
          <View style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 2, borderColor: 'white' }]} />
        </View>}
        {!crop && status !== 'ready' && <View pointerEvents="none" style={StyleSheet.absoluteFill} className="items-center justify-center">
          {status === 'loading' ? <ActivityIndicator accessibilityLabel="Loading image" /> : <Text className="font-ui text-mu">Image unavailable</Text>}
        </View>}
      </View>
    </GestureDetector>
    </View>
    <View className="mt-1 flex-row justify-center">
      <IconButton label="Zoom out" icon="remove" onPress={() => zoom(scale.get() / 1.5)} />
      <IconButton label="Reset zoom" icon="scan-outline" onPress={() => zoom(1)} />
      <IconButton label="Zoom in" icon="add" onPress={() => zoom(scale.get() * 1.5)} />
    </View>
    {crop && <View className="flex-row flex-wrap justify-between border-t border-line px-3 py-1">
      <PrimaryButton ghost label="Cancel" onPress={crop.onCancel} />
      {crop.allowOriginal && <PrimaryButton ghost label="Full image" disabled={status === 'failed'}
        onPress={() => crop.onApply({ ...crop.source, originX: 0, originY: 0 })} />}
      <PrimaryButton label="Apply" disabled={status === 'failed'} onPress={() =>
        crop.onApply(cropRect(crop.source, view, scale.get(), x.get(), y.get()))} />
    </View>}
  </>;
}
