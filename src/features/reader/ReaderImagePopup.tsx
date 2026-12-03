import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Directory, File } from 'expo-file-system';
import { GestureDetector, GestureHandlerRootView, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/icon';
import { useAppTheme } from '@/theme/ThemeProvider';

export type ReaderImage = { uri: string; label: string; href?: string };

function clamp(value: number, limit: number) {
  'worklet';
  return Math.max(-limit, Math.min(limit, value));
}

function ZoomImage({ image }: { image: ReaderImage }) {
  const [view, setView] = useState({ width: 0, height: 0 });
  const [aspect, setAspect] = useState(1);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const initial = useSharedValue({ scale: 1, x: 0, y: 0 });
  const width = Math.min(view.width, view.height * aspect);
  const height = width / aspect;
  function zoom(next: number, focusX = 0, focusY = 0, fromX = focusX, fromY = focusY) {
    'worklet';
    const value = Math.max(1, Math.min(6, next));
    const ratio = value / scale.value;
    x.value = clamp(focusX + (x.value - fromX) * ratio, Math.max(0, (width * value - view.width) / 2));
    y.value = clamp(focusY + (y.value - fromY) * ratio, Math.max(0, (height * value - view.height) / 2));
    scale.value = value;
  }
  const pinch = usePinchGesture({
    onActivate: e => { 'worklet'; initial.value = { scale: scale.value, x: e.focalX - view.width / 2, y: e.focalY - view.height / 2 }; },
    onUpdate: e => {
      'worklet';
      const fx = e.focalX - view.width / 2, fy = e.focalY - view.height / 2;
      zoom(initial.value.scale * e.scale, fx, fy, initial.value.x, initial.value.y);
      initial.value = { scale: initial.value.scale, x: fx, y: fy };
    },
  });
  const pan = usePanGesture({
    maxPointers: 1, onUpdate: e => {
      'worklet';
      if (e.numberOfPointers !== 1) return;
      x.value = clamp(x.value + e.changeX, Math.max(0, (width * scale.value - view.width) / 2));
      y.value = clamp(y.value + e.changeY, Math.max(0, (height * scale.value - view.height) / 2));
    },
  });
  const gestures = useSimultaneousGestures(pinch, pan);
  const transform = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }] }));
  return <>
    <GestureDetector gesture={gestures}>
      <View collapsable={false} style={{ flex: 1, overflow: 'hidden' }}
        onLayout={e => { const { width, height } = e.nativeEvent.layout; setView({ width, height }); }}>
        <Animated.View style={[StyleSheet.absoluteFill, transform]}>
          <Image source={{ uri: image.uri }} contentFit="contain" style={StyleSheet.absoluteFill}
            accessible accessibilityLabel={image.label} onLoad={e => {
              if (e.source.width && e.source.height) setAspect(e.source.width / e.source.height);
              setStatus('ready');
            }} onError={() => setStatus('failed')} />
        </Animated.View>
        {status !== 'ready' && <View pointerEvents="none" style={StyleSheet.absoluteFill} className="items-center justify-center">
          {status === 'loading' ? <ActivityIndicator accessibilityLabel="Loading image" /> : <Text className="font-ui text-mu">Image unavailable</Text>}
        </View>}
      </View>
    </GestureDetector>
    <View className="flex-row justify-center">
      <IconButton label="Zoom out" icon="remove" onPress={() => zoom(scale.value / 1.5)} />
      <IconButton label="Reset zoom" icon="scan-outline" onPress={() => zoom(1)} />
      <IconButton label="Zoom in" icon="add" onPress={() => zoom(scale.value * 1.5)} />
    </View>
  </>;
}

export function ReaderImagePopup({ image, onClose, onLink }: { image: ReaderImage; onClose(): void; onLink(): void }) {
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { accent } = useAppTheme();
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const writing = useRef(false);
  async function save() {
    if (writing.current) return;
    writing.current = true;
    setSaving(true);
    setMessage('');
    try {
      const directory = await Directory.pickDirectoryAsync();
      const file = new File(image.uri);
      await file.copy(directory, { overwrite: false });
      setMessage('Saved ' + file.name);
    } catch (error) {
      const reason = String(error);
      if (!/cancel/i.test(reason)) setMessage(/exist/i.test(reason) ? 'A file with this name already exists. Choose another folder.' : 'Could not save the image. Try another folder.');
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }
  return <GestureHandlerRootView style={StyleSheet.absoluteFill}>
    <View accessibilityViewIsModal className="flex-1 items-center justify-center bg-black/60 px-4"
      style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss image" style={StyleSheet.absoluteFill} onPress={onClose} />
      <View className="w-full max-w-[680px] overflow-hidden rounded-2xl bg-surface"
        style={{ height: Math.min(height * 0.78, height - insets.top - insets.bottom - 24) }}>
        <View className="flex-row items-center px-3 py-1">
          <Text numberOfLines={1} className="flex-1 font-ui font-semibold text-tx">{image.label}</Text>
          <IconButton icon="close" label="Close image" onPress={onClose} />
        </View>
        <View className="mx-3 my-1 flex-1 overflow-hidden rounded-lg">
          <ZoomImage key={width + '/' + height} image={image} />
        </View>
        {message && <Text accessibilityLiveRegion="polite" className="px-3 text-center font-ui text-mu">{message}</Text>}
        <View className="flex-row items-center justify-end gap-4 border-t border-line px-4">
          {image.href && <Pressable accessibilityRole="button" className="min-h-11 justify-center" onPress={onLink}><Text className="font-ui text-accent">Open link</Text></Pressable>}
          <Pressable accessibilityRole="button" disabled={saving} onPress={save} className="min-h-11 flex-row items-center gap-2">
            {saving && <ActivityIndicator size="small" color={accent.hex} />}
            <Text className="font-ui font-semibold text-accent">{saving ? 'Saving…' : 'Save image'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  </GestureHandlerRootView>;
}
