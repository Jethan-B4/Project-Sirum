import { useEffect, useRef, useState } from 'react';
import { Modal, Text, View, useWindowDimensions } from 'react-native';
import type { ImageRef } from 'expo-image-manipulator';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ButtonHints } from '@/components/ui/ButtonHint';
import { ZoomImage } from '@/components/ui/ZoomImage';
import type { Crop } from './crop';
import type { FramePicture, PictureKind } from './photos';

type Request = { image: ImageRef; kind: PictureKind };

// The caller owns the bitmap until the crop is accepted, canceled or unmounted.
export function usePhotoCrop() {
  const [request, setRequest] = useState<Request>();
  const complete = useRef<(rect?: Crop) => void>(undefined);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; complete.current?.(); complete.current = undefined; };
  }, []);
  const frame: FramePicture = (image, kind) => new Promise(resolve => {
    if (!mounted.current || complete.current) return resolve(undefined);
    complete.current = resolve;
    setRequest({ image, kind });
  });
  function finish(rect?: Crop) {
    setRequest(undefined);
    complete.current?.(rect);
    complete.current = undefined;
  }
  return { frame, editor: request && <CropEditor {...request} finish={finish} /> };
}

function CropEditor({ image, kind, finish }: Request & { finish(rect?: Crop): void }) {
  const { width, height, fontScale } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const avatar = kind === 'avatar';
  const cover = kind === 'cover';
  const aspect = avatar ? 1 : cover ? 2 / 3 : width / height;
  const compact = height - safe.top - safe.bottom < 420;
  const maxWidth = Math.max(1, Math.min(640, width - safe.left - safe.right - 40));
  const maxHeight = Math.max(58, height - safe.top - safe.bottom - (compact ? 158 : 206) - Math.max(0, fontScale - 1) * 68);
  const h = Math.min(maxWidth / aspect, cover && width < 420 ? Math.max(58, maxHeight - 56) : maxHeight);
  const view = { width: h * aspect, height: h };
  const title = avatar ? 'Crop profile picture' : cover ? 'Crop book cover' : 'Crop background';
  return <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent
    supportedOrientations={['portrait', 'landscape']} onRequestClose={() => finish()}>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ButtonHints>
        <View accessibilityViewIsModal className="flex-1 bg-black/80 items-center justify-center"
          style={{ paddingTop: safe.top, paddingBottom: safe.bottom, paddingHorizontal: Math.max(8, safe.left, safe.right) }}>
          <View className="bg-surface rounded-2xl w-full max-w-[680px]">
            <Text accessibilityRole="header" className="font-ui font-semibold text-tx text-base text-center py-2">{title}</Text>
            {!compact && <Text className="font-ui text-sm text-mu text-center px-3 mb-3">Drag to position. Pinch or double-tap to zoom.</Text>}
            <ZoomImage key={width + '/' + height} image={image} label={title} view={view}
              crop={{ avatar, allowOriginal: cover, source: { width: image.width, height: image.height }, onApply: finish, onCancel: () => finish() }} />
          </View>
        </View>
      </ButtonHints>
    </GestureHandlerRootView>
  </Modal>;
}
