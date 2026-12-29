import { SearchHeader } from '@/components/ui/SearchTransition';
import { summarizeImport } from './importSummary';
import { reviewFilter, selectMatches } from './reviewSearch';
import { access } from './bookAccess';
import { DeviceAccess, supportsDeviceScan } from './DeviceAccess';
import { useForgetScanFolder } from '@/features/library/LibraryActions';
import { useTranslate } from '@/features/settings/useTranslate';
import { notify, requestNotices } from '@/lib/notifications';
import { LinkBooksOption } from '../settings/LinkBooksOption';
import { ThemedScrollView as ScrollView, renderThemedScroll } from '@/components/ui/ThemedScrollView';
import { SortableEntries } from '@/components/ui/SortableEntries';
import { Directory, type File } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Platform,
  Share,
  Text, TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { ImportEntryDetails, ViewChoice, type EntryView } from './EntryView';
import { SelectionButton, SelectionToolbar, SelectionTools, type SelectionAction } from './SelectionTools';
import { Icon } from '@/components/ui/icon';
import { RippleButton } from '@/components/ui/RippleButton';
import { contrastText } from '@/lib/color';
import { useAppTheme } from '@/theme/ThemeProvider';
import { ImportHistory } from './ImportHistory';
import { SCAN_URI_KEY } from '../backup/files';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { AppBar, Screen, useChrome } from '@/components/chrome/app-bar';
import { Chip, ButtonRow, Section, SegmentedControl, PrimaryButton } from '@/components/ui/controls';
import { useScrollIndicator, useSettings } from '@/features/settings/SettingsProvider';
import type { ImportResult, PickedFile } from './importer';
import { documentFormats, SettingKeys, type DocumentFormat, type ImportMethod } from '@/lib/settingsKeys';

import { bookFile } from './bookFormats';

const MAX_DEPTH = 12;

interface ScanFile {
  name: string;
  path: string;
  ext: string;
  selected: boolean;
  size?: number | null;
  originalName?: string | null;
}

interface ScanState {
  files: (ScanFile & { reviewId: string })[];
  errors: string[];
}

/** One file's outcome within an import run (plan 5.1.1 ImportReport). */
interface RunItem extends PickedFile {
  status: ImportResult['status'];
  reason?: string;
  documentId?: string;
}

/** File name from a (possibly percent-encoded) SAF/document URI. */
function nameFromUri(uri: string): string {
  let decoded = uri;
  try {
    decoded = decodeURIComponent(uri);
  } catch {
    /* Provider supplied an unescaped file name. */
  }
  const raw = decoded.split('/').pop()?.split(':').pop() || 'book';
  return raw;
}

/**
 * Recursively collect candidate files under a SAF directory URI.
 * Case-insensitive extension match on the decoded name (SAF URIs percent-encode
 * '/' as %2F, and providers report inconsistent MIME types). A visited set
 * guards against loops; unreadable folders are recorded, not silently skipped.
 */
async function scanTree(
  uri: string,
  depth: number,
  visited: Set<string>,
  errors: string[],
  formats: readonly DocumentFormat[],
): Promise<ScanFile[]> {
  if (depth > MAX_DEPTH || visited.has(uri)) return [];
  visited.add(uri);
  let entries: (Directory | File)[];
  try {
    entries = new Directory(uri).list();
  } catch {
    errors.push('Could not read a folder (' + nameFromUri(uri) + ')');
    return [];
  }
  const out: ScanFile[] = [];
  for (const entry of entries) {
    if (entry instanceof Directory) {
      const nested = await scanTree(entry.uri, depth + 1, visited, errors, formats);
      for (const file of nested) out.push(file);
    } else {
      const name = nameFromUri(entry.uri);
      const file = bookFile(name, entry.type);
      if (file.ext && formats.includes(file.ext)) out.push({ name: file.name, originalName: name === file.name ? name : null,
        path: entry.uri, ext: file.ext, size: entry.size, selected: true });
    }
  }
  return out;
}

const RESULT_LABEL: Record<RunItem['status'], string> = {
  added: 'Imported',
  duplicate: 'Duplicate',
  unsupported: 'Skipped',
  error: 'Failed',
};

