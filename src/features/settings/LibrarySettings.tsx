import React from 'react';

import { PrimaryButton, Section, SegmentedControl } from '@/components/ui/controls';
import { useSettings } from './SettingsProvider';
import { SettingKeys } from '@/lib/settingsKeys';
import { SettingsPage } from './SettingsPage';

export default function LibrarySettings() {
  const { get, set, setMany } = useSettings();
  return (
    <SettingsPage title="Library">
      <Section title="Navigation layout" description="Bottom bar, or a hidden side drawer.">
        <SegmentedControl
          options={[
            ['bottom', 'Bottom bar'],
            ['side', 'Side drawer'],
          ]}
          value={get(SettingKeys.deviceNavMode)}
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
        description="Drag to rearrange books temporarily. A new read updates Recent. Changes to the selected field update field order.">
        <SegmentedControl
          options={[
            ['recent', 'Recently opened first'],
            ['fixed', 'Sort by field'],
          ]}
          value={get(SettingKeys.libraryOrderMode)}
          onChange={(v) => set(SettingKeys.libraryOrderMode, v)}
        />
        {get(SettingKeys.libraryPlacements).length > 0 && <PrimaryButton ghost label="Clear manual placements"
          onPress={() => setMany({ [SettingKeys.libraryPlacements]: [], [SettingKeys.libraryPlacementBasis]: '' })} />}
      </Section>
      <Section
        title="Book type label"
        description="Show EPUB, TXT or PDF on library entries.">
        <SegmentedControl options={[[true, 'Show'], [false, 'Hide']]}
          value={get(SettingKeys.deviceShowFormatBadge)}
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
        title="Title and author"
        description="Shown under or over covers in grid view. List view always shows them.">
        <SegmentedControl
          options={[
            [true, 'Show'],
            [false, 'Hide'],
          ]}
          value={get(SettingKeys.deviceShowDetails)}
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
