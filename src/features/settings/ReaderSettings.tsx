import { BrightnessControl } from '@/features/reader/BrightnessControl';
import { useReaderBrightness } from '@/features/reader/useReaderBrightness';
import React from 'react';

import { Section, SectionLabel, SegmentedControl, ToggleRow } from '@/components/ui/controls';
import { ReadingStyleEditor, StylePreview } from '@/features/reader/ReadingStyleEditor';
import { DEFAULT_READING_STYLE, brightnessPreference, normalizeStylePatch, SettingKeys, readerTransitions } from '@/lib/settingsKeys';
import { useSettings } from './SettingsProvider';
import { SettingsPage } from './SettingsPage';

export default function ReaderSettings() {
  const { get, getJson, set, setJson } = useSettings();
  const brightness = brightnessPreference(get(SettingKeys.deviceReaderBrightness));
  const devicePercent = useReaderBrightness(brightness, false);
  const style = {
    ...DEFAULT_READING_STYLE,
    ...(normalizeStylePatch(
      getJson<Partial<typeof DEFAULT_READING_STYLE>>(SettingKeys.readerStyle)
    ) ?? {}),
  };

  return (
    <SettingsPage title="Reader">
      <Section title="Contents panel" description="Choose what opens expanded in Annotations each time you open Contents.">
        <ToggleRow label="Show highlighted text" value={get(SettingKeys.expandHighlight)}
          onChange={value => set(SettingKeys.expandHighlight, value)} />
        <ToggleRow label="Show attached notes" value={get(SettingKeys.expandNote)}
          onChange={value => set(SettingKeys.expandNote, value)} />
      </Section>
      <Section title="Highlight pop-up" description="Tap a note to edit it. The arrow shows or hides it for the current selection.">
        <ToggleRow label="Show notes by default" value={get(SettingKeys.popupNotes)}
          onChange={value => set(SettingKeys.popupNotes, value)} />
      </Section>
      <Section title="Chapter navigation">
        <ToggleRow label="Turn with edge taps" value={get(SettingKeys.readerEdgeTaps)}
          onChange={(value) => set(SettingKeys.readerEdgeTaps, value)} />
        <ToggleRow label="Next chapter button" value={get(SettingKeys.readerNextButton)}
          onChange={(value) => set(SettingKeys.readerNextButton, value)} />
        <SectionLabel>Page and chapter turns</SectionLabel>
        <SegmentedControl options={readerTransitions} value={get(SettingKeys.readerTransition)}
          onChange={(value) => set(SettingKeys.readerTransition, value)} />
        {get(SettingKeys.readerTransition) !== 'none' && <>
        <SectionLabel>Transition speed</SectionLabel>
        <SegmentedControl options={[['fast', 'Fast'], ['normal', 'Normal'], ['slow', 'Slow']]}
          value={get(SettingKeys.readerTransitionSpeed)}
          onChange={(value) => set(SettingKeys.readerTransitionSpeed, value)} />
        </>}
      </Section>
      <Section
        title="Progress display">
        <SectionLabel>Scrolling percentage</SectionLabel>
        <SegmentedControl
          options={[
            ['book', 'Whole book'],
            ['chapter', 'Current chapter'],
          ]}
          value={get(SettingKeys.readerPercentageMode)}
          onChange={(v) => set(SettingKeys.readerPercentageMode, v)}
        />
        <SectionLabel>Paged progress</SectionLabel>
        <SegmentedControl options={[[ 'chapter', 'Current chapter'], ['book', 'Whole book']]}
          value={get(SettingKeys.pageScope)} onChange={v => set(SettingKeys.pageScope, v)} />
        <SectionLabel>Page label</SectionLabel>
        <SegmentedControl options={[[ 'fraction', '1/10'], ['words', 'Page 1 of 10']]}
          value={get(SettingKeys.pageLabel)} onChange={v => set(SettingKeys.pageLabel, v)} />
        <ToggleRow label="Chapter count in the progress bar" value={get(SettingKeys.readerProgressChapterCount)}
          onChange={(v) => set(SettingKeys.readerProgressChapterCount, v)}
        />
      </Section>
      <Section
        title="Reading display"
        description="These are the defaults for all books. Aa inside a book changes only that book.">
        <ReadingStyleEditor
          value={style}
          onChange={(patch) => setJson(SettingKeys.readerStyle, { ...style, ...patch })}
        />
        <StylePreview style={style} />
      </Section>
      <Section
        title="Brightness"
        description="Tap Auto to follow device brightness, or choose a level for reading. Levels below 10% add extra dimming.">
        <BrightnessControl preference={brightness} devicePercent={devicePercent} onChange={v => set(SettingKeys.deviceReaderBrightness, v)} />
      </Section>
    </SettingsPage>
  );
}
