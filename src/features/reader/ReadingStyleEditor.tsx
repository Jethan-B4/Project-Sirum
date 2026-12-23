import { ThemePalettes } from '@/theme/palette';
import { useAppTheme } from '@/theme/ThemeProvider';
import { resolvePageColors } from './themeColor';
import React from 'react';
import { Platform, Text, View } from 'react-native';

import {
  OptionGroup,
  SectionLabel,
  SegmentedControl, ToggleRow,
  SliderRow,
} from '@/components/ui/controls';
import { ReadingThemePicker } from './ReadingThemePicker';
import { DEFAULT_PARAGRAPH_GAP_EM } from '@/formats/types';
import { dividerOrigins, dividerStyles, type ReadingStyle } from '@/lib/settingsKeys';

export const FAMILIES: readonly (readonly [ReadingStyle['fam'], string])[] = [
  ['book', 'Book font'],
  ['lato', 'Lato'], ['literata', 'Literata'], ['atkinson', 'Atkinson Hyperlegible'],
  ['lora', 'Lora'], ['neuton', 'Neuton'], ['alegreyaSans', 'Alegreya Sans'],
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
export const TEXT_SIZE_STEP = 5;

export function ParagraphControls({ style, onChange }: {
  style: ReadingStyle; onChange(patch: Partial<ReadingStyle>): void;
}) {
  return <>
    <SliderRow label="Paragraph spacing adjustment" value={style.paragraphSpacing}
      display={style.paragraphSpacing === 0 ? 'Book default' : (style.paragraphSpacing > 0 ? '+' : '') + style.paragraphSpacing + ' em'}
      min={-1} max={2} step={0.25} onChange={paragraphSpacing => onChange({ paragraphSpacing })} />
    <ToggleRow label="Indent the first line" value={style.indentParagraphs}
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
    <SegmentedControl options={[['book', 'Book default'], ['custom', 'Customize'], ['none', 'None']]}
      value={!style.customizeDivider ? 'book' : style.headingDivider === 'none' ? 'none' : 'custom'}
      onChange={value => onChange({ customizeDivider: value !== 'book', headingDivider: value === 'none' ? 'none' : 'inset',
        dividerLength: style.dividerLength })} />
    {style.customizeDivider && style.headingDivider !== 'none' && <>
        <SliderRow label="Divider length" min={1} max={100} step={1} value={style.dividerLength}
          commitUnit=" vw" onChange={dividerLength => onChange({ dividerLength })} />
        <SectionLabel>Start and direction</SectionLabel>
        <SegmentedControl options={dividerOrigins} value={style.dividerOrigin} onChange={dividerOrigin => onChange({ dividerOrigin })} />
        <SectionLabel>Divider style</SectionLabel>
        <SegmentedControl options={dividerStyles} value={style.dividerStyle} onChange={dividerStyle => onChange({ dividerStyle })} />
        <SliderRow label="Space above divider" min={0} max={48} step={1} value={style.dividerTop}
          onChange={dividerTop => onChange({ dividerTop })} />
        <SliderRow label="Space below divider" min={0} max={48} step={1} value={style.dividerBottom}
          onChange={dividerBottom => onChange({ dividerBottom })} />
    </>}
  </>;
}

export function LineHeightControl({ style, onChange }: {
  style: ReadingStyle;
  onChange(patch: Partial<ReadingStyle>): void;
}) {
  return <>
    <ToggleRow label="Use book line spacing" value={style.bookLineHeight}
      onChange={bookLineHeight => onChange({ bookLineHeight })} />
    {!style.bookLineHeight && <SliderRow label="Line height" value={style.lh} display={style.lh.toFixed(1) + '×'}
      min={1.2} max={2.2} step={0.1} onChange={(lh) => onChange({ lh: Number(lh.toFixed(1)) })} />}
  </>;
}

/** RN fontFamily for a reading-style family choice. */
export function readingFontFamily(fam: ReadingStyle['fam']): string {
  switch (fam) {
    case 'lora': return 'Lora';
    case 'neuton': return 'Neuton';
    case 'alegreyaSans': return 'AlegreyaSans';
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

export function FontChoice({ value, bookFont, onChange }: {
  value: ReadingStyle['fam']; bookFont?: string; onChange(family: ReadingStyle['fam']): void;
}) {
  return <SegmentedControl options={FAMILIES} value={value} onChange={onChange}
    fontForOption={family => family === 'book' && bookFont ? bookFont : readingFontFamily(family)} />;
}

export function ReadingStyleEditor({
  value,
  onChange,
}: {
  value: ReadingStyle;
  onChange: (patch: Partial<ReadingStyle>) => void;
}) {
  return (
    <View>
      <ReadingThemePicker value={value} onChange={onChange} />

      <OptionGroup title="Typography" detail="Font, size and line spacing">
        <SectionLabel>Font</SectionLabel>
        <FontChoice value={value.fam} onChange={fam => onChange({ fam })} />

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
          step={TEXT_SIZE_STEP}
          onChange={(size) => onChange({ size })}
        />
        <LineHeightControl style={value} onChange={onChange} />
      </OptionGroup>
      <OptionGroup title="Page layout" detail="Flow, alignment, margins and paragraphs">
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
            ['scrolled', 'Scrolled'], ['continuous', 'Continuous'],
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
      </OptionGroup>
      <OptionGroup title="Chapter headings" detail="Alignment and divider">
        <SectionLabel>Alignment</SectionLabel>
        <SegmentedControl options={[[ 'publisher','Publisher'], ['left','Left'], ['center','Center'], ['right','Right']]}
          value={value.headingAlign} onChange={headingAlign => onChange({ headingAlign })} />
        <DividerControl style={value} onChange={onChange} />
      </OptionGroup>
    </View>
  );
}

/** Live preview block (prototype `.rprev`). */
export function StylePreview({ style }: { style: ReadingStyle }) {
  const { name } = useAppTheme();
  const preview = resolvePageColors(style, ThemePalettes[name].bg);
  const indent = style.indentParagraphs ? '\u2003'.repeat(style.indentLength) : '';
  const fontSize = BASE_FONT_SIZE * style.size / 100;
  const paragraphs = [
    'The lamp on the quay had been lit for an hour before anyone noticed the boat was gone.',
    '“It didn’t drift,” she said. “Somebody took it, and they wanted us to see the lamp.”',
  ];
  return (
    <View
      className="rounded-xl my-3 p-4"
      style={{ backgroundColor: preview.bg }}>
      {paragraphs.map((text, index) => <Text key={text}
        style={{
          color: preview.tx,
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
