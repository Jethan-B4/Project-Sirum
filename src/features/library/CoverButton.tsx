import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Directory } from 'expo-file-system';
import { usePhotoCrop } from '@/theme/usePhotoCrop';
import { pickFramedImage, type FramedImage } from '@/theme/photos';
import { Image } from 'expo-image';
import { BottomSheet } from '@/components/ui/sheet';
import { PrimaryButton } from '@/components/ui/controls';
import { useChrome } from '@/components/chrome/app-bar';
import type { LibraryDocument } from '@/db/repositories/documents';
import { editCover } from './editCover';

export function useCoverEditor(refresh: () => void | Promise<void>) {
  const { frame, editor } = usePhotoCrop();
  const [preview, setPreview] = useState<{ book: LibraryDocument; picked: FramedImage }>();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => () => preview?.picked.image.release(), [preview]);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const { toast } = useChrome();
  async function choose(target: LibraryDocument) {
    if (lock.current) return;
    lock.current = true;
    try {
      const picked = await pickFramedImage('cover', frame);
      if (!picked) return;
      if (!mounted.current) { picked.image.release(); return; }
      setPreview({ book: target, picked });
      setError('');
    } catch (cause) {
      toast(cause instanceof Error && cause.message === 'Image exceeds 32 MB' ? cause.message : 'Could not load this photo');
    }
    finally { lock.current = false; }
  }
  async function save(portable: boolean) {
    if (lock.current || !preview) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const folder = portable ? await Directory.pickDirectoryAsync() : undefined;
      const filename = await editCover(preview.book, preview.picked, folder);
      setPreview(undefined);
      await refresh();
      toast(filename ? 'Saved ' + filename : 'Library cover updated');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not save this cover.';
      if (!/cancel|did not select/i.test(message)) setError(message);
    } finally { lock.current = false; setBusy(false); }
  }
  if (!preview) return { choose, editor };
  const { book, picked } = preview;
  return { choose, editor: <BottomSheet visible title="Save book cover" onClose={() => { if (!lock.current) setPreview(undefined); }}>
      <View className="gap-3">
        <Image cachePolicy="none" source={picked.image} contentFit="contain" accessibilityLabel="New book cover" style={{ height: 160 }} />
        <Text className="font-ui text-tx">{book.title}</Text>
        <Text className="font-ui text-mu">{book.format === 'pdf' ? 'Save the cover in your library.' :
          'Save the cover in your library, or also embed it in a new EPUB in a folder you choose.'} Your original book and reading progress stay in place.</Text>
        {!!error && <Text accessibilityLiveRegion="polite" className="font-ui text-tx">{error}</Text>}
        <PrimaryButton disabled={busy} label={busy ? 'Saving cover…' : 'Save in Sirum'} onPress={() => save(false)} />
        {book.format !== 'pdf' && <PrimaryButton ghost disabled={busy} label="Save in Sirum and export EPUB" onPress={() => save(true)} />}
      </View>
    </BottomSheet> };
}
