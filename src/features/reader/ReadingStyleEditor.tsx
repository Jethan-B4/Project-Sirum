import React from 'react';
import { Platform, Text, View } from 'react-native';

import {
  Chip,
  ColorSwatches,
  SectionDivider,
  SectionLabel,
  SegmentedControl,
  SliderRow,
} from '@/components/ui/controls';
import { contrastText } from '@/lib/color';
import { DEFAULT_PARAGRAPH_GAP_EM } from '@/formats/types';
import type { ReadingStyle } from '@/lib/settingsKeys';

/** Presets from the prototype: Dark / Light / Sepia. */
export const STYLE_PRESETS: readonly (readonly [string, string, string])[] = [
  ['Dark', '#121212', '#e6e6e6'],
  ['Light', '#fafafa', '#1a1a1a'],
  ['Sepia', '#f4ecd8', '#4a3a22'],
];

export const BG_SWATCHES = ['#121212', '#1e1e1e', '#0f1b2d', '#fafafa', '#f4ecd8', '#ffffff'];
export const TX_SWATCHES = ['#e6e6e6', '#1a1a1a', '#4a3a22', '#ffd9a0', '#cfe4ff', '#d7ffd9'];

export const FAMILIES: readonly (readonly [ReadingStyle['fam'], string])[] = [
  ['book', 'Book font'],
  ['lato', 'Lato'], ['literata', 'Literata'], ['atkinson', 'Atkinson Hyperlegible'],
  ['serif', 'Serif'],
  ['sans', 'Sans'],
  ['mono', 'Mono'],
  ['condensed', 'Condensed'],
  ['casual', 'Casual'],
  ['light', 'Light sans'],
];
export const WEIGHTS: readonly (readonly [400 | 500 | 700, string])[] = [
  [400, 'Regular'],
  [500, 'Medium'],
  [700, 'Bold'],
];

/** Base reading font size in pt; `style.size` is a percentage of this. */
export const BASE_FONT_SIZE = 17;

export function ParagraphControls({ style, onChange }: {
  style: ReadingStyle; onChange(patch: Partial<ReadingStyle>): void;
}) {
  return <>
    <SliderRow label="Paragraph spacing adjustment" value={style.paragraphSpacing}
      display={style.paragraphSpacing === 0 ? 'Book default' : (style.paragraphSpacing > 0 ? '+' : '') + style.paragraphSpacing + ' em'}
      min={-1} max={2} step={0.25} onChange={paragraphSpacing => onChange({ paragraphSpacing })} />
    <SectionLabel>First-line paragraph indent</SectionLabel>
    <SegmentedControl options={[[false, 'Off'], [true, 'On']]} value={style.indentParagraphs}
      onChange={indentParagraphs => onChange({ indentParagraphs })} />
    {style.indentParagraphs && <SliderRow label="Indent length" value={style.indentLength} display={style.indentLength + ' em'}
      min={1} max={4} step={1} onChange={indentLength => onChange({ indentLength })} />}
  </>;
}

export function DividerControl({ style, onChange }: {
  style: ReadingStyle; onChange(patch: Partial<ReadingStyle>): void;
}) {
  return <>
    <SectionLabel>Customize header divider</SectionLabel>
    <SegmentedControl options={[[false, 'Book default'], [true, 'Customize']]} value={style.customizeDivider}
      onChange={enabled => onChange({ customizeDivider: enabled,
        headingDivider: style.headingDivider === 'publisher' ? 'inset' : style.headingDivider })} />
    {style.customizeDivider && <>
      <SegmentedControl options={[['inset','Inset'], ['full','Edge to edge'], ['none','None']]} value={style.headingDivider}
        onChange={headingDivider => onChange({ headingDivider })} />
      {style.headingDivider !== 'none' && <>
        <SliderRow label="Space above divider" min={0} max={48} step={1} value={style.dividerTop}
          onChange={dividerTop => onChange({ dividerTop })} />
        <SliderRow label="Space below divider" min={0} max={48} step={1} value={style.dividerBottom}
          onChange={dividerBottom => onChange({ dividerBottom })} />
      </>}
    </>}
  </>;
}

export function LineHeightControl({ style, onChange }: {
  style: ReadingStyle;
  onChange(patch: Partial<ReadingStyle>): void;
}) {
  return <>
    <SectionLabel>Line spacing</SectionLabel>
    <SegmentedControl options={[[true, 'Book default'], [false, 'Custom']]} value={style.bookLineHeight}
      onChange={bookLineHeight => onChange({ bookLineHeight })} />
    {!style.bookLineHeight && <SliderRow label="Line height" value={style.lh} display={style.lh.toFixed(1) + '×'}
      min={1.2} max={2.2} step={0.1} onChange={(lh) => onChange({ lh: Number(lh.toFixed(1)) })} />}
  </>;
}

