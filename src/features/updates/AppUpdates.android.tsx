import { applicationId, nativeApplicationVersion } from 'expo-application';
import { File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import { useSyncExternalStore } from 'react';
import { Alert } from 'react-native';

import { PrimaryButton, Section } from '@/components/ui/controls';
import { availableApk, latestReleaseUrl, type ReleaseApk } from './githubRelease';

const supported = applicationId === 'com.jethan44.sirum' && !!nativeApplicationVersion && !__DEV__;
type State = { message: string; apk?: ReleaseApk; busy?: boolean; downloaded?: boolean };
let state: State = { message: 'Check GitHub for a new version of Sirum.' };
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function publish(next: State) {
  state = next;
  listeners.forEach(listener => listener());
}

async function check(announce: boolean) {
  if (!supported || state.busy) return;
  publish({ busy: true, message: 'Checking GitHub for updates…' });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(latestReleaseUrl, {
      headers: { Accept: 'application/vnd.github+json' }, signal: controller.signal,
    });
    if (response.status === 404) {
      publish({ message: 'No stable release has been published yet.' });
      return;
    }
    if (!response.ok) throw new Error('GitHub is unavailable');
    const apk = availableApk(await response.json(), nativeApplicationVersion!);
    if (!apk) {
      publish({ message: 'You have the latest stable version.' });
      return;
    }
    const message = `Sirum ${apk.version} is available (${(apk.size / 1_000_000).toFixed(1)} MB).`;
    publish({ apk, message });
    if (announce) {
      Alert.alert('Update available', message, [
        { text: 'Later', style: 'cancel' },
        { text: 'Download', onPress: () => { void downloadAndInstall(apk); } },
      ]);
    }
  } catch {
    publish({ message: 'Could not check for a stable APK. Try again later.' });
  } finally {
    clearTimeout(timeout);
  }
}

export function checkOnLaunch() { void check(true); }

async function downloadAndInstall(apk: ReleaseApk) {
  if (state.busy) return;
  publish({ apk, busy: true, message: 'Preparing the update…' });
  const file = new File(Paths.cache, 'sirum-update.apk');
  let verified = false;
  try {
    verified = file.exists && file.size === apk.size && await file.digest('SHA-256') === apk.digest;
    if (!verified) {
      if (file.exists) file.delete();
      let percent = -1;
      await File.downloadFileAsync(apk.url, file, {
        onProgress: ({ bytesWritten }) => {
          const next = Math.min(100, Math.floor(100 * bytesWritten / apk.size));
          if (percent !== next) {
            percent = next;
            publish({ apk, busy: true, message: `Downloading Sirum ${apk.version}… ${percent}%` });
          }
        },
      });
      publish({ apk, busy: true, message: 'Verifying the downloaded APK…' });
      verified = file.size === apk.size && await file.digest('SHA-256') === apk.digest;
      if (!verified) throw new Error('Incomplete or invalid APK');
    }
    await startActivityAsync('android.intent.action.VIEW', {
      data: file.contentUri, type: 'application/vnd.android.package-archive', flags: 1,
    });
    publish({ apk, downloaded: true, message: 'Update downloaded. You can reopen the Android installer here.' });
  } catch {
    const message = verified
      ? 'Could not open the installer. Allow Sirum to install unknown apps in Android settings and retry.'
      : 'Could not download and verify the APK. Check your connection and available storage, then retry.';
    publish({ apk, downloaded: verified, message });
    Alert.alert('Update interrupted', message);
  }
}

export function UpdateSettings() {
  const { message, apk, busy, downloaded } = useSyncExternalStore(subscribe, () => state);
  if (!supported) return null;
  return (
    <Section title="App updates" description={message}>
      <PrimaryButton disabled={busy} label={apk ? downloaded ? 'Open installer' : 'Download update' : 'Check for updates'}
        onPress={() => { if (apk) void downloadAndInstall(apk); else void check(false); }} />
    </Section>
  );
}
