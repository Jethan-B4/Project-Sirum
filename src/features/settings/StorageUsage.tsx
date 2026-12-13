import { useFocusEffect } from 'expo-router';
import { requireOptionalNativeModule } from 'expo';
import { getFreeDiskStorageAsync, getInfoAsync } from 'expo-file-system/legacy';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { getDb } from '@/db/client';
import { Section, PrimaryButton } from '@/components/ui/controls';
import { formatBytes } from '@/lib/formatBytes';

type Usage = { app: number; data: number; cache: number };
const native = requireOptionalNativeModule<{getStorageUsage?(): Promise<Usage | null>}>('SirumTextActions');
type Book = { id: string; title: string; size_bytes: number | null };

async function libraryFiles() {
  const db = await getDb();
  const books = await db.getAllAsync<Book & {local_uri: string | null}>(
    'SELECT id,title,size_bytes,local_uri FROM documents WHERE deleted_at IS NULL ORDER BY title');
  // Early imports sometimes lack size_bytes. Measure their private originals on demand.
  for (const book of books) {
    if (book.size_bytes !== null || !book.local_uri) continue;
    const info = await getInfoAsync(book.local_uri).catch(() => null);
    if (info?.exists && !info.isDirectory) book.size_bytes = info.size;
  }
  return books.sort((a, b) => (b.size_bytes ?? -1) - (a.size_bytes ?? -1));
}

export function StorageUsage() {
  const [report, setReport] = useState<{ usage: Usage | null; books: Book[]; free: number | null }>();
  const [error, setError] = useState(false);
  const [limit, setLimit] = useState(5);
  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.all([
      native?.getStorageUsage?.().catch(() => null) ?? null,
      libraryFiles(),
      getFreeDiskStorageAsync().catch(() => null),
    ]).then(([usage, books, free]) => { if (active) { setReport({usage,books,free}); setError(false); } })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []));
  const usage = report?.usage;
  const books = report?.books ?? [];
  const known = books.filter(b => b.size_bytes !== null);
  return <Section title="Storage usage" description={report ? undefined : error ? 'Storage information is unavailable.' : 'Measuring storage…'}>
    {report && <>
      <Metric label="Installed app and data" value={usage ? formatBytes(usage.app + usage.data) : 'Unavailable here'} />
      {usage && <>
        <Metric label="App installation" value={formatBytes(usage.app)} />
        <Metric label="User data, including cache" value={formatBytes(usage.data)} />
        <Metric label="Cache" value={formatBytes(usage.cache)} />
      </>}
      <Metric label="Free device space" value={formatBytes(report.free)} />
      <Metric label={'Book files · ' + books.length} value={formatBytes(books.length && !known.length ? null : known.reduce((sum, book) => sum + book.size_bytes!, 0))} />
      {known.length !== books.length && <Text className="font-ui text-mu text-xs">Total excludes files with unknown sizes.</Text>}
      {books.slice(0, limit).map(book => <Metric key={book.id} label={book.title} value={formatBytes(book.size_bytes)} />)}
      {limit < books.length && <PrimaryButton ghost label="Show more books" onPress={() => setLimit(limit + 20)} />}
    </>}
  </Section>;
}

function Metric({label, value}: {label: string; value: string}) {
  return <View className="flex-row items-center justify-between gap-2 border-t border-line py-2">
    <Text className="flex-1 font-ui text-tx">{label}</Text><Text className="font-ui text-mu">{value}</Text>
  </View>;
}
