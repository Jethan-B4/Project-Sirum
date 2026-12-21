import { notify, requestNotices } from '@/lib/notifications';
import { trimTemporaryFiles } from '../settings/storageMaintenance';
import { ReleaseNotes } from './ReleaseNotes';
import { formatBytes } from '@/lib/formatBytes';
import { supportedCpuArchitectures } from 'expo-device';
import { expo } from '../../../app.json';
import { applicationId, nativeApplicationVersion } from 'expo-application';
import { discardCachedInstaller, verifiedApkFile, openApkInstaller } from './androidInstaller';
import { useSyncExternalStore } from 'react';
import { AppState, ActivityIndicator, Text, View } from 'react-native';

import { BottomSheet } from '@/components/ui/sheet';
import { ReleasePanel, rememberNotes } from './ReleasePanel';
import { PrimaryButton } from '@/components/ui/controls';
import { availableApk, latestReleaseUrl, type ReleaseApk } from './githubRelease';

const supported = applicationId === expo.android.package && !!nativeApplicationVersion && !__DEV__;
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
    const apk = availableApk(release, nativeApplicationVersion!, supportedCpuArchitectures);
    if (!release.draft && !release.prerelease && release.tag_name) {
      const notes = await rememberNotes(release.tag_name, release.body);
      if (apk) apk.notes = notes.body;
    }
    if (!apk) {
      discardCachedInstaller();
      notify('update', '', '');
      publish({ message: 'You have the latest stable version.' });
      return;
    }
    const message = `Sirum ${apk.version} is available (${formatBytes(apk.size)}).`;
    await requestNotices();
    notify('update', 'Update available', message);
    publish({ apk, message, prompt: true });
  } catch {
    publish({ message: 'Could not check for a stable APK. Try again later.' });
  } finally {
    clearTimeout(timeout);
  }
}

export function checkOnLaunch() {
  if (supported) void trimTemporaryFiles().catch(() => {});
  void check();
}

async function downloadAndInstall(apk: ReleaseApk) {
  if (state.busy) return;
  publish({ apk, prompt: state.prompt, transfer: true, busy: true, message: 'Preparing the update…' });
  let verified = false;
  try {
    notify('update', 'Downloading Sirum ' + apk.version, 'Preparing update…', -1);
    const file = await verifiedApkFile(apk, 'sirum-update.apk', (message, percent) => {
      notify('update', 'Sirum ' + apk.version, message, percent ?? -1);
      publish({ apk, prompt: state.prompt, transfer: true, busy: true, message });
    });
    verified = true;
    notify('update', 'Update verified', 'Finish installing Sirum ' + apk.version + ' in Android.');
    if (AppState.currentState !== 'active') {
      publish({ apk, downloaded: true, prompt: true, message: 'Update verified. Continue to the Android installer when ready.' });
      return;
    }
    await openApkInstaller(file);
    publish({ apk, downloaded: true, message: 'Update downloaded. You can reopen the Android installer here.' });
  } catch {
    const message = verified
      ? 'Could not open the installer. Allow Sirum to install unknown apps in Android settings and retry.'
      : 'Could not download and verify the APK. Check your connection and available storage, then retry.';
    notify('update', verified ? 'Installer unavailable' : 'Update failed', message);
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
    <View className="flex-row flex-wrap gap-x-2">
    <PrimaryButton disabled={busy} label={downloaded ? 'Open installer' : 'Download update'} onPress={() => void downloadAndInstall(apk)} />
    <PrimaryButton ghost label={busy ? "Hide" : "Later"} onPress={close} />
    </View>
  </View>;
  return <BottomSheet visible onClose={close} title={'Sirum ' + apk.version + ' is available'} footer={actions}>
    <Text className="font-ui text-mu mt-1">{'Installed ' + nativeApplicationVersion + '  ·  ' + formatBytes(apk.size)}</Text>
    <ReleaseNotes body={apk.notes ?? 'No release notes were supplied.'} version={apk.version} />
  </BottomSheet>;
}
