import { requireOptionalNativeModule } from 'expo';
import { applicationId } from 'expo-application';
import { File } from 'expo-file-system';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { ActivityIndicator, Alert, AppState, Button, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { expo } from '../../../app.json';
import { openApkInstaller } from './androidInstaller';

type Status = 'reader' | 'helper' | 'copy' | 'differentSigner';
const transfer = requireOptionalNativeModule<{
  status(): Promise<Status>;
  bundledHelper(): Promise<string>;
  copyLibrary(): Promise<void>;
}>('SirumLibraryMigration');

export function LibraryMigration({ children }: PropsWithChildren) {
  const [screen, setScreen] = useState<'checking' | 'reader' | 'install' | 'copy' | 'retry' | 'differentSigner'>(
    applicationId === expo.android.package ? 'checking' : 'reader');
  const [message, setMessage] = useState('');
  const running = useRef(false);
  const finished = useRef(false);
  const active = useRef(false);
  const installerOffered = useRef(false);

  const advance = useCallback(async (retry = false) => {
    if (!active.current || running.current || finished.current || applicationId !== expo.android.package) return;
    running.current = true;
    let installing = false;
    try {
      const status = await transfer?.status();
      if (!active.current) return;
      if (!transfer || !status) throw new Error('Migration module unavailable');
      if (status === 'differentSigner') { setScreen('differentSigner'); return; }
      if (status === 'helper') {
        installing = true;
        if (!installerOffered.current || retry) {
          installerOffered.current = true;
          setScreen('install');
          const file = new File(await transfer.bundledHelper());
          await openApkInstaller(file);
        }
        if (!active.current) return;
        if (await transfer.status() !== 'copy') {
          setMessage('Confirm the Android update for Sirum Library Transfer to continue. If Android asks, allow Sirum to install apps from this source.');
          setScreen('retry');
          return;
        }
      }
      if (status !== 'reader') {
        installing = false;
        setScreen('copy');
        await transfer.copyLibrary();
      }
      finished.current = true;
      if (active.current) setScreen('reader');
    } catch {
      if (active.current) {
        setMessage(installing ? 'Android could not start the update for the bundled transfer helper. Allow Sirum to install apps from this source and retry.' :
          'Your original library is still on this device. Check available storage and retry the update.');
        setScreen('retry');
      }
    } finally { running.current = false; }
  }, []);

  useEffect(() => {
    active.current = true;
    // Give the first screen a frame to attach before handing off to Android's installer.
    const initialFrame = requestAnimationFrame(() => { void advance(); });
    const sub = AppState.addEventListener('change', state => { if (state === 'active') void advance(); });
    return () => { active.current = false; cancelAnimationFrame(initialFrame); sub.remove(); };
  }, [advance]);

  if (screen === 'reader') return children;
  if (screen === 'checking') return null;
  const text = screen === 'differentSigner' ? 'The original Sirum was signed with a different key. Keep that installation to access its library.' :
    screen === 'retry' ? message : screen === 'install' ? 'Android needs your approval to update the original Sirum and carry over its library.' :
    'Restoring your books, reading positions and annotations. Your library will open automatically.';
  return <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }} onLayout={() => { void SplashScreen.hideAsync(); }}>
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 16 }}>
      <Text accessibilityRole="header" style={{ color: '#18231c', fontSize: 24, fontWeight: '600' }}>Updating Sirum</Text>
      <Text accessibilityLiveRegion="polite" style={{ color: '#26342c', fontSize: 17 }}>{text}</Text>
      {screen === 'retry' ? <Button title="Continue update" onPress={() => void advance(true)} /> :
        screen === 'differentSigner' ? <Button title="Start a separate library" onPress={() => {
          Alert.alert('Start with an empty library?', 'Your books and notes will remain in your original installation.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Start empty', onPress: () => { finished.current = true; setScreen('reader'); } },
          ]);
        }} /> : <ActivityIndicator />}
    </ScrollView>
  </SafeAreaView>;
}
