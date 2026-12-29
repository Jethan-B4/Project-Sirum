import { PagedList } from '@/components/ui/PagedList';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { useTranslate } from '@/features/settings/useTranslate';
import { useDates } from '@/features/settings/useDates';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState, Platform, Text } from 'react-native';
import { ButtonRow, PrimaryButton, Section, SegmentedControl } from '@/components/ui/controls';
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
  const confirm = useConfirmation('archive-outline');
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
  function review(backup: Awaited<ReturnType<typeof readBackup>>) {
    confirm('Restore backup from ' + formatDate(backup.created) + '?',
      count(backup.books.length, 'book') + ', ' + count(backup.bookmarks.length, 'bookmark') + ' and ' +
      count(backup.highlights.length, 'highlight') + '. This merges annotations and categories and replaces matching positions and preferences. Import original books first.',
      'Restore backup', () => void run(async () => {
        const result = await restoreBackup(backup);
        setChoosingFile(false);
        await reload();
        setReport('Preferences restored. Matched ' + count(result.matched, 'book') + '. ' +
          (result.missing ? result.missing + ' missing. Import their original files and restore again.' : 'All backed-up books are present.'));
      }));
  }
  async function browse() {
    const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: !android });
    if (!picked.canceled) {
      const file = picked.assets[0];
      review(await readBackup(file.uri, file.size));
    }
  }
  return <Section title="Reading data backup" description="Each device updates one file in this folder. Keep your original EPUB, PDF, MD and TXT files separately.">
    <Text selectable className="font-ui text-tx mb-1">{folder ? t('Backup folder') + ' · ' + directoryPath(folder.uri) : t('Choose where Sirum saves and looks for backups.')}</Text>
    <PrimaryButton ghost label={folder ? 'Change backup folder' : 'Choose backup folder'} disabled={busy}
      onPress={() => void run(async () => { await chooseBackupDirectory(); })} />
    {!!folderError && <Text className="font-ui text-mu">{folderError}</Text>}
    {android && <>
      <Text className="font-ui text-mu mb-1">{t('Automatic backup')}</Text>
      <SegmentedControl<Frequency> value={frequency} disabled={busy}
        options={[[ 'off','Off'],['daily','Daily'],['weekly','Weekly']]} onChange={f => {
          if (f === frequency) return;
          confirm(f === 'off' ? 'Stop automatic backups?' : 'Use ' + f + ' backups?',
            f === 'off' ? 'Your saved backup stays in the folder. You can still export manually.'
              : 'Sirum will update this device’s backup file when due, starting now if needed. Keep original books separately.',
            f === 'off' ? 'Turn off' : 'Set schedule', () => void run(async () => {
              if (f !== 'off' && !await backupDirectory() && !await chooseBackupDirectory()) return;
              await configureSchedule(f); setFrequency(f);
              if (f !== 'off') await exportBackup(true);
            }));
        }} />
    </>}
    {saved && <Text className="my-2 font-ui text-mu">{t('Last backup')} · {formatDate(saved.time)}{'\n'}{folderName(saved.current)}</Text>}
    {!!failure && <Text className="font-ui text-mu">Last automatic attempt · {failure}</Text>}
    {choosingFile && folder ? <>
      {!folderError && <Text className="my-2 font-ui text-tx">{files.length ? 'Choose a backup to review' : 'No Sirum backups found in this folder.'}</Text>}
      <PagedList items={files} renderItem={uri => <PrimaryButton ghost literal key={uri} disabled={busy} label={folderName(uri) + (uri === saved?.current ? ' (latest)' : '')}
        onPress={() => void run(async () => { review(await readDetectedBackup(folder, uri)); })} />} />
      <ButtonRow>
        <PrimaryButton ghost label="Browse other files" disabled={busy} onPress={() => void run(browse)} />
        <PrimaryButton ghost label="Cancel" disabled={busy} onPress={() => setChoosingFile(false)} />
      </ButtonRow>
    </> : <ButtonRow>
      <PrimaryButton label="Export backup" disabled={busy} onPress={() => confirm(
        'Export reading data?', (folder ? 'Update this device’s backup in ' + directoryPath(folder.uri) + '.'
          : 'Choose a folder to save this device’s backup.') +
          '\n\nIncludes reading positions, bookmarks, notes, highlights, categories and preferences. Keep book files and covers separately.',
        'Export backup', () => void run(async () => {
          if (!await backupDirectory() && !await chooseBackupDirectory()) return;
          await exportBackup(); setReport('Backup saved and verified.');
        }))} />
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
    </ButtonRow>}
    {(busy || !!report) && <Text accessibilityLiveRegion="polite" className="mt-2 font-ui text-mu">{busy ? t('Working…') : t(report)}</Text>}
  </Section>;
}
