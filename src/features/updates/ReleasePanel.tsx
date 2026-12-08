import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Text } from 'react-native';
import { BottomSheet } from '@/components/ui/sheet';
import { PrimaryButton, Section } from '@/components/ui/controls';
import { compareVersions, latestReleaseUrl, releaseNoteLines } from './githubRelease';

type Notes = { version: string; body: string };
const key = 'updates.latestStableNotes';
const bundled: Notes = {
  version: '1.1.0',
  body: [
    '- Review imports and categories in Book View or File View.',
    '- Select books in Library, Categories and History to organize or remove them together.',
    '- Read with publisher paragraph spacing, adjustable header dividers and three additional offline fonts.',
    '- Reader brightness gradually adjusts from your device level when you open or return to a book.',
    '- Loading previews fill the screen and fade into the content. Adjust timing in Appearance.',
    '- Find release notes, onboarding, developer information and support in Settings.',
  ].join('\n'),
};

export async function rememberNotes(tag: string, body?: string | null) {
  const notes = { version: tag.replace(/^v/, ''), body: body?.trim() || 'No release notes were supplied.' };
  if (compareVersions(notes.version, bundled.version) < 0) return bundled;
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
    const saved = await AsyncStorage.getItem(key).catch(() => null);
    if (saved) {
      try { const item = JSON.parse(saved); if (typeof item.version === 'string' && typeof item.body === 'string' && compareVersions(item.version, bundled.version) >= 0) setNotes(item); } catch {}
    }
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
    {children ?? <PrimaryButton label={checking ? 'Checking…' : 'Check for updates'} disabled={checking} onPress={scan} />}
    {!!message && <Text accessibilityLiveRegion="polite" className="font-ui text-mu mt-2">{message}</Text>}
    <PrimaryButton ghost label="Last release notes" onPress={showNotes} />
    <BottomSheet visible={visible} onClose={() => setVisible(false)} title={'Sirum ' + notes.version + ' release notes'}>
      {releaseNoteLines(notes.body).map((line, i) => <Text key={i} selectable className={line.heading ? 'font-ui text-tx font-semibold py-2' : 'font-ui text-tx py-1'}>{line.text}</Text>)}
    </BottomSheet>
  </Section>;
}
