import { notify, requestNotices } from '@/lib/notifications';
import * as DocumentPicker from 'expo-document-picker';
import { supportsLinks } from '../library/bookAccess';
import { linkPrivateCopy, retireExtraction, type LegacyBook } from './reduceStorage';
import { compactImages } from '@/formats/epub/bookImages';
import { compactChapters } from '@/formats/chapterStorage';
import { useFocusEffect } from 'expo-router';
import { getFreeDiskStorageAsync, getInfoAsync } from 'expo-file-system/legacy';
import { useCallback, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { getDb } from '@/db/client';
import { OptionGroup, Section, PrimaryButton } from '@/components/ui/controls';
import { formatBytes } from '@/lib/formatBytes';
import { storage, summarizeBooks, trimTemporaryFiles } from './storageMaintenance';

type Book = { id: string; title: string; size_bytes: number | null; deleted_at: string | null; text_dir: string | null };
const stored = 'deleted_at IS NULL OR device_files_erased=0';

async function libraryFiles() {
  const db = await getDb();
  const rows = await db.getAllAsync<Book & {local_uri: string | null}>(
    'SELECT id,title,size_bytes,local_uri,deleted_at,text_dir FROM documents WHERE ' + stored + ' ORDER BY title');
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
  const [busy, setBusy] = useState<'compress' | 'clear' | 'link'>();
  const [summary, setSummary] = useState('');
  const [limit, setLimit] = useState(5);
  useFocusEffect(useCallback(() => {
    let active = true;
    measure().then(result => { if (active) { setReport(result); setError(false); } })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []));
  const usage = report?.usage;
  const { books, retained, olderImports } = useMemo(() => summarizeBooks(report?.rows ?? [], usage), [report, usage]);
  const known = books.filter(book => book.bytes !== null);

  async function maintain(action: 'compress' | 'clear' | 'link') {
    if (busy) return;
    setBusy(action);
    setSummary('');
    try {
      if (action === 'link') {
        const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: false, multiple: true });
        if (result.canceled) return;
        let linked = 0;
        await requestNotices();
        for (const [index, file] of result.assets.entries()) {
          const message = 'Checking original ' + (index + 1) + ' of ' + result.assets.length;
          setSummary(message);
          const report = (fraction: number) => notify('storage', 'Linking originals', message,
            Math.floor((index + fraction) / result.assets.length * 100));
          report(0);
          if (await linkPrivateCopy(file.uri, report).catch(() => false)) linked++;
        }
        const message = linked + ' linked · ' + (result.assets.length - linked) + ' skipped. Only identical local files with lasting access qualify.';
        setSummary(message);
        notify('storage', 'Finished checking originals', message);
      } else if (action === 'clear') {
        await requestNotices();
        notify('storage', 'Clearing temporary files', 'Checking cached files…', -1);
        const ok = await trimTemporaryFiles(true);
        const message = ok ? 'Temporary files checked. Android may keep some cache.' : 'Some temporary files could not be cleared.';
        setSummary(message);
        notify('storage', 'Storage check finished', message);
      } else {
        const db = await getDb();
        await requestNotices();
        notify('storage', 'Reducing book storage', 'Checking books…', -1);
        const rows = await db.getAllAsync<LegacyBook>(
          "SELECT * FROM documents WHERE (" + stored + ") AND text_dir LIKE '%/chapters'");
        let kept = 0;
        let saved = 0;
        for (const [index, row] of rows.entries()) {
          function report(fraction: number) {
            const message = 'Checking book ' + (index + 1) + ' of ' + rows.length;
            setSummary(message);
            notify('storage', 'Reducing book storage', message, Math.floor((index + fraction) / rows.length * 100));
          }
          report(0);
          const retired = await retireExtraction(row, report).catch(() => null);
          if (retired !== null) saved += retired;
          else {
            kept++;
            saved += await compactChapters(row.text_dir).catch(() => 0);
            saved += await compactImages(row.text_dir).catch(() => 0);
          }
        }
        const message = (saved ? 'Freed ' + formatBytes(saved) + '.' : 'No space reclaimed.') +
          (kept ? ' Kept chapter files for ' + kept + (kept === 1 ? ' book' : ' books') + ' that could not be verified.' : '');
        setSummary(message);
        notify('storage', 'Storage check finished', message);
      }
    } catch {
      notify('storage', 'Storage check stopped', 'Review book storage in Settings.');
      setSummary(action === 'clear' ? 'Could not finish clearing temporary files.' : 'Check stopped. Check free space and try again.');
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
        {usage.app + usage.data >= 100_000_000 && <Text className="font-ui text-mu text-[13px]">
          Above the 100 MB target. Review private copies and cache below. Android and pending updates also use space.
        </Text>}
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
      {olderImports > 0 && <>
        <Text className="font-ui text-tx">{olderImports === 1 ? '1 older import' : olderImports + ' older imports'}</Text>
        <Text className="font-ui text-mu text-[13px]">Updates keep older chapter files. Check them against the originals, including recoverable books. Sirum removes verified copies and compresses remaining chapters. Originals and reading data stay safe.</Text>
        <PrimaryButton ghost label={busy === 'compress' ? 'Checking…' : 'Reduce book storage'} disabled={!!busy} onPress={() => void maintain('compress')} />
      </>}
      {supportsLinks && !!usage?.originals && <OptionGroup title="Link existing books" detail="Free space used by private copies">
        <Text className="font-ui text-mu text-[13px]">Choose original files in their permanent folder. Sirum will delete its private copies only for exact matches and read the selected files in place. Keep those files where they are.</Text>
        <PrimaryButton ghost label={busy === 'link' ? 'Checking…' : 'Choose originals and link matches'}
          disabled={!!busy} onPress={() => void maintain('link')} />
      </OptionGroup>}
      {!!summary && <Text accessibilityLiveRegion="polite" className="font-ui text-tx">{summary}</Text>}
      <Metric label={(usage?.bookBytes ? 'Library on device · ' : 'Original files · ') + books.length}
        value={formatBytes(books.length && !known.length ? null : known.reduce((sum, book) => sum + book.bytes!, 0))} />
      {known.length !== books.length && <Text className="font-ui text-mu text-xs">Total excludes files with unknown sizes.</Text>}
      {!!books.length && <OptionGroup title="Storage by book">
      {books.slice(0, limit).map(book => <Metric key={book.id} label={book.title} value={formatBytes(book.bytes)}
        detail={usage?.bookBytes && book.size_bytes !== null ? 'Original · ' + formatBytes(book.size_bytes) : undefined} />)}
      {limit < books.length && <PrimaryButton ghost label="Show more books" onPress={() => setLimit(limit + 20)} />}
      </OptionGroup>}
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
