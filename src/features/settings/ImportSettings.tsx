import { DeviceAccess, supportsDeviceScan } from '../library/DeviceAccess';
import { useForgetScanFolder } from '@/features/library/LibraryActions';
import * as FileSystem from 'expo-file-system/legacy';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Platform, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { Section, SegmentedControl, PrimaryButton } from '@/components/ui/controls';
import { useChrome } from '@/components/chrome/app-bar';
import { SettingKeys, type ImportMethod } from '@/lib/settingsKeys';
import { useSettings } from './SettingsProvider';
import { SettingsPage } from './SettingsPage';
import { SCAN_URI_KEY, folderName } from '../backup/files';

import { LinkBooksOption } from './LinkBooksOption';
import { StorageUsage } from './StorageUsage';

export default function ImportSettings() {
  const { get, set } = useSettings();
  const forgetScanFolder = useForgetScanFolder();
  const { toast } = useChrome();
  const [scanUri, setScanUri] = useState<string | null>(null);
  const scanSupported = Platform.OS === 'android';

  useFocusEffect(useCallback(() => {
    let active = true;
    AsyncStorage.getItem(SCAN_URI_KEY).then(uri => { if (active) setScanUri(uri); }).catch(() => {});
    return () => { active = false; };
  }, []));

  const requestAccess = useCallback(async () => {
    try {
      const res = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (res.granted) {
        await AsyncStorage.setItem(SCAN_URI_KEY, res.directoryUri);
        setScanUri(res.directoryUri);
        toast('Storage access granted');
      }
    } catch {
      toast('Could not get storage access');
    }
  }, [toast]);

  const revokeAccess = useCallback(async () => {
    await AsyncStorage.removeItem(SCAN_URI_KEY);
    setScanUri(null);
    toast('Scan folder forgotten');
  }, [toast]);

  return (
    <SettingsPage title="Import and storage">
      <StorageUsage />
      {scanSupported && (
        <Section title="Import method" description="How you add files to your library.">
          <SegmentedControl<ImportMethod>
            options={[
              ['scan', 'Scan device'],
              ['manual', 'Manual import'],
            ]}
            value={get(SettingKeys.deviceImportMethod)}
            onChange={(v) => set(SettingKeys.deviceImportMethod, v)}
          />
          <LinkBooksOption />
        </Section>
      )}
      {supportsDeviceScan && <Section title="Device scan"><DeviceAccess /></Section>}
      <Section
        title="Storage access"
        description={
          scanSupported
            ? scanUri ? 'Folder scans use ' + folderName(scanUri) + '.' : 'Choose a folder for book scans.'
            : 'iOS has no folder scan, so use manual import.'
        }>
        {scanSupported ? (
          <PrimaryButton
            label={scanUri ? 'Forget folder' : 'Allow storage access'}
            ghost={!!scanUri}
            onPress={scanUri ? () => forgetScanFolder(revokeAccess) : requestAccess}
          />
        ) : (
          <Text className="font-ui text-mu text-[13px]">Manual import is the only option on iOS.</Text>
        )}
      </Section>
    </SettingsPage>
  );
}
