import Constants from 'expo-constants';
import { version as packageVersion } from '../../../package.json';
import { ReleaseNotes } from './ReleaseNotes';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { BottomSheet } from '@/components/ui/sheet';
import { PrimaryButton, Section } from '@/components/ui/controls';
import { compareVersions, latestReleaseUrl } from './githubRelease';

type Notes = { version: string; body: string };
const key = 'updates.latestStableNotes';
const bundled: Notes = {
  version: Constants.expoConfig?.version ?? packageVersion,
  body: Constants.expoConfig?.extra?.releaseNotes ?? 'No release notes were supplied.',
};
let latestInMemory: Notes | undefined;

export async function rememberNotes(tag: string, body?: string | null) {
  const version = tag.replace(/^v/, '');
  const notes = { version, body: body?.trim() || (version === bundled.version ? bundled.body : 'No release notes were supplied.') };
  if (compareVersions(notes.version, bundled.version) < 0) return bundled;
  latestInMemory = notes;
  await AsyncStorage.setItem(key, JSON.stringify(notes)).catch(() => {});
  return notes;
}

export function ReleasePanel({ children, description }: { children?: ReactNode; description?: string }) {
  const [notes, setNotes] = useState<Notes>(bundled);
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function showNotes() {
    const saved = latestInMemory ? null : await AsyncStorage.getItem(key).catch(() => null);
    let latest = latestInMemory ?? bundled;
    if (!latestInMemory && saved) {
      try {
        const item = JSON.parse(saved);
        if (typeof item.version === 'string' && typeof item.body === 'string' && item.body.trim() &&
          compareVersions(item.version, bundled.version) >= 0) latest = item;
      } catch {}
    }
    setNotes(latest);
    setVisible(true);
  }
  async function scan() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setChecking(true);
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(latestReleaseUrl, { signal: controller.signal });
      if (response.status === 404) { setMessage('No stable release has been published.'); return; }
      if (!response.ok) throw new Error();
      const release = await response.json();
      if (!/^v?\d+\.\d+\.\d+$/.test(release.tag_name) || release.prerelease || release.draft) throw new Error();
      const latest = await rememberNotes(release.tag_name, release.body);
      setNotes(latest); setMessage('Latest published release: ' + release.tag_name); setVisible(true);
    } catch { setMessage('Could not check GitHub. Saved release notes are available offline.'); }
    finally { clearTimeout(timeout); request.current = null; setChecking(false); }
  }
  return <Section title="App updates" description={description ?? 'Check published releases here. In-app APK installation is available in production Android builds.'}>
    <View className="flex-row flex-wrap items-center justify-between gap-x-2">
      {children ?? <PrimaryButton label={checking ? 'Checking…' : 'Check for updates'} disabled={checking} onPress={scan} />}
      <PrimaryButton ghost label="Last release notes" onPress={showNotes} />
    </View>
    {!!message && <Text accessibilityLiveRegion="polite" className="font-ui text-mu mt-2">{message}</Text>}
    <BottomSheet visible={visible} onClose={() => setVisible(false)} title={'Sirum ' + notes.version + ' release notes'}>
      {visible && <ReleaseNotes body={notes.body} version={notes.version} />}
    </BottomSheet>
  </Section>;
}
