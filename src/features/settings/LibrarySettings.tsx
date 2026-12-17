import { Platform } from 'react-native';
import React from 'react';

import { PrimaryButton, Section, SegmentedControl, ToggleRow } from '@/components/ui/controls';
import { useSettings } from './SettingsProvider';
import { SettingKeys, type NavMode } from '@/lib/settingsKeys';
import { SettingsPage } from './SettingsPage';

export default function LibrarySettings() {
  const { get, getJson, set, setMany } = useSettings();
  return (
    <SettingsPage title="Library">
      {Platform.OS === 'android' && <Section title="Android home screen" description="Show the first three books in Library order on the Sirum widget and app icon menu. Titles will be visible outside the app on supported launchers.">
        <ToggleRow label="Show book titles" value={get(SettingKeys.launcherBooks)} onChange={v => set(SettingKeys.launcherBooks, v)} />
      </Section>}
      <Section title="Navigation layout" description="Auto switches to the side drawer on wide screens.">
        <SegmentedControl
          options={[
            ['auto', 'Auto'],
            ['bottom', 'Bottom bar'],
            ['side', 'Side drawer'],
          ]}
          value={getJson<NavMode>(SettingKeys.deviceNavMode) ?? get(SettingKeys.deviceNavMode)}
          onChange={(v) => set(SettingKeys.deviceNavMode, v)}
        />
      </Section>
      <Section
        title="Default library layout"
        description="Starting layout only. Change view and grid size anytime from the filter button.">
        <SegmentedControl
          options={[
            ['cols2', '2 columns'],
            ['cols3', '3 columns'],
          ]}
          value={get(SettingKeys.deviceLibraryLayout)}
          onChange={async (v) => {
            await set(SettingKeys.deviceLibraryLayout, v);
            // Choosing a default layout resets the view to grid at that size.
            await set(SettingKeys.deviceViewMode, 'grid');
            await set(SettingKeys.deviceGridSize, v === 'cols2' ? 2 : 3);
          }}
        />
      </Section>
      <Section
        title="Library order"
        description="Dragged books keep their positions across sorts. Refresh the order to sort every book again.">
        <SegmentedControl
          options={[
            ['recent', 'Recently opened first'],
            ['fixed', 'Sort by field'],
          ]}
          value={get(SettingKeys.libraryOrderMode)}
          onChange={(v) => set(SettingKeys.libraryOrderMode, v)}
        />
        {get(SettingKeys.libraryPlacements).length > 0 && <PrimaryButton ghost label="Refresh order and clear placements"
          onPress={() => setMany({ [SettingKeys.libraryPlacements]: [], [SettingKeys.libraryPlacementBasis]: '' })} />}
      </Section>
      <Section
        title="Book type label">
        <ToggleRow label="Show file type on library entries" value={get(SettingKeys.deviceShowFormatBadge)}
          onChange={v => set(SettingKeys.deviceShowFormatBadge, v)} />
      </Section>
      <Section
        title="Reading progress"
        description="Choose which progress indicators appear in the library grid and list.">
        <SegmentedControl
          options={[
            ['both', 'Badge and bar'],
            ['badge', 'Badge only'],
            ['bar', 'Bar only'],
            ['none', 'Hide both'],
          ]}
          value={get(SettingKeys.deviceLibraryProgress)}
          onChange={(v) => set(SettingKeys.deviceLibraryProgress, v)}
        />
      </Section>
      <Section
        title="Title and author">
        <ToggleRow label="Show title and author on grid covers" value={get(SettingKeys.deviceShowDetails)}
          onChange={(v) => set(SettingKeys.deviceShowDetails, v)}
        />
      </Section>
      <Section
        title="Cover fit"
        description="Show the whole cover, or always fill the frame (may crop wide or square art).">
        <SegmentedControl
          options={[
            ['full', 'Show full cover'],
            ['crop', 'Fill frame'],
          ]}
          value={get(SettingKeys.deviceCoverFit)}
          onChange={(v) => set(SettingKeys.deviceCoverFit, v)}
        />
      </Section>
    </SettingsPage>
  );
}
