import { useTranslate } from '@/features/settings/useTranslate';
import { useDates } from '@/features/settings/useDates';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState, Platform, Text, View } from 'react-native';
import { PrimaryButton, Section, SegmentedControl } from '@/components/ui/controls';
import { backupDirectory, chooseBackupDirectory, directoryPath, exportBackup, failureKey, findBackups, folderName, lastBackup, readBackup, readDetectedBackup, restoreBackup, subscribeBackupStatus, type Frequency } from '../backup/files';
import { activeSchedule, configureSchedule } from '../backup/schedule';
import { useSettings } from './SettingsProvider';

function count(value: number, noun: string) {
  return value + ' ' + noun + (value === 1 ? '' : 's');
}

export function BackupSettings() {
  const t = useTranslate();
  const formatDate = useDates();
  const android = Platform.OS === 'android';
  const { reload } = useSettings();
  const [frequency, setFrequency] = useState<Frequency>('off');
  const [folder, setFolder] = useState<Awaited<ReturnType<typeof backupDirectory>>>(null);
  const [files, setFiles] = useState<string[]>([]);
  const [folderError, setFolderError] = useState('');
  const [choosingFile, setChoosingFile] = useState(false);
  const [saved, setSaved] = useState<Awaited<ReturnType<typeof lastBackup>>>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [report, setReport] = useState('');
  const [pending, setPending] = useState<Awaited<ReturnType<typeof readBackup>> | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    let revision = 0;
    function refresh() {
      const generation = ++revision;
      Promise.all([activeSchedule().catch(() => 'off' as const), backupDirectory(), AsyncStorage.getItem(failureKey)])
        .then(async ([f, directory, error]) => {
          if (!active || generation !== revision) return;
          setFrequency(f); setFolder(directory); setFailure(error);
          const last = directory && await lastBackup(directory.uri);
          let found: string[] = [];
          let message = '';
          try { if (directory) found = await findBackups(directory, last); }
          catch { message = 'Could not open the backup folder. Choose it again to restore access.'; }
          if (!active || generation !== revision) return;
          setSaved(last && found.includes(last.current) ? last : null);
          setFiles(found); setFolderError(message);
        }).catch(() => { if (active) setReport('Could not read backup status.'); });
    }
    refresh();
    const unsubscribe = subscribeBackupStatus(refresh);
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => { active = false; unsubscribe(); listener.remove(); };
  }, []));
  async function run(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true); setReport('');
    try { await action(); } catch (e) { setReport(e instanceof Error ? e.message : 'Backup operation failed.'); }
    finally { locked.current = false; setBusy(false); }
  }
  async function browse() {
    const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: !android });
    if (!picked.canceled) {
      const file = picked.assets[0];
      setPending(await readBackup(file.uri, file.size));
      setChoosingFile(false);
    }
  }
  return <Section title="Reading data backup" description="Each device updates one file in this folder. Keep your original EPUB, PDF, MD and TXT files separately.">
    <Text selectable className="font-ui text-tx mb-1">{folder ? t('Backup folder') + ' · ' + directoryPath(folder.uri) : t('Choose where Sirum saves and looks for backups.')}</Text>
    <PrimaryButton ghost label={folder ? 'Change backup folder' : 'Choose backup folder'} disabled={busy || !!pending}
      onPress={() => void run(async () => { await chooseBackupDirectory(); })} />
    {!!folderError && <Text className="font-ui text-mu">{folderError}</Text>}
    {android && <>
      <Text className="font-ui text-mu mb-1">{t('Automatic backup')}</Text>
      <SegmentedControl<Frequency> value={frequency} disabled={busy || !!pending}
        options={[[ 'off','Off'],['daily','Daily'],['weekly','Weekly']]} onChange={f => void run(async () => {
          if (f !== 'off' && !await backupDirectory() && !await chooseBackupDirectory()) return;
          await configureSchedule(f); setFrequency(f);
          if (f !== 'off') await exportBackup(true);
        })} />
    </>}
    {saved && <Text className="my-2 font-ui text-mu">{t('Last backup')} · {formatDate(saved.time)}{'\n'}{folderName(saved.current)}</Text>}
    {!!failure && <Text className="font-ui text-mu">Last automatic attempt · {failure}</Text>}
    {pending ? <>
      <Text className="my-2 font-ui text-tx">
        Restore the backup from {formatDate(pending.created)}? It contains {count(pending.books.length, 'book')}, {count(pending.bookmarks.length, 'bookmark')} and {count(pending.highlights.length, 'highlight')}. Matching positions and preferences will be replaced. Import original books first to restore their reading data.</Text>
      <View className="flex-row flex-wrap gap-x-3">
        <PrimaryButton label="Restore backup" disabled={busy} onPress={() => void run(async () => {
          const result = await restoreBackup(pending); setPending(null); await reload();
          setReport('Preferences restored. Matched ' + count(result.matched, 'book') + '. ' +
            (result.missing ? result.missing + ' missing. Import their original files and restore again.' : 'All backed-up books are present.'));
        })} />
        <PrimaryButton ghost label="Cancel" disabled={busy} onPress={() => setPending(null)} />
      </View>
    </> : choosingFile && folder ? <>
      {!folderError && <Text className="my-2 font-ui text-tx">{files.length ? 'Choose a backup to review' : 'No Sirum backups found in this folder.'}</Text>}
      {files.map(uri => <PrimaryButton ghost literal key={uri} disabled={busy} label={folderName(uri) + (uri === saved?.current ? ' (latest)' : '')}
        onPress={() => void run(async () => { setPending(await readDetectedBackup(folder, uri)); setChoosingFile(false); })} />)}
      <View className="flex-row flex-wrap gap-x-3">
        <PrimaryButton ghost label="Browse other files" disabled={busy} onPress={() => void run(browse)} />
        <PrimaryButton ghost label="Cancel" disabled={busy} onPress={() => setChoosingFile(false)} />
      </View>
    </> : <View className="flex-row flex-wrap items-center gap-x-3">
      <PrimaryButton label="Export backup" disabled={busy} onPress={() => void run(async () => {
        if (!await backupDirectory() && !await chooseBackupDirectory()) return;
        await exportBackup(); setReport('Backup saved and verified.');
      })} />
      <PrimaryButton ghost label="Import backup" disabled={busy} onPress={() => void run(async () => {
        if (!folder) { await browse(); return; }
        try {
          const last = await lastBackup(folder.uri);
          const found = await findBackups(folder, last);
          setFiles(found);
          setSaved(last && found.includes(last.current) ? last : null);
          setFolderError('');
        } catch {
          // Keep the file picker available even if the folder grant expired.
          setFiles([]);
          setSaved(null);
          setFolderError('Could not open the backup folder. Choose it again or browse other files.');
        }
        setChoosingFile(true);
      })} />
    </View>}
    {(busy || !!report) && <Text accessibilityLiveRegion="polite" className="mt-2 font-ui text-mu">{busy ? t('Working…') : t(report)}</Text>}
  </Section>;
}