/** RN fontFamily for a reading-style family choice. */
export function readingFontFamily(fam: ReadingStyle['fam']): string {
  switch (fam) {
    case 'lato': return 'Lato';
    case 'literata': return 'Literata';
    case 'atkinson': return 'AtkinsonHyperlegible';
    case 'mono': return Platform.OS === 'ios' ? 'Menlo' : 'monospace';
    case 'condensed': return Platform.select({ ios: 'Avenir Next Condensed', android: 'sans-serif-condensed', default: 'Arial Narrow' });
    case 'casual': return Platform.select({ ios: 'Noteworthy', android: 'casual', default: 'cursive' });
    case 'light': return Platform.select({ ios: 'Avenir-Light', android: 'sans-serif-light', default: 'Segoe UI Light' });
    case 'sans': return Platform.OS === 'ios' ? 'System' : 'sans-serif';
    default: return Platform.OS === 'ios' ? 'Georgia' : 'serif';
  }
}

/**
 * Reading display editor (prototype `rdc()`): presets, font, weight,
 * size / line height / margins sliders, and background/text color swatches.
 */
export function ReadingStyleEditor({
  value,
  onChange,
}: {
  value: ReadingStyle;
  onChange: (patch: Partial<ReadingStyle>) => void;
}) {
  return (
    <View>
      <SectionLabel>Preset</SectionLabel>
      <View className="flex-row flex-wrap">
        {STYLE_PRESETS.map(([name, bg, tx]) => (
          <Chip
            key={name}
            label={name}
            onPress={() => onChange({ bg, tx })}
          />
        ))}
      </View>

      <SectionDivider>Typography</SectionDivider>
      <SectionLabel>Font</SectionLabel>
      <SegmentedControl
        options={FAMILIES}
        value={value.fam}
        onChange={(fam) => onChange({ fam })}
      />

      <SectionLabel>Weight</SectionLabel>
      <SegmentedControl
        options={WEIGHTS}
        value={value.wt}
        onChange={(wt) => onChange({ wt })}
      />

      <SliderRow
        label="Text size"
        value={value.size}
        display={`${value.size}%`}
        min={60}
        max={200}
        step={10}
        onChange={(size) => onChange({ size })}
      />
      <LineHeightControl style={value} onChange={onChange} />
      <SectionDivider>Page layout</SectionDivider>
      <ParagraphControls style={value} onChange={onChange} />
      <SliderRow
        label="Margin"
        value={value.mar}
        display={`${value.mar}%`}
        min={0}
        max={10}
        step={1}
        onChange={(mar) => onChange({ mar })}
      />
      <SectionLabel>Flow</SectionLabel>
      <SegmentedControl
        options={[
          ['auto', 'Auto'],
          ['paged', 'Paged'],
          ['scrolled', 'Scrolled'],
        ]}
        value={value.flow}
        onChange={(flow) => onChange({ flow })}
      />
      <SectionLabel>Text align</SectionLabel>
      <SegmentedControl
        options={[
          ['left', 'Left'],
          ['justify', 'Justify'],
        ]}
        value={value.align}
        onChange={(align) => onChange({ align })}
      />
      <SectionDivider>Chapter headings</SectionDivider>
      <DividerControl style={value} onChange={onChange} />
      <SectionDivider>Page colors</SectionDivider>
      <ColorSwatches
        label="Background color"
        value={value.bg}
        options={BG_SWATCHES}
        onChange={(bg) => onChange({ bg, tx: contrastText(bg) })}
      />
      <ColorSwatches
        label="Text color"
        value={value.tx}
        options={TX_SWATCHES}
        onChange={(tx) => onChange({ tx })}
      />
    </View>
  );
}

/** Live preview block (prototype `.rprev`). */
export function StylePreview({ style }: { style: ReadingStyle }) {
  const indent = style.indentParagraphs ? '\u2003'.repeat(style.indentLength) : '';
  const fontSize = BASE_FONT_SIZE * style.size / 100;
  const paragraphs = [
    'The lamp on the quay had been lit for an hour before anyone noticed the boat was gone.',
    '“It didn’t drift,” she said. “Somebody took it, and they wanted us to see the lamp.”',
  ];
  return (
    <View
      className="rounded-xl my-3 p-4"
      style={{ backgroundColor: style.bg }}>
      {paragraphs.map((text, index) => <Text key={text}
        style={{
          color: style.tx,
          fontFamily: readingFontFamily(style.fam),
          fontWeight: String(style.wt) as '400' | '500' | '700',
          fontSize, includeFontPadding: false,
          lineHeight: Math.round(fontSize * (style.bookLineHeight ? 1.25 : style.lh)),
          marginTop: index ? Math.max(0, DEFAULT_PARAGRAPH_GAP_EM + style.paragraphSpacing) * fontSize : 0,
          textAlign: style.align === 'justify' ? 'justify' : 'left',
        }}>
        {indent}{text}
      </Text>)}
    </View>
  );
}
