import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { Platform, Text, View } from 'react-native';
import { SettingKeys } from '@/lib/settingsKeys';
import { signInWithGoogle } from '@/auth/google';
import { useAuth } from '@/auth/session';
import { useChrome } from '@/components/chrome/app-bar';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { Icon } from '@/components/ui/icon';
import { RippleButton } from '@/components/ui/RippleButton';
import { useAppTheme } from '@/theme/ThemeProvider';
import { validPhoto, type Photo } from '@/theme/personal';
import { photoUri } from '@/theme/photos';
import { syncProgress, observeSync } from '../backup/cloud';
import { MoreMenu } from '../library/SelectionTools';
import { useSettings } from '../settings/SettingsProvider';
import { identity } from './identity';

export function useProfile() {
  const { session } = useAuth();
  const profile = identity(session?.user);
  const local = validPhoto(useSettings().getJson<Photo>(profile.key), 'avatar');
  return { ...profile, local, uri: local ? photoUri(local) : profile.avatar };
}

export function useAvatarFrame(size: number) {
  const { personal } = useAppTheme();
  return { width: size, height: size, borderRadius: personal.look === 'robotic' ? size / 5 : size / 2 };
}

export function Avatar({ size, uri }: { size: number; uri?: string }) {
  const { accent, colors } = useAppTheme();
  const frame = useAvatarFrame(size);
  const [failed, setFailed] = useState<string>();
  return <View style={{ ...frame,
    backgroundColor: colors.sf2, borderColor: accent.hex, borderWidth: size > 60 ? 3 : 1.5,
    overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
    {uri && failed !== uri ? <Image key={uri} source={{ uri }} contentFit="cover" cachePolicy="memory"
      style={{ width: '100%', height: '100%' }} onError={() => setFailed(uri)} /> :
      <Icon name="person" tone="accent" size={size * 0.56} />}
  </View>;
}

function AccountAction({ close }: { close?: () => void }) {
  const { session, signOut, isLoading } = useAuth();
  const { toast } = useChrome();
  const confirm = useConfirmation('person-circle-outline');
  const [busy, setBusy] = useState(false);
  const syncing = useSyncExternalStore(observeSync, syncProgress);
  const disabled = isLoading || !!syncing || busy;
  const label = session ? 'Logout' : 'Login';
  async function run() {
    if (syncProgress() || busy) return;
    setBusy(true);
    try { await (session ? signOut() : signInWithGoogle()); }
    catch { toast(session ? 'Could not sign out. Please try again.' : 'Could not sign in with Google. Check your connection and try again.'); }
    finally { setBusy(false); }
  }
  return <RippleButton accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled }} disabled={disabled} onPress={() => {
      close?.();
      if (session) confirm('Sign out?', 'Your library stays on this device. Sign in again to sync.', 'Sign out', run);
      else if (Platform.OS === 'web') toast('Open the mobile app to sign in.');
      else void run();
    }} className="flex-row items-center min-h-12 gap-2 px-3 py-2" style={{ opacity: disabled ? 0.5 : 1 }}>
    {close && <Icon name={session ? 'log-out-outline' : 'log-in-outline'} size={21} />}
    <Text className="font-ui text-accent font-semibold">{label}</Text>
  </RippleButton>;
}

export function ProfileButton() {
  return useSettings().get(SettingKeys.deviceProfileIcon) ? <ProfileMenu /> : null;
}

function ProfileMenu() {
  const { name, uri } = useProfile();
  const router = useRouter();
  const frame = useAvatarFrame(32);
  return <MoreMenu triggerLabel={'Profile menu, ' + name} triggerFrame={frame} trigger={<Avatar uri={uri} size={32} />}>
    {close => <>
      <RippleButton accessibilityRole="button" accessibilityLabel="Profile" className="flex-row items-center min-h-12 px-3 gap-2"
        onPress={() => { close(); router.push('/profile'); }}>
        <Icon name="person-outline" size={21} />
        <Text className="font-ui text-tx text-base">Profile</Text>
      </RippleButton>
      <AccountAction close={close} />
    </>}
  </MoreMenu>;
}

export function ProfileRow() {
  const { name, uri } = useProfile();
  const router = useRouter();
  return <View className="flex-row items-center bg-surface rounded-2xl overflow-hidden px-1">
    <RippleButton accessibilityRole="button" accessibilityLabel={'Profile, ' + name} className="flex-1 flex-row items-center gap-3 px-2 py-3"
      onPress={() => router.push('/profile')}>
      <Avatar uri={uri} size={42} />
      <Text numberOfLines={1} className="flex-1 font-ui text-tx font-semibold text-base">{name}</Text>
    </RippleButton>
    <AccountAction />
  </View>;
}
