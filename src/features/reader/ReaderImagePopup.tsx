import { RippleButton } from '@/components/ui/RippleButton';
import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ZoomImage } from '@/components/ui/ZoomImage';
import { Directory, File } from 'expo-file-system';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/icon';
import { useAppTheme } from '@/theme/ThemeProvider';

export type ReaderImage = { uri: string; label: string; href?: string };

export function ReaderImagePopup({ image, onClose, onLink, actions, placeholder }: {
  image: ReaderImage; onClose(): void; onLink?(): void; actions?: ReactNode; placeholder?: ReactNode;
}) {
  const { height, width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { accent } = useAppTheme();
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [natural, setNatural] = useState({ width: 200, height: 120 });
  const maxWidth = Math.max(1, Math.min(680, width - insets.left - insets.right - 32) - 24);
  const maxHeight = Math.max(54, height - insets.top - insets.bottom - 186 - (message ? 48 * fontScale : 0) - (actions ? 56 : 0));
  const fit = Math.min(actions ? 8 : 2, maxWidth / natural.width, maxHeight / natural.height);
  const view = { width: natural.width * fit, height: natural.height * fit };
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
      <View className="rounded-2xl bg-surface"
        style={{ width: Math.min(maxWidth + 24, Math.max(actions ? 360 : 276, view.width + 24)) }}>
        <View className="flex-row items-center px-3 py-1">
          <Text numberOfLines={1} className="flex-1 font-ui font-semibold text-tx">{image.label}</Text>
          <IconButton icon="close" label="Close image" onPress={onClose} />
        </View>
        <View className="mx-3 my-1">
          {image.uri ? <ZoomImage key={image.uri + width + '/' + height} image={image.uri} label={image.label} view={view} onSize={setNatural} />
            : <View className="items-center py-3">{placeholder}</View>}
        </View>
        {message && <Text numberOfLines={2} accessibilityLiveRegion="polite" className="px-3 text-center font-ui text-mu">{message}</Text>}
        <View className="flex-row flex-wrap items-center justify-end gap-x-2 border-t border-line px-3 py-1">
          {actions ?? <>
          {image.href && <RippleButton accessibilityRole="button" className="rounded-lg px-1 min-h-11 justify-center" onPress={onLink}><Text className="font-ui text-accent">Open link</Text></RippleButton>}
          <RippleButton accessibilityRole="button" disabled={saving} onPress={save} className="rounded-lg px-1 min-h-11 flex-row items-center gap-2">
            {saving && <ActivityIndicator size="small" color={accent.hex} />}
            <Text className="font-ui font-semibold text-accent">{saving ? 'Saving…' : 'Save image'}</Text>
          </RippleButton>
          </>}
        </View>
      </View>
    </View>
  </GestureHandlerRootView>;
}
