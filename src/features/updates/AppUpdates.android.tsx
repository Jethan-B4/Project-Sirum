import { applicationId, nativeApplicationVersion } from 'expo-application';
import { File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import { useSyncExternalStore } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { BottomSheet } from '@/components/ui/sheet';
import { ReleasePanel, rememberNotes } from './ReleasePanel';
import { PrimaryButton } from '@/components/ui/controls';
import { availableApk, latestReleaseUrl, releaseNoteLines, type ReleaseApk } from './githubRelease';

const supported = applicationId === 'com.jethan44.sirum' && !!nativeApplicationVersion && !__DEV__;
type State = { message: string; apk?: ReleaseApk; busy?: boolean; downloaded?: boolean; prompt?: boolean; transfer?: boolean };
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

async function check() {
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
    const release = await response.json();
    const apk = availableApk(release, nativeApplicationVersion!);
    if (!release.draft && !release.prerelease && release.tag_name) await rememberNotes(release.tag_name, release.body);
    if (!apk) {
      publish({ message: 'You have the latest stable version.' });
      return;
    }
    const message = `Sirum ${apk.version} is available (${(apk.size / 1_000_000).toFixed(1)} MB).`;
    publish({ apk, message, prompt: true });
  } catch {
    publish({ message: 'Could not check for a stable APK. Try again later.' });
  } finally {
    clearTimeout(timeout);
  }
}

export function checkOnLaunch() { void check(); }

async function downloadAndInstall(apk: ReleaseApk) {
  if (state.busy) return;
  publish({ apk, prompt: state.prompt, transfer: true, busy: true, message: 'Preparing the update…' });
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
            publish({ apk, prompt: state.prompt, transfer: true, busy: true, message: `Downloading Sirum ${apk.version}… ${percent}%` });
          }
        },
      });
      publish({ apk, prompt: state.prompt, transfer: true, busy: true, message: 'Verifying the downloaded APK…' });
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
    publish({ apk, prompt: state.prompt, transfer: true, downloaded: verified, message });
  }
}

export function UpdateSettings() {
  const { message, apk, busy, downloaded } = useSyncExternalStore(subscribe, () => state);
  if (!supported) return <ReleasePanel />;
  return (
    <ReleasePanel description={message}>
      <PrimaryButton disabled={busy} label={apk ? downloaded ? 'Review downloaded update' : 'View update' : 'Check for updates'}
        onPress={() => { if (apk) publish({ ...state, prompt: true }); else void check(); }} />
    </ReleasePanel>
  );
}

export function UpdatePrompt() {
  const { apk, prompt, downloaded, busy, transfer, message } = useSyncExternalStore(subscribe, () => state);
  if (!apk || !prompt) return null;
  const close = () => publish({ ...state, prompt: false });
  const actions = <View className="gap-2 px-4 pt-2 border-t border-line">
    {transfer && <View className="flex-row items-center gap-2">
      {busy && <ActivityIndicator />}
      <Text accessibilityLiveRegion="polite" className="flex-1 font-ui text-mu">{message}</Text>
    </View>}
    <PrimaryButton disabled={busy} label={downloaded ? 'Open installer' : 'Download update'} onPress={() => void downloadAndInstall(apk)} />
    <PrimaryButton ghost label={busy ? "Hide" : "Later"} onPress={close} />
  </View>;
  return <BottomSheet visible onClose={close} title={'Sirum ' + apk.version + ' is available'} footer={actions}>
    <Text className="font-ui text-mu mt-1">{'Installed ' + nativeApplicationVersion + '  ·  ' + (apk.size / 1_000_000).toFixed(1) + ' MB'}</Text>
    <Text accessibilityRole="header" className="font-ui text-tx font-semibold mt-5 mb-2">Release notes</Text>
    {apk.notes ? releaseNoteLines(apk.notes).map((line, i) =>
      <Text key={i} selectable accessibilityRole={line.heading ? 'header' : undefined}
        className={line.heading ? 'font-ui text-tx font-semibold mt-2' : 'font-ui text-tx leading-6'}>{line.text}</Text>)
      : <Text className="font-ui text-mu">The publisher did not include release notes for this version.</Text>}
  </BottomSheet>;
}
