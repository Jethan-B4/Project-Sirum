import { notify } from '@/lib/notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Background from 'expo-background-task';
import * as Tasks from 'expo-task-manager';
import { AppState, Platform } from 'react-native';
import { backupDirectory, exportBackup, recordBackupFailure, scheduleKey, type Frequency } from './files';

const task = 'sirum-reading-backup';

async function runDue() {
  try {
    await exportBackup(true);
    return Background.BackgroundTaskResult.Success;
  } catch (error) {
    notify('backup', 'Backup could not finish', 'Check your backup folder in Settings.');
    await recordBackupFailure(error instanceof Error ? error.message : 'Could not update the backup.').catch(() => {});
    return Background.BackgroundTaskResult.Failed;
  }
}

if (Platform.OS === 'android') Tasks.defineTask(task, runDue);

async function available() {
  return Platform.OS === 'android' && await Tasks.isAvailableAsync() &&
    await Background.getStatusAsync() === Background.BackgroundTaskStatus.Available;
}

export async function activeSchedule(): Promise<Frequency> {
  const stored = await AsyncStorage.getItem(scheduleKey);
  if ((stored !== 'daily' && stored !== 'weekly') || !await backupDirectory()) return 'off';
  return await available() && await Tasks.isTaskRegisteredAsync(task) ? stored : 'off';
}

export async function configureSchedule(frequency: Frequency) {
  if (frequency === 'off') {
    if (await available()) await Background.unregisterTaskAsync(task);
  } else {
    if (!await backupDirectory()) throw new Error('Choose a backup folder first.');
    if (!await available()) throw new Error('Android background scheduling is unavailable here. You can still export a backup manually.');
    await Background.registerTaskAsync(task, { minimumInterval: 24 * 60 });
    if (!await Tasks.isTaskRegisteredAsync(task)) throw new Error('Android could not register the backup schedule. Try again.');
  }
  await AsyncStorage.setItem(scheduleKey, frequency);
}

export function watchBackupSchedule() {
  if (Platform.OS !== 'android') return;
  const check = () => {
    if (AppState.currentState === 'active') {
      void activeSchedule().then(frequency => { if (frequency !== 'off') return runDue(); }).catch(() => {});
    }
  };
  check();
  const listener = AppState.addEventListener('change', state => { if (state === 'active') check(); });
  const timer = setInterval(check, 60 * 60 * 1000);
  return () => { clearInterval(timer); listener.remove(); };
}
