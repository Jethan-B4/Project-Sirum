import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, PermissionsAndroid, Platform, Text, View } from 'react-native';
import { PrimaryButton } from '@/components/ui/controls';
import { useChrome } from '@/components/chrome/app-bar';
import { access } from './bookAccess';

export const supportsDeviceScan = Platform.OS === 'android' && Number(Platform.Version) !== 29 && !!access?.scanDevice;

export function DeviceAccess({ onScan, disabled }: { onScan?(): void; disabled?: boolean }) {
  const { toast } = useChrome();
  const [granted, setGranted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const refresh = useCallback(() => {
    void access?.deviceAccess?.().then(setGranted).catch(() => setGranted(false));
  }, []);
  useEffect(() => {
    refresh();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => listener.remove();
  }, [refresh]);

  async function manage() {
    try {
      if (Number(Platform.Version) >= 30) await access?.openDeviceAccess?.();
      else if (granted || blocked) await Linking.openSettings();
      else {
        const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE);
        setBlocked(res === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN);
        refresh();
      }
    } catch { toast('Open Android settings to manage storage access.'); }
  }
  if (!supportsDeviceScan) return null;
  return <View className="gap-1">
    <Text className="font-ui text-mu text-[13px]">
      {granted ? 'Device scan is enabled. Linked books need continued access.' :
        Number(Platform.Version) >= 30
          ? 'Android grants read and write access to all shared files. Sirum scans for books locally. Choose a folder or files for narrower access.'
          : 'Allow read access to shared storage to find books across folders. You can also choose files.'}
    </Text>
    {granted && onScan ? <PrimaryButton label="Scan device now" disabled={disabled} onPress={onScan} /> :
      <PrimaryButton label={granted ? 'Manage device access' : 'Allow device scan'}
        ghost={granted} disabled={disabled} onPress={manage} />}
  </View>;
}
