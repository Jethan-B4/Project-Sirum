import { languages } from '@/lib/translations';
import { useDates } from './useDates';
import { PersonalTheme } from './PersonalTheme';
import { ThemeOptions } from './ThemeOptions';
import React from 'react';

import { Section, SectionLabel, SegmentedControl, ToggleRow } from '@/components/ui/controls';
import { useSettings } from './SettingsProvider';
import { appFontFamily } from '@/theme/palette';
import { SettingKeys, screenTransitions, loadingChoices } from '@/lib/settingsKeys';
import { SettingsPage } from './SettingsPage';

export default function AppearanceSettings() {
  const [sample] = React.useState(() => Date.now());
  const formatDate = useDates();
  const { get, getJson, set } = useSettings();
  return (
    <SettingsPage title="Appearance">
      <Section title="App language">
        <SegmentedControl options={languages} value={get(SettingKeys.language)} onChange={v => set(SettingKeys.language, v)} />
      </Section>
      <ThemeOptions title="Theme" />
      <PersonalTheme title="Personalize" />
      <Section title="Navigation layout" description="Auto uses the side drawer on wide screens.">
        <SegmentedControl options={[[ 'auto','Auto'], ['bottom','Bottom bar'], ['side','Side drawer']]}
          value={getJson<'auto' | 'bottom' | 'side'>(SettingKeys.deviceNavMode) ?? 'bottom'}
          onChange={v => set(SettingKeys.deviceNavMode, v)} />
        <ToggleRow label="Show profile icon in headers" value={get(SettingKeys.deviceProfileIcon)}
          onChange={v => set(SettingKeys.deviceProfileIcon, v)} />
      </Section>
      <Section title="Button size" description="Adjust action buttons and toolbar icons.">
        <SegmentedControl options={[[ 'compact','Compact'], ['standard','Standard'], ['large','Large']]}
          value={get(SettingKeys.buttonSize)} onChange={v => set(SettingKeys.buttonSize, v)} />
      </Section>
      <Section title="Date format" description={formatDate(sample, false)}>
        <SegmentedControl options={[[ 'system','System'], ['day','Day first'], ['month','Month first']]}
          value={get(SettingKeys.dateFormat)} onChange={v => set(SettingKeys.dateFormat, v)} />
      </Section>
      <Section title="Time format" description={formatDate(sample)}>
        <SegmentedControl options={[[ 'system','System'], ['12','12 hour'], ['24','24 hour']]}
          value={get(SettingKeys.timeFormat)} onChange={v => set(SettingKeys.timeFormat, v)} />
      </Section>
      <Section title="Screen transitions" description="Choose how settings and books open. Back reverses the slide. Tabs follow their order. Reduced motion takes priority.">
        <SectionLabel>Transition style</SectionLabel>
        <SegmentedControl options={screenTransitions} value={get(SettingKeys.motionStyle)}
          onChange={v => set(SettingKeys.motionStyle, v)} />
        {get(SettingKeys.motionStyle) !== 'none' && <>
        <SectionLabel>Transition speed</SectionLabel>
        <SegmentedControl options={[[ 'fast', 'Quick'], ['balanced', 'Balanced'], ['relaxed', 'Relaxed']]} value={get(SettingKeys.motionTiming)}
          onChange={v => set(SettingKeys.motionTiming, v)} />
        </>}
      </Section>
      <Section title="Loading animation" description="Choose where placeholders shimmer while content loads. Other placeholders stay still.">
        <SegmentedControl options={loadingChoices} value={get(SettingKeys.loadingAnimation)}
          onChange={area => set(SettingKeys.loadingAnimation, area)} />
      </Section>
      <Section title="Show scrollbars">
        <SegmentedControl options={[[ 'both', 'Both'], ['main', 'Main menu'], ['reader', 'Reader'], ['none', 'Neither']]}
          value={get(SettingKeys.deviceScrollbars)} onChange={mode => set(SettingKeys.deviceScrollbars, mode)} />
      </Section>
      <Section
        title="App font"
        description="Menus and library. The reading font is set under Reader.">
        <SegmentedControl
          options={[
            ['system', 'System'],
            ['serif', 'Serif'],
            ['humanist', 'Humanist'],
            ['mono', 'Mono'],
          ]}
          fontForOption={appFontFamily}
          value={get(SettingKeys.deviceAppFont)}
          onChange={(v) => set(SettingKeys.deviceAppFont, v)}
        />
      </Section>
    </SettingsPage>
  );
}
