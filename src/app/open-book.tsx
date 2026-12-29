import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Screen } from '@/components/chrome/app-bar';
import { PrimaryButton } from '@/components/ui/controls';
import { ThemedScrollView } from '@/components/ui/ThemedScrollView';
import { access, type IncomingFile } from '@/features/library/bookAccess';
import { bookFile } from '@/features/library/bookFormats';
import type { PickedFile } from '@/features/library/importer';

export default function OpenBook() {
  const { request } = useLocalSearchParams<{ request: string }>();
  return <IncomingBook key={request} token={request} />;
}

function IncomingBook({ token }: { token: string }) {
  const router = useRouter();
  const [book, setBook] = useState<PickedFile>();
  const [error, setError] = useState('');
  const [stage, setStage] = useState('');
  const busy = useRef(false);
  const active = useRef(false);
  const pending = useRef<Promise<IncomingFile>>(undefined);
  useEffect(() => {
    active.current = true;
    const failed = () => { if (active.current) setError('Open the file again from your file manager or choose it in Import.'); };
    if (typeof token === 'string' && access?.takeOpenBook) {
      pending.current ??= access.takeOpenBook(token);
      pending.current.then(file => {
        if (!active.current) return;
        const originalName = file.name.split(/[\\/]/).pop()?.trim() || 'Book';
        const { name, ext } = bookFile(originalName, file.mimeType);
        if (!ext) return failed();
        setBook({ name, uri: file.uri, originalName, link: false });
      }).catch(failed);
    } else failed();
    return () => { active.current = false; };
  }, [token]);

  async function open() {
    if (!book || busy.current) return;
    busy.current = true;
    setStage('Opening book…');
    setError('');
    try {
      const { importDocument } = await import('@/features/library/importer');
      const result = await importDocument(book, setStage);
      if (!active.current) return;
      if ('documentId' in result) {
        router.replace({ pathname: '/reader/[id]', params: { id: result.documentId } });
      } else setError(result.reason);
    } catch {
      if (active.current) setError('Could not read this file. Try choosing it in Import.');
    } finally {
      busy.current = false;
      if (active.current) setStage('');
    }
  }

  return <Screen showNav={false}>
    <ThemedScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20 }}>
      <View className="rounded-2xl bg-surface p-5 gap-3">
        <Text className="font-ui text-tx text-xl font-semibold">Open in Sirum</Text>
        {book && <>
          <Text className="font-ui text-tx text-base" numberOfLines={4}>{book.name}</Text>
          <Text className="font-ui text-mu">Open the existing book or add a private copy to your library. The original stays where it is.</Text>
        </>}
        {!!error && <Text accessibilityLiveRegion="polite" className="font-ui text-tx">{error}</Text>}
        {!book && !error && <ActivityIndicator />}
        {book && <PrimaryButton label={stage || 'Open book'} disabled={!!stage} onPress={open} />}
        <PrimaryButton ghost label="Cancel" disabled={!!stage} onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />
      </View>
    </ThemedScrollView>
  </Screen>;
}