export default function ImportScreen() {
  const forgetScanFolder = useForgetScanFolder();
  const focused = useIsFocused();
  const showScrollbar = useScrollIndicator('main');
  const t = useTranslate();
  const router = useRouter();
  const { get, set } = useSettings();
  const { toast } = useChrome();
  const navMode = get(SettingKeys.deviceNavMode);
  const method = get(SettingKeys.deviceImportMethod);

  const [entryView, setEntryView] = useState<EntryView>('book');
  const [reviewMethod, setReviewMethod] = useState<ImportMethod>(method);
  const [filter, setFilter] = useState<string | null>(null);
  const [types, setTypes] = useState<DocumentFormat[]>([]);
  const scanFormats = types.length ? types : documentFormats;
  const [scanUri, setScanUri] = useState<string | null>(null);
  const [scan, setScan] = useState<ScanState | null>(null);
  const [run, setRun] = useState<ReturnType<typeof summarizeImport<RunItem>> | null>(null);
  const [activity, setActivity] = useState('');
  const locked = useRef(false);
  const reviewGeneration = useRef(0);
  const busy = activity.length > 0;
  const { accent } = useAppTheme();

  useFocusEffect(useCallback(() => {
    let active = true;
    AsyncStorage.getItem(SCAN_URI_KEY)
      .then((v) => { if (active) setScanUri(v); })
      .catch(() => {});
    return () => { active = false; reviewGeneration.current++; setScan(null); };
  }, []));

  async function perform(label: string, task: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setActivity(label);
    try {
      await task();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Operation could not finish');
    } finally {
      locked.current = false;
      setActivity('');
    }
  }

  async function revokeAccess() {
    await perform('Updating folder access…', async () => {
      await AsyncStorage.removeItem(SCAN_URI_KEY);
      setScanUri(null);
      setScan(null);
      toast('Scan folder forgotten');
    });
  }

  async function scanDevice() {
    await perform('Scanning device…', async () => {
      if (!access?.scanDevice) return;
      const ticket = reviewGeneration.current;
      setRun(null);
      await requestNotices();
      const files: ScanState['files'] = [];
      notify('import', 'Scanning device', 'Looking for books…', -1);
      try {
        let first = true;
        while (ticket === reviewGeneration.current) {
          const batch = await access.scanDevice(first, scanFormats);
          first = false;
          if (ticket !== reviewGeneration.current) break;
          for (const file of batch.files) files.push({ ...file, selected: false, reviewId: String(files.length) });
          if (batch.done) {
            setReviewMethod('scan');
            setScan({ files, errors: batch.skipped ? [batch.skipped + ' folders could not be read.'] : [] });
            notify('import', 'Scan finished', files.length + ' files found. Review them in Import.');
            return;
          }
          const status = files.length + ' files found';
          setActivity('Scanning device · ' + status);
          notify('import', 'Scanning device', status, -1);
        }
        notify('import', '', '');
      } catch {
        notify('import', 'Scan stopped', 'Check device access in Settings.');
        throw new Error('Check device access or choose a folder instead.');
      } finally {
        await access.stopDeviceScan?.().catch(() => {});
      }
    });
  }

  async function runScan() {
    await perform('Scanning folder…', async () => {
      const ticket = reviewGeneration.current;
      let folder = scanUri;
      if (!folder) {
        const result = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!result.granted) return;
        folder = result.directoryUri;
        await AsyncStorage.setItem(SCAN_URI_KEY, folder);
        setScanUri(folder);
      }
      setRun(null);
      setScan(null);
      const errors: string[] = [];
      await requestNotices();
      notify('import', 'Scanning folder', 'Looking for books…', -1);
      const files = await scanTree(folder, 0, new Set(), errors, scanFormats).then(found => {
        notify('import', 'Scan finished', found.length + ' files found. Review them in Import.');
        return found;
      }, error => {
        notify('import', 'Scan stopped', 'Check access to the selected folder.');
        throw error;
      });
      if (ticket !== reviewGeneration.current) return;
      setReviewMethod('scan');
      setScan({ files: files.map((f, i) => ({ ...f, reviewId: String(i) })), errors });
    });
  }

  async function importFiles(files: PickedFile[]) {
    const items: RunItem[] = new Array(files.length);
    setRun(null);
    setScan(null);
    await requestNotices();
    const link = get(SettingKeys.linkBooks);
    let cursor = 0;
    let completed = 0;
    function report() {
      const message = completed + ' of ' + files.length + ' processed';
      setActivity('Importing books · ' + message);
      notify('import', 'Importing books', message, Math.floor(completed * 100 / files.length));
    }
    report();
    const { importDocument } = await import('./importer').catch(error => {
      notify('import', 'Import stopped', 'Could not load the importer.');
      throw error;
    });
    async function worker() {
      while (cursor < files.length) {
        const index = cursor++;
        const file = files[index];
        try {
          const result = await importDocument({ ...file, link }, files.length === 1 ? label => {
            setActivity(label + '…');
            notify('import', 'Importing book', label, -1);
          } : undefined);
          items[index] = {
            ...file, status: result.status,
            reason: 'reason' in result ? result.reason : result.status === 'duplicate'
              ? 'Already in your library (' + result.title + ')' : result.linked ? 'Linked to original' : 'Private copy',
            documentId: result.status === 'duplicate' ? result.documentId : undefined,
          };
        } catch (error) {
          items[index] = { ...file, status: 'error', reason: error instanceof Error ? error.message : 'Could not import file' };
        }
        if (++completed !== files.length) report();
      }
    }
    // Overlap native hashing and file I/O without opening the whole selection at once.
    try {
      await Promise.all([worker(), worker()]);
    } catch (error) {
      notify('import', 'Import stopped', 'Review import history for details.');
      throw error;
    }
    const result = summarizeImport(items);
    setRun(result);
    notify('import', 'Import finished', result.summary);
    toast(result.summary);
  }

  async function pickFiles() {
    await perform('Choosing files…', async () => {
      const ticket = reviewGeneration.current;
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          'text/plain', 'text/markdown', 'text/x-markdown',
          'application/epub+zip',
          'application/pdf',
          'application/octet-stream',
          'application/zip',
          '*/*',
        ],
        // Keep the original Android URI so eligible files can be read in place.
        copyToCacheDirectory: Platform.OS !== 'android',
        multiple: true,
      });
      if (res.canceled || ticket !== reviewGeneration.current) return;
      setReviewMethod('manual');
      setRun(null);
      const files = res.assets.map((asset, index) => {
        const { ext, name } = bookFile(asset.name, asset.mimeType);
        return {
          name, originalName: asset.name,
          reviewId: String(index), path: asset.uri, size: asset.size, ext: ext ?? '', selected: true,
        };
      });
      setScan({ errors: [], files });
    });
  }

  function toggleCandidate(id: string) {
    setScan(previous => {
      if (!previous) return previous;
      const index = previous.files.findIndex(file => file.reviewId === id);
      if (index < 0) return previous;
      const files = previous.files.slice();
      files[index] = { ...files[index], selected: !files[index].selected };
      return { ...previous, files };
    });
  }

  const copyReport = useCallback(async () => {
    if (!run) return;
    const lines = [
      `Sirum import report — ${run.items.length} file${run.items.length === 1 ? '' : 's'}`,
      run.summary,
      '',
      ...run.items.map((r) =>
        r.reason
          ? `${r.name}: ${RESULT_LABEL[r.status]} — ${r.reason}`
          : `${r.name}: ${RESULT_LABEL[r.status]}`,
      ),
    ];
    try {
      await Share.share({ message: lines.join('\n') });
    } catch {
      toast('Could not share the report');
    }
  }, [run, toast]);

  const scanSupported = Platform.OS === 'android';
  const effectiveTab: ImportMethod = scanSupported ? (scan ? reviewMethod : method) : 'manual';

  const reviewing = scan != null;
  const searching = filter !== null;
  if (!reviewing && searching) setFilter(null);
  const accepts = React.useMemo(() => reviewFilter(filter ?? ''), [filter]);
  const matches = React.useMemo(() => accepts ? scan?.files.filter(accepts) ?? [] : scan?.files ?? [], [accepts, scan]);
  useFocusEffect(useCallback(() => {
    if (!reviewing) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (searching) setFilter(null);
      else if (!locked.current) setScan(null);
      return true;
    });
    return () => back.remove();
  }, [reviewing, searching]));
  const selected = React.useMemo(() => scan?.files.filter(file => file.selected) ?? [], [scan]);
  const hiddenCount = accepts ? selected.length - matches.filter(file => file.selected).length : 0;

  function changeSelection(action: SelectionAction) {
    setScan(previous => previous && ({
      ...previous,
      files: selectMatches(previous.files, accepts, action),
    }));
  }

  return (
    <Screen>
      <SelectionToolbar>
        <AppBar title="Import" leading={navMode === 'side' ? 'menu' : 'none'}
          customAction={reviewing && !busy ? <SelectionTools onChange={changeSelection}
            count={matches.length} selected={selected.length - hiddenCount} actions={[
              { icon: 'search', label: 'Search files', disabled: searching, onPress: () => setFilter('') },
              { icon: 'add', label: 'Add to library', disabled: !selected.length,
                onPress: () => perform('Importing books…', () => importFiles(selected.map(file =>
                  ({ uri: file.path, name: file.name, size: file.size, originalName: file.originalName })))) },
            ]} /> : undefined} />
      </SelectionToolbar>
      {/* The picker and scan controls can render while ImportHistory reads the recent log. */}
      <View className="flex-1 px-3 pt-2 pb-3">
        {scanSupported && !reviewing && (
          <View className="mb-3">
            <SegmentedControl<ImportMethod>
              options={[
                ['scan', 'Scan device'],
                ['manual', 'Manual import'],
              ]}
              disabled={busy}
              value={effectiveTab}
              onChange={async (v) => {
                if (v === method) return;
                setScan(null);
                setRun(null);
                await set(SettingKeys.deviceImportMethod, v);
              }}
            />
          </View>
        )}

        {busy && (
          <View
            accessibilityLiveRegion="polite"
            className="flex-row items-center gap-3 rounded-xl bg-surface px-4 py-3 mb-2"
          >
            <ActivityIndicator color={accent.hex} />
            <Text numberOfLines={2} className="flex-1 font-ui text-tx text-sm">
              {activity}
            </Text>
          </View>
        )}

        {reviewing ? (
          <>
            <SelectionToolbar>
              <SearchHeader open={searching} toolbar={<View className="flex-row items-center justify-between gap-3 mb-1">
                  <SelectionButton icon="close" label="Close import selection" disabled={busy} onPress={() => setScan(null)} />
                  <Text className="flex-1 font-ui text-tx text-base font-semibold">
                    {t(effectiveTab === 'scan' ? 'Scanned books' : 'Chosen files')} ({scan.files.length})
                  </Text>
              </View>}>
                <View className="flex-row items-center justify-between gap-3 mb-1">
                  <SelectionButton icon="arrow-back" label="Back" onPress={() => setFilter(null)} />
                  <TextInput autoFocus autoCorrect={false} value={filter ?? ''} onChangeText={setFilter} returnKeyType="search"
                    placeholder={t('Search files')} accessibilityLabel={t('Search files')}
                    className="flex-1 min-h-11 rounded-full border border-line bg-surface text-tx font-ui text-base px-4 py-2" />
                  {!!filter && <SelectionButton icon="close" label="Clear search" onPress={() => setFilter('')} />}
                </View>
              </SearchHeader>
            </SelectionToolbar>
            {searching ? <Text className="font-ui text-mu mb-2" accessibilityLiveRegion="polite">
              {matches.length} / {scan.files.length} · {selected.length} {t('selected')}{hiddenCount ? ' · ' + hiddenCount + ' ' + t('hidden') : ''}
              {'\n'}{t('Selection tools apply to matches')}
            </Text> : <>
              <LinkBooksOption compact />
              <ViewChoice value={entryView} onChange={setEntryView} />
            </>}
            <SortableEntries keyboardShouldPersistTaps="handled" label={file => file.name} disabled={busy} filtering={searching}
              onDrop={files => setScan(previous => previous && files.length === previous.files.length ? { ...previous, files } : previous)}
              showsVerticalScrollIndicator={showScrollbar}
              style={{ flex: 1 }}
              className="rounded-xl bg-surface"
              data={matches}
              keyExtractor={file => file.reviewId}
              ListHeaderComponent={
                scan.errors.length ? (
                  <Text className="font-ui text-mu px-4 py-2">{scan.errors.join('\n')}</Text>
                ) : undefined
              }
              ListEmptyComponent={
                <Text className="font-ui text-mu p-4">
                  {accepts ? t('No matches found.') : 'No supported books found.'}
                </Text>
              }
              renderItem={({ item }) => (
                <RippleButton
                  accessibilityRole="checkbox"
                  accessibilityLabel={item.name}
                  accessibilityState={{ checked: item.selected, disabled: busy }}
                  disabled={busy}
                  className="flex-row items-center gap-3 px-4 py-3 border-b border-line"
                  onPress={() => toggleCandidate(item.reviewId)}
                  onLongPress={() => toggleCandidate(item.reviewId)}
                  style={item.selected ? { backgroundColor: accent.hex + '18' } : undefined}
                >
                  <Icon
                    name={item.selected ? 'checkbox' : 'square-outline'}
                    tone={item.selected ? 'accent' : 'muted'}
                    size={22}
                  />
                  <ImportEntryDetails busy={busy || !focused} view={searching ? 'file' : entryView} name={item.name} path={item.path} size={item.size} format={item.ext} />
                </RippleButton>
              )}
            />
            {!searching && <Text className="font-ui text-mu pt-2">{selected.length} {t('selected')} · {t('More')} → {t('Add to library')}</Text>}
          </>
        ) : run ? (
          <>
            <Text className="font-ui text-tx text-base font-semibold">{t('Import results')}</Text>
            <Text className="font-ui text-mu text-sm my-2">
              {run.summary}
            </Text>
            <FlatList renderScrollComponent={renderThemedScroll} showsVerticalScrollIndicator={showScrollbar}
              style={{ flex: 1 }}
              data={run.items}
              keyExtractor={(item, index) => item.uri + index}
              renderItem={({ item: r }) => (
                <View className="flex-row items-start gap-2 py-1.5">
                  <Text className="font-ui text-mu text-[13px] w-20" numberOfLines={1}>
                    {RESULT_LABEL[r.status]}
                  </Text>
                  <View className="flex-1 min-w-0">
                    <Text numberOfLines={1} className="font-ui text-tx text-[13px] font-medium">
                      {r.name}
                    </Text>
                    {!!r.reason && (
                      <Text numberOfLines={2} className="font-ui text-mu text-[12px]">
                        {r.reason}
                      </Text>
                    )}
                  </View>
                  {r.status === 'duplicate' && r.documentId && (
                    <RippleButton
                      onPress={() => router.push(`/reader/${r.documentId}` as never)}
                      className="px-2 py-1 rounded-full"
                      rippleColor={contrastText(accent.hexStrong)} style={{ backgroundColor: accent.hexStrong }}
                    >
                      <Text
                        className="font-ui text-[12px] font-semibold"
                        style={{ color: contrastText(accent.hexStrong) }}>
                        Open
                      </Text>
                    </RippleButton>
                  )}
                </View>
              )}
            />
            <ButtonRow>
              {run.failedItems.length > 0 && (
                <PrimaryButton
                  label="Retry failed"
                  disabled={busy}
                  onPress={() => perform('Retrying files…', () => importFiles(run.failedItems))}
                />
              )}
              <PrimaryButton label="Copy report" ghost onPress={copyReport} />
              <PrimaryButton label="Done" ghost onPress={() => setRun(null)} />
            </ButtonRow>
          </>
        ) : (
          <ScrollView showsVerticalScrollIndicator={showScrollbar} style={{ flex: 1 }}>
            {effectiveTab === 'scan' ? (
              <>
                <Text className="font-ui text-tx font-semibold mb-2">{t('File types')}</Text>
                <View className="flex-row flex-wrap mb-1">
                  <Chip label="All" selected={!types.length} disabled={busy} onPress={() => setTypes([])} />
                  {documentFormats.map(type => <Chip key={type} label={type.toUpperCase()} disabled={busy}
                    selected={types.includes(type)} onPress={() => setTypes(current => {
                      const next = current.includes(type) ? current.filter(t => t !== type) : [...current, type];
                      return next.length === documentFormats.length ? [] : next;
                    })} />)}
                </View>
                {supportsDeviceScan && <Section title="Shared storage" description="Search mounted storage for the selected file types.">
                  <DeviceAccess disabled={busy} onScan={scanDevice} />
                </Section>}
                <Section
                  title={scanUri ? 'Scan folder' : 'Choose a folder'}
                  description="Search this folder and its subfolders for the selected file types."
                >
                  <ButtonRow>
                    <PrimaryButton
                      label={scanUri ? 'Scan now' : 'Allow access and scan'}
                      onPress={runScan}
                      disabled={busy}
                    />
                    {scanUri && (
                      <PrimaryButton
                        label="Forget folder"
                        ghost
                        onPress={() => forgetScanFolder(revokeAccess)}
                        disabled={busy}
                      />
                    )}
                  </ButtonRow>
                </Section>
              </>
            ) : (
              <Section title="Choose files" description="Import from the system file picker.">
                <PrimaryButton label="Choose files" onPress={pickFiles} disabled={busy} />
              </Section>
            )}
            {!busy && <ImportHistory />}
          </ScrollView>
        )}
      </View>
    </Screen>
  );
}
