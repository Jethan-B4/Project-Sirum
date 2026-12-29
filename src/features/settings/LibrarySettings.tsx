import { ClearPlacements } from '@/features/library/LibraryActions';
import { Platform } from 'react-native';
import React from 'react';

import { CheckboxRow, Section, SectionLabel, SegmentedControl, ToggleRow } from '@/components/ui/controls';
import { useSettings } from './SettingsProvider';
import { SettingKeys } from '@/lib/settingsKeys';
import { SettingsPage } from './SettingsPage';

export default function LibrarySettings() {
  const { get, set } = useSettings();
  return (
    <SettingsPage title="Library">
      <Section title="Library layout">
        <SegmentedControl options={[[ 'grid', 'Grid'], ['list', 'List']]}
          value={get(SettingKeys.deviceViewMode)} onChange={v => set(SettingKeys.deviceViewMode, v)} />
        {get(SettingKeys.deviceViewMode) === 'grid' ? <>
          <SectionLabel>Columns</SectionLabel>
          <SegmentedControl options={[[2, '2'], [3, '3'], [4, '4']]}
            value={get(SettingKeys.deviceGridSize)} onChange={v => set(SettingKeys.deviceGridSize, v)} />
          <CheckboxRow label="Show title and author" checked={get(SettingKeys.deviceShowDetails)}
            onPress={() => set(SettingKeys.deviceShowDetails, !get(SettingKeys.deviceShowDetails))} />
        </> : <>
          <SectionLabel>Book length</SectionLabel>
          <SegmentedControl options={[[ 'chapters', 'Chapters'], ['pages', 'Estimated pages']]}
            value={get(SettingKeys.listLength)} onChange={v => set(SettingKeys.listLength, v)} />
        </>}
        <CheckboxRow label="Show file type" checked={get(SettingKeys.deviceShowFormatBadge)}
          onPress={() => set(SettingKeys.deviceShowFormatBadge, !get(SettingKeys.deviceShowFormatBadge))} />
      </Section>
      <Section title="Book counts">
        <SectionLabel>Library total</SectionLabel>
        <SegmentedControl options={[['always', 'Always'], ['active', 'All tab only'], ['never', 'Never']]}
          value={get(SettingKeys.headerCount)} onChange={v => set(SettingKeys.headerCount, v)} />
        <SectionLabel>Category counts</SectionLabel>
        <SegmentedControl options={[['always', 'Always'], ['active', 'Active only'], ['never', 'Never']]}
          value={get(SettingKeys.categoryCount)} onChange={v => set(SettingKeys.categoryCount, v)} />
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
        <ClearPlacements />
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
      {Platform.OS === 'android' && <Section title="Android home screen" description="Show the first three books in Library order on the Sirum widget and app icon menu. The widget shows covers, titles, progress, format and author outside the app.">
        <ToggleRow label="Show book shortcuts and widget titles" value={get(SettingKeys.launcherBooks)} onChange={v => set(SettingKeys.launcherBooks, v)} />
      </Section>}
    </SettingsPage>
  );
}
