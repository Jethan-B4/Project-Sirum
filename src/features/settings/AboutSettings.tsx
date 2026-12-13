import { version } from '../../../package.json';
import React, { useState } from 'react';
import { Text } from 'react-native';
import fontNotices from '../../../assets/fonts/notices.json';
import { BottomSheet } from '@/components/ui/sheet';

import { PrimaryButton, Section } from '@/components/ui/controls';
import { UpdateSettings } from '@/features/updates/AppUpdates';
import { ProjectLinks } from './ProjectLinks';
import { SettingsPage } from './SettingsPage';

export default function AboutSettings() {
  const [showLicenses, setShowLicenses] = useState(false);
  return (
    <SettingsPage title="About">
      <Section title="Sirum" description={`Offline reader for EPUB and TXT. Version ${version}.`} />
      <UpdateSettings />
      <ProjectLinks />
      <Section title="Privacy" description="Sirum stores your books and reading data locally. Exporting a backup copies reading data to your chosen folder. Multi-device sync is planned." />
      <Section title="Licenses" description="Lato, Literata and Atkinson Hyperlegible are bundled for offline reading.">
        <PrimaryButton ghost label="Reader font licenses" onPress={() => setShowLicenses(true)} />
      </Section>
      <BottomSheet visible={showLicenses} title="Reader font licenses" onClose={() => setShowLicenses(false)}>
        <Text selectable className="font-ui text-tx">{fontNotices.text}</Text>
      </BottomSheet>
    </SettingsPage>
  );
}
