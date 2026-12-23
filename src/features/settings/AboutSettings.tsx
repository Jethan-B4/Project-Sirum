import { version } from '../../../package.json';
import React, { useState } from 'react';
import { canNotify } from '@/lib/notifications';
import { Linking, Text } from 'react-native';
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
      <Section title="Sirum" description={`Offline reader for EPUB, PDF, TXT and Markdown. Version ${version}.`} />
      <UpdateSettings />
      {canNotify && <Section title="Notifications" description="Manage updates, import progress and backup alerts in Android.">
        <PrimaryButton ghost label="Open Android settings" onPress={() => void Linking.openSettings()} />
      </Section>}
      <ProjectLinks />
      <Section title="Privacy" description="Sirum stores your books and reading data locally. Exporting a backup copies reading data to your chosen folder. Google sign-in is optional. Sync now sends reading data and book titles to your Supabase account. Sirum excludes books and covers from sync. Your device backup settings may separately include app files." />
      <Section title="Licenses" description="Alegreya Sans, Atkinson Hyperlegible, Lato, Literata, Lora and Neuton are bundled for offline reading.">
        <PrimaryButton ghost label="Reader font licenses" onPress={() => setShowLicenses(true)} />
      </Section>
      <BottomSheet visible={showLicenses} title="Reader font licenses" onClose={() => setShowLicenses(false)}>
        <Text selectable className="font-ui text-tx">{fontNotices.text}</Text>
      </BottomSheet>
    </SettingsPage>
  );
}
