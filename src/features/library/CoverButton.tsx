import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { getDocumentAsync } from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import { BottomSheet } from '@/components/ui/sheet';
import { PrimaryButton } from '@/components/ui/controls';
import { useChrome } from '@/components/chrome/app-bar';
import type { LibraryDocument } from '@/db/repositories/documents';
import { SelectionButton } from './SelectionTools';
import { editCover } from './editCover';

export function CoverButton({ book, refresh }: { book: LibraryDocument; refresh(): void | Promise<void> }) {
  const [uri, setUri] = useState('');
  useEffect(() => () => {
    if (uri && uri.startsWith(Paths.cache.uri + (Paths.cache.uri.endsWith('/') ? '' : '/'))) {
      try { new File(uri).delete(); } catch { /* The system may have evicted this picker copy. */ }
    }
  }, [uri]);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const { toast } = useChrome();
  async function choose() {
    if (lock.current) return;
    lock.current = true;
    try {
      const pick = await getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
      if (!pick.canceled) { setUri(pick.assets[0].uri); setError(''); }
    } catch { toast('Could not open the image picker'); }
    finally { lock.current = false; }
  }
  async function save(portable: boolean) {
    if (lock.current || !uri) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const folder = portable ? await Directory.pickDirectoryAsync() : undefined;
      const filename = await editCover(book, uri, folder);
      setUri('');
      await refresh();
      toast(filename ? 'Saved ' + filename : 'Library cover updated');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not save this cover.';
      if (!/cancel|did not select/i.test(message)) setError(message);
    } finally { lock.current = false; setBusy(false); }
  }
  return <>
    <SelectionButton icon="image-outline" label="Edit book cover" disabled={!book.local_uri} onPress={choose} />
    <BottomSheet visible={!!uri} title="Save book cover" onClose={() => { if (!lock.current) setUri(''); }}>
      <View className="gap-3">
        {!!uri && <Image cachePolicy="memory" source={{ uri }} contentFit="contain" accessibilityLabel="New book cover" style={{ height: 160 }} />}
        <Text className="font-ui text-tx">{book.title}</Text>
        <Text className="font-ui text-mu">{book.format === 'pdf' ? 'Save the cover in your library.' :
          'Save the cover in your library, or also embed it in a new EPUB in a folder you choose.'} Your original book and reading progress stay in place.</Text>
        {!!error && <Text accessibilityLiveRegion="polite" className="font-ui text-tx">{error}</Text>}
        <PrimaryButton disabled={busy} label={busy ? 'Saving cover…' : 'Save in Sirum'} onPress={() => save(false)} />
        {book.format !== 'pdf' && <PrimaryButton ghost disabled={busy} label="Save in Sirum and export EPUB" onPress={() => save(true)} />}
      </View>
    </BottomSheet>
  </>;
}
