import Constants from 'expo-constants';
import React from 'react';

import { Section } from '@/components/ui/controls';
import { UpdateSettings } from '@/features/updates/AppUpdates';
import { SettingsPage } from './SettingsPage';

export default function AboutSettings() {
  const version = Constants.expoConfig?.version ?? '1.0.0';
  return (
    <SettingsPage title="About">
      <Section title="Sirum" description={`Offline reader for EPUB and TXT. Version ${version}.`} />
      <UpdateSettings />
      <Section title="Privacy" description="Your book files, progress and annotations stay on this device. Multi-device sync is planned." />
      <Section title="Licenses" description="Sirum is built with Expo, React Native and open-source libraries." />
    </SettingsPage>
  );
}
