import { compactImages } from '@/formats/epub/bookImages';
import { compactChapters } from '@/formats/chapterStorage';
import { useFocusEffect } from 'expo-router';
import { getFreeDiskStorageAsync, getInfoAsync } from 'expo-file-system/legacy';
import { useCallback, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { getDb } from '@/db/client';
import { Section, PrimaryButton } from '@/components/ui/controls';
import { formatBytes } from '@/lib/formatBytes';
import { storage, summarizeBooks, trimTemporaryFiles } from './storageMaintenance';

type Book = { id: string; title: string; size_bytes: number | null; deleted_at: string | null };
const stored = 'deleted_at IS NULL OR device_files_erased=0';

async function libraryFiles() {
  const db = await getDb();
  const rows = await db.getAllAsync<Book & {local_uri: string | null}>(
    'SELECT id,title,size_bytes,local_uri,deleted_at FROM documents WHERE ' + stored + ' ORDER BY title');
  for (const book of rows) {
    if (book.deleted_at !== null || book.size_bytes !== null || !book.local_uri) continue;
    const info = await getInfoAsync(book.local_uri).catch(() => null);
    if (info?.exists && !info.isDirectory) book.size_bytes = info.size;
  }
  return rows;
}

async function measure() {
  const [usage, rows, free] = await Promise.all([
    storage?.getStorageUsage?.().catch(() => null) ?? null,
    libraryFiles(),
    getFreeDiskStorageAsync().catch(() => null),
  ]);
  return { usage, rows, free };
}

export function StorageUsage() {
  const [report, setReport] = useState<Awaited<ReturnType<typeof measure>>>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState<'compress' | 'clear'>();
  const [summary, setSummary] = useState('');
  const [limit, setLimit] = useState(5);
  useFocusEffect(useCallback(() => {
    let active = true;
    measure().then(result => { if (active) { setReport(result); setError(false); } })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []));
  const usage = report?.usage;
  const { books, retained } = useMemo(() => summarizeBooks(report?.rows ?? [], usage), [report, usage]);
  const known = books.filter(book => book.bytes !== null);

  async function maintain(action: 'compress' | 'clear') {
    if (busy) return;
    setBusy(action);
    setSummary('');
    try {
      if (action === 'clear') {
        const ok = await trimTemporaryFiles(true);
        setSummary(ok ? 'Temporary files checked. Android may keep some cache.' : 'Some temporary files could not be cleared.');
      } else {
        const db = await getDb();
        const rows = await db.getAllAsync<{ text_dir: string }>(
          'SELECT text_dir FROM documents WHERE (' + stored + ') AND text_dir IS NOT NULL');
        let saved = 0;
        for (const [index, row] of rows.entries()) {
          setSummary('Checking book ' + (index + 1) + ' of ' + rows.length);
          const info = await getInfoAsync(row.text_dir);
          if (!info.exists || !info.isDirectory) continue;
          saved += await compactChapters(row.text_dir);
          saved += await compactImages(row.text_dir);
        }
        setSummary(saved ? 'Book storage reduced by ' + formatBytes(saved) + '.' : 'No more chapter files to compress.');
      }
    } catch {
      setSummary(action === 'clear' ? 'Could not finish clearing temporary files.' : 'Compression stopped. Check free space and try again.');
    } finally {
      const next = await measure().catch(() => null);
      if (next) {
        setReport(next);
        if (action === 'clear' && usage && next.usage && next.usage.cache < usage.cache) {
          const difference = formatBytes(usage.cache - next.usage.cache);
          setSummary(message => message + ' Cache decreased by ' + difference + '.');
        }
      }
      setBusy(undefined);
    }
  }

  return <Section title="Storage usage" description={report ? undefined : error ? 'Storage information is unavailable.' : 'Measuring storage…'}>
    {report && <>
      <Metric label="Installed app and data" value={usage ? formatBytes(usage.app + usage.data) : 'Unavailable here'} />
      {usage && <>
        <Metric label="App installation" value={formatBytes(usage.app)} />
        <Metric label="User data excluding cache" value={formatBytes(Math.max(0, usage.data - usage.cache))} />
        <Metric label="Cache" value={formatBytes(usage.cache)} />
        {!!usage.installer && <Text className="font-ui text-mu text-xs">Cache includes a {formatBytes(usage.installer)} update download.</Text>}
      </>}
      <Metric label="Free device space" value={formatBytes(report.free)} />
      {!!storage?.trimTemporaryFiles && <>
        <Text className="font-ui text-mu text-[13px]">Clear cached images, old temporary copies and obsolete installers. Pending updates and your library stay intact.</Text>
        <PrimaryButton ghost label={busy === 'clear' ? 'Clearing…' : 'Clear temporary files'} disabled={!!busy} onPress={() => void maintain('clear')} />
      </>}
      {usage?.originals !== undefined && <>
        <Text className="font-ui text-tx">Book storage within user data</Text>
        <Metric label="Original copies" value={formatBytes(usage.originals)} />
        <Metric label="Extracted illustrations" value={formatBytes(usage.illustrations)} />
        <Metric label="Chapter files, covers and fonts" value={formatBytes(usage.derived)} />
        {retained > 0 && <Text className="font-ui text-mu text-[13px]">These totals include {formatBytes(retained)} in recoverable copies of removed books.</Text>}
      </>}
      {(!!books.length || retained > 0) && <>
        <Text className="font-ui text-mu text-[13px]">Compress chapter files in your library and recoverable copies. Android also frees duplicate illustrations it can reload from the original EPUB.</Text>
        <PrimaryButton ghost label={busy === 'compress' ? 'Compressing…' : 'Compress chapter files'} disabled={!!busy} onPress={() => void maintain('compress')} />
      </>}
      {!!summary && <Text accessibilityLiveRegion="polite" className="font-ui text-tx">{summary}</Text>}
      <Metric label={(usage?.bookBytes ? 'Library on device · ' : 'Original files · ') + books.length}
        value={formatBytes(books.length && !known.length ? null : known.reduce((sum, book) => sum + book.bytes!, 0))} />
      {known.length !== books.length && <Text className="font-ui text-mu text-xs">Total excludes files with unknown sizes.</Text>}
      {books.slice(0, limit).map(book => <Metric key={book.id} label={book.title} value={formatBytes(book.bytes)}
        detail={usage?.bookBytes && book.size_bytes !== null ? 'Original · ' + formatBytes(book.size_bytes) : undefined} />)}
      {limit < books.length && <PrimaryButton ghost label="Show more books" onPress={() => setLimit(limit + 20)} />}
    </>}
  </Section>;
}

function Metric({label, value, detail}: {label: string; value: string; detail?: string}) {
  return <View className="flex-row items-center justify-between gap-2 border-t border-line py-2">
    <View className="flex-1">
      <Text className="font-ui text-tx">{label}</Text>
      {!!detail && <Text className="font-ui text-mu text-xs">{detail}</Text>}
    </View>
    <Text className="font-ui text-mu">{value}</Text>
  </View>;
}
