import React from 'react';

import { Section, PrimaryButton } from '@/components/ui/controls';
import { useAuth } from '@/auth/session';
import { SettingsPage } from './SettingsPage';

/**
 * Sync settings. Google sign-in ships in Phase 5 (needs an EAS development
 * build); until then the account section explains the state and the button
 * stays disabled, matching the prototype.
 */
export default function SyncSettings() {
  const { session, signOut } = useAuth();
  const email = session?.user?.email;

  return (
    <SettingsPage title="Sync">
      <Section
        title="Account"
        description={
          email
            ? `Signed in as ${email}. Reading progress and annotations are stored on this device.`
            : 'You can read offline without an account. Optional sync is planned for a future release.'
        }>
        {email ? (
          <PrimaryButton label="Sign out" ghost onPress={() => signOut()} />
        ) : (
          <PrimaryButton label="Sign in with Google" disabled />
        )}
      </Section>
    </SettingsPage>
  );
}
